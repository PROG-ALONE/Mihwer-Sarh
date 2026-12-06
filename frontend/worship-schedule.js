"use strict";

(function attachWorshipSchedule(root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.MihwerWorshipSchedule = api;
})(typeof globalThis !== "undefined" ? globalThis : this, root => {
  const METHODS = ["UmmAlQura", "MuslimWorldLeague", "Egyptian", "Karachi", "Dubai", "Kuwait", "Qatar",
    "Singapore", "Turkey", "Tehran", "NorthAmerica", "MoonsightingCommittee"];
  const REGIONS = [
    ["Kuwait", 28.5, 30.2, 46.5, 48.6], ["Qatar", 24.4, 26.3, 50.7, 51.7], ["Dubai", 22.5, 26.2, 51.5, 56.5],
    ["UmmAlQura", 12, 32.3, 34.4, 60], ["Egypt", 21.9, 31.8, 24.6, 35.9], ["Turkey", 35.8, 42.2, 25.6, 45],
    ["Tehran", 25, 39.8, 44, 63.4], ["Karachi", 5, 37.2, 60.8, 92.8], ["Singapore", -11.1, 7.5, 94.9, 141.1],
    ["NorthAmerica", 14.5, 72, -170, -52]
  ];
  // Rak'ah targets: fard plus the confirmed sunnah (rawatib) before/after each prayer.
  const PRAYERS = {
    fajr: { fard: 2, before: 2, after: 0 }, dhuhr: { fard: 4, before: 4, after: 2 }, asr: { fard: 4, before: 0, after: 0 },
    maghrib: { fard: 3, before: 0, after: 2 }, isha: { fard: 4, before: 0, after: 2 }
  };
  const EXTRAS = {
    duha: { kind: "voluntary", target: 2, max: 8 }, witr: { kind: "voluntary", target: 3, max: 11 },
    qiyam: { kind: "voluntary", target: 2, max: 12 },
    adhkar_morning: { kind: "adhkar", target: 1, max: 1 }, adhkar_evening: { kind: "adhkar", target: 1, max: 1 }
  };
  const ORDER = ["fajr", "adhkar_morning", "duha", "dhuhr", "asr", "adhkar_evening", "maghrib", "isha", "witr", "qiyam"];
  const KEYS = Object.freeze([...ORDER]);

  function autoMethod(latitude, longitude) {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return "MuslimWorldLeague";
    const match = REGIONS.find(([, s, n, w, e]) => latitude >= s && latitude <= n && longitude >= w && longitude <= e);
    return match ? (match[0] === "Egypt" ? "Egyptian" : match[0]) : "MuslimWorldLeague";
  }

  function isRamadan(date) {
    try {
      const [y, m, d] = date.split("-").map(Number);
      const month = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { month: "numeric", timeZone: "UTC" })
        .format(new Date(Date.UTC(y, m - 1, d, 12)));
      return Number.parseInt(month, 10) === 9;
    } catch {
      return false;
    }
  }

  function shift(date, days) {
    const [y, m, d] = date.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
  }

  function buildSchedule({ date, timeZone, latitude, longitude, method = "auto", asr = "standard", adhan = root.adhan }) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "") || typeof timeZone !== "string" || !timeZone ||
        !Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
      return { error: "invalid_input" };
    }
    if (!adhan) return { error: "library_unavailable" };
    const methodKey = method === "auto" || !METHODS.includes(method) ? autoMethod(latitude, longitude) : method;
    const coordinates = new adhan.Coordinates(latitude, longitude);
    const calculate = day => {
      const params = adhan.CalculationMethod[methodKey]();
      params.madhab = asr === "hanafi" ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
      params.highLatitudeRule = adhan.HighLatitudeRule.recommended(coordinates);
      if (methodKey === "UmmAlQura" && isRamadan(day)) params.adjustments.isha = 30;
      const [y, m, d] = day.split("-").map(Number);
      return new adhan.PrayerTimes(coordinates, new Date(y, m - 1, d, 12), params);
    };
    let today, tomorrow, sunnah;
    try {
      today = calculate(date);
      tomorrow = calculate(shift(date, 1));
      sunnah = new adhan.SunnahTimes(today);
    } catch {
      return { error: "calculation_failed" };
    }
    const instants = {
      fajr: today.fajr, sunrise: today.sunrise, dhuhr: today.dhuhr, asr: today.asr, maghrib: today.maghrib,
      isha: today.isha, nextFajr: tomorrow.fajr, lastThird: sunnah.lastThirdOfTheNight
    };
    if (Object.values(instants).some(value => !(value instanceof Date) || !Number.isFinite(value.getTime()))) {
      return { error: "calculation_failed" };
    }
    const clock = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const at = value => value.getTime();
    const minute = 60_000;
    const windows = {
      fajr: [instants.fajr, instants.sunrise], adhkar_morning: [instants.fajr, new Date(at(instants.sunrise) + 15 * minute)],
      duha: [new Date(at(instants.sunrise) + 15 * minute), new Date(at(instants.dhuhr) - 10 * minute)],
      dhuhr: [instants.dhuhr, instants.asr], asr: [instants.asr, instants.maghrib],
      adhkar_evening: [instants.asr, instants.maghrib], maghrib: [instants.maghrib, instants.isha],
      isha: [instants.isha, instants.nextFajr], witr: [instants.isha, instants.nextFajr],
      qiyam: [instants.lastThird, instants.nextFajr]
    };
    const items = ORDER.map(key => {
      const [start, end] = windows[key];
      const prayer = PRAYERS[key];
      const extra = EXTRAS[key];
      return Object.freeze({
        key, kind: prayer ? "prayer" : extra.kind,
        start: at(start), end: at(end), time: clock.format(start), endTime: clock.format(end),
        targets: prayer ? { ...prayer } : { fard: extra.target, before: 0, after: 0 },
        max: prayer ? null : extra.max
      });
    });
    return { method: methodKey, ramadan: methodKey === "UmmAlQura" && isRamadan(date), items };
  }

  function progress(items, records) {
    const byKey = new Map((records || []).map(row => [row.prayer_key, row]));
    let done = 0, total = 0, adhkarDone = 0, adhkarTotal = 0, fardDone = 0, fardTotal = 0;
    for (const item of items || []) {
      const row = byKey.get(item.key);
      if (item.kind === "adhkar") {
        adhkarTotal += 1;
        if (row && row.fard_units >= 1) adhkarDone += 1;
        continue;
      }
      const target = item.targets.fard + item.targets.before + item.targets.after;
      const performed = row ? Math.min(row.fard_units, row.target_fard) + Math.min(row.before_units, row.target_before) +
        Math.min(row.after_units, row.target_after) : 0;
      total += target;
      done += Math.min(performed, target);
      if (item.kind === "prayer") {
        fardTotal += 1;
        if (row && row.fard_units >= row.target_fard && row.target_fard > 0) fardDone += 1;
      }
    }
    const capped = Math.min(done, total);
    return { rakahs: done, rakahTarget: total, ratio: total ? capped / total : 0, fardDone, fardTotal, adhkarDone, adhkarTotal };
  }

  return Object.freeze({ KEYS, METHODS, PRAYERS, EXTRAS, autoMethod, isRamadan, buildSchedule, progress });
});
