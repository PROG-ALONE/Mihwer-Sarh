"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  MODULES, buildPayload, createModuleRecordsController, createModuleRecordsRepository,
  zonedLocalToUtc, utcToZonedLocal, rangeQuery, nextOccurrence, subscriptionDueNotice, shoppingTotals
} = require("./module-records");
const { createTaskRepository } = require("./task-repository");
const { createDaySourcesRepository } = require("./day-sources");
const { summarize, render: renderDailySummary } = require("./daily-summary");

const JOURNEY = "00000000-0000-4000-8000-000000000a01";
const ctx = { journeyId: JOURNEY, timeZone: "Asia/Riyadh", today: "2026-11-22", language: "ar" };
const def = key => MODULES.find(item => item.key === key);
const flush = async () => { for (let i = 0; i < 20; i += 1) await new Promise(resolve => setTimeout(resolve, 0)); };

function fakeClient(routes) {
  const calls = [];
  return {
    calls,
    async request(resource, options = {}) {
      const call = { resource, method: options.method || "GET", query: options.query || {}, body: options.body, expectedVersion: options.expectedVersion };
      calls.push(call);
      const handler = routes[`${call.method} ${resource}`];
      if (!handler) throw Object.assign(new Error("unexpected"), { status: 500, code: "unexpected" });
      return handler(call);
    }
  };
}

function fakeForm(draft) {
  const elements = {};
  const boxes = [];
  for (const [name, value] of Object.entries(draft)) {
    if (Array.isArray(value)) for (const day of [0, 1, 2, 3, 4, 5, 6]) boxes.push({ name, value: String(day), checked: value.includes(day) });
    else elements[name] = typeof value === "boolean" ? { checked: value } : { value: String(value) };
  }
  return { elements, querySelectorAll: selector => boxes.filter(box => selector === `[name="${box.name}"]`) };
}

const preferences = { owner_id: "x", version: 1, time_zone: "Asia/Riyadh", health_data_consent_at: null, prayer_recording_consent_at: null };

test("read-only module views keep records and navigation but suppress mutation actions", async () => {
  const location = { id: "00000000-0000-4000-8000-000000000a02", journey_id: JOURNEY,
    label: "Saved location", latitude: 1, longitude: 2, time_zone: "UTC", version: 1, deleted_at: null };
  const client = fakeClient({ "GET locations": () => [location] });
  const controller = createModuleRecordsController({ getClient: () => client });
  const readOnly = { ...ctx, readOnly: true };
  controller.render(readOnly, ["locations"]);
  await flush();
  const html = controller.render(readOnly, ["locations"]);
  assert.match(html, /Saved location/);
  assert.match(html, /data-module-archive-view/);
  assert.doesNotMatch(html, /data-module-new=|data-module-edit=|data-module-archive=/);
  controller.openEditor("locations", location);
  await controller.archiveRecord("locations", location.id);
  assert.equal(controller.state.editing, null);
  assert.equal(client.calls.some(call => call.method !== "GET"), false);
});

