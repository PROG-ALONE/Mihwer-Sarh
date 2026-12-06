"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const adhan = require("../vendor/adhan.umd.min.js");
const schedule = require("./worship-schedule");
const { createDailyWorship, STORAGE_KEY } = require("./daily-worship");

const riyadh = { latitude: 24.713, longitude: 46.675 };

test("automatic method follows the device location", () => {
  assert.equal(schedule.autoMethod(24.71, 46.68), "UmmAlQura");
  assert.equal(schedule.autoMethod(30.04, 31.24), "Egyptian");
  assert.equal(schedule.autoMethod(25.2, 55.27), "Dubai");
  assert.equal(schedule.autoMethod(29.37, 47.98), "Kuwait");
  assert.equal(schedule.autoMethod(41.0, 28.97), "Turkey");
  assert.equal(schedule.autoMethod(51.5, -0.12), "MuslimWorldLeague");
  assert.equal(schedule.autoMethod(NaN, 0), "MuslimWorldLeague");
});

test("schedule lists prayers, rawatib targets, duha, witr, qiyam and adhkar in order", () => {
  const result = schedule.buildSchedule({ ...riyadh, date: "2026-12-01", timeZone: "Asia/Riyadh", adhan });
  assert.equal(result.method, "UmmAlQura");
  assert.deepEqual(result.items.map(item => item.key), schedule.KEYS);
  const byKey = Object.fromEntries(result.items.map(item => [item.key, item]));
  assert.equal(byKey.fajr.time, "04:58");
  assert.equal(byKey.isha.time, "18:34");
  assert.deepEqual(byKey.dhuhr.targets, { fard: 4, before: 4, after: 2 });
  assert.deepEqual(byKey.fajr.targets, { fard: 2, before: 2, after: 0 });
  const rawatib = Object.values(schedule.PRAYERS).reduce((sum, item) => sum + item.before + item.after, 0);
  assert.equal(rawatib, 12);
  assert.ok(byKey.duha.start > byKey.adhkar_morning.start && byKey.duha.end < byKey.dhuhr.start);
  assert.ok(byKey.witr.start === byKey.isha.start && byKey.witr.end > byKey.isha.start);
  assert.ok(byKey.qiyam.start > byKey.isha.start && byKey.qiyam.end === byKey.witr.end);
  for (let i = 1; i < result.items.length; i += 1) assert.ok(result.items[i].start >= result.items[i - 1].start);
});

test("Umm al-Qura adds 30 minutes to Isha in Ramadan only", () => {
  assert.equal(schedule.isRamadan("2027-02-20"), true);
  assert.equal(schedule.isRamadan("2026-12-01"), false);
  const normal = schedule.buildSchedule({ ...riyadh, date: "2027-01-20", timeZone: "Asia/Riyadh", adhan });
  const ramadan = schedule.buildSchedule({ ...riyadh, date: "2027-02-20", timeZone: "Asia/Riyadh", adhan });
  const gap = result => {
    const items = Object.fromEntries(result.items.map(item => [item.key, item]));
    return Math.round((items.isha.start - items.maghrib.start) / 60_000);
  };
  assert.equal(ramadan.ramadan, true);
  assert.equal(gap(normal), 90);
  assert.equal(gap(ramadan), 120);
});

test("schedule rejects invalid input instead of inventing times", () => {
  assert.equal(schedule.buildSchedule({ latitude: 200, longitude: 0, date: "2026-12-01", timeZone: "UTC", adhan }).error, "invalid_input");
  assert.equal(schedule.buildSchedule({ ...riyadh, date: "bad", timeZone: "UTC", adhan }).error, "invalid_input");
  assert.equal(schedule.buildSchedule({ ...riyadh, date: "2026-12-01", timeZone: "UTC", adhan: null }).error, "library_unavailable");
});

