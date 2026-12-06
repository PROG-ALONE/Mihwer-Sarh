"use strict";

// Shared guard so destructive local test tooling can only reach the disposable
// `mihwer-isolated-test` stack and never the private `mihwer-personal` stack.
const ISOLATED_PROJECT_ID = "mihwer-isolated-test";
const ISOLATED_API_URL = "http://127.0.0.1:54331";
const ISOLATED_DB_PORT = "54332";
const PERSONAL_PORTS = new Set(["54340", "54341", "54342", "54343", "54345", "54346", "54347", "4190"]);

function refuse(reason) {
  throw new Error(`Refusing test run: ${reason}`);
}

function assertIsolatedTestConfig(config) {
  if (!/^project_id\s*=\s*"mihwer-isolated-test"\s*$/m.test(config)) refuse("project is not mihwer-isolated-test.");
  if (/mihwer-personal/.test(config)) refuse("configuration references the personal project.");
  if (!/^port\s*=\s*54331\s*$/m.test(config) || !/^port\s*=\s*54332\s*$/m.test(config)) {
    refuse("isolated API/DB ports 54331/54332 are not configured.");
  }
}

function assertIsolatedTestStatus(status) {
  if (status?.API_URL !== ISOLATED_API_URL) refuse("running API is not the isolated 127.0.0.1:54331 stack.");
  let dbUrl;
  try {
    dbUrl = new URL(status.DB_URL);
  } catch {
    refuse("isolated database URL is unavailable.");
  }
  if (dbUrl.hostname !== "127.0.0.1" || dbUrl.port !== ISOLATED_DB_PORT) refuse("running database is not on 127.0.0.1:54332.");
}

function assertNotPersonalHost(host) {
  const port = String(host || "").split(":").pop();
  if (PERSONAL_PORTS.has(port)) refuse(`host ${host} belongs to the personal environment.`);
}

module.exports = {
  ISOLATED_API_URL,
  ISOLATED_PROJECT_ID,
  PERSONAL_PORTS,
  assertIsolatedTestConfig,
  assertIsolatedTestStatus,
  assertNotPersonalHost
};
