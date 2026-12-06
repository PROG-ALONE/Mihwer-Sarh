"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createRequire } = require("node:module");
const slice = require("./task-slice");

test("a missing Mihwar session provider is reported as unavailable, not signed out", async () => {
  const listeners = [];
  let fetchCount = 0;
  const context = vm.createContext({
    require: createRequire(path.join(__dirname, "task-slice.js")),
    module: { exports: {} },
    document: {
      readyState: "loading",
      documentElement: { lang: "ar" },
      addEventListener: (...args) => listeners.push(args)
    },
    AbortController,
    fetch: async () => {
      fetchCount += 1;
      throw new Error("unexpected_api_request");
    },
    setInterval() {},
    render() {}
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "task-slice.js"), "utf8"), context);
  const isolatedSlice = context.module.exports;

  await isolatedSlice.start();
  assert.equal(isolatedSlice.state.auth, "unavailable");
  assert.equal(isolatedSlice.state.busy, false);
  assert.equal(isolatedSlice.state.error, "session_provider_unavailable");
  assert.match(isolatedSlice.render(), /موفّر جلسة مِحوَر غير موصول بهذا الإصدار/);
  assert.equal(fetchCount, 0);

  await isolatedSlice.refresh();
  assert.equal(isolatedSlice.state.auth, "unavailable");
  assert.equal(isolatedSlice.state.busy, false);
  assert.equal(isolatedSlice.state.error, "session_provider_unavailable");
  assert.equal(fetchCount, 0);
});

test("replacing a session provider unsubscribes and ignores late events from the previous provider", async () => {
  const context = vm.createContext({
    require: createRequire(path.join(__dirname, "task-slice.js")),
    module: { exports: {} },
    AbortController,
    fetch: async () => { throw new Error("unexpected_api_request"); }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "task-slice.js"), "utf8"), context);
  const isolated = context.module.exports;
  let oldListener;
  let unsubscribeCount = 0;
  const oldProvider = {
    async getAccessToken() { return null; },
    subscribe(callback) {
      oldListener = callback;
      return { unsubscribe() { unsubscribeCount += 1; } };
    }
  };
  const newProvider = { async getAccessToken() { return null; }, subscribe() { return { unsubscribe() {} }; } };
  await isolated.setSessionProvider(oldProvider);
  await isolated.setSessionProvider(newProvider);
  assert.equal(unsubscribeCount, 1);
  isolated.state.tasks = [{ title: "Current account data" }];
  oldListener(null);
  assert.equal(isolated.state.tasks.length, 1);
  isolated.setApiClient({ fetchImpl: async () => { throw new Error("unexpected_api_request"); } });
  assert.equal(isolated.state.tasks.length, 0);
});

test("unauthenticated and unavailable states never render fictional sample task content", () => {
  slice.state.auth = "unavailable";
  slice.state.tasks = [];
  const html = slice.render();
  assert.match(html, /لا تُعرض بيانات تجريبية/);
  assert.doesNotMatch(html, /Read a chapter|مشروع شخصي|pauseDesc/);
});

test("authenticated new and existing accounts enter the original journey without reading onboarding markers", async () => {
  const context = vm.createContext({
    require: createRequire(path.join(__dirname, "task-slice.js")),
    module: { exports: {} },
    AbortController,
    fetch: async () => { throw new Error("unexpected_api_request"); }
  });

  vm.runInContext(fs.readFileSync(path.join(__dirname, "task-slice.js"), "utf8"), context);
  const isolated = context.module.exports;
  const requested = [];
  async function load(row) {
    isolated.setApiClient({
      sessionProvider: { async getAccessToken() { return "test-only"; } },
      maxGetRetries: 0,
      fetchImpl: async url => {
        const resource = new URL(url).pathname.split("/").pop();
        requested.push(resource);
        const data = resource === "access" ? { status: "trial_active" } :
          resource === "journeys" ? row : [];
        return new Response(JSON.stringify({ data }), { status: 200, headers: { "content-type": "application/json" } });
      }
    });
    await isolated.refresh();
  }
  for (const [label, rows] of [["new", []], ["existing", []]]) {
    await load(rows);
    assert.equal(isolated.state.auth, "authenticated", `${label} account authenticates`);
    assert.doesNotMatch(isolated.render(), /data-story|data-story-form|رحلتي تبدأ هنا/);
    assert.equal(requested.includes("user-preferences"), false);
  }
});

test("token renewal for the same account does not clear private data and never starts onboarding", async () => {
  const context = vm.createContext({
    require: createRequire(path.join(__dirname, "task-slice.js")),
    module: { exports: {} },
    AbortController,
    fetch: async () => { throw new Error("unexpected_api_request"); }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "task-slice.js"), "utf8"), context);
  const isolated = context.module.exports;
  let listener, calls = 0;
  const provider = {
    async getAccessToken() { return "test-only"; },
    subscribe(callback) { listener = callback; return { unsubscribe() {} }; }
  };
  isolated.setApiClient({
    maxGetRetries: 0,
    fetchImpl: async url => {
      calls++;
      const resource = new URL(url).pathname.split("/").pop();
      const data = resource === "access" ? { status: "trial_active" } : [];
      return new Response(JSON.stringify({ data }), { status: 200, headers: { "content-type": "application/json" } });
    }
  });
  await isolated.setSessionProvider(provider);
  listener({ user: { id: "account-a" } });
  await isolated.refresh();
  assert.equal(isolated.state.auth, "authenticated");
  assert.doesNotMatch(isolated.render(), /data-story|data-story-form/);
  const before = calls;
  listener({ user: { id: "account-a" } });
  assert.equal(calls, before);
  assert.equal(isolated.state.auth, "authenticated");
  listener(null);
  assert.doesNotMatch(isolated.render(), /data-story|data-story-form/);
});

