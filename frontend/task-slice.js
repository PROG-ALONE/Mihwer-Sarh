"use strict";

(function attachMihwerTaskSlice(root, factory) {
  if (root?.document && root.MihwarDevelopmentMode?.enabled) return;
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.MihwarTaskSlice = api;
})(typeof globalThis !== "undefined" ? globalThis : this, root => {
  const { ApiError, createApiClient } = root.MihwerApiClient || require("./api-client");
  const { createTaskRepository, toTimelineEvent } = root.MihwerTaskRepository || require("./task-repository");
  const { createDaySourcesRepository } = root.MihwerDaySources || require("./day-sources");
  const { nextPrayer } = root.MihwerPrayerSummary || require("./prayer-summary");
  const { summarize: summarizeDay, render: renderDay, renderPrayer, renderEventControls } =
    root.MihwerDailySummary || require("./daily-summary");
  const { createModuleRecordsController } = root.MihwerModuleRecords || require("./module-records");
  const { createAladhanProvider, createPrayerService } = root.MihwerLivePrayerService || require("./live-prayer-service");
  const { createDailyLivePrayer } = root.MihwerDailyLivePrayer || require("./daily-live-prayer");
  const { createDailyWorship } = root.MihwerDailyWorship || require("./daily-worship");
  const { shiftDate } = root.MihwerDataValidation || require("./data-validation");
  const state = {
    auth: "loading",
    busy: false,
    error: "",
    notice: "",
    access: null,
    journey: null,
    tasks: [],
    archivedTasks: [],
    archivedView: false,
    editing: null,
    draft: null,
    journeyDraft: "",
    period: "day",
    selectedDate: null,
    loadedToday: null,
    dailyOpen: false,
    trackerView: "tasks",
    activityMode: (() => {
      try { return localStorage.getItem("mihwer.activityMode") === "habits" ? "habits" : "tasks"; }
      catch { return "tasks"; }
    })(),
    activitySections: { progress: false, daily: false, timeline: false, modules: false },
    dailySkipped: [],
    dailySources: { status: "unavailable" },
    trackerSources: { status: "unavailable" },
    selectedSources: { status: "unavailable" },
    timelineAppointments: { status: "unavailable", events: [] },
    eventDraft: null
  };
  const messages = {
    ar: {
      title: "مهامك المحفوظة", intro: "تُحمّل المهام والمواعيد من الخادم، ويعرض المسار عناصرها من مصادرها الأصلية.",
      journeyTitle: "رحلتي من سجلاتها الأصلية", journeyIntro: "يعرض هذا المسار المهام والمواعيد والسجلات المحفوظة من مصادرها، مرتبة حسب التاريخ والوقت.",
      journeyEmpty: "أنشئ رحلتك الأولى لتظهر محطاتك وبياناتك الأصلية هنا.",
      loading: "جارٍ التحقق من الجلسة وتحميل المهام…", unauthenticated: "يلزم تسجيل الدخول إلى حساب مِحوَر لعرض البيانات المحفوظة. لم تُعرض بيانات المثال.",
      expired: "انتهت الجلسة. سجّل الدخول مجدداً إلى مِحوَر.",
      sessionProviderUnavailable: "موفّر جلسة مِحوَر غير موصول بهذا الإصدار؛ تعذّر التحقق من الحساب ولم تُحمّل بيانات.",
      unavailable: "خدمة الهوية أو الخلفية غير متاحة حالياً. لا تُعرض بيانات تجريبية.",
      error: "تعذر تحميل بيانات الخادم. أعد المحاولة.", retry: "إعادة المحاولة", reload: "تحديث", empty: "لا توجد مهام محفوظة بعد.",
      noJourney: "لا توجد رحلة نشطة في الحساب. أنشئ رحلة أولاً لحفظ المهام.",
      createJourney: "إنشاء رحلة", journeyName: "اسم الرحلة",
      day: "اليوم", week: "الأسبوع", month: "الشهر", year: "السنة",
      previous: "السابق", next: "التالي", selectDate: "اختر التاريخ",
      add: "إضافة مهمة", name: "اسم المهمة", date: "تاريخ المهمة", estimate: "المدة المقدرة بالدقائق",
      priority: "الأولوية", priorities: ["غير محددة", "منخفضة", "عادية", "متوسطة", "عالية", "عاجلة"],
      save: "حفظ على الخادم", cancel: "إلغاء", complete: "إنجاز", reopen: "إعادة فتح", edit: "تعديل",
      archive: "أرشفة", archivedView: "عرض الأرشيف", activeView: "عرض المهام النشطة", restore: "استعادة",
      saved: "أكد الخادم حفظ المهمة.", updated: "أكد الخادم تحديث المهمة.",
      archived: "أكد الخادم أرشفة المهمة.", saving: "جارٍ الحفظ…", conflict: "تغيرت المهمة على الخادم. حدّث القائمة ثم أعد المحاولة.",
      habitSaved: "أكد الخادم تحديث سجل العادة.", habitConflict: "تغير سجل العادة على الخادم. حدّث القائمة ثم أعد المحاولة.",
      habitArchived: "أكد الخادم أرشفة العادة؛ احتُفظ بسجلها.", habitRestored: "أكد الخادم استعادة العادة.",
      eventSaved: "أكد الخادم تحديث اسم الموعد.", eventConflict: "تغير الموعد على الخادم. حدّث القائمة ثم أعد المحاولة.",
      eventValidation: "تحقق من اسم الموعد.", eventMissing: "لم يعد الموعد متاحاً في هذا العرض. احتفظ بنص المسودة أو ألغِ التعديل.",
      dayChanged: "تغير تاريخ اليوم؛ حُدّث الملخص دون تسجيل الحالة السابقة.",
      validation: "تحقق من الاسم والتاريخ والمدة.", timeline: "المسار الزمني · من المهام والمواعيد الأصلية",
      timelineEmpty: "لا توجد مهام أو مواعيد ضمن الفترة.",
      timelineError: "تعذر تحميل مواعيد المسار. أعد المحاولة.",
      timelineUnavailable: "مواعيد المسار غير متاحة حالياً.",
      timelineAllDay: "طوال اليوم", timelineOngoing: "مستمر من تاريخ سابق",
      timelineRecurring: "موعد متكرر · وقوع ضمن الفترة", timelineDraftLock: "احفظ تعديل الموعد أو ألغِه قبل تغيير الفترة.",
      eventDraft: "مسودة اسم الموعد",
      status: "حالة الاتصال", dateRequired: "اختر التاريخ.", network: "تعذر الاتصال بالخادم.",
      expiredNotice: "رفض الخادم الجلسة؛ أعد تسجيل الدخول.",
      trialNotStarted: "ابدأ تجربتك المجانية الآن. ستستمر 48 ساعة كاملة من وقت الخادم.",
      trialActive: "التجربة المجانية نشطة.", trialExpired: "انتهت التجربة. أدخل كود تفعيل لاستعادة الوصول.",
      trialReadOnly: "انتهت التجربة أو سُحب الترخيص. بياناتك متاحة للقراءة فقط؛ أدر التفعيل من حساب صَرح.",
      trialReadOnlyLocal: "انتهت التجربة. بياناتك متاحة للقراءة فقط؛ أدخل كود تفعيل لاستعادة إمكانية التعديل.",
      openSarhAccount: "فتح حساب صَرح",
      activated: "حسابك مفعل.", suspended: "الحساب موقوف. تواصل مع الإدارة.",
      startTrial: "بدء التجربة المجانية", redeem: "تفعيل", activationCode: "كود التفعيل",
      accessError: "تعذر التحقق من صلاحية الوصول.",
      activationRejected: "الكود غير صالح أو منتهي أو بلغ حد الاستخدام."
    },
    en: {
      title: "Your saved tasks", intro: "Tasks and appointments load from the server; the timeline reads their original records.",
      journeyTitle: "My journey from original records", journeyIntro: "This journey shows saved tasks, appointments and source records in date and time order.",
      journeyEmpty: "Create your first journey to see your moments and source records here.",
      loading: "Checking session and loading tasks…", unauthenticated: "Sign in to your Mihwar account to view saved data. Example data is hidden.",
      expired: "Your session expired. Sign in to Mihwar again.",
      sessionProviderUnavailable: "The Mihwar session provider is not connected in this build, so the account could not be verified and no data was loaded.",
      unavailable: "Identity or backend service is unavailable. Example data is hidden.",
      error: "Could not load server data. Try again.", retry: "Retry", reload: "Refresh", empty: "No saved tasks yet.",
      noJourney: "There is no active journey in this account. A journey is required before creating tasks.",
      add: "Add task", name: "Task name", date: "Task date", estimate: "Estimated minutes",
      priority: "Priority", priorities: ["Unspecified", "Low", "Normal", "Medium", "High", "Urgent"],
      save: "Save to server", cancel: "Cancel", complete: "Complete", reopen: "Reopen", edit: "Edit",
      archive: "Archive", archivedView: "View archive", activeView: "View active tasks", restore: "Restore",
      saved: "The server confirmed the task was saved.", updated: "The server confirmed the task update.",
      archived: "The server confirmed the task was archived.", saving: "Saving…", conflict: "The task changed on the server. Refresh and retry.",
      habitSaved: "The server confirmed the habit record update.", habitConflict: "The habit record changed on the server. Refresh and retry.",
      habitArchived: "The server confirmed the habit was archived; its history is preserved.", habitRestored: "The server confirmed the habit was restored.",
      eventSaved: "The server confirmed the appointment name update.", eventConflict: "The appointment changed on the server. Refresh and retry.",
      eventValidation: "Check the appointment name.", eventMissing: "The appointment is no longer available in this view. Keep the draft text or cancel editing.",
      dayChanged: "The date changed; the summary was refreshed without saving the previous day.",
      validation: "Check the name, date, and estimate.", timeline: "Timeline · derived from original tasks and appointments",
      timelineEmpty: "There are no tasks or appointments in this period.",
      timelineError: "Could not load timeline appointments. Try again.",
      timelineUnavailable: "Timeline appointments are currently unavailable.",
      timelineAllDay: "All day", timelineOngoing: "Continues from an earlier date",
      timelineRecurring: "Recurring appointment · occurrence in this period", timelineDraftLock: "Save or cancel the appointment edit before changing the period.",
      eventDraft: "Appointment name draft",
      createJourney: "Create a journey", journeyName: "Journey name",
      day: "Day", week: "Week", month: "Month", year: "Year",
      previous: "Previous", next: "Next", selectDate: "Choose date",
      status: "Connection status", dateRequired: "Choose a date.", network: "Could not reach the server.",
      expiredNotice: "The server rejected the session; sign in again.",
      trialNotStarted: "Start your free trial now. It lasts exactly 48 hours according to server time.",
      trialActive: "Your free trial is active.", trialExpired: "Your trial has ended. Enter an activation code to restore access.",
      trialReadOnly: "Your trial ended or your license was revoked. Your data remains available read-only; manage activation in your SARH account.",
      trialReadOnlyLocal: "Your trial ended. Your data remains available read-only; enter an activation code to edit again.",
      openSarhAccount: "Open SARH account",
      activated: "Your account is activated.", suspended: "This account is suspended. Contact the administrator.",
      startTrial: "Start free trial", redeem: "Activate", activationCode: "Activation code",
      accessError: "Could not verify access status.",
      activationRejected: "This code is invalid, expired, disabled, or fully redeemed."
    }
  };

  let language = "ar";
  let client = createApiClient({
    onAuthStateChange(status) {
      if (status === "expired" || status === "unauthenticated" || status === "unavailable") setAuth(status);
    }
  });
  let repository = createTaskRepository(client);
  let daySourcesRepository = createDaySourcesRepository(client);
  const moduleRecords = createModuleRecordsController({ getClient: () => client, notify: () => notifyRender() });
  const dailyLivePrayer = createDailyLivePrayer({
    getClient: () => client, notify: () => notifyRender(),
    service: createPrayerService({ provider: createAladhanProvider() })
  });
  const dailyWorship = createDailyWorship({ getClient: () => client, notify: () => notifyRender() });
  root.MihwerWorshipStatus = (date, key) => dailyWorship.statusFor(date, key);
  // Supplies the original road with saved server records instead of the local preview stations.
  root.MihwerServerRouteEntries = () => {
    if (state.auth !== "authenticated" || state.surface !== "journey" || state.period !== "day" || !state.journey) return null;
    const day = state.selectedDate || currentDate(state.journey.timeZone);
    // Index prefix keeps schedule order when stops share a minute (Fajr before morning adhkar).
    const worship = dailyWorship.routeItems(language).map((item, index) => ({
      id: `worship:${String(index).padStart(2, "0")}-${item.key}`, title: item.title, kind: "worship", sourceType: "worship", sourceId: item.key,
      startMinute: item.minute, endMinute: item.minute, durationMinutes: null, actualMinutes: null,
      status: item.status, summary: item.time, notes: ""
    }));
    const tasks = state.tasks.filter(task => task.startDate === day && ["active", "completed"].includes(task.status))
      .map(task => ({
        id: `server-task:${task.id}`, title: String(task.title || "—"), kind: "serverTask", sourceType: "serverTask", sourceId: task.id,
        startMinute: null, endMinute: null, durationMinutes: null, actualMinutes: null,
        status: task.status === "completed" ? "completed" : "scheduled", summary: "", notes: ""
      }));
    return [...worship, ...tasks];
  };
  let sessionProvider = null;
  let sessionSubscription = null;
  let sessionProviderGeneration = 0;
  let activeSessionUserId = null;
  let refreshController = null;
  let actionController = null;
  let trialTimer = null;
  let identityEpoch = 0;
  let started = false;

  function text(key) {
    return messages[language]?.[key] || messages.ar[key] || key;
  }

  function isReadOnly() {
    return state.access?.status === "trial_expired";
  }

  function clearTrialTimer() {
    if (trialTimer !== null) root.clearTimeout(trialTimer);
    trialTimer = null;
  }

  function scheduleTrialRecheck(access, receivedAt) {
    clearTrialTimer();
    if (!root.document || typeof root.setTimeout !== "function" || access?.status !== "trial_active") return;
    const elapsed = receivedAt === null ? 0 : Math.max(0, root.performance.now() - receivedAt);
    const remaining = Date.parse(access.trial_expires_at) - Date.parse(access.server_now) - elapsed;
    if (!Number.isFinite(remaining)) throw new ApiError("invalid_access_timing", 502);
    trialTimer = root.setTimeout(() => {
      trialTimer = null;
      if (state.auth === "authenticated") refresh();
    }, Math.max(100, Math.min(2_147_483_647, remaining + 100)));
  }

  function activationForm() {
    return `<form data-activation-form><label class="field">${escapeHtml(text("activationCode"))}
      <input name="code" autocomplete="one-time-code" maxlength="64" required></label>
      <p class="backend-task-error" role="alert">${escapeHtml(state.error ? text(state.error === "activation_code_rejected" ? "activationRejected" : "accessError") : "")}</p>
      <button class="primary" type="submit" ${state.busy ? "disabled" : ""}>${escapeHtml(text("redeem"))}</button></form>`;
  }

  function readOnlyNotice() {
    if (!isReadOnly()) return "";
    if (state.access.managed_by !== "sarh") {
      return `<section class="panel" role="status" data-trial-read-only><p>${escapeHtml(text("trialReadOnlyLocal"))}</p>
        ${activationForm()}</section>`;
    }
    let accountUrl = "";
    try {
      const configured = root.MihwarAuth?.state?.authConfig?.sarhAccountOrigin;
      const url = new URL(configured);
      const local = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
      if ((url.protocol === "https:" || local) && url.origin === configured) accountUrl = `${url.origin}/account.html`;
    } catch {
      accountUrl = "";
    }
    return `<section class="panel" role="status" data-trial-read-only data-sarh-read-only><p>${escapeHtml(text("trialReadOnly"))}</p>
      ${accountUrl ? `<a href="${escapeHtml(accountUrl)}">${escapeHtml(text("openSarhAccount"))}</a>` : ""}</section>`;
  }

  function actionErrorText(error) {
    return text(error === "version_conflict" ? "conflict" :
      error === "habit_conflict" ? "habitConflict" : error === "event_conflict" ? "eventConflict" :
      error === "event_validation" ? "eventValidation" : error === "event_missing" ? "eventMissing" :
      error === "validation_failed" ? "validation" : "error");
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function setAuth(status) {
    if (status === "expired" || status === "unauthenticated") {
      identityEpoch += 1;
      clearPrivateState();
    }
    state.auth = status;
    state.busy = status === "loading";
    notifyRender();
  }

  function notifyRender() {
    if (typeof root.render === "function") root.render();
    else if (typeof document !== "undefined") document.dispatchEvent(new CustomEvent("mihwer:task-state"));
  }

  function clearPrivateState() {
    clearTrialTimer();
    dailyLivePrayer.reset();
    dailyWorship.reset();
    moduleRecords?.reset();
    refreshController?.abort();
    refreshController = null;
    actionController?.abort();
    actionController = null;
    state.tasks = [];
    state.archivedTasks = [];
    state.archivedView = false;
    state.journey = null;
    state.access = null;
    state.selectedDate = null;
    state.loadedToday = null;
    state.editing = null;
    state.draft = null;
    state.journeyDraft = "";
    state.dailyOpen = false;
    state.trackerView = "tasks";
    state.activitySections = { progress: false, timeline: false, modules: false };
    state.dailySkipped = [];
    state.dailySources = { status: "unavailable" };
    state.trackerSources = { status: "unavailable" };
    state.selectedSources = { status: "unavailable" };
    state.trackerSources = { status: "unavailable" };
    state.selectedSources = { status: "unavailable" };
    state.timelineAppointments = { status: "unavailable", events: [] };
    state.eventDraft = null;
  }

  function beginAction() {
    actionController?.abort();
    actionController = new AbortController();
    return actionController;
  }

  function finishAction(controller) {
    if (actionController === controller) actionController = null;
  }

  function configureSessionProvider(provider) {
    sessionProviderGeneration += 1;
    const generation = sessionProviderGeneration;
    activeSessionUserId = null;
    sessionSubscription?.unsubscribe?.();
    sessionSubscription = null;
    identityEpoch += 1;
    clearPrivateState();
    sessionProvider = provider;
    client.setSessionProvider(provider);
    if (typeof provider?.subscribe === "function") {
      sessionSubscription = provider.subscribe(session => {
        if (generation !== sessionProviderGeneration) return;
        const userId = typeof session?.user?.id === "string" && session.user.id ? session.user.id : null;
        if (userId && userId === activeSessionUserId && state.auth === "authenticated") return;
        activeSessionUserId = userId;
        identityEpoch += 1;
        clearPrivateState();
        if (!session) {
          state.auth = "unauthenticated";
          state.busy = false;
          notifyRender();
          return;
        }
        refresh();
      });
    }
    return refresh();
  }

  function configureApiClient(options) {
    sessionProviderGeneration += 1;
    activeSessionUserId = null;
    sessionSubscription?.unsubscribe?.();
    sessionSubscription = null;
    identityEpoch += 1;
    clearPrivateState();
    client = createApiClient(options);
    repository = createTaskRepository(client);
    daySourcesRepository = createDaySourcesRepository(client);
    sessionProvider = options?.sessionProvider || null;
    return client;
  }

  function guessSessionProvider() {
    const provider = sessionProvider || root.MihwarSession;
    return provider && typeof provider.getAccessToken === "function" ? provider : null;
  }

  async function refresh() {
    clearTrialTimer();
    const tokenProvider = guessSessionProvider();
    if (!tokenProvider) {
      refreshController?.abort();
      refreshController = null;
      clearPrivateState();
      state.auth = "unavailable";
      state.busy = false;
      state.error = "session_provider_unavailable";
      notifyRender();
      return;
    }
    refreshController?.abort();
    const controller = new AbortController();
    refreshController = controller;
    const isCurrent = () => refreshController === controller && !controller.signal.aborted;
    state.auth = "loading";
    state.busy = true;
    state.error = "";
    state.notice = "";
    notifyRender();
    try {
      client.setSessionProvider(tokenProvider);
      let token = null;
      try {
        token = await tokenProvider.getAccessToken();
      } catch {
        if (!isCurrent()) return;
        state.auth = "unavailable";
        state.error = "session_unavailable";
        return;
      }
      if (!isCurrent()) return;
      if (!token) {
        state.auth = "unauthenticated";
        state.access = null;
        state.journey = null;
        state.tasks = [];
        state.archivedTasks = [];
        state.selectedDate = null;
        state.loadedToday = null;
        state.editing = null;
        state.draft = null;
        state.dailySources = { status: "unavailable" };
        state.trackerSources = { status: "unavailable" };
        state.selectedSources = { status: "unavailable" };
        state.timelineAppointments = { status: "unavailable", events: [] };
        state.eventDraft = null;
        return;
      }
      let access = await client.request("access", {
        query: { action: "status" },
        signal: controller.signal
      });
      if (!isCurrent()) return;
      if (access?.status === "trial_not_started") {
        access = await client.request("access", {
          method: "POST", query: { action: "start" }, body: {}, signal: controller.signal
        });
        if (!isCurrent()) return;
      }
      if (!["trial_not_started", "trial_active", "trial_expired", "activated", "suspended"].includes(access?.status)) {
        throw new ApiError("invalid_access_status", 502);
      }
      const receivedAt = typeof root.performance?.now === "function" ? root.performance.now() : null;
      state.access = access;
      if (access.status === "trial_not_started" || access.status === "suspended") {
        state.auth = access.status;
        state.journey = null;
        state.tasks = [];
        state.archivedTasks = [];
        state.selectedDate = null;
        state.loadedToday = null;
        state.editing = null;
        state.draft = null;
        state.dailySources = { status: "unavailable" };
        state.timelineAppointments = { status: "unavailable", events: [] };
        state.dailySkipped = [];
        state.eventDraft = null;
        return;
      }
      if (isReadOnly()) {
        state.editing = null;
        state.draft = null;
        state.eventDraft = null;
      }
      const journeys = await repository.listJourneys({ signal: controller.signal });
      if (!isCurrent()) return;
      const journey = journeys[0] || null;
      const today = journey ? currentDate(journey.timeZone) : null;
      const selectedDate = state.selectedDate || today || currentDate();
      const isActivitySurface = state.surface === "activities" || state.surface === "tasks" || state.surface === "habits";
      const visibleRange = isActivitySurface && state.period === "week"
        ? weekRange(selectedDate) : periodRange(selectedDate, state.period);
      const trackerRange = weekRange(selectedDate);
      const loadSources = date => daySourcesRepository.load({
        journeyId: journey.id, today: date, timeZone: journey.timeZone, signal: controller.signal
      }).then(data => ({ status: "ready", data })).catch(error => {
        if (error?.status === 401 || error?.status >= 500 || error?.code === "request_aborted") throw error;
        console.error("Could not load habit sources:", error);
        return { status: "error" };
      });
      const [loaded, dailySources, timelineAppointments, trackerSources, selectedSources] = journey ? await Promise.all([
        loadTaskWindows(journey, selectedDate, state.period, controller.signal, today, isActivitySurface ? trackerRange : null),
        daySourcesRepository.load({
          journeyId: journey.id, today,
          timeZone: journey.timeZone, signal: controller.signal
        }).then(data => ({ status: "ready", data })).catch(error => {
          if (error?.status === 401 || error?.status >= 500 || error?.code === "request_aborted") throw error;
          return { status: "error" };
        }),
        daySourcesRepository.listEvents({
          journeyId: journey.id, fromDate: visibleRange.start, toDate: visibleRange.end,
          timeZone: journey.timeZone, signal: controller.signal
        }).then(events => ({ status: "ready", events })).catch(error => {
          if (error?.status === 401 || error?.status >= 500 || error?.code === "request_aborted") throw error;
          return { status: "error", events: [] };
        }),
        isActivitySurface ? loadSources(trackerRange.end) : Promise.resolve({ status: "unavailable" }),
        isActivitySurface ? loadSources(selectedDate) : Promise.resolve({ status: "unavailable" })
      ]) : [{ tasks: [], today: null }, { status: "unavailable" }, { status: "unavailable", events: [] }, { status: "unavailable" }, { status: "unavailable" }];
      if (!isCurrent()) return;
      const archivedTasks = journey && state.archivedView
        ? await repository.list(journey.id, { includeArchived: true, signal: controller.signal })
        : [];
      if (!isCurrent()) return;
      if (state.loadedToday !== loaded.today) state.dailySkipped = [];
      state.journey = journey;
      state.selectedDate = selectedDate;
      state.tasks = loaded.tasks;
      state.archivedTasks = archivedTasks;
      state.loadedToday = loaded.today;
      state.dailySources = dailySources;
      state.trackerSources = trackerSources;
      state.selectedSources = selectedSources;
      state.timelineAppointments = timelineAppointments;
      const eventSource = state.eventDraft?.surface === "timeline" ? timelineAppointments : dailySources;
      if (state.eventDraft && eventSource.status === "ready" && !eventForDraft()) {
        state.error = "event_missing";
      }
      state.auth = "authenticated";
      scheduleTrialRecheck(access, receivedAt);
    } catch (error) {
      if (!isCurrent()) return;
      state.tasks = [];
      state.archivedTasks = [];
      state.journey = null;
      state.selectedDate = null;
      state.loadedToday = null;
      state.dailySources = { status: "unavailable" };
      state.trackerSources = { status: "unavailable" };
      state.selectedSources = { status: "unavailable" };
      state.timelineAppointments = { status: "unavailable", events: [] };
      state.error = error instanceof ApiError ? error.code : "backend_error";
      if (error?.status === 401 || error?.code === "unauthenticated") {
        state.auth = "expired";
        root.dispatchEvent?.(new CustomEvent("mihwar:session-expired"));
      }
      else if (error?.status === 503 || error?.code === "session_unavailable") state.auth = "unavailable";
      else state.auth = "error";
    } finally {
      if (isCurrent()) {
        state.busy = false;
        notifyRender();
      }
    }
  }

  function authView() {
    if (state.auth === "trial_not_started") {
      return `<section class="panel" role="status"><h1>${escapeHtml(text("title"))}</h1>
        <p>${escapeHtml(text("trialNotStarted"))}</p>
        ${state.error ? `<p class="backend-task-error" role="alert">${escapeHtml(text("accessError"))}</p>` : ""}
        <button class="primary" type="button" data-access-start ${state.busy ? "disabled" : ""}>${escapeHtml(text("startTrial"))}</button></section>`;
    }
    if (state.auth === "trial_expired") {
      return `<section class="panel" role="status"><h1>${escapeHtml(text("title"))}</h1>
        <p>${escapeHtml(text("trialExpired"))}</p>
        ${activationForm()}</section>`;
    }
    if (state.auth === "suspended") {
      return `<section class="panel" role="status"><h1>${escapeHtml(text("title"))}</h1><p>${escapeHtml(text("suspended"))}</p></section>`;
    }
    const key = state.auth === "loading" ? "loading" :
      state.auth === "unauthenticated" ? "unauthenticated" :
      state.auth === "expired" ? "expired" :
      state.auth === "unavailable" ? state.error === "session_provider_unavailable" ?
        "sessionProviderUnavailable" : "unavailable" : "error";
    return `<section class="panel" role="status" aria-live="polite">
      <p class="eyebrow">${escapeHtml(text("status"))}</p>
      <h1>${escapeHtml(text("title"))}</h1>
      <p>${escapeHtml(text(key))}</p>
      ${state.auth === "loading" ? "" : `<button class="primary" type="button" data-backend-retry>${escapeHtml(text("retry"))}</button>`}
    </section>`;
  }

  function taskRow(task) {
    const status = task.status === "completed" ? text("reopen") : text("complete");
    return `<article class="panel backend-task" data-task-id="${escapeHtml(task.id)}">
      <h3>${escapeHtml(task.title)}</h3>
      <p class="muted">${escapeHtml(task.startDate)} · ${task.estimateMinutes ?? "—"} ${language === "ar" ? "دقيقة" : "min"}</p>
      <div class="options">
        ${state.archivedView ? `<button class="secondary" type="button" data-task-restore="${escapeHtml(task.id)}" ${state.busy || isReadOnly() ? "disabled" : ""}>${escapeHtml(text("restore"))}</button>` : `<button class="secondary" type="button" data-task-edit="${escapeHtml(task.id)}" ${state.busy || isReadOnly() ? "disabled" : ""}>${escapeHtml(text("edit"))}</button>
        <button class="secondary" type="button" data-task-toggle="${escapeHtml(task.id)}" ${state.busy || isReadOnly() ? "disabled" : ""}>${escapeHtml(status)}</button>
        <button class="secondary" type="button" data-task-archive="${escapeHtml(task.id)}" ${state.busy || isReadOnly() ? "disabled" : ""}>${escapeHtml(text("archive"))}</button>`}
      </div>
    </article>`;
  }

  function formView(task = null) {
    const draft = state.draft || {
      title: task?.title || "",
      date: task?.startDate || state.selectedDate || currentDate(state.journey?.timeZone),
      estimate: task?.estimateMinutes ?? "",
      priority: task?.priority ?? 2
    };
    return `<form class="panel backend-task-form" data-backend-task-form="${task ? "edit" : "create"}" data-task-id="${escapeHtml(task?.id || "")}">
      <label class="field">${escapeHtml(text("name"))}<input name="title" maxlength="200" required value="${escapeHtml(draft.title)}"></label>
      <label class="field">${escapeHtml(text("date"))}<input name="date" type="date" required value="${escapeHtml(draft.date)}"></label>
      <label class="field">${escapeHtml(text("estimate"))}<input name="estimate" type="number" min="1" max="10080" step="1" value="${escapeHtml(draft.estimate)}"></label>
      <label class="field">${escapeHtml(text("priority"))}<select name="priority">${text("priorities").map((label, value) =>
        `<option value="${value}" ${Number(draft.priority) === value ? "selected" : ""}>${escapeHtml(label)}</option>`
      ).join("")}</select></label>
      <p class="backend-task-error" role="alert">${escapeHtml(state.error ? actionErrorText(state.error) : "")}</p>
      <p class="backend-task-notice" role="status" aria-live="polite">${escapeHtml(state.notice)}</p>
      <div class="options"><button class="primary" type="submit" ${state.busy ? "disabled" : ""}>${escapeHtml(state.busy ? text("saving") : text("save"))}</button>
      <button class="secondary" type="button" data-task-cancel>${escapeHtml(text("cancel"))}</button></div>
    </form>`;
  }

  function currentDate(timeZone) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  }

  function weekRange(date) {
    const day = new Date(`${date}T00:00:00.000Z`).getUTCDay();
    const start = shiftDate(date, -day);
    return { start, end: shiftDate(start, 6) };
  }

  async function loadTaskWindows(journey, date, period, signal, today, trackerRange = null) {
    const firstRecent = new Date(`${today}T00:00:00.000Z`);
    firstRecent.setUTCDate(firstRecent.getUTCDate() - 29);
    const recent = { start: firstRecent.toISOString().slice(0, 10), end: today };
    let visible = trackerRange && period === "week" ? trackerRange : periodRange(date, period);
    if (trackerRange) visible = {
      start: visible.start < trackerRange.start ? visible.start : trackerRange.start,
      end: visible.end > trackerRange.end ? visible.end : trackerRange.end
    };
    const ranges = visible.start <= recent.end && recent.start <= visible.end
      ? [{ start: visible.start < recent.start ? visible.start : recent.start, end: visible.end > recent.end ? visible.end : recent.end }]
      : [visible, recent];
    const pages = await Promise.all(ranges.map(range => repository.list(journey.id, {
      fromDate: range.start, toDate: range.end, signal
    })));
    return { tasks: pages.flat(), today };
  }

  function periodRange(date, period) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "") ||
        !["day", "week", "month", "year"].includes(period)) {
      throw new TypeError("invalid_period");
    }
    const first = new Date(`${date}T00:00:00.000Z`);
    if (Number.isNaN(first.valueOf()) || first.toISOString().slice(0, 10) !== date) {
      throw new TypeError("invalid_period_date");
    }
    const last = new Date(first);
    if (period === "week") {
      first.setUTCDate(first.getUTCDate() - 3);
      last.setUTCDate(last.getUTCDate() + 3);
    } else if (period === "month") {
      first.setUTCDate(1);
      last.setUTCMonth(last.getUTCMonth() + 1, 0);
    } else if (period === "year") {
      first.setUTCMonth(0, 1);
      last.setUTCMonth(11, 31);
    }
    return Object.freeze({ start: first.toISOString().slice(0, 10), end: last.toISOString().slice(0, 10) });
  }

  function shiftPeriodDate(date, period, direction) {
    if (![-1, 1].includes(direction)) throw new TypeError("invalid_period_direction");
    const shifted = new Date(`${date}T00:00:00.000Z`);
    if (Number.isNaN(shifted.valueOf()) || shifted.toISOString().slice(0, 10) !== date) {
      throw new TypeError("invalid_period_date");
    }
    if (period === "day") shifted.setUTCDate(shifted.getUTCDate() + direction);
    else if (period === "week") shifted.setUTCDate(shifted.getUTCDate() + 7 * direction);
    else if (period === "month" || period === "year") {
      const desiredDay = shifted.getUTCDate();
      const targetMonth = shifted.getUTCMonth() + (period === "month" ? direction : direction * 12);
      shifted.setUTCDate(1);
      shifted.setUTCMonth(targetMonth);
      const lastDay = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, 0)).getUTCDate();
      shifted.setUTCDate(Math.min(desiredDay, lastDay));
    } else throw new TypeError("invalid_period");
    return shifted.toISOString().slice(0, 10);
  }

  function eventForDraft() {
    if (!state.eventDraft) return null;
    const source = state.eventDraft.surface === "timeline" ? state.timelineAppointments : state.dailySources;
    const events = source.status === "ready"
      ? state.eventDraft.surface === "timeline" ? source.events : source.data.events
      : [];
    return events.find(event => event.id === state.eventDraft.id && !event.recurring) || null;
  }

  function timelineEvents() {
    const tasks = state.tasks.filter(task => task.status !== "archived").map(toTimelineEvent);
    const appointments = state.timelineAppointments.status === "ready"
      ? state.timelineAppointments.events.map(event => ({
        id: `calendar:${event.id}${event.occurrenceDate ? `:${event.occurrenceDate}` : ""}`,
        sourceId: event.id, sourceType: "calendar-event",
        title: event.title, localDate: event.startDate, original: event
      }))
      : [];
    return [...tasks, ...appointments];
  }

  function timelineRow(event, range) {
    if (event.sourceType === "task") {
      return `<article class="panel" data-timeline-source="${escapeHtml(event.id)}"><time>${escapeHtml(event.localDate)}</time> · ${escapeHtml(event.title)}
        <div class="options"><button class="secondary" type="button" data-task-toggle="${escapeHtml(event.sourceId)}" ${state.busy || state.eventDraft || isReadOnly() ? "disabled" : ""}>${escapeHtml(event.status === "completed" ? text("reopen") : text("complete"))}</button>
        <button class="secondary" type="button" data-task-edit="${escapeHtml(event.sourceId)}" ${state.busy || state.eventDraft || isReadOnly() ? "disabled" : ""}>${escapeHtml(text("edit"))}</button></div></article>`;
    }
    const original = event.original;
    const date = original.startsBeforeRange ? range.start : event.localDate;
    const time = original.allDay ? text("timelineAllDay") :
      original.startsBeforeRange ? text("timelineOngoing") :
      new Intl.DateTimeFormat(language === "ar" ? "ar" : "en", {
        timeZone: state.journey.timeZone, hour: "2-digit", minute: "2-digit"
      }).format(new Date(original.startAt));
    const editor = renderEventControls(original, language, state.busy || Boolean(state.editing) || isReadOnly(),
      state.eventDraft, state.eventDraft && state.error ? actionErrorText(state.error) : "", "timeline");
    return `<article class="panel" data-timeline-source="${escapeHtml(event.id)}"><time>${escapeHtml(date)}</time> · ${escapeHtml(event.title)} · <bdi>${escapeHtml(time)}</bdi>
      ${original.recurring ? `<span class="muted"> · ${escapeHtml(text("timelineRecurring"))}</span>` : ""}${editor}</article>`;
  }

  function nextDailyPrayer() {
    const inputs = typeof root.MihwerPrayerInputs === "function" ? root.MihwerPrayerInputs() : null;
    if (!inputs || !state.journey || !state.loadedToday) return { status: "unavailable" };
    try {
      return nextPrayer({ ...inputs, today: state.loadedToday, timeZone: state.journey.timeZone });
    } catch (error) {
      console.error("Could not calculate the next prayer:", error);
      return { status: "error" };
    }
  }

  function progressTracker() {
    if (!state.loadedToday) return "";
    const heatmap = root.MihwerProgressHeatmap || require("../progress-heatmap");
    const sources = state.trackerSources;
    const habits = sources.status === "ready" ? sources.data.heatmapHabits : [];
    const days = state.tasks.filter(task => ["active", "completed"].includes(task.status)).map(task => ({
      date: task.startDate,
      stations: [{ habit: false, tasks: [{ id: task.id, name: task.title, status: task.status === "completed" ? "done" : "pending" }] }],
      activities: []
    }));
    const grouped = new Map();
    for (const day of days) {
      if (!grouped.has(day.date)) grouped.set(day.date, { date: day.date, stations: [], activities: [] });
      grouped.get(day.date).stations.push(...day.stations);
    }
    const model = heatmap.build({ today: weekRange(state.selectedDate).end, days: [...grouped.values()], habits });
    const ar = language === "ar";
    const navigation = { today: state.loadedToday, selectedDate: state.selectedDate, disabled: state.busy || Boolean(state.editing || state.eventDraft) };
    const habitsView = sources.status === "ready"
      ? heatmap.renderHabitTracker(model, habits, language, navigation)
      : `<section class="activity-progress-card">${heatmap.renderDatePicker(navigation, language)}<p role="${sources.status === "error" ? "alert" : "status"}">${ar ? "تعذر عرض سجلات العادات حالياً." : "Habit records are currently unavailable."}</p></section>`;
    return `<div class="tracker-dashboard">
      <div class="tracker-switch">
        <input type="radio" name="tracker-view" id="tracker-tasks" value="tasks" ${state.trackerView === "tasks" ? "checked" : ""}><label for="tracker-tasks">${ar ? "متابعة المهام" : "Task tracker"}</label>
        <input type="radio" name="tracker-view" id="tracker-habits" value="habits" ${state.trackerView === "habits" ? "checked" : ""}><label for="tracker-habits">${ar ? "متابعة العادات" : "Habit tracker"}</label>
        <div class="tracker-pane tracker-pane-tasks">${heatmap.renderWeek(model, "tasks", language, navigation)}<p class="tracker-source">${ar ? "حالة المهام الحالية حسب تاريخها؛ المهام المتوقفة مستبعدة." : "Current task status by task date; paused tasks are excluded."}</p></div>
        <div class="tracker-pane tracker-pane-habits">${habitsView}</div>
      </div>
    </div>`;
  }

  function selectedHabitsView() {
    const sources = state.selectedSources;
    const ar = language === "ar";
    const title = ar ? "عادات اليوم المحدد" : "Habits for selected day";
    if (sources.status !== "ready") return `<section class="panel"><h2>${title}</h2><p role="${sources.status === "error" ? "alert" : "status"}">${ar ? "تعذر تحميل عادات اليوم المحدد." : "Could not load habits for the selected day."}</p></section>`;
    const future = state.selectedDate > state.loadedToday;
    const habits = sources.data.todayHabits;
    const names = ar ? { completed: "مكتملة", partial: "جزئية", skipped: "متجاوزة" } : { completed: "Completed", partial: "Partial", skipped: "Skipped" };
    const actions = ar ? { completed: "إنجاز", partial: "جزئي", skipped: "تجاوز" } : { completed: "Complete", partial: "Partial", skipped: "Skip" };
    return `<section class="panel selected-habits"><h2>${title} · <bdi>${escapeHtml(state.selectedDate)}</bdi></h2>
      ${future ? `<p class="muted">${ar ? "لا يمكن تسجيل العادات في يوم مستقبلي." : "Habits cannot be recorded for a future day."}</p>` : ""}
      ${habits.length ? habits.map(habit => `<article class="selected-habit"><div><strong>${escapeHtml(habit.name)}</strong><small>${escapeHtml(habit.record ? names[habit.record.status] : ar ? "لم يُسجل" : "Not recorded")}</small></div>
        <div class="options">${Object.entries(actions).map(([status, label]) => `<button type="button" class="secondary" data-selected-habit="${escapeHtml(habit.id)}" data-habit-status="${status}" ${state.busy || future || isReadOnly() || habit.record?.status === status ? "disabled" : ""}>${escapeHtml(label)}</button>`).join("")}</div></article>`).join("") : `<p class="muted">${ar ? "لا توجد عادات نشطة مجدولة لهذا اليوم." : "No active habits are scheduled for this day."}</p>`}
      <p class="muted">${ar ? "يمكن تعديل العادات النشطة المجدولة فقط، وفق قواعد الخادم." : "Only active scheduled habits can be edited, according to server rules."}</p></section>`;
  }

  function activityMode() {
    if (state.surface === "tasks") return "tasks";
    if (state.surface === "habits") return "habits";
    return state.activityMode === "habits" ? "habits" : "tasks";
  }

  function trackerModel() {
    if (!state.loadedToday) return null;
    const heatmap = root.MihwerProgressHeatmap || require("../progress-heatmap");
    const sources = state.trackerSources;
    const habits = sources.status === "ready" ? sources.data.heatmapHabits : [];
    const grouped = new Map();
    for (const task of state.tasks.filter(item => ["active", "completed"].includes(item.status))) {
      if (!grouped.has(task.startDate)) grouped.set(task.startDate, { date: task.startDate, stations: [], activities: [] });
      grouped.get(task.startDate).stations.push({
        habit: false,
        tasks: [{ id: task.id, name: task.title, status: task.status === "completed" ? "done" : "pending" }]
      });
    }
    return heatmap.build({
      today: weekRange(state.selectedDate).end,
      days: [...grouped.values()],
      habits
    });
  }

  function priorityGroup(priority) {
    return priority >= 5 ? "urgent-important" : priority === 4 ? "urgent-not-important" :
      priority === 3 ? "not-urgent-important" : "not-urgent-not-important";
  }

  function activityTaskRow(task) {
    const ar = language === "ar";
    const done = task.status === "completed";
    const paused = task.status === "paused";
    const archived = state.archivedView;
    const disabled = state.busy || isReadOnly();
    const priority = Number.isInteger(task.priority) ? task.priority : 0;
    const priorityLabel = text("priorities")[priority] || text("priorities")[0];
    const estimate = task.estimateMinutes == null ? "—" :
      `<bdi dir="ltr">${task.estimateMinutes}</bdi> ${ar ? "د" : "min"}`;
    const status = archived ? (ar ? "مؤرشفة" : "Archived") : done ? (ar ? "منجزة" : "Completed") :
      paused ? (ar ? "متوقفة" : "Paused") : (ar ? "متبقية" : "Remaining");
    const action = archived
      ? `<button class="activity-edit" type="button" data-task-restore="${escapeHtml(task.id)}" aria-label="${escapeHtml(text("restore"))}: ${escapeHtml(task.title)}" title="${escapeHtml(text("restore"))}" ${disabled ? "disabled" : ""}>↺</button>`
      : `<button class="activity-edit" type="button" data-task-edit="${escapeHtml(task.id)}" aria-label="${escapeHtml(text("edit"))}: ${escapeHtml(task.title)}" title="${escapeHtml(text("edit"))}" ${disabled ? "disabled" : ""}>✎</button>
        <button class="activity-archive" type="button" data-task-archive="${escapeHtml(task.id)}" aria-label="${escapeHtml(text("archive"))}: ${escapeHtml(task.title)}" title="${escapeHtml(text("archive"))}" ${disabled ? "disabled" : ""}>▤</button>`;
    return `<article class="activity-entry is-task status-${done ? "done" : paused ? "paused" : "pending"}${archived ? " is-archived" : ""}" data-priority="${priorityGroup(priority)}" data-task-id="${escapeHtml(task.id)}">
      <button class="activity-check" type="button" data-task-toggle="${escapeHtml(task.id)}" aria-label="${escapeHtml(done ? text("reopen") : text("complete"))}: ${escapeHtml(task.title)}" title="${escapeHtml(status)}" ${disabled || archived ? "disabled" : ""}>${done ? "✓" : paused ? "Ⅱ" : ""}</button>
      <div class="activity-entry-detail"><span class="activity-entry-heading"><span class="activity-priority-swatch" role="img" aria-label="${escapeHtml(priorityLabel)}" title="${escapeHtml(priorityLabel)}"></span><span class="activity-entry-copy"><strong>${escapeHtml(task.title)}</strong><small><bdi dir="ltr">${escapeHtml(task.startDate)}</bdi> · ${estimate} · ${escapeHtml(priorityLabel)} · ${escapeHtml(status)}</small></span></span></div>
      ${action}
    </article>`;
  }

  function habitRecordText(habit) {
    const ar = language === "ar";
    const record = habit.record;
    if (!record) return ar ? "لم تُسجل" : "Not recorded";
    return ar ? { completed: "مكتملة", partial: "جزئية", skipped: "متجاوزة" }[record.status] || record.status :
      { completed: "Completed", partial: "Partial", skipped: "Skipped" }[record.status] || record.status;
  }

  function habitStreak(habit) {
    if (!habit?.definition || !state.loadedToday) return null;
    const records = state.trackerSources.status === "ready"
      ? (state.trackerSources.data.heatmapHabits.find(item => item.id === habit.id)?.records || {})
      : {};
    const definition = habit.definition;
    let count = 0;
    let date = state.loadedToday;
    for (let index = 0; index < 90; index++) {
      if (date < habit.startDate || habit.endDate && date > habit.endDate) break;
      const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
      const scheduled = definition.frequency === "daily" || Array.isArray(definition.days) && definition.days.includes(weekday);
      if (scheduled) {
        const record = records[date];
        if (record?.status === "completed") count++;
        else if (record?.status === "skipped") {
          // Exempt days stay neutral in the approved streak definition.
        } else if (date !== state.loadedToday) break;
      }
      date = shiftDate(date, -1);
    }
    return count;
  }

  function habitWeekDots(habit) {
    if (!habit?.definition || !state.loadedToday || state.trackerSources.status !== "ready") return "";
    const records = state.trackerSources.data.heatmapHabits.find(item => item.id === habit.id)?.records || {};
    const definition = habit.definition;
    const days = [];
    let date = state.loadedToday;
    for (let index = 0; index < 7; index++) {
      days.unshift(date);
      date = shiftDate(date, -1);
    }
    let completed = 0;
    let scheduledCount = 0;
    const dots = days.map(day => {
      if (day < habit.startDate || habit.endDate && day > habit.endDate) return `<i class="is-off"></i>`;
      const weekday = new Date(`${day}T00:00:00.000Z`).getUTCDay();
      const scheduled = definition.frequency === "daily" || Array.isArray(definition.days) && definition.days.includes(weekday);
      if (!scheduled) return `<i class="is-off"></i>`;
      scheduledCount++;
      const status = records[day]?.status;
      if (status === "completed") completed++;
      return `<i class="is-${escapeHtml(status || "missing")}"></i>`;
    });
    const ar = language === "ar";
    return `<span class="habit-week-dots" role="img" aria-label="${ar ? "آخر 7 أيام" : "Last 7 days"}: ${completed}/${scheduledCount}"><span aria-hidden="true">${dots.join("")}</span></span>`;
  }

  function activityHabitCard(habit, { archived = false } = {}) {
    const ar = language === "ar";
    const definition = habit.definition || {};
    const future = state.selectedDate > state.loadedToday;
    const scheduled = habit.scheduled === true && !archived && habit.status === "active" && !habit.deleted;
    const canRecord = scheduled && !future && !state.busy && !isReadOnly();
    const record = habit.record;
    const percent = record?.status === "completed" ? 100 : record?.status === "partial" ? 50 : 0;
    const disabled = !canRecord;
    const status = archived ? (ar ? "مؤرشفة" : "Archived") :
      scheduled ? future ? (ar ? "يوم مستقبلي" : "Future day") : habitRecordText(habit) :
        (ar ? "غير مجدولة" : "Not scheduled");
    const streak = scheduled ? habitStreak(habit) : null;
    const definitionText = definition.target == null ? "" :
      `<bdi dir="ltr">${escapeHtml(definition.target)} ${escapeHtml(definition.unit || "")}</bdi>`;
    const effective = definition.effectiveDate ? ` · ${ar ? "منذ" : "since"} ${escapeHtml(definition.effectiveDate)}` : "";
    const statusButton = (value, label, current) => `<button type="button" class="secondary" data-selected-habit="${escapeHtml(habit.id)}" data-habit-status="${value}" ${disabled || record?.status === value ? "disabled" : ""}>${escapeHtml(label)}</button>`;
    return `<article class="habit-checkin-card${archived ? " is-archived" : ""}" data-habit-id="${escapeHtml(habit.id)}">
      <div class="habit-checkin-title"><span class="habit-symbol" aria-hidden="true">✦</span><span><strong>${escapeHtml(habit.name)}</strong><small>${escapeHtml(status)}${definitionText ? ` · ${definitionText}` : ""}${effective}${streak ? ` · ${ar ? "سلسلة" : "streak"} <bdi dir="ltr">${streak}</bdi>` : ""}</small>${scheduled ? habitWeekDots(habit) : ""}</span></div>
      <button type="button" class="habit-progress${record?.status === "completed" ? " is-complete" : ""}" style="--habit-value:${percent}%" data-selected-habit="${escapeHtml(habit.id)}" data-habit-status="completed" aria-label="${ar ? "تسجيل إنجاز" : "Record completion"}: ${escapeHtml(habit.name)}" title="${escapeHtml(status)}" ${disabled || record?.status === "completed" ? "disabled" : ""}><span dir="ltr">${percent}%</span></button>
      <div class="habit-amount-controls">${archived
        ? `<button type="button" class="secondary" data-habit-restore="${escapeHtml(habit.id)}" ${state.busy || isReadOnly() ? "disabled" : ""}>${escapeHtml(ar ? "استعادة" : "Restore")}</button>`
        : `${statusButton("completed", ar ? "مكتمل" : "Done", record?.status)}
          ${statusButton("partial", ar ? "جزئي" : "Partial", record?.status)}
          ${statusButton("skipped", ar ? "تجاوز" : "Skip", record?.status)}
          <button type="button" class="habit-archive" data-habit-archive="${escapeHtml(habit.id)}" aria-label="${ar ? "أرشفة العادة" : "Archive habit"}: ${escapeHtml(habit.name)}" ${state.busy || isReadOnly() ? "disabled" : ""}>▤</button>`}</div>
    </article>`;
  }

  function habitComparison(habits) {
    const start = shiftDate(state.loadedToday, -29);
    return habits.map(habit => {
      const values = Object.entries(habit.records || {}).filter(([date]) => date >= start && date <= state.loadedToday).map(([, record]) => record);
      const completed = values.filter(record => record.status === "completed").length;
      const considered = values.filter(record => ["completed", "incomplete"].includes(record.status)).length;
      return { name: habit.name, completed, considered, rate: considered ? Math.round(completed / considered * 100) : null };
    }).sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1) || a.name.localeCompare(b.name));
  }

  function activitiesAnalysis(model) {
    if (!model) return "";
    const ar = language === "ar";
    const heatmap = root.MihwerProgressHeatmap || require("../progress-heatmap");
    const trackerStatus = state.trackerSources.status === "ready" ? "" :
      `<p role="${state.trackerSources.status === "error" ? "alert" : "status"}">${ar ? "تعذر عرض سجلات العادات حالياً." : "Habit records are currently unavailable."}</p>`;
    const navigation = {
      today: state.loadedToday, selectedDate: state.selectedDate,
      disabled: state.busy || Boolean(state.editing || state.eventDraft)
    };
    const source = state.trackerSources.status === "ready" ? state.trackerSources.data.heatmapHabits : [];
    const mode = activityMode();
    const comparison = mode === "habits" ? `<section class="activity-comparison"><h3>${ar ? "نسبة كل عادة خلال 30 يوماً" : "Habit rate over 30 days"}</h3>${habitComparison(source).map(item => {
      const enough = item.considered >= 3;
      return `<div class="activity-comparison-row"><span>${escapeHtml(item.name)}</span><div class="activity-comparison-bar" style="--bar:${enough ? item.rate : 0}%"><i></i></div><small>${enough ? `<bdi dir="ltr">${item.rate}%</bdi> · ${item.completed}/${item.considered}` : (ar ? "بيانات غير كافية" : "Not enough data")}</small></div>`;
    }).join("") || `<p class="muted">${ar ? "لا توجد عادات محفوظة." : "No saved habits."}</p>`}</section>` : "";
    const priorities = [5, 4, 3, 2, 1, 0].map(priority => ({
      priority, label: text("priorities")[priority],
      count: state.tasks.filter(task => task.status === "active" && task.priority === priority).length
    }));
    const max = Math.max(1, ...priorities.map(item => item.count));
    const priorityBars = `<section class="activity-comparison"><h3>${ar ? "توزيع أولوية المهام النشطة" : "Active task priorities"}</h3>${priorities.map(item => `<div class="activity-comparison-row"><span>${escapeHtml(item.label)}</span><div class="activity-comparison-bar" style="--bar:${Math.round(item.count / max * 100)}%"><i></i></div><small><bdi dir="ltr">${item.count}</bdi></small></div>`).join("")}</section>`;
    return `${trackerStatus}${heatmap.render(model, language)}${mode === "habits" ? heatmap.renderHabitTracker(model, source, language, navigation) : ""}${comparison || priorityBars}<p class="tracker-source">${ar ? "كل الأرقام من السجلات المحمّلة فقط؛ لا تُعرض بيانات غير محفوظة." : "All numbers come from loaded records only; no unsaved data is shown."}</p>`;
  }

  function journeyGlance(range, tasks, timeline) {
    const ar = language === "ar";
    const eligible = tasks.filter(task => ["active", "completed"].includes(task.status));
    const done = eligible.filter(task => task.status === "completed").length;
    const remaining = eligible.filter(task => task.status === "active").length;
    const load = eligible.filter(task => task.status === "active").reduce((sum, task) => sum + (task.estimateMinutes || 0), 0);
    const habits = state.selectedSources.status === "ready" ? state.selectedSources.data.todayHabits || [] : [];
    const habitsDone = habits.filter(habit => habit.record?.status === "completed").length;
    const appointments = timeline.filter(event => !["task", "serverTask"].includes(event.sourceType)).length;
    const percent = eligible.length ? Math.round(done / eligible.length * 100) : null;
    const periodName = text(state.period);
    return `<section class="journey-glance" data-journey-glance aria-label="${escapeHtml(ar ? "ملخص الفترة" : "Period summary")}">
      <div class="journey-glance-copy"><p class="studio-eyebrow">${escapeHtml(ar ? "نظرة سريعة" : "At a glance")}</p><h2>${escapeHtml(ar ? `${periodName} في ميزان واحد` : `Your ${periodName.toLowerCase()} in one view`)}</h2><p>${escapeHtml(range.start)}${range.end && range.end !== range.start ? ` — ${escapeHtml(range.end)}` : ""} · ${escapeHtml(ar ? "من سجلاتك المحفوظة" : "from your saved records")}</p></div>
      <div class="journey-glance-stats">
        <span><small>${escapeHtml(ar ? "المهام المنجزة" : "Tasks done")}</small><b dir="ltr">${done}/${eligible.length}</b></span>
        <span><small>${escapeHtml(ar ? "مهام متبقية" : "Remaining")}</small><b dir="ltr">${remaining}</b></span>
        <span><small>${escapeHtml(ar ? "الحمل المقدّر" : "Estimated load")}</small><b><bdi dir="ltr">${load}</bdi> ${escapeHtml(ar ? "د" : "min")}</b></span>
        <span><small>${escapeHtml(ar ? "عادات اليوم" : "Habits today")}</small><b dir="ltr">${habitsDone}/${habits.length}</b></span>
        <span><small>${escapeHtml(ar ? "المواعيد" : "Appointments")}</small><b dir="ltr">${appointments}</b></span>
      </div>
      <div class="journey-glance-progress" style="--journey-glance:${percent ?? 0}%" role="img" aria-label="${escapeHtml(ar ? "نسبة الإنجاز" : "Completion rate")}: ${percent === null ? "—" : `${percent}%`}"><i></i><span>${percent === null ? "—" : `${percent}%`}</span></div>
      <button class="journey-glance-open" type="button" data-screen="activities">${escapeHtml(ar ? "فتح المهام والعادات" : "Open tasks and habits")} <span aria-hidden="true">↗</span></button>
    </section>`;
  }

  function renderTasksPage({ ordered, selectedDate, periodControls, navigationLocked, daily, modulePanel, journeyRecords, missingDraft }) {
    const ar = language === "ar";
    const disabled = state.busy || isReadOnly();
    const taskScope = ordered.filter(task => ["active", "completed"].includes(task.status));
    const taskDone = taskScope.filter(task => task.status === "completed").length;
    const taskPercent = taskScope.length ? Math.round(taskDone / taskScope.length * 100) : null;
    const taskLoad = taskScope.filter(task => task.status === "active").reduce((sum, task) => sum + (task.estimateMinutes || 0), 0);
    const overdue = taskScope.filter(task => task.status === "active" && task.startDate < (state.loadedToday || selectedDate)).length;
    const upcoming = taskScope.filter(task => task.status === "active" && task.startDate > (state.loadedToday || selectedDate)).length;
    const groupedTasks = new Map();
    for (const task of ordered) {
      if (!groupedTasks.has(task.startDate)) groupedTasks.set(task.startDate, []);
      groupedTasks.get(task.startDate).push(task);
    }
    const taskList = ordered.length
      ? [...groupedTasks.entries()].map(([date, tasks]) => `<section class="task-date-group">
          <h3>${date === state.loadedToday ? (ar ? "اليوم" : "Today") : escapeHtml(date)} <small>${tasks.length}</small></h3>
          ${tasks.map(activityTaskRow).join("")}
        </section>`).join("")
      : `<div class="task-empty"><p>${escapeHtml(state.archivedView ? (ar ? "لا توجد مهام مؤرشفة." : "No archived tasks.") : text("empty"))}</p>${state.archivedView ? "" : `<button class="primary" type="button" data-task-add ${disabled ? "disabled" : ""}>${escapeHtml(ar ? "أضف أول مهمة" : "Add your first task")}</button>`}</div>`;
    const taskNotice = state.notice ? `<p class="backend-task-notice" role="status" aria-live="polite">${escapeHtml(state.notice)}</p>` : "";
    const taskError = state.error && !state.editing ? `<p class="backend-task-error" role="alert">${escapeHtml(actionErrorText(state.error))}</p>` : "";
    const editor = state.editing ? formView(state.editing === "new" ? null : state.editing) : "";
    const priorities = [5, 4, 3, 2, 1, 0].map(priority => ({
      priority, label: text("priorities")[priority],
      count: state.tasks.filter(task => task.status === "active" && task.priority === priority).length
    }));
    const max = Math.max(1, ...priorities.map(item => item.count));
    const priorityBars = `<section class="activity-comparison"><h3>${ar ? "توزيع أولوية المهام النشطة" : "Active task priorities"}</h3>${priorities.map(item => `<div class="activity-comparison-row"><span>${escapeHtml(item.label)}</span><div class="activity-comparison-bar" style="--bar:${Math.round(item.count / max * 100)}%"><i></i></div><small><bdi dir="ltr">${item.count}</bdi></small></div>`).join("")}</section>`;
    const periodPanel = `<div class="task-period-controls"><div class="levels" aria-label="${escapeHtml(text("title"))}">${periodControls}</div>
      ${state.eventDraft?.surface === "timeline" ? `<p class="muted">${escapeHtml(text("timelineDraftLock"))}</p>` : ""}
      <section class="panel"><div class="options">
        <button class="secondary" type="button" data-backend-date-shift="-1" aria-label="${escapeHtml(text("previous"))}" ${navigationLocked ? "disabled" : ""}>‹</button>
        <label class="field">${escapeHtml(text("selectDate"))}<input type="date" data-backend-selected-date value="${escapeHtml(selectedDate)}" ${navigationLocked ? "disabled" : ""}></label>
        <button class="secondary" type="button" data-backend-date-shift="1" aria-label="${escapeHtml(text("next"))}" ${navigationLocked ? "disabled" : ""}>›</button>
      </div></section></div>`;
    return `${readOnlyNotice()}<div class="paths-page tasks-page server-tasks studio-page">
      <section class="task-hero studio-hero studio-hero-tasks" aria-label="${ar ? "ملخص المهام" : "Task summary"}">
        <div class="task-hero-copy">
          <p class="studio-eyebrow">${escapeHtml(state.journey.title)} · ${ar ? "المهام" : "Tasks"}</p>
          <h2>${ar ? "مهامك في حركة" : "Your tasks in motion"}</h2>
          <p class="studio-hero-lead">${ar ? "رتّب ما يستحق وقتك، وأنجز خطوة واحدة الآن." : "Make room for what matters and take one step now."}</p>
          <div class="task-hero-stats">
            <span><small>${ar ? "المهام" : "Tasks"}</small><b dir="ltr">${taskDone}/${taskScope.length}</b></span>
            <span><small>${ar ? "متأخرة" : "Overdue"}</small><b dir="ltr">${overdue}</b></span>
            <span><small>${ar ? "قادمة" : "Upcoming"}</small><b dir="ltr">${upcoming}</b></span>
            <span><small>${ar ? "الحمل" : "Load"}</small><b><bdi dir="ltr">${taskLoad}</bdi> ${ar ? "د" : "min"}</b></span>
          </div>
          <div class="studio-hero-actions">
            <button class="primary" type="button" data-task-add ${disabled || state.archivedView ? "disabled" : ""}>${ar ? "＋ مهمة جديدة" : "＋ New task"}</button>
            <button class="secondary" type="button" data-task-archive-view ${state.busy ? "disabled" : ""}>${escapeHtml(text(state.archivedView ? "activeView" : "archivedView"))}</button>
            <button class="secondary" type="button" data-backend-retry ${state.busy ? "disabled" : ""}>${escapeHtml(text(state.error ? "retry" : "reload"))}</button>
          </div>
        </div>
        <div class="task-hero-ring studio-ring" style="--task-value:${taskPercent ?? 0}%" role="img" aria-label="${escapeHtml(ar ? "نسبة الإنجاز" : "Completion rate")}: ${taskPercent === null ? "—" : `${taskPercent}%`}"><span><b>${taskPercent === null ? "—" : `${taskPercent}%`}</b><small>${ar ? "إنجاز" : "complete"}</small></span></div>
      </section>
      ${periodPanel}
      ${taskNotice}${taskError}
      ${missingDraft ? `<section class="panel"><p role="alert">${escapeHtml(text("eventMissing"))}</p><label class="field">${escapeHtml(text("eventDraft"))}<input readonly value="${escapeHtml(state.eventDraft.title)}"></label><button class="secondary" type="button" data-daily-event-cancel>${escapeHtml(text("cancel"))}</button></section>` : ""}
      ${editor}
      <section class="task-board">
        <div class="task-board-head"><h2>${state.archivedView ? (ar ? "المهام المؤرشفة" : "Archived tasks") : (ar ? "مهام الفترة المحددة" : "Tasks in the selected period")}</h2></div>
        <div class="task-list activity-list activity-route-list">${taskList}</div>
      </section>
      <details class="activity-extra" data-activity-section="timeline" ${state.activitySections.timeline ? "open" : ""}><summary>${escapeHtml(ar ? "السجل الزمني" : "Timeline")}</summary>${journeyRecords}</details>
      <details class="activity-extra" data-activity-section="analysis" ${state.activitySections.progress ? "open" : ""}><summary>${escapeHtml(ar ? "التحليل" : "Analysis")}</summary>${priorityBars}</details>
      <details class="activity-extra" data-activity-section="daily" ${state.activitySections.daily ? "open" : ""}><summary>${escapeHtml(ar ? "بداية اليوم" : "Start of day")}</summary>${daily}</details>
      <details class="activity-extra" data-activity-section="modules" ${state.activitySections.modules ? "open" : ""}><summary>${escapeHtml(ar ? "سجلات أخرى" : "Other records")}</summary>${modulePanel}</details>
    </div>`;
  }

  function renderHabitsPage({ ordered, selectedDate, periodControls, navigationLocked, daily, modulePanel, journeyRecords, missingDraft }) {
    const ar = language === "ar";
    const disabled = state.busy || isReadOnly();
    const selectedData = state.selectedSources.status === "ready" ? state.selectedSources.data : null;
    const allHabits = selectedData
      ? Array.isArray(selectedData.habits)
        ? selectedData.habits
        : selectedData.todayHabits.map(habit => ({ ...habit, scheduled: true, status: "active" }))
      : [];
    const scheduledHabits = allHabits.filter(habit => habit.scheduled && habit.status === "active" && !habit.deleted);
    const completedHabits = scheduledHabits.filter(habit => habit.record?.status === "completed").length;
    const habitPercent = scheduledHabits.length ? Math.round(completedHabits / scheduledHabits.length * 100) : null;
    const unscheduled = allHabits.filter(habit => !habit.scheduled && habit.status === "active" && !habit.deleted);
    const archivedHabits = allHabits.filter(habit => habit.status === "archived" || habit.deleted);
    const habitCards = scheduledHabits.length
      ? scheduledHabits.map(habit => activityHabitCard(habit)).join("")
      : `<div class="habit-empty"><p>${escapeHtml(allHabits.length ? (ar ? "لا توجد عادات مجدولة لهذا اليوم." : "No habits are scheduled for this day.") : (ar ? "لا توجد عادات محفوظة بعد." : "No saved habits yet."))}</p><p class="muted">${ar ? "تُدار العادات من سجلاتها الأصلية؛ لا تُنشأ بيانات تجريبية هنا." : "Habits come from their source records; no demo data is created here."}</p></div>`;
    const habitSections = selectedData ? `${habitCards}
      ${unscheduled.length ? `<details class="utility-details"><summary>${ar ? "عادات غير مجدولة لهذا اليوم" : "Habits not scheduled for this day"} (${unscheduled.length})</summary><div class="habit-checkin-grid">${unscheduled.map(habit => activityHabitCard(habit)).join("")}</div></details>` : ""}
      ${archivedHabits.length ? `<details class="utility-details"><summary>${ar ? "العادات المؤرشفة" : "Archived habits"} (${archivedHabits.length})</summary><div class="habit-checkin-grid">${archivedHabits.map(habit => activityHabitCard(habit, { archived: true })).join("")}</div></details>` : ""}`
      : `<p role="${state.selectedSources.status === "error" ? "alert" : "status"}">${ar ? "تعذر تحميل عادات اليوم المحدد." : "Could not load habits for the selected day."}</p>`;
    const future = state.selectedDate > state.loadedToday;
    const periodPanel = `<div class="habit-period-controls"><div class="levels" aria-label="${escapeHtml(text("title"))}">${periodControls}</div>
      ${state.eventDraft?.surface === "timeline" ? `<p class="muted">${escapeHtml(text("timelineDraftLock"))}</p>` : ""}
      <section class="panel"><div class="options">
        <button class="secondary" type="button" data-backend-date-shift="-1" aria-label="${escapeHtml(text("previous"))}" ${navigationLocked ? "disabled" : ""}>‹</button>
        <label class="field">${escapeHtml(text("selectDate"))}<input type="date" data-backend-selected-date value="${escapeHtml(selectedDate)}" ${navigationLocked ? "disabled" : ""}></label>
        <button class="secondary" type="button" data-backend-date-shift="1" aria-label="${escapeHtml(text("next"))}" ${navigationLocked ? "disabled" : ""}>›</button>
      </div></section></div>`;
    const recurring = typeof recurringSection === "function" ? recurringSection() : "";
    const bestStreak = scheduledHabits.reduce((max, h) => {
      const s = (typeof habitStreak === "function") ? habitStreak(h) : 0;
      return Math.max(max, s || 0);
    }, 0);
    return `${readOnlyNotice()}<div class="paths-page habits-page server-habits studio-page">
      <section class="habit-hero studio-hero studio-hero-habits" aria-label="${ar ? "ملخص العادات" : "Habit summary"}">
        <div class="habit-hero-copy">
          <p class="studio-eyebrow">${escapeHtml(state.journey.title)} · ${ar ? "العادات" : "Habits"}</p>
          <h2>${ar ? "عاداتك اليوم" : "Your habits today"}</h2>
          <p class="studio-hero-lead">${ar ? "سجّل خطوة صغيرة، وشاهد الأثر يكبر يوماً بعد يوم." : "Record one small step and watch it grow."}</p>
          <div class="habit-hero-stats">
            <span><small>${ar ? "مكتملة" : "Done"}</small><b dir="ltr">${completedHabits}/${scheduledHabits.length}</b></span>
            <span><small>${ar ? "سلسلة" : "Streak"}</small><b dir="ltr">${bestStreak}</b></span>
            <span><small>${ar ? "أفضل" : "Best"}</small><b dir="ltr">${bestStreak}</b></span>
            <span class="${scheduledHabits.length && completedHabits === scheduledHabits.length ? "is-good" : ""}"><small>${ar ? "الإنجاز" : "Complete"}</small><b dir="ltr">${habitPercent === null ? "—" : `${habitPercent}%`}</b></span>
          </div>
          <div class="studio-hero-actions">
            <button class="secondary" type="button" data-habit-create-open>${ar ? "＋ عادة جديدة" : "＋ New habit"}</button>
            <button class="secondary" type="button" data-screen="day">${ar ? "فتح رحلتي" : "Open my journey"}</button>
            <button class="secondary" type="button" data-backend-retry ${state.busy ? "disabled" : ""}>${escapeHtml(text("reload"))}</button>
          </div>
        </div>
        <div class="habit-hero-ring studio-ring" style="--habit-value:${habitPercent ?? 0}%" role="img" aria-label="${escapeHtml(ar ? "نسبة الإنجاز" : "Completion rate")}: ${habitPercent === null ? "—" : `${habitPercent}%`}"><span><b>${habitPercent === null ? "—" : `${habitPercent}%`}</b><small>${ar ? "إنجاز" : "complete"}</small></span></div>
      </section>
      ${periodPanel}
      <section class="habit-checkin-board">
        <div class="habit-section-head"><div><h3>${ar ? "عادات اليوم المحدد" : "Habits for the selected day"}</h3><time dir="ltr">${escapeHtml(selectedDate)}</time></div><span class="habit-overview-ring" style="--habit-value:${habitPercent ?? 0}%" role="img" aria-label="${completedHabits}/${scheduledHabits.length}">${completedHabits}/${scheduledHabits.length}</span></div>
        ${future ? `<p class="muted">${ar ? "لا يمكن تسجيل العادات في يوم مستقبلي." : "Habits cannot be recorded for a future day."}</p>` : ""}
        <div class="habit-checkin-grid ${scheduledHabits.length === 1 ? "is-single" : ""}">${habitSections}</div>
        <p class="muted">${ar ? "يمكن تعديل العادات النشطة المجدولة فقط، وفق قواعد الخادم." : "Only active scheduled habits can be edited, according to server rules."}</p>
      </section>
      ${recurring ? `<section class="habit-recurring-board">${recurring}</section>` : ""}
      <details class="activity-extra" data-activity-section="analysis" ${state.activitySections.progress ? "open" : ""}><summary>${escapeHtml(ar ? "التحليل" : "Analysis")}</summary>
        <section class="activity-comparison"><h3>${ar ? "نسبة كل عادة خلال 30 يوماً" : "Habit rate over 30 days"}</h3>
        ${(state.trackerSources.status === "ready" ? habitComparison(state.trackerSources.data.heatmapHabits) : []).map(item => {
          const enough = item.considered >= 3;
          return `<div class="activity-comparison-row"><span>${escapeHtml(item.name)}</span><div class="activity-comparison-bar" style="--bar:${enough ? item.rate : 0}%"><i></i></div><small>${enough ? `<bdi dir="ltr">${item.rate}%</bdi> · ${item.completed}/${item.considered}` : (ar ? "بيانات غير كافية" : "Not enough data")}</small></div>`;
        }).join("") || `<p class="muted">${ar ? "لا توجد عادات محفوظة." : "No saved habits."}</p>`}
        </section>
      </details>
      <details class="activity-extra" data-activity-section="timeline" ${state.activitySections.timeline ? "open" : ""}><summary>${escapeHtml(ar ? "السجل الزمني" : "Timeline")}</summary>${journeyRecords}</details>
      <details class="activity-extra" data-activity-section="daily" ${state.activitySections.daily ? "open" : ""}><summary>${escapeHtml(ar ? "بداية اليوم" : "Start of day")}</summary>${daily}</details>
      <details class="activity-extra" data-activity-section="modules" ${state.activitySections.modules ? "open" : ""}><summary>${escapeHtml(ar ? "سجلات أخرى" : "Other records")}</summary>${modulePanel}</details>
    </div>`;
  }
  function renderActivitiesPage({ ordered, selectedDate, periodControls, navigationLocked, daily, modulePanel, journeyRecords, missingDraft }) {
    const ar = language === "ar";
    const mode = activityMode();
    const disabled = state.busy || isReadOnly();
    const taskScope = ordered.filter(task => ["active", "completed"].includes(task.status));
    const taskDone = taskScope.filter(task => task.status === "completed").length;
    const taskPercent = taskScope.length ? Math.round(taskDone / taskScope.length * 100) : null;
    const taskLoad = taskScope.filter(task => task.status === "active").reduce((sum, task) => sum + (task.estimateMinutes || 0), 0);
    const selectedData = state.selectedSources.status === "ready" ? state.selectedSources.data : null;
    const allHabits = selectedData
      ? Array.isArray(selectedData.habits)
        ? selectedData.habits
        : selectedData.todayHabits.map(habit => ({ ...habit, scheduled: true, status: "active" }))
      : [];
    const scheduledHabits = allHabits.filter(habit => habit.scheduled && habit.status === "active" && !habit.deleted);
    const completedHabits = scheduledHabits.filter(habit => habit.record?.status === "completed").length;
    const habitPercent = scheduledHabits.length ? Math.round(completedHabits / scheduledHabits.length * 100) : null;
    const unscheduled = allHabits.filter(habit => !habit.scheduled && habit.status === "active" && !habit.deleted);
    const archivedHabits = allHabits.filter(habit => habit.status === "archived" || habit.deleted);
    const percent = mode === "habits" ? habitPercent : taskPercent;
    const model = trackerModel();
    const heatmap = root.MihwerProgressHeatmap || require("../progress-heatmap");
    const navigation = {
      today: state.loadedToday, selectedDate,
      disabled: state.busy || Boolean(state.editing || state.eventDraft)
    };
    const habitSource = state.trackerSources.status === "ready" ? state.trackerSources.data.heatmapHabits : [];
    const weekChart = model
      ? mode === "habits" ? heatmap.renderHabitWeek(model, habitSource, language) : heatmap.renderWeek(model, "tasks", language, navigation)
      : "";
    const taskNotice = state.notice ? `<p class="backend-task-notice" role="status" aria-live="polite">${escapeHtml(state.notice)}</p>` : "";
    const taskError = state.error && !state.editing ? `<p class="backend-task-error" role="alert">${escapeHtml(actionErrorText(state.error))}</p>` : "";
    const editor = state.editing ? formView(state.editing === "new" ? null : state.editing) : "";
    const groupedTasks = new Map();
    for (const task of ordered) {
      if (!groupedTasks.has(task.startDate)) groupedTasks.set(task.startDate, []);
      groupedTasks.get(task.startDate).push(task);
    }
    const taskList = ordered.length
      ? [...groupedTasks.entries()].map(([date, tasks]) => `<section class="activity-date-group">
          <h3>${date === state.loadedToday ? (ar ? "اليوم" : "Today") : escapeHtml(date)} <small>${tasks.length}</small></h3>
          ${tasks.map(activityTaskRow).join("")}
        </section>`).join("")
      : `<div class="activity-empty"><p>${escapeHtml(state.archivedView ? (ar ? "لا توجد مهام مؤرشفة." : "No archived tasks.") : text("empty"))}</p>${state.archivedView ? "" : `<button class="primary" type="button" data-task-add ${disabled ? "disabled" : ""}>${escapeHtml(ar ? "أضف أول مهمة" : "Add your first task")}</button>`}</div>`;
    const habitCards = scheduledHabits.length
      ? scheduledHabits.map(habit => activityHabitCard(habit)).join("")
      : `<div class="activity-empty"><p>${escapeHtml(allHabits.length ? (ar ? "لا توجد عادات مجدولة لهذا اليوم." : "No habits are scheduled for this day.") : (ar ? "لا توجد عادات محفوظة بعد." : "No saved habits yet."))}</p><p class="muted">${ar ? "تُدار العادات من سجلاتها الأصلية؛ لا تُنشأ بيانات تجريبية هنا." : "Habits come from their source records; no demo data is created here."}</p></div>`;
    const habitSections = selectedData ? `${habitCards}
      ${unscheduled.length ? `<details class="utility-details"><summary>${ar ? "عادات غير مجدولة لهذا اليوم" : "Habits not scheduled for this day"} (${unscheduled.length})</summary><div class="habit-checkin-grid">${unscheduled.map(habit => activityHabitCard(habit)).join("")}</div></details>` : ""}
      ${archivedHabits.length ? `<details class="utility-details"><summary>${ar ? "العادات المؤرشفة" : "Archived habits"} (${archivedHabits.length})</summary><div class="habit-checkin-grid">${archivedHabits.map(habit => activityHabitCard(habit, { archived: true })).join("")}</div></details>` : ""}`
      : `<p role="${state.selectedSources.status === "error" ? "alert" : "status"}">${ar ? "تعذر تحميل عادات اليوم المحدد." : "Could not load habits for the selected day."}</p>`;
    const periodPanel = `<div class="activity-period-controls"><div class="levels" aria-label="${escapeHtml(text("title"))}">${periodControls}</div>
      ${state.eventDraft?.surface === "timeline" ? `<p class="muted">${escapeHtml(text("timelineDraftLock"))}</p>` : ""}
      <section class="panel"><div class="options">
        <button class="secondary" type="button" data-backend-date-shift="-1" aria-label="${escapeHtml(text("previous"))}" ${navigationLocked ? "disabled" : ""}>‹</button>
        <label class="field">${escapeHtml(text("selectDate"))}<input type="date" data-backend-selected-date value="${escapeHtml(selectedDate)}" ${navigationLocked ? "disabled" : ""}></label>
        <button class="secondary" type="button" data-backend-date-shift="1" aria-label="${escapeHtml(text("next"))}" ${navigationLocked ? "disabled" : ""}>›</button>
      </div></section></div>`;
    const pulse = `<section class="activity-pulse studio-hero studio-hero-${mode}" aria-label="${ar ? "النبض" : "Pulse"}">
      <div class="activity-pulse-head">
        <div class="activity-pulse-copy"><p class="studio-eyebrow">${escapeHtml(state.journey.title)} · ${ar ? "النبض" : "Pulse"}</p><h2>${mode === "habits" ? (ar ? "عاداتك اليوم" : "Your habits today") : (ar ? "مهامك في حركة" : "Your tasks in motion")}</h2><p class="studio-hero-lead">${mode === "habits" ? (ar ? "سجّل خطوة صغيرة، وشاهد الأثر يكبر يوماً بعد يوم." : "Record one small step and watch it grow.") : (ar ? "رتّب ما يستحق وقتك، وأنجز خطوة واحدة الآن." : "Make room for what matters and take one step now.")}</p>
          <div class="studio-hero-stats"><span><small>${ar ? "المهام" : "Tasks"}</small><b dir="ltr">${taskDone}/${taskScope.length}</b></span><span><small>${ar ? "متبقية" : "Remaining"}</small><b dir="ltr">${taskScope.length - taskDone}</b></span><span><small>${ar ? "الحمل" : "Load"}</small><b><bdi dir="ltr">${taskLoad}</bdi> ${ar ? "د" : "min"}</b></span><span class="${scheduledHabits.length && completedHabits === scheduledHabits.length ? "is-good" : ""}"><small>${ar ? "العادات" : "Habits"}</small><b dir="ltr">${completedHabits}/${scheduledHabits.length}</b></span></div>
          <div class="studio-hero-actions">${mode === "tasks" ? `<button class="primary" type="button" data-task-add ${disabled || state.archivedView ? "disabled" : ""}>${ar ? "＋ مهمة جديدة" : "＋ New task"}</button>` : ""}<button class="secondary" type="button" data-screen="day">${ar ? "فتح رحلتي" : "Open my journey"}</button><button class="secondary" type="button" data-backend-retry ${state.busy ? "disabled" : ""}>${escapeHtml(text("reload"))}</button></div>
        </div>
        <div class="activity-pulse-ring studio-ring" style="--pulse:${percent ?? 0}%;--studio-value:${percent ?? 0}%" role="img" aria-label="${escapeHtml(ar ? "نسبة الإنجاز" : "Completion rate")}: ${percent === null ? "—" : `${percent}%`}"><span><b>${percent === null ? "—" : `${percent}%`}</b><small>${ar ? "الإنجاز" : "complete"}</small></span></div>
      </div>
      ${state.surface === "activities" ? `<div class="studio-tabs activity-filters" role="tablist" aria-label="${ar ? "وضع المهام والعادات" : "Tasks and habits mode"}">${[["tasks", ar ? "المهام" : "Tasks"], ["habits", ar ? "العادات" : "Habits"]].map(([value, label]) => `<button type="button" role="tab" data-activity-mode="${value}" aria-selected="${mode === value}" aria-pressed="${mode === value}"><span aria-hidden="true">${value === "tasks" ? "✓" : "◉"}</span>${escapeHtml(label)}</button>`).join("")}</div>` : ""}
      <p class="studio-note">${mode === "habits" ? (ar ? "المتجاوز وغير المسجل لا يُحتسبان في نسبة اليوم." : "Skipped and unrecorded days are excluded from today's rate.") : (ar ? "كل الأرقام من المهام المحمّلة؛ لا تُعرض بيانات غير محفوظة." : "All numbers come from loaded tasks; no unsaved data is shown.")}</p>
      ${weekChart}</section>`;
    const workspace = mode === "habits"
      ? `<section class="activity-group activity-group-habits recurring-habits"><div class="habit-section-head"><div><h3>${ar ? "عادات اليوم المحدد" : "Habits for the selected day"}</h3><time dir="ltr">${escapeHtml(selectedDate)}</time></div></div>
        ${state.selectedDate > state.loadedToday ? `<p class="muted">${ar ? "لا يمكن تسجيل العادات في يوم مستقبلي." : "Habits cannot be recorded for a future day."}</p>` : ""}
        <div class="habit-checkin-grid ${scheduledHabits.length === 1 ? "is-single" : ""}">${habitSections}</div>
        <p class="muted">${ar ? "يمكن تعديل العادات النشطة المجدولة فقط، وفق قواعد الخادم." : "Only active scheduled habits can be edited, according to server rules."}</p></section>`
      : `<section class="activity-group activity-group-tasks"><div class="activity-workspace-head"><h2>${state.archivedView ? (ar ? "المهام المؤرشفة" : "Archived tasks") : (ar ? "مهام الفترة المحددة" : "Tasks in the selected period")}</h2><div class="options"><button class="primary" type="button" data-task-add ${disabled || state.archivedView ? "disabled" : ""}>${escapeHtml(text("add"))}</button><button class="secondary" type="button" data-task-archive-view ${state.busy ? "disabled" : ""}>${escapeHtml(text(state.archivedView ? "activeView" : "archivedView"))}</button><button class="secondary" type="button" data-backend-retry ${state.busy ? "disabled" : ""}>${escapeHtml(text(state.error ? "retry" : "reload"))}</button></div></div>
        ${editor}
        ${state.timelineAppointments.status === "error" ? `<p role="alert">${escapeHtml(text("timelineError"))}</p>` : state.timelineAppointments.status === "unavailable" ? `<p class="muted">${escapeHtml(text("timelineUnavailable"))}</p>` : ""}
        <div class="activity-list activity-route-list">${taskList}</div></section>`;
    return `${readOnlyNotice()}<div class="paths-page activities-page server-activities studio-page">
      ${pulse}
      <section class="panel activity-panel studio-panel">${periodPanel}${taskNotice}${taskError}${missingDraft ? `<section class="panel"><p role="alert">${escapeHtml(text("eventMissing"))}</p><label class="field">${escapeHtml(text("eventDraft"))}<input readonly value="${escapeHtml(state.eventDraft.title)}"></label><button class="secondary" type="button" data-daily-event-cancel>${escapeHtml(text("cancel"))}</button></section>` : ""}${workspace}
        <details class="activity-extra" data-activity-section="progress" ${state.activitySections.progress ? "open" : ""}><summary>${escapeHtml(ar ? "التحليل" : "Analysis")}</summary>${activitiesAnalysis(model)}</details>
        <details class="activity-extra" data-activity-section="daily" ${state.activitySections.daily ? "open" : ""}><summary>${escapeHtml(ar ? "بداية اليوم" : "Start of day")}</summary>${daily}</details>
        <details class="activity-extra" data-activity-section="timeline" ${state.activitySections.timeline ? "open" : ""}><summary>${escapeHtml(ar ? "السجل الزمني" : "Timeline")}</summary>${journeyRecords}</details>
        <details class="activity-extra" data-activity-section="modules" ${state.activitySections.modules ? "open" : ""}><summary>${escapeHtml(ar ? "سجلات أخرى" : "Other records")}</summary>${modulePanel}</details>
      </section></div>`;
  }

  function render() {
    language = typeof document !== "undefined" && document.documentElement.lang === "en" ? "en" : "ar";
    if (state.auth !== "authenticated") return authView();

    if (!state.journey) {
      const isJourney = state.surface === "journey";
      return `${readOnlyNotice()}<section class="panel" role="status"><h1>${escapeHtml(text(isJourney ? "journeyTitle" : "title"))}</h1><p>${escapeHtml(text(isJourney ? "journeyEmpty" : "noJourney"))}</p>
        ${isReadOnly() ? "" : `<form class="backend-task-form" data-backend-journey-form><label class="field">${escapeHtml(text("journeyName"))}<input name="title" maxlength="160" required value="${escapeHtml(state.journeyDraft)}"></label>
        <p class="backend-task-error" role="alert">${escapeHtml(state.error ? text("error") : "")}</p><button class="primary" type="submit" ${state.busy ? "disabled" : ""}>${escapeHtml(text("createJourney"))}</button></form>`}
        <button class="secondary" type="button" data-backend-retry>${escapeHtml(text("retry"))}</button></section>${isJourney && state.period === "day" ? dailyLivePrayer.render(language) : ""}`;
    }
    const selectedDate = state.selectedDate || currentDate(state.journey.timeZone);
    const isActivitySurface = state.surface === "activities" || state.surface === "tasks" || state.surface === "habits";
    const range = isActivitySurface && state.period === "week"
      ? weekRange(selectedDate) : periodRange(selectedDate, state.period);
    const visibleTasks = state.archivedView
      ? state.archivedTasks
      : state.tasks.filter(task => task.startDate >= range.start && task.startDate <= range.end);
    const ordered = [...visibleTasks].sort((a, b) => a.startDate.localeCompare(b.startDate) || b.priority - a.priority || a.title.localeCompare(b.title));
    const visibleIds = new Set(visibleTasks.map(task => task.id));
    const timeline = timelineEvents().filter(event =>
      event.sourceType !== "task" || visibleIds.has(event.sourceId)
    ).sort((a, b) => {
      const aDate = a.localDate < range.start ? range.start : a.localDate;
      const bDate = b.localDate < range.start ? range.start : b.localDate;
      const order = event => event.sourceType === "task" || event.original.allDay || event.original.startsBeforeRange
        ? Number.NEGATIVE_INFINITY : Date.parse(event.original.startAt);
      const aOrder = order(a);
      const bOrder = order(b);
      return aDate.localeCompare(bDate) || (aOrder < bOrder ? -1 : aOrder > bOrder ? 1 : 0) ||
        a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
    });
    const moduleContext = {
      journeyId: state.journey.id, timeZone: state.journey.timeZone,
      today: state.loadedToday || currentDate(state.journey.timeZone), language, readOnly: isReadOnly()
    };
    const isJourney = state.surface === "journey";
    const modulePanel = moduleRecords && !isJourney ? moduleRecords.render(moduleContext) : "";
    const journeyRecords = moduleRecords
      ? moduleRecords.renderJourney(moduleContext, range, timeline, event => timelineRow(event, range), isJourney)
      : "";
    const navigationLocked = state.busy || state.eventDraft?.surface === "timeline";
    const draftSource = state.eventDraft?.surface === "timeline" ? state.timelineAppointments : state.dailySources;
    const missingDraft = state.eventDraft && draftSource.status === "ready" && !eventForDraft();
    const daily = state.loadedToday
      ? renderDay(
        summarizeDay({ today: state.loadedToday, tasks: state.tasks, skippedIds: state.dailySkipped }),
        language, state.dailyOpen, state.busy, state.dailySources, nextDailyPrayer(), state.eventDraft,
        state.eventDraft && state.error ? actionErrorText(state.error) : "", isReadOnly()
      )
      : "";
    const pageTitle = isJourney ? text("journeyTitle") : text("title");
    const pageIntro = isJourney ? text("journeyIntro") : text("intro");
    const periodControls = ["day", "week", "month", "year"].map(period =>
      isJourney
        ? `<button type="button" data-screen="${period}" class="${state.period === period ? "active" : ""}" ${state.period === period ? 'aria-current="page"' : ""}>${escapeHtml(text(period))}</button>`
        : `<button type="button" data-backend-period="${period}" class="${state.period === period ? "active" : ""}" ${state.period === period ? 'aria-current="page"' : ""} ${navigationLocked ? "disabled" : ""}>${escapeHtml(text(period))}</button>`
    ).join("");
    const extraSection = (key, title, content) => `<details class="activity-extra" data-activity-section="${key}" ${state.activitySections[key] || key === "modules" && moduleRecords?.state.editing ? "open" : ""}><summary>${escapeHtml(title)}</summary>${content}</details>`;
    if (!isJourney) {
      if (state.surface === "tasks") return renderTasksPage({
        ordered, selectedDate, periodControls, navigationLocked, daily, modulePanel, journeyRecords, missingDraft
      });
      if (state.surface === "habits") return renderHabitsPage({
        ordered, selectedDate, periodControls, navigationLocked, daily, modulePanel, journeyRecords, missingDraft
      });
      return renderActivitiesPage({
        ordered, selectedDate, periodControls, navigationLocked, daily, modulePanel, journeyRecords, missingDraft
      });
    }
    return `${readOnlyNotice()}<div class="page-head journey-page-head"><div><p class="eyebrow">${escapeHtml(state.journey.title)}</p><h1>${escapeHtml(pageTitle)}</h1><p class="sub">${escapeHtml(pageIntro)}</p></div></div>
      ${journeyGlance(range, ordered, timeline)}
      ${isJourney ? "" : progressTracker()}
      ${daily}
      ${isJourney && state.period === "day" && moduleRecords ? moduleRecords.renderLivePath(moduleContext) : ""}
      ${isJourney && state.period === "day" ? dailyWorship.render(language, {
        journeyId: state.journey.id, date: selectedDate, timeZone: state.journey.timeZone
      }, { readOnly: isReadOnly() }) : ""}
      ${isJourney && state.period === "day" ? dailyLivePrayer.render(language) : ""}
      ${missingDraft ? `<section class="panel"><p role="alert">${escapeHtml(text("eventMissing"))}</p>
        <label class="field">${escapeHtml(text("eventDraft"))}<input readonly value="${escapeHtml(state.eventDraft.title)}"></label>
        <button class="secondary" type="button" data-daily-event-cancel>${escapeHtml(text("cancel"))}</button></section>` : ""}
      <div class="activity-period-controls">
      <div class="levels" aria-label="${escapeHtml(isJourney ? text("journeyTitle") : text("title"))}">${periodControls}</div>
      ${state.eventDraft?.surface === "timeline" ? `<p class="muted">${escapeHtml(text("timelineDraftLock"))}</p>` : ""}
      <section class="panel"><div class="options">
        <button class="secondary" type="button" data-backend-date-shift="-1" aria-label="${escapeHtml(text("previous"))}" ${navigationLocked ? "disabled" : ""}>‹</button>
        <label class="field">${escapeHtml(text("selectDate"))}<input type="date" data-backend-selected-date value="${escapeHtml(selectedDate)}" ${navigationLocked ? "disabled" : ""}></label>
        <button class="secondary" type="button" data-backend-date-shift="1" aria-label="${escapeHtml(text("next"))}" ${navigationLocked ? "disabled" : ""}>›</button>
      </div></section></div>
      <section class="panel"><div class="options">${isJourney ? "" : `<button class="primary" type="button" data-task-add ${isReadOnly() ? "disabled" : ""}>${escapeHtml(text("add"))}</button>
      <button class="secondary" type="button" data-task-archive-view ${state.busy ? "disabled" : ""}>${escapeHtml(text(state.archivedView ? "activeView" : "archivedView"))}</button>`}
      <button class="secondary" type="button" data-backend-retry ${state.busy ? "disabled" : ""}>${escapeHtml(text(state.error ? "retry" : "reload"))}</button></div></section>
      ${state.notice ? `<p class="backend-task-notice" role="status">${escapeHtml(state.notice)}</p>` : ""}
      ${state.error && !state.editing ? `<p class="backend-task-error" role="alert">${escapeHtml(actionErrorText(state.error))}</p>` : ""}
      ${state.editing ? formView(state.editing === "new" ? null : state.editing) : ""}
      ${state.timelineAppointments.status === "error" ? `<p role="alert">${escapeHtml(text("timelineError"))}</p>` :
        state.timelineAppointments.status === "unavailable" ? `<p class="muted">${escapeHtml(text("timelineUnavailable"))}</p>` : ""}
      ${isJourney ? "" : `<h2>${language === "ar" ? "مهام الفترة المحددة" : "Tasks in the selected period"}</h2><div class="backend-task-list">${ordered.map(taskRow).join("") || `<p class="muted">${escapeHtml(text("empty"))}</p>`}</div>`}
      ${isJourney ? journeyRecords : `${selectedHabitsView()}
      ${extraSection("timeline", language === "ar" ? "السجل الزمني" : "Timeline", journeyRecords)}
      ${extraSection("modules", language === "ar" ? "العادات والسجلات الأخرى" : "Habits and other records", modulePanel)}`}`;
  }

  function moduleContext() {
    if (!state.journey) return null;
    return {
      journeyId: state.journey.id, timeZone: state.journey.timeZone,
      today: state.loadedToday || currentDate(state.journey.timeZone), language, readOnly: isReadOnly()
    };
  }

  function renderModulePage(keys) {
    if (state.auth !== "authenticated") return authView();
    if (dailyLivePrayer.state.result || dailyLivePrayer.state.loading) dailyLivePrayer.reset();
    const context = moduleContext();
    if (!context) return render();
    return moduleRecords ? `${readOnlyNotice()}${moduleRecords.render(context, keys)}` : authView();
  }

  function setPeriodForScreen(period) {
    if (!["day", "week", "month", "year"].includes(period)) return;
    const changed = state.surface !== "journey" || state.period !== period;
    state.surface = "journey";
    if (!changed) return;
    dailyLivePrayer.reset();
    state.period = period;
    if (started && (state.auth === "authenticated" || state.auth === "loading" && refreshController)) refresh();
  }

  function setActivitiesSurface() {
    if (state.surface === "activities") return;
    dailyLivePrayer.reset();
    state.surface = "activities";
    if (started && (state.auth === "authenticated" || state.auth === "loading" && refreshController)) refresh();
  }

  function setTaskSurface() {
    if (state.surface === "tasks" && state.activityMode === "tasks") return;
    dailyLivePrayer.reset();
    state.surface = "tasks";
    state.activityMode = "tasks";
    if (started && (state.auth === "authenticated" || state.auth === "loading" && refreshController)) refresh();
  }

  function setHabitSurface() {
    if (state.surface === "habits" && state.activityMode === "habits") return;
    dailyLivePrayer.reset();
    state.surface = "habits";
    state.activityMode = "habits";
    if (started && (state.auth === "authenticated" || state.auth === "loading" && refreshController)) refresh();
  }
  const setTasksSurface = setTaskSurface;
  const setHabitsSurface = setHabitSurface;

  async function save(form) {
    if (state.busy) return;
    const epoch = identityEpoch;
    state.draft = {
      title: String(form.elements.title.value || ""),
      date: String(form.elements.date.value || ""),
      estimate: String(form.elements.estimate.value || ""),
      priority: String(form.elements.priority.value || "")
    };
    const title = state.draft.title.trim();
    const date = state.draft.date;
    const estimateValue = state.draft.estimate;
    const estimateMinutes = estimateValue ? Number(estimateValue) : null;
    const priority = Number(state.draft.priority);
    if (!title || title.length > 200 || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        estimateMinutes !== null && (!Number.isInteger(estimateMinutes) || estimateMinutes < 1 || estimateMinutes > 10080) ||
        !/^[0-5]$/.test(state.draft.priority)) {
      state.error = "validation_failed";
      notifyRender();
      return;
    }
    state.busy = true;
    state.error = "";
    state.notice = "";
    notifyRender();
    const controller = beginAction();
    try {
      let notice;
      if (state.editing === "new") {
        await repository.create(state.journey.id, { title, startDate: date, estimateMinutes, priority }, { signal: controller.signal });
        notice = text("saved");
      } else {
        await repository.update(state.editing, { title, startDate: date, estimateMinutes, priority }, { signal: controller.signal });
        notice = text("updated");
      }
      if (epoch !== identityEpoch) return;
      moduleRecords.invalidateTasks();
      state.editing = null;
      state.draft = null;
      state.selectedDate = date;
      await refresh();
      if (epoch === identityEpoch && state.auth === "authenticated") state.notice = notice;
    } catch (error) {
      if (epoch !== identityEpoch) return;
      state.error = error instanceof ApiError ? error.code : error.message || "backend_error";
    } finally {
      finishAction(controller);
      if (epoch === identityEpoch) {
        state.busy = false;
        notifyRender();
      }
    }
  }

  async function changeStatus(id, status) {
    const task = [...state.tasks, ...state.archivedTasks].find(item => item.id === id);
    if (!task) return;
    const epoch = identityEpoch;
    state.busy = true;
    state.error = "";
    state.notice = "";
    notifyRender();
    const controller = beginAction();
    try {
      await repository.update(task, { status }, { signal: controller.signal });
      if (epoch !== identityEpoch) return;
      moduleRecords.invalidateTasks();
      await refresh();
      if (epoch === identityEpoch && state.auth === "authenticated") {
        state.notice = text(status === "archived" ? "archived" : "updated");
      }
    } catch (error) {
      if (epoch !== identityEpoch) return;
      state.error = error instanceof ApiError ? error.code : error.message || "backend_error";
    } finally {
      finishAction(controller);
      if (epoch === identityEpoch) {
        state.busy = false;
        notifyRender();
      }
    }
  }

  async function changeHabitStatus(id, status, selected = false) {
    const sources = selected ? state.selectedSources : state.dailySources;
    const date = selected ? state.selectedDate : state.loadedToday;
    const habit = sources.status === "ready"
      ? sources.data.todayHabits.find(item => item.id === id) : null;
    if (!habit || !["completed", "partial", "skipped"].includes(status) || habit.record?.status === status) return;
    const epoch = identityEpoch;
    if (currentDate(state.journey.timeZone) !== state.loadedToday) {
      await refresh();
      if (epoch === identityEpoch && state.auth === "authenticated") {
        state.notice = text("dayChanged");
        notifyRender();
      }
      return;
    }
    if (date > state.loadedToday) {
      state.error = "validation_failed";
      notifyRender();
      return;
    }
    state.busy = true;
    state.error = "";
    state.notice = "";
    notifyRender();
    const controller = beginAction();
    try {
      await daySourcesRepository.saveHabitRecord({
        habitId: id, date, status, record: habit.record, signal: controller.signal
      });
      if (epoch !== identityEpoch) return;
      moduleRecords.invalidateHabitRecords();
      await refresh();
      if (epoch === identityEpoch && state.auth === "authenticated") state.notice = text("habitSaved");
    } catch (error) {
      if (epoch !== identityEpoch) return;
      state.error = error?.code === "version_conflict" ? "habit_conflict" :
        error instanceof ApiError ? error.code : error.message || "backend_error";
    } finally {
      finishAction(controller);
      if (epoch === identityEpoch) {
        state.busy = false;
        notifyRender();
      }
    }
  }

  async function changeHabitLifecycle(id, status) {
    const sources = state.selectedSources;
    const habit = sources.status === "ready"
      ? (sources.data.habits || []).find(item => item.id === id)
      : null;
    if (!habit || !["active", "archived"].includes(status) || habit.status === status) return;
    const epoch = identityEpoch;
    state.busy = true;
    state.error = "";
    state.notice = "";
    notifyRender();
    const controller = beginAction();
    try {
      await daySourcesRepository.setHabitStatus({ habit, status, signal: controller.signal });
      if (epoch !== identityEpoch) return;
      moduleRecords.invalidateHabitRecords();
      await refresh();
      if (epoch === identityEpoch && state.auth === "authenticated") {
        state.notice = text(status === "archived" ? "habitArchived" : "habitRestored");
      }
    } catch (error) {
      if (epoch !== identityEpoch) return;
      state.error = error?.code === "version_conflict" ? "habit_conflict" :
        error instanceof ApiError ? error.code : error.message || "backend_error";
    } finally {
      finishAction(controller);
      if (epoch === identityEpoch) {
        state.busy = false;
        notifyRender();
      }
    }
  }

  async function saveEventTitle(form) {
    const draft = state.eventDraft;
    const event = eventForDraft();
    if (!event) {
      state.error = "event_missing";
      notifyRender();
      return;
    }
    draft.title = String(form.elements.title.value || "");
    if (!draft.title.trim() || draft.title.trim().length > 200) {
      state.error = "event_validation";
      notifyRender();
      return;
    }
    const epoch = identityEpoch;
    state.busy = true;
    state.error = "";
    state.notice = "";
    notifyRender();
    const controller = beginAction();
    try {
      await daySourcesRepository.saveEventTitle({ event, title: draft.title, signal: controller.signal });
      if (epoch !== identityEpoch) return;
      state.eventDraft = null;
      await refresh();
      if (epoch === identityEpoch && state.auth === "authenticated") state.notice = text("eventSaved");
    } catch (error) {
      if (epoch !== identityEpoch) return;
      state.error = error?.code === "version_conflict" ? "event_conflict" :
        error instanceof ApiError ? error.code : error.message || "backend_error";
    } finally {
      finishAction(controller);
      if (epoch === identityEpoch) {
        state.busy = false;
        notifyRender();
      }
    }
  }

  function bind() {
    if (typeof document === "undefined") return;
    moduleRecords?.bind(document);
    document.addEventListener("toggle", event => {
      const section = event.target;
      if (!section.matches?.("[data-activity-section]") || !section.isConnected) return;
      const key = section.dataset.activitySection;
      if (Object.prototype.hasOwnProperty.call(state.activitySections, key)) state.activitySections[key] = section.open;
    }, true);
    document.addEventListener("submit", event => {
      if (isReadOnly() && event.target.closest("[data-backend-task-form],[data-backend-journey-form],[data-daily-event-form]")) {
        event.preventDefault();
        return;
      }
      const activationForm = event.target.closest("[data-activation-form]");
      if (activationForm) {
        event.preventDefault();
        if (state.busy) return;
        const code = String(activationForm.elements.code.value || "").trim();
        if (!code) return;
        state.busy = true;
        state.error = "";
        notifyRender();
        const epoch = identityEpoch;
        const controller = beginAction();
        client.request("access", { method: "POST", query: { action: "redeem" }, body: { code }, signal: controller.signal })
          .then(() => epoch === identityEpoch ? refresh() : null)
          .catch(error => {
            if (epoch !== identityEpoch) return;
            state.error = error instanceof ApiError ? error.code : "access_request_failed";
          })
          .finally(() => {
            finishAction(controller);
            if (epoch === identityEpoch) {
              state.busy = false;
              notifyRender();
            }
          });
        return;
      }
      const form = event.target.closest("[data-backend-task-form]");
      if (form) {
        event.preventDefault();
        if (!state.busy) save(form);
        return;
      }
      const eventForm = event.target.closest("[data-daily-event-form]");
      if (eventForm) {
        event.preventDefault();
        if (!state.busy) saveEventTitle(eventForm);
        return;
      }
      const journeyForm = event.target.closest("[data-backend-journey-form]");
      if (!journeyForm) return;
      event.preventDefault();
      if (state.busy) return;
      state.journeyDraft = String(journeyForm.elements.title.value || "");
      const title = state.journeyDraft.trim();
      if (!title || title.length > 160) {
        journeyForm.querySelector(".backend-task-error").textContent = text("validation");
        return;
      }
      state.busy = true;
      state.error = "";
      notifyRender();
      const epoch = identityEpoch;
      const controller = beginAction();
      repository.createJourney(title, { signal: controller.signal }).then(async journey => {
        if (epoch !== identityEpoch) return;
        state.journeyDraft = "";
        state.selectedDate = currentDate(journey.timeZone);
        await refresh();
        if (epoch === identityEpoch && state.auth === "authenticated") state.notice = text("saved");
      }).catch(error => {
        if (epoch !== identityEpoch) return;
        state.error = error instanceof ApiError ? error.code : error.message || "backend_error";
      }).finally(() => {
        finishAction(controller);
        if (epoch === identityEpoch) {
          state.busy = false;
          notifyRender();
        }
      });
    });
    document.addEventListener("click", event => {
      const dailyPrayerTarget = event.target.closest("[data-daily-live-prayer]");
      if (dailyPrayerTarget && dailyPrayerTarget.closest("[data-backend-task-slice]")) {
        if (state.auth !== "authenticated" || state.busy) return;
        dailyLivePrayer.fetchToday();
        return;
      }
      const roadJump = event.target.closest?.("[data-worship-jump],[data-server-task-jump]");
      if (roadJump) {
        const selector = roadJump.dataset.worshipJump
          ? `[data-worship-item="${roadJump.dataset.worshipJump}"]`
          : `[data-task-toggle="${roadJump.dataset.serverTaskJump}"]`;
        const destination = root.document?.querySelector?.(`[data-backend-task-slice] ${selector}`);
        destination?.scrollIntoView?.({ behavior: "smooth", block: "center" });
        destination?.classList?.add("road-highlight");
        root.setTimeout?.(() => destination?.classList?.remove("road-highlight"), 1600);
        return;
      }
      const worshipTarget = event.target.closest?.("[data-daily-worship-panel]");
      if (worshipTarget && worshipTarget.closest("[data-backend-task-slice]")) {
        if (state.auth === "authenticated") dailyWorship.handleClick(event.target);
        return;
      }
      const target = event.target.closest("[data-backend-retry],[data-access-start],[data-task-add],[data-task-cancel],[data-task-edit],[data-task-toggle],[data-task-archive],[data-task-restore],[data-task-archive-view],[data-backend-period],[data-backend-date-shift],[data-tracker-date],[data-progress-day],[data-activity-mode],[data-selected-habit],[data-habit-archive],[data-habit-restore],[data-daily-skip],[data-daily-restore],[data-daily-habit],[data-daily-event-edit],[data-timeline-event-edit],[data-daily-event-cancel]");
      if (!target || !target.closest("[data-backend-task-slice]")) return;
      if (state.busy) return;
      if (isReadOnly() && target.matches("[data-task-add],[data-task-edit],[data-task-toggle],[data-task-archive],[data-task-restore],[data-selected-habit],[data-habit-archive],[data-habit-restore],[data-daily-skip],[data-daily-restore],[data-daily-habit],[data-daily-event-edit],[data-timeline-event-edit]")) return;
      if (target.matches("[data-activity-mode]")) {
        const mode = target.dataset.activityMode;
        if (!["tasks", "habits"].includes(mode) || state.activityMode === mode) return;
        state.activityMode = mode;
        try { localStorage.setItem("mihwer.activityMode", mode); } catch {}
        notifyRender();
        return;
      }
      if (target.matches("[data-progress-day]")) {
        if (state.editing || state.eventDraft || state.busy) return;
        const date = target.dataset.progressDay;
        try {
          periodRange(date, "day");
        } catch {
          return;
        }
        state.selectedDate = date;
        state.period = "day";
        refresh();
        return;
      }
      if (target.matches("[data-habit-archive],[data-habit-restore]")) {
        changeHabitLifecycle(target.dataset.habitArchive || target.dataset.habitRestore,
          target.matches("[data-habit-archive]") ? "archived" : "active");
        return;
      }
      if (target.matches("[data-tracker-date]")) {
        if (state.editing || state.eventDraft) return;
        const date = target.dataset.trackerDate;
        periodRange(date, "day");
        state.selectedDate = date;
        state.period = "day";
        refresh();
        return;
      }
      if (target.matches("[data-access-start]")) {
        state.busy = true;
        state.error = "";
        notifyRender();
        const epoch = identityEpoch;
        const controller = beginAction();
        client.request("access", { method: "POST", query: { action: "start" }, body: {}, signal: controller.signal })
          .then(() => epoch === identityEpoch ? refresh() : null)
          .catch(error => {
            if (epoch !== identityEpoch) return;
            state.error = error instanceof ApiError ? error.code : "access_request_failed";
          })
          .finally(() => {
            finishAction(controller);
            if (epoch === identityEpoch) {
              state.busy = false;
              notifyRender();
            }
          });
        return;
      }
      if (target.matches("[data-backend-period]")) {
        if (state.eventDraft?.surface === "timeline") return;
        state.period = target.dataset.backendPeriod;
        state.surface = "activities";
        refresh();
        return;
      }
      if (target.matches("[data-backend-date-shift]")) {
        if (state.eventDraft?.surface === "timeline") return;
        state.selectedDate = shiftPeriodDate(state.selectedDate, state.period, Number(target.dataset.backendDateShift));
        refresh();
        return;
      }
      if (target.matches("[data-backend-retry]")) { refresh(); return; }
      if (target.matches("[data-task-archive-view]")) {
        state.archivedView = !state.archivedView;
        state.error = "";
        state.notice = "";
        refresh();
        return;
      }
      if (target.matches("[data-daily-habit]")) {
        changeHabitStatus(target.dataset.dailyHabit, target.dataset.habitStatus);
        return;
      }
      if (target.matches("[data-selected-habit]")) {
        changeHabitStatus(target.dataset.selectedHabit, target.dataset.habitStatus, true);
        return;
      }
      if (target.matches("[data-daily-event-cancel]")) {
        state.eventDraft = null;
        state.error = "";
        notifyRender();
        return;
      }
      if (target.matches("[data-daily-event-edit],[data-timeline-event-edit]")) {
        if (state.eventDraft) return;
        const surface = target.matches("[data-timeline-event-edit]") ? "timeline" : "daily";
        const source = surface === "timeline" ? state.timelineAppointments : state.dailySources;
        const events = source.status === "ready" ? surface === "timeline" ? source.events : source.data.events : [];
        const id = surface === "timeline" ? target.dataset.timelineEventEdit : target.dataset.dailyEventEdit;
        const selected = events.find(item => item.id === id && !item.recurring);
        if (selected) {
          state.eventDraft = { id: selected.id, title: selected.title, surface };
          state.error = "";
          state.notice = "";
          notifyRender();
        }
        return;
      }
      if (target.matches("[data-daily-skip]")) {
        const id = target.dataset.dailySkip;
        if (state.tasks.some(task => task.id === id && task.status === "active" && task.startDate === state.loadedToday)) {
          state.dailySkipped = [...new Set([...state.dailySkipped, id])];
          notifyRender();
        }
        return;
      }
      if (target.matches("[data-daily-restore]")) {
        state.dailySkipped = state.dailySkipped.filter(id => id !== target.dataset.dailyRestore);
        notifyRender();
        return;
      }
      if (target.matches("[data-task-add]")) { state.editing = "new"; state.draft = null; state.error = ""; state.notice = ""; notifyRender(); return; }
      if (target.matches("[data-task-cancel]")) { state.editing = null; state.draft = null; state.error = ""; state.notice = ""; notifyRender(); return; }
      if (target.matches("[data-task-edit]")) {
        const id = target.dataset.taskEdit;
        state.busy = true;
        state.error = "";
        notifyRender();
        const epoch = identityEpoch;
        const controller = beginAction();
        repository.getById(id, { signal: controller.signal }).then(task => {
          if (epoch !== identityEpoch) return;
          if (!task) throw new Error("task_not_found");
          state.editing = task;
          state.draft = null;
        }).catch(error => {
          if (epoch !== identityEpoch) return;
          state.error = error instanceof ApiError ? error.code : error.message || "backend_error";
        }).finally(() => {
          finishAction(controller);
          if (epoch === identityEpoch) {
            state.busy = false;
            notifyRender();
          }
        });
        return;
      }
      const id = target.dataset.taskToggle || target.dataset.taskArchive || target.dataset.taskRestore;
      if (target.matches("[data-task-toggle]")) {
        const task = state.tasks.find(item => item.id === id);
        changeStatus(id, task?.status === "completed" ? "active" : "completed");
      } else if (target.matches("[data-task-archive]")) changeStatus(id, "archived");
      else if (target.matches("[data-task-restore]")) changeStatus(id, "active");
    });
    document.addEventListener("change", event => {
      if (event.target.closest?.("[data-daily-worship-panel]") && event.target.closest("[data-backend-task-slice]")) {
        if (state.auth === "authenticated") dailyWorship.handleChange(event.target);
        return;
      }
      if (event.target.matches('input[name="tracker-view"]') && event.target.closest("[data-backend-task-slice]")) {
        if (["tasks", "habits"].includes(event.target.value)) state.trackerView = event.target.value;
        return;
      }
      if (event.target.matches("[data-tracker-picker]") && event.target.closest("[data-backend-task-slice]")) {
        if (state.busy || state.editing || state.eventDraft || !event.target.value) {
          event.target.value = state.selectedDate;
          return;
        }
        try {
          periodRange(event.target.value, "day");
          state.selectedDate = event.target.value;
          state.period = "day";
          refresh();
        } catch {
          state.error = "validation_failed";
          notifyRender();
        }
        return;
      }
      if (!event.target.matches("[data-backend-selected-date]") || !event.target.value) return;
      if (state.eventDraft?.surface === "timeline") {
        event.target.value = state.selectedDate;
        return;
      }
      try {
        periodRange(event.target.value, state.period);
        state.selectedDate = event.target.value;
        refresh();
      } catch {
        state.error = "validation_failed";
        notifyRender();
      }
    });
    document.addEventListener("input", event => {
      const journeyForm = event.target.closest("[data-backend-journey-form]");
      if (journeyForm) {
        state.journeyDraft = journeyForm.elements.title.value;
        return;
      }
      const eventForm = event.target.closest("[data-daily-event-form]");
      if (eventForm && state.eventDraft) {
        state.eventDraft.title = eventForm.elements.title.value;
        return;
      }
      const form = event.target.closest("[data-backend-task-form]");
      if (!form) return;
      state.draft = {
        title: form.elements.title.value,
        date: form.elements.date.value,
        estimate: form.elements.estimate.value,
        priority: form.elements.priority.value
      };
    });
    document.addEventListener("toggle", event => {
      if (event.target.matches("[data-daily-start]")) state.dailyOpen = event.target.open;
    }, true);
  }

  async function start() {
    if (started) return refresh();
    started = true;
    bind();
    if (typeof document !== "undefined") {
      const refreshAtDateChange = () => {
        if (!document.hidden && state.auth === "authenticated") {
          dailyLivePrayer.updateTime(document.querySelector("[data-daily-live-prayer-panel]"), language);
        }
        if (document.hidden || state.auth !== "authenticated" || state.busy || state.editing ||
            state.eventDraft || !state.journey || !state.loadedToday) return;
        const today = currentDate(state.journey.timeZone);
        if (today === state.loadedToday) {
          const prayer = document.querySelector("[data-daily-prayer]");
          if (prayer && state.dailyOpen) prayer.innerHTML = renderPrayer(nextDailyPrayer(), language);
          return;
        }
        if (state.selectedDate === state.loadedToday) state.selectedDate = today;
        refresh();
      };
      document.addEventListener("visibilitychange", refreshAtDateChange);
      root.setInterval(refreshAtDateChange, 60_000);
    }
    const sessionProvider = guessSessionProvider();
    if (sessionProvider) return configureSessionProvider(sessionProvider);
    return refresh();
  }

  function isBlocking() {
    return state.auth !== "authenticated";
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { start(); }, { once: true });
    else queueMicrotask(() => { start(); });
  }

  return Object.freeze({
    state,
    render,
    renderModulePage,
    setPeriodForScreen,
    setActivitiesSurface,
    setTaskSurface,
    setTasksSurface,
    setHabitSurface,
    setHabitsSurface,
    refresh,
    start,
    setSessionProvider: configureSessionProvider,
    setApiClient: configureApiClient,
    isBlocking,
    timelineEvents,
    periodRange,
    shiftPeriodDate,
    authView
  });
});
