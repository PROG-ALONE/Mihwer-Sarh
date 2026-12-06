"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const vm = require("node:vm");
const { createAuthController, projectConfig } = require("./auth");

function createFixture({ emailAuthEnabled = true, phoneAuthEnabled = true } = {}) {
  let session = null;
  let authListener = null;
  let authFetch = null;
  const calls = [];
  const emit = (event, nextSession) => {
    session = nextSession;
    authListener?.(event, nextSession);
  };
  const auth = {
    onAuthStateChange(listener) {
      authListener = listener;
      return { data: { subscription: { unsubscribe() { authListener = null; } } } };
    },
    async getSession() {
      return { data: { session }, error: null };
    },
    async signUp(input) {
      calls.push(["signUp", input]);
      return {
        data: { user: { email: input.email, email_confirmed_at: null }, session: null },
        error: null
      };
    },
    async verifyOtp(input) {
      calls.push(["verifyOtp", input]);
      const nextSession = {
        access_token: "mihwar-access-token",
        user: {
          id: "00000000-0000-4000-8000-000000000001",
          ...(input.phone
            ? { phone: input.phone, phone_confirmed_at: "2026-11-23T12:00:00Z" }
            : { email: input.email, email_confirmed_at: "2026-11-23T12:00:00Z" })
        }
      };
      emit("SIGNED_IN", nextSession);
      return { data: { session: nextSession, user: nextSession.user }, error: null };
    },
    async signInWithPassword(input) {
      calls.push(["signInWithPassword", input]);
      const nextSession = {
        access_token: "mihwar-access-token",
        user: {
          id: "00000000-0000-4000-8000-000000000001",
          ...(input.phone
            ? { phone: input.phone, phone_confirmed_at: "2026-11-23T12:00:00Z" }
            : { email: input.email, email_confirmed_at: "2026-11-23T12:00:00Z" })
        }
      };
      emit("SIGNED_IN", nextSession);
      return { data: { session: nextSession, user: nextSession.user }, error: null };
    },
    async resetPasswordForEmail(email) {
      calls.push(["resetPasswordForEmail", email]);
      return { error: null };
    },
    async signInWithOtp(input) {
      calls.push(["signInWithOtp", input]);
      return { error: null };
    },
    async resend(input) {
      calls.push(["resend", input]);
      return { error: null };
    },
    async updateUser(input) {
      calls.push(["updateUser", input]);
      return { error: null };
    },
    async signOut() {
      calls.push(["signOut"]);
      emit("SIGNED_OUT", null);
      return { error: null };
    }
  };
  let clientOptions;
  let requestedConfig;
  const root = {
    document: { querySelector: () => null },
    async fetch(path, options) {
      if (authFetch && String(path).includes("/auth/v1/token")) return authFetch(path, options);
      requestedConfig = { path, options };
      return {
        ok: true,
        async json() {
          return {
            supabaseUrl: "http://127.0.0.1:54321",
            supabaseAnonKey: "test-anon-key",
            emailAuthEnabled,
            phoneAuthEnabled
          };
        }
      };
    },
    supabase: {
      createClient(url, key, options) {
        clientOptions = { url, key, options };
        return { auth };
      }
    }
  };
  const controller = createAuthController({ root, document: root.document });
  return {
    auth,
    calls,
    controller,
    emit,
    setAuthFetch(handler) { authFetch = handler; },
    get clientOptions() { return clientOptions; },
    get requestedConfig() { return requestedConfig; }
  };
}

