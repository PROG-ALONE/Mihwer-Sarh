"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { createApiClient } = require("./api-client");
const { MODULES, createModuleRecordsRepository, createModuleRecordsController, recordToDraft } = require("./module-records");
const { periodRange } = require("./task-slice");
const { ISOLATED_API_URL, assertNotPersonalHost } = require("../scripts/isolated-test-guard.cjs");

const apiBase = process.env.MIHWAR_INTEGRATION_API_URL;
const tokenA = process.env.MIHWAR_INTEGRATION_BEARER_TOKEN;
const tokenB = process.env.MIHWAR_INTEGRATION_SECOND_BEARER_TOKEN;
const supabaseUrl = process.env.MIHWAR_INTEGRATION_SUPABASE_URL;
const supabaseAnonKey = process.env.MIHWAR_INTEGRATION_SUPABASE_ANON_KEY;
const configured = Boolean(apiBase && tokenA && tokenB && supabaseUrl && supabaseAnonKey &&
  process.env.MIHWAR_INTEGRATION_ENV === "isolated-test" &&
  process.env.MIHWAR_INTEGRATION_ALLOWED_HOST && process.env.MIHWAR_INTEGRATION_SUPABASE_ALLOWED_HOST);

function base() {
  const url = new URL(apiBase);
  if (url.host !== process.env.MIHWAR_INTEGRATION_ALLOWED_HOST) throw new Error("Integration host mismatch");
  assertNotPersonalHost(url.host);
  if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("Remote tests require HTTPS");
  return url.href.replace(/\/$/, "");
}

function localSupabaseBase() {
  const url = new URL(supabaseUrl);
  if (url.host !== process.env.MIHWAR_INTEGRATION_SUPABASE_ALLOWED_HOST ||
      url.protocol !== "http:" || url.origin !== ISOLATED_API_URL) {
    throw new Error("Direct database assertions require the isolated local Supabase host");
  }
  return url.href.replace(/\/$/, "");
}

const client = token => createApiClient({ baseUrl: base(), sessionProvider: { getAccessToken: async () => token }, maxGetRetries: 0 });

function form(draft) {
  const elements = {};
  const boxes = [];
  for (const [name, value] of Object.entries(draft)) {
    if (Array.isArray(value)) for (const day of [0, 1, 2, 3, 4, 5, 6]) boxes.push({ name, value: String(day), checked: value.includes(day) });
    else elements[name] = typeof value === "boolean" ? { checked: value } : { value: String(value) };
  }
  return { elements, querySelectorAll: selector => boxes.filter(box => selector === `[name="${box.name}"]`) };
}

async function journeyFor(api, stamp) {
  const journeys = await api.request("journeys", { query: { limit: 100 } });
  const active = journeys.find(item => item.status === "active");
  if (active) return active;
  return (await api.request("journeys", { method: "POST", body: { title: `Temporary ${stamp}`, time_zone: "Asia/Riyadh", status: "active" } }))[0];
}

async function saveThrough(controller, key, record, draft) {
  controller.openEditor(key, record);
  await controller.save(form({ ...controller.state.editing.draft, ...draft }));
  assert.equal(controller.state.error, "", `${key} save failed: ${controller.state.error} ${controller.state.editing?.invalid || ""}`);
  assert.equal(controller.state.editing, null, `${key} editor stayed open`);
}

async function reloadedRows(token, ctx, key) {
  const fresh = createModuleRecordsController({ getClient: () => client(token) });
  fresh.render(ctx);
  await fresh.loadList(key, { force: true });
  const list = fresh.state.lists.get(key);
  assert.equal(list.status, "ready", `${key} reload status ${list.status} ${list.error || ""}`);
  return list.rows;
}

