"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createModuleRecordsController } = require("./module-records");

const JOURNEY = "00000000-0000-4000-8000-000000000b01";
const TODAY = "2026-11-22";
const ctx = { journeyId: JOURNEY, timeZone: "Asia/Riyadh", today: TODAY, language: "ar" };
const flush = async () => { for (let i = 0; i < 30; i += 1) await new Promise(resolve => setTimeout(resolve, 0)); };

function ids(prefix, n) {
  return `${prefix}0000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function harness(initial) {
  const state = {
    subscriptions: initial.subscriptions || [],
    occurrences: initial.occurrences || [],
    purchases: initial.purchases || [],
    items: initial.items || [],
    checklist: initial.checklist || [],
    tasks: initial.tasks || [],
    audit: initial.audit || []
  };
  const calls = [];
  const client = {
    calls,
    async request(resource, options = {}) {
      const call = { resource, method: options.method || "GET", query: options.query || {}, body: options.body, expectedVersion: options.expectedVersion };
      calls.push(call);
      if (call.method === "GET") {
        if (resource === "audit-events") return state.audit;
        if (resource === "subscriptions") return state.subscriptions;
        if (resource === "subscription-occurrences") return state.occurrences;
        if (resource === "shopping-lists") return state.purchases;
        if (resource === "shopping-items") return state.items;
        if (resource === "purchase-checklist-items") return state.checklist;
        if (resource === "tasks") return state.tasks;
      }
      if (resource === "purchase-checklist-items" && call.method === "POST") {
        const row = { id: ids("cccc", state.checklist.length + 1), version: 1, completed_at: null, deleted_at: null, ...call.body };
        state.checklist.push(row);
        return row;
      }
      if (resource === "purchase-checklist-items" && call.method === "PATCH") {
        const row = state.checklist.find(item => item.id === call.query.id);
        Object.assign(row, call.body, { version: row.version + 1 });
        return row;
      }
      if (resource === "subscriptions" && call.method === "PATCH") {
        const row = state.subscriptions.find(item => item.id === call.query.id);
        Object.assign(row, call.body, { version: row.version + 1 });
        return row;
      }
      if (resource === "subscription-occurrences" && call.method === "PATCH") {
        const row = state.occurrences.find(item => item.id === call.query.id);
        Object.assign(row, { status: call.body.status, version: row.version + 1 });
        return row;
      }
      if (resource === "tasks" && call.method === "PATCH") {
        const row = state.tasks.find(item => item.id === call.query.id);
        Object.assign(row, call.body, { version: row.version + 1 });
        return row;
      }
      throw Object.assign(new Error(`unexpected ${call.method} ${resource}`), { status: 500, code: "unexpected" });
    }
  };
  return { client, state, calls };
}

const subscription = { id: ids("aaaa", 1), name: "Internet", provider: "Fiber Co", amount: 200, currency: "SAR",
  cadence: "monthly", start_date: "2026-01-01", next_due_date: TODAY, status: "active", version: 3 };
const paused = { id: ids("aaaa", 2), name: "Gym", provider: "Gym", amount: 100, currency: "SAR",
  cadence: "monthly", start_date: "2026-01-01", next_due_date: TODAY, status: "paused", version: 1 };
const purchase = { id: ids("bbbb", 1), title: "Desk setup", purchase_date: TODAY, vendor: "Store",
  amount: 300, currency: "SAR", purchase_status: "planned", status: "active", version: 2 };
const older = { id: ids("bbbb", 2), title: "Old chair", purchase_date: "2026-11-21", amount: 50,
  currency: "SAR", purchase_status: "planned", status: "active", version: 1 };
const doneItem = { id: ids("cccc", 1), shopping_list_id: purchase.id, title: "Desk", position: 0,
  completed_at: "2026-11-22T08:00:00.000Z", deleted_at: null, version: 2 };
const openItem = { id: ids("cccc", 2), shopping_list_id: purchase.id, title: "Chair", position: 1,
  completed_at: null, deleted_at: null, version: 1 };

test("finance hub filters purchases by the selected local date and totals them", async () => {
  const { client } = harness({ purchases: [purchase, older], checklist: [doneItem, openItem] });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.render(ctx, ["finance"]);
  await flush();
  const html = controller.render(ctx, ["finance"]);
  assert.match(html, /Desk setup/);
  assert.doesNotMatch(html, /Old chair/);
  assert.match(html, /1\/2 · 50%/);
  assert.match(html, /300 SAR/);
});

test("live path shows due subscriptions and today's purchases, never paused ones", async () => {
  const { client } = harness({
    subscriptions: [subscription, paused], purchases: [purchase, older], checklist: [doneItem, openItem]
  });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.renderLivePath(ctx);
  await flush();
  const html = controller.renderLivePath(ctx);
  assert.match(html, /Internet/);
  assert.doesNotMatch(html, /Gym/);
  assert.match(html, /Desk setup/);
  assert.doesNotMatch(html, /Old chair/);
  assert.match(html, /live-path/);
});

test("adding a checklist item uses the next position and persists through the API", async () => {
  const { client, calls } = harness({ purchases: [purchase], checklist: [doneItem, openItem] });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.render(ctx, ["finance"]);
  await flush();
  await controller.addChecklistItem(purchase.id, "Lamp");
  const post = calls.find(call => call.method === "POST" && call.resource === "purchase-checklist-items");
  assert.deepEqual(post.body, { shopping_list_id: purchase.id, title: "Lamp", position: 2 });
  assert.ok(controller.state.finance.rows.checklist.some(item => item.title === "Lamp"));
  controller.state.financeDetail = { type: "purchase", id: purchase.id };
  const html = controller.render(ctx, ["finance"]);
  assert.match(html, /Lamp/);
});

test("checking an item PATCHes its own version and progress updates immediately", async () => {
  const { client, calls } = harness({ purchases: [purchase], checklist: [doneItem, openItem] });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.render(ctx, ["finance"]);
  await flush();
  controller.state.financeDetail = { type: "purchase", id: purchase.id };
  await controller.toggleChecklist(openItem);
  const patch = calls.find(call => call.method === "PATCH" && call.resource === "purchase-checklist-items");
  assert.equal(patch.query.id, openItem.id);
  assert.equal(patch.expectedVersion, 1);
  assert.equal(typeof patch.body.completed_at, "string");
  const html = controller.render(ctx, ["finance"]);
  assert.match(html, /2\/2 · 100%/);
});

test("pausing a subscription writes only its status and keeps renewal records separate", async () => {
  const { client, calls } = harness({ subscriptions: [subscription] });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.render(ctx, ["finance"]);
  await flush();
  await controller.changeSubscriptionStatus(subscription, "paused");
  const patch = calls.find(call => call.method === "PATCH" && call.resource === "subscriptions");
  assert.deepEqual(patch.body, { status: "paused" });
  assert.equal(calls.some(call => call.resource === "subscription-occurrences" && call.method !== "GET"), false);
});

test("recording a renewal transition uses the occurrence RPC and advances the server state", async () => {
  const occurrence = { id: ids("dddd", 1), subscription_id: subscription.id, due_date: TODAY,
    period_start: "2026-11-22", status: "due", version: 4 };
  const { client, calls } = harness({ subscriptions: [subscription], occurrences: [occurrence] });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.render(ctx, ["finance"]);
  await flush();
  await controller.transitionOccurrence(occurrence.id, occurrence.version, "paid");
  const patch = calls.find(call => call.method === "PATCH" && call.resource === "subscription-occurrences");
  assert.deepEqual(patch.body, { status: "paid" });
  assert.equal(patch.expectedVersion, 4);
  assert.equal(controller.state.finance.rows.occurrences[0].status, "paid");
  assert.equal(calls.some(call => call.method === "POST" && call.resource === "financial-transactions"), false);
});

test("linking a task writes the purchase relationship without duplicating the task", async () => {
  const task = { id: ids("eeee", 1), title: "Order desk", status: "active", version: 2, journey_id: JOURNEY };
  const { client, calls } = harness({ purchases: [purchase], tasks: [task] });
  const controller = createModuleRecordsController({ getClient: () => client });
  controller.render(ctx, ["finance"]);
  await flush();
  await controller.linkTask("shopping_list_id", purchase.id, task.id);
  const patch = calls.find(call => call.method === "PATCH" && call.resource === "tasks");
  assert.deepEqual(patch.body, { shopping_list_id: purchase.id });
  assert.equal(patch.query.id, task.id);
  const posts = calls.filter(call => call.method === "POST" && call.resource === "tasks");
  assert.equal(posts.length, 0);
});
