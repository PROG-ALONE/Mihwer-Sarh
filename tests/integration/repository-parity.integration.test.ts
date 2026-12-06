import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { createRepository, type Repository } from "../../src/data/repository";
import { RESOURCES } from "../../src/data/resources";
import type { Database } from "../../src/types/database";

const supabaseUrl = process.env.MIHWAR_TEST_SUPABASE_URL ?? "";
const anonKey = process.env.MIHWAR_TEST_SUPABASE_ANON_KEY ?? "";
const serviceKey = process.env.MIHWAR_TEST_SUPABASE_SERVICE_ROLE_KEY ?? "";
const bffUrl = process.env.MIHWAR_TEST_BFF_URL ?? "";
const hasStack = Boolean(supabaseUrl && anonKey && serviceKey && bffUrl);

type TaskRow = { id: string; title: string; version: number };

async function json(response: Response): Promise<unknown> {
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

async function createSession(): Promise<{ userId: string; token: string }> {
  const email = `phase-b-parity-${randomUUID()}@example.test`;
  const password = `${randomUUID()}Aa1!`;
  const created = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
    method: "POST",
    headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, "content-type": "application/json" },
    body: JSON.stringify({ email, password, email_confirm: true })
  });
  const createdBody = (await json(created)) as { user?: { id: string }; id?: string };
  const userId = createdBody.user?.id ?? createdBody.id;
  if (!created.ok || !userId) throw new Error("parity_user_create_failed");
  const signedIn = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: anonKey, "content-type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  const session = (await json(signedIn)) as { access_token?: string };
  if (!signedIn.ok || !session.access_token) throw new Error("parity_signin_failed");
  await fetch(`${supabaseUrl}/rest/v1/rpc/start_own_trial`, {
    method: "POST",
    headers: {
      apikey: anonKey,
      authorization: `Bearer ${session.access_token}`,
      "content-type": "application/json"
    },
    body: "{}"
  });
  return { userId, token: session.access_token };
}

describe.skipIf(!hasStack)("BFF parity: direct repository vs /api/v1", () => {
  let userId: string;
  let token: string;
  let journeyId: string;
  let repo: Repository<"tasks">;

  async function bff(path: string, init: RequestInit = {}): Promise<{ status: number; body: { data?: unknown } }> {
    const response = await fetch(`${bffUrl}${path}`, {
      ...init,
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json"
      }
    });
    return { status: response.status, body: (await json(response)) as { data?: unknown } };
  }

  beforeAll(async () => {
    const session = await createSession();
    userId = session.userId;
    token = session.token;
    const client = createClient<Database>(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { authorization: `Bearer ${token}` } }
    });
    repo = createRepository<"tasks">(client, "tasks", RESOURCES.tasks);
    const journey = await client
      .from("journeys")
      .insert({ owner_id: userId, title: "parity", time_zone: "Asia/Riyadh" })
      .select("id")
      .single();
    if (journey.error || !journey.data) throw new Error("parity_journey_failed");
    journeyId = journey.data.id;
  }, 60_000);

  it("returns the same ordered list from the BFF and the repository", async () => {
    const direct = await repo.list(userId, { limit: 50 });
    expect(direct.ok).toBe(true);
    const bffList = await bff("/api/v1/tasks?limit=50");
    expect(bffList.status).toBe(200);
    const directIds = (direct.ok ? direct.data : []).map((row) => row.id);
    const bffIds = ((bffList.body.data ?? []) as TaskRow[]).map((row) => row.id);
    expect(bffIds).toEqual(directIds);
  });

  it("sees repository-created rows through the BFF and vice versa", async () => {
    const created = await repo.create(userId, {
      journey_id: journeyId,
      title: "من المستودع",
      start_date: "2026-12-05"
    });
    expect(created.ok).toBe(true);
    const directId = (created.ok ? created.data : [])[0]?.id;
    expect(directId).toBeTruthy();

    const viaBff = await bff("/api/v1/tasks?limit=50");
    const bffIds = ((viaBff.body.data ?? []) as TaskRow[]).map((row) => row.id);
    expect(bffIds).toContain(directId);

    const bffCreated = await bff("/api/v1/tasks", {
      method: "POST",
      body: JSON.stringify({ journey_id: journeyId, title: "من الخادم", start_date: "2026-12-05" })
    });
    expect(bffCreated.status).toBe(201);
    const bffId = ((bffCreated.body.data ?? []) as TaskRow[])[0]?.id;
    expect(bffId).toBeTruthy();

    const directAfter = await repo.list(userId, { limit: 50 });
    expect((directAfter.ok ? directAfter.data : []).map((row) => row.id)).toContain(bffId);
  });

  it("matches versioned update behavior, including conflicts", async () => {
    const created = await repo.create(userId, {
      journey_id: journeyId,
      title: "نسخة أولى",
      start_date: "2026-12-05"
    });
    const id = (created.ok ? created.data : [])[0]?.id;
    if (!id) throw new Error("parity_update_setup_failed");

    const updated = await repo.update(userId, id, 1, { title: "نسخة ثانية" });
    expect(updated.ok).toBe(true);
    expect((updated.ok ? updated.data : [])[0]?.version).toBe(2);

    const bffPatch = await bff(`/api/v1/tasks?id=${id}&expected_version=2`, {
      method: "PATCH",
      body: JSON.stringify({ title: "نسخة ثالثة" })
    });
    expect(bffPatch.status).toBe(200);
    expect(((bffPatch.body.data ?? []) as TaskRow[])[0]?.version).toBe(3);

    const directConflict = await repo.update(userId, id, 2, { title: "قديمة" });
    expect(directConflict).toMatchObject({ ok: false, error: { code: "version_conflict" } });
    const bffConflict = await bff(`/api/v1/tasks?id=${id}&expected_version=2`, {
      method: "PATCH",
      body: JSON.stringify({ title: "قديمة" })
    });
    expect(bffConflict.status).toBe(409);
  }, 30_000);
});
