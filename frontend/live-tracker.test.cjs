"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const tracker = require("./live-tracker.js");

test("localDateInZone respects the user's local day at a UTC boundary", () => {
  const instant = new Date("2026-01-01T21:30:00.000Z");
  assert.equal(tracker.localDateInZone("UTC", instant), "2026-01-01");
  assert.equal(tracker.localDateInZone("Asia/Riyadh", instant), "2026-01-02");
  assert.equal(tracker.localDateInZone("America/New_York", instant), "2026-01-01");
});

test("shiftDate crosses month and year boundaries", () => {
  assert.equal(tracker.shiftDate("2026-01-01", -1), "2025-12-31");
  assert.equal(tracker.shiftDate("2026-12-31", 1), "2027-01-01");
  assert.equal(tracker.shiftDate("2026-03-01", -1), "2026-02-28");
});

test("checklist progress handles the empty state instead of dividing by zero", () => {
  const empty = tracker.checklistProgress([]);
  assert.equal(empty.total, 0);
  assert.equal(empty.percent, null);
  assert.equal(empty.complete, false);
});

test("checklist progress ignores soft-deleted and duplicated items", () => {
  const progress = tracker.checklistProgress([
    { id: "a", position: 0, completed_at: "2026-12-05T08:00:00Z" },
    { id: "b", position: 1, completed_at: null },
    { id: "b", position: 1, completed_at: null },
    { id: "c", position: 2, deleted_at: "2026-12-05T09:00:00Z" }
  ]);
  assert.equal(progress.total, 2);
  assert.equal(progress.completed, 1);
  assert.equal(progress.percent, 50);
  assert.equal(progress.complete, false);
});

test("checklist progress reaches 100 only when every item is done", () => {
  const progress = tracker.checklistProgress([
    { id: "a", completed_at: "2026-12-05T08:00:00Z" },
    { id: "b", completed_at: "2026-12-05T09:00:00Z" }
  ]);
  assert.equal(progress.percent, 100);
  assert.equal(progress.complete, true);
});

test("subscription state never reports ended or paused subscriptions as active", () => {
  assert.equal(tracker.subscriptionState({ status: "cancelled", next_due_date: "2026-12-05" }, "2026-12-05"), "ended");
  assert.equal(tracker.subscriptionState({ status: "paused", next_due_date: "2026-12-05" }, "2026-12-05"), "paused");
  assert.equal(tracker.subscriptionState({ status: "active", next_due_date: "2026-12-05" }, "2026-12-05"), "due");
  assert.equal(tracker.subscriptionState({ status: "active", next_due_date: "2026-12-01" }, "2026-12-05"), "needs_followup");
  assert.equal(tracker.subscriptionState({ status: "active", next_due_date: "2026-12-09" }, "2026-12-05"), "upcoming");
});

test("live path shows due subscriptions and hides paused ones without a due occurrence", () => {
  const live = tracker.buildLivePath({
    today: "2026-12-05",
    subscriptions: [
      { id: "s1", name: "Internet", status: "active", next_due_date: "2026-12-05" },
      { id: "s2", name: "Gym", status: "paused", next_due_date: "2026-12-05" },
      { id: "s3", name: "Cloud", status: "cancelled", next_due_date: "2026-12-05" },
      { id: "s4", name: "Hosting", status: "active", next_due_date: "2026-12-20" }
    ]
  });
  assert.deepEqual(live.subscriptions.map(item => item.subscription.id), ["s1"]);
});

test("a paused subscription still appears when a real occurrence is due today", () => {
  const live = tracker.buildLivePath({
    today: "2026-12-05",
    subscriptions: [{ id: "s2", name: "Gym", status: "paused", next_due_date: "2026-12-09" }],
    occurrences: [{ id: "o1", subscription_id: "s2", due_date: "2026-12-05", status: "due" }]
  });
  assert.equal(live.subscriptions.length, 1);
  assert.equal(live.subscriptions[0].occurrence.id, "o1");
  assert.equal(live.subscriptions[0].occurrenceProgress, 0);
});