test("progress counts rak'ahs per item, caps extras, and counts adhkar separately", () => {
  const { items } = schedule.buildSchedule({ ...riyadh, date: "2026-12-01", timeZone: "Asia/Riyadh", adhan });
  const empty = schedule.progress(items, []);
  assert.deepEqual([empty.rakahs, empty.rakahTarget, empty.fardDone, empty.fardTotal, empty.adhkarDone], [0, 36, 0, 5, 0]);
  const row = (key, fard, tf, before = 0, tb = 0, after = 0, ta = 0) => ({
    prayer_key: key, fard_units: fard, target_fard: tf, before_units: before, target_before: tb, after_units: after, target_after: ta
  });
  const result = schedule.progress(items, [
    row("fajr", 2, 2, 2, 2), row("dhuhr", 4, 4, 0, 4, 2, 2), row("duha", 8, 8), row("adhkar_morning", 1, 1)
  ]);
  assert.equal(result.fardDone, 2);
  assert.equal(result.rakahs, 4 + 6 + 2);
  assert.equal(result.adhkarDone, 1);
  assert.equal(result.ratio, 12 / 36);
});

function fakeStorage(initial) {
  const map = new Map(initial ? [[STORAGE_KEY, JSON.stringify(initial)]] : []);
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), map };
}

function fakeClient({ consent = true, records = [], failLoad = false, failWrite = null } = {}) {
  const calls = [];
  let rows = records.map(item => ({ ...item }));
  let version = 1;
  const preferences = { owner_id: "owner", version: 3, prayer_recording_consent_at: consent ? "2026-12-01T00:00:00Z" : null };
  return {
    calls,
    get rows() { return rows; },
    request: async (resource, options = {}) => {
      calls.push({ resource, ...options });
      const method = options.method || "GET";
      if (failLoad && method === "GET") throw Object.assign(new Error("network"), { code: "network", status: 0 });
      if (resource === "user-preferences" && method === "GET") return [{ ...preferences }];
      if (resource === "user-preferences" && method === "PATCH") {
        Object.assign(preferences, options.body, { version: preferences.version + 1 });
        return [{ ...preferences }];
      }
      if (resource === "prayer-records" && method === "GET") {
        assert.equal(options.query.range_from, options.query.range_to);
        return rows.filter(item => item.local_date === options.query.range_from).map(item => ({ ...item }));
      }
      if (failWrite) throw Object.assign(new Error(failWrite), { code: failWrite, status: failWrite === "version_conflict" ? 409 : 500 });
      if (method === "POST") {
        assert.equal(options.body.owner_id, undefined);
        const created = {
          id: `id-${++version}`, version: 1, before_units: 0, after_units: 0, target_before: 0, target_after: 0, ...options.body
        };
        rows.push(created);
        return [created];
      }
      if (method === "PATCH") {
        const existing = rows.find(item => item.id === options.query.id);
        assert.equal(existing.version, options.expectedVersion);
        Object.assign(existing, options.body, { version: existing.version + 1 });
        return [{ ...existing }];
      }
      throw new Error("unexpected");
    }
  };
}

const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const context = { journeyId: "journey-1", date: "2026-12-01", timeZone: "Asia/Riyadh" };
const now = () => Date.parse("2026-12-01T09:00:00Z");

test("read-only worship shows saved progress but refuses recording or consent writes", async () => {
  const records = [{ id: "a", version: 1, prayer_key: "fajr", local_date: "2026-12-01",
    fard_units: 2, target_fard: 2, before_units: 0, target_before: 2, after_units: 0, target_after: 0 }];
  const client = fakeClient({ records });
  const worship = createDailyWorship({ getClient: () => client, storage: fakeStorage(riyadh), now, adhan });
  worship.render("ar", context, { readOnly: true });
  await tick(); await tick();
  const html = worship.render("ar", context, { readOnly: true });
  assert.match(html, /الفروض: <bdi>1\/5<\/bdi>/);
  assert.match(html, /data-worship-part="fajr:fard" disabled/);
  assert.match(html, /data-worship-units="witr" disabled/);
  await worship.togglePart("fajr", "fard");
  await worship.setUnits("witr", "3");
  await worship.giveConsent();
  assert.equal(client.calls.some(call => call.method === "POST" || call.method === "PATCH"), false);
  assert.equal(client.rows[0].fard_units, 2);
});

