"use strict";

(function attachMihwerTimeZone(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.MihwerTimeZone = api;
})(typeof globalThis !== "undefined" ? globalThis : this, () => {
  function zoneParts(date, timeZone) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit"
    }).formatToParts(date);
    return Object.fromEntries(parts.map(part => [part.type, part.value]));
  }

  function utcToZonedLocal(iso, timeZone) {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.valueOf())) return "";
    const parts = zoneParts(date, timeZone);
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
  }

  function zonedLocalToUtc(local, timeZone) {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local || "");
    if (!match) return null;
    const [, y, mo, d, h, mi] = match.map(Number);
    const wanted = Date.UTC(y, mo - 1, d, h, mi);
    const offsets = new Set();
    for (let hours = -36; hours <= 36; hours += 6) {
      const probe = wanted + hours * 60 * 60 * 1000;
      const parts = zoneParts(new Date(probe), timeZone);
      offsets.add(Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second) - probe);
    }
    const matches = [...offsets]
      .map(offset => wanted - offset)
      .filter(instant => {
        const parts = zoneParts(new Date(instant), timeZone);
        return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}` === local;
      });
    return matches.length ? new Date(Math.min(...matches)).toISOString() : null;
  }

  return Object.freeze({ utcToZonedLocal, zonedLocalToUtc });
});
