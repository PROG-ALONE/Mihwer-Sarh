import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";
import { createRepository } from "../../src/data/repository";
import { RESOURCES } from "../../src/data/resources";

type QueryResult = { data: unknown; error: { code?: string; message?: string } | null };

function fakeClient(result: QueryResult): SupabaseClient<Database> {
  const builder: Record<string, unknown> = {};
  for (const method of ["select", "eq", "limit", "order", "is", "lt", "gte", "lte", "insert", "update"]) {
    builder[method] = () => builder;
  }
  builder.then = (resolve: (value: QueryResult) => unknown) => resolve(result);
  return { from: () => builder } as unknown as SupabaseClient<Database>;
}

const ownerId = "11111111-1111-4111-8111-111111111111";

describe("typed repository", () => {
  it("returns rows for a scoped list", async () => {
    const repo = createRepository(fakeClient({ data: [{ id: "a" }], error: null }), "tasks", RESOURCES.tasks);
    const result = await repo.list(ownerId, { limit: 10 });
    expect(result).toEqual({ ok: true, data: [{ id: "a" }] });
  });

  it("rejects invalid list parameters before hitting the database", async () => {
    const repo = createRepository(fakeClient({ data: [], error: null }), "tasks", RESOURCES.tasks);
    expect(await repo.list(ownerId, { limit: 0 })).toMatchObject({ ok: false, error: { code: "validation_failed" } });
    expect(await repo.list(ownerId, { beforeId: "nope" })).toMatchObject({
      ok: false,
      error: { code: "validation_failed" }
    });
  });

  it("keeps owner, id, version and timestamps server-managed", async () => {
    const repo = createRepository(fakeClient({ data: [{ id: "a" }], error: null }), "tasks", RESOURCES.tasks);
    expect(await repo.create(ownerId, { owner_id: ownerId } as never)).toMatchObject({
      ok: false,
      error: { code: "owner_fields_are_server_managed" }
    });
    expect(await repo.update(ownerId, "22222222-2222-4222-8222-222222222222", 1, { owner_id: ownerId } as never)).toMatchObject({
      ok: false,
      error: { code: "owner_fields_are_server_managed" }
    });
  });

  it("maps an empty versioned update to a conflict", async () => {
    const repo = createRepository(fakeClient({ data: [], error: null }), "tasks", RESOURCES.tasks);
    const result = await repo.update(ownerId, "22222222-2222-4222-8222-222222222222", 1, {
      title: "جديد"
    } as never);
    expect(result).toMatchObject({ ok: false, error: { code: "version_conflict", status: 409 } });
  });

  it("maps permission failures to forbidden", async () => {
    const repo = createRepository(
      fakeClient({ data: null, error: { code: "42501", message: "permission denied" } }),
      "tasks",
      RESOURCES.tasks
    );
    const result = await repo.create(ownerId, { title: "x" } as never);
    expect(result).toMatchObject({ ok: false, error: { code: "forbidden", status: 403 } });
  });

  it("refuses writes to read-only and rpc resources", async () => {
    const attachments = createRepository(
      fakeClient({ data: [], error: null }),
      "attachments",
      RESOURCES.attachments
    );
    expect(await attachments.create(ownerId, {} as never)).toMatchObject({
      ok: false,
      error: { code: "unsupported_resource" }
    });
    const audits = createRepository(fakeClient({ data: [], error: null }), "audit_events", RESOURCES["audit-events"]);
    expect(await audits.update(ownerId, ownerId, 1, { action: "x" } as never)).toMatchObject({
      ok: false,
      error: { code: "unsupported_resource" }
    });
  });
});
