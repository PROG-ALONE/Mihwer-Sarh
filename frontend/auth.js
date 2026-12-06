"use strict";

(function attachMihwarAuth(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (!root) return;
  root.MihwarAuthModule = api;
  if (root.document) {
    if (root.MihwarDevelopmentMode?.enabled) {
      root.MihwarDevelopmentMode.showNotice(root.document);
      return;
    }

    const controller = api.createAuthController({ root, document: root.document });
    root.MihwarAuth = controller;
    root.MihwarSession = controller.sessionProvider;
    controller.initialize().catch(() => {});
  }
})(typeof globalThis !== "undefined" ? globalThis : this, () => {
  const MIN_PASSWORD_LENGTH = 12;
  const INVALID_REFRESH_CODES = new Set([
    "refresh_token_not_found", "refresh_token_already_used", "session_expired",
    "session_not_found", "user_not_found"
  ]);

  function projectConfig(value) {
    if (!value || typeof value.supabaseUrl !== "string" ||
        typeof value.supabaseAnonKey !== "string" || !value.supabaseAnonKey.trim()) {
      throw new Error("إعداد المصادقة غير مكتمل.");
    }
    let url;
    try {
      url = new URL(value.supabaseUrl);
    } catch {
      throw new Error("عنوان مشروع المصادقة غير صالح.");
    }
    const hosted = url.protocol === "https:" && /^[a-z0-9-]+\.supabase\.co$/i.test(url.hostname);
    const local = url.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(url.hostname) && Boolean(url.port);
    if ((!hosted && !local) || url.pathname !== "/" || url.search || url.hash) {
      throw new Error("عنوان مشروع المصادقة غير مسموح.");
    }
    return { url: url.origin, key: value.supabaseAnonKey };
  }

  function createAuthController({
    root = globalThis,
    document = root.document,
    fetchImpl = root.fetch?.bind(root),
    configPath = "/api/v1/auth-config"
  } = {}) {
    const state = {
      stage: "welcome",
      session: null,
      busy: false,
      message: "",
      messageKind: "",
      error: null,
      authConfig: null,
      client: null,
      initPromise: null,
      authSubscription: null
    };
    const subscribers = new Set();
    let sessionGeneration = 0;
    let recoveryInProgress = false;
    let recoverySessionObserved = false;
    let recoveryCleanupRequired = false;
    const mount = document?.querySelector?.("#mihwar-auth-root") || null;

    function updateJourneyAuthOffset() {
      if (!mount?.getBoundingClientRect || !document?.documentElement?.style) return;
      const bottom = mount.getBoundingClientRect().bottom;
      document.documentElement.style.setProperty("--mihwar-auth-bottom", `${Math.ceil(bottom)}px`);
    }

    function updateAccountLanguage() {
      const bar = mount?.querySelector?.(".mihwar-auth-bar");
      if (!bar) return;
      const english = document.documentElement?.lang === "en";
      bar.setAttribute("aria-label", english ? "Mihwar account" : "حساب مِحوَر");
      bar.querySelector("[data-auth-account-label]").textContent = english ? "Account: " : "الحساب: ";
      bar.querySelector("[data-auth-action=signout]").textContent = english ? "Sign out" : "تسجيل الخروج";
      const status = bar.querySelector("[data-auth-status]");
      if (status) status.textContent = accountStatusMessage();
    }

    function accountStatusMessage() {
      if (!state.session?.user || document.documentElement?.lang !== "en") return state.message;
      const messages = {
        "تم تسجيل الدخول إلى حساب مِحوَر.": "Signed in to your Mihwar account.",
        "جارٍ تنفيذ الطلب…": "Processing your request…",
        "تعذر تسجيل الخروج.": "Could not sign out."
      };
      return messages[state.message] || state.message;
    }

    if (mount && typeof root.ResizeObserver === "function") {
      new root.ResizeObserver(updateJourneyAuthOffset).observe(mount);
    }
    if (document?.body && typeof root.MutationObserver === "function") {
      new root.MutationObserver(updateJourneyAuthOffset).observe(document.body, {
        attributes: true, attributeFilter: ["class", "data-mihwar-auth"]
      });
    }
    if (document?.documentElement && typeof root.MutationObserver === "function") {
      new root.MutationObserver(updateAccountLanguage).observe(document.documentElement, {
        attributes: true, attributeFilter: ["lang"]
      });
    }
    root.addEventListener?.("resize", updateJourneyAuthOffset);

    function render() {
      if (!mount) return;
      if (state.error) {
        mount.innerHTML = `<section class="mihwar-auth-card mihwar-auth-error" role="alert"><p class="eyebrow">حساب مستقل لمِحوَر</p><h1>تعذر تهيئة الدخول</h1><p data-auth-status></p><button class="primary" type="button" data-auth-action="retry">إعادة المحاولة</button></section>`;
      } else if (state.busy && !state.client) {
        mount.innerHTML = `<section class="mihwar-auth-card" aria-busy="true"><p class="eyebrow">حساب مستقل لمِحوَر</p><h1>جارٍ فتح مِحوَر…</h1><p>نتحقق من إعدادات الدخول والجلسة.</p></section>`;
      } else if (state.session?.user) {
        mount.innerHTML = `<section class="mihwar-auth-bar" aria-label="حساب مِحوَر"><span><span data-auth-account-label></span><b dir="ltr"></b></span><button type="button" class="secondary" data-auth-action="signout" ${state.busy ? "disabled" : ""}></button><p class="mihwar-auth-message" data-auth-status role="status" aria-live="polite"></p></section>`;
        mount.querySelector(".mihwar-auth-bar b").textContent = state.session.user.email || state.session.user.phone || "";
        updateAccountLanguage();
      } else {
        const forms = {
          welcome: `<div class="mihwar-auth-welcome"><p class="mihwar-auth-mark" aria-hidden="true">◈</p><p class="eyebrow">مِحوَر</p><h1 id="mihwar-auth-title">أهلًا بك في مِحوَر</h1><p>سجّل الدخول إلى حسابك أو أنشئ حسابًا جديدًا لمتابعة رحلتك.</p><div class="mihwar-auth-actions"><button class="primary" type="button" data-auth-action="show-signin">تسجيل الدخول</button><button class="secondary" type="button" data-auth-action="show-signup">إنشاء حساب</button></div></div>`,
          emaillink: `<form data-auth-form="email-link"><label>البريد الإلكتروني<input name="email" type="email" autocomplete="email" dir="ltr" required></label><p class="mihwar-auth-footnote">سنرسل رابط دخول للحساب الموجود. افتحه على الجهاز الذي طلبه.</p><button class="primary" type="submit" ${state.busy ? "disabled" : ""}>إرسال رابط الدخول</button></form><div class="mihwar-auth-actions"><button type="button" data-auth-action="show-signin">رجوع</button></div>`,
          emailpending: `<div><p>إذا كان الحساب موجودًا ووصل الطلب، ستصلك رسالة الدخول. لم تُنشأ جلسة بعد.</p><div class="mihwar-auth-actions"><button type="button" data-auth-action="email-link">إعادة المحاولة</button><button type="button" data-auth-action="show-signin">رجوع</button></div></div>`,
          signin: `<form data-auth-form="signin"><label>البريد الإلكتروني<input name="email" type="email" autocomplete="email" dir="ltr" required></label><label>كلمة المرور<input name="password" type="password" autocomplete="current-password" required></label><button class="primary" type="submit" ${state.busy ? "disabled" : ""}>تسجيل الدخول إلى رحلتي</button></form><div class="mihwar-auth-actions"><button type="button" data-auth-action="email-link" ${state.authConfig?.emailAuthEnabled ? "" : "disabled"}>الدخول برابط البريد</button><button type="button" data-auth-action="show-signup">إنشاء حساب</button><button type="button" data-auth-action="show-recovery">نسيت كلمة المرور؟</button><button type="button" data-auth-action="show-welcome">العودة للبداية</button>${state.authConfig?.phoneAuthEnabled ? `<button type="button" data-auth-action="phone-signin">الدخول بالهاتف</button>` : ""}</div>`,
          phonesignin: `<form data-auth-form="phone-signin"><label>رقم الهاتف الدولي<input name="phone" type="tel" autocomplete="tel" dir="ltr" placeholder="+966..." required></label><label>كلمة المرور<input name="password" type="password" autocomplete="current-password" required></label><button class="primary" type="submit" ${state.busy ? "disabled" : ""}>تسجيل الدخول</button></form><div class="mihwar-auth-actions"><button type="button" data-auth-action="phone-otp-login">الدخول برمز SMS</button><button type="button" data-auth-action="phone-recovery">استعادة كلمة المرور عبر SMS</button><button type="button" data-auth-action="show-signin">الدخول بالبريد</button></div>`,
          phoneotp: `<form data-auth-form="phone-otp-login"><label>رقم الهاتف الدولي<input name="phone" type="tel" autocomplete="tel" dir="ltr" placeholder="+966..." required></label><button class="primary" type="submit" ${state.busy ? "disabled" : ""}>إرسال رمز الدخول عبر SMS</button></form><div class="mihwar-auth-actions"><button type="button" data-auth-action="show-signin">العودة لتسجيل الدخول</button></div>`,
          signup: `<form data-auth-form="signup"><label>البريد الإلكتروني<input name="email" type="email" autocomplete="email" dir="ltr" required></label><label>كلمة المرور<input name="password" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD_LENGTH}" required></label><button class="primary" type="submit" ${state.busy || state.authConfig?.emailAuthEnabled === false ? "disabled" : ""}>إنشاء الحساب وإرسال رمز التأكيد</button></form>${state.authConfig?.emailAuthEnabled === false ? `<p class="mihwar-auth-message is-error" role="status">التسجيل بالبريد متوقف: لم يؤكد مسؤول البيئة إعداد خدمة إرسال البريد. سجّل الدخول إن كان لديك حساب قائم.</p>` : `<p class="mihwar-auth-footnote">لن يبدأ استخدام الحساب حتى تأكيد البريد الإلكتروني.</p>`}<div class="mihwar-auth-actions"><button type="button" data-auth-action="show-signin">لديك حساب؟ تسجيل الدخول</button><button type="button" data-auth-action="show-welcome">العودة</button>${state.authConfig?.phoneAuthEnabled ? `<button type="button" data-auth-action="phone-signup">إنشاء حساب بالهاتف</button>` : ""}</div>`,
          phonesignup: `<form data-auth-form="phone-signup"><label>رقم الهاتف الدولي<input name="phone" type="tel" autocomplete="tel" dir="ltr" placeholder="+966..." required></label><label>كلمة المرور<input name="password" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD_LENGTH}" required></label><button class="primary" type="submit" ${state.busy ? "disabled" : ""}>إنشاء الحساب وإرسال رمز SMS</button></form><div class="mihwar-auth-actions"><button type="button" data-auth-action="show-signup">إنشاء حساب بالبريد</button><button type="button" data-auth-action="show-signin">لديك حساب؟</button></div>`,
          phonerecovery: `<form data-auth-form="phone-recovery"><label>رقم الهاتف الدولي<input name="phone" type="tel" autocomplete="tel" dir="ltr" placeholder="+966..." required></label><button class="primary" type="submit">إرسال رمز SMS للدخول والاستعادة</button></form><div class="mihwar-auth-actions"><button type="button" data-auth-action="show-signin">العودة لتسجيل الدخول بالبريد</button></div>`,
          verify: `<form data-auth-form="verify"><label>البريد الإلكتروني<input name="email" type="email" autocomplete="email" dir="ltr" required></label><label>رمز التأكيد<input name="token" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,8}" required></label><button class="primary" type="submit" ${state.busy ? "disabled" : ""}>تأكيد البريد الإلكتروني</button></form><div class="mihwar-auth-actions"><button type="button" data-auth-action="resend-email">إعادة إرسال رمز التأكيد</button><button type="button" data-auth-action="show-signin">العودة لتسجيل الدخول</button></div>`,
          verifyphone: `<form data-auth-form="verifyphone"><label>رقم الهاتف<input name="phone" type="tel" autocomplete="tel" dir="ltr" required></label><label>رمز الرسالة النصية<input name="token" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,8}" required></label><button class="primary" type="submit" ${state.busy ? "disabled" : ""}>تأكيد رقم الهاتف</button></form><div class="mihwar-auth-actions"><button type="button" data-auth-action="resend-phone">إعادة إرسال الرمز</button><button type="button" data-auth-action="show-signin">العودة لتسجيل الدخول</button></div>`,
          recovery: `<form data-auth-form="recovery"><label>البريد الإلكتروني<input name="email" type="email" autocomplete="email" dir="ltr" required></label><button class="primary" type="submit" ${state.busy || state.authConfig?.emailAuthEnabled === false ? "disabled" : ""}>إرسال رابط/رمز الاستعادة</button></form>${state.authConfig?.emailAuthEnabled === false ? `<p class="mihwar-auth-message is-error" role="status">استعادة كلمة المرور بالبريد غير متاحة حتى إعداد مزود بريد فعلي.</p>` : `<p class="mihwar-auth-footnote">إذا لم تصل الرسالة، تحقق من البريد غير الهام أو أعد المحاولة لاحقاً.</p>`}<div class="mihwar-auth-actions"><button type="button" data-auth-action="show-signin">العودة لتسجيل الدخول</button></div>`,
          setpassword: `<form data-auth-form="setpassword"><label>البريد الإلكتروني<input name="email" type="email" autocomplete="email" dir="ltr" required></label><label>رمز الاستعادة<input name="token" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,8}" required></label><label>كلمة المرور الجديدة<input name="password" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD_LENGTH}" required></label><label>تأكيد كلمة المرور<input name="confirmPassword" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD_LENGTH}" required></label><button class="primary" type="submit" ${state.busy ? "disabled" : ""}>تغيير كلمة المرور</button></form><div class="mihwar-auth-actions"><button type="button" data-auth-action="show-signin">العودة لتسجيل الدخول</button></div>`,
          setphonepassword: `<form data-auth-form="setphonepassword"><label>رقم الهاتف<input name="phone" type="tel" autocomplete="tel" dir="ltr" required></label><label>رمز الاستعادة<input name="token" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,8}" required></label><label>كلمة المرور الجديدة<input name="password" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD_LENGTH}" required></label><label>تأكيد كلمة المرور<input name="confirmPassword" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD_LENGTH}" required></label><button class="primary" type="submit" ${state.busy ? "disabled" : ""}>تغيير كلمة المرور</button></form><div class="mihwar-auth-actions"><button type="button" data-auth-action="show-signin">العودة لتسجيل الدخول</button></div>`
        };
        const titles = {
          signin: "تسجيل الدخول", signup: "إنشاء حساب مِحوَر", verify: "تأكيد البريد الإلكتروني",
          emaillink: "الدخول برابط البريد", emailpending: "تحقق من بريدك",
          verifyphone: "تأكيد رقم الهاتف", phonesignin: "تسجيل الدخول بالهاتف", phonesignup: "إنشاء حساب بالهاتف",
          phoneotp: "الدخول برمز الهاتف", phonerecovery: "استعادة عبر الهاتف", recovery: "استعادة كلمة المرور",
          setpassword: "تعيين كلمة مرور جديدة", setphonepassword: "استعادة كلمة المرور عبر الهاتف", expired: "انتهت الجلسة"
        };
        const content = state.stage === "expired"
          ? `<p>انتهت صلاحية الجلسة أو تعذر التحقق منها. سجّل الدخول مجدداً للمتابعة.</p><div class="mihwar-auth-actions"><button class="primary" type="button" data-auth-action="show-signin">تسجيل الدخول</button><button class="secondary" type="button" data-auth-action="show-welcome">العودة للبداية</button></div>`
          : forms[state.stage] || forms.welcome;
        const phoneNote = !state.authConfig?.phoneAuthEnabled
          ? `<p class="mihwar-auth-footnote">الدخول بالهاتف غير متاح حالياً؛ لم يُفعّل مزود رسائل SMS في بيئة مِحوَر.</p>`
          : "";
        mount.innerHTML = state.stage === "welcome"
          ? `<section class="mihwar-auth-card auth-gateway" aria-labelledby="mihwar-auth-title"><div class="mihwar-auth-welcome">${content}</div><p class="mihwar-auth-message" data-auth-status role="status" aria-live="polite"></p></section>`
          : `<section class="mihwar-auth-card" aria-labelledby="mihwar-auth-title"><div><p class="eyebrow">حساب مستقل لمِحوَر</p><h1 id="mihwar-auth-title">${titles[state.stage] || titles.signin}</h1><p class="mihwar-auth-message" data-auth-status role="status" aria-live="polite"></p></div>${content}${phoneNote}<p class="mihwar-auth-footnote">بعد فتح رابط البريد يُزال رمز العودة من عنوان الصفحة قبل إكمال التحقق.</p></section>`;
      }
      document.body?.setAttribute("data-mihwar-auth", state.session?.user ? "authenticated" : "unauthenticated");
      updateJourneyAuthOffset();
      const status = mount.querySelector("[data-auth-status]");
      if (status) {
        status.textContent = accountStatusMessage();
        status.classList.toggle("is-error", state.messageKind === "error");
        status.classList.toggle("is-success", state.messageKind === "success");
      }
    }

    function setMessage(message, kind = "") {
      state.message = message;
      state.messageKind = kind;
      const status = mount?.querySelector?.("[data-auth-status]");
      if (status) {
        status.textContent = accountStatusMessage();
        status.classList.toggle("is-error", kind === "error");
        status.classList.toggle("is-success", kind === "success");
      }
    }

    function isVerifiedSession(session) {
      return Boolean(session?.user?.email_confirmed_at || session?.user?.phone_confirmed_at);
    }

    function sessionLookupFailed(error) {
      state.session = null;
      sessionGeneration++;
      setMessage(error?.message || "تعذر التحقق من جلسة مِحوَر.", "error");
      render();
      for (const listener of subscribers) listener(null);
    }

    function guardedAuthFetch(origin) {
      const tokenUrl = new URL("/auth/v1/token", origin);
      return async (input, init) => {
        const response = await fetchImpl(input, init);
        if (![400, 401, 403].includes(response.status)) return response;
        const address = typeof input === "string" ? input : input?.url || String(input);
        const url = new URL(address, tokenUrl);
        if (url.origin !== tokenUrl.origin || url.pathname !== tokenUrl.pathname ||
            url.searchParams.get("grant_type") !== "refresh_token" ||
            String(init?.method || input?.method || "GET").toUpperCase() !== "POST") return response;
        try {
          const attempted = JSON.parse(init?.body).refresh_token;
          const body = await response.clone().json();
          const code = body?.error_code || body?.code;
          if (typeof attempted === "string" && INVALID_REFRESH_CODES.has(code)) invalidateRefresh(attempted);
        } catch {
          console.error("تعذر فحص استجابة تجديد جلسة مِحوَر.");
        }
        return response;
      };
    }

    function invalidateRefresh(attempted) {
      if (recoveryInProgress || recoveryCleanupRequired || state.session?.refresh_token !== attempted) return;
      const generation = sessionGeneration;
      const authClient = state.client;
      (root.setTimeout?.bind(root) || setTimeout)(() => {
        (async () => {
          if (generation !== sessionGeneration || state.client !== authClient ||
              state.session?.refresh_token !== attempted) return;
          const { data, error } = await authClient.auth.getSession();
          if (generation !== sessionGeneration || state.client !== authClient ||
              state.session?.refresh_token !== attempted) return;
          if (!error && data.session && data.session.refresh_token !== attempted) return;
          await forceLoginExpired();
        })().catch(() => {
          console.error("تعذر التحقق من جلسة مِحوَر بعد فشل التجديد.");
          if (generation === sessionGeneration && state.session?.refresh_token === attempted) {
            forceLoginExpired().catch(() => setMessage("تعذر إنهاء الجلسة محلياً؛ سجّل الدخول مجدداً.", "error"));
          }
        });
      }, 0);
    }

    function setStage(stage, message = "", kind = "") {
      state.stage = stage;
      state.message = message;
      state.messageKind = kind;
      render();
    }

    function openMainJourney() {
      root.dispatchEvent?.(new root.CustomEvent("mihwar:authenticated"));
    }

    async function initialize() {
      if (state.initPromise) return state.initPromise;
      state.busy = true;
      render();
      state.initPromise = (async () => {
        if (typeof fetchImpl !== "function") throw new Error("تعذر الاتصال بإعدادات المصادقة.");
        const response = await fetchImpl(configPath, { headers: { accept: "application/json" }, cache: "no-store" });
        if (!response.ok) throw new Error("مصادقة مِحوَر غير مهيأة لهذه البيئة.");
        const configData = await response.json();
        const config = projectConfig(configData);
        state.authConfig = configData;
        const sdk = root.supabase;
        if (typeof sdk?.createClient !== "function") throw new Error("تعذر تحميل مكتبة المصادقة الرسمية.");
        state.client = sdk.createClient(config.url, config.key, {
          global: { fetch: guardedAuthFetch(config.url) },
          auth: {
            storageKey: "mihwar-independent-auth-v1",
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: false,
            flowType: "pkce"
          }
        });
        const initializedClient = state.client;
        const auth = initializedClient.auth;
        let initialized = false;
        let hasPendingSession = false;
        let pendingSession = null;
        const subscription = auth.onAuthStateChange((_event, session) => {
          if (state.client !== initializedClient) return;
          sessionGeneration++;
          // OTP verification creates a temporary session before the password is updated.
          if (recoveryInProgress || recoveryCleanupRequired) {
            if (session) recoverySessionObserved = true;
            return;
          }
          if (!initialized) {
            hasPendingSession = true;
            pendingSession = session;
            return;
          }
          if (session && !isVerifiedSession(session)) {
            state.session = null;
            state.stage = session.user?.phone ? "verifyphone" : "verify";
            setMessage("يجب تأكيد البريد أو الهاتف قبل فتح بيانات مِحوَر.", "error");
          } else {
            state.session = session;
          }
          if (!session && !["welcome", "signin", "expired", "verify", "verifyphone"].includes(state.stage)) {
            state.stage = "welcome";
          }
          render();
          const verifiedSession = isVerifiedSession(session) ? session : null;
          const generation = sessionGeneration;
          for (const listener of subscribers) queueMicrotask(() => {
            if (generation === sessionGeneration && subscribers.has(listener)) listener(verifiedSession);
          });
        });
        state.authSubscription = subscription?.data?.subscription || subscription?.subscription || null;
        const callback = root.location?.href ? new URL(root.location.href) : null;
        if (callback?.searchParams.has("code")) {
          const codes = callback.searchParams.getAll("code");
          callback.searchParams.delete("code");
          root.history.replaceState(root.history.state, "", callback.href);
          if (codes.length !== 1 || !codes[0]) throw new Error("رابط التحقق غير صالح.");
          const { error: exchangeError } = await auth.exchangeCodeForSession(codes[0]);
          if (exchangeError) throw exchangeError;
        }
        const { data, error } = await auth.getSession();
        if (error) throw error;
        const restoredSession = hasPendingSession ? pendingSession : data.session;
        if (restoredSession && !isVerifiedSession(restoredSession)) {
          state.stage = restoredSession.user?.phone ? "verifyphone" : "verify";
          const { error: signOutError } = await auth.signOut({ scope: "local" });
          if (signOutError) throw signOutError;
          state.session = null;
          state.message = "يجب تأكيد البريد أو الهاتف قبل فتح بيانات مِحوَر.";
          state.messageKind = "error";
        } else {
          state.session = restoredSession || null;
          state.stage = state.session ? "signin" : "welcome";
        }
        initialized = true;
        if (state.session || !restoredSession) {
          state.message = "";
          state.messageKind = "";
        }
        render();
        for (const listener of subscribers) queueMicrotask(() => listener(state.session));
        return state.client;
      })().catch(error => {
        state.authSubscription?.unsubscribe();
        state.authSubscription = null;
        state.client = null;
        state.session = null;
        sessionGeneration++;
        for (const listener of subscribers) queueMicrotask(() => listener(null));
        state.error = error;
        state.message = error.message || "تعذر تهيئة حساب مِحوَر.";
        state.messageKind = "error";
        render();
        throw error;
      }).finally(() => {
        state.busy = false;
        render();
      });
      return state.initPromise;
    }

    async function client() {
      await initialize();
      if (!state.client) throw new Error("مصادقة مِحوَر غير متاحة.");
      return state.client;
    }

    function validEmail(email) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
    }

    function validPassword(password) {
      return typeof password === "string" && password.length >= MIN_PASSWORD_LENGTH;
    }

    function requireEmailAuth() {
      if (state.authConfig?.emailAuthEnabled === false) {
        throw new Error("التسجيل/التحقق بالبريد غير متاح: لم يتم إعداد مزود بريد فعلي لهذه البيئة.");
      }
    }

    async function requestEmailLink(email) {
      if (!validEmail(email)) throw new Error("أدخل بريداً إلكترونياً صالحاً.");
      const api = await client();
      requireEmailAuth();
      if (state.authConfig?.emailAuthEnabled !== true) throw new Error("الدخول بالبريد غير متاح لهذه البيئة.");
      if (recoveryInProgress || recoveryCleanupRequired) throw new Error("أكمل استعادة كلمة المرور قبل تسجيل الدخول.");
      const { error } = await api.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false } });
      if (error) throw error;
      setStage("emailpending");
    }

    async function signUp(email, password) {
      if (!validEmail(email)) throw new Error("أدخل بريداً إلكترونياً صالحاً.");
      if (!validPassword(password)) throw new Error(`يجب ألا تقل كلمة المرور عن ${MIN_PASSWORD_LENGTH} حرفاً.`);
      const api = await client();
      requireEmailAuth();
      const { data, error } = await api.auth.signUp({ email: email.trim(), password });
      if (error) throw error;
      if (data.session && data.user?.email_confirmed_at) {
        state.session = data.session;
        setStage("signin", "تم إنشاء الحساب وتأكيد البريد. أنت مسجّل الدخول الآن.", "success");
        openMainJourney();
      } else {
        if (data.session) {
          const { error: signOutError } = await api.auth.signOut({ scope: "local" });
          if (signOutError) throw signOutError;
        }
        state.session = null;
        setStage("verify", "إذا أمكن إنشاء الحساب، فسيصلك رمز تأكيد إلى البريد.", "success");
      }
    }

    async function verifyEmail(email, token) {
      if (!validEmail(email) || !/^\d{6,8}$/.test(String(token || "").trim())) {
        throw new Error("تحقق من البريد ورمز التأكيد.");
      }
      const api = await client();
      const { data, error } = await api.auth.verifyOtp({
        email: email.trim(),
        token: String(token).trim(),
        type: "signup"
      });
      if (error) throw error;
      if (!data.user?.email_confirmed_at || !data.session) {
        throw new Error("لم يؤكد الخادم البريد أو لم ينشئ جلسة صالحة.");
      }
      state.session = data.session;
      setStage("signin", "تم تأكيد البريد وتسجيل الدخول إلى مِحوَر.", "success");
      openMainJourney();
    }

    function validPhone(phone) {
      return /^\+[1-9]\d{7,14}$/.test(String(phone || "").trim());
    }

    function requirePhoneAuth() {
      if (!state.authConfig?.phoneAuthEnabled) {
        throw new Error("الدخول بالهاتف غير متاح: لم يتم إعداد مزود SMS فعلي لهذه البيئة.");
      }
    }

    async function signUpPhone(phone, password) {
      if (!validPhone(phone)) throw new Error("أدخل رقم هاتف دولياً يبدأ بعلامة +.");
      if (!validPassword(password)) throw new Error(`يجب ألا تقل كلمة المرور عن ${MIN_PASSWORD_LENGTH} حرفاً.`);
      const api = await client();
      requirePhoneAuth();
      const { error } = await api.auth.signUp({ phone: phone.trim(), password });
      if (error) throw error;
      setStage("verifyphone", "إذا أمكن إنشاء الحساب، فسيصلك رمز SMS. لن يفتح الحساب قبل التحقق.", "success");
    }

    async function verifyPhone(phone, token) {
      if (!validPhone(phone) || !/^\d{6,8}$/.test(String(token || "").trim())) {
        throw new Error("تحقق من رقم الهاتف ورمز SMS.");
      }
      const api = await client();
      requirePhoneAuth();
      const { data, error } = await api.auth.verifyOtp({
        phone: phone.trim(),
        token: String(token).trim(),
        type: "sms"
      });
      if (error) throw error;
      if (!data.session || data.user?.phone_confirmed_at == null) {
        throw new Error("لم يؤكد الخادم رقم الهاتف أو لم ينشئ جلسة صالحة.");
      }
      state.session = data.session;
      setStage("signin", "تم تأكيد رقم الهاتف وتسجيل الدخول إلى مِحوَر.", "success");
      openMainJourney();
    }

    async function signInPhone(phone, password) {
      if (!validPhone(phone) || typeof password !== "string" || !password) {
        throw new Error("أدخل رقم الهاتف الدولي وكلمة المرور.");
      }
      const api = await client();
      requirePhoneAuth();
      if (recoveryInProgress) throw new Error("استعادة كلمة المرور قيد التنفيذ.");
      await clearRecoverySession(api);
      const { data, error } = await api.auth.signInWithPassword({ phone: phone.trim(), password });
      if (error) throw error;
      if (!data.session || !data.user?.phone_confirmed_at) {
        const { error: signOutError } = await api.auth.signOut({ scope: "local" });
        if (signOutError) throw signOutError;
        throw new Error("يجب تأكيد رقم الهاتف قبل الدخول.");
      }
      state.session = data.session;
      setMessage("تم تسجيل الدخول إلى حساب مِحوَر.", "success");
      openMainJourney();
    }

    async function requestPhoneOtp(phone, purpose = "signin") {
      if (!validPhone(phone)) throw new Error("أدخل رقم الهاتف الدولي.");
      const api = await client();
      requirePhoneAuth();
      const { error } = await api.auth.signInWithOtp({
        phone: phone.trim(),
        options: { shouldCreateUser: false }
      });
      if (error) throw error;
      if (purpose === "recovery") {
        setStage("setphonepassword", "إذا كان الرقم مسجلاً، فسيصلك رمز استعادة عبر SMS.", "success");
      } else {
        setStage("verifyphone", "إذا كان الرقم مسجلاً، فسيصلك رمز دخول عبر SMS.", "success");
      }
    }

    async function completePhonePasswordReset(phone, token, password, confirmPassword) {
      if (!validPhone(phone) || !/^\d{6,8}$/.test(String(token || "").trim())) {
        throw new Error("تحقق من رقم الهاتف ورمز الاستعادة.");
      }
      if (!validPassword(password)) throw new Error(`يجب ألا تقل كلمة المرور عن ${MIN_PASSWORD_LENGTH} حرفاً.`);
      if (password !== confirmPassword) throw new Error("كلمتا المرور غير متطابقتين.");
      const api = await client();
      requirePhoneAuth();
      await updateRecoveredPassword(api, {
        phone: phone.trim(),
        token: String(token).trim(),
        type: "sms"
      }, password);
      state.session = null;
      setStage("signin", "تم تغيير كلمة المرور. سجّل الدخول بكلمتك الجديدة.", "success");
    }

    async function resendVerification(target, value) {
      if (target === "phone") {
        if (!validPhone(value)) throw new Error("أدخل رقم الهاتف الدولي.");
      } else if (!validEmail(value)) {
        throw new Error("أدخل بريداً إلكترونياً صالحاً.");
      }
      const api = await client();
      if (target === "phone") requirePhoneAuth();
      else requireEmailAuth();
      const { error } = await api.auth.resend(target === "phone"
        ? { type: "sms", phone: value.trim() }
        : { type: "signup", email: value.trim() });
      if (error) throw error;
      setMessage("إذا كان الحساب بحاجة إلى التحقق، فستصلك رسالة جديدة.", "success");
    }

    async function forceLoginExpired(message = "انتهت الجلسة. سجّل الدخول مجدداً.") {
      state.session = null;
      sessionGeneration++;
      state.stage = "expired";
      state.message = message;
      state.messageKind = "error";
      for (const listener of subscribers) queueMicrotask(() => listener(null));
      try {
        const api = await client();
        const { error } = await api.auth.signOut({ scope: "local" });
        if (error) throw error;
      } catch (error) {
        state.message = `${message} تعذر إنهاء الجلسة محلياً؛ لا يمكن عرض البيانات حتى إعادة التحقق.`;
      }
      render();
    }

    async function signIn(email, password) {
      if (!validEmail(email) || typeof password !== "string" || !password) {
        throw new Error("أدخل البريد وكلمة المرور.");
      }
      const api = await client();
      if (recoveryInProgress) throw new Error("استعادة كلمة المرور قيد التنفيذ.");
      await clearRecoverySession(api);
      const { data, error } = await api.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      if (!data.session || !data.user?.email_confirmed_at) {
        const { error: signOutError } = await api.auth.signOut({ scope: "local" });
        if (signOutError) throw signOutError;
        throw new Error("يجب تأكيد البريد الإلكتروني قبل الدخول.");
      }
      state.session = data.session;
      setMessage("تم تسجيل الدخول إلى حساب مِحوَر.", "success");
      openMainJourney();
    }

    async function requestPasswordReset(email) {
      if (!validEmail(email)) throw new Error("أدخل بريداً إلكترونياً صالحاً.");
      const api = await client();
      requireEmailAuth();
      const { error } = await api.auth.resetPasswordForEmail(email.trim());
      if (error) throw error;
      setStage("setpassword", "إذا كان الحساب موجوداً، فسيصلك رمز استعادة إلى البريد.", "success");
    }

    async function clearRecoverySession(api, scope = "local") {
      if (!recoveryCleanupRequired) return;
      const { error } = await api.auth.signOut(scope === "local" ? { scope } : undefined);
      if (error) throw new Error("تعذر إنهاء جلسة الاستعادة. أعد المحاولة قبل تسجيل الدخول.");
      recoveryCleanupRequired = false;
      recoverySessionObserved = false;
    }

    async function updateRecoveredPassword(api, verification, password) {
      if (recoveryInProgress) throw new Error("استعادة كلمة المرور قيد التنفيذ.");
      recoveryInProgress = true;
      let verified = false;
      let updated = false;
      try {
        await clearRecoverySession(api);
        recoverySessionObserved = false;
        state.session = null;
        sessionGeneration++;
        for (const listener of subscribers) listener(null);
        const { error: verifyError } = await api.auth.verifyOtp(verification);
        if (verifyError) throw verifyError;
        verified = true;
        const { error: updateError } = await api.auth.updateUser({ password });
        if (updateError) throw updateError;
        updated = true;
      } finally {
        if (verified || recoverySessionObserved) {
          recoveryCleanupRequired = true;
          try {
            await clearRecoverySession(api, updated ? "global" : "local");
          } finally {
            recoveryInProgress = false;
          }
        } else {
          recoveryInProgress = false;
        }
      }
    }

    async function completePasswordReset(email, token, password, confirmPassword) {
      if (!validEmail(email) || !/^\d{6,8}$/.test(String(token || "").trim())) {
        throw new Error("تحقق من البريد ورمز الاستعادة.");
      }
      if (!validPassword(password)) throw new Error(`يجب ألا تقل كلمة المرور عن ${MIN_PASSWORD_LENGTH} حرفاً.`);
      if (password !== confirmPassword) throw new Error("كلمتا المرور غير متطابقتين.");
      const api = await client();
      await updateRecoveredPassword(api, {
        email: email.trim(),
        token: String(token).trim(),
        type: "recovery"
      }, password);
      state.session = null;
      setStage("signin", "تم تغيير كلمة المرور. سجّل الدخول بكلمتك الجديدة.", "success");
    }

    async function signOut() {
      const api = await client();
      const { error } = await api.auth.signOut();
      if (error) throw error;
      recoveryCleanupRequired = false;
      recoverySessionObserved = false;
      state.session = null;
      setStage("welcome", "تم تسجيل الخروج من مِحوَر.", "success");
    }

    function field(form, name) {
      return form.querySelector(`[name="${name}"]`)?.value;
    }

    async function submit(form) {
      const action = form?.dataset?.authForm;
      if (!action || state.busy) return;
      const initialStage = state.stage;
      const button = form.querySelector('button[type="submit"]');
      state.busy = true;
      if (button) button.disabled = true;
      setMessage("جارٍ تنفيذ الطلب…");
      try {
        if (action === "email-link") await requestEmailLink(field(form, "email"));
        else if (action === "signup") await signUp(field(form, "email"), field(form, "password"));
        else if (action === "phone-signup") await signUpPhone(field(form, "phone"), field(form, "password"));
        else if (action === "verify") await verifyEmail(field(form, "email"), field(form, "token"));
        else if (action === "verifyphone") await verifyPhone(field(form, "phone"), field(form, "token"));
        else if (action === "signin") await signIn(field(form, "email"), field(form, "password"));
        else if (action === "phone-signin") await signInPhone(field(form, "phone"), field(form, "password"));
        else if (action === "recovery") await requestPasswordReset(field(form, "email"));
        else if (action === "phone-recovery") await requestPhoneOtp(field(form, "phone"), "recovery");
        else if (action === "phone-otp-login") await requestPhoneOtp(field(form, "phone"));
        else if (action === "setphonepassword") await completePhonePasswordReset(field(form, "phone"), field(form, "token"), field(form, "password"), field(form, "confirmPassword"));
        else if (action === "setpassword") {
          await completePasswordReset(field(form, "email"), field(form, "token"), field(form, "password"), field(form, "confirmPassword"));
        }
      } catch (error) {
        setMessage(error.message || "تعذر إكمال العملية. أعد المحاولة.", "error");
      } finally {
        state.busy = false;
        if (button?.isConnected) button.disabled = false;
        if (state.stage !== initialStage || !button?.isConnected || state.session?.user) render();
      }
    }

    function bind() {
      if (!mount) return;
      mount.addEventListener("submit", event => {
        const form = event.target.closest("[data-auth-form]");
        if (!form) return;
        event.preventDefault();
        submit(form);
      });
      mount.addEventListener("click", event => {
        const button = event.target.closest("[data-auth-action]");
        if (!button || state.busy) return;
        const action = button.dataset.authAction;
        if (action === "email-link") setStage("emaillink");
        else if (action === "show-signup") setStage("signup");
        else if (action === "show-signin") setStage("signin");
        else if (action === "show-recovery") setStage("recovery");
        else if (action === "show-welcome") setStage("welcome");
        else if (action === "retry") {
          state.error = null;
          state.initPromise = null;
          initialize().catch(() => {});
        } else if (action === "resend-email" || action === "resend-phone") {
          const target = action === "resend-phone" ? "phone" : "email";
          const fieldName = target === "phone" ? "phone" : "email";
          const value = mount.querySelector(`[name="${fieldName}"]`)?.value || "";
          state.busy = true;
          resendVerification(target, value).catch(error => setMessage(error.message || "تعذر إرسال رسالة التحقق.", "error"))
            .finally(() => { state.busy = false; render(); });
        } else if (action === "phone-signin") setStage("phonesignin");
        else if (action === "phone-signup") setStage("phonesignup");
        else if (action === "phone-recovery") setStage("phonerecovery");
        else if (action === "phone-otp-login") setStage("phoneotp");
        else if (action === "signout") {
          state.busy = true;
          signOut().catch(error => setMessage(error.message || "تعذر تسجيل الخروج.", "error"))
            .finally(() => { state.busy = false; render(); });
        }
      });
    }

    const sessionProvider = Object.freeze({
      async getAccessToken() {
        if (recoveryInProgress || recoveryCleanupRequired) return null;
        const api = await client();
        const { data, error } = await api.auth.getSession();
        if (error) throw error;
        if (recoveryInProgress || recoveryCleanupRequired) return null;
        return isVerifiedSession(data.session) ? data.session.access_token || null : null;
      },
      subscribe(listener) {
        if (typeof listener !== "function") throw new TypeError("session listener is required");
        subscribers.add(listener);
        if (recoveryInProgress || recoveryCleanupRequired) {
          queueMicrotask(() => { if (subscribers.has(listener)) listener(null); });
          return { unsubscribe: () => subscribers.delete(listener) };
        }
        if (state.client) {
          const generation = sessionGeneration;
          state.client.auth.getSession().then(({ data, error }) => {
            if (!subscribers.has(listener) || generation !== sessionGeneration) return;
            if (error) {
              sessionLookupFailed(error);
              return;
            }
            listener(isVerifiedSession(data.session) ? data.session : null);
          }).catch(error => {
            if (subscribers.has(listener) && generation === sessionGeneration) sessionLookupFailed(error);
          });
        }
        return { unsubscribe: () => subscribers.delete(listener) };
      }
    });

    bind();
    render();
    root.addEventListener?.("mihwar:session-expired", () => {
      forceLoginExpired().catch(error => setMessage(error.message || "انتهت الجلسة.", "error"));
    });
    return Object.freeze({
      state,
      initialize,
      signUp,
      verifyEmail,
      signIn,
      requestPasswordReset,
      completePasswordReset,
      signUpPhone,
      verifyPhone,
      signInPhone,
      requestPhoneOtp,
      requestEmailLink,
      completePhonePasswordReset,
      resendVerification,
      forceLoginExpired,
      signOut,
      submit,
      sessionProvider
    });
  }

  return Object.freeze({ createAuthController, projectConfig, MIN_PASSWORD_LENGTH });
});