test("core editable Mihwar modules persist through the real API, survive reload and stay isolated", { skip: !configured }, async () => {
  const stamp = `modules-${randomUUID()}`;
  const apiA = client(tokenA);
  const apiB = client(tokenB);
  const journey = await journeyFor(apiA, stamp);
  const day = `2031-0${1 + Math.floor(Math.random() * 9)}-1${Math.floor(Math.random() * 9)}`;
  const ctx = { journeyId: journey.id, timeZone: "Asia/Riyadh", today: day, language: "en" };
  const controller = createModuleRecordsController({ getClient: () => apiA });
  controller.render(ctx);
  await controller.loadList("user-preferences", { force: true });

  const prefs = controller.state.lists.get("user-preferences").rows[0] || null;
  await saveThrough(controller, "user-preferences", prefs, {
    locale: "ar", time_zone: "Asia/Riyadh", week_starts_on: "6", calendar_kind: "gregorian", asr_method: "standard",
    health_data_consent_at: true, prayer_recording_consent_at: true
  });
  const [savedPrefs] = await reloadedRows(tokenA, ctx, "user-preferences");
  assert.equal(savedPrefs.week_starts_on, 6);
  assert.ok(savedPrefs.health_data_consent_at && savedPrefs.prayer_recording_consent_at);

  const cases = [
    ["daily-reflections", { local_date: day, intention: `${stamp} intent`, mood: "good", note: "" }, { intention: `${stamp} intent 2` }, "intention"],
    ["habits", { name: `${stamp} habit`, start_date: day, end_date: "", status: "active", frequency: "daily", days: [0, 1, 2, 3, 4, 5, 6], target: "1", unit: "times", effective_date: day },
      { name: `${stamp} habit 2` }, "name"],
    ["calendar-events", { title: `${stamp} event`, details: "", start_at: `${day}T09:00`, end_at: `${day}T10:00`, recurrence_rule: "" },
      { start_at: `${day}T11:00`, end_at: `${day}T12:30`, recurrence_rule: "FREQ=WEEKLY" }, "recurrence_rule"],
    ["projects", { title: `${stamp} project`, description: "", start_date: "", target_date: day, status: "active" }, { status: "paused" }, "status"],
    ["goals", { title: `${stamp} goal`, description: "", time_horizon: "medium", start_date: day, target_date: "", status: "active" }, { title: `${stamp} goal 2` }, "title"],
    ["study-courses", { title: `${stamp} course`, provider: "Sarh", status: "active" }, { provider: "Mihwar" }, "provider"],
    ["sleep-records", { wake_local_date: day, sleep_start_at: `${day}T00:30`, wake_at: `${day}T07:00`, notes: "" }, { notes: "rested" }, "notes"],
    ["meal-logs", { occurred_at: `${day}T13:00`, meal_type: "lunch", description: `${stamp} meal` }, { description: `${stamp} meal 2` }, "description"],
    ["prayer-records", { local_date: day, prayer_key: "fajr", fard_units: "2", target_fard: "2", before_units: "0", target_before: "2", after_units: "0", target_after: "0" },
      { before_units: "2" }, "before_units"],
    ["notes", { kind: "idea", title: `${stamp} note`, body: "body", url: "", note_date: day }, { body: "body 2" }, "body"],
    ["financial-accounts", { name: `${stamp} account`, currency: "SAR", opening_balance: "100", status: "active" }, { name: `${stamp} account 2` }, "name"],
    ["finance-categories", { name: `${stamp} cat`, transaction_kind: "expense" }, { name: `${stamp} cat 2` }, "name"],
    ["budgets", { name: `${stamp} budget`, currency: "SAR", period_kind: "monthly", start_date: day, end_date: "" }, { name: `${stamp} budget 2` }, "name"],
    ["subscriptions", { name: `${stamp} sub`, amount: "15", currency: "SAR", cadence: "monthly", next_due_date: day, status: "active" }, { amount: "20" }, "amount"],
    ["shopping-lists", { title: `${stamp} list`, status: "active" }, { title: `${stamp} list 2` }, "title"]
  ];

  for (const [key, draft, change, checkField] of cases) {
    await saveThrough(controller, key, null, draft);
    const created = (await reloadedRows(tokenA, ctx, key)).find(row =>
      Object.values(row).some(value => typeof value === "string" && value.includes(stamp)) ||
      (key === "sleep-records" && row.wake_local_date === day) || (key === "prayer-records" && row.local_date === day && row.prayer_key === "fajr"));
    assert.ok(created, `${key} not found after reload`);
    await controller.loadList(key, { force: true });
    const editable = controller.findRecord(key, created.id);
    await saveThrough(controller, key, editable, { ...recordToDraft(MODULES.find(item => item.key === key), editable, ctx), ...change });
    const updated = (await reloadedRows(tokenA, ctx, key)).find(row => row.id === created.id);
    assert.ok(updated.version > created.version, `${key} version did not advance`);
    const expected = change[checkField];
    assert.equal(String(updated[checkField]), String(expected), `${key}.${checkField} not persisted`);

    const peek = await apiB.request(key, { query: { id: created.id, limit: 1 } }).catch(error => error);
    assert.ok(Array.isArray(peek) ? peek.length === 0 : peek.status >= 400, `${key} leaked to user B`);
    const forged = await apiB.request(key, { method: "PATCH", query: { id: created.id }, body: { [checkField]: updated[checkField] }, expectedVersion: updated.version })
      .then(() => null, error => error);
    assert.ok(forged && forged.status >= 400, `${key} user B could patch user A's row`);
  }

  await controller.loadList("habits", { force: true });
  const habit = controller.state.lists.get("habits").rows.find(row => row.name === `${stamp} habit 2`);
  const nextDay = new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  await saveThrough(controller, "habits", habit, { ...recordToDraft(MODULES.find(item => item.key === "habits"), habit, ctx),
    frequency: "custom", days: [1, 3], target: "3", unit: "pages", effective_date: nextDay });
  const revisions = await apiA.request("habit-revisions", { query: { journey_id: journey.id, limit: 100 } });
  const revision = revisions.find(row => row.habit_id === habit.id && row.effective_date === nextDay);
  assert.ok(revision && revision.frequency === "custom" && Number(revision.target) === 3, "habit schedule revision not persisted");
  const baseHabit = (await apiA.request("habits", { query: { id: habit.id, limit: 1 } }))[0];
  assert.equal(baseHabit.frequency, "daily", "a future schedule change must not rewrite earlier days");

  const appendOnly = createModuleRecordsController({ getClient: () => apiA });
  appendOnly.render(ctx);
  await saveThrough(appendOnly, "study-sessions", null, { started_at: `${day}T15:00`, ended_at: `${day}T16:00`, focus_minutes: "50", notes: stamp });
  await saveThrough(appendOnly, "activity-sessions", null, { activity_type: `${stamp} walk`, started_at: `${day}T17:00`, ended_at: "", duration_minutes: "30", notes: "" });

  const ownerForgery = await apiA.request("notes", { method: "POST", body: { journey_id: journey.id, kind: "note", body: "x", owner_id: "00000000-0000-4000-8000-000000000002" } })
    .then(() => null, error => error);
  assert.ok(ownerForgery && ownerForgery.status === 400, "owner_id from the client must be rejected");

  const journeyView = createModuleRecordsController({ getClient: () => apiA });
  journeyView.render(ctx);
  journeyView.renderJourney(ctx, { start: day, end: day });
  for (let i = 0; i < 200 && journeyView.state.journey.status !== "ready"; i += 1) await new Promise(resolve => setTimeout(resolve, 25));
  assert.equal(journeyView.state.journey.status, "ready", journeyView.state.journey.error);
  const sources = new Set(journeyView.state.journey.items.map(item => item.definition.key));
  for (const key of ["daily-reflections", "study-sessions", "activity-sessions", "sleep-records", "meal-logs", "prayer-records"]) {
    assert.ok(sources.has(key), `journey is missing ${key}`);
  }
  assert.ok(journeyView.state.journey.items.every(item => item.date === day));

  const journeyB = createModuleRecordsController({ getClient: () => apiB });
  const listB = await apiB.request("journeys", { query: { limit: 100 } });
  const ownB = listB.find(item => item.status === "active");
  if (ownB) {
    journeyB.render({ ...ctx, journeyId: ownB.id });
    journeyB.renderJourney({ ...ctx, journeyId: ownB.id }, { start: day, end: day });
    for (let i = 0; i < 200 && journeyB.state.journey.status !== "ready"; i += 1) await new Promise(resolve => setTimeout(resolve, 25));
    assert.ok(journeyB.state.journey.items.every(item => !JSON.stringify(item.record).includes(stamp)));
  }
  const crossJourney = await apiB.request("meal-logs", { query: { journey_id: journey.id, limit: 100 } }).catch(error => error);
  assert.ok(Array.isArray(crossJourney) ? crossJourney.length === 0 : crossJourney.status >= 400);
});