test("the day screen fetch button connects saved prayer settings to the provider", async () => {
  const handlers = {};
  let providerCalls = 0;
  const context = vm.createContext({
    require: createRequire(path.join(__dirname, "task-slice.js")),
    module: { exports: {} },
    document: {
      readyState: "loading",
      documentElement: { lang: "en" },
      addEventListener(name, handler) { handlers[name] = handler; }
    },
    AbortController, setInterval() {}, render() {},
    MihwerLivePrayerService: {
      createAladhanProvider: () => ({}),
      createPrayerService: () => ({
        clear() {},
        async getDay(input) {
          providerCalls++;
          return { status: "live", data: {
            date: input.date, timeZone: input.timeZone, fetchedAt: "2026-11-27T09:00:00Z",
            timings: [{ name: "Dhuhr", time: "12:00", instant: Date.now() + 3600000 }]
          } };
        }
      }),
      localDate: () => "2026-11-27"
    }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "task-slice.js"), "utf8"), context);
  const isolated = context.module.exports;
  isolated.setApiClient({
    maxGetRetries: 0,
    sessionProvider: { async getAccessToken() { return "test-only"; } },
    fetchImpl: async url => {
      const resource = new URL(url).pathname.split("/").pop();
      const data = resource === "access" ? { status: "trial_active" } : resource === "user-preferences" ? [{
        version: 1, prayer_city: "London", prayer_country: "UK",
        time_zone: "UTC", prayer_method: "3", asr_method: "standard"
      }] : [];
      return new Response(JSON.stringify({ data }), { status: 200, headers: { "content-type": "application/json" } });
    }
  });
  isolated.setPeriodForScreen("day");
  await isolated.start();
  assert.equal(isolated.state.auth, "authenticated");
  assert.match(isolated.render(), /data-daily-live-prayer/);
  assert.equal(providerCalls, 0);
  const target = { closest: () => ({}), matches: () => false };
  handlers.click({ target: { closest: selector => selector.includes("[data-daily-live-prayer]") ? target : null } });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(providerCalls, 1);
  assert.match(isolated.render(), /London/);
  assert.match(isolated.render(), /Source: AlAdhan/);
});

test("activities tracker uses saved tasks and habit records and reports unavailable sources", () => {
  const previousSurface = slice.state.surface;
  slice.state.auth = "authenticated";
  slice.state.journey = { id: "00000000-0000-4000-8000-000000000011", title: "Journey", timeZone: "UTC", status: "active" };
  slice.state.surface = "activities";
  slice.state.loadedToday = "2026-11-21";
  slice.state.selectedDate = "2026-11-21";
  slice.state.period = "day";
  slice.state.tasks = [
    { id: "t1", title: "Saved task", startDate: "2026-11-21", status: "completed", priority: 2 },
    { id: "t2", title: "Paused task", startDate: "2026-11-21", status: "paused", priority: 2 }
  ];
  slice.state.dailySources = { status: "ready", data: {
    habits: [{
      id: "h1", name: "Saved habit", status: "active", startDate: "2026-11-01", endDate: null,
      deleted: false, version: 1, scheduled: true, record: { status: "completed" },
      definition: { frequency: "daily", days: [0, 1, 2, 3, 4, 5, 6], target: 1, unit: "time", effectiveDate: null }
    }],
    heatmapHabits: [{ id: "h1", name: "Saved habit", records: { "2026-11-21": { status: "completed" } } }],
    todayHabits: [{ id: "h1", name: "Saved habit", record: { status: "completed" } }], yesterdayHabits: { completed: 0, partial: 0, skipped: 0, total: 0 }, events: []
  }};
  slice.state.trackerSources = slice.state.dailySources;
  slice.state.selectedSources = slice.state.dailySources;
  let html = slice.render();
  assert.match(html, /class="[^"]*activity-pulse/);
  assert.match(html, /data-activity-mode="tasks" aria-selected="true"/);
  assert.match(html, /data-tracker-date="2026-11-21"/);
  assert.match(html, /data-tracker-picker value="2026-11-21"/);
  assert.match(html, /data-activity-section="timeline"/);
  assert.match(html, /data-activity-section="modules"/);
  assert.ok(html.indexOf('data-tracker-date="2026-11-21"') < html.indexOf("مهام الفترة المحددة"));
  slice.state.activitySections.modules = true;
  assert.match(slice.render(), /data-activity-section="modules" open/);
  assert.match(html, /1\/1 · 100%/);
  assert.doesNotMatch(html, /habit-checkin-card/);
  slice.state.activityMode = "habits";
  html = slice.render();
  assert.match(html, /data-activity-mode="habits" aria-selected="true"/);
  assert.match(html, /data-selected-habit="h1"/);
  assert.match(html, /Saved habit/);
  assert.match(html, /class="[^"]*habit-week/);
  slice.state.trackerSources = { status: "error" };
  html = slice.render();
  assert.match(html, /تعذر عرض سجلات العادات حالياً/);
  assert.match(html, /Saved habit/);
  assert.doesNotMatch(html, /class="habit-week"/);
  slice.state.error = "habit_conflict";
  slice.state.notice = "أكد الخادم تحديث سجل العادة.";
  html = slice.render();
  assert.match(html, /تغير سجل العادة على الخادم/);
  assert.match(html, /backend-task-notice/);
  slice.state.error = "";
  slice.state.notice = "";
  slice.state.loadedToday = null;
  slice.state.dailySources = { status: "unavailable" };
  slice.state.trackerSources = { status: "unavailable" };
  slice.state.selectedSources = { status: "unavailable" };
  slice.state.surface = previousSurface;
  slice.state.activityMode = "tasks";
  slice.state.activitySections = { progress: false, timeline: false, modules: false };
  slice.state.tasks = [];
});

