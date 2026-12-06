"use strict";

(function attachMihwerTaskRepository(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.MihwerTaskRepository = api;
})(typeof globalThis !== "undefined" ? globalThis : this, () => {
  const { listPages } = globalThis.MihwerPagination || require("./paged-request");
  const { isUuid, isDate } = globalThis.MihwerDataValidation || require("./data-validation");
  const priorityValues = Object.freeze({
    "not-urgent-important": 2,
    "urgent-important": 5,
    "not-urgent-not-important": 1,
    "urgent-not-important": 4
  });

  function priorityValue(value) {
    if (Number.isInteger(value) && value >= 0 && value <= 5) return value;
    if (typeof value === "string" && Object.hasOwn(priorityValues, value)) return priorityValues[value];
    throw new TypeError("invalid_task_priority");
  }

  function assertRow(row, name) {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error(`invalid_${name}_response`);
    return row;
  }

  function mapJourney(value) {
    const row = assertRow(value, "journey");
    if (!isUuid(row.id) || typeof row.title !== "string" || typeof row.time_zone !== "string") {
      throw new Error("invalid_journey_response");
    }
    return Object.freeze({ id: row.id, title: row.title, timeZone: row.time_zone, status: row.status });
  }

  function mapTask(value) {
    const row = assertRow(value, "task");
    if (
      !isUuid(row.id) || !isUuid(row.journey_id) ||
      typeof row.title !== "string" || !isDate(row.start_date) ||
      !["active", "paused", "completed", "archived"].includes(row.status) ||
      !Number.isInteger(row.priority) || row.priority < 0 || row.priority > 5 ||
      row.due_date !== null && row.due_date !== undefined && !isDate(row.due_date) ||
      row.estimate_minutes !== null && row.estimate_minutes !== undefined &&
        (!Number.isInteger(row.estimate_minutes) || row.estimate_minutes < 1 || row.estimate_minutes > 10080) ||
      !Number.isInteger(row.version) || row.version < 1
    ) {
      throw new Error("invalid_task_response");
    }
    return Object.freeze({
      id: row.id,
      journeyId: row.journey_id,
      title: row.title,
      startDate: row.start_date,
      dueDate: row.due_date || null,
      status: row.status,
      priority: row.priority,
      estimateMinutes: row.estimate_minutes ?? null,
      version: row.version,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    });
  }

  function toTimelineEvent(task) {
    return Object.freeze({
      id: `task:${task.id}`,
      sourceId: task.id,
      sourceType: "task",
      title: task.title,
      localDate: task.startDate,
      status: task.status,
      startMinute: null,
      durationMinutes: task.estimateMinutes
    });
  }

  function createTaskRepository(api) {
    if (!api || typeof api.request !== "function") throw new TypeError("API client is required");

    async function listJourneys({ signal } = {}) {
      const rows = await api.request("journeys", { query: { limit: 100 }, signal });
      if (!Array.isArray(rows)) throw new Error("invalid_journeys_response");
      return rows.map(mapJourney).filter(journey => journey.status === "active");
    }

    async function createJourney(title, { signal } = {}) {
      const cleanTitle = String(title || "").trim();
      if (!cleanTitle || cleanTitle.length > 160) throw new TypeError("invalid_journey_title");
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const rows = await api.request("journeys", {
        method: "POST",
        body: { title: cleanTitle, time_zone: timeZone, status: "active" },
        signal
      });
      if (!Array.isArray(rows) || rows.length !== 1) throw new Error("journey_create_not_confirmed");
      return mapJourney(rows[0]);
    }

    async function list(journeyId, { signal, fromDate, toDate, includeArchived = false } = {}) {
      if (!isUuid(journeyId)) throw new TypeError("journey id must be a UUID");
      if ((fromDate !== undefined || toDate !== undefined) &&
          (!isDate(fromDate) || !isDate(toDate) || fromDate > toDate)) {
        throw new TypeError("invalid_task_date_range");
      }
      const rows = await listPages(api, "tasks", {
        query: {
          journey_id: journeyId,
          ...(fromDate ? { start_date_from: fromDate, start_date_to: toDate } : {}),
          ...(includeArchived ? { include_archived: "true" } : {})
        },
        signal
      });
      return rows.map(mapTask).filter(task => includeArchived
        ? task.status === "archived"
        : task.status !== "archived");
    }

    async function getById(id, { signal } = {}) {
      if (!isUuid(id)) throw new TypeError("task id must be a UUID");
      const rows = await api.request("tasks", { query: { id, limit: 1 }, signal });
      if (!Array.isArray(rows)) throw new Error("invalid_task_response");
      if (!rows.length) return null;
      return mapTask(rows[0]);
    }

    async function create(journeyId, input, { signal } = {}) {
      if (!isUuid(journeyId)) throw new TypeError("journey id must be a UUID");
      const title = String(input?.title || "").trim();
      const startDate = String(input?.startDate || "");
      if (!title || title.length > 200 || !isDate(startDate)) throw new TypeError("invalid_task_input");
      if (input.estimateMinutes !== null && input.estimateMinutes !== undefined &&
          (!Number.isInteger(input.estimateMinutes) || input.estimateMinutes < 1 || input.estimateMinutes > 10080)) {
        throw new TypeError("invalid_task_estimate");
      }
      const rows = await api.request("tasks", {
        method: "POST",
        body: {
          journey_id: journeyId,
          title,
          task_kind: "task",
          start_date: startDate,
          due_date: startDate,
          status: "active",
          priority: input.priority === undefined ? 2 : priorityValue(input.priority),
          estimate_minutes: input.estimateMinutes ?? null
        },
        signal
      });
      if (!Array.isArray(rows) || rows.length !== 1) throw new Error("task_create_not_confirmed");
      return mapTask(rows[0]);
    }

    async function update(task, patch, { signal } = {}) {
      if (!task || !isUuid(task.id) || !Number.isInteger(task.version)) {
        throw new TypeError("invalid_task_reference");
      }
      const body = {};
      if (patch.title !== undefined) {
        const title = String(patch.title).trim();
        if (!title || title.length > 200) throw new TypeError("invalid_task_title");
        body.title = title;
      }
      if (patch.startDate !== undefined) {
        if (!isDate(patch.startDate)) throw new TypeError("invalid_task_date");
        body.start_date = patch.startDate;
        body.due_date = patch.startDate;
      }
      if (patch.estimateMinutes !== undefined) {
        if (patch.estimateMinutes !== null &&
            (!Number.isInteger(patch.estimateMinutes) || patch.estimateMinutes < 1 || patch.estimateMinutes > 10080)) {
          throw new TypeError("invalid_task_estimate");
        }
        body.estimate_minutes = patch.estimateMinutes;
      }
      if (patch.status !== undefined) {
        if (!["active", "completed", "archived"].includes(patch.status)) throw new TypeError("invalid_task_status");
        body.status = patch.status;
        if (patch.status === "archived") body.deleted_at = new Date().toISOString();
        else body.deleted_at = null;
      }
      if (patch.priority !== undefined) {
        body.priority = priorityValue(patch.priority);
      }
      if (!Object.keys(body).length) throw new TypeError("empty_task_update");

      const rows = await api.request("tasks", {
        method: "PATCH",
        query: { id: task.id },
        expectedVersion: task.version,
        body,
        signal
      });
      if (!Array.isArray(rows) || rows.length !== 1) throw new Error("task_update_not_confirmed");
      return mapTask(rows[0]);
    }

    return Object.freeze({ listJourneys, createJourney, list, getById, create, update });
  }

  return Object.freeze({ createTaskRepository, mapJourney, mapTask, toTimelineEvent, priorityValues });
});