test("a dated moment and its goal link survive a fresh controller and remain owner isolated", { skip: !configured }, async () => {
  const apiA = client(tokenA);
  const apiB = client(tokenB);
  const stamp = `moment-${randomUUID()}`;
  const journey = await journeyFor(apiA, stamp);
  const context = { journeyId: journey.id, timeZone: "Asia/Riyadh", today: "2031-06-15", language: "en" };
  const goal = (await apiA.request("goals", {
    method: "POST", body: { title: stamp, time_horizon: "short", start_date: context.today, status: "active" }
  }))[0];
  const controller = createModuleRecordsController({ getClient: () => apiA });
  const keys = ["notes", "note-goal-links"];
  controller.render(context, keys);
  await saveThrough(controller, "notes", null, {
    kind: "moment", title: stamp, body: "Original memory", url: "", note_date: context.today
  });
  const moment = (await reloadedRows(tokenA, context, "notes")).find(row => row.title === stamp);
  assert.ok(moment?.id);
  assert.equal(moment.kind, "moment");
  assert.equal(moment.note_date, context.today);
  await controller.loadList("notes", { force: true });
  await controller.loadList("goals", { force: true });
  await saveThrough(controller, "note-goal-links", null, { note_id: moment.id, goal_id: goal.id });
  const linked = (await reloadedRows(tokenA, context, "note-goal-links"))
    .find(row => row.note_id === moment.id && row.goal_id === goal.id);
  assert.ok(linked);
  await controller.loadList("notes", { force: true });
  const current = controller.findRecord("notes", moment.id);
  await saveThrough(controller, "notes", current, {
    ...recordToDraft(MODULES.find(item => item.key === "notes"), current, context),
    body: "Edited memory"
  });
  const fresh = createModuleRecordsController({ getClient: () => apiA });
  const handlers = {};
  fresh.bind({ addEventListener(name, handler) { handlers[name] = handler; } });
  fresh.state.active = "notes";
  fresh.render(context, keys);
  await fresh.loadList("notes", { force: true });
  const filter = { elements: { search: { value: "Edited memory" }, kind: { value: "moment" } } };
  handlers.submit({ target: { closest: selector => selector === "[data-note-filter]" ? filter : null }, preventDefault() {} });
  assert.match(fresh.render(context, keys), /Edited memory/);
  assert.deepEqual(await apiB.request("notes", { query: { id: moment.id, limit: 1 } }), []);
  const foreignUpdate = await apiB.request("notes", {
    method: "PATCH", query: { id: moment.id }, expectedVersion: moment.version + 1,
    body: { body: "foreign edit" }
  }).then(() => null, error => error);
  assert.ok(foreignUpdate && foreignUpdate.status >= 400);
  await fresh.archiveRecord("notes", moment.id);
  assert.equal(fresh.state.error, "");
  const archived = await apiA.request("notes", { query: { id: moment.id, include_archived: "true", limit: 1 } });
  assert.ok(archived[0]?.deleted_at);
});

test("shopping items preserve list relationships, completion, archive and owner isolation", { skip: !configured }, async () => {
  const apiA = client(tokenA);
  const apiB = client(tokenB);
  const stamp = `shopping-${randomUUID()}`;
  const list = (await apiA.request("shopping-lists", {
    method: "POST",
    body: { title: stamp, status: "active" }
  }))[0];
  assert.ok(list?.id, "shopping list was not created");

  const journey = await journeyFor(apiA, stamp);
  const ctx = { journeyId: journey.id, timeZone: "Asia/Riyadh", today: "2031-06-15", language: "en" };
  const controller = createModuleRecordsController({ getClient: () => apiA });
  controller.render(ctx);
  await controller.loadList("shopping-lists", { force: true });
  await saveThrough(controller, "shopping-items", null, { list_id: list.id, name: `${stamp} apples`, quantity: "3" });
  await saveThrough(controller, "shopping-items", null, { list_id: list.id, name: `${stamp} bread`, quantity: "1 loaf" });
  const createdItems = await reloadedRows(tokenA, ctx, "shopping-items");
  const first = createdItems.find(item => item.name === `${stamp} apples`);
  const second = createdItems.find(item => item.name === `${stamp} bread`);
  assert.ok(first?.id && second?.id && first.id !== second.id);
  assert.equal(first.list_id, list.id);

  let items = await apiA.request("shopping-items", { query: { list_id: list.id, limit: 100 } });
  assert.equal(items.filter(item => item.name.startsWith(stamp)).length, 2);

  const updated = (await apiA.request("shopping-items", {
    method: "PATCH",
    query: { id: first.id },
    expectedVersion: first.version,
    body: { quantity: "4" }
  }))[0];
  assert.equal(updated.quantity, "4");
  assert.ok(updated.version > first.version);

  const completed = (await apiA.request("shopping-items", {
    method: "PATCH",
    query: { id: first.id },
    expectedVersion: updated.version,
    body: { checked_at: new Date().toISOString() }
  }))[0];
  assert.ok(completed.checked_at);

  const archived = (await apiA.request("shopping-items", {
    method: "PATCH",
    query: { id: second.id },
    expectedVersion: second.version,
    body: { archived_at: new Date().toISOString() }
  }))[0];
  assert.ok(archived.archived_at);
  const reloaded = await apiA.request("shopping-items", { query: { list_id: list.id, limit: 100 } });
  assert.equal(reloaded.find(item => item.id === first.id)?.quantity, "4");
  assert.ok(reloaded.find(item => item.id === first.id)?.checked_at);
  assert.equal(reloaded.find(item => item.id === second.id), undefined, "archived items must stay out of active list reads");
  assert.equal(reloaded.filter(item => item.name.startsWith(stamp)).length, 1);

  const foreignRead = await apiB.request("shopping-items", { query: { list_id: list.id, limit: 100 } });
  assert.equal(foreignRead.length, 0, "another user must not read this list's items");
  const foreignUpdate = await apiB.request("shopping-items", {
    method: "PATCH",
    query: { id: first.id },
    expectedVersion: completed.version,
    body: { quantity: "forged" }
  }).then(() => null, error => error);
  assert.equal(foreignUpdate?.status, 409, "another user must not edit the item");
  const foreignArchive = await apiB.request("shopping-items", {
    method: "PATCH",
    query: { id: first.id },
    expectedVersion: completed.version,
    body: { archived_at: new Date().toISOString() }
  }).then(() => null, error => error);
  assert.equal(foreignArchive?.status, 409, "another user must not archive the item");
  const ownerStillHasItem = await apiA.request("shopping-items", { query: { id: first.id, limit: 1 } });
  assert.equal(ownerStillHasItem[0]?.checked_at, completed.checked_at);
  assert.equal(ownerStillHasItem[0]?.archived_at, null, "foreign archive must not change the owner's item");

  const ownerForgery = await apiA.request("shopping-items", {
    method: "POST",
    body: { owner_id: "00000000-0000-4000-8000-000000000002", list_id: list.id, name: `${stamp} forged` }
  }).then(() => null, error => error);
  assert.ok(ownerForgery && ownerForgery.status === 400, "client-supplied owner ids must be rejected");
});