test("read-only notes retain attachment downloads without upload or delete controls", async () => {
  const noteId = "00000000-0000-4000-8000-000000000a03";
  const attachmentId = "00000000-0000-4000-8000-000000000a04";
  const client = fakeClient({
    "GET notes": () => [{ id: noteId, title: "Saved note", body: "Saved body", kind: "note", version: 1 }],
    "GET attachments": () => [{ id: attachmentId, created_at: "2026-11-22T09:00:00Z",
      state: "ready", content_type: "text/plain", byte_size: 12, deleted_at: null }],
    "GET attachment-links": () => [{ note_id: noteId, attachment_id: attachmentId }]
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  const readOnly = { ...ctx, readOnly: true };
  controller.render(readOnly, ["notes"]);
  await flush();
  const html = controller.render(readOnly, ["notes"]);
  assert.match(html, /Saved note/);
  assert.match(html, new RegExp(`data-module-attachment-download="${attachmentId}"`));
  assert.doesNotMatch(html, /data-module-attachment-file|data-module-attachment-delete/);
});

test("time zone conversion is exact, DST-aware and rejects non-existent local times", () => {
  assert.equal(zonedLocalToUtc("2026-11-22T08:30", "Asia/Riyadh"), "2026-11-22T05:30:00.000Z");
  assert.equal(utcToZonedLocal("2026-11-22T05:30:00.000Z", "Asia/Riyadh"), "2026-11-22T08:30");
  assert.equal(zonedLocalToUtc("2026-07-01T09:00", "America/New_York"), "2026-07-01T13:00:00.000Z");
  assert.equal(zonedLocalToUtc("2026-12-01T09:00", "America/New_York"), "2026-12-01T14:00:00.000Z");
  assert.equal(zonedLocalToUtc("2026-03-08T02:30", "America/New_York"), null);
  assert.equal(zonedLocalToUtc("bad", "Asia/Riyadh"), null);
  assert.deepEqual(rangeQuery(def("meal-logs"), { start: "2026-11-22", end: "2026-11-22" }, "Asia/Riyadh"),
    { range_from: "2026-11-21T21:00:00.000Z", range_to: "2026-11-22T21:00:00.000Z" });
  for (const definition of MODULES.filter(item => item.timeline)) {
    assert.ok(["date", "timestamp"].includes(definition.range), `${definition.key} must declare its API range kind`);
  }
  assert.deepEqual(rangeQuery(def("daily-reflections"), { start: "2026-11-22", end: "2026-11-22" }, "Asia/Riyadh"),
    { range_from: "2026-11-22", range_to: "2026-11-22" });
  assert.deepEqual(rangeQuery(def("sleep-records"), { start: "2026-11-01", end: "2026-11-30" }, "Asia/Riyadh"),
    { range_from: "2026-11-01", range_to: "2026-11-30" });
});

test("local midnight ranges honor UTC boundaries and 23/25-hour DST days", () => {
  const meal = def("meal-logs");
  assert.deepEqual(rangeQuery(meal, { start: "2026-06-15", end: "2026-06-15" }, "UTC"),
    { range_from: "2026-06-15T00:00:00.000Z", range_to: "2026-06-16T00:00:00.000Z" });
  assert.deepEqual(rangeQuery(meal, { start: "2026-06-15", end: "2026-06-15" }, "Asia/Baghdad"),
    { range_from: "2026-06-14T21:00:00.000Z", range_to: "2026-06-15T21:00:00.000Z" });

  const springDay = rangeQuery(meal, { start: "2026-03-08", end: "2026-03-08" }, "America/New_York");
  assert.deepEqual(springDay, { range_from: "2026-03-08T05:00:00.000Z", range_to: "2026-03-09T04:00:00.000Z" });
  assert.equal(Date.parse(springDay.range_to) - Date.parse(springDay.range_from), 23 * 60 * 60 * 1000);
  const autumnDay = rangeQuery(meal, { start: "2026-11-01", end: "2026-11-01" }, "America/New_York");
  assert.deepEqual(autumnDay, { range_from: "2026-11-01T04:00:00.000Z", range_to: "2026-11-02T05:00:00.000Z" });
  assert.equal(Date.parse(autumnDay.range_to) - Date.parse(autumnDay.range_from), 25 * 60 * 60 * 1000);
});

test("DST gaps are rejected and repeated local times consistently choose the earlier instant", () => {
  assert.equal(zonedLocalToUtc("2026-03-08T02:30", "America/New_York"), null);
  assert.equal(zonedLocalToUtc("2026-03-29T01:30", "Europe/London"), null);
  assert.equal(zonedLocalToUtc("2026-11-01T01:30", "America/New_York"), "2026-11-01T05:30:00.000Z");
  assert.equal(zonedLocalToUtc("2026-10-25T01:30", "Europe/London"), "2026-10-25T00:30:00.000Z");
  assert.equal(zonedLocalToUtc("2026-03-08T01:30", "America/New_York"), "2026-03-08T06:30:00.000Z");
  assert.equal(zonedLocalToUtc("2026-03-08T03:30", "America/New_York"), "2026-03-08T07:30:00.000Z");
});

test("date-based subscription recurrence stays on calendar dates across DST changes", () => {
  assert.equal(nextOccurrence("2026-03-07", "weekly"), "2026-03-14");
  assert.equal(nextOccurrence("2026-10-25", "weekly"), "2026-11-01");
  assert.equal(nextOccurrence("2026-03-31", "monthly"), "2026-04-30");
});

test("subscription due reminders are civil-date based and never assert a payment", () => {
  const sub = { status: "active", next_due_date: "2026-11-22" };
  assert.match(subscriptionDueNotice(sub, "2026-11-22"), /مستحق اليوم · الدفع غير مؤكد/);
  assert.match(subscriptionDueNotice(sub, "2026-11-15"), /7 أيام · الدفع غير مؤكد/);
  assert.equal(subscriptionDueNotice(sub, "2026-11-14"), "");
  assert.match(subscriptionDueNotice(sub, "2026-11-23", "en"), /Past due · payment not verified/);
  assert.equal(subscriptionDueNotice({ ...sub, status: "paused" }, "2026-11-22"), "");
  assert.equal(subscriptionDueNotice({ ...sub, next_due_date: "2026-02-30" }, "2026-11-22"), "");
});

test("payloads never carry identity fields and validate source constraints", () => {
  const created = buildPayload(def("meal-logs"), { occurred_at: "2026-11-22T13:00", meal_type: "lunch", description: "أرز" }, { record: null, ctx });
  assert.deepEqual(created.payload, {
    occurred_at: "2026-11-22T10:00:00.000Z", meal_type: "lunch", description: "أرز", journey_id: JOURNEY, time_zone: "Asia/Riyadh"
  });
  for (const payload of [created.payload]) {
    for (const forbidden of ["owner_id", "user_id", "mihwer_user_id", "id", "version"]) assert.equal(Object.hasOwn(payload, forbidden), false);
  }
  assert.equal(buildPayload(def("goals"), { title: "x", description: "", time_horizon: "short", start_date: "2026-11-22", target_date: "", status: "active" }, { record: null, ctx }).payload.journey_id, undefined);
  const habitRecord = buildPayload(def("habit-records"), {
    habit_id: "00000000-0000-4000-8000-000000000a41", local_date: "2026-11-22", status: "completed", amount: "1"
  }, { record: null, ctx });
  assert.equal(habitRecord.payload.journey_id, undefined);
  assert.equal(habitRecord.payload.habit_id, "00000000-0000-4000-8000-000000000a41");
  assert.equal(buildPayload(def("meal-logs"), { occurred_at: "", meal_type: "lunch", description: "x" }, { record: null, ctx }).error, "occurred_at");
  assert.ok(buildPayload(def("prayer-records"), { local_date: "2026-11-22", prayer_key: "fajr", fard_units: "3", target_fard: "2", before_units: "0", target_before: "0", after_units: "0", target_after: "0" }, { record: null, ctx }).error);
  assert.ok(buildPayload(def("calendar-events"), { title: "x", details: "", start_at: "2026-11-22T10:00", end_at: "2026-11-22T09:00", recurrence_rule: "" }, { record: null, ctx }).error);
  assert.ok(buildPayload(def("notes"), { kind: "link", title: "", body: "x", url: "javascript:alert(1)", note_date: "" }, { record: null, ctx }).error);
  assert.ok(buildPayload(def("financial-accounts"), { name: "x", currency: "sar", opening_balance: "0", status: "active" }, { record: null, ctx }).error);
  const record = { id: "r", version: 4, title: "Old", description: null, start_date: null, target_date: null, status: "active" };
  assert.deepEqual(buildPayload(def("projects"), { title: "New", description: "", start_date: "", target_date: "", status: "active" }, { record, ctx }).payload, { title: "New" });
  assert.deepEqual(buildPayload(def("subscription-occurrences"), {
    subscription_id: "s1", period_start: "2026-11-01", due_date: "2026-11-22", status: "paid"
  }, { record: { id: "o1", version: 1, subscription_id: "s1", period_start: "2026-11-01", due_date: "2026-11-22", status: "due" }, ctx }).payload,
  { status: "paid" });
});

test("module forms validate calendar dates and apply cleared values before cross-field checks", () => {
  const subscription = { name: "Service", amount: "12", currency: "SAR", cadence: "monthly", next_due_date: "2026-02-29", status: "active" };
  assert.equal(buildPayload(def("subscriptions"), subscription, { record: null, ctx }).error, "next_due_date");
  assert.ok(buildPayload(def("subscriptions"), { ...subscription, next_due_date: "2028-02-29" }, { record: null, ctx }).payload);

  const budget = { id: "b", name: "Budget", currency: "SAR", period_kind: "custom", start_date: "2026-01-01", end_date: "2026-06-30" };
  const draft = { name: "Budget", currency: "SAR", period_kind: "custom", start_date: "2026-07-01", end_date: "" };
  assert.deepEqual(buildPayload(def("budgets"), draft, { record: budget, ctx }).payload, {
    start_date: "2026-07-01", end_date: null
  });
  assert.equal(buildPayload(def("budgets"), { ...draft, end_date: "2026-06-30" }, { record: budget, ctx }).error, "end_date");

  const note = { id: "n", kind: "link", title: "Link", body: "Body", url: "https://example.test", note_date: null };
  const noteDraft = { kind: "link", title: "Link", body: "Body", url: "", note_date: "" };
  assert.equal(buildPayload(def("notes"), noteDraft, { record: note, ctx }).error, "url");
  assert.deepEqual(buildPayload(def("notes"), { ...noteDraft, kind: "note" }, { record: note, ctx }).payload,
    { kind: "note", url: null });
  const moment = { ...note, kind: "moment", note_date: "2026-11-22" };
  assert.equal(buildPayload(def("notes"), { ...noteDraft, kind: "moment" }, { record: moment, ctx }).error, "note_date");
});

test("journey locations require explicit consent, bounded coordinates and an IANA time zone", () => {
  const definition = def("locations");
  const draft = {
    label: "Test location", latitude: "24.7", longitude: "46.6",
    time_zone: "Asia/Riyadh", consented_at: true
  };
  const created = buildPayload(definition, draft, { record: null, ctx });
  assert.equal(created.payload.journey_id, JOURNEY);
  assert.ok(created.payload.consented_at);
  assert.equal(Object.hasOwn(created.payload, "owner_id"), false);
  assert.equal(buildPayload(definition, { ...draft, consented_at: false }, { record: null, ctx }).error, "consented_at");
  assert.equal(buildPayload(definition, { ...draft, latitude: "90.1" }, { record: null, ctx }).error, "latitude");
  assert.equal(buildPayload(definition, { ...draft, time_zone: "Not/AZone" }, { record: null, ctx }).error, "time_zone");
});

test("journey locations, paths and stations create, update, reload and archive through their source resources", async () => {
  const rows = { locations: [], paths: [], stations: [] };
  const calls = [];
  let nextId = 1;
  const client = {
    calls,
    async request(resource, options = {}) {
      const call = {
        resource, method: options.method || "GET", query: options.query || {},
        body: options.body, expectedVersion: options.expectedVersion
      };
      calls.push(call);
      if (call.method === "GET") {
        return rows[resource].filter(row => row.journey_id === call.query.journey_id &&
          (call.query.include_archived === "true" ? Boolean(row.deleted_at || row.archived_at) : !row.deleted_at && !row.archived_at));
      }
      if (call.method === "POST") {
        const row = { ...call.body, id: `record-${nextId++}`, version: 1, owner_id: "server-owner" };
        rows[resource].push(row);
        return [row];
      }
      const row = rows[resource].find(item => item.id === call.query.id);
      assert.equal(call.expectedVersion, row.version);
      Object.assign(row, call.body, { version: row.version + 1 });
      return [row];
    }
  };
  const controller = createModuleRecordsController({ getClient: () => client });
  const keys = ["locations", "journey-paths", "stations"];
  const rendered = controller.render(ctx, keys);
  assert.match(rendered, /data-module-tab="locations"/);
  assert.match(rendered, /data-module-tab="journey-paths"/);
  assert.match(rendered, /data-module-tab="stations"/);
  await flush();

  controller.openEditor("locations", null);
  await controller.save(fakeForm({
    label: "Riyadh",
    latitude: "24.7136",
    longitude: "46.6753",
    time_zone: "Asia/Riyadh",
    consented_at: true
  }));
  assert.equal(controller.state.error, "");
  const location = rows.locations[0];
  assert.equal(location.journey_id, JOURNEY);
  assert.equal(location.owner_id, "server-owner");
  assert.ok(location.consented_at);
  assert.equal(Object.hasOwn(calls.find(call => call.resource === "locations" && call.method === "POST").body, "owner_id"), false);
  await controller.loadList("locations", { force: true });
  assert.equal(controller.findRecord("locations", location.id).label, "Riyadh");
  controller.openEditor("locations", location);
  await controller.save(fakeForm({
    label: "Riyadh updated",
    latitude: "24.7136",
    longitude: "46.6753",
    time_zone: "Asia/Riyadh",
    consented_at: true
  }));
  assert.equal(location.label, "Riyadh updated");
  assert.equal(Object.hasOwn(calls.find(call => call.resource === "locations" && call.method === "PATCH").body, "consented_at"), false);
  assert.match(controller.render(ctx, ["locations"]), /Riyadh updated/);
  await controller.archiveRecord("locations", location.id);
  assert.ok(location.deleted_at);

  controller.openEditor("journey-paths", null);
  await controller.save(fakeForm({ slug: "learning-path", title: "Learning", description: "A road of learning", sort_order: "1" }));
  const path = rows.paths[0];
  assert.equal(path.journey_id, JOURNEY);
  await controller.loadList("journey-paths", { force: true });

  controller.openEditor("stations", null);
  await controller.save(fakeForm({ path_id: path.id, title: "First station", description: "Begin here", sort_order: "2" }));
  const station = rows.stations[0];
  assert.equal(station.path_id, path.id);
  assert.equal(station.journey_id, JOURNEY);
  await controller.loadList("stations", { force: true });
  controller.openEditor("stations", station);
  await controller.save(fakeForm({ path_id: path.id, title: "Updated station", description: "Begin here", sort_order: "2" }));
  assert.equal(station.title, "Updated station");
  const details = controller.render(ctx, ["stations"]);
  assert.match(details, /Updated station/);
  assert.match(details, /Begin here/);
  await controller.archiveRecord("stations", station.id);
  assert.ok(station.deleted_at);
  assert.ok(calls.some(call => call.resource === "stations" && call.method === "PATCH" && call.body.deleted_at));

  controller.openEditor("journey-paths", path);
  await controller.save(fakeForm({ slug: "learning-path", title: "Learning updated", description: "A road of learning", sort_order: "1" }));
  assert.equal(path.title, "Learning updated");
  await controller.archiveRecord("journey-paths", path.id);
  assert.ok(path.archived_at);
});

test("subscription recurrence advances calendar dates without time-zone drift", () => {
  assert.equal(nextOccurrence("2026-11-22", "weekly"), "2026-11-29");
  assert.equal(nextOccurrence("2026-01-31", "monthly"), "2026-02-28");
  assert.equal(nextOccurrence("2026-11-30", "quarterly"), "2027-02-28");
  assert.equal(nextOccurrence("2024-02-29", "yearly"), "2025-02-28");
  assert.equal(nextOccurrence("not-a-date", "monthly"), "");
  assert.equal(nextOccurrence("2026-11-22", "unknown"), "");
});

test("year-range module reads continue through all UUID-ordered pages", async () => {
  const makeId = value => `00000000-0000-4000-8000-${value.toString(16).padStart(12, "0")}`;
  const client = fakeClient({
    "GET notes": call => {
      if (call.query.before_id) return [{ id: makeId(1), kind: "note", body: "old" }];
      return Array.from({ length: 100 }, (_, index) => {
        const n = 101 - index;
        return { id: makeId(n), kind: "note", body: String(n) };
      });
    }
  });
  const repository = createModuleRecordsRepository(() => client);
  const rows = await repository.list(def("notes"), { range: { range_from: "2026-01-01", range_to: "2026-12-31" } });
  assert.equal(rows.length, 101);
  assert.equal(client.calls.length, 2);
  assert.equal(client.calls[1].query.before_id, makeId(2));
});

test("composite-key relationship lists continue through all ordered pages", async () => {
  const makeId = value => `00000000-0000-4000-8000-${value.toString(16).padStart(12, "0")}`;
  const goalId = makeId(900);
  const rows = Array.from({ length: 101 }, (_, index) => ({
    goal_id: goalId,
    project_id: makeId(101 - index)
  }));
  const client = fakeClient({
    "GET goal-project-links": call => call.query.before_key_1
      ? rows.filter(row => row.goal_id < call.query.before_key_1 ||
          row.goal_id === call.query.before_key_1 && row.project_id < call.query.before_key_2)
        .slice(0, call.query.limit)
      : rows.slice(0, call.query.limit)
  });
  const repository = createModuleRecordsRepository(() => client);
  const result = await repository.list(def("goal-project-links"));
  assert.equal(result.length, 101);
  assert.equal(new Set(result.map(row => `${row.goal_id}:${row.project_id}`)).size, 101);
  assert.equal(client.calls.length, 2);
  assert.equal(client.calls[1].query.before_key_1, goalId);
  assert.equal(client.calls[1].query.before_key_2, makeId(2));
  assert.equal(client.calls[1].query.before_id, undefined);
});

test("generic relationship reads paginate every composite-key resource", async () => {
  const makeId = value => `00000000-0000-4000-8000-${value.toString(16).padStart(12, "0")}`;
  const resources = [
    ["goal-project-links", "goal_id", "project_id"],
    ["goal-task-links", "goal_id", "task_id"],
    ["goal-habit-links", "goal_id", "habit_id"],
    ["note-goal-links", "note_id", "goal_id"],
    ["note-task-links", "note_id", "task_id"],
    ["note-project-links", "note_id", "project_id"]
  ];

  for (const [resource, firstField, secondField] of resources) {
    const firstId = makeId(900);
    const rows = Array.from({ length: 101 }, (_, index) => ({
      [firstField]: firstId,
      [secondField]: makeId(101 - index)
    }));
    const client = fakeClient({
      [`GET ${resource}`]: call => call.query.before_key_1
        ? rows.filter(row => row[firstField] < call.query.before_key_1 ||
            row[firstField] === call.query.before_key_1 && row[secondField] < call.query.before_key_2)
          .slice(0, call.query.limit)
        : rows.slice(0, call.query.limit)
    });
    const repository = createModuleRecordsRepository(() => client);
    const result = await repository.listResource(resource);

    assert.equal(result.length, 101, `${resource} should return every row`);
    assert.equal(new Set(result.map(row => `${row[firstField]}:${row[secondField]}`)).size, 101,
      `${resource} should not repeat rows`);
    assert.equal(client.calls.length, 2, `${resource} should request a second page`);
    assert.equal(client.calls[1].query.before_key_1, firstId);
    assert.equal(client.calls[1].query.before_key_2, makeId(2));
    assert.equal(client.calls[1].query.before_id, undefined);
  }
});

test("CRUD modules expose all composite links and their safe related resources", async () => {
  const links = [
    "goal-project-links", "goal-task-links", "goal-habit-links",
    "note-goal-links", "note-task-links", "note-project-links"
  ];
  for (const key of links) {
    const definition = def(key);
    assert.ok(definition, `${key} module exists`);
    assert.equal(definition.appendOnly, true, `${key} remains append-only`);
    assert.equal(definition.editable, false, `${key} cannot be updated`);
    assert.equal(definition.fields.filter(item => item.type === "relation").length, 2, `${key} selects both endpoints`);
  }
  for (const [key, fields] of [
    ["study-lessons", ["course_id", "title", "sort_order", "status"]],
    ["budget-category-limits", ["budget_id", "category_id", "amount_limit"]],
    ["task-subtasks", ["task_id", "title", "due_date", "sort_order"]]
  ]) {
    const definition = def(key);
    assert.ok(definition, `${key} module exists`);
    assert.ok(definition.editable, `${key} supports its existing update contract`);
    assert.deepEqual(definition.fields.map(item => item.name), fields);
  }
  assert.equal(def("task-subtasks").archiveColumn, "archived_at");
  assert.deepEqual(def("task-subtasks").dependencies, ["tasks"]);

  const taskId = "00000000-0000-4000-8000-000000000a02";
  const subtaskPayload = buildPayload(def("task-subtasks"), {
    task_id: taskId, title: "Subtask", due_date: "2026-11-22", sort_order: "0"
  }, { record: null, ctx });
  assert.equal(subtaskPayload.payload.journey_id, undefined, "journey is inherited through task_id, not inserted as a column");

  const client = fakeClient({
    "GET tasks": call => {
      assert.equal(call.query.journey_id, JOURNEY);
      return [{ id: taskId, title: "Current journey task" }];
    },
    "GET task-subtasks": call => {
      assert.equal(call.query.journey_id, JOURNEY);
      return [];
    },
    "GET user-preferences": () => [preferences]
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.render(ctx, ["task-subtasks"]);
  await controller.loadList("task-subtasks", { force: true });
  await controller.loadList("task-subtasks");
  controller.openEditor("task-subtasks", null);
  assert.match(controller.render(ctx, ["task-subtasks"]), /Current journey task/);
  assert.equal(client.calls.filter(call => call.resource === "tasks").length, 1,
    "cached task options must not be fetched again");
});

test("lists load from the original resource with journey scope and render escaped server data", async () => {
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET notes": () => [{ id: "n1", version: 1, kind: "idea", title: "<img src=x onerror=alert(1)>", body: "b", note_date: "2026-11-20" }]
  });
  let renders = 0;
  const controller = createModuleRecordsController({ getClient: () => client, notify: () => { renders += 1; } });
  controller.state.active = "notes";
  assert.match(controller.render(ctx), /جارٍ التحميل/);
  await flush();
  const html = controller.render(ctx);
  assert.ok(renders > 0);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img/);
  assert.match(html, /data-module-group="notes" data-module-active="notes"/);
  assert.match(html, /data-module-key="notes" data-module-group="notes"/);
  assert.match(html, /class="module-group" data-module-group="notes"/);
  const call = client.calls.find(item => item.resource === "notes");
  assert.deepEqual(call.query, { limit: 100 });
  assert.equal(client.calls.some(item => item.method !== "GET"), false);
});

test("empty, error and consent states are explicit and never call gated resources", async () => {
  const client = fakeClient({ "GET user-preferences": () => [preferences], "GET projects": () => [] });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.state.active = "projects";
  controller.render(ctx);
  await flush();
  assert.match(controller.render(ctx), /لا توجد سجلات محفوظة بعد/);
  controller.state.active = "sleep-records";
  await controller.loadList("sleep-records");
  assert.match(controller.render(ctx), /موافقتك على حفظ بيانات الصحة/);
  controller.state.active = "prayer-records";
  await controller.loadList("prayer-records");
  assert.match(controller.render(ctx), /سجل الصلاة اختياري/);
  assert.equal(client.calls.some(item => ["sleep-records", "prayer-records"].includes(item.resource)), false);
  const failing = fakeClient({ "GET user-preferences": () => [preferences], "GET goals": () => { throw Object.assign(new Error("x"), { status: 0, code: "network_error" }); } });
  const offline = createModuleRecordsController({ getClient: () => failing });
  offline.state.active = "goals";
  offline.render(ctx);
  await flush();
  assert.match(offline.render(ctx), /تعذر الاتصال بالخادم/);
});

test("creating shows success only after the server confirms and reloads from the server", async () => {
  const saved = [];
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET projects": () => saved.slice(),
    "POST projects": call => { const row = { id: "p1", version: 1, ...call.body }; saved.push(row); return [row]; }
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.state.active = "projects";
  controller.render(ctx);
  await flush();
  controller.openEditor("projects", null);
  await controller.save(fakeForm({ title: "مشروع", description: "", start_date: "", target_date: "", status: "active" }));
  const post = client.calls.find(item => item.method === "POST");
  assert.deepEqual(post.body, { title: "مشروع", status: "active" });
  assert.equal(controller.state.notice, "أكد الخادم حفظ السجل.");
  assert.equal(controller.state.editing, null);
  assert.equal(client.calls.filter(item => item.method === "GET" && item.resource === "projects").length, 2);
  assert.match(controller.render(ctx), /مشروع/);
});

test("failed saves keep the draft and never claim success", async () => {
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET projects": () => [],
    "POST projects": () => { throw Object.assign(new Error("x"), { status: 400, code: "database_request_failed" }); }
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.state.active = "projects";
  controller.render(ctx);
  await flush();
  controller.openEditor("projects", null);
  await controller.save(fakeForm({ title: "draft", description: "", start_date: "", target_date: "", status: "active" }));
  assert.equal(controller.state.notice, "");
  assert.equal(controller.state.error, "rejected");
  assert.equal(controller.state.editing.draft.title, "draft");
});

test("archive actions use the table's lifecycle field and reload active records", async () => {
  for (const [key, record, archiveColumn, archivedValue, restoreValue] of [
    ["projects", { id: "p-archive", version: 2, title: "Project", status: "active", deleted_at: null }, "deleted_at", null, null],
    ["habits", { id: "h-archive", version: 4, journey_id: JOURNEY, name: "Habit", status: "active", deleted_at: null }, "deleted_at", null, null]
  ]) {
    let current = record;
    const client = fakeClient({
      "GET user-preferences": () => [preferences],
      "GET habit-revisions": () => [],
      [`GET ${key}`]: call => {
        const archived = archivedValue === null ? Boolean(current[archiveColumn]) : current[archiveColumn] === archivedValue;
        return call.query.include_archived === "true" ? archived ? [current] : [] : archived ? [] : [current];
      },
      [`PATCH ${key}`]: call => {
        current = { ...current, ...call.body, version: current.version + 1 };
        return [current];
      }
    });
    const controller = createModuleRecordsController({ getClient: () => client });
    controller.state.active = key;
    controller.render(ctx);
    await flush();
    assert.ok(controller.findRecord(key, record.id), `${key} was not loaded before archiving: ${JSON.stringify(controller.state.lists.get(key))}; ${JSON.stringify(client.calls)}`);

    await controller.archiveRecord(key, record.id);

    const patch = client.calls.find(call => call.method === "PATCH");
    assert.equal(patch.expectedVersion, record.version);
    assert.ok(patch.body[archiveColumn]);
    if (archivedValue !== null) assert.equal(patch.body[archiveColumn], archivedValue);
    else assert.ok(Number.isFinite(Date.parse(patch.body[archiveColumn])));
    assert.equal(controller.state.notice, "أكد الخادم أرشفة السجل.");
    assert.equal(controller.findRecord(key, record.id), null);

    controller.state.archivedView = true;
    await controller.loadList(key, { force: true, includeArchived: true });
    assert.ok(controller.findRecord(key, record.id), `${key} was not available in archive view`);
    await controller.archiveRecord(key, record.id, true);
    assert.equal(controller.state.notice, "أكد الخادم استعادة السجل إلى القائمة النشطة.");
    assert.equal(controller.findRecord(key, record.id), null);
    const restore = client.calls.filter(call => call.method === "PATCH").at(-1);
    assert.equal(restore.body[archiveColumn], restoreValue);
  }
});

test("habit archive and restore preserve paused status across repeated operations", async () => {
  let current = { id: "h-paused-archive", journey_id: JOURNEY, name: "Paused habit", status: "paused", deleted_at: null, version: 1 };
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET habit-revisions": () => [],
    "GET habits": call => {
      const archived = current.deleted_at !== null || current.status === "archived";
      if (call.query.include_archived === "true") return archived ? [{ ...current }] : [];
      return archived ? [] : [{ ...current }];
    },
    "PATCH habits": call => {
      current = { ...current, ...call.body, version: current.version + 1 };
      return [{ ...current }];
    }
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.state.active = "habits";
  controller.render(ctx);
  await flush();

  await controller.archiveRecord("habits", current.id);
  assert.ok(current.deleted_at);
  assert.equal(current.status, "paused");
  assert.equal(controller.findRecord("habits", current.id), null);

  controller.state.archivedView = true;
  await controller.loadList("habits", { force: true, includeArchived: true });
  await controller.archiveRecord("habits", current.id, true);
  assert.equal(current.deleted_at, null);
  assert.equal(current.status, "paused");
  assert.equal(controller.findRecord("habits", current.id), null);

  controller.state.archivedView = false;
  await controller.loadList("habits", { force: true, includeArchived: false });
  assert.equal(controller.findRecord("habits", current.id)?.status, "paused");
  await controller.archiveRecord("habits", current.id);
  assert.equal(current.status, "paused");

  controller.state.archivedView = true;
  await controller.loadList("habits", { force: true, includeArchived: true });
  await controller.archiveRecord("habits", current.id, true);
  assert.equal(current.status, "paused");
  assert.equal(current.deleted_at, null);
});

test("restoring a legacy archived habit falls back to active", async () => {
  let current = { id: "h-legacy-archive", journey_id: JOURNEY, name: "Legacy habit", status: "archived", deleted_at: null, version: 2 };
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET habit-revisions": () => [],
    "GET habits": call => call.query.include_archived === "true" ? [{ ...current }] : [],
    "PATCH habits": call => {
      current = { ...current, ...call.body, version: current.version + 1 };
      return [{ ...current }];
    }
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.state.active = "habits";
  controller.state.archivedView = true;
  controller.render(ctx);
  await flush();
  await controller.loadList("habits", { force: true, includeArchived: true });

  await controller.archiveRecord("habits", current.id, true);
  assert.equal(current.status, "active");
  assert.equal(current.deleted_at, null);
});

test("archive view toggle requests archived records and restore action is rendered", async () => {
  const archived = { id: "p-archived", version: 3, title: "Archived project", status: "active", deleted_at: "2026-11-22T00:00:00.000Z" };
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET projects": call => call.query.include_archived === "true" ? [archived] : [],
    "PATCH projects": call => [{ ...archived, ...call.body, version: 4 }]
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.state.active = "projects";
  controller.render(ctx);
  await flush();
  assert.match(controller.render(ctx), /data-module-archive-view="projects"/);
  let click;
  const root = { addEventListener: (_type, listener) => { click = listener; } };
  controller.bind(root);
  const target = {
    dataset: { moduleArchiveView: "projects" },
    matches: selector => selector === "[data-module-archive-view]",
    closest: selector => selector === "[data-module-records]" ? {} : target
  };
  click({ target: { closest: () => target } });
  await flush();
  assert.equal(controller.state.archivedView, true);
  assert.equal(client.calls.filter(call => call.method === "GET" && call.resource === "projects").at(-1).query.include_archived, "true");
  assert.match(controller.render(ctx), /data-module-restore="projects"/);
});

test("start of day keeps one record per day by updating the existing server record", async () => {
  const existing = { id: "d1", version: 2, journey_id: JOURNEY, local_date: "2026-11-22", intention: "old", mood: null, note: null };
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET daily-reflections": () => [existing],
    "PATCH daily-reflections": call => [{ ...existing, ...call.body, version: 3 }]
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.render(ctx);
  await flush();
  controller.openEditor("daily-reflections", null);
  await controller.save(fakeForm({ local_date: "2026-11-22", intention: "تركيز", mood: "good", note: "" }));
  assert.equal(client.calls.some(item => item.method === "POST"), false);
  const lookup = client.calls.find(item => item.query.range_from === "2026-11-22" && item.query.range_to === "2026-11-22");
  assert.ok(lookup);
  const patch = client.calls.find(item => item.method === "PATCH");
  assert.equal(patch.query.id, "d1");
  assert.equal(patch.expectedVersion, 2);
  assert.deepEqual(patch.body, { intention: "تركيز", mood: "good" });
  assert.match(controller.state.notice, /سجل هذا اليوم موجود/);
});

test("habit schedule edits append a revision and only patch definition fields", async () => {
  const habit = { id: "h1", version: 5, journey_id: JOURNEY, name: "قراءة", start_date: "2026-11-01", end_date: null, frequency: "daily", days: [0, 1, 2, 3, 4, 5, 6], target: 1, unit: "times", status: "active" };
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET habits": () => [habit],
    "GET habit-revisions": () => [],
    "POST habit-revisions": call => [{ id: "rv", ...call.body }],
    "PATCH habits": call => [{ ...habit, ...call.body, version: 6 }]
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.state.active = "habits";
  controller.render(ctx);
  await flush();
  controller.openEditor("habits", controller.findRecord("habits", "h1"));
  await controller.save(fakeForm({ name: "قراءة يومية", end_date: "", status: "active", frequency: "custom", days: [0, 2, 4], target: "20", unit: "pages", effective_date: "2026-11-23" }));
  const revision = client.calls.find(item => item.method === "POST" && item.resource === "habit-revisions");
  assert.deepEqual(revision.body, { habit_id: "h1", effective_date: "2026-11-23", frequency: "custom", days: [0, 2, 4], target: 20, unit: "pages" });
  const patch = client.calls.find(item => item.method === "PATCH");
  assert.deepEqual(patch.body, { name: "قراءة يومية" });
  assert.equal(patch.expectedVersion, 5);
});

test("created habit appears on its scheduled day, persists status, and updates the daily summary from reloaded data", async () => {
  const rows = { habits: [], "habit-revisions": [], "habit-records": [], "calendar-events": [] };
  const habitId = "00000000-0000-4000-8000-000000000a43";
  const recordId = "00000000-0000-4000-8000-000000000a44";
  const routes = Object.fromEntries(MODULES.map(item => [`GET ${item.resource}`, () => []]));
  routes["GET user-preferences"] = () => [preferences];
  routes["GET habits"] = () => rows.habits;
  routes["GET habit-revisions"] = () => rows["habit-revisions"];
  routes["GET habit-records"] = () => rows["habit-records"];
  routes["GET calendar-events"] = () => rows["calendar-events"];
  routes["POST habits"] = call => {
    const saved = { id: habitId, version: 1, deleted_at: null, ...call.body };
    rows.habits.push(saved);
    return [saved];
  };
  routes["POST habit-records"] = call => {
    const saved = {
      id: recordId, version: 1, amount: null, ...call.body,
      habit_id: call.body.habit_id, local_date: call.body.local_date
    };
    rows["habit-records"].push(saved);
    return [saved];
  };
  routes["PATCH habit-records"] = call => {
    const index = rows["habit-records"].findIndex(record => record.id === call.query.id);
    const saved = { ...rows["habit-records"][index], ...call.body, version: rows["habit-records"][index].version + 1 };
    rows["habit-records"][index] = saved;
    return [saved];
  };
  const client = fakeClient(routes);
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.state.active = "habits";
  controller.render(ctx, ["habits"]);
  await flush();
  controller.openEditor("habits", null);
  await controller.save(fakeForm({
    name: "قراءة", start_date: ctx.today, end_date: "", status: "active",
    frequency: "weekly", days: [0], target: "10", unit: "pages", effective_date: ctx.today
  }));
  assert.equal(rows.habits.length, 1);
  assert.equal(rows.habits[0].journey_id, JOURNEY);
  assert.equal(rows.habits[0].name, "قراءة");

  const daySources = createDaySourcesRepository(client);
  const sunday = await daySources.load({ journeyId: JOURNEY, today: ctx.today, timeZone: ctx.timeZone });
  assert.deepEqual(sunday.todayHabits.map(habit => habit.name), ["قراءة"]);
  const monday = await daySources.load({ journeyId: JOURNEY, today: "2026-11-23", timeZone: ctx.timeZone });
  assert.deepEqual(monday.todayHabits, []);

  const firstSave = await daySources.saveHabitRecord({
    habitId, date: ctx.today, status: "completed"
  });
  assert.equal(rows["habit-records"].length, 1);
  const reloaded = await daySources.load({ journeyId: JOURNEY, today: ctx.today, timeZone: ctx.timeZone });
  assert.equal(reloaded.todayHabits[0].record.status, "completed");
  const completedSummary = renderDailySummary(summarize({ today: ctx.today, tasks: [] }), "ar", true, false,
    { status: "ready", data: reloaded });
  assert.match(completedSummary, /مكتملة: 1 · جزئية: 0 · متجاوزة: 0 · دون تسجيل: 0/);

  const repeated = await daySources.saveHabitRecord({
    habitId, date: ctx.today, status: "completed", record: firstSave
  });
  assert.equal(repeated.version, firstSave.version);
  assert.equal(client.calls.filter(call => call.method === "POST" && call.resource === "habit-records").length, 1);
  assert.equal(client.calls.filter(call => call.method === "PATCH" && call.resource === "habit-records").length, 0);

  const changed = await daySources.saveHabitRecord({
    habitId, date: ctx.today, status: "partial", record: firstSave
  });
  const changedReload = await daySources.load({ journeyId: JOURNEY, today: ctx.today, timeZone: ctx.timeZone });
  assert.equal(changed.status, "partial");
  assert.equal(changedReload.todayHabits[0].record.version, 2);
  const partialSummary = renderDailySummary(summarize({ today: ctx.today, tasks: [] }), "ar", true, false,
    { status: "ready", data: changedReload });
  assert.match(partialSummary, /مكتملة: 0 · جزئية: 1 · متجاوزة: 0 · دون تسجيل: 0/);
  assert.equal(client.calls.find(call => call.method === "PATCH" && call.resource === "habit-records").expectedVersion, 1);

  const skipped = await daySources.saveHabitRecord({
    habitId, date: ctx.today, status: "skipped", record: changed
  });
  const skippedReload = await daySources.load({ journeyId: JOURNEY, today: ctx.today, timeZone: ctx.timeZone });
  assert.equal(skipped.status, "skipped");
  assert.equal(skippedReload.todayHabits[0].record.status, "skipped");
  const skippedSummary = renderDailySummary(summarize({ today: ctx.today, tasks: [] }), "ar", true, false,
    { status: "ready", data: skippedReload });
  assert.match(skippedSummary, /مكتملة: 0 · جزئية: 0 · متجاوزة: 1 · دون تسجيل: 0/);
  assert.equal(rows["habit-records"].length, 1);
});

test("appointment time and recurrence edits patch the original event with its version", async () => {
  const event = { id: "e1", version: 3, journey_id: JOURNEY, title: "اجتماع", details: null, start_at: "2026-11-22T06:00:00.000Z", end_at: "2026-11-22T07:00:00.000Z", time_zone: "Asia/Riyadh", all_day_start: null, recurrence_rule: null };
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET calendar-events": () => [event],
    "PATCH calendar-events": call => [{ ...event, ...call.body, version: 4 }]
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.state.active = "calendar-events";
  controller.render(ctx);
  await flush();
  controller.openEditor("calendar-events", event);
  assert.equal(controller.state.editing.draft.start_at, "2026-11-22T09:00");
  await controller.save(fakeForm({ title: "اجتماع", details: "", start_at: "2026-11-22T10:00", end_at: "2026-11-22T11:30", recurrence_rule: "FREQ=WEEKLY" }));
  const patch = client.calls.find(item => item.method === "PATCH");
  assert.equal(patch.query.id, "e1");
  assert.equal(patch.expectedVersion, 3);
  assert.deepEqual(patch.body, { start_at: "2026-11-22T07:00:00.000Z", end_at: "2026-11-22T08:30:00.000Z", recurrence_rule: "FREQ=WEEKLY" });
});

test("version conflicts reload the source and keep the user's draft", async () => {
  let version = 1;
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET goals": () => [{ id: "g1", version, title: "هدف", description: null, time_horizon: "short", start_date: "2026-11-01", target_date: null, status: "active" }],
    "PATCH goals": () => { version = 2; throw Object.assign(new Error("x"), { status: 409, code: "version_conflict" }); }
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.state.active = "goals";
  controller.render(ctx);
  await flush();
  controller.openEditor("goals", controller.findRecord("goals", "g1"));
  await controller.save(fakeForm({ title: "هدف جديد", description: "", time_horizon: "short", start_date: "2026-11-01", target_date: "", status: "active" }));
  assert.equal(controller.state.error, "conflict");
  assert.equal(controller.state.editing.draft.title, "هدف جديد");
  assert.equal(controller.state.editing.record.version, 2);
});

test("journey lists module records from their sources and edits at the source", async () => {
  const consented = { ...preferences, health_data_consent_at: "2026-11-01T00:00:00.000Z" };
  const meal = { id: "m1", version: 1, journey_id: JOURNEY, occurred_at: "2026-11-22T10:00:00.000Z", time_zone: "Asia/Riyadh", meal_type: "lunch", description: "غداء" };
  const client = fakeClient({
    "GET user-preferences": () => [consented],
    "GET habits": () => [],
    "GET habit-revisions": () => [],
    "GET habit-records": () => [],
    "GET daily-reflections": () => [],
    "GET study-sessions": () => [],
    "GET activity-sessions": () => [],
    "GET sleep-records": () => [],
    "GET meal-logs": () => [meal],
    "PATCH meal-logs": call => [{ ...meal, ...call.body, version: 2 }]
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.render(ctx);
  controller.renderJourney(ctx, { start: "2026-11-22", end: "2026-11-22" });
  await flush();
  const html = controller.renderJourney(ctx, { start: "2026-11-22", end: "2026-11-22" });
  assert.match(html, /غداء/);
  assert.match(html, /13:00/);
  assert.equal(client.calls.some(item => item.resource === "calendar-events" && item.query.range_from), false);
  assert.equal(client.calls.some(item => item.resource === "prayer-records"), false);
  const mealCall = client.calls.find(item => item.resource === "meal-logs" &&
    item.query.range_from === "2026-11-21T21:00:00.000Z");
  assert.deepEqual(mealCall.query, { limit: 100, journey_id: JOURNEY, range_from: "2026-11-21T21:00:00.000Z", range_to: "2026-11-22T21:00:00.000Z" });
  controller.openEditor("meal-logs", controller.findRecord("meal-logs", "m1"));
  await controller.save(fakeForm({ occurred_at: "2026-11-22T13:00", meal_type: "lunch", description: "غداء خفيف" }));
  const patch = client.calls.find(item => item.method === "PATCH");
  assert.equal(patch.resource, "meal-logs");
  assert.equal(patch.query.id, "m1");
  assert.deepEqual(patch.body, { description: "غداء خفيف" });
  assert.equal(client.calls.some(item => item.method === "POST"), false);
});

test("journey renders habit records from their source and edits the original record", async () => {
  const habit = { id: "00000000-0000-4000-8000-000000000a41", name: "قراءة", version: 1 };
  const record = {
    id: "00000000-0000-4000-8000-000000000a42", habit_id: habit.id,
    local_date: "2026-11-22", status: "partial", amount: 0.5, version: 1
  };
  const routes = Object.fromEntries(MODULES.filter(item => item.timeline)
    .map(item => [`GET ${item.resource}`, () => []]));
  Object.assign(routes, {
    "GET user-preferences": () => [preferences],
    "GET habits": () => [habit],
    "GET habit-revisions": () => [],
    "GET habit-records": () => [record],
    "PATCH habit-records": call => [{ ...record, ...call.body, version: 2 }]
  });
  const client = fakeClient(routes);
  const controller = createModuleRecordsController({ getClient: () => client });
  const range = { start: "2026-11-22", end: "2026-11-22" };
  controller.renderJourney(ctx, range);
  await flush();
  const html = controller.renderJourney(ctx, range);
  assert.match(html, /قراءة/);
  assert.match(html, /partial/);
  controller.openEditor("habit-records", record);
  assert.match(controller.renderJourney(ctx, range), /data-module-form="habit-records"/);
  await controller.save(fakeForm({ habit_id: habit.id, local_date: record.local_date, status: "completed", amount: "1" }));
  const patch = client.calls.find(item => item.method === "PATCH");
  assert.equal(patch.resource, "habit-records");
  assert.deepEqual(patch.body, { status: "completed", amount: 1 });
  assert.equal(client.calls.some(item => item.method === "POST"), false);
});

test("external habit saves refresh the same journey range without losing an editor draft", async () => {
  const habit = { id: "00000000-0000-4000-8000-000000000a41", name: "Saved habit", version: 1 };
  let record = {
    id: "00000000-0000-4000-8000-000000000a42", habit_id: habit.id,
    local_date: ctx.today, status: "partial", version: 1
  };
  const routes = Object.fromEntries(MODULES.filter(item => item.timeline)
    .map(item => [`GET ${item.resource}`, () => []]));
  Object.assign(routes, {
    "GET user-preferences": () => [preferences], "GET habits": () => [habit],
    "GET habit-revisions": () => [], "GET habit-records": () => [record]
  });
  const controller = createModuleRecordsController({ getClient: () => fakeClient(routes) });
  const range = { start: ctx.today, end: ctx.today };
  controller.renderJourney(ctx, range);
  await flush();
  await controller.loadList("habit-records");
  assert.match(controller.renderJourney(ctx, range), /partial/);
  controller.openEditor("notes", null);
  controller.state.editing.draft.body = "Unsaved note";
  record = { ...record, status: "completed", version: 2 };
  controller.invalidateHabitRecords();
  assert.equal(controller.state.editing.draft.body, "Unsaved note");
  controller.renderJourney(ctx, range);
  await controller.loadList("habit-records");
  await flush();
  assert.match(controller.renderJourney(ctx, range), /completed/);
  assert.doesNotMatch(controller.renderJourney(ctx, range), /partial/);
  assert.equal(controller.state.lists.get("habit-records").rows[0].version, 2);
});

test("habit invalidation rejects late journey and module-list responses for the same date", async () => {
  const habit = { id: "00000000-0000-4000-8000-000000000a41", name: "Saved habit", version: 1 };
  const record = {
    id: "00000000-0000-4000-8000-000000000a42", habit_id: habit.id,
    local_date: ctx.today, status: "partial", version: 1
  };
  const pending = [];
  let defer = true;
  const routes = Object.fromEntries(MODULES.filter(item => item.timeline)
    .map(item => [`GET ${item.resource}`, () => []]));
  Object.assign(routes, {
    "GET user-preferences": () => [preferences], "GET habits": () => [habit],
    "GET habit-revisions": () => [],
    "GET habit-records": () => defer ? new Promise(resolve => pending.push(resolve)) : [{ ...record, status: "completed", version: 2 }]
  });
  const controller = createModuleRecordsController({ getClient: () => fakeClient(routes) });
  const range = { start: ctx.today, end: ctx.today };
  controller.renderJourney(ctx, range);
  const oldList = controller.loadList("habit-records");
  await flush();
  assert.equal(pending.length, 2);
  defer = false;
  controller.invalidateHabitRecords();
  controller.renderJourney(ctx, range);
  await controller.loadList("habit-records");
  await flush();
  for (const resolve of pending) resolve([record]);
  await oldList;
  await flush();
  assert.equal(controller.state.journey.items.find(item => item.definition.key === "habit-records").record.version, 2);
  assert.equal(controller.state.lists.get("habit-records").rows[0].version, 2);
  assert.doesNotMatch(controller.renderJourney(ctx, range), /partial/);
});

test("activities screen renders an active module editor only once", async () => {
  const routes = Object.fromEntries(MODULES.map(item => [`GET ${item.resource}`, () => []]));
  routes["GET user-preferences"] = () => [preferences];
  const client = fakeClient(routes);
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.state.active = "habits";
  controller.render(ctx, ["habits"]);
  await flush();
  controller.openEditor("habits", null);

  const moduleList = controller.render(ctx, ["habits"]);
  const journeyList = controller.renderJourney(ctx, { start: ctx.today, end: ctx.today }, [], () => "", false);
  assert.equal((moduleList + journeyList).match(/data-module-form="habits"/g)?.length, 1);
});

test("settings create the owner-keyed preferences row once and record consent timestamps", async () => {
  const client = fakeClient({
    "GET user-preferences": () => [],
    "POST user-preferences": call => [{ owner_id: "server", version: 1, ...call.body }]
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.state.active = "user-preferences";
  controller.render(ctx);
  await flush();
  assert.match(controller.render(ctx), /لم تُنشأ إعداداتك/);
  controller.openEditor("user-preferences", null);
  await controller.save(fakeForm({
    story_display_name: "Mona", locale: "ar", time_zone: "Asia/Riyadh", week_starts_on: "0",
    calendar_kind: "gregorian", preferred_sleep_time: "22:30", preferred_wake_time: "06:00",
    prayer_city: "Riyadh", prayer_country: "Saudi Arabia", prayer_method: "4", asr_method: "standard",
    prayer_fajr_adjustment: "0", prayer_sunrise_adjustment: "0", prayer_dhuhr_adjustment: "0",
    prayer_asr_adjustment: "5", prayer_maghrib_adjustment: "0", prayer_isha_adjustment: "0",
    health_data_consent_at: true, prayer_recording_consent_at: false
  }));
  const post = client.calls.find(item => item.method === "POST");
  assert.equal(Object.hasOwn(post.body, "owner_id"), false);
  assert.equal(post.body.week_starts_on, 0);
  assert.equal(post.body.story_display_name, "Mona");
  assert.equal(post.body.preferred_sleep_time, "22:30");
  assert.equal(post.body.prayer_city, "Riyadh");
  assert.equal(post.body.prayer_method, "4");
  assert.equal(post.body.prayer_asr_adjustment, 5);
  assert.match(post.body.health_data_consent_at, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(post.body.prayer_recording_consent_at, null);
});

test("sensitive health and prayer data deletion is confirmed and uses owner-scoped routes", async () => {
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "POST delete-health-records": () => 5,
    "POST delete-prayer-records": () => 2
  });
  const declined = createModuleRecordsController({
    getClient: () => client,
    confirmAction: () => false
  });
  declined.render(ctx, ["user-preferences"]);
  await flush();
  const html = declined.render(ctx, ["user-preferences"]);
  assert.match(html, /data-module-delete-sensitive="health"/);
  assert.match(html, /data-module-delete-sensitive="prayer"/);
  await declined.deleteSensitiveRecords("health");
  assert.equal(client.calls.some(call => call.resource === "delete-health-records"), false);

  const controller = createModuleRecordsController({
    getClient: () => client,
    confirmAction: message => /حذف نهائياً/.test(message)
  });
  controller.render(ctx, ["user-preferences"]);
  await flush();
  controller.state.lists.set("meal-logs", { status: "ready", rows: [{}] });
  controller.state.lists.set("sleep-records", { status: "ready", rows: [{}] });
  controller.state.lists.set("activity-sessions", { status: "ready", rows: [{}] });
  await controller.deleteSensitiveRecords("health");
  assert.equal(client.calls.at(-1).resource, "delete-health-records");
  assert.equal(client.calls.at(-1).method, "POST");
  assert.deepEqual(client.calls.at(-1).body, {});
  assert.match(controller.state.notice, /حذف 5/);
  for (const key of ["meal-logs", "sleep-records", "activity-sessions"]) {
    assert.equal(controller.state.lists.has(key), false);
  }

  await controller.deleteSensitiveRecords("prayer");
  assert.equal(client.calls.at(-1).resource, "delete-prayer-records");
  assert.match(controller.state.notice, /حذف 2/);
  await controller.deleteSensitiveRecords("unknown");
});

test("legacy shopping page loads lists and items from their original resources", async () => {
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET shopping-lists": () => [{ id: "list1", title: "Groceries", status: "active", version: 1 }],
    "GET shopping-items": () => [{ id: "item1", list_id: "list1", name: "Milk", quantity: "2", checked_at: null, archived_at: null, version: 1 }]
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  const keys = ["shopping-lists", "shopping-items"];
  controller.render(ctx, keys);
  await flush();
  controller.state.active = "shopping-items";
  controller.render(ctx, keys);
  await flush();
  const html = controller.render(ctx, keys);
  assert.match(html, /Groceries/);
  assert.match(html, /Milk/);
  assert.match(html, /data-module-complete="shopping-items"/);
  assert.deepEqual(client.calls.filter(call => call.method === "GET").map(call => call.resource).sort(),
    ["shopping-items", "shopping-lists", "user-preferences"]);
});

test("goal progress combines persisted project milestones and linked non-recurring tasks", async () => {
  const project = { id: "00000000-0000-4000-8000-000000000a31", title: "مشروع", status: "active", version: 1 };
  const goal = "00000000-0000-4000-8000-000000000a32";
  const completedTask = "00000000-0000-4000-8000-000000000a33";
  const activeTask = "00000000-0000-4000-8000-000000000a34";
  const archivedTask = "00000000-0000-4000-8000-000000000a35";
  const recurringTask = "00000000-0000-4000-8000-000000000a36";
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET projects": () => [project],
    "GET goals": () => [{ id: goal, title: "هدف", status: "active", version: 1 }],
    "GET project-milestones": () => [
    { id: "m1", project_id: project.id, title: "منجز", status: "completed", version: 1 },
    { id: "m2", project_id: project.id, title: "قادم", status: "pending", version: 1 }
    ],
    "GET goal-project-links": () => [{
    goal_id: goal, project_id: project.id
    }],
    "GET goal-task-links": () => [
      { goal_id: goal, task_id: completedTask },
      { goal_id: goal, task_id: activeTask },
      { goal_id: goal, task_id: archivedTask },
      { goal_id: goal, task_id: recurringTask }
    ],
    "GET tasks": () => [
      { id: completedTask, title: "منجز", status: "completed", recurrence_rule: null, deleted_at: null },
      { id: activeTask, title: "جارٍ", status: "active", recurrence_rule: null, deleted_at: null },
      { id: archivedTask, title: "مؤرشف", status: "completed", recurrence_rule: null, deleted_at: "2026-11-20T00:00:00Z" },
      { id: recurringTask, title: "متكرر", status: "completed", recurrence_rule: "FREQ=DAILY", deleted_at: null }
    ]
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  const keys = ["projects", "goals", "project-milestones", "goal-project-links", "goal-task-links"];
  controller.render(ctx, keys);
  await flush();
  controller.state.active = "goals";
  assert.match(controller.render(ctx, keys), /2\/4 · 50%/);
});

test("a task created, linked, completed and reloaded from its source changes goal progress", async () => {
  const goal = "00000000-0000-4000-8000-000000000a37";
  const taskId = "00000000-0000-4000-8000-000000000a38";
  const rows = {
    tasks: [],
    projects: [],
    goals: [{ id: goal, title: "Daily reading", status: "active", version: 1 }],
    "project-milestones": [],
    "goal-project-links": [],
    "goal-task-links": [],
    "goal-habit-links": [],
    habits: []
  };
  const client = {
    calls: [],
    async request(resource, options = {}) {
      const method = options.method || "GET";
      const call = { resource, method, query: options.query || {}, body: options.body, expectedVersion: options.expectedVersion };
      this.calls.push(call);
      if (resource === "user-preferences" && method === "GET") return [preferences];
      if (method === "GET") {
        if (!(resource in rows)) throw Object.assign(new Error("unexpected_resource"), { status: 500 });
        return rows[resource].filter(row => !call.query.journey_id || row.journey_id === call.query.journey_id);
      }
      if (resource === "tasks" && method === "POST") {
        const row = {
          id: taskId, journey_id: call.body.journey_id, title: call.body.title,
          start_date: call.body.start_date, due_date: call.body.due_date, status: call.body.status,
          priority: call.body.priority, estimate_minutes: call.body.estimate_minutes, version: 1
        };
        rows.tasks.push(row);
        return [{ ...row }];
      }
      if (resource === "goal-task-links" && method === "POST") {
        rows[resource].push({ ...call.body });
        return [{ ...call.body }];
      }
      if (resource === "tasks" && method === "PATCH") {
        const row = rows.tasks.find(item => item.id === call.query.id);
        assert.ok(row);
        assert.equal(call.expectedVersion, row.version);
        Object.assign(row, call.body, { version: row.version + 1 });
        return [{ ...row }];
      }
      throw Object.assign(new Error("unexpected_write"), { status: 500 });
    }
  };
  const taskRepository = createTaskRepository(client);
  const created = await taskRepository.create(JOURNEY, {
    title: "Read a chapter", startDate: ctx.today, estimateMinutes: 30
  });
  assert.equal(created.id, taskId);
  assert.equal(rows.tasks.length, 1);

  const keys = ["projects", "goals", "project-milestones", "goal-project-links", "goal-task-links", "goal-habit-links"];
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.render(ctx, keys);
  await flush();
  controller.state.active = "goals";
  assert.match(controller.render(ctx, keys), /اربط الهدف بمهام/);
  assert.doesNotMatch(controller.render(ctx, keys), /0\/0|0\/1/);

  controller.openEditor("goal-task-links", null);
  await controller.save(fakeForm({ goal_id: goal, task_id: created.id }));
  controller.invalidateTasks();
  await controller.loadList("goal-task-links", { force: true });
  controller.state.active = "goals";
  assert.match(controller.render(ctx, keys), /0\/1 · 0%/);

  await taskRepository.update(created, { status: "completed" });
  controller.invalidateTasks();
  const reloaded = createModuleRecordsController({ getClient: () => client });
  reloaded.render(ctx, keys);
  await flush();
  reloaded.state.active = "goals";
  assert.match(reloaded.render(ctx, keys), /1\/1 · 100%/);
  assert.equal(client.calls.filter(call => call.resource === "tasks" && call.method === "GET").length >= 2, true);
});

test("cached goal pages reload task progress after completion and reopening", async () => {
  const goal = "00000000-0000-4000-8000-000000000a37";
  const task = { id: "00000000-0000-4000-8000-000000000a38", journey_id: JOURNEY, title: "Task", status: "active", version: 1 };
  const routes = {
    "GET user-preferences": () => [preferences],
    "GET goals": () => [{ id: goal, title: "Goal", status: "active", version: 1 }],
    "GET projects": () => [], "GET project-milestones": () => [], "GET goal-project-links": () => [],
    "GET goal-task-links": () => [{ goal_id: goal, task_id: task.id }],
    "GET tasks": () => [{ ...task }]
  };
  const controller = createModuleRecordsController({ getClient: () => fakeClient(routes) });
  const keys = ["goals", "projects", "project-milestones", "goal-project-links", "goal-task-links"];
  controller.render(ctx, keys);
  await flush();
  controller.state.active = "goals";
  assert.match(controller.render(ctx, keys), /0\/1 · 0%/);
  for (const [status, progress] of [["completed", /1\/1 · 100%/], ["active", /0\/1 · 0%/]]) {
    task.status = status;
    task.version += 1;
    controller.invalidateTasks();
    controller.render(ctx, keys);
    await flush();
    assert.match(controller.render(ctx, keys), progress);
  }
});

test("goal progress reports task-source failures instead of showing an empty or zero result", async () => {
  const goal = "00000000-0000-4000-8000-000000000a39";
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET goals": () => [{ id: goal, title: "Goal", status: "active", version: 1 }],
    "GET projects": () => [],
    "GET project-milestones": () => [],
    "GET goal-project-links": () => [],
    "GET goal-task-links": () => [],
    "GET goal-habit-links": () => [],
    "GET habits": () => [],
    "GET tasks": () => { throw Object.assign(new Error("offline"), { status: 0, code: "network_error" }); },
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  const keys = ["projects", "goals", "project-milestones", "goal-project-links", "goal-task-links", "goal-habit-links"];
  controller.render(ctx, keys);
  await flush();
  controller.state.active = "goals";
  const html = controller.render(ctx, keys);
  assert.match(html, /تعذر تحميل سجلات المهام والمشاريع لحساب تقدم الهدف/);
  assert.doesNotMatch(html, /0\/0|0\/1|progress max=/);
});

test("goal-to-task and goal-to-habit links are created through their source APIs", async () => {
  const goal = "00000000-0000-4000-8000-000000000a31";
  const task = "00000000-0000-4000-8000-000000000a32";
  const habit = "00000000-0000-4000-8000-000000000a33";
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET goals": () => [{ id: goal, title: "Goal" }],
    "GET tasks": () => [{ id: task, title: "Task" }],
    "GET habits": () => [{ id: habit, name: "Habit" }],
    "GET habit-revisions": () => [],
    "GET goal-task-links": () => [],
    "GET goal-habit-links": () => [],
    "POST goal-task-links": call => [call.body],
    "POST goal-habit-links": call => [call.body]
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  const keys = ["goals", "goal-task-links", "goal-habit-links"];
  controller.render(ctx, keys);
  await flush();
  controller.openEditor("goal-task-links", null);
  await controller.save(fakeForm({ goal_id: goal, task_id: task }));
  controller.openEditor("goal-habit-links", null);
  await controller.save(fakeForm({ goal_id: goal, habit_id: habit }));
  const writes = client.calls.filter(call => call.method === "POST");
  assert.deepEqual(writes.map(call => [call.resource, call.body]), [
    ["goal-task-links", { goal_id: goal, task_id: task }],
    ["goal-habit-links", { goal_id: goal, habit_id: habit }]
  ]);
});

test("station task links are versioned source updates and progress derives from non-recurring tasks", async () => {
  const path = "00000000-0000-4000-8000-000000000a61";
  const station = "00000000-0000-4000-8000-000000000a62";
  const rows = [
    { id: "00000000-0000-4000-8000-000000000a63", title: "First task", station_id: null, status: "completed", version: 1 },
    { id: "00000000-0000-4000-8000-000000000a64", title: "Next task", station_id: station, status: "active", version: 1 },
    { id: "00000000-0000-4000-8000-000000000a65", title: "Recurring", station_id: station, status: "completed", recurrence_rule: "FREQ=DAILY", version: 1 }
  ];
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET paths": () => [{ id: path, title: "Learning", slug: "learning" }],
    "GET stations": () => [{ id: station, path_id: path, title: "Begin", sort_order: 1 }],
    "GET tasks": () => rows.map(row => ({ ...row })),
    "PATCH tasks": call => {
      const row = rows.find(item => item.id === call.query.id);
      assert.equal(call.expectedVersion, row.version);
      Object.assign(row, call.body, { version: row.version + 1 });
      return [{ ...row }];
    }
  });
  const keys = ["journey-paths", "stations", "station-tasks"];
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.render(ctx, keys);
  await flush();
  controller.openEditor("station-tasks", controller.findRecord("station-tasks", rows[0].id));
  await controller.save(fakeForm({ station_id: station }));
  assert.equal(rows[0].station_id, station);
  assert.deepEqual(client.calls.find(call => call.method === "PATCH").body, { station_id: station });
  controller.state.active = "journey-paths";
  assert.match(controller.render(ctx, keys), /1\/2 · 50%/);
  assert.match(controller.render(ctx, keys), /المهام غير المتكررة فقط/);
  const reloaded = createModuleRecordsController({ getClient: () => client });
  reloaded.state.active = "journey-paths";
  reloaded.render(ctx, keys);
  await flush();
  assert.match(reloaded.render(ctx, keys), /1\/2 · 50%/);
  controller.openEditor("station-tasks", controller.findRecord("station-tasks", rows[0].id));
  await controller.save(fakeForm({ station_id: "" }));
  assert.equal(rows[0].station_id, null);
});

test("station link write failures preserve the edit and never show success", async () => {
  const row = { id: "00000000-0000-4000-8000-000000000a63", title: "Task", status: "active", station_id: null, version: 1 };
  const station = "00000000-0000-4000-8000-000000000a62";
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET paths": () => [],
    "GET stations": () => [{ id: station, title: "Station" }],
    "GET tasks": () => [row],
    "PATCH tasks": () => { throw Object.assign(new Error("network"), { status: 0, code: "network_error" }); }
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.render(ctx, ["station-tasks"]);
  await flush();
  controller.openEditor("station-tasks", row);
  await controller.save(fakeForm({ station_id: station }));
  assert.equal(controller.state.error, "offline");
  assert.equal(controller.state.editing.draft.station_id, station);
  assert.equal(controller.state.notice, "");
  assert.equal(row.station_id, null);
});

test("invalidating task data prevents a stale response from restoring old station progress", async () => {
  let release;
  const delayed = new Promise(resolve => { release = resolve; });
  let requests = 0;
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET paths": () => [{ id: "p", title: "Path" }],
    "GET stations": () => [{ id: "s", path_id: "p", title: "Station" }],
    "GET tasks": () => ++requests === 1 ? delayed : [{ id: "t", station_id: "s", status: "completed" }]
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  const keys = ["journey-paths", "stations", "station-tasks"];
  controller.render(ctx, keys);
  await flush();
  controller.invalidateTasks();
  controller.render(ctx, keys);
  await flush();
  release([{ id: "t", station_id: "s", status: "active" }]);
  await flush();
  assert.match(controller.render(ctx, keys), /1\/1 · 100%/);
});

test("shopping totals separate currencies and expose excluded quantities without floating point loss", () => {
  const result = shoppingTotals([
    { quantity: "3", unit_price: "0.10", price_currency: "SAR" },
    { quantity: "2", unit_price: "1.25", price_currency: "SAR" },
    { quantity: "4", unit_price: "2.50", price_currency: "USD" },
    { quantity: "2 boxes", unit_price: "8.00", price_currency: "SAR" },
    { quantity: "1", unit_price: null, price_currency: null }
  ]);
  assert.deepEqual(result, { excluded: 2, totals: [
    { currency: "SAR", amount: "2.80" }, { currency: "USD", amount: "10.00" }
  ] });
});

test("shopping list shows totals for its own items and explicitly reports exclusions", async () => {
  const listId = "00000000-0000-4000-8000-000000000a71";
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET shopping-lists": () => [{ id: listId, title: "Groceries", version: 1 }],
    "GET shopping-items": () => [
      { id: "i1", list_id: listId, quantity: "3", unit_price: 0.1, price_currency: "SAR" },
      { id: "i2", list_id: listId, quantity: "two bags", unit_price: 1, price_currency: "SAR" },
      { id: "i3", list_id: "other", quantity: "5", unit_price: 20, price_currency: "SAR" }
    ]
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.state.active = "shopping-lists";
  controller.render(ctx, ["shopping-lists", "shopping-items"]);
  await flush();
  const html = controller.render(ctx, ["shopping-lists", "shopping-items"]);
  assert.match(html, /0\.30 SAR/);
  assert.match(html, /عناصر مستبعدة[^<]*: 1/);
  assert.doesNotMatch(html, /100\.30/);
});

test("notes can link to goals through the original relationship resource", async () => {
  const note = "00000000-0000-4000-8000-000000000a81";
  const goal = "00000000-0000-4000-8000-000000000a82";
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET notes": () => [{ id: note, kind: "note", body: "A moment", version: 1 }],
    "GET goals": () => [{ id: goal, title: "Goal", version: 1 }],
    "GET note-goal-links": () => [],
    "POST note-goal-links": call => [call.body]
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.state.active = "note-goal-links";
  controller.render(ctx, ["note-goal-links"]);
  await flush();
  controller.openEditor("note-goal-links", null);
  await controller.save(fakeForm({ note_id: note, goal_id: goal }));
  assert.deepEqual(client.calls.find(call => call.method === "POST").body, { note_id: note, goal_id: goal });
});

test("notes can be created, edited, archived and recovered from the source", async () => {
  const rows = [];
  const attachmentId = "00000000-0000-4000-8000-000000000a12";
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET notes": () => rows.filter(row => !row.deleted_at).map(row => ({ ...row })),
    "GET attachments": () => [{ id: attachmentId, content_type: "application/pdf", byte_size: 1024, state: "ready", created_at: "2026-11-22T00:00:00.000Z" }],
    "GET attachment-links": () => [{ attachment_id: attachmentId, note_id: "00000000-0000-4000-8000-000000000a11" }],
    "POST notes": call => {
      const row = { id: "00000000-0000-4000-8000-000000000a11", version: 1, ...call.body };
      rows.push(row);
      return [row];
    },
    "PATCH notes": call => {
      const row = rows.find(item => item.id === call.query.id);
      Object.assign(row, call.body, { version: row.version + 1 });
      return [row];
    }
  });
  const handlers = {};
  const controller = createModuleRecordsController({ getClient: () => client });
  const keys = ["notes"];
  controller.bind({ addEventListener(name, handler) { handlers[name] = handler; } });
  controller.render(ctx, keys);
  await flush();
  controller.openEditor("notes", null);
  await controller.save(fakeForm({ kind: "note", title: "مسودة", body: "النص", url: "", note_date: "" }));
  assert.equal(rows[0].title, "مسودة");
  assert.match(controller.render(ctx, keys), /أكد الخادم حفظ السجل/);
  assert.match(controller.render(ctx, keys), /المرفقات الخاصة/);
  assert.match(controller.render(ctx, keys), /application\/pdf/);
  controller.openEditor("notes", rows[0]);
  await controller.save(fakeForm({ kind: "note", title: "مراجعة", body: "النص المعدل", url: "", note_date: "" }));
  assert.equal(rows[0].title, "مراجعة");
  const action = {
    dataset: { moduleArchive: "notes", recordId: rows[0].id },
    matches: selector => selector === "[data-module-archive]",
    closest: selector => selector === "[data-module-records]" ? {} : action
  };
  handlers.click({ target: { closest: () => action } });
  await flush();
  assert.ok(rows[0].deleted_at);
  assert.doesNotMatch(controller.render(ctx, keys), /مراجعة/);
  const reloaded = createModuleRecordsController({ getClient: () => client });
  reloaded.render(ctx, keys);
  await flush();
  assert.doesNotMatch(reloaded.render(ctx, keys), /مراجعة/);
});

