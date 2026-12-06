import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";

const supabaseUrl = process.env.MIHWAR_TEST_SUPABASE_URL ?? "";
const anonKey = process.env.MIHWAR_TEST_SUPABASE_ANON_KEY ?? "";
const serviceKey = process.env.MIHWAR_TEST_SUPABASE_SERVICE_ROLE_KEY ?? "";
const hasStack = Boolean(supabaseUrl && anonKey && serviceKey);

type Session = { userId: string; email: string; token: string };

function authHeaders(token?: string, admin = false): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: admin ? serviceKey : anonKey,
    "content-type": "application/json"
  };
  if (token) headers.authorization = `Bearer ${token}`;
  return headers;
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function rest(
  path: string,
  options: { method?: string; token?: string; body?: unknown; prefer?: string } = {}
): Promise<{ status: number; data: unknown }> {
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    method: options.method ?? "GET",
    headers: {
      ...authHeaders(options.token),
      ...(options.prefer ? { prefer: options.prefer } : {})
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  return { status: response.status, data: await readJson(response) };
}

async function storage(
  path: string,
  options: { method?: string; token?: string; body?: BodyInit } = {}
): Promise<{ status: number; text: string }> {
  const response = await fetch(`${supabaseUrl}/storage/v1/${path}`, {
    method: options.method ?? "GET",
    headers: options.token ? { authorization: `Bearer ${options.token}` } : {},
    body: options.body
  });
  return { status: response.status, text: await response.text() };
}

async function createSession(label: string): Promise<Session> {
  const email = `phase-b-rls-${label}-${randomUUID()}@example.test`;
  const password = `${randomUUID()}Aa1!`;
  const created = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
    method: "POST",
    headers: authHeaders(serviceKey, true),
    body: JSON.stringify({ email, password, email_confirm: true })
  });
  const createdBody = (await readJson(created)) as { user?: { id: string }; id?: string };
  const userId = createdBody.user?.id ?? createdBody.id;
  if (!created.ok || !userId) throw new Error(`phase_b_user_create_failed:${created.status}`);
  const signedIn = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ email, password })
  });
  const session = (await readJson(signedIn)) as { access_token?: string };
  if (!signedIn.ok || !session.access_token) throw new Error(`phase_b_signin_failed:${signedIn.status}`);
  const trial = await rest("rpc/start_own_trial", {
    method: "POST",
    token: session.access_token,
    body: {}
  });
  if (trial.status !== 200) throw new Error(`phase_b_trial_start_failed:${trial.status}`);
  return { userId, email, token: session.access_token };
}

async function createJourney(session: Session): Promise<string> {
  const result = await rest("journeys", {
    method: "POST",
    token: session.token,
    body: { owner_id: session.userId, title: "مرحلة ب", time_zone: "Asia/Riyadh" },
    prefer: "return=representation"
  });
  const [journey] = result.data as Array<{ id: string }>;
  if (result.status !== 201 || !journey?.id) throw new Error(`phase_b_journey_create_failed:${result.status}`);
  return journey.id;
}

async function createTask(session: Session, journeyId: string, title: string): Promise<string> {
  const result = await rest("tasks", {
    method: "POST",
    token: session.token,
    body: { owner_id: session.userId, journey_id: journeyId, title, start_date: "2026-12-05" },
    prefer: "return=representation"
  });
  const [task] = result.data as Array<{ id: string }>;
  if (result.status !== 201 || !task?.id) throw new Error(`phase_b_task_create_failed:${result.status}`);
  return task.id;
}