test("module archives preserve rows, filter active lists and remain owner-scoped", { skip: !configured }, async () => {
  const apiA = client(tokenA);
  const apiB = client(tokenB);
  const stamp = `archive-${randomUUID()}`;
  const journey = await journeyFor(apiA, stamp);
  const day = "2031-06-15";
  const ctx = { journeyId: journey.id, timeZone: "Asia/Riyadh", today: day, language: "en" };
  const cases = [
    ["habits", { journey_id: journey.id, name: `${stamp} habit`, start_date: day, status: "paused" }, "deleted_at"],
    ["calendar-events", { journey_id: journey.id, title: stamp, start_at: `${day}T09:00:00.000Z`, end_at: `${day}T10:00:00.000Z`, time_zone: "Asia/Riyadh" }, "deleted_at"],
    ["projects", { title: stamp, status: "active" }, "deleted_at"],
    ["goals", { title: stamp, time_horizon: "short", start_date: day }, "deleted_at"],
    ["study-courses", { journey_id: journey.id, title: stamp }, "deleted_at"],
    ["meal-logs", { journey_id: journey.id, occurred_at: `${day}T13:00:00.000Z`, time_zone: "Asia/Riyadh", meal_type: "lunch", description: stamp }, "deleted_at"],
    ["notes", { kind: "note", body: stamp }, "deleted_at"],
    ["financial-accounts", { name: stamp, currency: "SAR" }, "deleted_at"],
    ["finance-categories", { name: stamp, transaction_kind: "expense" }, "archived_at"],
    ["budgets", { name: stamp, currency: "SAR", period_kind: "monthly", start_date: day }, "deleted_at"],
    ["shopping-lists", { title: stamp }, "deleted_at"]
  ];

  const controller = createModuleRecordsController({ getClient: () => apiA });
  controller.render(ctx);
  for (const [key, body, archiveColumn] of cases) {
    const [created] = await apiA.request(key, { method: "POST", body });
    assert.ok(created?.id, `${key} was not created`);
    let linkedMilestone = null;
    if (key === "projects") {
      [linkedMilestone] = await apiA.request("project-milestones", {
        method: "POST", body: { project_id: created.id, title: `${stamp} milestone`, status: "pending" }
      });
    }
    await controller.loadList(key, { force: true });
    assert.ok(controller.findRecord(key, created.id), `${key} was not loaded before archiving`);
    await controller.archiveRecord(key, created.id);
    assert.equal(controller.state.error, "", `${key} archive failed`);
    if (key === "habits") {
      const archivedHabit = await apiA.request(key, { query: { id: created.id, include_archived: "true", limit: 1 } });
      assert.equal(archivedHabit[0]?.status, "paused", "archiving a habit must preserve its prior status");
    }

    const activeRows = await apiA.request(key, { query: { id: created.id, limit: 1 } });
    assert.deepEqual(activeRows, [], `${key} archive remained in the active list`);
    const archivedRows = await apiA.request(key, { query: { id: created.id, include_archived: "true", limit: 1 } });
    assert.equal(archivedRows[0]?.id, created.id, `${key} was not readable in the owner's archive`);
    const competingRestore = await Promise.all([
      apiA.request(key, {
        method: "PATCH", query: { id: created.id }, expectedVersion: archivedRows[0].version,
        body: { [archiveColumn]: archivedRows[0][archiveColumn] }
      }).then(() => "saved", error => error.status),
      apiA.request(key, {
        method: "PATCH", query: { id: created.id }, expectedVersion: archivedRows[0].version,
        body: { [archiveColumn]: archivedRows[0][archiveColumn] }
      }).then(() => "saved", error => error.status)
    ]);
    assert.deepEqual(competingRestore.sort((a, b) => String(a).localeCompare(String(b))), [409, "saved"], `${key} concurrent updates must be version guarded`);
    const afterRace = await apiA.request(key, { query: { id: created.id, include_archived: "true", limit: 1 } });
    assert.equal(afterRace[0]?.id, created.id, `${key} concurrent update lost the owner record`);
    if (linkedMilestone) {
      const linked = await apiA.request("project-milestones", { query: { id: linkedMilestone.id, limit: 1 } });
      assert.equal(linked[0]?.project_id, created.id, "archiving a project must preserve its milestone relationship");
    }

    controller.state.archivedView = true;
    await controller.loadList(key, { force: true, includeArchived: true });
    await controller.archiveRecord(key, created.id, true);
    assert.equal(controller.state.error, "", `${key} restore failed`);
    const restoredRows = await apiA.request(key, { query: { id: created.id, limit: 1 } });
    assert.equal(restoredRows[0]?.id, created.id, `${key} was not restored to the active list`);
    if (key === "habits") {
      assert.equal(restoredRows[0]?.status, "paused", "restoring a habit must recover its prior status");
      controller.state.archivedView = false;
      await controller.loadList(key, { force: true });
      await controller.archiveRecord(key, created.id);
      assert.equal(controller.state.error, "", "repeated habit archive failed");
      controller.state.archivedView = true;
      await controller.loadList(key, { force: true, includeArchived: true });
      await controller.archiveRecord(key, created.id, true);
      const repeatedRestore = await apiA.request(key, { query: { id: created.id, limit: 1 } });
      assert.equal(repeatedRestore[0]?.status, "paused", "repeated archive/restore must preserve habit status");
    }
    const staleRestore = await apiA.request(key, {
      method: "PATCH", query: { id: created.id }, expectedVersion: created.version,
      body: { [archiveColumn]: null }
    }).then(() => null, error => error);
    assert.ok(staleRestore && staleRestore.status >= 400, `${key} stale restore must not overwrite a newer version`);

    const foreignRows = await apiB.request(key, { query: { id: created.id, limit: 1 } });
    assert.deepEqual(foreignRows, [], `${key} leaked to another user`);
    const foreignUpdate = await apiB.request(key, {
      method: "PATCH", query: { id: created.id }, expectedVersion: created.version,
      body: { [archiveColumn]: new Date().toISOString() }
    }).then(() => null, error => error);
    assert.ok(foreignUpdate && foreignUpdate.status >= 400, `${key} was modifiable by another user`);
    controller.state.archivedView = false;
  }

  const [list] = await apiA.request("shopping-lists", { method: "POST", body: { title: `${stamp} items` } });
  const [item] = await apiA.request("shopping-items", {
    method: "POST", body: { list_id: list.id, name: `${stamp} item` }
  });
  await controller.loadList("shopping-items", { force: true });
  await controller.archiveRecord("shopping-items", item.id);
  assert.deepEqual(await apiA.request("shopping-items", { query: { id: item.id, limit: 1 } }), []);
  controller.state.archivedView = true;
  await controller.loadList("shopping-items", { force: true, includeArchived: true });
  assert.ok(controller.findRecord("shopping-items", item.id));
  await controller.archiveRecord("shopping-items", item.id, true);
  const restoredItem = await apiA.request("shopping-items", { query: { id: item.id, limit: 1 } });
  assert.equal(restoredItem[0]?.list_id, list.id);
  assert.deepEqual(await apiB.request("shopping-items", { query: { id: item.id, include_archived: "true", limit: 1 } }), []);

  const recordDay = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const [habitWithRecord] = await apiA.request("habits", {
    method: "POST", body: { journey_id: journey.id, name: `${stamp} history habit`, start_date: recordDay, status: "active" }
  });
  const [habitRecord] = await apiA.request("habit-records", {
    method: "POST", body: { habit_id: habitWithRecord.id, local_date: recordDay, status: "completed", amount: 1 }
  });
  controller.state.active = "habits";
  controller.state.archivedView = false;
  await controller.loadList("habits", { force: true, includeArchived: false });
  await controller.archiveRecord("habits", habitWithRecord.id);
  const historyWhileArchived = await apiA.request("habit-records", { query: { id: habitRecord.id, limit: 1 } });
  assert.equal(historyWhileArchived[0]?.habit_id, habitWithRecord.id, "archiving a habit must preserve its historical records");
  controller.state.archivedView = true;
  await controller.loadList("habits", { force: true, includeArchived: true });
  await controller.archiveRecord("habits", habitWithRecord.id, true);
  const restoredHistory = await apiA.request("habit-records", { query: { id: habitRecord.id, limit: 1 } });
  assert.equal(restoredHistory[0]?.id, habitRecord.id, "restoring a habit must keep its historical record");

  const [legacyArchivedHabit] = await apiA.request("habits", {
    method: "POST", body: { journey_id: journey.id, name: `${stamp} legacy archived habit`, start_date: recordDay, status: "archived" }
  });
  assert.deepEqual(await apiA.request("habits", { query: { id: legacyArchivedHabit.id, limit: 1 } }), []);
  const legacyArchive = await apiA.request("habits", {
    query: { id: legacyArchivedHabit.id, include_archived: "true", limit: 1 }
  });
  assert.equal(legacyArchive[0]?.status, "archived");
  controller.state.archivedView = true;
  await controller.loadList("habits", { force: true, includeArchived: true });
  await controller.archiveRecord("habits", legacyArchivedHabit.id, true);
  const restoredLegacyHabit = await apiA.request("habits", { query: { id: legacyArchivedHabit.id, limit: 1 } });
  assert.equal(restoredLegacyHabit[0]?.status, "active", "legacy archived habits restore to the safe active default");
});

