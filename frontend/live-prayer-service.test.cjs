"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { PrayerServiceError, createAladhanProvider, createPrayerService, prayerPosition, localDate } = require("./live-prayer-service");

const settings = {
  date: "2026-03-08", timeZone: "America/New_York", method: 3, school: 0,
  location: { type: "city", city: "New York", country: "United States" }, adjustments: {}
};

function response(date = settings.date, zone = settings.timeZone) {
  return { code: 200, data: {
    timings: { Fajr: "05:10", Sunrise: "06:20", Dhuhr: "12:10", Asr: "15:30", Maghrib: "18:05", Isha: "19:20" },
    date: { gregorian: { date: date.split("-").reverse().join("-") }, hijri: { date: "19-09-1447" } },
    meta: { timezone: zone }
  } };
}
const ok = value => ({ ok: true, status: 200, json: async () => value });

test("AlAdhan requests the selected city, method, school and independent adjustment slots", async () => {
  const calls = [];
  const provider = createAladhanProvider({ fetchImpl: async (url, options) => {
    calls.push({ url: new URL(url), options }); return ok(response());
  } });
  const result = await provider.getDay({ ...settings, adjustments: { Asr: 5 } });
  assert.equal(calls[0].url.pathname, "/v1/timingsByCity/08-03-2026");
  assert.equal(calls[0].url.searchParams.get("city"), "New York");
  assert.equal(calls[0].url.searchParams.get("method"), "3");
  assert.equal(calls[0].url.searchParams.get("school"), "0");
  assert.equal(calls[0].url.searchParams.has("timezonestring"), false);
  assert.equal(calls[0].url.searchParams.get("tune"), "0,0,0,0,5,0,0,0,0");
  assert.equal(calls[0].options.credentials, "omit");
  assert.equal(calls[0].options.referrerPolicy, "no-referrer");
  assert.equal(new Date(result.timings[0].instant).toISOString(), "2026-03-08T09:10:00.000Z");
  assert.equal(result.hijriDate, "19-09-1447");
});

test("coordinates and changed method produce distinct requests, while invalid settings never call the provider", async () => {
  const calls = [];
  const provider = createAladhanProvider({ fetchImpl: async url => { calls.push(new URL(url)); return ok(response()); } });
  await provider.getDay({ ...settings, method: 5, school: 1, location: { type: "coordinates", latitude: 40.7, longitude: -74 } });
  assert.equal(calls[0].pathname, "/v1/timings/08-03-2026");
  assert.equal(calls[0].searchParams.get("latitude"), "40.7");
  assert.equal(calls[0].searchParams.get("method"), "5");
  await assert.rejects(provider.getDay({ ...settings, adjustments: { Fajr: 121 } }), { code: "invalid_adjustments" });
  await assert.rejects(provider.getDay({ ...settings, timeZone: "not-a-zone" }), { code: "invalid_time_zone" });
  assert.equal(calls.length, 1);
});

test("provider rejects wrong date, wrong zone, malformed times and rate limits", async () => {
  for (const body of [response("2026-03-09"), response(settings.date, "UTC"),
    { ...response(), data: { ...response().data, timings: { ...response().data.timings, Fajr: "25:00" } } }]) {
    const provider = createAladhanProvider({ fetchImpl: async () => ok(body) });
    await assert.rejects(provider.getDay(settings), { code: "invalid_provider_response" });
  }
  const provider = createAladhanProvider({ fetchImpl: async () => ({ ok: false, status: 429 }) });
  await assert.rejects(provider.getDay(settings), { code: "rate_limited", status: 429 });
});

test("cache retains only matching settings and labels offline and rate-limited data stale", async () => {
  let time = 0, calls = 0, failure = null;
  const data = { date: settings.date, timings: [], fetchedAt: "2026-03-08T00:00:00.000Z" };
  const service = createPrayerService({ now: () => time, maxAgeMs: 100, provider: {
    async getDay() { calls++; if (failure) throw new PrayerServiceError(failure); return data; }
  } });
  assert.equal((await service.getDay(settings)).status, "live");
  assert.equal((await service.getDay(settings)).status, "cached");
  assert.equal(calls, 1);
  time = 101;
  failure = "network";
  assert.deepEqual(await service.getDay(settings), { data, status: "stale", error: "network" });
  failure = "rate_limited";
  assert.equal((await service.getDay(settings)).error, "rate_limited");
  await assert.rejects(service.getDay({ ...settings, location: { type: "city", city: "London", country: "UK" } }), { code: "rate_limited" });
  failure = "invalid_provider_response";
  await assert.rejects(service.getDay(settings), { code: "invalid_provider_response" });
  service.clear();
  failure = "network";
  await assert.rejects(service.getDay(settings), { code: "network" });
});

test("city-local midnight and next prayer use instants, skip sunrise and require tomorrow data after Isha", () => {
  assert.equal(localDate(Date.parse("2026-03-08T04:59:00Z"), "America/New_York"), "2026-03-07");
  assert.equal(localDate(Date.parse("2026-03-08T05:00:00Z"), "America/New_York"), "2026-03-08");
  const times = [
    { name: "Fajr", instant: 1000 }, { name: "Sunrise", instant: 2000 }, { name: "Dhuhr", instant: 3000 },
    { name: "Isha", instant: 4000 }
  ];
  assert.deepEqual(prayerPosition([{ timings: times }], 1500), {
    current: times[0], next: times[2], remainingMs: 1500
  });
  assert.equal(prayerPosition([{ timings: times }], 4000).next, null);
  assert.equal(prayerPosition([{ timings: times }, { timings: [{ name: "Fajr", instant: 5000 }] }], 4000).remainingMs, 1000);
});

test("clearing an account prevents in-flight results from repopulating the cache", async () => {
  let release;
  const service = createPrayerService({ provider: {
    getDay: () => new Promise(resolve => { release = resolve; })
  } });
  const pending = service.getDay(settings);
  service.clear();
  release({ date: settings.date, timings: [] });
  await assert.rejects(pending, { code: "cancelled" });
});

test("timeouts and cancellation are explicit and never mistaken for a provider response", async () => {
  const fetchImpl = (_, options) => new Promise((resolve, reject) => {
    options.signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });
  const provider = createAladhanProvider({ fetchImpl, timeoutMs: 10 });
  await assert.rejects(provider.getDay(settings), { code: "timeout" });
  const abort = new AbortController();
  const pending = provider.getDay(settings, { signal: abort.signal });
  abort.abort();
  await assert.rejects(pending, { code: "cancelled" });
});
