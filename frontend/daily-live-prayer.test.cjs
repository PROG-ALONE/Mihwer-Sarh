"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createDailyLivePrayer } = require("./daily-live-prayer");

const now = Date.parse("2026-11-27T10:00:00Z");
const prefs = {
  prayer_city: "London", prayer_country: "United Kingdom", time_zone: "Europe/London",
  prayer_method: "3", asr_method: "hanafi", prayer_asr_adjustment: 5
};
const data = {
  date: "2026-11-27", timeZone: "Europe/London", fetchedAt: "2026-11-27T09:00:00Z",
  timings: [
    { name: "Fajr", time: "05:37", instant: Date.parse("2026-11-27T05:37:00Z") },
    { name: "Sunrise", time: "07:38", instant: Date.parse("2026-11-27T07:38:00Z") },
    { name: "Dhuhr", time: "11:48", instant: Date.parse("2026-11-27T11:48:00Z") }
  ]
};

test("daily prayer uses saved settings only after an explicit request and displays provider details", async () => {
  let calls = 0, passed;
  const controller = createDailyLivePrayer({
    getClient: () => ({ request: async () => [prefs] }),
    service: { clear() {}, async getDay(settings, options) { calls++; passed = { settings, options }; return { status: "live", data }; } },
    now: () => now
  });
  assert.equal(calls, 0);
  assert.match(controller.render("en"), /external AlAdhan/);
  await controller.fetchToday();
  assert.equal(calls, 1);
  assert.deepEqual(passed.settings.location, { type: "city", city: "London", country: "United Kingdom" });
  assert.equal(passed.settings.school, 1);
  assert.equal(passed.settings.adjustments.Asr, 5);
  assert.equal(passed.settings.adjustments.Fajr, 0);
  assert.match(controller.render("en"), /Next prayer: Dhuhr/);
  assert.match(controller.render("en"), /2026-11-27T09:00:00Z/);
  assert.match(controller.render("en"), /London/);
});

test("missing settings, network failures, stale data and midnight are visible", async () => {
  let row = null, failure = false, clock = now;
  const controller = createDailyLivePrayer({
    getClient: () => ({ request: async () => row ? [row] : [] }),
    service: { clear() {}, async getDay() { if (failure) throw new Error("offline"); return { status: "stale", error: "network", data }; } },
    now: () => clock
  });
  await controller.fetchToday();
  assert.match(controller.render("en"), /Set a city/);
  row = prefs;
  await controller.fetchToday();
  assert.match(controller.render("en"), /stale in-session cached result/);
  clock = Date.parse("2026-11-28T00:01:00Z");
  assert.match(controller.render("en"), /previous local date/);
  assert.match(controller.render("en"), /data-live-next hidden/);
  failure = true;
  await controller.fetchToday();
  assert.match(controller.render("en"), /Could not load matching/);
  assert.doesNotMatch(controller.render("en"), /London/);
});

test("the next prayer and local-date warning update without another provider request", async () => {
  let clock = now, requests = 0;
  const controller = createDailyLivePrayer({
    getClient: () => ({ request: async () => [prefs] }),
    service: { clear() {}, async getDay() { requests++; return { status: "live", data }; } },
    now: () => clock
  });
  await controller.fetchToday();
  const nodes = { "[data-live-date-alert]": {}, "[data-live-next]": {} };
  const container = { querySelector: key => nodes[key] };
  clock = Date.parse("2026-11-27T12:00:00Z");
  controller.updateTime(container, "en");
  assert.match(nodes["[data-live-next]"].textContent, /Today's times have ended/);
  clock = Date.parse("2026-11-28T00:01:00Z");
  controller.updateTime(container, "en");
  assert.equal(nodes["[data-live-date-alert]"].hidden, false);
  assert.equal(nodes["[data-live-next]"].hidden, true);
  assert.equal(requests, 1);
});

test("identity reset cancels pending requests and clears private city and cache", async () => {
  let release, cleared = 0;
  const pending = new Promise(resolve => { release = resolve; });
  const controller = createDailyLivePrayer({
    getClient: () => ({ request: () => pending }),
    service: { clear() { cleared++; }, async getDay() { throw new Error("must not send"); } },
    now: () => now
  });
  const request = controller.fetchToday();
  controller.reset();
  release([prefs]);
  await request;
  assert.equal(cleared, 1);
  assert.equal(controller.state.result, null);
  assert.equal(controller.state.loading, false);
  assert.doesNotMatch(controller.render("en"), /London/);
});

test("changing cities uses fresh preferences and never labels the old response as the new city", async () => {
  let row = { ...prefs }, rejectNewCity = false;
  const calls = [];
  const controller = createDailyLivePrayer({
    getClient: () => ({ request: async () => [{ ...row }] }),
    service: { clear() {}, async getDay(settings) {
      calls.push(settings.location.city);
      if (rejectNewCity) throw new Error("offline");
      return { status: "live", data };
    } },
    now: () => now
  });
  await controller.fetchToday();
  assert.match(controller.render("en"), /London/);
  row = { ...prefs, prayer_city: "Paris", prayer_country: "France" };
  rejectNewCity = true;
  await controller.fetchToday();
  assert.deepEqual(calls, ["London", "Paris"]);
  assert.match(controller.render("en"), /Could not load matching/);
  assert.doesNotMatch(controller.render("en"), /London|Paris/);
});