test("study lessons, budget limits, subtasks and all relationship modules persist through the UI repository", {
  skip: !configured
}, async () => {
  const apiA = client(tokenA);
  const apiB = client(tokenB);
  const stamp = `related-modules-${randomUUID()}`;
  const journey = await journeyFor(apiA, stamp);
  const day = "2031-07-12";
  const ctx = { journeyId: journey.id, timeZone: "Asia/Riyadh", today: day, language: "en" };
  const [goal] = await apiA.request("goals", {
    method: "POST", body: { title: `${stamp} goal`, time_horizon: "short", start_date: day }
  });
  const [project] = await apiA.request("projects", { method: "POST", body: { title: `${stamp} project` } });
  const [task] = await apiA.request("tasks", {
    method: "POST", body: { journey_id: journey.id, title: `${stamp} task`, start_date: day }
  });
  const [habit] = await apiA.request("habits", {
    method: "POST", body: { journey_id: journey.id, name: `${stamp} habit`, start_date: day }
  });
  const [note] = await apiA.request("notes", {
    method: "POST", body: { kind: "note", title: `${stamp} note`, body: stamp }
  });
  const [course] = await apiA.request("study-courses", {
    method: "POST", body: { journey_id: journey.id, title: `${stamp} course` }
  });
  const [budget] = await apiA.request("budgets", {
    method: "POST", body: { name: `${stamp} budget`, currency: "SAR", period_kind: "monthly", start_date: day }
  });
  const [category] = await apiA.request("finance-categories", {
    method: "POST", body: { name: `${stamp} category`, transaction_kind: "expense" }
  });

  const controller = createModuleRecordsController({ getClient: () => apiA });
  controller.render(ctx, ["goal-task-links", "goal-habit-links", "note-goal-links", "note-task-links",
    "note-project-links", "study-lessons", "budget-category-limits", "task-subtasks"]);
  const links = [
    ["goal-task-links", { goal_id: goal.id, task_id: task.id }],
    ["goal-habit-links", { goal_id: goal.id, habit_id: habit.id }],
    ["note-goal-links", { note_id: note.id, goal_id: goal.id }],
    ["note-task-links", { note_id: note.id, task_id: task.id }],
    ["note-project-links", { note_id: note.id, project_id: project.id }]
  ];

  for (const [key, draft] of links) {
    await saveThrough(controller, key, null, draft);
    const rows = await apiA.request(key, { query: { limit: 100 } });
    const saved = rows.find(row => Object.values(draft).every((value, index) =>
      value === row[Object.keys(draft)[index]]));
    assert.ok(saved, `${key} did not persist through the module repository`);
    assert.deepEqual(await apiB.request(key, { query: { limit: 100 } }), [], `${key} leaked to the second user`);
    assert.equal(MODULES.find(definition => definition.key === key).editable, false, `${key} must remain append-only`);
  }

  await saveThrough(controller, "study-lessons", null, {
    course_id: course.id, title: `${stamp} lesson`, sort_order: "1", status: "pending"
  });
  const [lesson] = await apiA.request("study-lessons", { query: { limit: 100 } });
  assert.equal(lesson.title, `${stamp} lesson`);
  assert.deepEqual(await apiB.request("study-lessons", { query: { id: lesson.id, limit: 1 } }), []);
  await controller.loadList("study-lessons", { force: true });
  await saveThrough(controller, "study-lessons", controller.findRecord("study-lessons", lesson.id), {
    course_id: course.id, title: `${stamp} lesson updated`, sort_order: "1", status: "completed"
  });
  assert.equal((await apiA.request("study-lessons", { query: { id: lesson.id, limit: 1 } }))[0]?.status, "completed");
  assert.deepEqual(await apiB.request("study-lessons", { query: { id: lesson.id, limit: 1 } }), []);

  await saveThrough(controller, "budget-category-limits", null, {
    budget_id: budget.id, category_id: category.id, amount_limit: "125.50"
  });
  const [limit] = await apiA.request("budget-category-limits", { query: { limit: 100 } });
  assert.equal(Number(limit.amount_limit), 125.5);
  assert.deepEqual(await apiB.request("budget-category-limits", { query: { id: limit.id, limit: 1 } }), []);
  await controller.loadList("budget-category-limits", { force: true });
  await saveThrough(controller, "budget-category-limits", controller.findRecord("budget-category-limits", limit.id), {
    budget_id: budget.id, category_id: category.id, amount_limit: "150.00"
  });
  assert.equal(Number((await apiA.request("budget-category-limits", { query: { id: limit.id, limit: 1 } }))[0]?.amount_limit), 150);
  assert.deepEqual(await apiB.request("budget-category-limits", { query: { id: limit.id, limit: 1 } }), []);

  await saveThrough(controller, "task-subtasks", null, {
    task_id: task.id, title: `${stamp} subtask`, due_date: day, sort_order: "0"
  });
  let [subtask] = await apiA.request("task-subtasks", { query: { journey_id: journey.id, limit: 100 } });
  assert.equal(subtask.title, `${stamp} subtask`);
  await controller.loadList("task-subtasks", { force: true });
  await saveThrough(controller, "task-subtasks", controller.findRecord("task-subtasks", subtask.id), {
    task_id: task.id, title: `${stamp} subtask updated`, due_date: day, sort_order: "1"
  });
  subtask = (await apiA.request("task-subtasks", { query: { id: subtask.id, journey_id: journey.id, limit: 1 } }))[0];
  assert.equal(subtask.title, `${stamp} subtask updated`);
  const foreignUpdate = await apiB.request("task-subtasks", {
    method: "PATCH", query: { id: subtask.id }, expectedVersion: subtask.version, body: { title: "foreign update" }
  }).then(() => null, error => error);
  assert.ok(foreignUpdate && foreignUpdate.status >= 400, "another user must not update this subtask");
  await controller.archiveRecord("task-subtasks", subtask.id);
  assert.deepEqual(await apiA.request("task-subtasks", { query: { id: subtask.id, journey_id: journey.id, limit: 1 } }), []);
  const archived = await apiA.request("task-subtasks", { query: { id: subtask.id, journey_id: journey.id, include_archived: "true", limit: 1 } });
  assert.equal(archived[0]?.id, subtask.id);
  controller.state.archivedView = true;
  await controller.loadList("task-subtasks", { force: true, includeArchived: true });
  await controller.archiveRecord("task-subtasks", subtask.id, true);
  assert.equal((await apiA.request("task-subtasks", { query: { id: subtask.id, journey_id: journey.id, limit: 1 } }))[0]?.id, subtask.id);
  assert.deepEqual(await apiB.request("task-subtasks", { query: { id: subtask.id, limit: 1 } }), []);
});

