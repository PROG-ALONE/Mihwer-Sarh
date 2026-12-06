"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { isolatedSupabaseStatus } = require("./isolated-supabase-status.cjs");

test("isolated status uses a bounded CLI call without logging credentials", () => {
  const run = (command, args, options) => {
    assert.equal(command, "supabase");
    assert.deepEqual(args, ["status", "--workdir", "/isolated", "-o", "json"]);
    assert.equal(options.timeout, 15_000);
    return { status: 0, stdout: JSON.stringify({ API_URL: "http://127.0.0.1:54331", ANON_KEY: "test-key" }) };
  };
  assert.equal(isolatedSupabaseStatus("/isolated", run).API_URL, "http://127.0.0.1:54331");
});

test("isolated status reports timeout, CLI failure and malformed output explicitly", () => {
  assert.throws(() => isolatedSupabaseStatus("/isolated", () => ({ error: { code: "ETIMEDOUT" } })), /isolated_supabase_status_timed_out/);
  assert.throws(() => isolatedSupabaseStatus("/isolated", () => ({ status: 1 })), /isolated_supabase_status_unavailable/);
  for (const stdout of ["not-json", "null", "[]"]) {
    assert.throws(() => isolatedSupabaseStatus("/isolated", () => ({ status: 0, stdout })), /isolated_supabase_status_invalid/);
  }
});
