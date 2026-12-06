"use strict";

(function attachMihwerLiveTracker(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.MihwerLiveTracker = api;
})(typeof globalThis !== "undefined" ? globalThis : this, () => {
  const DATE = /^\d{4}-\d{2}-\d{2}$/;

  function isDate(value) {
    if (typeof value !== "string" || !DATE.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
  }

  function shiftDate(date, days) {
    const parsed = new Date(`${date}T00:00:00.000Z`);
    parsed.setUTCDate(parsed.getUTCDate() + days);
    return parsed.toISOString().slice(0, 10);
  }

  function localDateInZone(timeZone, instant = new Date()) {
    const zone = timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date(instant));
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  }

  function toAmount(value) {
    if (value === null || value === undefined || value === "") return null;
    const amount = Number(value);
    return Number.isFinite(amount) && amount >= 0 ? amount : null;
  }

  function normalizeCurrency(value) {
    return typeof value === "string" && /^[A-Za-z]{3}$/.test(value.trim()) ? value.trim().toUpperCase() : null;
  }

  function subscriptionState(subscription, today) {
    if (!subscription || subscription.deleted_at) return "ended";
    if (subscription.status === "cancelled") return "ended";
    if (subscription.status === "paused") return "paused";
    if (!isDate(subscription.next_due_date) || !isDate(today)) return "unknown";
    if (subscription.next_due_date < today) return "needs_followup";
    if (subscription.next_due_date === today) return "due";
    return "upcoming";
  }

  function occurrenceFor(occurrences, subscriptionId, date) {
    return (Array.isArray(occurrences) ? occurrences : []).find(item =>
      item && item.subscription_id === subscriptionId && item.due_date === date &&
      item.status !== "cancelled"
    ) || null;
  }

  function occurrencesFor(occurrences, subscriptionId) {
    return (Array.isArray(occurrences) ? occurrences : [])
      .filter(item => item && item.subscription_id === subscriptionId)
      .sort((a, b) => String(b.due_date || "").localeCompare(String(a.due_date || "")) ||
        String(b.id || "").localeCompare(String(a.id || "")));
  }

  function isSubscriptionLive(subscription, today, occurrenceToday = null) {
    const state = subscriptionState(subscription, today);
    if (occurrenceToday) return true;
    return state === "due" || state === "needs_followup";
  }

  function renewalProgress(occurrence) {
    if (!occurrence) return null;
    if (occurrence.status === "paid" || occurrence.status === "skipped") return 100;
    if (occurrence.status === "due") return 0;
    return null;
  }

  function checklistProgress(items) {
    const unique = new Map();
    for (const item of Array.isArray(items) ? items : []) {
      if (!item || item.deleted_at || !item.id) continue;
      unique.set(item.id, item);
    }
    const rows = [...unique.values()];
    const total = rows.length;
    const completed = rows.filter(item => Boolean(item.completed_at)).length;
    return Object.freeze({
      total,
      completed,
      remaining: total - completed,
      percent: total ? Math.round(completed / total * 100) : null,
      complete: total > 0 && completed === total,
      items: rows.sort((a, b) => Number(a.position || 0) - Number(b.position || 0) || String(a.id).localeCompare(String(b.id)))
    });
  }

  function groupChecklist(checklistItems) {
    const groups = new Map();
    for (const item of Array.isArray(checklistItems) ? checklistItems : []) {
      if (!item || item.deleted_at || !item.shopping_list_id) continue;
      if (!groups.has(item.shopping_list_id)) groups.set(item.shopping_list_id, []);
      groups.get(item.shopping_list_id).push(item);
    }
    return groups;
  }

  function itemValue(item) {
    const price = toAmount(item?.unit_price);
    if (price === null) return null;
    const raw = item?.quantity;
    const quantity = raw === null || raw === undefined || raw === "" ? 1 : Number(raw);
    if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isInteger(quantity)) return null;
    return price * quantity;
  }

  function purchaseAmount(purchase, items = []) {
    const direct = toAmount(purchase?.amount);
    const currency = normalizeCurrency(purchase?.currency);
    if (direct !== null) return Object.freeze({ amount: direct, currency, source: "record", complete: currency !== null });
    const totals = new Map();
    let excluded = 0;
    for (const item of Array.isArray(items) ? items : []) {
      if (!item || item.archived_at) continue;
      const value = itemValue(item);
      const itemCurrency = normalizeCurrency(item.price_currency);
      if (value === null || !itemCurrency) { excluded += 1; continue; }
      totals.set(itemCurrency, (totals.get(itemCurrency) || 0) + value);
    }
    if (!totals.size) return Object.freeze({ amount: null, currency, source: "items", complete: false, excluded });
    if (totals.size > 1) {
      return Object.freeze({
        amount: null, currency, source: "items", complete: false, excluded,
        totals: [...totals.entries()].map(([code, value]) => ({ currency: code, amount: Math.round(value * 100) / 100 }))
      });
    }
    const [[code, value]] = [...totals.entries()];
    return Object.freeze({ amount: Math.round(value * 100) / 100, currency: code, source: "items", complete: true, excluded });
  }

  function purchaseState(purchase, progress) {
    if (!purchase) return "unknown";
    if (purchase.deleted_at || purchase.purchase_status === "cancelled" || purchase.status === "archived") return "cancelled";
    if (purchase.purchase_status === "completed") return "completed";
    if (progress?.complete) return "checklist_complete";
    if (progress?.completed > 0) return "in_progress";
    return "planned";
  }

  function tasksFor(tasks, field, id) {
    return (Array.isArray(tasks) ? tasks : []).filter(task =>
      task && !task.deleted_at && task.status !== "archived" && task[field] === id
    );
  }

  function summarizePurchases(purchases, groups) {
    const rows = Array.isArray(purchases) ? purchases.filter(item => item && !item.deleted_at) : [];
    const totals = new Map();
    let incompleteAmount = 0;
    let completed = 0;
    let cancelled = 0;
    let checklistTotal = 0;
    let checklistCompleted = 0;
    const progressById = new Map();
    for (const purchase of rows) {
      const progress = checklistProgress(groups?.get(purchase.id));
      progressById.set(purchase.id, progress);
      checklistTotal += progress.total;
      checklistCompleted += progress.completed;
      const state = purchaseState(purchase, progress);
      if (state === "completed") completed += 1;
      if (state === "cancelled") cancelled += 1;
      const value = purchaseAmount(purchase);
      if (value.totals) {
        for (const entry of value.totals) {
          if (!totals.has(entry.currency)) totals.set(entry.currency, { currency: entry.currency, amount: 0, records: 0 });
          const bucket = totals.get(entry.currency);
          bucket.amount += entry.amount;
          bucket.records += 1;
        }
      } else if (value.amount !== null && value.currency) {
        if (!totals.has(value.currency)) totals.set(value.currency, { currency: value.currency, amount: 0, records: 0 });
        const bucket = totals.get(value.currency);
        bucket.amount += value.amount;
        bucket.records += 1;
      } else if (value.amount === null) {
        incompleteAmount += 1;
      }
    }
    return Object.freeze({
      count: rows.length,
      completed,
      cancelled,
      pending: rows.length - completed - cancelled,
      totals: [...totals.values()].map(item => ({ ...item, amount: Math.round(item.amount * 100) / 100 }))
        .sort((a, b) => a.currency.localeCompare(b.currency)),
      incompleteAmount,
      checklist: Object.freeze({
        total: checklistTotal,
        completed: checklistCompleted,
        percent: checklistTotal ? Math.round(checklistCompleted / checklistTotal * 100) : null
      }),
      progressById
    });
  }

  function buildLivePath({ today, subscriptions = [], occurrences = [], purchases = [], checklistItems = [], tasks = [] } = {}) {
    if (!isDate(today)) throw new TypeError("invalid_live_path_date");
    const groups = groupChecklist(checklistItems);
    const liveSubscriptions = [];
    for (const subscription of subscriptions) {
      if (!subscription || subscription.deleted_at) continue;
      const occurrenceToday = occurrenceFor(occurrences, subscription.id, today);
      if (!isSubscriptionLive(subscription, today, occurrenceToday)) continue;
      liveSubscriptions.push(Object.freeze({
        subscription,
        state: subscriptionState(subscription, today),
        occurrence: occurrenceToday,
        occurrenceProgress: renewalProgress(occurrenceToday),
        tasks: tasksFor(tasks, "subscription_id", subscription.id),
        history: occurrencesFor(occurrences, subscription.id).slice(0, 6)
      }));
    }
    liveSubscriptions.sort((a, b) =>
      Number(b.state === "due" || b.state === "needs_followup") - Number(a.state === "due" || a.state === "needs_followup") ||
      String(a.subscription.next_due_date || "").localeCompare(String(b.subscription.next_due_date || "")) ||
      String(a.subscription.name || "").localeCompare(String(b.subscription.name || ""))
    );

    const todayPurchases = purchases
      .filter(item => item && !item.deleted_at && item.purchase_date === today)
      .sort((a, b) => String(a.purchase_status || "").localeCompare(String(b.purchase_status || "")) ||
        String(a.title || "").localeCompare(String(b.title || "")) ||
        String(a.id || "").localeCompare(String(b.id || "")))
      .map(purchase => {
        const progress = checklistProgress(groups.get(purchase.id));
        return Object.freeze({
          purchase,
          progress,
          state: purchaseState(purchase, progress),
          amount: purchaseAmount(purchase),
          tasks: tasksFor(tasks, "shopping_list_id", purchase.id)
        });
      });

    const summary = summarizePurchases(todayPurchases.map(item => item.purchase), groups);
    return Object.freeze({
      today,
      subscriptions: Object.freeze(liveSubscriptions),
      purchases: Object.freeze(todayPurchases),
      summary,
      counts: Object.freeze({
        subscriptions: liveSubscriptions.length,
        purchases: todayPurchases.length,
        tasks: liveSubscriptions.reduce((sum, item) => sum + item.tasks.length, 0) +
          todayPurchases.reduce((sum, item) => sum + item.tasks.length, 0)
      })
    });
  }

  function purchasesForDate(purchases, checklistItems, date, tasks = []) {
    if (!isDate(date)) throw new TypeError("invalid_purchase_date");
    const groups = groupChecklist(checklistItems);
    const rows = (Array.isArray(purchases) ? purchases : [])
      .filter(item => item && !item.deleted_at && item.purchase_date === date)
      .sort((a, b) => String(a.purchase_status || "").localeCompare(String(b.purchase_status || "")) ||
        String(a.title || "").localeCompare(String(b.title || "")) ||
        String(a.id || "").localeCompare(String(b.id || "")))
      .map(purchase => {
        const progress = checklistProgress(groups.get(purchase.id));
        return Object.freeze({
          purchase,
          progress,
          state: purchaseState(purchase, progress),
          amount: purchaseAmount(purchase),
          tasks: tasksFor(tasks, "shopping_list_id", purchase.id)
        });
      });
    return Object.freeze({
      date,
      rows: Object.freeze(rows),
      summary: summarizePurchases(rows.map(item => item.purchase), groups)
    });
  }

  return Object.freeze({
    isDate, shiftDate, localDateInZone, normalizeCurrency, toAmount,
    subscriptionState, occurrenceFor, occurrencesFor, isSubscriptionLive, renewalProgress,
    checklistProgress, groupChecklist, purchaseAmount, purchaseState, tasksFor,
    summarizePurchases, buildLivePath, purchasesForDate
  });
});