test("a confirmed invalid refresh clears the matching session but not a replacement session", async () => {
  const fixture = createFixture();
  await fixture.controller.initialize();
  const session = token => ({
    access_token: "test-access",
    refresh_token: token,
    user: { id: "00000000-0000-4000-8000-000000000001", email_confirmed_at: "2026-11-23T12:00:00Z" }
  });
  fixture.setAuthFetch(async () => new Response(
    JSON.stringify({ error_code: "refresh_token_not_found" }),
    { status: 400, headers: { "content-type": "application/json" } }
  ));
  const fetchAuth = fixture.clientOptions.options.global.fetch;
  const refresh = token => fetchAuth("http://127.0.0.1:54321/auth/v1/token?grant_type=refresh_token", {
    method: "POST", body: JSON.stringify({ refresh_token: token })
  });

  fixture.emit("SIGNED_IN", session("old-test-refresh"));
  await refresh("old-test-refresh");
  fixture.emit("SIGNED_IN", session("new-test-refresh"));
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(fixture.controller.state.session.refresh_token, "new-test-refresh");
  assert.equal(fixture.calls.filter(call => call[0] === "signOut").length, 0);

  await refresh("new-test-refresh");
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(fixture.controller.state.session, null);
  assert.equal(fixture.controller.state.stage, "expired");
  assert.equal(fixture.calls.filter(call => call[0] === "signOut").length, 1);
});

test("transient auth failures and unrelated endpoints do not invalidate a Mihwar session", async () => {
  const fixture = createFixture();
  await fixture.controller.initialize();
  const session = {
    access_token: "test-access", refresh_token: "test-refresh",
    user: { id: "00000000-0000-4000-8000-000000000001", email_confirmed_at: "2026-11-23T12:00:00Z" }
  };
  fixture.emit("SIGNED_IN", session);
  const fetchAuth = fixture.clientOptions.options.global.fetch;
  const options = { method: "POST", body: JSON.stringify({ refresh_token: "test-refresh" }) };
  fixture.setAuthFetch(async () => new Response("unavailable", { status: 503 }));
  await fetchAuth("http://127.0.0.1:54321/auth/v1/token?grant_type=refresh_token", options);
  fixture.setAuthFetch(async () => new Response(
    JSON.stringify({ error_code: "refresh_token_not_found" }), { status: 400 }
  ));
  await fetchAuth("http://127.0.0.1:54321/auth/v1/token?grant_type=password", options);
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(fixture.controller.state.session, session);
  assert.equal(fixture.calls.filter(call => call[0] === "signOut").length, 0);
});

test("journey account offset follows account resizing and body layout changes", () => {
  let bottom = 123.2;
  const updates = [];
  const observers = {};
  const mount = {
    addEventListener() {},
    querySelector() { return null; },
    getBoundingClientRect() { return { bottom }; }
  };
  const body = { setAttribute() {} };
  const document = {
    body,
    documentElement: { style: { setProperty: (...args) => updates.push(args) } },
    querySelector: () => mount
  };
  const root = {
    document,
    addEventListener() {},
    ResizeObserver: class {
      constructor(callback) { observers.resize = callback; }
      observe(target) { assert.equal(target, mount); }
    },
    MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(target, options) {
        if (target === body) {
          observers.mutation = this.callback;
          assert.deepEqual(options.attributeFilter, ["class", "data-mihwar-auth"]);
        } else {
          assert.equal(target, document.documentElement);
          assert.deepEqual(options.attributeFilter, ["lang"]);
        }
      }
    }
  };
  createAuthController({ root, document });
  assert.deepEqual(updates.at(-1), ["--mihwar-auth-bottom", "124px"]);
  bottom = 201.1;
  observers.resize();
  assert.deepEqual(updates.at(-1), ["--mihwar-auth-bottom", "202px"]);
  bottom = 88;
  observers.mutation();
  assert.deepEqual(updates.at(-1), ["--mihwar-auth-bottom", "88px"]);
});

test("account labels follow language changes without replacing the email or button", () => {
  const label = { textContent: "" };
  const button = { textContent: "" };
  const bar = {
    setAttribute(name, value) { this[name] = value; },
    querySelector(selector) {
      if (selector === "[data-auth-account-label]") return label;
      if (selector === "[data-auth-action=signout]") return button;
      return null;
    }
  };
  const mount = {
    addEventListener() {},
    querySelector(selector) { return selector === ".mihwar-auth-bar" ? bar : null; }
  };
  const document = { body: { setAttribute() {} }, documentElement: { lang: "ar" }, querySelector: () => mount };
  let languageChanged;
  const root = {
    document,
    addEventListener() {},
    MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(target) { if (target === document.documentElement) languageChanged = this.callback; }
    }
  };
  createAuthController({ root, document });
  document.documentElement.lang = "en";
  languageChanged();
  assert.equal(label.textContent, "Account: ");
  assert.equal(button.textContent, "Sign out");
  assert.equal(bar["aria-label"], "Mihwar account");
  document.documentElement.lang = "ar";
  languageChanged();
  assert.equal(label.textContent, "الحساب: ");
  assert.equal(button.textContent, "تسجيل الخروج");
});

