"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const { createRequire } = require("node:module");
const { isEnabled, loadDisplayPreferences, saveDisplayPreferences } = require("./development-mode");

test("development mode permits direct local index files or an explicit HTTP loopback flag", () => {
  for (const url of [
    "http://127.0.0.1:4180/?mihwar-development=1",
    "http://localhost:4180/?mihwar-development=1#week",
    "file:///Users/example/Mihwer-Sarh/index.html",
    "file:///C:/Mihwer-Sarh/index.html#organizer"
  ]) assert.equal(isEnabled(url), true, url);
  for (const url of [
    "http://127.0.0.1:4180/",
    "http://127.0.0.1:4180/?mihwar-development=0",
    "http://127.0.0.1:4180/?mihwar-development=1&mihwar-development=1",
    "https://localhost/?mihwar-development=1",
    "https://example.com/?mihwar-development=1",
    "http://localhost.example.com/?mihwar-development=1",
    "file:///Users/example/other.html?mihwar-development=1",
    "file://remote.example/index.html",
    "not-a-url"
  ]) assert.equal(isEnabled(url), false, url);
});

test("development display preferences persist separately and reject invalid or failed storage", () => {
  const entries = new Map();
  const storage = {
    getItem: key => entries.has(key) ? entries.get(key) : null,
    setItem: (key, value) => entries.set(key, value)
  };
  assert.equal(loadDisplayPreferences(storage), null);
  saveDisplayPreferences(storage, { language: "en", theme: "light" });
  assert.deepEqual(loadDisplayPreferences(storage), { language: "en", theme: "light" });
  assert.deepEqual([...entries.keys()], ["mihwar-development-display-v1"]);
  assert.throws(() => saveDisplayPreferences(storage, { language: "en", theme: "unknown" }), /invalid_development_display_preferences/);
  entries.set("mihwar-development-display-v1", "{invalid");
  assert.throws(() => loadDisplayPreferences(storage), SyntaxError);
  assert.throws(() => saveDisplayPreferences({ setItem() { throw new Error("storage_denied"); } },
    { language: "ar", theme: "dark" }), /storage_denied/);
});

for (const href of ["http://127.0.0.1:4180/?mihwar-development=1", "file:///Users/example/Mihwer-Sarh/index.html"]) {
test(`local development leaves the original interface available without auth: ${href}`, () => {
  const mount = { innerHTML: "" };
  const attributes = {};
  const document = {
    body: { setAttribute: (name, value) => { attributes[name] = value; } },
    documentElement: { lang: "ar" },
    readyState: "loading",
    querySelector: selector => selector === "#mihwar-auth-root" ? mount : null,
    addEventListener() {}
  };
  let fetchCount = 0;
  const context = vm.createContext({
    URL, document, location: { href },
    require: createRequire(path.join(__dirname, "task-slice.js")),
    module: { exports: {} },
    AbortController, setInterval() {}, render() {},
    fetch: async () => { fetchCount += 1; throw new Error("unexpected_request"); }
  });
  for (const file of ["development-mode.js", "auth.js", "task-slice.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, file), "utf8"), context);
  }
  assert.equal(attributes["data-mihwar-auth"], "development");
  assert.match(mount.innerHTML, /لا توجد جلسة أو بيانات حساب/);
  assert.match(mount.innerHTML, /التعديلات مؤقتة/);
  assert.equal(context.MihwarSession, undefined);
  assert.equal(context.MihwarAuth, undefined);
  assert.equal(context.MihwarTaskSlice, undefined);
  assert.equal(fetchCount, 0);
});
}
