"use strict";

const { spawnSync } = require("node:child_process");

const CONTAINER = "supabase_db_mihwer-isolated-test";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL = /^mihwar-(?:browser-)?(?:owner|other|second)-[0-9a-f-]{36}@example\.test$/;

function command(args, input) {
  const result = spawnSync("docker", args, { input, encoding: "utf8", timeout: 30000 });
  if (result.error || result.status !== 0) {
    throw new Error(`isolated_cleanup_command_failed:${result.error?.code || result.status}`);
  }
  return result.stdout.trim();
}

function orderedTables(tables, edges) {
  const children = new Map(tables.map(table => [table, new Set()]));
  for (const [child, parent] of edges) {
    if (children.has(child) && children.has(parent) && child !== parent) children.get(parent).add(child);
  }
  const result = [];
  const visiting = new Set();
  function visit(table) {
    if (result.includes(table)) return;
    if (visiting.has(table)) throw new Error("isolated_cleanup_cyclic_dependencies");
    visiting.add(table);
    for (const child of [...children.get(table)].sort()) visit(child);
    visiting.delete(table);
    result.push(table);
  }
  for (const table of [...tables].sort()) visit(table);
  const audit = result.indexOf("audit_events");
  if (audit !== -1) {
    result.splice(audit, 1);
    result.splice(result.indexOf("mihwer_users"), 0, "audit_events");
  }
  return result;
}

function isolatedSql() {
  const container = JSON.parse(command(["inspect", CONTAINER]))[0];
  const ports = container?.NetworkSettings?.Ports?.["5432/tcp"];
  if (container?.Config?.Labels?.["com.supabase.cli.project"] !== "mihwer-isolated-test" ||
      !Array.isArray(ports) || !ports.some(port => port.HostPort === "54332")) {
    throw new Error("isolated_cleanup_container_mismatch");
  }
  return function sql(query) {
    return command(["exec", "-i", CONTAINER, "psql", "-X", "-U", "postgres", "-d", "postgres", "-At", "-v", "ON_ERROR_STOP=1"], query);
  };
}

function cleanupIsolatedProfile(user) {
  if (!user || !UUID.test(user.id) || !EMAIL.test(user.email)) {
    throw new Error("isolated_cleanup_invalid_test_identity");
  }
  const sql = isolatedSql();
  const tables = JSON.parse(sql("SELECT json_agg(table_name) FROM information_schema.columns WHERE table_schema='public' AND column_name='owner_id';"));
  const edges = JSON.parse(sql("SELECT json_agg(json_build_array(child.relname,parent.relname)) FROM pg_constraint k JOIN pg_class child ON child.oid=k.conrelid JOIN pg_class parent ON parent.oid=k.confrelid JOIN pg_namespace n ON n.oid=child.relnamespace WHERE k.contype='f' AND n.nspname='public';"));
  tables.push("mihwer_users");
  const ordered = orderedTables(tables, edges);
  for (const table of ordered) {
    if (!/^[a-z][a-z0-9_]*$/.test(table)) throw new Error("isolated_cleanup_invalid_table");
  }
  const id = user.id;
  const email = user.email;
  const deletes = ordered.map(table => {
    const column = table === "mihwer_users" ? "id" : "owner_id";
    return `DELETE FROM public."${table}" WHERE "${column}" = '${id}'::uuid;`;
  }).join("\n");
  sql(`BEGIN;
DO $guard$
BEGIN
  IF EXISTS (SELECT 1 FROM auth.users WHERE id = '${id}'::uuid)
     OR NOT EXISTS (SELECT 1 FROM auth.audit_log_entries WHERE payload->>'action' = 'user_signedup'
       AND payload->'traits'->>'user_id' = '${id}' AND payload->'traits'->>'user_email' = '${email}')
     OR NOT EXISTS (SELECT 1 FROM auth.audit_log_entries WHERE payload->>'action' = 'user_deleted'
       AND payload->'traits'->>'user_id' = '${id}') THEN
    RAISE EXCEPTION 'isolated_cleanup_identity_not_verified';
  END IF;
END $guard$;
${deletes}
COMMIT;`);
}

async function cleanupTestUsers({ users, baseUrl, adminHeaders, fetchImpl = fetch }) {
  if (baseUrl !== "http://127.0.0.1:54331") throw new Error("isolated_cleanup_endpoint_mismatch");
  const failures = [];
  for (const user of [...users].reverse()) {
    try {
      if (!UUID.test(user.id) || !EMAIL.test(user.email)) throw new Error("isolated_cleanup_invalid_test_identity");
      const sql = isolatedSql();
      const matched = sql(`SELECT count(*) FROM auth.users WHERE id = '${user.id}'::uuid AND email = '${user.email}';`);
      if (matched !== "1") throw new Error("isolated_cleanup_live_identity_mismatch");
      const deleted = await fetchImpl(`${baseUrl}/auth/v1/admin/users/${user.id}`, {
        method: "DELETE", headers: adminHeaders
      });
      if (!deleted.ok) throw new Error(`local_test_user_cleanup_failed:${deleted.status}`);
      cleanupIsolatedProfile(user);
    } catch (error) {
      failures.push(error.message);
    }
  }
  if (failures.length) throw new Error(`isolated_cleanup_failed:${failures.join(",")}`);
}

module.exports = { cleanupTestUsers, cleanupIsolatedProfile, orderedTables };