test("all composite-key relationships paginate, isolate owners and restrict parent deletion", { skip: !configured, timeout: 180_000 }, async () => {
  const stamp = `relationship-pages-${randomUUID()}`;
  const apiA = client(tokenA);
  const apiB = client(tokenB);
  const journey = await journeyFor(apiA, stamp);
  const createRows = async (resource, count, makeBody) => {
    const records = [];
    for (let start = 0; start < count; start += 10) {
      const batch = await Promise.all(Array.from({ length: Math.min(10, count - start) }, (_, offset) =>
        apiA.request(resource, { method: "POST", body: makeBody(start + offset) })
      ));
      records.push(...batch.map(rows => rows[0]));
    }
    assert.equal(records.length, count, `${resource} fixture count`);
    assert.ok(records.every(record => record?.id), `${resource} fixture IDs`);
    return records;
  };
  const goals = await createRows("goals", 101, index => ({
    title: `${stamp} goal ${index}`, time_horizon: "short", start_date: "2031-01-01"
  }));
  const projects = await createRows("projects", 101, index => ({ title: `${stamp} project ${index}` }));
  const tasks = await createRows("tasks", 101, index => ({
    journey_id: journey.id, title: `${stamp} task ${index}`, start_date: "2031-01-01"
  }));
  const habits = await createRows("habits", 101, index => ({
    journey_id: journey.id, name: `${stamp} habit ${index}`, start_date: "2031-01-01"
  }));
  const [note] = await createRows("notes", 1, () => ({ kind: "note", title: `${stamp} note`, body: "" }));
  const anchorGoal = goals[0];
  const relations = [
    { resource: "goal-project-links", firstField: "goal_id", secondField: "project_id", firstId: anchorGoal.id,
      targets: projects, table: "projects" },
    { resource: "goal-task-links", firstField: "goal_id", secondField: "task_id", firstId: anchorGoal.id,
      targets: tasks, table: "tasks" },
    { resource: "goal-habit-links", firstField: "goal_id", secondField: "habit_id", firstId: anchorGoal.id,
      targets: habits, table: "habits" },
    { resource: "note-goal-links", firstField: "note_id", secondField: "goal_id", firstId: note.id,
      targets: goals, table: "goals" },
    { resource: "note-task-links", firstField: "note_id", secondField: "task_id", firstId: note.id,
      targets: tasks, table: "tasks" },
    { resource: "note-project-links", firstField: "note_id", secondField: "project_id", firstId: note.id,
      targets: projects, table: "projects" }
  ];

  for (const relation of relations) {
    const bodyFor = target => ({ [relation.firstField]: relation.firstId, [relation.secondField]: target.id });
    for (let start = 0; start < 100; start += 10) {
      await Promise.all(relation.targets.slice(start, start + 10).map(target =>
        apiA.request(relation.resource, { method: "POST", body: bodyFor(target) })
      ));
    }

    const concurrent = await Promise.allSettled([
      apiA.request(relation.resource, { method: "POST", body: bodyFor(relation.targets[100]) }),
      apiA.request(relation.resource, { method: "POST", body: bodyFor(relation.targets[100]) })
    ]);
    assert.equal(concurrent.filter(result => result.status === "fulfilled").length, 1, `${relation.resource} one concurrent insert`);
    assert.equal(concurrent.filter(result => result.status === "rejected").length, 1, `${relation.resource} duplicate insert rejected`);

    const repository = createModuleRecordsRepository(() => apiA);
    const allRows = await repository.listResource(relation.resource);
    const ownRows = allRows.filter(row => row[relation.firstField] === relation.firstId);
    assert.equal(ownRows.length, 101, `${relation.resource} complete pages`);
    assert.equal(new Set(ownRows.map(row => `${row[relation.firstField]}:${row[relation.secondField]}`)).size, 101,
      `${relation.resource} no duplicate rows`);
    assert.deepEqual(ownRows.map(row => `${row[relation.firstField]}:${row[relation.secondField]}`),
      [...ownRows].sort((a, b) => {
        const first = b[relation.firstField].localeCompare(a[relation.firstField]);
        return first || b[relation.secondField].localeCompare(a[relation.secondField]);
      }).map(row => `${row[relation.firstField]}:${row[relation.secondField]}`),
    `${relation.resource} stable order`);

    assert.deepEqual(await apiB.request(relation.resource, { query: { limit: 100 } }), [],
      `${relation.resource} should be hidden from the other owner`);
    await assert.rejects(() => apiB.request(relation.resource, {
      method: "POST", body: bodyFor(relation.targets[0])
    }), `${relation.resource} cross-owner relation must be rejected`);
    await assert.rejects(() => apiA.request(relation.resource, {
      method: "PATCH", query: { id: relation.targets[0].id, expected_version: 1 }, body: {}
    }), `${relation.resource} append-only updates must be rejected`);
    await assert.rejects(() => apiA.request(relation.resource, {
      method: "DELETE", query: { id: relation.targets[0].id }
    }), `${relation.resource} relation deletes must be rejected`);
  }

  const uiController = createModuleRecordsController({ getClient: () => apiA });
  const context = { journeyId: journey.id, timeZone: "Asia/Riyadh", today: "2031-01-01", language: "en" };
  uiController.state.active = "goal-project-links";
  uiController.render(context);
  await uiController.loadList("goal-project-links", { force: true });
  const uiRows = uiController.state.lists.get("goal-project-links");
  assert.equal(uiRows.status, "ready");
  assert.equal(uiRows.rows.filter(row => row.goal_id === anchorGoal.id).length, 101,
    "the UI module repository should receive all goal-project pages");

  const supabase = localSupabaseBase();
  for (const [table, id] of [
    ["goals", anchorGoal.id], ["projects", projects[0].id], ["tasks", tasks[0].id],
    ["habits", habits[0].id], ["notes", note.id]
  ]) {
    const response = await fetch(`${supabase}/rest/v1/${table}?id=eq.${id}`, {
      method: "DELETE",
      headers: {
        apikey: supabaseAnonKey,
        authorization: `Bearer ${tokenA}`,
        prefer: "return=representation"
      }
    });
    assert.equal(response.status, 409, `${table} with linked records must be restricted from hard deletion`);
  }
});