test("panel locates automatically, stores rounded location on the device only, and shows the path", async () => {
  const storage = fakeStorage();
  let requested = 0;
  const geolocation = { getCurrentPosition: success => { requested += 1; success({ coords: { latitude: 24.71349, longitude: 46.67531 } }); } };
  const client = fakeClient();
  const worship = createDailyWorship({ getClient: () => client, storage, geolocation, now, adhan });
  worship.render("ar", context);
  await tick(); await tick();
  assert.equal(requested, 1);
  assert.deepEqual(JSON.parse(storage.map.get(STORAGE_KEY)), { method: "auto", asr: "standard", latitude: 24.713, longitude: 46.675 });
  const html = worship.render("ar", context);
  for (const name of ["الفجر", "أذكار الصباح", "صلاة الضحى", "الظهر", "العصر", "أذكار المساء", "المغرب", "العشاء", "الشفع والوتر", "قيام الليل"]) {
    assert.match(html, new RegExp(name));
  }
  assert.match(html, /أم القرى/);
  assert.match(html, /الفروض: <bdi>0\/5<\/bdi>/);
  assert.ok(!client.calls.some(call => JSON.stringify(call).includes("24.71")), "location is never sent to the API");
  worship.render("ar", context);
  await tick();
  assert.equal(requested, 1, "no repeated location prompts");
});

test("denied location shows a clear retry action and no invented times", async () => {
  const geolocation = { getCurrentPosition: (_, failure) => failure({ code: 1 }) };
  const worship = createDailyWorship({ getClient: () => fakeClient(), storage: fakeStorage(), geolocation, now, adhan });
  worship.render("ar", context);
  await tick(); await tick();
  const html = worship.render("ar", context);
  assert.match(html, /لم يُسمح بالوصول إلى الموقع/);
  assert.match(html, /data-worship-locate/);
  assert.doesNotMatch(html, /worship-path/);
});

test("no records are written before explicit consent, then consent enables logging", async () => {
  const client = fakeClient({ consent: false });
  const worship = createDailyWorship({ getClient: () => client, storage: fakeStorage(riyadh), now, adhan });
  worship.render("ar", context);
  await tick(); await tick();
  assert.equal(client.calls.filter(call => call.resource === "prayer-records").length, 0);
  let html = worship.render("ar", context);
  assert.match(html, /data-worship-consent/);
  assert.match(html, /data-worship-part="fajr:fard" disabled/);
  await worship.togglePart("fajr", "fard");
  assert.equal(client.rows.length, 0);
  await worship.giveConsent();
  const patch = client.calls.find(call => call.resource === "user-preferences" && call.method === "PATCH");
  assert.equal(patch.expectedVersion, 3);
  assert.ok(patch.body.prayer_recording_consent_at);
  html = worship.render("ar", context);
  assert.doesNotMatch(html, /data-worship-consent/);
});

test("fard, sunnah, voluntary rak'ahs and adhkar are saved, toggled and reloaded from the server", async () => {
  const client = fakeClient();
  const worship = createDailyWorship({ getClient: () => client, storage: fakeStorage(riyadh), now, adhan });
  worship.render("ar", context);
  await tick(); await tick();
  await worship.togglePart("dhuhr", "fard");
  await worship.togglePart("dhuhr", "before");
  await worship.setUnits("witr", "3");
  await worship.setUnits("duha", "8");
  assert.equal(worship.handleClick({ closest: () => ({ matches: selector => selector === "[data-worship-adhkar]", dataset: { worshipAdhkar: "adhkar_morning" } }) }), true);
  await tick(); await tick();
  const dhuhr = client.rows.find(row => row.prayer_key === "dhuhr");
  assert.deepEqual([dhuhr.fard_units, dhuhr.before_units, dhuhr.after_units, dhuhr.target_before], [4, 4, 0, 4]);
  assert.deepEqual([client.rows.find(row => row.prayer_key === "duha").fard_units, client.rows.find(row => row.prayer_key === "duha").target_fard], [8, 8]);
  assert.equal(client.rows.find(row => row.prayer_key === "adhkar_morning").fard_units, 1);
  assert.equal(client.calls.filter(call => call.method === "POST").length, 4, "one row per key, later changes are PATCHes");
  for (const row of client.rows) assert.deepEqual([row.journey_id, row.local_date, row.time_zone], ["journey-1", "2026-12-01", "Asia/Riyadh"]);

  await worship.togglePart("dhuhr", "fard");
  assert.equal(client.rows.find(row => row.prayer_key === "dhuhr").fard_units, 0, "fard can be undone");

  const reloaded = createDailyWorship({ getClient: () => client, storage: fakeStorage(riyadh), now, adhan });
  reloaded.render("ar", context);
  await tick(); await tick();
  const html = reloaded.render("ar", context);
  assert.match(html, /الفروض: <bdi>0\/5<\/bdi>/);
  assert.match(html, /الركعات: <bdi>9\/36<\/bdi>/);
  assert.match(html, /الأذكار: <bdi>1\/2<\/bdi>/);
  assert.equal(reloaded.statusFor("2026-12-01", "dhuhr"), "inProgress");
  assert.equal(reloaded.statusFor("2026-12-01", "fajr"), "scheduled");
  assert.equal(reloaded.statusFor("2026-12-02", "dhuhr"), null);
});

