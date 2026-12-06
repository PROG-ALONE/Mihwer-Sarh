"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { utcToZonedLocal, zonedLocalToUtc } = require("./time-zone");

test("zoned conversion preserves local wall time across daylight-saving changes", () => {
  assert.equal(zonedLocalToUtc("2026-03-08T01:30", "America/New_York"), "2026-03-08T06:30:00.000Z");
  assert.equal(zonedLocalToUtc("2026-03-08T02:30", "America/New_York"), null);
  assert.equal(zonedLocalToUtc("2026-11-01T01:30", "America/New_York"), "2026-11-01T05:30:00.000Z");
  assert.equal(utcToZonedLocal("2026-11-01T05:30:00.000Z", "America/New_York"), "2026-11-01T01:30");
});

test("zoned conversion rejects malformed local values and invalid zones explicitly", () => {
  assert.equal(zonedLocalToUtc("2026-02-31T10:00", "UTC"), null);
  assert.equal(zonedLocalToUtc("not-a-date", "UTC"), null);
  assert.throws(() => zonedLocalToUtc("2026-01-01T10:00", "No/Such_Zone"), RangeError);
});