test("trial access states offer server-backed start and redemption without exposing content", () => {
  slice.state.auth = "trial_not_started";
  slice.state.tasks = [];
  assert.match(slice.render(), /data-access-start/);
  assert.match(slice.render(), /48 ساعة/);
  assert.doesNotMatch(slice.render(), /Read a chapter/);
  slice.state.error = "access_request_failed";
  assert.match(slice.render(), /تعذر التحقق من صلاحية الوصول/);
  slice.state.error = "";

  slice.state.auth = "trial_expired";
  const expired = slice.render();
  assert.match(expired, /data-activation-form/);
  assert.match(expired, /name="code"/);
  assert.doesNotMatch(expired, /Read a chapter/);

  slice.state.auth = "suspended";
  assert.match(slice.render(), /الحساب موقوف/);
  assert.doesNotMatch(slice.render(), /data-access-start|data-activation-form/);
});

for (const managedBy of ["sarh", "independent"]) test(`${managedBy} expired trial retains saved data and disables task writes`, async () => {
  const context = vm.createContext({
    require: createRequire(path.join(__dirname, "task-slice.js")),
    module: { exports: {} },
    AbortController, URL,
    fetch: async () => { throw new Error("unexpected_api_request"); }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "task-slice.js"), "utf8"), context);
  const isolated = context.module.exports;
  const journeyId = "00000000-0000-4000-8000-000000000011";
  const taskId = "00000000-0000-4000-8000-000000000021";
  const today = new Date().toISOString().slice(0, 10);
  isolated.setApiClient({
    sessionProvider: { async getAccessToken() { return "test-only"; } },
    maxGetRetries: 0,
    fetchImpl: async url => {
      const resource = new URL(url).pathname.split("/").pop();
      const data = resource === "access" ? { status: "trial_expired", ...(managedBy === "sarh" ? { managed_by: "sarh" } : {}) } :
        resource === "journeys" ? [{ id: journeyId, title: "Saved journey", time_zone: "UTC", status: "active" }] :
        resource === "tasks" ? [{ id: taskId, journey_id: journeyId, title: "Saved task",
          start_date: today, status: "active", priority: 2, version: 1 }] : [];
      return new Response(JSON.stringify({ data }), { headers: { "content-type": "application/json" } });
    }
  });
  isolated.state.surface = "activities";
  isolated.state.selectedDate = today;
  await isolated.refresh();
  const html = isolated.render();
  assert.equal(isolated.state.auth, "authenticated");
  assert.match(html, /data-trial-read-only/);
  if (managedBy === "sarh") {
    assert.match(html, /data-sarh-read-only/);
    assert.doesNotMatch(html, /data-activation-form/);
  } else {
    assert.match(html, /data-activation-form/);
    assert.doesNotMatch(html, /data-sarh-read-only/);
  }
  assert.match(html, /Saved task/);
  assert.match(html, /data-task-add disabled/);
  assert.match(html, new RegExp(`data-task-toggle="${taskId}" disabled`));
  assert.match(html, /data-backend-period="week"(?![^>]*disabled)/);
});

test("the first authenticated product launch starts a previously unused trial once", async () => {
  const context = vm.createContext({
    require: createRequire(path.join(__dirname, "task-slice.js")),
    module: { exports: {} },
    AbortController, URL,
    fetch: async () => { throw new Error("unexpected_api_request"); }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "task-slice.js"), "utf8"), context);
  const isolated = context.module.exports;
  const requests = [];
  isolated.setApiClient({
    sessionProvider: { async getAccessToken() { return "test-only"; } },
    maxGetRetries: 0,
    fetchImpl: async (url, options) => {
      const parsed = new URL(url);
      requests.push({ resource: parsed.pathname.split("/").pop(), action: parsed.searchParams.get("action"), method: options.method });
      const data = parsed.pathname.endsWith("/access")
        ? { status: parsed.searchParams.get("action") === "start" ? "trial_active" : "trial_not_started" }
        : [];
      return new Response(JSON.stringify({ data }), { headers: { "content-type": "application/json" } });
    }
  });
  await isolated.refresh();
  assert.equal(isolated.state.auth, "authenticated");
  assert.deepEqual(requests.filter(item => item.resource === "access").map(item => [item.action, item.method]),
    [["status", "GET"], ["start", "POST"]]);
});

test("the browser schedules a server recheck using server timestamps rather than the device clock", async () => {
  const timers = [];
  const cleared = [];
  const context = vm.createContext({
    require: createRequire(path.join(__dirname, "task-slice.js")),
    module: { exports: {} },
    document: { readyState: "loading", documentElement: { lang: "ar" }, addEventListener() {} },
    setTimeout(callback, delay) { timers.push({ callback, delay }); return timers.length; },
    clearTimeout(id) { cleared.push(id); },
    render() {},
    AbortController, URL,
    fetch: async () => { throw new Error("unexpected_api_request"); }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "task-slice.js"), "utf8"), context);
  const isolated = context.module.exports;
  let expired = false;
  isolated.setApiClient({
    sessionProvider: { async getAccessToken() { return "test-only"; } },
    maxGetRetries: 0,
    fetchImpl: async url => {
      const data = new URL(url).pathname.endsWith("/access")
        ? { status: expired ? "trial_expired" : "trial_active",
          server_now: "2020-01-01T00:00:00.000Z", trial_expires_at: "2020-01-01T00:00:02.500Z" }
        : [];
      return new Response(JSON.stringify({ data }), { headers: { "content-type": "application/json" } });
    }
  });
  await isolated.refresh();
  assert.equal(timers.length, 1);
  assert.equal(timers[0].delay, 2600);
  expired = true;
  timers[0].callback();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(isolated.state.access.status, "trial_expired");
  assert.equal(isolated.state.auth, "authenticated");
  assert.match(isolated.render(), /data-trial-read-only/);
  assert.deepEqual(cleared, []);
});

