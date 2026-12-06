"use strict";

(function attachDevelopmentMode(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root?.document) root.MihwarDevelopmentMode = Object.freeze({
    enabled: api.isEnabled(root.location?.href),
    showNotice: api.showNotice,
    loadDisplayPreferences: () => api.loadDisplayPreferences(root.localStorage),
    saveDisplayPreferences: preferences => api.saveDisplayPreferences(root.localStorage, preferences),
    showStorageError: () => api.setStorageError(root.document, true),
    clearStorageError: () => api.setStorageError(root.document, false)
  });
})(typeof globalThis !== "undefined" ? globalThis : this, () => {
  const DISPLAY_KEY = "mihwar-development-display-v1";

  function isEnabled(href) {
    let url;
    try {
      url = new URL(href);
    } catch {
      return false;
    }
    if (url.protocol === "file:" && !url.hostname && /\/index\.html$/i.test(url.pathname)) {
      return true;
    }
    const flags = url.searchParams.getAll("mihwar-development");
    return url.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(url.hostname) &&
      flags.length === 1 && flags[0] === "1";
  }

  function showNotice(document) {
    const mount = document.querySelector("#mihwar-auth-root");
    if (!mount) throw new Error("development_notice_mount_missing");
    document.body.setAttribute("data-mihwar-auth", "development");
    mount.innerHTML = `<section class="mihwar-development-notice" role="status">
      <span class="mihwar-development-ar">معاينة محلية: التعديلات مؤقتة وقد تُفقد عند التحديث؛ لا توجد جلسة أو بيانات حساب. تُحفظ اللغة والمظهر على هذا الجهاز فقط.</span>
      <span class="mihwar-development-en" lang="en">Local preview: edits are temporary and may be lost on refresh; there is no session or account data. Language and theme are saved on this device only.</span>
      <p data-development-storage-status role="alert" hidden></p>
    </section>`;
  }

  function validatePreferences(preferences) {
    if (!preferences || !["ar", "en"].includes(preferences.language) ||
        !["dark", "light", "blue", "maroon"].includes(preferences.theme)) {
      throw new TypeError("invalid_development_display_preferences");
    }
    return { language: preferences.language, theme: preferences.theme };
  }

  function loadDisplayPreferences(storage) {
    const saved = storage.getItem(DISPLAY_KEY);
    return saved === null ? null : validatePreferences(JSON.parse(saved));
  }

  function saveDisplayPreferences(storage, preferences) {
    storage.setItem(DISPLAY_KEY, JSON.stringify(validatePreferences(preferences)));
  }

  function setStorageError(document, visible) {
    const status = document.querySelector("[data-development-storage-status]");
    if (!status) throw new Error("development_storage_status_missing");
    status.hidden = !visible;
    status.innerHTML = `<span class="mihwar-development-ar">تعذر قراءة أو حفظ إعدادات العرض على هذا الجهاز.</span>
      <span class="mihwar-development-en" lang="en">Could not read or save display preferences on this device.</span>`;
  }

  return Object.freeze({ isEnabled, showNotice, loadDisplayPreferences, saveDisplayPreferences, setStorageError });
});
