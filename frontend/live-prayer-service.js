"use strict";

(function attachLivePrayerService(root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.MihwerLivePrayerService = api;
})(typeof globalThis !== "undefined" ? globalThis : this, root => {
  const { isDate } = root.MihwerDataValidation || require("./data-validation");
  const { zonedLocalToUtc, utcToZonedLocal } = root.MihwerTimeZone || require("./time-zone");
  const names = Object.freeze(["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"]);
  const tuningOrder = Object.freeze(["Imsak", "Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Sunset", "Isha", "Midnight"]);

  class PrayerServiceError extends Error {
    constructor(code, status = 0) {
      super(code);
      this.code = code;
      this.status = status;
    }
  }

  function validate(input) {
    if (!input || !isDate(input.date) || !Number.isInteger(input.method) || input.method < 0 || input.method > 99 ||
        ![0, 1].includes(input.school) || typeof input.timeZone !== "string" || !input.timeZone) {
      throw new PrayerServiceError("invalid_settings");
    }
    try { new Intl.DateTimeFormat("en", { timeZone: input.timeZone }); }
    catch { throw new PrayerServiceError("invalid_time_zone"); }
    const location = input.location;
    if (!location || !["coordinates", "city"].includes(location.type)) throw new PrayerServiceError("invalid_location");
    if (location.type === "coordinates") {
      if (!Number.isFinite(location.latitude) || Math.abs(location.latitude) > 90 ||
          !Number.isFinite(location.longitude) || Math.abs(location.longitude) > 180) throw new PrayerServiceError("invalid_location");
    } else if (typeof location.city !== "string" || !location.city.trim() || location.city.length > 100 ||
               typeof location.country !== "string" || !location.country.trim() || location.country.length > 100) {
      throw new PrayerServiceError("invalid_location");
    }
    const adjustments = input.adjustments ?? {};
    if (!adjustments || typeof adjustments !== "object" || Array.isArray(adjustments) ||
        Object.keys(adjustments).some(name => !names.includes(name)) ||
        Object.values(adjustments).some(value => !Number.isInteger(value) || Math.abs(value) > 120)) {
      throw new PrayerServiceError("invalid_adjustments");
    }
    return {
      date: input.date, method: input.method, school: input.school, timeZone: input.timeZone,
      location: location.type === "city"
        ? { type: "city", city: location.city.trim(), country: location.country.trim() }
        : { type: "coordinates", latitude: location.latitude, longitude: location.longitude },
      adjustments: Object.fromEntries(names.map(name => [name, adjustments[name] ?? 0]))
    };
  }

  function normalizeResponse(raw, input, fetchedAt) {
    const data = raw?.data;
    if (raw?.code !== 200 || !data || data.meta?.timezone !== input.timeZone ||
        data.date?.gregorian?.date !== input.date.split("-").reverse().join("-")) {
      throw new PrayerServiceError("invalid_provider_response");
    }
    const timings = names.map(name => {
      const time = data.timings?.[name];
      if (typeof time !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
        throw new PrayerServiceError("invalid_provider_response");
      }
      const iso = zonedLocalToUtc(`${input.date}T${time}`, input.timeZone);
      if (!iso) throw new PrayerServiceError("invalid_provider_time");
      return Object.freeze({ name, time, instant: Date.parse(iso) });
    });
    if (timings.some((item, index) => index > 0 && item.instant < timings[index - 1].instant)) {
      throw new PrayerServiceError("invalid_provider_time");
    }
    const hijri = data.date?.hijri;
    const hijriDate = hijri && typeof hijri.date === "string" && /^\d{2}-\d{2}-\d{4}$/.test(hijri.date)
      ? hijri.date : null;
    return Object.freeze({ date: input.date, timeZone: input.timeZone, timings: Object.freeze(timings), hijriDate, fetchedAt });
  }

  function createAladhanProvider({ fetchImpl = root.fetch, timeoutMs = 10000 } = {}) {
    if (typeof fetchImpl !== "function" || !Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new TypeError("invalid_provider_config");
    return Object.freeze({
      async getDay(input, { signal } = {}) {
        const settings = validate(input);
        const date = settings.date.split("-").reverse().join("-");
        const url = new URL(`https://api.aladhan.com/v1/${settings.location.type === "city" ? "timingsByCity" : "timings"}/${date}`);
        const params = { method: settings.method, school: settings.school,
          tune: tuningOrder.map(name => settings.adjustments[name] ?? 0).join(",") };
        if (settings.location.type === "city") Object.assign(params, { city: settings.location.city, country: settings.location.country });
        else Object.assign(params, { latitude: settings.location.latitude, longitude: settings.location.longitude });
        for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
        const controller = new AbortController();
        const abort = () => controller.abort();
        if (signal?.aborted) throw new PrayerServiceError("cancelled");
        signal?.addEventListener("abort", abort, { once: true });
        const timeout = setTimeout(abort, timeoutMs);
        try {
          let response;
          try { response = await fetchImpl(url.href, { signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer" }); }
          catch {
            if (signal?.aborted) throw new PrayerServiceError("cancelled");
            throw new PrayerServiceError(controller.signal.aborted ? "timeout" : "network");
          }
          if (!response.ok) throw new PrayerServiceError(response.status === 429 ? "rate_limited" : "provider_error", response.status);
          let body;
          try { body = await response.json(); }
          catch {
            if (signal?.aborted) throw new PrayerServiceError("cancelled");
            if (controller.signal.aborted) throw new PrayerServiceError("timeout");
            throw new PrayerServiceError("invalid_provider_response");
          }
          if (signal?.aborted) throw new PrayerServiceError("cancelled");
          if (controller.signal.aborted) throw new PrayerServiceError("timeout");
          return normalizeResponse(body, settings, new Date().toISOString());
        } finally {
          clearTimeout(timeout);
          signal?.removeEventListener("abort", abort);
        }
      }
    });
  }

  function createPrayerService({ provider, now = () => Date.now(), maxAgeMs = 6 * 60 * 60 * 1000 } = {}) {
    if (!provider || typeof provider.getDay !== "function" || !Number.isFinite(maxAgeMs) || maxAgeMs < 0) {
      throw new TypeError("invalid_service_config");
    }
    const cache = new Map();
    let generation = 0;
    return Object.freeze({
      async getDay(input, { signal, force = false } = {}) {
        const settings = validate(input);
        const key = JSON.stringify(settings);
        const entry = cache.get(key);
        const requestGeneration = generation;
        if (signal?.aborted) throw new PrayerServiceError("cancelled");
        if (!force && entry && now() - entry.savedAt >= 0 && now() - entry.savedAt < maxAgeMs) {
          return { data: entry.data, status: "cached", error: null };
        }
        try {
          const result = await provider.getDay(settings, { signal });
          if (signal?.aborted || generation !== requestGeneration) throw new PrayerServiceError("cancelled");
          cache.delete(key);
          cache.set(key, { data: result, savedAt: now() });
          if (cache.size > 32) cache.delete(cache.keys().next().value);
          return { data: result, status: "live", error: null };
        } catch (error) {
          if (generation !== requestGeneration || signal?.aborted) throw new PrayerServiceError("cancelled");
          if (error?.code === "cancelled") throw error;
          if (!entry || !(error instanceof PrayerServiceError) ||
              !["network", "timeout", "rate_limited", "provider_error"].includes(error.code)) throw error;
          return { data: entry.data, status: "stale", error: error.code };
        }
      },
      clear() { generation++; cache.clear(); }
    });
  }

  function prayerPosition(days, now = Date.now()) {
    if (!Array.isArray(days) || !Number.isFinite(now)) throw new TypeError("invalid_prayer_days");
    const all = days.flatMap(day => day.timings || []).filter(item => item.name !== "Sunrise")
      .sort((a, b) => a.instant - b.instant);
    const current = [...all].reverse().find(item => item.instant <= now) || null;
    const next = all.find(item => item.instant > now) || null;
    return { current, next, remainingMs: next ? next.instant - now : null };
  }

  function localDate(now, timeZone) {
    return utcToZonedLocal(new Date(now).toISOString(), timeZone).slice(0, 10);
  }

  return Object.freeze({ PrayerServiceError, createAladhanProvider, createPrayerService, prayerPosition, localDate });
});