test("auth config permits only dedicated Supabase project origins", () => {
  assert.deepEqual(projectConfig({
    supabaseUrl: "https://mihwer-project.supabase.co/",
    supabaseAnonKey: "public-anon-key"
  }), {
    url: "https://mihwer-project.supabase.co",
    key: "public-anon-key"
  });

  for (const supabaseUrl of [
    "https://untrusted.example.test",
    "https://mihwer-project.supabase.co.evil.example",
    "http://mihwer-project.supabase.co",
    "http://localhost",
    "https://mihwer-project.supabase.co/path"
  ]) {
    assert.throws(() => projectConfig({ supabaseUrl, supabaseAnonKey: "public-anon-key" }));
  }
});

test("browser bootstrap handles unavailable auth configuration without an unhandled rejection", async () => {
  const context = vm.createContext({
    document: { querySelector: () => null },
    fetch: async () => ({ ok: false }),
    URL
  });
  vm.runInContext(fs.readFileSync(require.resolve("./auth.js"), "utf8"), context);
  await new Promise(resolve => setImmediate(resolve));
  assert.match(context.MihwarAuth.state.message, /غير مهيأة/);
  assert.ok(context.MihwarAuth.state.error);
  assert.equal(context.MihwarAuth.state.session, null);
});

test("independent auth supports signup, email confirmation, sign in, and persisted session access", async () => {
  const fixture = createFixture();
  await fixture.controller.initialize();
  assert.deepEqual(fixture.requestedConfig, {
    path: "/api/v1/auth-config",
    options: { headers: { accept: "application/json" }, cache: "no-store" }
  });
  assert.equal(fixture.clientOptions.options.auth.storageKey, "mihwar-independent-auth-v1");
  assert.equal(fixture.clientOptions.options.auth.persistSession, true);
  assert.equal(fixture.clientOptions.options.auth.autoRefreshToken, true);
  assert.equal(fixture.clientOptions.options.auth.detectSessionInUrl, false);

  await fixture.controller.signUp("person@example.test", "twelve-character-password");
  assert.equal(fixture.controller.state.stage, "verify");
  assert.equal(fixture.controller.state.session, null);
  await fixture.controller.verifyEmail("person@example.test", "123456");
  assert.equal(fixture.controller.state.session.user.email_confirmed_at, "2026-11-23T12:00:00Z");
  assert.equal(fixture.controller.state.message, "تم تأكيد البريد وتسجيل الدخول إلى مِحوَر.");
  assert.equal(await fixture.controller.sessionProvider.getAccessToken(), "mihwar-access-token");

  await fixture.controller.signOut();
  assert.equal(await fixture.controller.sessionProvider.getAccessToken(), null);
  await fixture.controller.signIn("person@example.test", "twelve-character-password");
  assert.equal(fixture.controller.state.session.user.email, "person@example.test");
  assert.deepEqual(fixture.calls.map(call => call[0]), [
    "signUp", "verifyOtp", "signOut", "signInWithPassword"
  ]);
});

test("independent auth supports email recovery and rejects mismatched passwords", async () => {
  const fixture = createFixture();
  await fixture.controller.initialize();
  await fixture.controller.requestPasswordReset("person@example.test");
  assert.equal(fixture.controller.state.stage, "setpassword");
  await assert.rejects(
    fixture.controller.completePasswordReset(
      "person@example.test", "123456", "twelve-character-password", "different-password"
    ),
    /كلمتا المرور غير متطابقتين/
  );
  await fixture.controller.completePasswordReset(
    "person@example.test",
    "123456",
    "twelve-character-password",
    "twelve-character-password"
  );
  assert.equal(fixture.controller.state.stage, "signin");
  assert.equal(fixture.controller.state.session, null);
  assert.deepEqual(fixture.calls.map(call => call[0]), [
    "resetPasswordForEmail", "verifyOtp", "updateUser", "signOut"
  ]);
});

