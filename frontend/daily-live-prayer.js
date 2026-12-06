"use strict";

(function attachDailyLivePrayer(root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.MihwerDailyLivePrayer = api;
})(typeof globalThis !== "undefined" ? globalThis : this, root => {
  const { localDate, prayerPosition } = root.MihwerLivePrayerService || require("./live-prayer-service");
  const names = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];
  const labels = {
    ar: {
      title: "مواقيت الصلاة من AlAdhan", privacy: "لجلب المواقيت ستُرسل المدينة والدولة وطريقة الحساب إلى خدمة AlAdhan الخارجية.",
      load: "جلب مواقيت اليوم", reload: "تحديث المواقيت", settings: "تعديل إعدادات الصلاة",
      loading: "جارٍ تحميل الإعدادات والمواقيت…", missing: "أكمل إعداد المدينة والدولة وطريقة الحساب أولاً.",
      error: "تعذر تحميل الإعدادات أو المواقيت المطابقة. تحقق من المنطقة الزمنية والاتصال ثم أعد المحاولة.",
      source: "المصدر: AlAdhan · آخر جلب", stale: "تعذر الاتصال؛ هذه نسخة قديمة محفوظة مؤقتًا في هذه الجلسة.",
      cached: "هذه نسخة محفوظة مؤقتًا في هذه الجلسة.", oldDate: "هذه مواقيت تاريخ سابق في المدينة، وليست مواقيت اليوم.",
      next: "الصلاة القادمة", noNext: "انتهت مواقيت اليوم؛ لم تُجلب مواقيت الغد.",
      note: "قارن طريقة الحساب بمواقيت مسجدك المحلي.", prayers: ["الفجر", "الشروق", "الظهر", "العصر", "المغرب", "العشاء"]
    },
    en: {
      title: "Prayer times from AlAdhan", privacy: "Fetching sends your city, country and calculation settings to the external AlAdhan service.",
      load: "Fetch today's times", reload: "Refresh times", settings: "Edit prayer settings",
      loading: "Loading settings and prayer times…", missing: "Set a city, country and calculation method first.",
      error: "Could not load matching settings or prayer times. Check your time zone and connection and retry.",
      source: "Source: AlAdhan · fetched", stale: "Connection failed; this is a stale in-session cached result.",
      cached: "This result is cached in this session.", oldDate: "These times are for a previous local date, not today.",
      next: "Next prayer", noNext: "Today's times have ended; tomorrow's times have not been fetched.",
      note: "Compare the calculation method with your local mosque.", prayers: ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"]
    }
  };
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  function createDailyLivePrayer({ getClient, service, notify = () => {}, now = () => Date.now() }) {
    if (typeof getClient !== "function" || !service || typeof service.getDay !== "function" || typeof service.clear !== "function") {
      throw new TypeError("invalid_daily_prayer_config");
    }
    const state = { loading: false, error: "", result: null, city: "", country: "" };
    let generation = 0;
    let controller = null;
    function reset() {
      generation++;
      controller?.abort();
      controller = null;
      service.clear();
      Object.assign(state, { loading: false, error: "", result: null, city: "", country: "" });
    }
    async function fetchToday() {
      if (state.loading) return;
      const current = ++generation;
      controller?.abort();
      controller = new AbortController();
      Object.assign(state, { loading: true, error: "", result: null, city: "", country: "" });
      notify();
      try {
        const rows = await getClient().request("user-preferences", { query: { limit: 1 }, signal: controller.signal });
        if (current !== generation) return;
        if (!Array.isArray(rows) || rows.length > 1) throw new Error("invalid_preferences_response");
        const row = rows[0];
        if (!row?.prayer_city || !row.prayer_country || !/^\d{1,2}$/.test(row.prayer_method || "") ||
            !["standard", "hanafi"].includes(row.asr_method) || !row.time_zone) {
          state.error = "missing";
          return;
        }
        const result = await service.getDay({
          date: localDate(now(), row.time_zone), timeZone: row.time_zone,
          method: Number(row.prayer_method), school: row.asr_method === "hanafi" ? 1 : 0,
          location: { type: "city", city: row.prayer_city, country: row.prayer_country },
          adjustments: Object.fromEntries(names.map(name => [name, row[`prayer_${name.toLowerCase()}_adjustment`] ?? 0]))
        }, { signal: controller.signal, force: true });
        if (current !== generation) return;
        state.result = result;
        state.city = row.prayer_city;
        state.country = row.prayer_country;
      } catch {
        if (current === generation) state.error = "error";
      } finally {
        if (current === generation) { state.loading = false; notify(); }
      }
    }
    function render(language = "ar") {
      const t = labels[language] || labels.ar;
      const result = state.result;
      let content = "";
      if (state.loading) content = `<p role="status">${escape(t.loading)}</p>`;
      else if (state.error) content = `<p role="alert">${escape(t[state.error])}</p>`;
      else if (result) {
        const data = result.data;
        const old = data.date !== localDate(now(), data.timeZone);
        const next = old ? null : prayerPosition([data], now()).next;
        const nextText = next ? `${t.next}: ${t.prayers[names.indexOf(next.name)] || next.name} · ${next.time}` : t.noNext;
        content = `<p>${escape(state.city)} · ${escape(state.country)} · <bdi>${escape(data.timeZone)}</bdi></p>
          <p>${escape(t.source)} <time>${escape(data.fetchedAt)}</time> · <bdi>${escape(data.date)}</bdi></p>
          <p role="status" data-live-date-alert ${old ? "" : "hidden"}>${escape(t.oldDate)}</p>
          ${result.status === "stale" ? `<p role="status">${escape(t.stale)}</p>` : result.status === "cached" ? `<p role="status">${escape(t.cached)}</p>` : ""}
          <p data-live-next ${old ? "hidden" : ""}>${escape(nextText)}</p><ul>${data.timings.map(item => `<li>${escape(t.prayers[names.indexOf(item.name)] || item.name)} · <bdi>${escape(item.time)}</bdi></li>`).join("")}</ul>`;
      }
      return `<section class="panel daily-live-prayer" data-daily-live-prayer-panel aria-labelledby="daily-live-prayer-title"><h2 id="daily-live-prayer-title">${escape(t.title)}</h2>
        <p>${escape(t.privacy)}</p><p class="muted">${escape(t.note)}</p>${content}
        <div class="options"><button type="button" class="secondary" data-daily-live-prayer ${state.loading ? "disabled" : ""}>${escape(result ? t.reload : t.load)}</button>
        <button type="button" class="secondary" data-screen="settings" ${state.loading ? "disabled" : ""}>${escape(t.settings)}</button></div></section>`;
    }
    function updateTime(container, language = "ar") {
      if (!state.result || !container) return;
      const t = labels[language] || labels.ar;
      const data = state.result.data;
      const old = data.date !== localDate(now(), data.timeZone);
      const alert = container.querySelector("[data-live-date-alert]");
      const nextNode = container.querySelector("[data-live-next]");
      if (!alert || !nextNode) return;
      alert.hidden = !old;
      nextNode.hidden = old;
      if (!old) {
        const next = prayerPosition([data], now()).next;
        nextNode.textContent = next ? `${t.next}: ${t.prayers[names.indexOf(next.name)] || next.name} · ${next.time}` : t.noNext;
      }
    }
    return Object.freeze({ state, fetchToday, reset, render, updateTime });
  }
  return Object.freeze({ createDailyLivePrayer });
});
