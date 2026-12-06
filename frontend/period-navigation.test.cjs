"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createRequire } = require("node:module");

const journey = {
  id: "00000000-0000-4000-8000-000000000011",
  title: "Journey", time_zone: "UTC", status: "active"
};
const appointment = {
  id: "00000000-0000-4000-8000-000000000021",
  journey_id: journey.id, title: "Year event",
  start_at: "2026-12-10T10:00:00Z", end_at: "2026-12-10T11:00:00Z",
  time_zone: "UTC", all_day_start: null, all_day_end: null,
  recurrence_rule: null, deleted_at: null, version: 1
};
const response = data => new Response(JSON.stringify({ data }), {
  headers: { "content-type": "application/json" }
});

function createSlice(fetchImpl) {
  const context = vm.createContext({
    require: createRequire(path.join(__dirname, "task-slice.js")),
    module: { exports: {} },
    AbortController
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "task-slice.js"), "utf8"), context);
  const slice = context.module.exports;
  slice.setApiClient({
    sessionProvider: { async getAccessToken() { return "test-only"; } },
    maxGetRetries: 0,
    fetchImpl
  });
  return slice;
}

async function until(predicate) {
  for (let attempt = 0; attempt < 200; attempt++) {
    if (predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 5));
  }
  assert.fail("Timed out waiting for period load");
}

test("switching periods while a previous load is pending retains the latest range", async () => {
  const ranges = [];
  let releaseWeek;
  const weekBlocked = new Promise(resolve => { releaseWeek = resolve; });
  const slice = createSlice(async url => {
    const parsed = new URL(url);
    const resource = parsed.pathname.split("/").pop();
    if (resource === "access") return response({ status: "trial_active" });
    if (resource === "journeys") return response([journey]);
    if (resource === "calendar-events") {
      const from = parsed.searchParams.get("all_day_date_from");
      const to = parsed.searchParams.get("all_day_date_to");
      ranges.push([from, to]);
      if (from === "2026-11-17" && to === "2026-11-23") await weekBlocked;
      return response(from <= "2026-12-10" && to >= "2026-12-10" ? [appointment] : []);
    }
    return response([]);
  });
  slice.setPeriodForScreen("day");
  await slice.start();
  slice.state.selectedDate = "2026-11-20";
  slice.setPeriodForScreen("week");
  await until(() => ranges.some(([from, to]) => from === "2026-11-17" && to === "2026-11-23"));
  slice.setPeriodForScreen("year");
  await until(() => slice.state.auth === "authenticated" && slice.state.period === "year");
  assert.ok(ranges.some(([from, to]) => from === "2026-01-01" && to === "2026-12-31"));
  assert.equal(slice.state.timelineAppointments.events[0].title, "Year event");
  releaseWeek();
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(slice.state.period, "year");
  assert.equal(slice.state.timelineAppointments.events[0].title, "Year event");
});

test("returning from activities to the same weekly journey reloads its different date range", async () => {
  const ranges = [];
  const slice = createSlice(async url => {
    const parsed = new URL(url);
    const resource = parsed.pathname.split("/").pop();
    if (resource === "access") return response({ status: "trial_active" });
    if (resource === "journeys") return response([journey]);
    if (resource === "calendar-events") {
      ranges.push([parsed.searchParams.get("all_day_date_from"), parsed.searchParams.get("all_day_date_to")]);
    }
    return response([]);
  });
  slice.setPeriodForScreen("day");
  await slice.start();
  slice.state.selectedDate = "2026-11-20";
  slice.setPeriodForScreen("week");
  await until(() => slice.state.auth === "authenticated" && slice.state.period === "week");
  slice.setActivitiesSurface();
  await until(() => slice.state.auth === "authenticated" && slice.state.surface === "activities");
  assert.ok(ranges.some(([from, to]) => from === "2026-11-15" && to === "2026-11-21"));
  const count = ranges.length;
  slice.setPeriodForScreen("week");
  await until(() => slice.state.auth === "authenticated" && slice.state.surface === "journey");
  assert.ok(ranges.slice(count).some(([from, to]) => from === "2026-11-17" && to === "2026-11-23"));
});

test("returning to the weekly journey while activities are loading cancels the outdated range", async () => {
  const ranges = [];
  let releaseActivities;
  const activitiesBlocked = new Promise(resolve => { releaseActivities = resolve; });
  const slice = createSlice(async url => {
    const parsed = new URL(url);
    const resource = parsed.pathname.split("/").pop();
    if (resource === "access") return response({ status: "trial_active" });
    if (resource === "journeys") return response([journey]);
    if (resource === "calendar-events") {
      const from = parsed.searchParams.get("all_day_date_from");
      const to = parsed.searchParams.get("all_day_date_to");
      ranges.push([from, to]);
      if (from === "2026-11-15" && to === "2026-11-21") await activitiesBlocked;
    }
    return response([]);
  });
  slice.setPeriodForScreen("day");
  await slice.start();
  slice.state.selectedDate = "2026-11-20";
  slice.setPeriodForScreen("week");
  await until(() => slice.state.auth === "authenticated" && slice.state.period === "week");
  slice.setActivitiesSurface();
  await until(() => ranges.some(([from, to]) => from === "2026-11-15" && to === "2026-11-21"));
  const count = ranges.length;
  slice.setPeriodForScreen("week");
  await until(() => slice.state.auth === "authenticated" && slice.state.surface === "journey");
  assert.ok(ranges.slice(count).some(([from, to]) => from === "2026-11-17" && to === "2026-11-23"));
  releaseActivities();
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(slice.state.surface, "journey");
  assert.equal(slice.state.auth, "authenticated");
});
