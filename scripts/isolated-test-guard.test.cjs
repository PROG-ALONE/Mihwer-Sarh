"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  assertIsolatedTestConfig,
  assertIsolatedTestStatus,
  assertNotPersonalHost
} = require("./isolated-test-guard.cjs");
const { assertPersonalConfig } = require("./local-personal-server.cjs");

const isolatedConfig = `project_id = "mihwer-isolated-test"\n\n[api]\nport = 54331\nschemas = ["public"]\n\n[db]\nport = 54332\n\n[auth.hook.custom_access_token]\nenabled = true\n`;
const personalConfig = `project_id = "mihwer-personal"\n\n[api]\nport = 54341\nschemas = ["public"]\n\n[db]\nport = 54342\n\n[auth]\nsigning_keys_path = "./signing_keys.json"\nsecret_key = "env(MIHWAR_PERSONAL_SECRET_KEY)"\n`;

test("test tooling accepts only the isolated project configuration", () => {
  assert.doesNotThrow(() => assertIsolatedTestConfig(isolatedConfig));
  assert.throws(() => assertIsolatedTestConfig(personalConfig), /not mihwer-isolated-test/);
  assert.throws(() => assertIsolatedTestConfig(isolatedConfig.replace("54331", "54341")), /ports/);
  assert.throws(() => assertIsolatedTestConfig(`${isolatedConfig}# copied from mihwer-personal\n`), /personal/);
});

test("test tooling refuses a running stack that is not the isolated endpoint", () => {
  assert.doesNotThrow(() => assertIsolatedTestStatus({
    API_URL: "http://127.0.0.1:54331", DB_URL: "postgresql://u:p@127.0.0.1:54332/postgres"
  }));
  assert.throws(() => assertIsolatedTestStatus({
    API_URL: "http://127.0.0.1:54341", DB_URL: "postgresql://u:p@127.0.0.1:54342/postgres"
  }), /isolated/);
  assert.throws(() => assertIsolatedTestStatus({
    API_URL: "http://127.0.0.1:54331", DB_URL: "postgresql://u:p@127.0.0.1:54342/postgres"
  }), /54332/);
  assert.throws(() => assertIsolatedTestStatus({}), /isolated/);
});

test("integration tests refuse personal hosts", () => {
  assert.doesNotThrow(() => assertNotPersonalHost("127.0.0.1:61234"));
  for (const host of ["127.0.0.1:4190", "127.0.0.1:54341", "localhost:54342"]) {
    assert.throws(() => assertNotPersonalHost(host), /personal/);
  }
});

test("personal server refuses the isolated test project and default-key configs", () => {
  assert.doesNotThrow(() => assertPersonalConfig(personalConfig));
  assert.throws(() => assertPersonalConfig(isolatedConfig), /mihwer-personal/);
  assert.throws(() => assertPersonalConfig(personalConfig.replace(/^secret_key.*$/m, "")), /custom keys/);
  assert.throws(() => assertPersonalConfig(`${personalConfig}\n[auth.hook.custom_access_token]\nenabled = true\n`), /mihwer-personal/);
});