test("invalid server trial timing is reported instead of silently keeping the active UI", async () => {
  const timers = [];
  const context = vm.createContext({
    require: createRequire(path.join(__dirname, "task-slice.js")),
    module: { exports: {} },
    document: { readyState: "loading", documentElement: { lang: "ar" }, addEventListener() {} },
    setTimeout(callback, delay) { timers.push({ callback, delay }); return timers.length; },
    clearTimeout() {},
    render() {},
    AbortController, URL,
    fetch: async () => { throw new Error("unexpected_api_request"); }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "task-slice.js"), "utf8"), context);
  const isolated = context.module.exports;
  isolated.setApiClient({
    sessionProvider: { async getAccessToken() { return "test-only"; } },
    maxGetRetries: 0,
    fetchImpl: async url => {
      const data = new URL(url).pathname.endsWith("/access")
        ? { status: "trial_active", trial_expires_at: "2020-01-01T00:00:02.500Z" } : [];
      return new Response(JSON.stringify({ data }), { headers: { "content-type": "application/json" } });
    }
  });
  await isolated.refresh();
  assert.equal(isolated.state.auth, "error");
  assert.equal(isolated.state.error, "invalid_access_timing");
  assert.match(isolated.render(), /تعذر تحميل بيانات الخادم/);
  assert.equal(timers.length, 0);
});

test("activities refresh loads the chosen historical week and the selected habit day", async () => {
  const journeyId = "00000000-0000-4000-8000-000000000011";
  const habitId = "00000000-0000-4000-8000-000000000030";
  const requests = [];
  slice.state.surface = "activities";
  slice.state.period = "day";
  slice.setApiClient({
    baseUrl: "https://mihwar.test.invalid/api/v1",
    sessionProvider: { async getAccessToken() { return "test-only"; } },
    maxGetRetries: 0,
    fetchImpl: async url => {
      const parsed = new URL(url);
      requests.push(parsed);
      const name = parsed.pathname.split("/").pop();
      const data = name === "access" ? { status: "trial_active" } :
        name === "journeys" ? [{ id: journeyId, title: "Journey", time_zone: "UTC", status: "active" }] :
        name === "habits" ? [{ id: habitId, journey_id: journeyId, name: "Read", start_date: "2019-01-01",
          end_date: null, status: "active", deleted_at: null, version: 1,
          frequency: "daily", days: [0,1,2,3,4,5,6], target: 1, unit: "pages" }] :
        name === "habit-records" && parsed.searchParams.get("local_date_from") <= "2020-03-10" &&
          parsed.searchParams.get("local_date_to") >= "2020-03-10"
          ? [{ id: "00000000-0000-4000-8000-000000000063", habit_id: habitId, local_date: "2020-03-10", status: "partial", amount: 1, version: 2 }] : [];
      return new Response(JSON.stringify({ data }), { headers: { "content-type": "application/json" } });
    }
  });
  slice.state.selectedDate = "2020-03-10";
  slice.state.activityMode = "habits";
  await slice.refresh();
  assert.equal(slice.state.auth, "authenticated");
  assert.equal(slice.state.selectedSources.data.todayHabits[0].record.version, 2);
  assert.equal(slice.state.trackerSources.data.heatmapHabits[0].records["2020-03-10"].status, "incomplete");
  assert.ok(requests.some(url => url.pathname.endsWith("/tasks") &&
    url.searchParams.get("start_date_from") === "2020-03-08" && url.searchParams.get("start_date_to") === "2020-03-14"));
  const html = slice.render();
  assert.match(html, /data-tracker-date="2020-03-10"[^>]+aria-pressed="true"/);
  assert.match(html, /data-selected-habit="00000000-0000-4000-8000-000000000030"/);
  assert.match(html, /جزئية/);
  slice.state.selectedDate = "2099-12-30";
  assert.match(slice.render(), /لا يمكن تسجيل العادات في يوم مستقبلي/);
  assert.match(slice.render(), /data-selected-habit="00000000-0000-4000-8000-000000000030"[^>]+disabled/);
  slice.state.surface = undefined;
  slice.state.activityMode = "tasks";
  slice.state.selectedSources = { status: "unavailable" };
  slice.state.trackerSources = { status: "unavailable" };
});

test("task timeline is projected from the same server task resource", () => {
  slice.state.auth = "authenticated";
  slice.state.journey = {
    id: "00000000-0000-4000-8000-000000000011",
    title: "My journey",
    timeZone: "Asia/Riyadh",
    status: "active"
  };
  slice.state.period = "day";
  slice.state.selectedDate = "2026-11-20";
  slice.state.tasks = [{
    id: "00000000-0000-4000-8000-000000000021",
    journeyId: "00000000-0000-4000-8000-000000000011",
    title: "Read a chapter",
    startDate: "2026-11-20",
    dueDate: "2026-11-20",
    status: "active",
    priority: 2,
    estimateMinutes: 30,
    version: 1
  }];
  const events = slice.timelineEvents();
  const html = slice.render();
  assert.equal(events.length, 1);
  assert.equal(events[0].sourceId, slice.state.tasks[0].id);
  assert.match(html, /data-timeline-source="task:00000000-0000-4000-8000-000000000021"/);
  assert.match(html, /Read a chapter/);
});

