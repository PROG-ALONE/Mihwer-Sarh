import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../types/database";
import type { ResourceDescriptor } from "./resources";
import { describeResource } from "./resources";

type Tables = Database["public"]["Tables"];
export type TableName = keyof Tables;
type Row<T extends TableName> = Tables[T]["Row"];
type Insert<T extends TableName> = Tables[T]["Insert"];
type Update<T extends TableName> = Tables[T]["Update"];

export type RepositoryError = {
  code:
    | "unauthenticated"
    | "forbidden"
    | "validation_failed"
    | "owner_fields_are_server_managed"
    | "version_conflict"
    | "unsupported_resource"
    | "database_request_failed";
  status: number;
};

export type RepositoryResult<T> = { ok: true; data: T } | { ok: false; error: RepositoryError };

export type ListParameters = {
  limit?: number;
  beforeId?: string;
  journeyId?: string;
  dateFrom?: string;
  dateTo?: string;
};

export type Repository<T extends TableName> = {
  list(ownerId: string, parameters?: ListParameters): Promise<RepositoryResult<Array<Row<T>>>>;
  create(ownerId: string, input: Omit<Insert<T>, "owner_id">): Promise<RepositoryResult<Array<Row<T>>>>;
  update(
    ownerId: string,
    id: string | null,
    expectedVersion: number,
    patch: Update<T>
  ): Promise<RepositoryResult<Array<Row<T>>>>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RESERVED_FIELDS = new Set([
  "owner_id",
  "actor_id",
  "user_id",
  "mihwar_user_id",
  "mihwer_user_id",
  "version",
  "created_at",
  "updated_at"
]);

function fail(code: RepositoryError["code"], status: number): RepositoryResult<never> {
  return { ok: false, error: { code, status } };
}

function mapDatabaseError(error: { code?: string; message?: string }): RepositoryError {
  if (error.code === "42501" || /permission denied|row-level security/i.test(error.message ?? "")) {
    return { code: "forbidden", status: 403 };
  }
  if (error.code === "PGRST301" || /JWT/i.test(error.message ?? "")) {
    return { code: "unauthenticated", status: 401 };
  }
  return { code: "database_request_failed", status: 400 };
}

function hasReservedField(payload: object): boolean {
  return Object.keys(payload).some((key) => RESERVED_FIELDS.has(key) || key === "id");
}

export function createRepository<T extends TableName>(
  client: SupabaseClient<Database>,
  table: T,
  descriptor: ResourceDescriptor
): Repository<T> {
  const db = client as unknown as { from(name: string): any };
  return {
    async list(ownerId, parameters = {}) {
      if (descriptor.mode === "rpc") return fail("unsupported_resource", 400);
      const limit = parameters.limit ?? 50;
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) return fail("validation_failed", 400);
      if (parameters.beforeId !== undefined && !UUID.test(parameters.beforeId)) {
        return fail("validation_failed", 400);
      }
      if (parameters.journeyId !== undefined && !UUID.test(parameters.journeyId)) {
        return fail("validation_failed", 400);
      }

      let query = db.from(table).select("*").eq("owner_id", ownerId).limit(limit);
      for (const clause of descriptor.order.split(",")) {
        const [column, direction] = clause.split(".");
        query = query.order(column, { ascending: direction !== "desc" });
      }
      if (!descriptor.lifecycleField && descriptor.excludeDeleted) query = query.is("deleted_at", null);
      if (!descriptor.lifecycleField && descriptor.excludeArchived) query = query.is("archived_at", null);
      if (descriptor.readyOnly) query = query.eq("state", "ready");
      if (parameters.beforeId) query = query.lt("id", parameters.beforeId);
      if (parameters.journeyId && descriptor.journeyScoped) query = query.eq("journey_id", parameters.journeyId);
      if (descriptor.range) {
        if (parameters.dateFrom) query = query.gte(descriptor.range.column, parameters.dateFrom);
        if (parameters.dateTo) query = query.lte(descriptor.range.column, parameters.dateTo);
      }

      const { data, error } = await query;
      if (error) return { ok: false, error: mapDatabaseError(error) };
      return { ok: true, data: (data ?? []) as Array<Row<T>> };
    },

    async create(ownerId, input) {
      if (descriptor.mode === "read-only" || descriptor.mode === "rpc") {
        return fail("unsupported_resource", 400);
      }
      if (hasReservedField(input as object)) {
        return fail("owner_fields_are_server_managed", 400);
      }
      const { data, error } = await db
        .from(table)
        .insert({ ...(input as object), owner_id: ownerId })
        .select("*");
      if (error) return { ok: false, error: mapDatabaseError(error) };
      return { ok: true, data: (data ?? []) as Array<Row<T>> };
    },

    async update(ownerId, id, expectedVersion, patch) {
      if (descriptor.mode !== "read-write") return fail("unsupported_resource", 400);
      if (!descriptor.ownerKeyed && !UUID.test(id ?? "")) return fail("validation_failed", 400);
      if (descriptor.ownerKeyed && id) return fail("validation_failed", 400);
      if (!Number.isInteger(expectedVersion) || expectedVersion < 1) return fail("validation_failed", 400);
      if (!patch || Object.keys(patch).length === 0) return fail("validation_failed", 400);
      if (hasReservedField(patch as object)) return fail("owner_fields_are_server_managed", 400);
      if (
        descriptor.updateFields &&
        Object.keys(patch).some((key) => !descriptor.updateFields?.includes(key))
      ) {
        return fail("validation_failed", 400);
      }

      let query = db
        .from(table)
        .update(patch as object)
        .eq("owner_id", ownerId)
        .eq("version", expectedVersion);
      if (!descriptor.ownerKeyed) query = query.eq("id", id as string);
      const { data, error } = await query.select("*");
      if (error) return { ok: false, error: mapDatabaseError(error) };
      if (!data || data.length === 0) return fail("version_conflict", 409);
      return { ok: true, data: data as Array<Row<T>> };
    }
  };
}

export function repositoryFor(
  client: SupabaseClient<Database>,
  resourceName: string
): Repository<TableName> | null {
  const descriptor = describeResource(resourceName);
  if (!descriptor || descriptor.mode === "rpc") return null;
  return createRepository(client, descriptor.table as TableName, descriptor);
}