describe.skipIf(!hasStack)("RLS matrix on the isolated Supabase stack", () => {
  let owner: Session;
  let second: Session;
  let ownerJourney: string;
  let ownerTask: string;

  beforeAll(async () => {
    owner = await createSession("owner");
    second = await createSession("second");
    ownerJourney = await createJourney(owner);
    ownerTask = await createTask(owner, ownerJourney, "مهمة المالك");
  }, 120_000);

  it("denies anonymous reads of owner tables", async () => {
    const anonymous = await fetch(`${supabaseUrl}/rest/v1/tasks?select=id`, {
      headers: { apikey: anonKey }
    });
    expect(anonymous.status).toBeGreaterThanOrEqual(400);
  });

  it("isolates rows between two authenticated owners", async () => {
    const ownerRows = await rest("tasks?select=id,title", { token: owner.token });
    expect(ownerRows.status).toBe(200);
    expect((ownerRows.data as Array<{ id: string }>).map((row) => row.id)).toContain(ownerTask);

    const secondRows = await rest("tasks?select=id", { token: second.token });
    expect(secondRows.status).toBe(200);
    expect((secondRows.data as Array<{ id: string }>).map((row) => row.id)).not.toContain(ownerTask);
  });

  it("scopes every owner table exposed through PostgREST", async () => {
    const typesFile = readFileSync(fileURLToPath(new URL("../../src/types/database.ts", import.meta.url)), "utf8");
    const tables = [...new Set([...typesFile.matchAll(/"([a-z0-9_]+)": \{\s*Row: \{/g)].map((match) => match[1]))];
    expect(tables.length).toBeGreaterThan(45);

    const leaks: string[] = [];
    let ownerTables = 0;
    let skipped = 0;
    for (const table of tables) {
      const response = await rest(`${table}?select=owner_id&limit=5`, { token: owner.token });
      const body = response.data as { code?: string } | Array<{ owner_id?: string }> | null;
      if (response.status === 400 && (body as { code?: string } | null)?.code === "42703") {
        skipped += 1;
        continue;
      }
      if (response.status === 403 || response.status === 404) {
        skipped += 1;
        continue;
      }
      if (response.status !== 200) {
        leaks.push(`${table}:status_${response.status}`);
        continue;
      }
      ownerTables += 1;
      if ((body as Array<{ owner_id?: string }>).some((row) => row.owner_id !== owner.userId)) {
        leaks.push(`${table}:foreign_row`);
      }
    }

    for (const table of tables) {
      const response = await rest(`${table}?select=owner_id&limit=5`, { token: second.token });
      const body = response.data as { code?: string } | Array<{ owner_id?: string }> | null;
      if (response.status === 400 || response.status === 403 || response.status === 404) continue;
      if (response.status !== 200) {
        leaks.push(`${table}:second_status_${response.status}`);
        continue;
      }
      if ((body as Array<{ owner_id?: string }>).some((row) => row.owner_id !== second.userId)) {
        leaks.push(`${table}:second_foreign_row`);
      }
    }

    expect(leaks).toEqual([]);
    expect(ownerTables + skipped).toBe(tables.length);
    expect(ownerTables).toBeGreaterThan(30);
  }, 120_000);

  it("blocks cross-owner updates and owner spoofing", async () => {
    const update = await rest(`tasks?id=eq.${ownerTask}`, {
      method: "PATCH",
      token: second.token,
      body: { title: "اختراق" }
    });
    expect([200, 204]).toContain(update.status);
    expect(update.data ?? []).toHaveLength(0);

    const stillOwned = await rest(`tasks?id=eq.${ownerTask}&select=title`, { token: owner.token });
    expect((stillOwned.data as Array<{ title: string }>)[0]?.title).toBe("مهمة المالك");

    const spoof = await rest("tasks", {
      method: "POST",
      token: second.token,
      body: { owner_id: owner.userId, journey_id: ownerJourney, title: "انتحال", start_date: "2026-12-05" }
    });
    expect(spoof.status).toBe(403);
  });

  it("gates health data behind explicit consent", async () => {
    const beforeConsent = await rest("sleep_records?select=id", {
      method: "POST",
      token: owner.token,
      body: {
        owner_id: owner.userId,
        journey_id: ownerJourney,
        wake_local_date: "2026-12-05",
        sleep_start_at: "2026-12-04T23:00:00Z",
        wake_at: "2026-12-05T06:00:00Z",
        time_zone: "Asia/Riyadh"
      },
      prefer: "return=representation"
    });
    expect(beforeConsent.status).toBe(403);

    const preferences = await rest("user_preferences", {
      method: "POST",
      token: owner.token,
      body: { owner_id: owner.userId },
      prefer: "resolution=merge-duplicates,return=representation"
    });
    expect([200, 201]).toContain(preferences.status);
    const consent = await rest(`user_preferences?owner_id=eq.${owner.userId}`, {
      method: "PATCH",
      token: owner.token,
      body: { health_data_consent_at: new Date().toISOString() }
    });
    expect([200, 204]).toContain(consent.status);

    const afterConsent = await rest("sleep_records", {
      method: "POST",
      token: owner.token,
      body: {
        owner_id: owner.userId,
        journey_id: ownerJourney,
        wake_local_date: "2026-12-05",
        sleep_start_at: "2026-12-04T23:00:00Z",
        wake_at: "2026-12-05T06:00:00Z",
        time_zone: "Asia/Riyadh"
      },
      prefer: "return=representation"
    });
    expect(afterConsent.status).toBe(201);
  });

  it("keeps private storage owner-scoped", async () => {
    const path = `${owner.userId}/phase-b-probe.txt`;
    const upload = await fetch(`${supabaseUrl}/storage/v1/object/mihwer-private/${path}`, {
      method: "POST",
      headers: { authorization: `Bearer ${owner.token}`, "content-type": "text/plain" },
      body: "probe"
    });
    expect(upload.status).toBe(200);

    const ownerRead = await storage(`object/mihwer-private/${path}`, { token: owner.token });
    expect(ownerRead.status).toBe(200);
    expect(ownerRead.text).toBe("probe");

    const foreignRead = await storage(`object/mihwer-private/${path}`, { token: second.token });
    expect(foreignRead.status).toBeGreaterThanOrEqual(400);

    const anonymousRead = await fetch(`${supabaseUrl}/storage/v1/object/mihwer-private/${path}`);
    expect(anonymousRead.status).toBeGreaterThanOrEqual(400);
  });

  it("documents the 48-hour boundary: reads persist, writes stop", async () => {
    const expired = await fetch(
      `${supabaseUrl}/rest/v1/user_access?owner_id=eq.${owner.userId}`,
      {
        method: "PATCH",
        headers: { ...authHeaders(serviceKey, true), prefer: "return=minimal" },
        body: JSON.stringify({ trial_started_at: new Date(Date.now() - 49 * 60 * 60 * 1000).toISOString() })
      }
    );
    expect(expired.status).toBeLessThan(300);

    const status = await rest("rpc/get_own_access_status", {
      method: "POST",
      token: owner.token,
      body: {}
    });
    expect((status.data as { status?: string }).status).toBe("trial_expired");

    const reads = await rest("tasks?select=id", { token: owner.token });
    expect(reads.status).toBe(200);
    expect(reads.data).toHaveLength(1);

    const writes = await rest("tasks", {
      method: "POST",
      token: owner.token,
      body: { owner_id: owner.userId, journey_id: ownerJourney, title: "بعد الانتهاء", start_date: "2026-12-05" }
    });
    expect(writes.status).toBe(403);

    const storageRead = await storage(`object/mihwer-private/${owner.userId}/phase-b-probe.txt`, {
      token: owner.token
    });
    expect(storageRead.status).toBe(200);
    expect(storageRead.text).toBe("probe");

    const storageWrite = await fetch(`${supabaseUrl}/storage/v1/object/mihwer-private/${owner.userId}/after.txt`, {
      method: "POST",
      headers: { authorization: `Bearer ${owner.token}`, "content-type": "text/plain" },
      body: "after"
    });
    expect(storageWrite.status).toBeGreaterThanOrEqual(400);
  }, 30_000);
});
