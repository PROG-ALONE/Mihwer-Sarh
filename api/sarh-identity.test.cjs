"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { MihwarAuthIdentityProvider } = require("./_lib/identity");

const productUser = "00000000-0000-4000-8000-000000000001";
const centralUser = "00000000-0000-4000-8000-000000000002";
const env = {
  MIHWAR_SARH_MODE: "linked",
  MIHWAR_SARH_URL: "http://127.0.0.1:54401",
  MIHWAR_SARH_ANON_KEY: "test-central-anon",
  MIHWAR_SUPABASE_URL: "http://127.0.0.1:54411",
  MIHWAR_SUPABASE_ANON_KEY: "test-product-anon",
  MIHWAR_SUPABASE_SERVICE_ROLE_KEY: "test-product-service"
};
const json = (value, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { "content-type": "application/json" }
});

function provider(centralStatus, snapshot) {
  return new MihwarAuthIdentityProvider({
    env,
    fetchImpl: async url => {
      const path = new URL(url).pathname;
      if (path === "/auth/v1/user") return json({ id: productUser, email_confirmed_at: "2026-01-01T00:00:00Z" });
      if (path === "/functions/v1/sarh-licensing") return json({
        status: centralStatus, product_subject: productUser, product_slug: "mihwer",
        sarh_user_id: centralUser, trial_started_at: "2026-01-01T00:00:00Z", verified_at: "2026-01-01T00:00:00Z"
      });
      if (path === "/rest/v1/rpc/sync_sarh_linked_access") return json(snapshot);
      throw new Error("unexpected_test_request");
    }
  });
}

test("the newest stored entitlement controls permissions, not an older central response", async () => {
  const revoked = await provider("lifetime", { synced: true, status: "revoked" }).verifyIdentity("test-token");
  assert.deepEqual(revoked.permissions, ["data:read"]);
  const active = await provider("trial_expired", { synced: true, status: "lifetime" }).verifyIdentity("test-token");
  assert.deepEqual(active.permissions, ["data:read", "data:write"]);
});

test("missing or unrecognized synchronized status fails closed", async () => {
  for (const snapshot of [{ synced: true }, { synced: true, status: "unknown" }, { synced: false, status: "lifetime" }]) {
    await assert.rejects(provider("lifetime", snapshot).verifyIdentity("test-token"), error =>
      error.code === "sarh_access_sync_failed" && error.status === 503);
  }
});

test("a verified Mihwar identity cannot bypass missing central SARH configuration", async () => {
  let requests = 0;
  const missingCentral = new MihwarAuthIdentityProvider({
    env: { ...env, MIHWAR_SARH_URL: "" },
    fetchImpl: async url => {
      requests += 1;
      assert.equal(new URL(url).pathname, "/auth/v1/user");
      return json({ id: productUser, email_confirmed_at: "2026-01-01T00:00:00Z" });
    }
  });
  await assert.rejects(missingCentral.verifyIdentity("test-token"), error =>
    error.code === "sarh_configuration_unavailable" && error.status === 503);
  assert.equal(requests, 1);
});