test("task archive view renders archived records separately with a restore action", () => {
  const activeId = "00000000-0000-4000-8000-000000000021";
  const archivedId = "00000000-0000-4000-8000-000000000022";
  slice.state.auth = "authenticated";
  slice.state.journey = {
    id: "00000000-0000-4000-8000-000000000011",
    title: "My journey", timeZone: "UTC", status: "active"
  };
  slice.state.selectedDate = "2026-11-20";
  slice.state.period = "day";
  slice.state.archivedView = true;
  slice.state.tasks = [{ id: activeId, title: "Active task", startDate: "2026-11-20", status: "active", priority: 2 }];
  slice.state.archivedTasks = [{ id: archivedId, title: "Archived task", startDate: "2026-11-19", status: "archived", priority: 2 }];

  const html = slice.render();
  assert.match(html, /Archived task/);
  assert.doesNotMatch(html, /Active task/);
  assert.match(html, new RegExp(`data-task-restore="${archivedId}"`));
  assert.match(html, /data-task-archive-view/);
  slice.state.archivedView = false;
  slice.state.archivedTasks = [];
});

test("day, centered-week, month, and year views filter the original task source", () => {
  slice.state.auth = "authenticated";
  slice.state.journey = {
    id: "00000000-0000-4000-8000-000000000011",
    title: "My journey",
    timeZone: "Asia/Riyadh",
    status: "active"
  };
  slice.state.selectedDate = "2026-11-20";
  slice.state.period = "day";
  slice.state.tasks = [
    { id: "00000000-0000-4000-8000-000000000021", title: "Today", startDate: "2026-11-20", status: "active", priority: 1, estimateMinutes: 10 },
    { id: "00000000-0000-4000-8000-000000000022", title: "Tomorrow", startDate: "2026-11-21", status: "active", priority: 1, estimateMinutes: 10 }
  ];
  assert.deepEqual(slice.periodRange("2026-11-20", "day"), { start: "2026-11-20", end: "2026-11-20" });
  assert.deepEqual(slice.periodRange("2026-11-20", "week"), { start: "2026-11-17", end: "2026-11-23" });
  assert.deepEqual(slice.periodRange("2026-11-20", "month"), { start: "2026-11-01", end: "2026-11-30" });
  assert.deepEqual(slice.periodRange("2026-11-20", "year"), { start: "2026-01-01", end: "2026-12-31" });
  assert.deepEqual(slice.periodRange("2027-01-01", "week"), { start: "2026-12-29", end: "2027-01-04" });
  assert.deepEqual(slice.periodRange("2024-02-29", "month"), { start: "2024-02-01", end: "2024-02-29" });
  assert.deepEqual(slice.periodRange("2024-12-31", "year"), { start: "2024-01-01", end: "2024-12-31" });
  assert.match(slice.render(), /Today/);
  assert.doesNotMatch(slice.render(), /Tomorrow/);
  slice.state.period = "week";
  assert.match(slice.render(), /Tomorrow/);
  assert.equal(slice.shiftPeriodDate("2026-01-31", "month", 1), "2026-02-28");
  assert.equal(slice.shiftPeriodDate("2024-02-29", "year", 1), "2025-02-28");
});

test("timeline projects original appointments alongside tasks and preserves a missing edit draft", () => {
  const id = "00000000-0000-4000-8000-000000000021";
  slice.state.auth = "authenticated";
  slice.state.journey = {
    id: "00000000-0000-4000-8000-000000000011", title: "Journey", timeZone: "UTC", status: "active"
  };
  slice.state.selectedDate = "2026-11-20";
  slice.state.loadedToday = null;
  slice.state.period = "day";
  slice.state.editing = null;
  slice.state.eventDraft = null;
  slice.state.tasks = [{ id, title: "Original task", startDate: "2026-11-20", status: "active", priority: 2 }];
  const event = {
    id, journeyId: slice.state.journey.id, title: "Original <appointment>", version: 1,
    startAt: "2026-11-19T23:00:00Z", endAt: "2026-11-20T01:00:00Z",
    startDate: "2026-11-19", lastDate: "2026-11-20", startsBeforeRange: true,
    allDay: false, recurring: false, deleted: false
  };
  slice.state.timelineAppointments = { status: "ready", events: [event] };
  const html = slice.render();
  assert.match(html, /data-timeline-source="task:00000000-0000-4000-8000-000000000021"/);
  assert.match(html, /data-timeline-source="calendar:00000000-0000-4000-8000-000000000021"/);
  assert.match(html, /Original &lt;appointment&gt;/);
  assert.match(html, /مستمر من تاريخ سابق/);
  assert.match(html, /data-timeline-event-edit="00000000-0000-4000-8000-000000000021"/);
  assert.equal(slice.timelineEvents().length, 2);

  const earlier = {
    ...event, id: "00000000-0000-4000-8000-000000000023", title: "Z earlier",
    startAt: "2026-11-20T08:00:00Z", startDate: "2026-11-20", startsBeforeRange: false
  };
  const later = {
    ...event, id: "00000000-0000-4000-8000-000000000024", title: "A later",
    startAt: "2026-11-20T12:00:00Z", startDate: "2026-11-20", startsBeforeRange: false
  };
  slice.state.timelineAppointments.events = [later, earlier, event];
  const ordered = slice.render();
  assert.ok(ordered.indexOf("Z earlier") < ordered.indexOf("A later"));
  slice.state.timelineAppointments.events = [event];

  slice.state.eventDraft = { id, title: "Unsent <draft>", surface: "timeline" };
  const editing = slice.render();
  assert.match(editing, /data-daily-event-form/);
  assert.match(editing, /value="Unsent &lt;draft&gt;"/);
  assert.match(editing, /احفظ تعديل الموعد أو ألغِه قبل تغيير الفترة/);
  assert.match(editing, /data-backend-period="week"[^>]*disabled/);

  slice.state.timelineAppointments = { status: "ready", events: [] };
  const missing = slice.render();
  assert.match(missing, /لم يعد الموعد متاحاً في هذا العرض/);
  assert.match(missing, /readonly value="Unsent &lt;draft&gt;"/);
  assert.equal(slice.state.eventDraft.title, "Unsent <draft>");
  slice.state.eventDraft = null;
  slice.state.timelineAppointments = { status: "unavailable", events: [] };
});