test("Journey day, week, month and year rebuild chronologically from source records", { skip: !configured }, async () => {
  const api = client(tokenA);
  const stamp = `journey-period-${randomUUID()}`;
  const journey = await journeyFor(api, stamp);
  const dates = [
    ["2031-06-15T08:00:00Z", "day early"],
    ["2031-06-15T16:00:00Z", "day late"],
    ["2031-06-12T12:00:00Z", "week boundary"],
    ["2031-06-02T12:00:00Z", "month early"],
    ["2031-06-29T12:00:00Z", "month late"],
    ["2031-02-02T12:00:00Z", "year early"],
    ["2031-12-02T12:00:00Z", "year late"]
  ];
  const created = [];
  for (const [occurred_at, label] of dates) {
    created.push((await api.request("meal-logs", {
      method: "POST",
      body: {
        journey_id: journey.id,
        occurred_at,
        time_zone: "Asia/Riyadh",
        meal_type: "snack",
        description: `${stamp} ${label}`
      }
    }))[0]);
  }

  const context = { journeyId: journey.id, timeZone: "Asia/Riyadh", today: "2031-06-15", language: "en" };
  const controller = createModuleRecordsController({ getClient: () => api });
  const expected = {
    day: created.slice(0, 2).map(row => row.id),
    week: created.slice(0, 3).map(row => row.id),
    month: created.slice(0, 5).map(row => row.id),
    year: created.map(row => row.id)
  };
  for (const period of ["day", "week", "month", "year"]) {
    const range = periodRange(context.today, period);
    const journeyKey = `${journey.id}:${range.start}:${range.end}`;
    controller.renderJourney(context, range);
    for (let attempt = 0; attempt < 200 &&
        (controller.state.journey.key !== journeyKey || controller.state.journey.status !== "ready"); attempt += 1) {
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    assert.equal(controller.state.journey.status, "ready", `${period} Journey failed to load`);
    const items = controller.state.journey.items.filter(item => item.record.description?.startsWith(stamp));
    const ids = items.map(item => item.record.id);
    assert.deepEqual(new Set(ids), new Set(expected[period]), `${period} period contained wrong source records`);
    assert.equal(ids.length, expected[period].length, `${period} period duplicated source records`);
    assert.deepEqual(items.map(item => item.record.occurred_at), [...items]
      .map(item => item.record.occurred_at).sort(), `${period} items were not chronological`);
  }

  const target = created[0];
  const current = (await api.request("meal-logs", { query: { id: target.id, limit: 1 } }))[0];
  const changed = (await api.request("meal-logs", {
    method: "PATCH",
    query: { id: target.id },
    expectedVersion: current.version,
    body: { description: `${stamp} edited at source` }
  }))[0];
  assert.equal(changed.description, `${stamp} edited at source`);
  const recovered = await api.request("meal-logs", {
    query: {
      journey_id: journey.id,
      range_from: "2031-06-15T00:00:00.000Z",
      range_to: "2031-06-16T00:00:00.000Z",
      limit: 100
    }
  });
  assert.equal(recovered.filter(row => row.description?.startsWith(stamp)).length, 2);
  assert.ok(recovered.some(row => row.id === target.id && row.description === `${stamp} edited at source`));
});

test("journey locations, paths and stations persist through the authenticated UI and reject cross-user access", { skip: !configured }, async () => {
  const apiA = client(tokenA);
  const apiB = client(tokenB);
  const stamp = `road-${randomUUID()}`;
  const journeyA = await journeyFor(apiA, stamp);
  const journeyB = await journeyFor(apiB, stamp);
  const context = { journeyId: journeyA.id, timeZone: "Asia/Riyadh", today: "2031-06-15", language: "en" };
  const keys = ["locations", "journey-paths", "stations"];
  const controller = createModuleRecordsController({ getClient: () => apiA });
  controller.render(context, keys);

  const cases = [
    ["locations", {
      label: `${stamp} location`, latitude: "24.7136", longitude: "46.6753",
      time_zone: "Asia/Riyadh", consented_at: true
    }, { label: `${stamp} updated location` }, "label", "deleted_at"],
    ["journey-paths", {
      slug: stamp, title: `${stamp} path`, description: "Original road", sort_order: "1"
    }, { title: `${stamp} updated path` }, "title", "archived_at"]
  ];
  const created = new Map();
  for (const [key, draft, change, changedField, lifecycle] of cases) {
    await saveThrough(controller, key, null, draft);
    await controller.loadList(key, { force: true });
    const row = controller.state.lists.get(key).rows.find(item =>
      Object.values(item).some(value => typeof value === "string" && value.includes(stamp)));
    assert.ok(row?.id, `${key} was not persistently readable after create`);
    created.set(key, row);
    const definition = MODULES.find(item => item.key === key);
    await saveThrough(controller, key, row, { ...recordToDraft(definition, row, context), ...change });
    const reloaded = (await reloadedRows(tokenA, context, key)).find(item => item.id === row.id);
    assert.equal(reloaded?.[changedField], change[changedField], `${key} update did not persist`);
    assert.ok(reloaded.version > row.version, `${key} update did not advance the version`);

    assert.deepEqual(await apiB.request(definition.resource, { query: { id: row.id, limit: 1 } }), [],
      `${key} was visible to another authenticated owner`);
    const foreignUpdate = await apiB.request(definition.resource, {
      method: "PATCH", query: { id: row.id }, expectedVersion: reloaded.version,
      body: { [changedField]: "cross-user overwrite" }
    }).then(() => null, error => error);
    assert.equal(foreignUpdate?.status, 409, `${key} cross-user update was not rejected`);
    const forgedOwner = await apiA.request(definition.resource, {
      method: "POST", body: { ...draft, owner_id: "00000000-0000-4000-8000-000000000099" }
    }).then(() => null, error => error);
    assert.equal(forgedOwner?.status, 400, `${key} accepted a client-supplied owner`);

    if (key === "locations") {
      await controller.archiveRecord(key, row.id);
      assert.equal(controller.state.error, "", `${key} archive failed`);
      assert.deepEqual(await apiA.request(definition.resource, { query: { id: row.id, limit: 1 } }), [],
        `${key} archive remained in the active list`);
      const archived = await apiA.request(definition.resource, {
        query: { id: row.id, include_archived: "true", limit: 1 }
      });
      assert.ok(archived[0]?.[lifecycle], `${key} archive was not persisted`);
    }
  }

  const path = created.get("journey-paths");
  await saveThrough(controller, "stations", null, {
    path_id: path.id, title: `${stamp} station`, description: "First marker", sort_order: "2"
  });
  await controller.loadList("stations", { force: true });
  const station = controller.state.lists.get("stations").rows.find(item => item.title === `${stamp} station`);
  assert.ok(station?.id, "station was not persistently readable after create");
  const stationDefinition = MODULES.find(item => item.key === "stations");
  await saveThrough(controller, "stations", station, {
    ...recordToDraft(stationDefinition, station, context), description: "Updated marker"
  });
  const savedStation = (await reloadedRows(tokenA, context, "stations")).find(item => item.id === station.id);
  assert.equal(savedStation.description, "Updated marker");
  assert.deepEqual(await apiB.request("stations", { query: { id: station.id, limit: 1 } }), [],
    "station was visible to another authenticated owner");
  const foreignStationUpdate = await apiB.request("stations", {
    method: "PATCH", query: { id: station.id }, expectedVersion: savedStation.version,
    body: { description: "cross-user overwrite" }
  }).then(() => null, error => error);
  assert.equal(foreignStationUpdate?.status, 409);

  const foreignPathReference = await apiB.request("stations", {
    method: "POST",
    body: { journey_id: journeyB.id, path_id: path.id, title: `${stamp} invalid foreign reference`, sort_order: 0 }
  }).then(() => null, error => error);
  assert.ok(foreignPathReference && foreignPathReference.status >= 400,
    "another owner's path was accepted as a station relationship");
  await controller.archiveRecord("stations", station.id);
  assert.ok((await apiA.request("stations", {
    query: { id: station.id, include_archived: "true", limit: 1 }
  }))[0]?.deleted_at);
  await controller.archiveRecord("journey-paths", path.id);
  assert.ok((await apiA.request("paths", {
    query: { id: path.id, include_archived: "true", limit: 1 }
  }))[0]?.archived_at);
});
