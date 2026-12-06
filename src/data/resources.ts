export type ResourceMode = "read-write" | "read-only" | "append" | "rpc";

export type ResourceDescriptor = {
  table: string;
  mode: ResourceMode;
  journeyScoped: boolean;
  order: string;
  hasId: boolean;
  ownerKeyed: boolean;
  lifecycleField?: string;
  excludeDeleted?: boolean;
  excludeArchived?: boolean;
  readyOnly?: boolean;
  range?: { column: string; kind: "date" | "timestamp" };
  updateFields?: string[];
  cursorFields?: string[];
  parentJourney?: string;
  rpc?: string;
};

const readWrite: Pick<ResourceDescriptor, "mode" | "journeyScoped" | "order" | "hasId" | "ownerKeyed"> = {
  mode: "read-write",
  journeyScoped: false,
  order: "id.desc",
  hasId: true,
  ownerKeyed: false
};

function resource(overrides: Partial<ResourceDescriptor> & { table: string }): ResourceDescriptor {
  return { ...readWrite, ...overrides };
}

export const RESOURCES: Record<string, ResourceDescriptor> = {
  "user-preferences": resource({ table: "user_preferences", hasId: false, ownerKeyed: true, order: "owner_id.asc" }),
  journeys: resource({ table: "journeys" }),
  locations: resource({ table: "locations", journeyScoped: true, lifecycleField: "deleted_at" }),
  paths: resource({ table: "paths", journeyScoped: true, lifecycleField: "archived_at" }),
  stations: resource({ table: "stations", journeyScoped: true, lifecycleField: "deleted_at" }),
  projects: resource({ table: "projects", journeyScoped: true, lifecycleField: "deleted_at" }),
  goals: resource({ table: "goals", lifecycleField: "deleted_at" }),
  tasks: resource({ table: "tasks", journeyScoped: true, lifecycleField: "deleted_at" }),
  "task-occurrences": resource({ table: "task_occurrences" }),
  "task-subtasks": resource({ table: "task_subtasks", parentJourney: "tasks", lifecycleField: "archived_at" }),
  habits: resource({ table: "habits", journeyScoped: true, lifecycleField: "deleted_at" }),
  "habit-revisions": resource({ table: "habit_revisions", mode: "append", parentJourney: "habits" }),
  "habit-records": resource({
    table: "habit_records",
    parentJourney: "habits",
    range: { column: "local_date", kind: "date" },
    updateFields: ["status", "amount"]
  }),
  "project-milestones": resource({ table: "project_milestones" }),
  "goal-project-links": resource({
    table: "goal_project_links",
    mode: "append",
    hasId: false,
    order: "goal_id.desc,project_id.desc",
    cursorFields: ["goal_id", "project_id"]
  }),
  "goal-task-links": resource({
    table: "goal_task_links",
    mode: "append",
    hasId: false,
    order: "goal_id.desc,task_id.desc",
    cursorFields: ["goal_id", "task_id"]
  }),
  "goal-habit-links": resource({
    table: "goal_habit_links",
    mode: "append",
    hasId: false,
    order: "goal_id.desc,habit_id.desc",
    cursorFields: ["goal_id", "habit_id"]
  }),
  "calendar-events": resource({ table: "calendar_events", journeyScoped: true, lifecycleField: "deleted_at" }),
  "daily-reflections": resource({
    table: "daily_reflections",
    journeyScoped: true,
    range: { column: "local_date", kind: "date" }
  }),
  "prayer-records": resource({ table: "prayer_records", journeyScoped: true, range: { column: "local_date", kind: "date" } }),
  "delete-prayer-records": resource({ table: "delete_own_prayer_records", mode: "rpc", rpc: "delete_own_prayer_records" }),
  "delete-health-records": resource({ table: "delete_own_health_records", mode: "rpc", rpc: "delete_own_health_records" }),
  "study-courses": resource({ table: "study_courses", journeyScoped: true, lifecycleField: "deleted_at" }),
  "study-lessons": resource({ table: "study_lessons" }),
  "study-sessions": resource({
    table: "study_sessions",
    mode: "append",
    journeyScoped: true,
    range: { column: "started_at", kind: "timestamp" }
  }),
  "activity-sessions": resource({
    table: "activity_sessions",
    mode: "append",
    journeyScoped: true,
    range: { column: "started_at", kind: "timestamp" }
  }),
  "sleep-records": resource({
    table: "sleep_records",
    journeyScoped: true,
    range: { column: "wake_local_date", kind: "date" }
  }),
  "meal-logs": resource({
    table: "meal_logs",
    journeyScoped: true,
    lifecycleField: "deleted_at",
    range: { column: "occurred_at", kind: "timestamp" }
  }),
  notes: resource({ table: "notes", journeyScoped: true, lifecycleField: "deleted_at" }),
  "note-goal-links": resource({
    table: "note_goal_links",
    mode: "append",
    hasId: false,
    order: "note_id.desc,goal_id.desc",
    cursorFields: ["note_id", "goal_id"]
  }),
  "note-task-links": resource({
    table: "note_task_links",
    mode: "append",
    hasId: false,
    order: "note_id.desc,task_id.desc",
    cursorFields: ["note_id", "task_id"]
  }),
  "note-project-links": resource({
    table: "note_project_links",
    mode: "append",
    hasId: false,
    order: "note_id.desc,project_id.desc",
    cursorFields: ["note_id", "project_id"]
  }),
  attachments: resource({ table: "attachments", mode: "read-only", excludeDeleted: true, readyOnly: true }),
  "attachment-links": resource({ table: "attachment_links", mode: "read-only" }),
  "shopping-lists": resource({ table: "shopping_lists", lifecycleField: "deleted_at" }),
  "shopping-items": resource({ table: "shopping_items", lifecycleField: "archived_at" }),
  "purchase-checklist-items": resource({ table: "purchase_checklist_items", lifecycleField: "deleted_at" }),
  subscriptions: resource({ table: "subscriptions", excludeDeleted: true }),
  "subscription-occurrences": resource({ table: "subscription_occurrences" }),
  "financial-accounts": resource({ table: "financial_accounts", lifecycleField: "deleted_at" }),
  "finance-categories": resource({ table: "finance_categories", lifecycleField: "archived_at" }),
  budgets: resource({ table: "budgets", lifecycleField: "deleted_at" }),
  "budget-category-limits": resource({ table: "budget_category_limits" }),
  "financial-transactions": resource({ table: "financial_transactions", mode: "read-only" }),
  "audit-events": resource({ table: "audit_events", mode: "read-only", order: "occurred_at.desc,id.desc" }),
  "reminder-rules": resource({ table: "reminder_rules" })
};

export function describeResource(name: string): ResourceDescriptor | null {
  return RESOURCES[name] ?? null;
}