test("timeline labels projected recurring occurrences and gives each date a distinct source key", () => {
  const id = "00000000-0000-4000-8000-000000000031";
  slice.state.auth = "authenticated";
  slice.state.journey = {
    id: "00000000-0000-4000-8000-000000000011", title: "Journey", timeZone: "UTC", status: "active"
  };
  slice.state.selectedDate = "2026-11-20";
  slice.state.loadedToday = null;
  slice.state.period = "week";
  slice.state.tasks = [];
  slice.state.editing = null;
  slice.state.eventDraft = null;
  slice.state.error = "";
  const events = ["2026-11-20", "2026-11-22"].map(occurrenceDate => ({
    id, occurrenceDate, journeyId: slice.state.journey.id, title: "Weekly", version: 1,
    startAt: `${occurrenceDate}T09:00:00.000Z`, endAt: `${occurrenceDate}T10:00:00.000Z`,
    startDate: occurrenceDate, lastDate: occurrenceDate, startsBeforeRange: false,
    allDay: false, recurring: true, deleted: false
  }));
  slice.state.timelineAppointments = { status: "ready", events };

  const html = slice.render();
  assert.equal((html.match(/موعد متكرر · وقوع ضمن الفترة/g) || []).length, 2);
  assert.match(html, /data-timeline-source="calendar:00000000-0000-4000-8000-000000000031:2026-11-20"/);
  assert.match(html, /data-timeline-source="calendar:00000000-0000-4000-8000-000000000031:2026-11-22"/);
  slice.state.timelineAppointments = { status: "unavailable", events: [] };
});

test("a failed appointment period request is visible without inventing an empty timeline", async () => {
  const journey = {
    id: "00000000-0000-4000-8000-000000000011", title: "Journey", time_zone: "UTC", status: "active"
  };
  slice.state.period = "day";
  slice.state.eventDraft = null;
  slice.setApiClient({
    sessionProvider: { async getAccessToken() { return "test-only"; } },
    maxGetRetries: 0,
    fetchImpl: async url => {
      const parsed = new URL(url);
      if (parsed.pathname.endsWith("/calendar-events") && parsed.searchParams.get("all_day_date_from") === "2020-03-10") {
        return new Response(JSON.stringify({ error: { code: "validation_failed" } }), {
          status: 400, headers: { "content-type": "application/json" }
        });
      }
      const data = parsed.pathname.endsWith("/access") ? { status: "trial_active" } :
        parsed.pathname.endsWith("/journeys") ? [journey] : [];
      return new Response(JSON.stringify({ data }), { headers: { "content-type": "application/json" } });
    }
  });
  slice.state.selectedDate = "2020-03-10";
  await slice.refresh();
  assert.equal(slice.state.auth, "authenticated");
  assert.equal(slice.state.timelineAppointments.status, "error");
  assert.match(slice.render(), /تعذر تحميل مواعيد المسار/);
  assert.doesNotMatch(slice.render(), /لا توجد مهام أو مواعيد ضمن الفترة/);
});

test("refresh loads bounded appointment windows for day, week, month, and year", async () => {
  const journey = {
    id: "00000000-0000-4000-8000-000000000011", title: "Journey", time_zone: "UTC", status: "active"
  };
  const events = [
    ["74", "Today", "2026-11-20"],
    ["73", "This week", "2026-11-22"],
    ["72", "This month", "2026-11-28"],
    ["71", "This year", "2026-12-10"]
  ].map(([suffix, title, date]) => ({
    id: `00000000-0000-4000-8000-0000000000${suffix}`, journey_id: journey.id, title,
    start_at: `${date}T10:00:00Z`, end_at: `${date}T11:00:00Z`, time_zone: "UTC",
    all_day_start: null, all_day_end: null, recurrence_rule: null, deleted_at: null, version: 1
  }));
  const requested = [];
  slice.state.eventDraft = null;
  slice.setApiClient({
    sessionProvider: { async getAccessToken() { return "test-only"; } },
    maxGetRetries: 0,
    fetchImpl: async url => {
      const parsed = new URL(url);
      if (parsed.pathname.endsWith("/calendar-events")) {
        requested.push(parsed);
        const from = parsed.searchParams.get("all_day_date_from");
        const to = parsed.searchParams.get("all_day_date_to");
        const rows = events.filter(event => event.start_at.slice(0, 10) >= from && event.start_at.slice(0, 10) <= to);
        return new Response(JSON.stringify({ data: rows }), { headers: { "content-type": "application/json" } });
      }
      const data = parsed.pathname.endsWith("/access") ? { status: "trial_active" } :
        parsed.pathname.endsWith("/journeys") ? [journey] : [];
      return new Response(JSON.stringify({ data }), { headers: { "content-type": "application/json" } });
    }
  });
  slice.state.selectedDate = "2026-11-20";
  for (const [period, expected] of [
    ["day", ["Today"]],
    ["week", ["Today", "This week"]],
    ["month", ["Today", "This week", "This month"]],
    ["year", ["Today", "This week", "This month", "This year"]]
  ]) {
    slice.state.period = period;
    await slice.refresh();
    assert.equal(slice.state.auth, "authenticated");
    assert.deepEqual(slice.state.timelineAppointments.events.map(event => event.title), expected);
    const range = slice.periodRange("2026-11-20", period);
    assert.ok(requested.some(url => url.searchParams.get("all_day_date_from") === range.start &&
      url.searchParams.get("all_day_date_to") === range.end));
  }
});