test("phone OTP flows are gated by provider configuration and verify ownership identity", async () => {
  const fixture = createFixture();
  await fixture.controller.initialize();
  await fixture.controller.signUpPhone("+966500000000", "twelve-character-password");
  assert.equal(fixture.controller.state.stage, "verifyphone");
  await fixture.controller.verifyPhone("+966500000000", "123456");
  assert.equal(fixture.controller.state.session.user.phone_confirmed_at, "2026-11-23T12:00:00Z");
  await fixture.controller.requestPhoneOtp("+966500000000");
  assert.equal(fixture.controller.state.stage, "verifyphone");
  await fixture.controller.verifyPhone("+966500000000", "654321");
  await fixture.controller.requestPhoneOtp("+966500000000", "recovery");
  assert.equal(fixture.controller.state.stage, "setphonepassword");
  await fixture.controller.completePhonePasswordReset(
    "+966500000000", "123456", "new-twelve-character-password", "new-twelve-character-password"
  );
  await fixture.controller.resendVerification("phone", "+966500000000");
  assert.deepEqual(fixture.calls.map(call => call[0]), [
    "signUp", "verifyOtp", "signInWithOtp", "verifyOtp", "signInWithOtp",
    "verifyOtp", "updateUser", "signOut", "resend"
  ]);
});

test("phone auth fails closed when SMS provider is not configured", async () => {
  const fixture = createFixture();
  await fixture.controller.initialize();
  fixture.controller.state.authConfig.phoneAuthEnabled = false;
  await assert.rejects(
    fixture.controller.signUpPhone("+966500000000", "twelve-character-password"),
    /لم يتم إعداد مزود SMS فعلي/
  );
  assert.equal(fixture.calls.length, 0);
});

test("returning users can request a passwordless email link without creating a user", async () => {
  const fixture = createFixture();
  await fixture.controller.requestEmailLink(" user@example.test ");
  assert.deepEqual(fixture.calls.at(-1), ["signInWithOtp", {
    email: "user@example.test", options: { shouldCreateUser: false }
  }]);
  assert.equal(fixture.controller.state.stage, "emailpending");
  assert.equal(await fixture.controller.sessionProvider.getAccessToken(), null);
});

test("regular signup remains available without story onboarding state", async () => {
  const fixture = createFixture();
  await fixture.controller.initialize();
  const form = {
    dataset: { authForm: "signup" },
    querySelector(selector) {
      if (selector === 'button[type="submit"]') return { disabled: false, isConnected: true };
      if (selector === '[name="email"]') return { value: "new@example.test" };
      if (selector === '[name="password"]') return { value: "twelve-character-password" };
      return null;
    }
  };
  await fixture.controller.submit(form);
  assert.ok(fixture.calls.some(([name]) => name === "signUp"));
  assert.equal(fixture.controller.state.stage, "verify");
  assert.equal(Object.hasOwn(fixture.controller.state, "storyName"), false);
  assert.equal(typeof fixture.controller.requestStoryOtp, "undefined");
});

test("a failed phone verification never opens an authenticated session", async () => {
  const fixture = createFixture();
  await fixture.controller.initialize();
  fixture.auth.verifyOtp = async () => ({ error: new Error("invalid code") });
  await assert.rejects(fixture.controller.verifyPhone("+966500000000", "123456"), /invalid code/);
  assert.equal(fixture.controller.state.session, null);
  assert.equal(await fixture.controller.sessionProvider.getAccessToken(), null);
});

