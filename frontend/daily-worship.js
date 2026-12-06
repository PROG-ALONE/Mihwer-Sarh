"use strict";

(function attachDailyWorship(root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.MihwerDailyWorship = api;
})(typeof globalThis !== "undefined" ? globalThis : this, root => {
  const schedule = root.MihwerWorshipSchedule || require("./worship-schedule");
  const STORAGE_KEY = "mihwer.worship.settings.v1";
  const labels = {
    ar: {
      title: "عباداتي اليوم", names: {
        fajr: "الفجر", adhkar_morning: "أذكار الصباح", duha: "صلاة الضحى", dhuhr: "الظهر", asr: "العصر",
        adhkar_evening: "أذكار المساء", maghrib: "المغرب", isha: "العشاء", witr: "الشفع والوتر", qiyam: "قيام الليل"
      },
      fard: "الفرض", before: "السنة القبلية", after: "السنة البعدية", rakah: "ركعات", done: "تمّ", notDone: "لم يتم",
      locating: "جارٍ تحديد موقعك لحساب المواقيت…", locate: "تحديد موقعي تلقائيًا", relocate: "تحديث الموقع",
      denied: "لم يُسمح بالوصول إلى الموقع. اسمح للمتصفح بالموقع ثم اضغط «تحديد موقعي تلقائيًا».",
      unavailable: "تعذر تحديد الموقع من هذا الجهاز. أعد المحاولة.",
      locationNote: "الموقع يُحفظ على هذا الجهاز فقط ويُستخدم لحساب المواقيت محليًا دون إرساله لأي خدمة.",
      method: "طريقة الحساب", auto: "تلقائي حسب الموقع", asr: "مذهب العصر", standard: "الجمهور", hanafi: "حنفي",
      methods: {
        UmmAlQura: "أم القرى", MuslimWorldLeague: "رابطة العالم الإسلامي", Egyptian: "الهيئة المصرية", Karachi: "كراتشي",
        Dubai: "دبي", Kuwait: "الكويت", Qatar: "قطر", Singapore: "سنغافورة", Turkey: "تركيا", Tehran: "طهران",
        NorthAmerica: "أمريكا الشمالية", MoonsightingCommittee: "لجنة رؤية الهلال"
      },
      ramadan: "رمضان: العشاء بعد المغرب بساعتين (أم القرى).",
      summaryFard: "الفروض", summaryRakah: "الركعات", summaryAdhkar: "الأذكار",
      consentTitle: "حفظ سجل العبادات", consent: "تفعيل حفظ سجل عباداتي (خاص بحسابي)",
      consentNote: "سجل الصلاة بيانات خاصة؛ لن يُحفظ إلا بعد موافقتك، ويمكنك حذفه من الإعدادات.",
      loading: "جارٍ تحميل سجل العبادات…", loadError: "تعذر تحميل سجل العبادات. أعد المحاولة.", retry: "إعادة المحاولة",
      saveError: "تعذر حفظ التسجيل. لم يتغير شيء.", conflict: "تغيّر السجل في مكان آخر؛ أُعيد تحميله.",
      now: "الآن", next: "التالي", window: "الوقت", from: "من", to: "إلى", calcError: "تعذر حساب المواقيت لهذا الموقع.",
      prefMissing: "تعذر قراءة إعداداتك."
    },
    en: {
      title: "My worship today", names: {
        fajr: "Fajr", adhkar_morning: "Morning adhkar", duha: "Duha prayer", dhuhr: "Dhuhr", asr: "Asr",
        adhkar_evening: "Evening adhkar", maghrib: "Maghrib", isha: "Isha", witr: "Shaf' & Witr", qiyam: "Night prayer"
      },
      fard: "Fard", before: "Sunnah before", after: "Sunnah after", rakah: "rak'ahs", done: "Done", notDone: "Not done",
      locating: "Locating you to calculate prayer times…", locate: "Detect my location", relocate: "Update location",
      denied: "Location access was not allowed. Allow location in the browser, then press “Detect my location”.",
      unavailable: "Could not determine the location on this device. Try again.",
      locationNote: "Your location is stored on this device only and prayer times are calculated locally.",
      method: "Calculation method", auto: "Automatic by location", asr: "Asr method", standard: "Majority", hanafi: "Hanafi",
      methods: {
        UmmAlQura: "Umm al-Qura", MuslimWorldLeague: "Muslim World League", Egyptian: "Egyptian", Karachi: "Karachi",
        Dubai: "Dubai", Kuwait: "Kuwait", Qatar: "Qatar", Singapore: "Singapore", Turkey: "Turkey", Tehran: "Tehran",
        NorthAmerica: "North America", MoonsightingCommittee: "Moonsighting Committee"
      },
      ramadan: "Ramadan: Isha two hours after Maghrib (Umm al-Qura).",
      summaryFard: "Fard prayers", summaryRakah: "Rak'ahs", summaryAdhkar: "Adhkar",
      consentTitle: "Save worship log", consent: "Enable saving my worship log (private)",
      consentNote: "Prayer logs are private data; nothing is saved until you consent, and you can delete it in settings.",
      loading: "Loading worship log…", loadError: "Could not load the worship log. Try again.", retry: "Retry",
      saveError: "Could not save. Nothing changed.", conflict: "The record changed elsewhere; it was reloaded.",
      now: "Now", next: "Next", window: "Time", from: "from", to: "to", calcError: "Could not calculate prayer times for this location.",
      prefMissing: "Could not read your settings."
    }
  };
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  function readSettings(storage) {
    try {
      const value = JSON.parse(storage?.getItem(STORAGE_KEY) || "null");
      if (!value || !Number.isFinite(value.latitude) || !Number.isFinite(value.longitude)) return null;
      return {
        latitude: value.latitude, longitude: value.longitude,
        method: value.method === "auto" || schedule.METHODS.includes(value.method) ? value.method : "auto",
        asr: value.asr === "hanafi" ? "hanafi" : "standard"
      };
    } catch {
      return null;
    }
  }

  function createDailyWorship({
    getClient, notify = () => {}, storage = root.localStorage, geolocation = root.navigator?.geolocation,
    now = () => Date.now(), adhan = root.adhan
  }) {
    if (typeof getClient !== "function") throw new TypeError("invalid_daily_worship_config");
    const state = {
      settings: readSettings(storage), locationStatus: "idle",
      context: null, status: "idle", consent: null, preferences: null, records: [], saving: null, error: ""
    };
    let generation = 0;
    let controller = null;
    let autoLocateTried = false;
    let readOnly = false;

    function persist() {
      try { storage?.setItem(STORAGE_KEY, JSON.stringify(state.settings)); } catch { /* storage may be unavailable */ }
    }

    function currentSchedule() {
      if (!state.settings || !state.context) return null;
      return schedule.buildSchedule({ ...state.settings, date: state.context.date, timeZone: state.context.timeZone, adhan });
    }

    function publishToRoad() {
      const result = currentSchedule();
      if (state.settings && result && !result.error && typeof root.MihwerApplyAutoPrayerSettings === "function") {
        root.MihwerApplyAutoPrayerSettings({
          latitude: state.settings.latitude, longitude: state.settings.longitude, method: result.method, asr: state.settings.asr
        });
      }
    }

    function locate() {
      if (!geolocation?.getCurrentPosition) {
        state.locationStatus = "unavailable";
        notify();
        return;
      }
      state.locationStatus = "locating";
      notify();
      geolocation.getCurrentPosition(position => {
        const latitude = Math.round(position.coords.latitude * 1000) / 1000;
        const longitude = Math.round(position.coords.longitude * 1000) / 1000;
        state.settings = { method: "auto", asr: "standard", ...(state.settings || {}), latitude, longitude };
        state.locationStatus = "ready";
        persist();
        publishToRoad();
        notify();
      }, error => {
        state.locationStatus = error?.code === 1 ? "denied" : "unavailable";
        notify();
      }, { enableHighAccuracy: false, timeout: 15_000, maximumAge: 6 * 3_600_000 });
    }

    async function load() {
      const context = state.context;
      if (!context) return;
      const current = ++generation;
      controller?.abort();
      controller = new AbortController();
      Object.assign(state, { status: "loading", error: "" });
      notify();
      try {
        const rows = await getClient().request("user-preferences", { query: { limit: 1 }, signal: controller.signal });
        if (current !== generation) return;
        if (!Array.isArray(rows) || rows.length !== 1) throw new Error("prefMissing");
        state.preferences = rows[0];
        state.consent = Boolean(rows[0].prayer_recording_consent_at);
        let records = [];
        if (state.consent) {
          records = await getClient().request("prayer-records", {
            query: { journey_id: context.journeyId, range_from: context.date, range_to: context.date, limit: 100 },
            signal: controller.signal
          });
          if (current !== generation) return;
          if (!Array.isArray(records)) throw new Error("invalid_records");
        }
        state.records = records.filter(row => row.local_date === context.date);
        state.status = "ready";
      } catch (error) {
        if (current !== generation) return;
        state.status = "error";
        state.records = [];
        state.error = error?.message === "prefMissing" ? "prefMissing" : "loadError";
      } finally {
        if (current === generation) notify();
      }
    }

    function sync(context) {
      if (!context?.journeyId || !context.date || !context.timeZone) return;
      const key = `${context.journeyId}|${context.date}|${context.timeZone}`;
      const previous = state.context;
      if (!previous || `${previous.journeyId}|${previous.date}|${previous.timeZone}` !== key) {
        state.context = { journeyId: context.journeyId, date: context.date, timeZone: context.timeZone };
        state.records = [];
        queueMicrotask(load);
        if (state.settings) queueMicrotask(publishToRoad);
      }
      if (!state.settings && !autoLocateTried && state.locationStatus === "idle") {
        autoLocateTried = true;
        queueMicrotask(locate);
      }
    }

    function reset() {
      generation++;
      controller?.abort();
      controller = null;
      readOnly = false;
      Object.assign(state, { context: null, status: "idle", consent: null, preferences: null, records: [], saving: null, error: "" });
    }

    function recordFor(key) {
      return state.records.find(row => row.prayer_key === key) || null;
    }

    async function write(key, changes) {
      if (readOnly || state.saving || state.status !== "ready" || !state.consent || !state.context) return;
      const context = state.context;
      const existing = recordFor(key);
      const current = generation;
      state.saving = key;
      state.error = "";
      notify();
      try {
        let data;
        if (existing) {
          data = await getClient().request("prayer-records", {
            method: "PATCH", query: { id: existing.id }, expectedVersion: existing.version, body: changes
          });
        } else {
          data = await getClient().request("prayer-records", {
            method: "POST",
            body: { journey_id: context.journeyId, local_date: context.date, time_zone: context.timeZone, prayer_key: key, ...changes }
          });
        }
        if (current !== generation) return;
        const row = Array.isArray(data) ? data[0] : data;
        if (row?.id && row.prayer_key === key && row.local_date === context.date) {
          state.records = [...state.records.filter(item => item.prayer_key !== key), row];
        } else {
          state.saving = null;
          await load();
          return;
        }
      } catch (error) {
        if (current !== generation) return;
        state.error = error?.code === "version_conflict" || error?.status === 409 ? "conflict" : "saveError";
        if (state.error === "conflict") {
          state.saving = null;
          await load();
          state.error = "conflict";
          notify();
          return;
        }
      } finally {
        if (current === generation && state.saving === key) {
          state.saving = null;
          notify();
        }
      }
    }

    function togglePart(key, part) {
      const targets = schedule.PRAYERS[key];
      if (!targets || !["fard", "before", "after"].includes(part) || !targets[part]) return;
      const row = recordFor(key);
      const field = `${part}_units`;
      const done = row ? row[field] >= row[`target_${part}`] && row[`target_${part}`] > 0 : false;
      const changes = row ? {} : {
        target_fard: targets.fard, target_before: targets.before, target_after: targets.after,
        fard_units: 0, before_units: 0, after_units: 0
      };
      changes[field] = done ? 0 : (row ? row[`target_${part}`] || targets[part] : targets[part]);
      if (row && !row[`target_${part}`]) changes[`target_${part}`] = targets[part];
      return write(key, changes);
    }

    function setUnits(key, value) {
      const extra = schedule.EXTRAS[key];
      const units = Number(value);
      if (!extra || !Number.isInteger(units) || units < 0 || units > extra.max) return;
      return write(key, { fard_units: units, target_fard: Math.max(extra.target, units), before_units: 0, after_units: 0,
        target_before: 0, target_after: 0 });
    }

    async function giveConsent() {
      const row = state.preferences;
      if (readOnly || !row || state.saving) return;
      state.saving = "consent";
      notify();
      try {
        await getClient().request("user-preferences", {
          method: "PATCH", expectedVersion: row.version, body: { prayer_recording_consent_at: new Date(now()).toISOString() }
        });
        state.saving = null;
        await load();
      } catch {
        state.saving = null;
        state.error = "saveError";
        notify();
      }
    }

    function setMethod(value) {
      if (!state.settings || !(value === "auto" || schedule.METHODS.includes(value))) return;
      state.settings = { ...state.settings, method: value };
      persist();
      publishToRoad();
      notify();
    }

    function setAsr(value) {
      if (!state.settings || !["standard", "hanafi"].includes(value)) return;
      state.settings = { ...state.settings, asr: value };
      persist();
      publishToRoad();
      notify();
    }

    function statusFor(date, key) {
      if (!state.context || state.context.date !== date || state.status !== "ready") return null;
      const row = recordFor(key);
      if (!row) return "scheduled";
      const total = row.target_fard + row.target_before + row.target_after;
      const done = row.fard_units + row.before_units + row.after_units;
      return total && done >= total ? "completed" : done ? "inProgress" : "scheduled";
    }

    function render(language = "ar", context, options = {}) {
      readOnly = options.readOnly === true;
      if (context) sync(context);
      const t = labels[language] || labels.ar;
      const result = currentSchedule();
      const disabled = readOnly || state.saving || state.status !== "ready" || !state.consent ? "disabled" : "";
      let location = "";
      if (!state.settings) {
        const message = state.locationStatus === "locating" ? t.locating : state.locationStatus === "denied" ? t.denied :
          state.locationStatus === "unavailable" ? t.unavailable : t.locating;
        location = `<p role="status">${escape(message)}</p>
          <button type="button" class="primary" data-worship-locate ${state.locationStatus === "locating" ? "disabled" : ""}>${escape(t.locate)}</button>`;
      } else {
        const methodOptions = ["auto", ...schedule.METHODS].map(value =>
          `<option value="${value}" ${state.settings.method === value ? "selected" : ""}>${escape(value === "auto"
            ? `${t.auto}${result?.method ? ` (${t.methods[result.method]})` : ""}` : t.methods[value])}</option>`).join("");
        location = `<div class="options worship-settings">
          <label class="field">${escape(t.method)}<select data-worship-method>${methodOptions}</select></label>
          <label class="field">${escape(t.asr)}<select data-worship-asr>
            <option value="standard" ${state.settings.asr === "standard" ? "selected" : ""}>${escape(t.standard)}</option>
            <option value="hanafi" ${state.settings.asr === "hanafi" ? "selected" : ""}>${escape(t.hanafi)}</option></select></label>
          <button type="button" class="secondary" data-worship-locate ${state.locationStatus === "locating" ? "disabled" : ""}>${escape(t.relocate)}</button></div>
          <p class="muted">${escape(t.locationNote)}</p>${result?.ramadan ? `<p class="muted">${escape(t.ramadan)}</p>` : ""}`;
      }
      let body = "";
      if (state.status === "loading" || state.status === "idle") body = `<p role="status">${escape(t.loading)}</p>`;
      else if (state.status === "error") {
        body = `<p role="alert">${escape(t[state.error] || t.loadError)}</p><button type="button" class="secondary" data-worship-retry>${escape(t.retry)}</button>`;
      } else if (!state.consent) {
        body = `<div class="worship-consent"><h3>${escape(t.consentTitle)}</h3><p>${escape(t.consentNote)}</p>
          <button type="button" class="primary" data-worship-consent ${readOnly || state.saving ? "disabled" : ""}>${escape(t.consent)}</button></div>`;
      }
      let list = "";
      if (result?.error) list = `<p role="alert">${escape(t.calcError)}</p>`;
      else if (result) {
        const instant = now();
        const isToday = state.context && new Intl.DateTimeFormat("en-CA", { timeZone: state.context.timeZone }).format(new Date(instant)) === state.context.date;
        const nextItem = isToday ? result.items.find(item => item.start > instant) : null;
        const summary = schedule.progress(result.items, state.records);
        const percent = Math.round(summary.ratio * 100);
        list = `${state.status === "ready" && state.consent ? `<div class="worship-summary" role="status">
            <span>${escape(t.summaryFard)}: <bdi>${summary.fardDone}/${summary.fardTotal}</bdi></span>
            <span>${escape(t.summaryRakah)}: <bdi>${summary.rakahs}/${summary.rakahTarget}</bdi> (<bdi>${percent}%</bdi>)</span>
            <span>${escape(t.summaryAdhkar)}: <bdi>${summary.adhkarDone}/${summary.adhkarTotal}</bdi></span>
            <progress max="100" value="${percent}" aria-label="${escape(t.summaryRakah)}"></progress></div>` : ""}
          <ol class="worship-path">${result.items.map(item => {
            const row = recordFor(item.key);
            const active = isToday && item.start <= instant && instant < item.end;
            const badge = active ? `<span class="worship-badge now">${escape(t.now)}</span>` :
              nextItem?.key === item.key ? `<span class="worship-badge next">${escape(t.next)}</span>` : "";
            let controls = "";
            if (item.kind === "prayer") {
              controls = ["before", "fard", "after"].filter(part => item.targets[part]).map(part => {
                const target = row ? row[`target_${part}`] || item.targets[part] : item.targets[part];
                const done = row ? row[`${part}_units`] >= target && target > 0 : false;
                return `<button type="button" class="worship-chip ${done ? "done" : ""}" aria-pressed="${done}" data-worship-part="${item.key}:${part}" ${disabled}>${done ? "✓ " : ""}${escape(t[part])} · <bdi>${target}</bdi> ${escape(t.rakah)}</button>`;
              }).join("");
            } else if (item.kind === "adhkar") {
              const done = Boolean(row && row.fard_units >= 1);
              controls = `<button type="button" class="worship-chip ${done ? "done" : ""}" aria-pressed="${done}" data-worship-adhkar="${item.key}" ${disabled}>${escape(done ? `✓ ${t.done}` : t.notDone)}</button>`;
            } else {
              const units = row ? row.fard_units : 0;
              controls = `<label class="field worship-units">${escape(t.rakah)}<select data-worship-units="${item.key}" ${disabled}>${
                Array.from({ length: item.max + 1 }, (_, n) => `<option value="${n}" ${n === units ? "selected" : ""}>${n}</option>`).join("")
              }</select></label>`;
            }
            return `<li class="worship-item worship-${item.kind}${active ? " active" : ""}" data-worship-item="${item.key}">
              <div class="worship-head"><strong>${escape(t.names[item.key])}</strong> ${badge}
              <span class="muted">${escape(t.window)}: ${escape(t.from)} <bdi dir="ltr">${escape(item.time)}</bdi> ${escape(t.to)} <bdi dir="ltr">${escape(item.endTime)}</bdi></span></div>
              <div class="options">${controls}</div></li>`;
          }).join("")}</ol>`;
      }
      const notice = state.status === "ready" && state.error ? `<p role="alert">${escape(t[state.error] || t.saveError)}</p>` : "";
      return `<section class="panel daily-worship" data-daily-worship-panel aria-labelledby="daily-worship-title">
        <h2 id="daily-worship-title">${escape(t.title)}</h2>${location}${notice}${body}${list}</section>`;
    }

    function handleClick(target) {
      const element = target?.closest?.("[data-worship-locate],[data-worship-consent],[data-worship-part],[data-worship-adhkar],[data-worship-retry]");
      if (!element) return false;
      if (element.matches("[data-worship-locate]")) locate();
      else if (element.matches("[data-worship-consent]")) giveConsent();
      else if (element.matches("[data-worship-retry]")) load();
      else if (element.matches("[data-worship-adhkar]")) {
        const key = element.dataset.worshipAdhkar;
        if (!schedule.EXTRAS[key] || schedule.EXTRAS[key].kind !== "adhkar") return true;
        const row = recordFor(key);
        write(key, { fard_units: row?.fard_units >= 1 ? 0 : 1, target_fard: 1, before_units: 0, after_units: 0, target_before: 0, target_after: 0 });
      } else {
        const [key, part] = String(element.dataset.worshipPart).split(":");
        togglePart(key, part);
      }
      return true;
    }

    function handleChange(target) {
      if (target?.matches?.("[data-worship-units]")) setUnits(target.dataset.worshipUnits, target.value);
      else if (target?.matches?.("[data-worship-method]")) setMethod(target.value);
      else if (target?.matches?.("[data-worship-asr]")) setAsr(target.value);
      else return false;
      return true;
    }

    // Road stops for the original journey view; night items after midnight move past 24:00 to keep path order.
    function routeItems(language = "ar") {
      const result = currentSchedule();
      if (!result || result.error || !state.context) return [];
      const t = labels[language] || labels.ar;
      let previous = -1;
      return result.items.map(item => {
        const [hours, minutes] = String(item.time).split(":").map(Number);
        let minute = hours * 60 + minutes;
        if (minute < previous) minute += 1440;
        previous = minute;
        return {
          key: item.key, kind: item.kind, title: t.names[item.key], time: item.time, endTime: item.endTime,
          minute, status: statusFor(state.context.date, item.key) || "scheduled"
        };
      });
    }

    return Object.freeze({ state, sync, load, locate, reset, render, routeItems, handleClick, handleChange, togglePart, setUnits, giveConsent, statusFor });
  }

  return Object.freeze({ createDailyWorship, STORAGE_KEY });
});