test("task draft and priority survive a rerender after a failed save", () => {
  slice.state.auth = "authenticated";
  slice.state.journey = {
    id: "00000000-0000-4000-8000-000000000011",
    title: "My journey", timeZone: "UTC", status: "active"
  };
  slice.state.selectedDate = "2026-11-20";
  slice.state.period = "day";
  slice.state.tasks = [];
  slice.state.editing = "new";
  slice.state.draft = { title: "Keep <my> input", date: "2026-11-21", estimate: "45", priority: "5" };
  slice.state.error = "validation_failed";
  const html = slice.render();
  assert.match(html, /value="Keep &lt;my&gt; input"/);
  assert.match(html, /value="2026-11-21"/);
  assert.match(html, /value="45"/);
  assert.match(html, /value="5" selected/);
  assert.match(html, /تحقق من الاسم والتاريخ والمدة/);
  slice.state.editing = null;
  slice.state.draft = null;
  slice.state.error = "";
});

test("a task saved through the task form appears in its journey day and can be completed and reopened there", async () => {
  const handlers = {};
  const today = new Date().toISOString().slice(0, 10);
  const journey = {
    id: "00000000-0000-4000-8000-000000000011", title: "Journey", time_zone: "UTC", status: "active"
  };
  const rows = [];
  const taskId = "00000000-0000-4000-8000-000000000091";
  const context = vm.createContext({
    require: createRequire(path.join(__dirname, "task-slice.js")),
    module: { exports: {} },
    document: {
      readyState: "loading",
      documentElement: { lang: "ar" },
      addEventListener(name, handler) { (handlers[name] ||= []).push(handler); },
      querySelector() { return null; }
    },
    AbortController, setInterval() {}, render() {},
    fetch: async () => { throw new Error("unexpected_global_fetch"); }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "task-slice.js"), "utf8"), context);
  const isolated = context.module.exports;
  const calls = [];
  isolated.setApiClient({
    sessionProvider: { async getAccessToken() { return "test-only"; } },
    maxGetRetries: 0,
    fetchImpl: async (url, options = {}) => {
      const parsed = new URL(url);
      const resource = parsed.pathname.split("/").pop();
      const method = options.method || "GET";
      calls.push({ resource, method });
      let data = [];
      if (resource === "access") data = { status: "trial_active" };
      else if (resource === "journeys") data = [journey];
      else if (resource === "tasks" && method === "GET") {
        data = rows.filter(row => (!parsed.searchParams.has("id") || row.id === parsed.searchParams.get("id")) &&
          (!parsed.searchParams.has("start_date_from") ||
            row.start_date >= parsed.searchParams.get("start_date_from") &&
            row.start_date <= parsed.searchParams.get("start_date_to")));
      } else if (resource === "tasks" && method === "POST") {
        const body = JSON.parse(options.body);
        const row = {
          id: taskId, journey_id: body.journey_id, title: body.title, start_date: body.start_date,
          due_date: body.due_date, status: body.status, priority: body.priority,
          estimate_minutes: body.estimate_minutes, version: 1
        };
        rows.push(row);
        data = [row];
      } else if (resource === "tasks" && method === "PATCH") {
        const row = rows.find(item => item.id === parsed.searchParams.get("id"));
        assert.ok(row);
        Object.assign(row, JSON.parse(options.body), { version: row.version + 1 });
        data = [row];
      }
      return new Response(JSON.stringify({ data }), {
        status: 200, headers: { "content-type": "application/json" }
      });
    }
  });
  const dispatch = async (name, event) => {
    for (const handler of handlers[name] || []) handler(event);
    await new Promise(resolve => setTimeout(resolve, 0));
    for (let attempt = 0; attempt < 20 && isolated.state.busy; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  };
  const button = (selector, dataset = {}) => ({
    dataset,
    matches(value) { return selector === value; },
    closest(value) {
      if (value === "[data-backend-task-slice]") return {};
      if (value === selector || value.includes(selector)) return this;
      return null;
    }
  });

  await isolated.start();
  isolated.setActivitiesSurface();
  await isolated.refresh();
  assert.equal(isolated.state.auth, "authenticated");
  assert.match(isolated.render(), /لا توجد مهام محفوظة بعد/);

  await dispatch("click", { target: button("[data-task-add]") });
  const createForm = {
    elements: { title: { value: "Read a chapter" }, date: { value: today }, estimate: { value: "25" }, priority: { value: "2" } },
    closest(selector) { return selector === "[data-backend-task-form]" ? this : null; }
  };
  await dispatch("submit", { target: createForm, preventDefault() {} });
  assert.equal(rows.length, 1);
  assert.equal(isolated.state.tasks[0].title, "Read a chapter");
  assert.match(isolated.render(), new RegExp(`data-task-id="${taskId}"`));
  assert.ok(calls.some(call => call.resource === "tasks" && call.method === "POST"));

  isolated.setPeriodForScreen("day");
  await isolated.refresh();
  let html = isolated.render();
  assert.match(html, new RegExp(`data-timeline-source="task:${taskId}"`));
  assert.match(html, /Read a chapter/);

  await dispatch("click", { target: button("[data-task-edit]", { taskEdit: taskId }) });
  assert.equal(isolated.state.editing.id, taskId);
  const editForm = {
    elements: {
      title: { value: "Read with notes" }, date: { value: today },
      estimate: { value: "25" }, priority: { value: "2" }
    },
    closest(selector) { return selector === "[data-backend-task-form]" ? this : null; }
  };
  await dispatch("submit", { target: editForm, preventDefault() {} });
  assert.equal(rows[0].title, "Read with notes");
  assert.match(isolated.render(), /Read with notes/);

  await dispatch("click", { target: button("[data-task-toggle]", { taskToggle: taskId }) });
  assert.equal(rows[0].status, "completed");
  assert.equal(isolated.state.tasks[0].status, "completed");
  html = isolated.render();
  assert.match(html, /إعادة فتح/);

  await dispatch("click", { target: button("[data-task-toggle]", { taskToggle: taskId }) });
  assert.equal(rows[0].status, "active");
  assert.equal(isolated.state.tasks[0].status, "active");
  assert.ok(calls.filter(call => call.resource === "tasks" && call.method === "PATCH").length >= 2);
});