test("notes search and kind filtering use loaded account records without writing data", async () => {
  const rows = [
    { id: "n1", version: 1, title: "Morning", body: "A quiet moment", kind: "note", url: null },
    { id: "n2", version: 1, title: "Idea", body: "Build a garden", kind: "idea", url: null },
    { id: "n3", version: 1, title: "Resource", body: "Read later", kind: "link", url: "https://example.test/garden" }
  ];
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET notes": () => rows,
    "GET attachments": () => [],
    "GET attachment-links": () => []
  });
  const handlers = {};
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.bind({ addEventListener(name, handler) { handlers[name] = handler; } });
  controller.state.active = "notes";
  controller.render(ctx, ["notes"]);
  await flush();
  const filter = (search, kind) => {
    const form = { elements: { search: { value: search }, kind: { value: kind } } };
    handlers.submit({ target: { closest: selector => selector === "[data-note-filter]" ? form : null }, preventDefault() {} });
  };
  filter("GARDEN", "idea");
  let html = controller.render(ctx, ["notes"]);
  assert.match(html, /data-module-record="n2"/);
  assert.doesNotMatch(html, /data-module-record="n1"|data-module-record="n3"/);
  filter("example.test", "link");
  html = controller.render(ctx, ["notes"]);
  assert.match(html, /data-module-record="n3"/);
  filter("not present", "");
  assert.match(controller.render(ctx, ["notes"]), /لا توجد ملاحظات تطابق البحث أو التصفية/);
  assert.equal(client.calls.some(call => call.method !== "GET"), false);
  controller.reset();
  assert.deepEqual(controller.state.noteFilter, { search: "", kind: "" });
});