test("duplicate renewals do not duplicate the live path entry", () => {
  const live = tracker.buildLivePath({
    today: "2026-12-05",
    subscriptions: [{ id: "s1", name: "Internet", status: "active", next_due_date: "2026-12-05" }],
    occurrences: [
      { id: "o1", subscription_id: "s1", due_date: "2026-12-05", status: "due" },
      { id: "o1", subscription_id: "s1", due_date: "2026-12-05", status: "due" }
    ]
  });
  assert.equal(live.subscriptions.length, 1);
  assert.equal(live.subscriptions[0].history.length, 2);
});

test("purchases are filtered by their own calendar date only", () => {
  const result = tracker.purchasesForDate([
    { id: "p1", title: "Desk", purchase_date: "2026-12-05", amount: 100, currency: "SAR" },
    { id: "p2", title: "Chair", purchase_date: "2026-12-04", amount: 50, currency: "SAR" },
    { id: "p3", title: "Lamp", purchase_date: "2026-12-05", amount: 25, currency: "USD" }
  ], [], "2026-12-05");
  assert.deepEqual(result.rows.map(item => item.purchase.id), ["p1", "p3"]);
  assert.deepEqual(result.summary.totals, [
    { currency: "SAR", amount: 100, records: 1 },
    { currency: "USD", amount: 25, records: 1 }
  ]);
});

test("recurring subscriptions never mix into the purchase list without a recorded occurrence", () => {
  const result = tracker.purchasesForDate([
    { id: "p1", title: "Desk", purchase_date: "2026-12-05", amount: 100, currency: "SAR" }
  ], [], "2026-12-05");
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].purchase.id, "p1");
});

test("purchase amount falls back to item prices and reports mixed currencies", () => {
  const direct = tracker.purchaseAmount({ amount: "42.50", currency: "sar" });
  assert.equal(direct.amount, 42.5);
  assert.equal(direct.currency, "SAR");

  const fromItems = tracker.purchaseAmount({}, [
    { unit_price: 10, quantity: 2, price_currency: "SAR" },
    { unit_price: 5, quantity: 1, price_currency: "SAR" }
  ]);
  assert.equal(fromItems.amount, 25);
  assert.equal(fromItems.currency, "SAR");

  const mixed = tracker.purchaseAmount({}, [
    { unit_price: 10, price_currency: "SAR" },
    { unit_price: 10, price_currency: "USD" }
  ]);
  assert.equal(mixed.amount, null);
  assert.equal(mixed.totals.length, 2);
});

test("purchase state keeps checklist completion separate from payment completion", () => {
  const progress = tracker.checklistProgress([{ id: "a", completed_at: "2026-12-05T08:00:00Z" }]);
  assert.equal(tracker.purchaseState({ purchase_status: "planned" }, progress), "checklist_complete");
  assert.equal(tracker.purchaseState({ purchase_status: "cancelled" }, progress), "cancelled");
  assert.equal(tracker.purchaseState({ purchase_status: "completed" }, progress), "completed");
});

test("live path purchase summary counts checklist progress without double counting", () => {
  const live = tracker.buildLivePath({
    today: "2026-12-05",
    purchases: [
      { id: "p1", title: "Desk", purchase_date: "2026-12-05", amount: 100, currency: "SAR", purchase_status: "planned" }
    ],
    checklistItems: [
      { id: "a", shopping_list_id: "p1", completed_at: "2026-12-05T08:00:00Z" },
      { id: "b", shopping_list_id: "p1", completed_at: null },
      { id: "b", shopping_list_id: "p1", completed_at: null }
    ]
  });
  assert.equal(live.purchases.length, 1);
  assert.equal(live.purchases[0].progress.total, 2);
  assert.equal(live.purchases[0].progress.percent, 50);
  assert.equal(live.summary.checklist.completed, 1);
  assert.equal(live.summary.checklist.total, 2);
});