test("journey form preserves its draft on an unsuccessful create", () => {
  slice.state.auth = "authenticated";
  slice.state.journey = null;
  slice.state.surface = "journey";
  slice.state.journeyDraft = "My <journey>";
  slice.state.error = "backend_error";
  const html = slice.render();
  assert.match(html, /<h1>رحلتي من سجلاتها الأصلية<\/h1>/);
  assert.match(html, /أنشئ رحلتك الأولى لتظهر محطاتك وبياناتك الأصلية هنا/);
  assert.match(html, /value="My &lt;journey&gt;"/);
  assert.match(html, /role="alert"/);
  slice.state.journeyDraft = "";
  slice.state.error = "";
});

test("refresh fetches the selected period and recent history without loading intervening years", async () => {
  const requested = [];
  const journey = {
    id: "00000000-0000-4000-8000-000000000011",
    title: "My journey", time_zone: "Pacific/Kiritimati", status: "active"
  };
  slice.state.period = "month";
  slice.setApiClient({
    baseUrl: "https://mihwar.test.invalid/api/v1",
    sessionProvider: { async getAccessToken() { return "test-only"; } },
    maxGetRetries: 0,
    fetchImpl: async (url) => {
      const parsed = new URL(url);
      requested.push(parsed);
      const data = parsed.pathname.endsWith("/access") ? { status: "trial_active" } :
        parsed.pathname.endsWith("/journeys") ? [journey] : [];
      return new Response(JSON.stringify({ data }), { headers: { "content-type": "application/json" } });
    }
  });
  slice.state.selectedDate = "2020-01-15";
  await slice.refresh();
  assert.equal(slice.state.auth, "authenticated");
  const ranges = requested.filter(url => url.pathname.endsWith("/tasks"));
  assert.equal(ranges.length, 2);
  assert.ok(ranges.some(url =>
    url.searchParams.get("start_date_from") === "2020-01-01" &&
    url.searchParams.get("start_date_to") === "2020-01-31"
  ));
  const recent = ranges.find(url => url.searchParams.get("start_date_to") !== "2020-01-31");
  assert.equal(recent.searchParams.get("start_date_to"), slice.state.loadedToday);
  const start = new Date(`${recent.searchParams.get("start_date_from")}T00:00:00Z`);
  const end = new Date(`${slice.state.loadedToday}T00:00:00Z`);
  assert.equal((end - start) / 86_400_000, 29);
});

test("a superseded refresh cannot overwrite the latest authenticated state", async () => {
  let releaseFirst;
  let accessCalls = 0;
  const delayed = new Promise(resolve => { releaseFirst = resolve; });
  const journey = {
    id: "00000000-0000-4000-8000-000000000011",
    title: "Latest journey", time_zone: "UTC", status: "active"
  };
  const response = data => new Response(JSON.stringify({ data }), { headers: { "content-type": "application/json" } });
  slice.state.selectedDate = null;
  slice.state.period = "day";
  slice.setApiClient({
    sessionProvider: { async getAccessToken() { return "test-only"; } },
    maxGetRetries: 0,
    fetchImpl: async url => {
      const path = new URL(url).pathname;
      if (path.endsWith("/access")) {
        accessCalls += 1;
        if (accessCalls === 1) return delayed;
        return response({ status: "trial_active" });
      }
      return response(path.endsWith("/journeys") ? [journey] : []);
    }
  });
  const first = slice.refresh();
  while (accessCalls === 0) await new Promise(resolve => setImmediate(resolve));
  await slice.refresh();
  releaseFirst(response({ status: "suspended" }));
  await first;
  assert.equal(slice.state.auth, "authenticated");
  assert.equal(slice.state.journey.title, "Latest journey");
});

test("signing out or switching session clears private tasks and unfinished drafts", async () => {
  let notifySession;
  const provider = {
    async getAccessToken() { return "test-only"; },
    subscribe(callback) { notifySession = callback; }
  };
  await slice.setSessionProvider(provider);
  slice.state.tasks = [{ id: "private-task", title: "Private" }];
  slice.state.editing = "new";
  slice.state.draft = { title: "Private draft" };
  slice.state.eventDraft = { id: "private-event", title: "Private event draft" };
  notifySession(null);
  assert.equal(slice.state.auth, "unauthenticated");
  assert.deepEqual(slice.state.tasks, []);
  assert.equal(slice.state.draft, null);
  assert.equal(slice.state.eventDraft, null);
  assert.equal(slice.state.editing, null);
  assert.equal(slice.state.timelineAppointments.status, "unavailable");
  assert.deepEqual(slice.state.timelineAppointments.events, []);

  slice.state.tasks = [{ id: "previous-user", title: "Previous user's task" }];
  slice.state.draft = { title: "Previous user's draft" };
  slice.state.eventDraft = { id: "previous-event", title: "Previous user's event draft" };
  notifySession({ authenticated: true });
  assert.deepEqual(slice.state.tasks, []);
  assert.equal(slice.state.draft, null);
  assert.equal(slice.state.eventDraft, null);
  await new Promise(resolve => setImmediate(resolve));
});
