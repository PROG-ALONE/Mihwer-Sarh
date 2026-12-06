"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const handler = require("./v1/auth-config");

function response() {
  return {
    headers: {},
    statusCode: 200,
    body: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(value) { this.statusCode = value; return this; },
    json(value) { this.body = value; return this; }
  };
}

test("public auth configuration exposes only the dedicated project's URL and anon key", (t) => {
  const previousUrl = process.env.MIHWAR_SUPABASE_URL;
  const previousKey = process.env.MIHWAR_SUPABASE_ANON_KEY;
  const previousEmail = process.env.MIHWAR_AUTH_EMAIL_ENABLED;
  const previousPhone = process.env.MIHWAR_AUTH_PHONE_ENABLED;
  const previousMode = process.env.MIHWAR_SARH_MODE;
  t.after(() => {
    if (previousUrl === undefined) delete process.env.MIHWAR_SUPABASE_URL;
    else process.env.MIHWAR_SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.MIHWAR_SUPABASE_ANON_KEY;
    else process.env.MIHWAR_SUPABASE_ANON_KEY = previousKey;
    if (previousEmail === undefined) delete process.env.MIHWAR_AUTH_EMAIL_ENABLED;
    else process.env.MIHWAR_AUTH_EMAIL_ENABLED = previousEmail;
    if (previousPhone === undefined) delete process.env.MIHWAR_AUTH_PHONE_ENABLED;
    else process.env.MIHWAR_AUTH_PHONE_ENABLED = previousPhone;
    if (previousMode === undefined) delete process.env.MIHWAR_SARH_MODE;
    else process.env.MIHWAR_SARH_MODE = previousMode;
  });
  process.env.MIHWAR_SUPABASE_URL = "https://mihwer-project.supabase.co";
  process.env.MIHWAR_SUPABASE_ANON_KEY = "public-anon-key";
  process.env.MIHWAR_AUTH_EMAIL_ENABLED = "true";
  process.env.MIHWAR_AUTH_PHONE_ENABLED = "false";
  process.env.MIHWAR_SARH_MODE = "disabled";

  const result = response();
  handler({ method: "GET" }, result);
  assert.equal(result.statusCode, 200);
  assert.deepEqual(result.body, {
    supabaseUrl: "https://mihwer-project.supabase.co",
    supabaseAnonKey: "public-anon-key",
    emailAuthEnabled: true,
    phoneAuthEnabled: false,
    sarhAccountOrigin: null
  });
  assert.equal(result.headers["Cache-Control"], "no-store, max-age=0");
  assert.equal(JSON.stringify(result.body).includes("service_role"), false);
});

test("linked auth configuration exposes the configured SARH account origin", (t) => {
  const names = ["MIHWAR_SUPABASE_URL", "MIHWAR_SUPABASE_ANON_KEY", "MIHWAR_SARH_MODE", "MIHWAR_SARH_ACCOUNT_ORIGIN"];
  const previous = Object.fromEntries(names.map(name => [name, process.env[name]]));
  t.after(() => {
    for (const name of names) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    }
  });
  process.env.MIHWAR_SUPABASE_URL = "https://mihwer-project.supabase.co";
  process.env.MIHWAR_SUPABASE_ANON_KEY = "public-anon-key";
  process.env.MIHWAR_SARH_MODE = "linked";
  process.env.MIHWAR_SARH_ACCOUNT_ORIGIN = "https://account.example.test";

  const result = response();
  handler({ method: "GET" }, result);
  assert.equal(result.statusCode, 200);
  assert.equal(result.body.sarhAccountOrigin, "https://account.example.test");
});

test("public auth configuration fails closed for missing or untrusted project settings", (t) => {
  const previousUrl = process.env.MIHWAR_SUPABASE_URL;
  const previousKey = process.env.MIHWAR_SUPABASE_ANON_KEY;
  t.after(() => {
    if (previousUrl === undefined) delete process.env.MIHWAR_SUPABASE_URL;
    else process.env.MIHWAR_SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.MIHWAR_SUPABASE_ANON_KEY;
    else process.env.MIHWAR_SUPABASE_ANON_KEY = previousKey;
  });
  process.env.MIHWAR_SUPABASE_URL = "https://untrusted.example.test";
  process.env.MIHWAR_SUPABASE_ANON_KEY = "public-anon-key";
  const unsafe = response();
  handler({ method: "GET" }, unsafe);
  assert.equal(unsafe.statusCode, 503);
  assert.deepEqual(unsafe.body, { error: "Mihwar authentication is not configured." });

  delete process.env.MIHWAR_SUPABASE_URL;
  const missing = response();
  handler({ method: "GET" }, missing);
  assert.equal(missing.statusCode, 503);
});

test("public auth configuration rejects non-GET requests", () => {
  const result = response();
  handler({ method: "POST" }, result);
  assert.equal(result.statusCode, 405);
  assert.equal(result.headers.Allow, "GET");
});