test("switching days loads only that day's records and ignores stale responses", async () => {
  const records = [{ id: "a", version: 1, prayer_key: "fajr", local_date: "2026-12-01", fard_units: 2, target_fard: 2, before_units: 0, target_before: 2, after_units: 0, target_after: 0 }];
  const client = fakeClient({ records });
  const worship = createDailyWorship({ getClient: () => client, storage: fakeStorage(riyadh), now, adhan });
  worship.render("ar", context);
  worship.render("ar", { ...context, date: "2026-12-02" });
  await tick(); await tick(); await tick();
  assert.equal(worship.state.context.date, "2026-12-02");
  assert.equal(worship.state.records.length, 0);
  worship.render("ar", context);
  await tick(); await tick();
  assert.equal(worship.state.records.length, 1);
});

test("load and save failures are reported without fake progress", async () => {
  const failing = createDailyWorship({ getClient: () => fakeClient({ failLoad: true }), storage: fakeStorage(riyadh), now, adhan });
  failing.render("ar", context);
  await tick(); await tick();
  let html = failing.render("ar", context);
  assert.match(html, /تعذر تحميل سجل العبادات/);
  assert.match(html, /data-worship-retry/);
  assert.doesNotMatch(html, /الفروض:/);

  const client = fakeClient({ failWrite: "server_error" });
  const worship = createDailyWorship({ getClient: () => client, storage: fakeStorage(riyadh), now, adhan });
  worship.render("ar", context);
  await tick(); await tick();
  await worship.togglePart("asr", "fard");
  html = worship.render("ar", context);
  assert.match(html, /تعذر حفظ التسجيل/);
  assert.match(html, /الفروض: <bdi>0\/5<\/bdi>/);
  assert.equal(worship.state.saving, null);
});

test("a version conflict reloads the saved record", async () => {
  const records = [{ id: "a", version: 1, prayer_key: "asr", local_date: "2026-12-01", fard_units: 0, target_fard: 4, before_units: 0, target_before: 0, after_units: 0, target_after: 0 }];
  const client = fakeClient({ records, failWrite: "version_conflict" });
  const worship = createDailyWorship({ getClient: () => client, storage: fakeStorage(riyadh), now, adhan });
  worship.render("ar", context);
  await tick(); await tick();
  await worship.togglePart("asr", "fard");
  assert.equal(worship.state.error, "conflict");
  assert.equal(worship.state.status, "ready");
  assert.equal(client.calls.filter(call => call.resource === "prayer-records" && !call.method).length, 2);
});

test("road stops follow the path order, keep night items after midnight, and reflect saved status", async () => {
  const client = fakeClient();
  const worship = createDailyWorship({ getClient: () => client, storage: fakeStorage(riyadh), now, adhan });
  assert.deepEqual(worship.routeItems("ar"), []);
  worship.render("ar", context);
  await tick(); await tick();
  let stops = worship.routeItems("ar");
  assert.deepEqual(stops.map(stop => stop.key), schedule.KEYS);
  for (let i = 1; i < stops.length; i += 1) assert.ok(stops[i].minute >= stops[i - 1].minute);
  assert.equal(stops.find(stop => stop.key === "fajr").minute, 4 * 60 + 58);
  assert.ok(stops.find(stop => stop.key === "qiyam").minute >= 1440);
  assert.equal(stops.find(stop => stop.key === "isha").title, "العشاء");
  await worship.togglePart("fajr", "fard");
  stops = worship.routeItems("ar");
  assert.equal(stops.find(stop => stop.key === "fajr").status, "inProgress");
  assert.equal(stops.find(stop => stop.key === "dhuhr").status, "scheduled");
});
