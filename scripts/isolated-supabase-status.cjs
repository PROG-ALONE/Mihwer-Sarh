"use strict";

const { spawnSync } = require("node:child_process");

function isolatedSupabaseStatus(workdir, run = spawnSync) {
  const result = run("supabase", ["status", "--workdir", workdir, "-o", "json"], {
    encoding: "utf8",
    timeout: 15_000
  });
  if (result.error?.code === "ETIMEDOUT") {
    throw new Error("isolated_supabase_status_timed_out: Docker or the local Supabase stack is not responding.");
  }
  if (result.error || result.status !== 0) {
    throw new Error("isolated_supabase_status_unavailable: check Docker and the isolated local Supabase stack.");
  }
  let status;
  try {
    status = JSON.parse(result.stdout);
  } catch {
    throw new Error("isolated_supabase_status_invalid: Supabase returned invalid status data.");
  }
  if (!status || typeof status !== "object" || Array.isArray(status)) {
    throw new Error("isolated_supabase_status_invalid: Supabase returned invalid status data.");
  }
  return status;
}

module.exports = { isolatedSupabaseStatus };