test("email callback scrubs its authorization code before exchanging it and restores only a verified session", async () => {
  const calls = [];
  let session = null;
  const root = {
    document: { querySelector: () => null },
    location: { href: "http://127.0.0.1:4181/index.html?code=one-time-code#day" },
    history: { state: null, replaceState(_state, _title, url) { calls.push(["clean", url]); } },
    fetch: async () => ({ ok: true, json: async () => ({
      supabaseUrl: "http://127.0.0.1:54321", supabaseAnonKey: "test-anon-key",
      emailAuthEnabled: true, phoneAuthEnabled: false
    }) }),
    supabase: { createClient: () => ({ auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      async exchangeCodeForSession(code) {
        calls.push(["exchange", code]);
        session = { access_token: "verified", user: { email: "a@example.test", email_confirmed_at: "2026-11-27T00:00:00Z" } };
        return { data: { session }, error: null };
      },
      async getSession() { return { data: { session }, error: null }; }
    } }) }
  };
  const controller = createAuthController({ root, document: root.document });
  await controller.initialize();
  assert.deepEqual(calls, [
    ["clean", "http://127.0.0.1:4181/index.html#day"],
    ["exchange", "one-time-code"]
  ]);
  assert.equal(await controller.sessionProvider.getAccessToken(), "verified");
});

test("failed email callback is not treated as an authenticated session", async () => {
  const calls = [];
  const root = {
    document: { querySelector: () => null },
    location: { href: "http://127.0.0.1:4181/?code=expired" },
    history: { replaceState(_state, _title, url) { calls.push(url); } },
    fetch: async () => ({ ok: true, json: async () => ({ supabaseUrl: "http://127.0.0.1:54321", supabaseAnonKey: "key" }) }),
    supabase: { createClient: () => ({ auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      async exchangeCodeForSession() { return { error: new Error("expired link") }; }
    } }) }
  };
  const controller = createAuthController({ root, document: root.document });
  await assert.rejects(controller.initialize(), /expired link/);
  assert.equal(controller.state.session, null);
  assert.equal(calls[0], "http://127.0.0.1:4181/");
});

test("phone operations load provider configuration before enforcing its availability", async () => {
  const enabled = createFixture();
  await enabled.controller.signUpPhone("+966500000000", "twelve-character-password");
  assert.equal(enabled.calls[0][0], "signUp");
  const disabled = createFixture({ phoneAuthEnabled: false });
  await assert.rejects(disabled.controller.signUpPhone("+966500000000", "twelve-character-password"), /لم يتم إعداد مزود SMS/);
  assert.equal(disabled.calls.length, 0);
});

test("email registration and recovery fail closed when delivery is not configured", async () => {
  const fixture = createFixture();
  await fixture.controller.initialize();
  fixture.controller.state.authConfig.emailAuthEnabled = false;
  await assert.rejects(
    fixture.controller.signUp("person@example.test", "twelve-character-password"),
    /لم يتم إعداد مزود بريد فعلي/
  );
  await assert.rejects(
    fixture.controller.requestPasswordReset("person@example.test"),
    /لم يتم إعداد مزود بريد فعلي/
  );
  assert.equal(fixture.calls.length, 0);
});

test("email registration and recovery initialize configuration before checking delivery availability", async () => {
  const signup = createFixture({ emailAuthEnabled: false });
  await assert.rejects(signup.controller.signUp("person@example.test", "twelve-character-password"), /لم يتم إعداد مزود بريد فعلي/);
  assert.equal(signup.calls.length, 0);
  const recovery = createFixture({ emailAuthEnabled: false });
  await assert.rejects(recovery.controller.requestPasswordReset("person@example.test"), /لم يتم إعداد مزود بريد فعلي/);
  assert.equal(recovery.calls.length, 0);
  const resend = createFixture({ emailAuthEnabled: false });
  await assert.rejects(resend.controller.resendVerification("email", "person@example.test"), /لم يتم إعداد مزود بريد فعلي/);
  assert.equal(resend.calls.length, 0);
});

test("recovery sessions remain private until the password update and sign-out finish", async () => {
  for (const phone of [false, true]) {
    const fixture = createFixture();
    await fixture.controller.initialize();
    const sessions = [];
    fixture.controller.sessionProvider.subscribe(session => sessions.push(session));
    await new Promise(resolve => setImmediate(resolve));
    sessions.length = 0;
    let releaseUpdate;
    let enteredUpdate;
    const entered = new Promise(resolve => { enteredUpdate = resolve; });
    const wait = new Promise(resolve => { releaseUpdate = resolve; });
    fixture.auth.updateUser = async () => { enteredUpdate(); await wait; return { error: null }; };
    const reset = phone
      ? fixture.controller.completePhonePasswordReset("+966500000000", "123456", "twelve-character-password", "twelve-character-password")
      : fixture.controller.completePasswordReset("person@example.test", "123456", "twelve-character-password", "twelve-character-password");
    await entered;
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(fixture.controller.state.session, null);
    assert.equal(await fixture.controller.sessionProvider.getAccessToken(), null);
    assert.ok(sessions.every(session => session === null));
    releaseUpdate();
    await reset;
    assert.equal(fixture.controller.state.stage, "signin");
    assert.equal(await fixture.controller.sessionProvider.getAccessToken(), null);
  }
});