test("a dated moment can be created, linked, edited, searched, reloaded and archived via source resources", async () => {
  const noteId = "00000000-0000-4000-8000-000000000a81";
  const goalId = "00000000-0000-4000-8000-000000000a82";
  const notes = [], links = [];
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET notes": call => notes.filter(row => call.query.include_archived === "true" || !row.deleted_at).map(row => ({ ...row })),
    "GET goals": () => [{ id: goalId, title: "Goal", version: 1 }],
    "GET note-goal-links": () => links.map(row => ({ ...row })),
    "GET attachments": () => [],
    "GET attachment-links": () => [],
    "POST notes": call => { const row = { ...call.body, id: noteId, version: 1 }; notes.push(row); return [{ ...row }]; },
    "POST note-goal-links": call => { links.push({ ...call.body }); return [{ ...call.body }]; },
    "PATCH notes": call => {
      const row = notes.find(item => item.id === call.query.id);
      assert.equal(call.expectedVersion, row.version);
      Object.assign(row, call.body, { version: row.version + 1 });
      return [{ ...row }];
    }
  });
  const handlers = {};
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.bind({ addEventListener(name, handler) { handlers[name] = handler; } });
  const keys = ["notes", "note-goal-links"];
  controller.render(ctx, keys);
  await flush();
  controller.openEditor("notes", null);
  const draft = { kind: "moment", title: "رحلة", body: "ذكرى", url: "", note_date: "" };
  await controller.save(fakeForm(draft));
  assert.equal(controller.state.error, "validation");
  assert.equal(notes.length, 0);
  draft.note_date = "2026-11-22";
  await controller.save(fakeForm(draft));
  assert.equal(notes[0].kind, "moment");
  await controller.loadList("note-goal-links", { force: true });
  controller.openEditor("note-goal-links", null);
  await controller.save(fakeForm({ note_id: noteId, goal_id: goalId }));
  assert.deepEqual(links, [{ note_id: noteId, goal_id: goalId }]);
  controller.openEditor("notes", controller.findRecord("notes", noteId));
  await controller.save(fakeForm({ ...draft, body: "ذكرى معدلة <script>alert(1)</script>" }));
  controller.state.active = "notes";
  const filter = { elements: { search: { value: "معدلة" }, kind: { value: "moment" } } };
  handlers.submit({ target: { closest: selector => selector === "[data-note-filter]" ? filter : null }, preventDefault() {} });
  assert.match(controller.render(ctx, keys), /ذكرى معدلة/);
  assert.match(controller.render(ctx, keys), /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(controller.render(ctx, keys), /<script>/);
  const fresh = createModuleRecordsController({ getClient: () => client });
  fresh.state.active = "notes";
  fresh.render(ctx, keys);
  await flush();
  assert.match(fresh.render(ctx, keys), /ذكرى معدلة/);
  assert.deepEqual(fresh.state.lists.get("note-goal-links").rows, links);
  const action = {
    dataset: { moduleArchive: "notes", recordId: noteId },
    matches: selector => selector === "[data-module-archive]",
    closest: selector => selector === "[data-module-records]" ? {} : action
  };
  handlers.click({ target: { closest: () => action } });
  await flush();
  assert.ok(notes[0].deleted_at);
  assert.doesNotMatch(controller.render(ctx, keys), /ذكرى معدلة/);
});

