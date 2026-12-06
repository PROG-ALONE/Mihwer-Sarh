"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { cleanupTestUsers, cleanupIsolatedProfile, orderedTables } = require("./cleanup-isolated-test-users.cjs");

test("isolated cleanup orders children before parents and audit last", () => {
  const result = orderedTables(["mihwer_users", "tasks", "task_subtasks", "audit_events"], [
    ["tasks", "mihwer_users"], ["task_subtasks", "tasks"], ["audit_events", "mihwer_users"]
  ]);
  assert.ok(result.indexOf("task_subtasks") < result.indexOf("tasks"));
  assert.ok(result.indexOf("tasks") < result.indexOf("audit_events"));
  assert.ok(result.indexOf("audit_events") < result.indexOf("mihwer_users"));
});

test("isolated cleanup rejects cycles and non-test identities", () => {
  assert.throws(() => orderedTables(["a", "b"], [["a", "b"], ["b", "a"]]), /cyclic/);
  assert.throws(() => cleanupIsolatedProfile({ id: "invalid", email: "owner@example.com" }), /invalid_test_identity/);
});

test("cleanup refuses the personal endpoint before making any request", async () => {
  let called = false;
  await assert.rejects(cleanupTestUsers({
    users: [], baseUrl: "http://127.0.0.1:54341", adminHeaders: {},
    fetchImpl: async () => { called = true; }
  }), /endpoint_mismatch/);
  assert.equal(called, false);
});