test("failed recovery updates sign out locally; failed cleanup blocks the recovery session", async () => {
  const cleaned = createFixture();
  await cleaned.controller.initialize();
  cleaned.auth.updateUser = async () => ({ error: new Error("update_failed") });
  let localSignOut = false;
  cleaned.auth.signOut = async options => {
    localSignOut = options?.scope === "local";
    cleaned.emit("SIGNED_OUT", null);
    return { error: null };
  };
  await assert.rejects(
    cleaned.controller.completePasswordReset("person@example.test", "123456", "twelve-character-password", "twelve-character-password"),
    /update_failed/
  );
  assert.equal(localSignOut, true);
  assert.equal(await cleaned.controller.sessionProvider.getAccessToken(), null);

  const fixture = createFixture();
  await fixture.controller.initialize();
  fixture.auth.updateUser = async () => ({ error: new Error("update_failed") });
  fixture.auth.signOut = async () => ({ error: new Error("signout_failed") });
  await assert.rejects(
    fixture.controller.completePasswordReset("person@example.test", "123456", "twelve-character-password", "twelve-character-password"),
    /تعذر إنهاء جلسة الاستعادة/
  );
  assert.equal(fixture.controller.state.session, null);
  assert.equal(await fixture.controller.sessionProvider.getAccessToken(), null);
  let localCleanup = false;
  fixture.auth.signOut = async options => {
    localCleanup = options?.scope === "local";
    fixture.emit("SIGNED_OUT", null);
    return { error: null };
  };
  await fixture.controller.signIn("person@example.test", "twelve-character-password");
  assert.equal(localCleanup, true);
  assert.ok(fixture.controller.state.session?.user);
});