test("attachment deletion requires confirmation before calling private storage", async () => {
  const attachmentId = "00000000-0000-4000-8000-000000000a19";
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET notes": () => [],
    "GET attachments": () => [],
    "GET attachment-links": () => [],
    "DELETE attachments": () => ({ id: attachmentId, deleted: true })
  });
  const declined = createModuleRecordsController({
    getClient: () => client,
    confirmAction: () => false
  });
  declined.render(ctx, ["notes"]);
  await flush();
  await declined.deleteAttachment(attachmentId);
  assert.equal(client.calls.some(call => call.method === "DELETE"), false);

  const controller = createModuleRecordsController({
    getClient: () => client,
    confirmAction: message => /حذف المرفق نهائياً/.test(message)
  });
  controller.render(ctx, ["notes"]);
  await flush();
  await controller.deleteAttachment(attachmentId);
  assert.ok(client.calls.some(call => call.method === "DELETE" && call.resource === "attachments"));
  assert.match(controller.state.notice, /أكد الخادم حذف المرفق/);
});

test("note attachments and links load every page after the first 100 rows", async () => {
  const noteId = "00000000-0000-4000-8000-000000000a20";
  const resources = Array.from({ length: 101 }, (_, index) => {
    const id = `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
    return {
      id, attachment_id: id, note_id: noteId, content_type: "text/plain", byte_size: 1,
      state: "ready", deleted_at: null, created_at: `2026-11-22T00:00:00.${String(102 - index).padStart(6, "0")}Z`
    };
  });
  const attachmentOrder = [...resources].sort((a, b) =>
    b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
  const linkOrder = [...resources].sort((a, b) => b.id.localeCompare(a.id));
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET notes": () => [{ id: noteId, version: 1, kind: "note", body: "note" }],
    "GET attachments": call => {
      const { before_created_at: beforeCreatedAt, before_id: beforeId } = call.query;
      const eligible = attachmentOrder.filter(row => !beforeCreatedAt ||
        row.created_at < beforeCreatedAt || row.created_at === beforeCreatedAt && row.id < beforeId);
      return eligible.slice(0, 100);
    },
    "GET attachment-links": call => {
      const { before_id: beforeId } = call.query;
      const eligible = linkOrder.filter(row => !beforeId || row.id < beforeId);
      return eligible.slice(0, 100).map(row => ({ id: row.id, attachment_id: row.attachment_id, note_id: row.note_id }));
    }
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.render(ctx, ["notes"]);
  await flush();
  assert.equal(controller.state.attachments.status, "ready");
  assert.equal(controller.state.attachments.rows.length, 101);
  assert.equal(controller.state.attachments.links.length, 101);
  const pageCalls = client.calls.filter(call => call.method === "GET" && ["attachments", "attachment-links"].includes(call.resource));
  assert.equal(pageCalls.filter(call => call.query.before_id || call.query.before_created_at).length, 2);
  assert.equal(new Set(controller.state.attachments.rows.map(row => row.id)).size, 101);
});

test("shopping items preserve list ownership, completion and archive across reload", async () => {
  const listId = "00000000-0000-4000-8000-000000000a21";
  const rows = [];
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET shopping-lists": () => [{ id: listId, title: "البقالة", status: "active", version: 1 }],
    "GET shopping-items": () => rows.filter(row => !row.archived_at).map(row => ({ ...row })),
    "POST shopping-items": call => {
      const row = { id: "00000000-0000-4000-8000-000000000a22", version: 1, ...call.body };
      rows.push(row);
      return [row];
    },
    "PATCH shopping-items": call => {
      const row = rows.find(item => item.id === call.query.id);
      Object.assign(row, call.body, { version: row.version + 1 });
      return [row];
    }
  });
  const handlers = {};
  const keys = ["shopping-lists", "shopping-items"];
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.bind({ addEventListener(name, handler) { handlers[name] = handler; } });
  controller.render(ctx, keys);
  await flush();
  controller.state.active = "shopping-items";
  controller.render(ctx, keys);
  await flush();
  controller.openEditor("shopping-items", null);
  await controller.save(fakeForm({ list_id: listId, name: "خبز", quantity: "2", unit_price: "4.50", price_currency: "SAR" }));
  assert.equal(rows[0].list_id, listId);
  assert.equal(rows[0].name, "خبز");
  assert.equal(rows[0].unit_price, 4.5);
  assert.equal(rows[0].price_currency, "SAR");
  assert.match(controller.render(ctx, keys), /4\.5 SAR/);
  controller.openEditor("shopping-items", controller.findRecord("shopping-items", rows[0].id));
  await controller.save(fakeForm({ list_id: listId, name: "خبز", quantity: "3", unit_price: "5.25", price_currency: "SAR" }));
  assert.equal(rows[0].unit_price, 5.25);
  assert.equal(rows[0].quantity, "3");
  const click = (attribute, value) => {
    const action = {
      dataset: { [attribute]: "shopping-items", recordId: value },
      matches: selector => selector === `[data-${attribute.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}]`,
      closest: selector => selector === "[data-module-records]" ? {} : action
    };
    handlers.click({ target: { closest: () => action } });
  };
  click("moduleComplete", rows[0].id);
  await flush();
  assert.ok(rows[0].checked_at);
  click("moduleArchive", rows[0].id);
  await flush();
  assert.ok(rows[0].archived_at);
  const reloaded = createModuleRecordsController({ getClient: () => client });
  reloaded.render(ctx, keys);
  await flush();
  reloaded.state.active = "shopping-items";
  reloaded.render(ctx, keys);
  await flush();
  assert.doesNotMatch(reloaded.render(ctx, keys), /خبز/);
});

test("shopping unit prices require a valid paired currency and preserve optional clearing", () => {
  const definition = def("shopping-items");
  const base = { list_id: "00000000-0000-4000-8000-000000000a21", name: "Item", quantity: "2" };
  assert.deepEqual(buildPayload(definition, { ...base, unit_price: "", price_currency: "" }, { record: null, ctx }).payload, base);
  assert.equal(buildPayload(definition, { ...base, unit_price: "2.345", price_currency: "SAR" }, { record: null, ctx }).error, "unit_price");
  assert.equal(buildPayload(definition, { ...base, unit_price: "-1", price_currency: "SAR" }, { record: null, ctx }).error, "unit_price");
  assert.equal(buildPayload(definition, { ...base, unit_price: "4", price_currency: "" }, { record: null, ctx }).error, "price_currency");
  assert.equal(buildPayload(definition, { ...base, unit_price: "", price_currency: "SAR" }, { record: null, ctx }).error, "unit_price");
  assert.equal(buildPayload(definition, { ...base, unit_price: "4", price_currency: "sar" }, { record: null, ctx }).error, "price_currency");
  const record = { ...base, unit_price: 4, price_currency: "SAR" };
  assert.deepEqual(buildPayload(definition, { ...base, unit_price: "", price_currency: "" }, { record, ctx }).payload,
    { unit_price: null, price_currency: null });
});

test("subscriptions generate one source occurrence and do not write transactions", async () => {
  const subscription = {
    id: "sub1", name: "Cloud service", next_due_date: "2026-11-22", cadence: "monthly",
    amount: 10, currency: "SAR", status: "active", version: 1
  };
  const calls = [];
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET subscriptions": () => [subscription],
    "GET subscription-occurrences": () => [],
    "PATCH subscriptions": call => {
      Object.assign(subscription, call.body, { version: subscription.version + 1 });
      return [subscription];
    },
    "POST subscription-occurrences": call => { calls.push(call); return [{ id: "occ1", subscription_id: "sub1", period_start: "2026-11-01", due_date: "2026-11-22", status: "due", version: 1 }]; }
  });
  const handlers = {};
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.bind({ addEventListener(name, handler) { handlers[name] = handler; } });
  controller.render(ctx, ["subscriptions", "subscription-occurrences"]);
  await flush();
  assert.match(controller.render(ctx, ["subscriptions", "subscription-occurrences"]), /2026-11-22/);
  assert.match(controller.render(ctx, ["subscriptions", "subscription-occurrences"]), /مستحق اليوم · الدفع غير مؤكد/);
  assert.doesNotMatch(controller.render(ctx, ["subscriptions", "subscription-occurrences"]), /2026-12-22/);
  controller.openEditor("subscriptions", subscription);
  await controller.save(fakeForm({
    name: "Cloud service", amount: "10", currency: "SAR", cadence: "yearly",
    next_due_date: "2026-11-22", status: "active"
  }));
  assert.equal(subscription.cadence, "yearly");
  assert.equal(client.calls.find(call => call.method === "PATCH").resource, "subscriptions");
  const action = {
    dataset: { moduleCreateOccurrence: "sub1" },
    matches: selector => selector === "[data-module-create-occurrence]",
    closest: selector => selector === "[data-module-records]" ? {} : action
  };
  handlers.click({ target: { closest: () => action } });
  await flush();
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].body, { subscription_id: "sub1" });
  assert.equal(client.calls.some(call => call.resource === "financial-transactions"), false);
  assert.match(controller.render(ctx, ["subscriptions", "subscription-occurrences"]), /حُفظ الاستحقاق على الخادم/);
});

test("an identity reset discards in-flight results", async () => {
  let release;
  const client = fakeClient({
    "GET user-preferences": () => [preferences],
    "GET notes": () => new Promise(resolve => { release = () => resolve([{ id: "n1", version: 1, kind: "note", title: "سر", body: "x" }]); })
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.state.active = "notes";
  controller.render(ctx);
  await flush();
  controller.reset();
  release();
  await flush();
  assert.equal(controller.state.lists.size, 0);
});