test("unverified sessions never unlock private routes and return to the verification screen", async () => {
  const fixture = createFixture();
  await fixture.controller.initialize();
  const sessions = [];
  fixture.controller.sessionProvider.subscribe(session => sessions.push(session));
  fixture.emit("SIGNED_IN", {
    access_token: "unverified-token",
    user: { id: "00000000-0000-4000-8000-000000000001", email: "pending@example.test" }
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(fixture.controller.state.session, null);
  assert.equal(fixture.controller.state.stage, "verify");
  assert.match(fixture.controller.state.message, /تأكيد البريد أو الهاتف/);
  assert.equal(sessions.some(Boolean), false);
  assert.equal(await fixture.controller.sessionProvider.getAccessToken(), null);
});

test("an unverified restored session is cleared and retains the verification message", async () => {
  const fixture = createFixture();
  fixture.auth.getSession = async () => ({
    data: { session: {
      access_token: "unverified-token",
      user: { email: "pending@example.test" }
    } },
    error: null
  });
  await fixture.controller.initialize();
  assert.equal(fixture.controller.state.session, null);
  assert.equal(fixture.controller.state.stage, "verify");
  assert.match(fixture.controller.state.message, /تأكيد البريد أو الهاتف/);
  assert.equal(fixture.controller.state.messageKind, "error");
  assert.ok(fixture.calls.some(([name]) => name === "signOut"));
});

test("session lookup failures are surfaced and fail closed to subscribers", async () => {
  const fixture = createFixture();
  await fixture.controller.initialize();
  fixture.auth.getSession = async () => ({
    data: { session: null },
    error: new Error("session_lookup_failed")
  });
  const sessions = [];
  fixture.controller.sessionProvider.subscribe(session => sessions.push(session));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(sessions, [null]);
  assert.equal(fixture.controller.state.session, null);
  assert.equal(fixture.controller.state.message, "session_lookup_failed");
  assert.equal(fixture.controller.state.messageKind, "error");
});

test("a failed session lookup clears all subscribers", async () => {
  const fixture = createFixture();
  await fixture.controller.initialize();
  let resolveLookup;
  fixture.auth.getSession = () => new Promise(resolve => { resolveLookup = resolve; });
  const first = [], second = [];
  fixture.controller.sessionProvider.subscribe(session => first.push(session));
  fixture.controller.sessionProvider.subscribe(session => second.push(session));
  resolveLookup({ data: { session: null }, error: new Error("session_lookup_failed") });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(first, [null]);
  assert.deepEqual(second, [null]);
});

test("a stale session lookup cannot restore a session after sign out", async () => {
  const fixture = createFixture();
  await fixture.controller.initialize();
  let resolveLookup;
  fixture.auth.getSession = () => new Promise(resolve => { resolveLookup = resolve; });
  const sessions = [];
  fixture.controller.sessionProvider.subscribe(session => sessions.push(session));
  fixture.emit("SIGNED_OUT", null);
  resolveLookup({ data: { session: {
    access_token: "old-token",
    user: { email_confirmed_at: "2026-11-23T12:00:00Z" }
  } }, error: null });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(sessions, [null]);
  assert.equal(fixture.controller.state.session, null);
});

test("a superseded sign-in event is not published after immediate sign-out", async () => {
  const fixture = createFixture();
  await fixture.controller.initialize();
  const sessions = [];
  fixture.controller.sessionProvider.subscribe(session => sessions.push(session));
  fixture.emit("SIGNED_IN", {
    access_token: "old-token",
    user: { email_confirmed_at: "2026-11-23T12:00:00Z" }
  });
  fixture.emit("SIGNED_OUT", null);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(sessions, [null]);
});

test("failed initialization unsubscribes its client and rejects later auth events", async () => {
  const fixture = createFixture();
  fixture.auth.getSession = async () => ({ data: { session: null }, error: new Error("initial_lookup_failed") });
  const sessions = [];
  fixture.controller.sessionProvider.subscribe(session => sessions.push(session));
  await assert.rejects(fixture.controller.initialize(), /initial_lookup_failed/);
  fixture.emit("SIGNED_IN", {
    access_token: "old-token",
    user: { email_confirmed_at: "2026-11-23T12:00:00Z" }
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(fixture.controller.state.client, null);
  assert.equal(fixture.controller.state.session, null);
  assert.deepEqual(sessions, [null]);
});

test("initialization does not publish an auth event before session lookup succeeds", async () => {
  const fixture = createFixture();
  let resolveLookup;
  fixture.auth.getSession = () => new Promise(resolve => { resolveLookup = resolve; });
  const sessions = [];
  fixture.controller.sessionProvider.subscribe(session => sessions.push(session));
  const initialization = fixture.controller.initialize();
  await new Promise(resolve => setImmediate(resolve));
  fixture.emit("SIGNED_IN", {
    access_token: "pending-token",
    user: { email_confirmed_at: "2026-11-23T12:00:00Z" }
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(sessions, []);
  resolveLookup({ data: { session: null }, error: new Error("initial_lookup_failed") });
  await assert.rejects(initialization, /initial_lookup_failed/);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(sessions, [null]);
  assert.equal(fixture.controller.state.session, null);
});

test("sign out during initial lookup takes precedence over an older restored session", async () => {
  const fixture = createFixture();
  let resolveLookup;
  fixture.auth.getSession = () => new Promise(resolve => { resolveLookup = resolve; });
  const sessions = [];
  fixture.controller.sessionProvider.subscribe(session => sessions.push(session));
  const initialization = fixture.controller.initialize();
  await new Promise(resolve => setImmediate(resolve));
  fixture.emit("SIGNED_OUT", null);
  resolveLookup({ data: { session: {
    access_token: "old-token",
    user: { email_confirmed_at: "2026-11-23T12:00:00Z" }
  } }, error: null });
  await initialization;
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(sessions, [null]);
  assert.equal(fixture.controller.state.session, null);
});
