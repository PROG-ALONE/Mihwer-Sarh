"use strict";

(function attachMihwerModuleRecords(root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.MihwerModuleRecords = api;
})(typeof globalThis !== "undefined" ? globalThis : this, root => {
  const { ApiError } = root.MihwerApiClient || require("./api-client");
  const { isUuid, isDate } = root.MihwerDataValidation || require("./data-validation");
  const { utcToZonedLocal, zonedLocalToUtc } = root.MihwerTimeZone || require("./time-zone");
  const tracker = root.MihwerLiveTracker || require("./live-tracker");

  const COMPOSITE_RELATION_CURSORS = Object.freeze({
    "goal-project-links": ["goal_id", "project_id"],
    "goal-task-links": ["goal_id", "task_id"],
    "goal-habit-links": ["goal_id", "habit_id"],
    "note-goal-links": ["note_id", "goal_id"],
    "note-task-links": ["note_id", "task_id"],
    "note-project-links": ["note_id", "project_id"]
  });
  const timestampMicros = value => {
    const fraction = /\.(\d{1,6})/.exec(value)?.[1] || "";
    const milliseconds = Date.parse(value);
    return Number.isFinite(milliseconds)
      ? milliseconds * 1000 + Number(fraction.padEnd(6, "0").slice(3) || 0)
      : NaN;
  };
  const STATUS = ["active", "paused", "completed", "archived"];
  const CURRENCY = { name: "currency", type: "text", required: true, pattern: "^[A-Z]{3}$", max: 3, initial: "SAR" };
  const opt = (values, ar, en) => values.map((value, index) => ({ value, ar: ar[index], en: en[index] }));
  function nextOccurrence(date, cadence) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return "";
    const parsed = new Date(`${date}T00:00:00.000Z`);
    if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== date) return "";
    const [year, month, day] = date.split("-").map(Number);
    if (cadence === "weekly") return new Date(Date.UTC(year, month - 1, day + 7)).toISOString().slice(0, 10);
    const months = cadence === "monthly" ? 1 : cadence === "quarterly" ? 3 : cadence === "yearly" ? 12 : 0;
    if (!months) return "";
    const targetMonth = month - 1 + months;
    const targetYear = year + Math.floor(targetMonth / 12);
    const normalizedMonth = targetMonth % 12;
    const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
    return new Date(Date.UTC(targetYear, normalizedMonth, Math.min(day, lastDay))).toISOString().slice(0, 10);
  }
  function subscriptionDueNotice(subscription, today, language = "ar") {
    if (subscription.status !== "active" || !isDate(subscription.next_due_date) || !isDate(today)) return "";
    const days = (Date.parse(`${subscription.next_due_date}T00:00:00.000Z`) - Date.parse(`${today}T00:00:00.000Z`)) / 86_400_000;
    if (days < 0) return language === "en" ? "Past due · payment not verified" : "تجاوز موعد الاستحقاق · الدفع غير مؤكد";
    if (days === 0) return language === "en" ? "Due today · payment not verified" : "مستحق اليوم · الدفع غير مؤكد";
    if (days <= 7) return language === "en" ? `Due in ${days} days · payment not verified` : `يستحق خلال ${days} أيام · الدفع غير مؤكد`;
    return "";
  }
  function shoppingTotals(items) {
    const totals = new Map();
    let excluded = 0;
    for (const item of items) {
      const quantity = String(item.quantity ?? "").trim();
      const price = String(item.unit_price ?? "");
      if (!/^\d{1,12}$/.test(quantity) || !/^\d{1,12}(?:\.\d{1,2})?$/.test(price) ||
          !/^[A-Z]{3}$/.test(item.price_currency || "")) {
        excluded++;
        continue;
      }
      const [whole, fraction = ""] = price.split(".");
      const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
      totals.set(item.price_currency, (totals.get(item.price_currency) || 0n) + cents * BigInt(quantity));
    }
    return {
      excluded,
      totals: [...totals].sort(([a], [b]) => a.localeCompare(b)).map(([currency, value]) => ({
        currency, amount: `${value / 100n}.${String(value % 100n).padStart(2, "0")}`
      }))
    };
  }
  function emptyFinanceRows() {
    return { subscriptions: [], occurrences: [], purchases: [], items: [], checklist: [], tasks: [], audit: [] };
  }
  const statusOptions = opt(STATUS, ["نشط", "متوقف مؤقتاً", "مكتمل", "مؤرشف"], ["Active", "Paused", "Completed", "Archived"]);
  const RRULES = opt(["", "FREQ=DAILY", "FREQ=WEEKLY", "FREQ=MONTHLY", "FREQ=YEARLY"],
    ["بلا تكرار", "يومي", "أسبوعي", "شهري", "سنوي"], ["No repeat", "Daily", "Weekly", "Monthly", "Yearly"]);
  const WEEKDAYS = { ar: ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };

  const L = {
    title: ["title", "العنوان", "Title"], description: ["description", "الوصف", "Description"],
    start_date: ["start_date", "تاريخ البدء", "Start date"], target_date: ["target_date", "التاريخ المستهدف", "Target date"],
    end_date: ["end_date", "تاريخ الانتهاء", "End date"], status: ["status", "الحالة", "Status"], name: ["name", "الاسم", "Name"],
    notes: ["notes", "ملاحظات", "Notes"], started_at: ["started_at", "البداية", "Start"], ended_at: ["ended_at", "النهاية", "End"]
  };
  const label = key => ({ ar: L[key][1], en: L[key][2] });
  const field = (name, type, extra = {}) => ({ name, type, label: L[name] ? label(name) : extra.label, ...extra });

  const MODULES = Object.freeze([
    { key: "daily-reflections", group: "day", resource: "daily-reflections", journey: true, editable: true, uniqueDate: "local_date",
      ar: "سجل بداية اليوم", en: "Start-of-day record", dateField: "local_date", range: "date", timeline: true,
      fields: [
        field("local_date", "date", { required: true, label: { ar: "اليوم", en: "Day" }, initial: ctx => ctx.today }),
        field("intention", "textarea", { max: 1000, label: { ar: "نية اليوم", en: "Intention" } }),
        field("mood", "select", { label: { ar: "الحالة", en: "Mood" }, options: opt(["", "great", "good", "neutral", "low", "difficult"],
          ["—", "ممتاز", "جيد", "محايد", "منخفض", "صعب"], ["—", "Great", "Good", "Neutral", "Low", "Difficult"]) }),
        field("note", "textarea", { max: 5000, label: { ar: "ملاحظة", en: "Note" } })
      ], summary: r => r.intention || r.note || r.mood || "" },
    { key: "habits", group: "day", resource: "habits", journey: true, editable: true, archivable: true, archiveColumn: "deleted_at", legacyArchivedStatus: "archived", restoreLegacyStatus: "active", ar: "تعريف العادات", en: "Habit definitions",
      dateField: "start_date", habit: true,
      fields: [
        field("name", "text", { required: true, max: 160 }),
        field("start_date", "date", { required: true, createOnly: true, initial: ctx => ctx.today }),
        field("end_date", "date"),
        field("status", "select", { options: opt(["active", "paused"], ["نشطة", "متوقفة"], ["Active", "Paused"]) }),
        field("frequency", "select", { schedule: true, label: { ar: "التكرار", en: "Frequency" },
          options: opt(["daily", "weekly", "custom"], ["يومي", "أسبوعي", "مخصص"], ["Daily", "Weekly", "Custom"]) }),
        field("days", "days", { schedule: true, label: { ar: "الأيام", en: "Days" } }),
        field("target", "number", { schedule: true, required: true, min: 0.01, step: "0.01", initial: 1, label: { ar: "الهدف", en: "Target" } }),
        field("unit", "text", { schedule: true, required: true, max: 40, initial: "times", label: { ar: "الوحدة", en: "Unit" } }),
        field("effective_date", "date", { scheduleDate: true, label: { ar: "يسري تغيير الجدول من", en: "Schedule change effective" }, initial: ctx => ctx.today })
      ], summary: r => `${r.target} ${r.unit} · ${r.frequency}` },
    { key: "task-subtasks", group: "day", resource: "task-subtasks", journeyFilter: true, editable: true, archivable: true, archiveColumn: "archived_at",
      ar: "المهام الفرعية", en: "Subtasks", dependencies: ["tasks"],
      fields: [
        field("task_id", "relation", { required: true, optionsFrom: "tasks", label: { ar: "المهمة", en: "Task" } }),
        field("title", "text", { required: true, max: 200 }),
        field("due_date", "date", { label: { ar: "تاريخ الاستحقاق", en: "Due date" } }),
        field("sort_order", "number", { min: 0, step: "1", initial: 0, label: { ar: "الترتيب", en: "Order" } })
      ], summary: r => r.due_date || "" },
    { key: "habit-records", group: "day", resource: "habit-records", journey: true, editable: true, timeline: true,
      dateField: "local_date", range: "date", dependencies: ["habits"],
      ar: "سجلات العادات", en: "Habit records",
      fields: [
        field("habit_id", "relation", { required: true, optionsFrom: "habits", label: { ar: "العادة", en: "Habit" } }),
        field("local_date", "date", { required: true, label: { ar: "التاريخ", en: "Date" }, initial: ctx => ctx.today }),
        field("status", "select", { required: true, label: { ar: "الحالة", en: "Status" },
          options: opt(["completed", "partial", "skipped"], ["مكتملة", "جزئية", "تم تخطيها"], ["Completed", "Partial", "Skipped"]) }),
        field("amount", "number", { min: 0, step: "0.01", label: { ar: "المقدار", en: "Amount" } })
      ], title: r => r.habit_id, summary: r => `${r.status}${r.amount == null ? "" : ` · ${r.amount}`}` },
    { key: "calendar-events", group: "day", resource: "calendar-events", journey: true, editable: true, archivable: true, archiveColumn: "deleted_at", ar: "المواعيد", en: "Appointments",
      dateField: "start_at", zone: true,
      fields: [
        field("title", "text", { required: true, max: 200 }),
        field("details", "textarea", { label: { ar: "التفاصيل", en: "Details" } }),
        field("start_at", "datetime", { required: true, timed: true, label: { ar: "يبدأ", en: "Starts" } }),
        field("end_at", "datetime", { required: true, timed: true, label: { ar: "ينتهي", en: "Ends" } }),
        field("recurrence_rule", "select", { label: { ar: "التكرار", en: "Repeat" }, options: RRULES, nullable: true })
      ], summary: r => r.recurrence_rule || "" },
    { key: "locations", group: "journey", resource: "locations", journey: true, editable: true, archivable: true, archiveColumn: "deleted_at",
      ar: "مواقع الرحلة", en: "Journey locations",
      fields: [
        field("label", "text", { required: true, max: 120, label: { ar: "اسم الموقع", en: "Location name" } }),
        field("latitude", "number", { required: true, min: -90, max: 90, step: "any", label: { ar: "خط العرض", en: "Latitude" } }),
        field("longitude", "number", { required: true, min: -180, max: 180, step: "any", label: { ar: "خط الطول", en: "Longitude" } }),
        field("time_zone", "time-zone", { required: true, initial: ctx => ctx.timeZone, label: { ar: "المنطقة الزمنية", en: "Time zone" } }),
        field("consented_at", "consent", { required: true, createOnly: true, label: { ar: "أوافق على حفظ الموقع الدقيق لهذه الرحلة", en: "I consent to storing this precise location for this journey" } })
      ],
      summary: (r, language) => `${r.latitude}, ${r.longitude} · ${r.time_zone}${r.is_default ? ` · ${language === "en" ? "Default" : "افتراضي"}` : ""}`
    },
    { key: "journey-paths", group: "journey", resource: "paths", journey: true, editable: true, archivable: true, archiveColumn: "archived_at",
      ar: "المسارات", en: "Paths",
      fields: [
        field("slug", "text", { required: true, max: 80, pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$", label: { ar: "المعرّف المختصر", en: "Slug" } }),
        field("title", "text", { required: true, max: 160 }),
        field("description", "textarea", { max: 5000 }),
        field("sort_order", "number", { min: 0, step: "1", integer: true, initial: 0, label: { ar: "الترتيب", en: "Order" } })
      ],
      summary: r => [r.slug, r.description].filter(Boolean).join(" · ")
    },
    { key: "stations", group: "journey", resource: "stations", journey: true, journeyFilter: true, editable: true, archivable: true, archiveColumn: "deleted_at",
      ar: "محطات الرحلة", en: "Journey stations", dependencies: ["journey-paths"],
      fields: [
        field("path_id", "relation", { optionsFrom: "journey-paths", nullable: true, label: { ar: "المسار", en: "Path" } }),
        field("title", "text", { required: true, max: 160 }),
        field("description", "textarea", { max: 5000 }),
        field("sort_order", "number", { min: 0, step: "1", integer: true, initial: 0, label: { ar: "الترتيب", en: "Order" } })
      ],
      summary: r => `${r.sort_order} · ${r.description || ""}`
    },
    { key: "station-tasks", group: "journey", resource: "tasks", journeyFilter: true, editable: true, generateOnly: true,
      ar: "ربط المهام بالمحطات", en: "Link tasks to stations", dependencies: ["stations"],
      fields: [
        field("station_id", "relation", { optionsFrom: "stations", nullable: true, label: { ar: "المحطة", en: "Station" } })
      ],
      summary: r => r.status
    },
    { key: "projects", group: "plan", resource: "projects", editable: true, archivable: true, archiveColumn: "deleted_at", ar: "المشاريع", en: "Projects", dateField: "target_date",
      fields: [field("title", "text", { required: true, max: 200 }), field("description", "textarea"),
        field("start_date", "date"), field("target_date", "date"), field("status", "select", { options: statusOptions })],
      summary: r => r.status },
    { key: "goals", group: "plan", resource: "goals", editable: true, archivable: true, archiveColumn: "deleted_at", ar: "الأهداف", en: "Goals", dateField: "target_date",
      fields: [field("title", "text", { required: true, max: 200 }), field("description", "textarea"),
        field("time_horizon", "select", { required: true, label: { ar: "المدى", en: "Horizon" },
          options: opt(["short", "medium", "long"], ["قصير", "متوسط", "طويل"], ["Short", "Medium", "Long"]) }),
        field("start_date", "date", { required: true, initial: ctx => ctx.today }), field("target_date", "date"),
        field("status", "select", { options: statusOptions })], summary: r => `${r.time_horizon} · ${r.status}` },
    { key: "project-milestones", group: "plan", resource: "project-milestones", editable: true, ar: "مراحل المشاريع", en: "Project milestones", dateField: "due_date",
      dependencies: ["projects"],
      fields: [
        field("project_id", "relation", { required: true, optionsFrom: "projects", label: { ar: "المشروع", en: "Project" } }),
        field("title", "text", { required: true, max: 200 }),
        field("due_date", "date", { label: { ar: "تاريخ الاستحقاق", en: "Due date" } }),
        field("status", "select", { required: true, label: { ar: "الحالة", en: "Status" },
          options: opt(["pending", "completed", "cancelled"], ["قيد التنفيذ", "مكتملة", "ملغاة"], ["Pending", "Completed", "Cancelled"]) })
      ], summary: r => r.status },
    { key: "goal-project-links", group: "plan", resource: "goal-project-links", hasId: false, cursorFields: ["goal_id", "project_id"], editable: false, appendOnly: true,
      ar: "ربط الأهداف بالمشاريع", en: "Link goals to projects", dependencies: ["goals", "projects"],
      fields: [
        field("goal_id", "relation", { required: true, optionsFrom: "goals", label: { ar: "الهدف", en: "Goal" } }),
        field("project_id", "relation", { required: true, optionsFrom: "projects", label: { ar: "المشروع", en: "Project" } })
      ], title: r => `${r.goal_id} · ${r.project_id}` },
    { key: "goal-task-links", group: "plan", resource: "goal-task-links", hasId: false, cursorFields: ["goal_id", "task_id"], editable: false, appendOnly: true,
      ar: "ربط الأهداف بالمهام", en: "Link goals to tasks", dependencies: ["goals", "tasks"],
      fields: [
        field("goal_id", "relation", { required: true, optionsFrom: "goals", label: { ar: "الهدف", en: "Goal" } }),
        field("task_id", "relation", { required: true, optionsFrom: "tasks", label: { ar: "المهمة", en: "Task" } })
      ] },
    { key: "goal-habit-links", group: "plan", resource: "goal-habit-links", hasId: false, cursorFields: ["goal_id", "habit_id"], editable: false, appendOnly: true,
      ar: "ربط الأهداف بالعادات", en: "Link goals to habits", dependencies: ["goals", "habits"],
      fields: [
        field("goal_id", "relation", { required: true, optionsFrom: "goals", label: { ar: "الهدف", en: "Goal" } }),
        field("habit_id", "relation", { required: true, optionsFrom: "habits", label: { ar: "العادة", en: "Habit" } })
      ] },
    { key: "note-goal-links", group: "notes", resource: "note-goal-links", hasId: false, cursorFields: ["note_id", "goal_id"], editable: false, appendOnly: true,
      ar: "ربط الملاحظات بالأهداف", en: "Link notes to goals", dependencies: ["notes", "goals"],
      fields: [
        field("note_id", "relation", { required: true, optionsFrom: "notes", label: { ar: "الملاحظة", en: "Note" } }),
        field("goal_id", "relation", { required: true, optionsFrom: "goals", label: { ar: "الهدف", en: "Goal" } })
      ] },
    { key: "note-task-links", group: "notes", resource: "note-task-links", hasId: false, cursorFields: ["note_id", "task_id"], editable: false, appendOnly: true,
      ar: "ربط الملاحظات بالمهام", en: "Link notes to tasks", dependencies: ["notes", "tasks"],
      fields: [
        field("note_id", "relation", { required: true, optionsFrom: "notes", label: { ar: "الملاحظة", en: "Note" } }),
        field("task_id", "relation", { required: true, optionsFrom: "tasks", label: { ar: "المهمة", en: "Task" } })
      ] },
    { key: "note-project-links", group: "notes", resource: "note-project-links", hasId: false, cursorFields: ["note_id", "project_id"], editable: false, appendOnly: true,
      ar: "ربط الملاحظات بالمشاريع", en: "Link notes to projects", dependencies: ["notes", "projects"],
      fields: [
        field("note_id", "relation", { required: true, optionsFrom: "notes", label: { ar: "الملاحظة", en: "Note" } }),
        field("project_id", "relation", { required: true, optionsFrom: "projects", label: { ar: "المشروع", en: "Project" } })
      ] },
    { key: "study-courses", group: "study", resource: "study-courses", journey: true, editable: true, archivable: true, archiveColumn: "deleted_at", ar: "المقررات", en: "Courses",
      fields: [field("title", "text", { required: true, max: 200 }), field("provider", "text", { label: { ar: "الجهة", en: "Provider" } }),
        field("status", "select", { options: statusOptions })], summary: r => r.provider || r.status },
    { key: "study-lessons", group: "study", resource: "study-lessons", editable: true, ar: "دروس المقررات", en: "Course lessons",
      dependencies: ["study-courses"],
      fields: [
        field("course_id", "relation", { required: true, optionsFrom: "study-courses", label: { ar: "المقرر", en: "Course" } }),
        field("title", "text", { required: true, max: 200 }),
        field("sort_order", "number", { min: 0, step: "1", initial: 0, label: { ar: "الترتيب", en: "Order" } }),
        field("status", "select", { required: true, label: { ar: "الحالة", en: "Status" },
          options: opt(["pending", "completed", "skipped"], ["قيد التنفيذ", "مكتمل", "تم تجاوزه"], ["Pending", "Completed", "Skipped"]) })
      ], summary: r => r.status },
    { key: "study-sessions", group: "study", resource: "study-sessions", journey: true, editable: false, zone: true, timeline: true,
      ar: "جلسات الدراسة والعمل", en: "Study and work sessions", dateField: "started_at", range: "timestamp",
      fields: [field("started_at", "datetime", { required: true }), field("ended_at", "datetime"),
        field("focus_minutes", "number", { min: 1, max: 10080, step: "1", label: { ar: "دقائق التركيز", en: "Focus minutes" } }),
        field("notes", "textarea", { max: 5000 })], summary: r => r.focus_minutes ? `${r.focus_minutes}′` : "" },
    { key: "activity-sessions", group: "health", resource: "activity-sessions", journey: true, editable: false, zone: true, consent: "health",
      timeline: true, ar: "الأنشطة والتمارين", en: "Activities and exercise", dateField: "started_at", range: "timestamp",
      fields: [field("activity_type", "text", { required: true, max: 80, label: { ar: "النشاط", en: "Activity" } }),
        field("started_at", "datetime", { required: true }), field("ended_at", "datetime"),
        field("duration_minutes", "number", { min: 1, max: 10080, step: "1", label: { ar: "المدة بالدقائق", en: "Minutes" } }),
        field("notes", "textarea", { max: 5000 })], title: r => r.activity_type, summary: r => r.duration_minutes ? `${r.duration_minutes}′` : "" },
    { key: "sleep-records", group: "health", resource: "sleep-records", journey: true, editable: true, zone: true, consent: "health",
      timeline: true, ar: "النوم والراحة", en: "Sleep and rest", dateField: "wake_local_date", range: "date",
      fields: [field("wake_local_date", "date", { required: true, label: { ar: "يوم الاستيقاظ", en: "Wake day" }, initial: ctx => ctx.today }),
        field("sleep_start_at", "datetime", { required: true, label: { ar: "وقت النوم", en: "Slept at" } }),
        field("wake_at", "datetime", { required: true, label: { ar: "وقت الاستيقاظ", en: "Woke at" } }),
        field("notes", "textarea", { max: 5000 })], title: () => ({ ar: "نوم", en: "Sleep" }) },
    { key: "meal-logs", group: "health", resource: "meal-logs", journey: true, editable: true, archivable: true, archiveColumn: "deleted_at", zone: true, consent: "health", timeline: true,
      ar: "الوجبات", en: "Meals", dateField: "occurred_at", range: "timestamp",
      fields: [field("occurred_at", "datetime", { required: true, label: { ar: "الوقت", en: "Time" } }),
        field("meal_type", "select", { required: true, label: { ar: "النوع", en: "Type" }, options: opt(["breakfast", "lunch", "dinner", "snack", "other"],
          ["فطور", "غداء", "عشاء", "وجبة خفيفة", "أخرى"], ["Breakfast", "Lunch", "Dinner", "Snack", "Other"]) }),
        field("description", "textarea", { required: true, max: 2000 })], title: r => r.description },
    { key: "prayer-records", group: "health", resource: "prayer-records", journey: true, editable: true, zone: true, consent: "prayer",
      timeline: true, ar: "سجل الصلاة (اختياري)", en: "Prayer log (optional)", dateField: "local_date", range: "date",
      fields: [field("local_date", "date", { required: true, label: { ar: "اليوم", en: "Day" }, initial: ctx => ctx.today }),
        field("prayer_key", "select", { required: true, label: { ar: "الصلاة", en: "Prayer" }, options: opt(["fajr", "dhuhr", "asr", "maghrib", "isha"],
          ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"], ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"]) }),
        field("fard_units", "number", { min: 0, max: 20, step: "1", initial: 0, label: { ar: "ركعات الفرض المؤداة", en: "Fard units done" } }),
        field("target_fard", "number", { min: 0, max: 20, step: "1", initial: 2, label: { ar: "ركعات الفرض", en: "Fard units" } }),
        field("before_units", "number", { min: 0, max: 20, step: "1", initial: 0, label: { ar: "السنة القبلية المؤداة", en: "Before done" } }),
        field("target_before", "number", { min: 0, max: 20, step: "1", initial: 0, label: { ar: "السنة القبلية", en: "Before target" } }),
        field("after_units", "number", { min: 0, max: 20, step: "1", initial: 0, label: { ar: "السنة البعدية المؤداة", en: "After done" } }),
        field("target_after", "number", { min: 0, max: 20, step: "1", initial: 0, label: { ar: "السنة البعدية", en: "After target" } })
      ], title: r => r.prayer_key, summary: r => `${r.fard_units}/${r.target_fard}` },
    { key: "notes", group: "notes", resource: "notes", editable: true, archivable: true, archiveColumn: "deleted_at", ar: "الملاحظات والأفكار واللحظات", en: "Notes, ideas and moments",
      dateField: "note_date",
      fields: [field("kind", "select", { required: true, label: { ar: "النوع", en: "Kind" }, options: opt(["note", "idea", "link", "moment"], ["ملاحظة", "فكرة", "رابط", "لحظة"], ["Note", "Idea", "Link", "Moment"]) }),
        field("title", "text", { max: 200 }), field("body", "textarea", { required: true, max: 50000, label: { ar: "النص", en: "Text" } }),
        field("url", "url", { label: { ar: "الرابط", en: "URL" } }), field("note_date", "date", { label: { ar: "التاريخ", en: "Date" } })],
      title: r => r.title, summary: (r, language) => ({
        note: { ar: "ملاحظة", en: "Note" }, idea: { ar: "فكرة", en: "Idea" },
        link: { ar: "رابط", en: "Link" }, moment: { ar: "لحظة", en: "Moment" }
      }[r.kind]?.[language] || r.kind) },
    { key: "financial-accounts", group: "finance", resource: "financial-accounts", editable: true, archivable: true, archiveColumn: "deleted_at", ar: "الحسابات", en: "Accounts",
      fields: [field("name", "text", { required: true, max: 160 }), { ...CURRENCY, label: { ar: "العملة", en: "Currency" } },
        field("opening_balance", "number", { step: "0.01", initial: 0, label: { ar: "الرصيد الافتتاحي", en: "Opening balance" } }),
        field("status", "select", { options: opt(["active", "archived"], ["نشط", "مؤرشف"], ["Active", "Archived"]) })],
      summary: r => `${r.opening_balance} ${r.currency}` },
    { key: "finance-categories", group: "finance", resource: "finance-categories", editable: true, archivable: true, archiveColumn: "archived_at", ar: "التصنيفات", en: "Categories",
      fields: [field("name", "text", { required: true, max: 100 }),
        field("transaction_kind", "select", { required: true, label: { ar: "النوع", en: "Kind" }, options: opt(["expense", "income", "transfer"], ["مصروف", "دخل", "تحويل"], ["Expense", "Income", "Transfer"]) })],
      summary: r => r.transaction_kind },
    { key: "budgets", group: "finance", resource: "budgets", editable: true, archivable: true, archiveColumn: "deleted_at", ar: "الميزانيات", en: "Budgets", dateField: "start_date",
      fields: [field("name", "text", { required: true, max: 160 }), { ...CURRENCY, label: { ar: "العملة", en: "Currency" } },
        field("period_kind", "select", { required: true, label: { ar: "الفترة", en: "Period" }, options: opt(["monthly", "weekly", "yearly", "custom"], ["شهرية", "أسبوعية", "سنوية", "مخصصة"], ["Monthly", "Weekly", "Yearly", "Custom"]) }),
        field("start_date", "date", { required: true, initial: ctx => ctx.today }), field("end_date", "date")], summary: r => r.period_kind },
    { key: "budget-category-limits", group: "finance", resource: "budget-category-limits", editable: true, relationTitle: true,
      ar: "حدود الميزانية حسب التصنيف", en: "Budget category limits",
      dependencies: ["budgets", "finance-categories"],
      fields: [
        field("budget_id", "relation", { required: true, optionsFrom: "budgets", label: { ar: "الميزانية", en: "Budget" } }),
        field("category_id", "relation", { required: true, optionsFrom: "finance-categories", label: { ar: "التصنيف", en: "Category" } }),
        field("amount_limit", "number", { required: true, min: 0.01, step: "0.01", label: { ar: "الحد", en: "Limit" } })
      ], title: r => r.amount_limit, summary: r => String(r.amount_limit) },
    { key: "subscriptions", group: "finance", resource: "subscriptions", editable: true, ar: "الاشتراكات", en: "Subscriptions", dateField: "next_due_date",
      fields: [field("name", "text", { required: true, max: 200 }),
        field("provider", "text", { max: 200, label: { ar: "الجهة أو الخدمة", en: "Provider or service" } }),
        field("amount", "number", { required: true, min: 0, step: "0.01", label: { ar: "المبلغ", en: "Amount" } }), { ...CURRENCY, label: { ar: "العملة", en: "Currency" } },
        field("cadence", "select", { required: true, label: { ar: "الدورة", en: "Cadence" }, options: opt(["monthly", "weekly", "quarterly", "yearly"], ["شهري", "أسبوعي", "ربع سنوي", "سنوي"], ["Monthly", "Weekly", "Quarterly", "Yearly"]) }),
        field("start_date", "date", { label: { ar: "تاريخ البدء", en: "Start date" }, initial: ctx => ctx.today }),
        field("next_due_date", "date", { required: true, label: { ar: "الاستحقاق التالي", en: "Next due" }, initial: ctx => ctx.today }),
        field("status", "select", { options: opt(["active", "paused", "cancelled"], ["نشط", "متوقف", "ملغى"], ["Active", "Paused", "Cancelled"]) }),
        field("notes", "textarea", { max: 5000, label: { ar: "ملاحظات", en: "Notes" } })],
      summary: r => `${r.amount} ${r.currency} · ${r.cadence}` },
    { key: "subscription-occurrences", group: "finance", resource: "subscription-occurrences", editable: true, generateOnly: true, ar: "استحقاقات الاشتراكات", en: "Subscription occurrences",
      dependencies: ["subscriptions"],
      title: r => r.due_date,
      fields: [
        field("subscription_id", "relation", { required: true, createOnly: true, optionsFrom: "subscriptions", label: { ar: "الاشتراك", en: "Subscription" } }),
        field("period_start", "date", { required: true, createOnly: true, label: { ar: "بداية الدورة", en: "Period start" } }),
        field("due_date", "date", { required: true, createOnly: true, label: { ar: "تاريخ الاستحقاق", en: "Due date" } }),
        field("status", "select", { required: true, label: { ar: "الحالة", en: "Status" },
          options: opt(["due", "paid", "skipped", "cancelled"], ["مستحق", "مسجل كمدفوع", "تم تجاوزه", "ملغى"], ["Due", "Recorded paid", "Skipped", "Cancelled"]) })
      ], summary: r => `${r.due_date} · ${r.status}` },
    { key: "shopping-lists", group: "finance", resource: "shopping-lists", editable: true, archivable: true, archiveColumn: "deleted_at", ar: "المشتريات", en: "Purchases", dateField: "purchase_date",
      fields: [field("title", "text", { required: true, max: 160, label: { ar: "اسم الشراء", en: "Purchase name" } }),
        field("purchase_date", "date", { required: true, label: { ar: "تاريخ الشراء (بالتقويم المحلي)", en: "Purchase date (local calendar)" }, initial: ctx => ctx.today }),
        field("vendor", "text", { max: 200, label: { ar: "المتجر أو الجهة", en: "Store or provider" } }),
        field("amount", "number", { min: 0, step: "0.01", label: { ar: "المبلغ (اختياري)", en: "Amount (optional)" } }),
        field("currency", "text", { pattern: "^[A-Z]{3}$", max: 3, label: { ar: "العملة", en: "Currency" }, initial: "SAR" }),
        field("purchase_status", "select", { label: { ar: "حالة الشراء", en: "Purchase status" },
          options: opt(["planned", "completed", "cancelled"], ["مخطط", "مكتمل", "ملغى"], ["Planned", "Completed", "Cancelled"]) }),
        field("notes", "textarea", { max: 5000, label: { ar: "ملاحظات", en: "Notes" } }),
        field("status", "select", { options: opt(["active", "archived"], ["نشط", "مؤرشف"], ["Active", "Archived"]) })], summary: r => [r.vendor, r.amount && r.currency ? `${r.amount} ${r.currency}` : ""].filter(Boolean).join(" · ") },
    { key: "purchase-checklist-items", group: "finance", resource: "purchase-checklist-items", editable: true, archivable: true, archiveColumn: "deleted_at", completeField: "completed_at",
      ar: "عناصر تحقق المشتريات", en: "Purchase checklist items", dependencies: ["shopping-lists"],
      fields: [
        field("shopping_list_id", "relation", { required: true, optionsFrom: "shopping-lists", label: { ar: "الشراء", en: "Purchase" } }),
        field("title", "text", { required: true, max: 200, label: { ar: "العنصر", en: "Item" } }),
        field("position", "number", { min: 0, step: "1", integer: true, initial: 0, label: { ar: "الترتيب", en: "Order" } })
      ], summary: r => r.position },
    { key: "shopping-items", group: "finance", resource: "shopping-items", editable: true, archivable: true, archiveColumn: "archived_at", completeField: "checked_at",
      ar: "عناصر قوائم المشتريات", en: "Shopping list items",
      dependencies: ["shopping-lists"],
      fields: [
        field("list_id", "relation", { required: true, optionsFrom: "shopping-lists", label: { ar: "القائمة", en: "List" } }),
        field("name", "text", { required: true, max: 200, label: { ar: "العنصر", en: "Item" } }),
        field("quantity", "text", { max: 120, label: { ar: "الكمية", en: "Quantity" } }),
        field("unit_price", "number", { min: 0, max: 999999999999.99, step: "0.01", decimalPlaces: 2, label: { ar: "سعر الوحدة (اختياري)", en: "Unit price (optional)" } }),
        field("price_currency", "text", { pattern: "^[A-Z]{3}$", max: 3, label: { ar: "عملة السعر (رمز من ثلاثة أحرف)", en: "Price currency (three-letter code)" } })
      ], summary: r => [r.quantity, r.unit_price != null && r.price_currency ? `${r.unit_price} ${r.price_currency}` : ""].filter(Boolean).join(" · ") },
    { key: "financial-transactions", group: "finance", resource: "financial-transactions", editable: false, readOnly: true,
      ar: "المعاملات (عرض فقط)", en: "Transactions (read only)", dateField: "occurred_at", fields: [],
      title: r => `${r.kind} · ${r.amount} ${r.currency}` },
    { key: "user-preferences", group: "settings", resource: "user-preferences", editable: true, single: true, ar: "الإعدادات", en: "Settings",
      fields: [
        field("story_display_name", "text", { nullable: true, max: 80, label: { ar: "اسم العرض", en: "Display name" } }),
        field("locale", "select", { label: { ar: "اللغة", en: "Language" }, options: opt(["ar", "en"], ["العربية", "English"], ["Arabic", "English"]) }),
        field("time_zone", "text", { required: true, max: 64, label: { ar: "المنطقة الزمنية", en: "Time zone" }, initial: ctx => ctx.timeZone }),
        field("week_starts_on", "select", { label: { ar: "بداية الأسبوع", en: "Week starts" }, integer: true,
          options: [0, 1, 2, 3, 4, 5, 6].map(day => ({ value: String(day), ar: WEEKDAYS.ar[day], en: WEEKDAYS.en[day] })) }),
        field("calendar_kind", "select", { label: { ar: "التقويم", en: "Calendar" }, options: opt(["gregorian", "hijri"], ["ميلادي", "هجري"], ["Gregorian", "Hijri"]) }),
        field("preferred_sleep_time", "time", { nullable: true, pattern: "^(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d)?$", label: { ar: "وقت النوم المفضل", en: "Preferred bedtime" } }),
        field("preferred_wake_time", "time", { nullable: true, pattern: "^(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d)?$", label: { ar: "وقت الاستيقاظ المفضل", en: "Preferred wake time" } }),
        field("prayer_city", "text", { nullable: true, max: 100, label: { ar: "مدينة مواقيت الصلاة", en: "Prayer city" } }),
        field("prayer_country", "text", { nullable: true, max: 100, label: { ar: "دولة مواقيت الصلاة", en: "Prayer country" } }),
        field("prayer_method", "select", { nullable: true, label: { ar: "طريقة حساب الصلاة", en: "Prayer calculation method" },
          options: opt(
            ["", "0", "1", "2", "3", "4", "5", "7", "8", "9", "10", "11", "12", "13", "14", "15"],
            ["—", "جعفري", "كراتشي", "ISNA", "رابطة العالم الإسلامي", "أم القرى", "الهيئة المصرية", "طهران", "الخليج", "الكويت", "قطر", "سنغافورة", "فرنسا", "تركيا", "روسيا", "تقويم أم القرى للرؤية"],
            ["—", "Jafari", "Karachi", "ISNA", "Muslim World League", "Umm al-Qura", "Egyptian General Authority", "Tehran", "Gulf", "Kuwait", "Qatar", "Singapore", "France", "Turkey", "Russia", "Moonsighting"]
          ) }),
        field("asr_method", "select", { nullable: true, label: { ar: "حساب العصر", en: "Asr method" }, options: opt(["", "standard", "hanafi"], ["—", "الجمهور", "الحنفي"], ["—", "Standard", "Hanafi"]) }),
        ...["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"].map((prayer, index) =>
          field(`prayer_${prayer}_adjustment`, "number", { nullable: true, min: -120, max: 120, step: "1", decimalPlaces: 0,
            label: { ar: `تعديل ${["الفجر", "الشروق", "الظهر", "العصر", "المغرب", "العشاء"][index]} (دقيقة)`,
              en: `${["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"][index]} adjustment (minutes)` } })),
        field("health_data_consent_at", "consent", { label: { ar: "أوافق على حفظ بيانات النشاط والنوم والوجبات", en: "I consent to saving activity, sleep and meal data" } }),
        field("prayer_recording_consent_at", "consent", { label: { ar: "أوافق على حفظ سجل الصلاة (اختياري وخاص)", en: "I consent to saving my prayer log (optional and private)" } })
      ] }
  ]);
  const BY_KEY = new Map(MODULES.map(definition => [definition.key, definition]));
  const GROUPS = [
    ["day", "اليوم والمواعيد", "Day and appointments"], ["journey", "بنية الرحلة", "Journey structure"],
    ["plan", "المشاريع والأهداف", "Projects and goals"],
    ["study", "الدراسة والعمل", "Study and work"], ["health", "النشاط والنوم والصلاة", "Activity, sleep and prayer"],
    ["notes", "الملاحظات", "Notes"], ["finance", "المالية", "Finance"], ["settings", "الإعدادات", "Settings"]
  ];

  const messages = {
    ar: {
      heading: "وحدات مِحوَر المحفوظة", intro: "كل سجل يُقرأ ويُحفظ في مصدره الأصلي على الخادم.",
      loading: "جارٍ التحميل من الخادم…", empty: "لا توجد سجلات محفوظة بعد.", error: "تعذر تحميل السجلات من الخادم.",
      offline: "تعذر الاتصال بالخادم. تحقق من الاتصال ثم أعد المحاولة.", retry: "إعادة المحاولة", add: "إضافة", edit: "تعديل",
      save: "حفظ على الخادم", saving: "جارٍ الحفظ…", cancel: "إلغاء", saved: "أكد الخادم حفظ السجل.", updated: "أكد الخادم تحديث السجل.",
      conflict: "تغير السجل على الخادم. أُعيد تحميله؛ راجع المسودة ثم احفظ مجدداً.", validation: "تحقق من الحقول المطلوبة وصيغتها.",
      rejected: "رفض الخادم الطلب. تحقق من القيم أو من عدم تكرار السجل.", forbidden: "لا تملك صلاحية تنفيذ هذا الإجراء.",
      defaultLocationSwitchUnavailable: "تغيير الموقع الافتراضي يحتاج عملية ذرّية غير متاحة حالياً. لم يُغيّر الموقع الافتراضي.",
      consentHealth: "يتطلب هذا القسم موافقتك على حفظ بيانات الصحة من تبويب الإعدادات.",
      consentPrayer: "سجل الصلاة اختياري؛ فعّل الموافقة عليه من تبويب الإعدادات إن رغبت.",
      readOnly: "للعرض فقط؛ لا تُنشأ المعاملات المالية من الواجهة دون مسار محاسبي ذري.",
      appendOnly: "سجل إلحاقي: يُضاف ولا يُعدّل.", limit: "يعرض أحدث ١٠٠ سجل.", journeyHeading: "من الوحدات الأصلية ضمن الفترة",
      journeyEmpty: "لا توجد سجلات من الوحدات ضمن الفترة.", sourceEdit: "تعديل في المصدر",
      archive: "أرشفة", complete: "إنجاز", reopen: "إعادة فتح", recordOccurrence: "إنشاء الاستحقاق التالي",
      archivedView: "عرض الأرشيف", activeView: "عرض النشط", restore: "استعادة",
      deleteHealth: "حذف كل بيانات الصحة", deleteHealthConfirm: "سيُحذف نهائياً كل سجل النشاط والنوم والوجبات في حسابك. لا يمكن التراجع. هل تريد المتابعة؟",
      deletePrayer: "حذف كل سجل الصلاة", deletePrayerConfirm: "سيُحذف نهائياً كل سجل الصلاة في حسابك. لا يمكن التراجع. هل تريد المتابعة؟",
      healthDeleted: "أكد الخادم حذف {count} من سجلات الصحة.", prayerDeleted: "أكد الخادم حذف {count} من سجلات الصلاة.",
      occurrenceRecorded: "حُفظ الاستحقاق على الخادم دون إنشاء معاملة مالية.", occurrenceExists: "هذا الاستحقاق موجود مسبقاً؛ لم يُنشأ تكرار.",
      archived: "أكد الخادم أرشفة السجل.", completed: "أكد الخادم تحديث حالة العنصر.",
      restored: "أكد الخادم استعادة السجل إلى القائمة النشطة.",
      attachmentHeading: "المرفقات الخاصة", attachmentAdd: "رفع مرفق", attachmentLoading: "جارٍ تحميل المرفقات…",
      attachmentEmpty: "لا توجد مرفقات لهذا السجل.", attachmentPreparing: "جارٍ تجهيز الرفع…",
      attachmentUploading: "جارٍ رفع الملف إلى التخزين الخاص…", attachmentVerifying: "جارٍ التحقق من محتوى الملف على الخادم…",
      attachmentSaved: "أكد الخادم رفع المرفق والتحقق من محتواه.", attachmentDeleted: "أكد الخادم حذف المرفق.",
      attachmentDeleteConfirm: "سيُحذف المرفق نهائياً من التخزين الخاص. هل تريد المتابعة؟",
      attachmentDelete: "حذف المرفق", attachmentDownload: "تنزيل", attachmentRetry: "إعادة تحميل المرفقات",
      attachmentError: "تعذر تحميل المرفق أو حفظه. لم يُعرض على أنه محفوظ.",
      allDayEvent: "موعد طوال اليوم: يمكن تعديل العنوان والتفاصيل والتكرار فقط.",
      scheduleNote: "تغيير التكرار أو الأيام أو الهدف يُحفظ كمراجعة جديدة دون تغيير السجلات السابقة.",
      revisionExists: "توجد مراجعة جدول بهذا التاريخ. اختر تاريخ سريان لاحقاً.", dayExists: "سجل هذا اليوم موجود وفُتح للتعديل بدلاً من إنشاء نسخة ثانية.",
      noPreferences: "لم تُنشأ إعداداتك على الخادم بعد. احفظ النموذج لإنشائها.", consentGiven: "مفعلة منذ", sessionEnded: "انتهت الجلسة."
    },
    en: {
      heading: "Saved Mihwar modules", intro: "Every record is read from and saved to its original server source.",
      loading: "Loading from the server…", empty: "No saved records yet.", error: "Could not load records from the server.",
      offline: "Could not reach the server. Check the connection and retry.", retry: "Retry", add: "Add", edit: "Edit",
      save: "Save to server", saving: "Saving…", cancel: "Cancel", saved: "The server confirmed the record was saved.", updated: "The server confirmed the update.",
      conflict: "The record changed on the server. It was reloaded; review the draft and save again.", validation: "Check the required fields and formats.",
      rejected: "The server rejected the request. Check the values or duplicates.", forbidden: "You are not allowed to perform this action.",
      defaultLocationSwitchUnavailable: "Switching the default location requires an atomic server operation that is not currently available. The default was not changed.",
      consentHealth: "This section requires health data consent in Settings.",
      consentPrayer: "The prayer log is optional; enable its consent in Settings if you wish.",
      readOnly: "Read only; transactions are not created from the interface without an atomic ledger flow.",
      appendOnly: "Append-only log: entries are added, not edited.", limit: "Shows the latest 100 records.", journeyHeading: "From original modules in this period",
      journeyEmpty: "No module records in this period.", sourceEdit: "Edit at source",
      archive: "Archive", complete: "Complete", reopen: "Reopen", recordOccurrence: "Create next occurrence",
      archivedView: "View archive", activeView: "View active", restore: "Restore",
      deleteHealth: "Delete all health data", deleteHealthConfirm: "All activity, sleep, and meal records in your account will be permanently deleted. This cannot be undone. Continue?",
      deletePrayer: "Delete all prayer records", deletePrayerConfirm: "All prayer records in your account will be permanently deleted. This cannot be undone. Continue?",
      healthDeleted: "The server confirmed deletion of {count} health records.", prayerDeleted: "The server confirmed deletion of {count} prayer records.",
      occurrenceRecorded: "The server saved the occurrence; no financial transaction was created.", occurrenceExists: "This occurrence already exists; no duplicate was created.",
      archived: "The server confirmed the record was archived.", completed: "The server confirmed the item status update.",
      restored: "The server confirmed the record was restored to the active list.",
      attachmentHeading: "Private attachments", attachmentAdd: "Upload attachment", attachmentLoading: "Loading attachments…",
      attachmentEmpty: "This record has no attachments.", attachmentPreparing: "Preparing secure upload…",
      attachmentUploading: "Uploading to private storage…", attachmentVerifying: "Verifying file content on the server…",
      attachmentSaved: "The server confirmed the attachment upload and content verification.", attachmentDeleted: "The server confirmed the attachment was deleted.",
      attachmentDeleteConfirm: "This attachment will be permanently deleted from private storage. Continue?",
      attachmentDelete: "Delete attachment", attachmentDownload: "Download", attachmentRetry: "Reload attachments",
      attachmentError: "The attachment could not be loaded or saved. It was not shown as saved.",
      allDayEvent: "All-day appointment: only title, details and repeat can be edited.",
      scheduleNote: "Frequency, day or target changes are saved as a new revision without altering earlier records.",
      revisionExists: "A schedule revision already exists on that date. Choose a later effective date.", dayExists: "This day's record exists and was opened for editing instead of creating a duplicate.",
      noPreferences: "Your settings are not on the server yet. Save the form to create them.", consentGiven: "Enabled since", sessionEnded: "Session ended."
    }
  };

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  function addDays(date, days) {
    const value = new Date(`${date}T00:00:00.000Z`);
    value.setUTCDate(value.getUTCDate() + days);
    return value.toISOString().slice(0, 10);
  }

  function localDateOf(record, definition, timeZone) {
    const value = record?.[definition.dateField];
    if (!value) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    return utcToZonedLocal(value, timeZone).slice(0, 10);
  }

  function initialValue(definition, item, ctx) {
    return typeof item.initial === "function" ? item.initial(ctx) : item.initial ?? (item.type === "select" && !item.nullable ? item.options[0].value : "");
  }

  function recordToDraft(definition, record, ctx) {
    const draft = {};
    for (const item of definition.fields) {
      if (item.scheduleDate) { draft[item.name] = ctx.today; continue; }
      const value = record ? record[item.name] : initialValue(definition, item, ctx);
      if (item.type === "datetime") draft[item.name] = record ? utcToZonedLocal(value, record.time_zone || ctx.timeZone) : value || "";
      else if (item.type === "days") draft[item.name] = Array.isArray(value) ? value.map(Number) : [0, 1, 2, 3, 4, 5, 6];
      else if (item.type === "consent") draft[item.name] = Boolean(value);
      else draft[item.name] = value === null || value === undefined ? "" : String(value);
    }
    return draft;
  }

  function formToDraft(definition, form) {
    const draft = {};
    for (const item of definition.fields) {
      if (item.type === "days") {
        draft[item.name] = [...form.querySelectorAll(`[name="${item.name}"]`)].filter(input => input.checked).map(input => Number(input.value));
      } else if (item.type === "consent") {
        draft[item.name] = Boolean(form.elements[item.name]?.checked);
      } else {
        draft[item.name] = String(form.elements[item.name]?.value ?? "");
      }
    }
    return draft;
  }

  function buildPayload(definition, draft, { record, ctx }) {
    const payload = {};
    const zone = record?.time_zone || ctx.timeZone;
    const allDay = definition.key === "calendar-events" && record?.all_day_start;
    for (const item of definition.fields) {
      if (item.scheduleDate || (record && item.createOnly) || (allDay && item.timed)) continue;
      const raw = draft[item.name];
      let value;
      if (item.type === "days") {
        if (!raw.length || raw.some(day => !Number.isInteger(day) || day < 0 || day > 6)) return { error: item.name };
        value = [...new Set(raw)].sort();
      } else if (item.type === "consent") {
        if (item.required && !raw) return { error: item.name };
        const previous = record?.[item.name] || null;
        value = raw ? previous || new Date().toISOString() : null;
      } else {
        const text = String(raw ?? "").trim();
        if (!text) {
          if (item.required) return { error: item.name };
          if (!record && !item.nullable) continue;
          value = null;
        } else if (item.type === "number") {
          value = Number(text);
          if (!Number.isFinite(value) || item.min !== undefined && value < item.min || item.max !== undefined && value > item.max ||
              item.step === "1" && !Number.isInteger(value) ||
              item.decimalPlaces && !new RegExp(`^\\d+(?:\\.\\d{1,${item.decimalPlaces}})?$`).test(text)) return { error: item.name };
        } else if (item.type === "datetime") {
          value = zonedLocalToUtc(text, zone);
          if (!value) return { error: item.name };
        } else if (item.type === "date") {
          if (!isDate(text)) return { error: item.name };
          value = text;
        } else if (item.type === "url") {
          try { if (!/^https?:$/.test(new URL(text).protocol)) return { error: item.name }; } catch { return { error: item.name }; }
          value = text;
        } else if (item.type === "time-zone") {
          try { new Intl.DateTimeFormat("en", { timeZone: text }); } catch { return { error: item.name }; }
          value = text;
        } else {
          if (item.max && text.length > item.max || item.pattern && !new RegExp(item.pattern).test(text)) return { error: item.name };
          value = item.integer ? Number(text) : text;
        }
      }
      if (record && JSON.stringify(record[item.name] ?? null) === JSON.stringify(value ?? null)) continue;
      payload[item.name] = value;
    }
    if (definition.key === "calendar-events" && !allDay) {
      const start = payload.start_at || record?.start_at;
      const end = payload.end_at || record?.end_at;
      if (!start || !end || Date.parse(end) <= Date.parse(start)) return { error: "end_at" };
    }
    if (definition.key === "sleep-records") {
      const start = payload.sleep_start_at || record?.sleep_start_at;
      const end = payload.wake_at || record?.wake_at;
      if (Date.parse(end) <= Date.parse(start)) return { error: "wake_at" };
    }
    if (["study-sessions", "activity-sessions"].includes(definition.key) && payload.ended_at && Date.parse(payload.ended_at) <= Date.parse(payload.started_at)) {
      return { error: "ended_at" };
    }
    const effectiveValue = name => Object.hasOwn(payload, name) ? payload[name] : record?.[name];
    if (definition.key === "shopping-items" &&
        (effectiveValue("unit_price") == null) !== (effectiveValue("price_currency") == null)) {
      return { error: effectiveValue("unit_price") == null ? "unit_price" : "price_currency" };
    }
    if (definition.key === "notes" && effectiveValue("kind") === "link" && !effectiveValue("url")) return { error: "url" };
    if (definition.key === "notes" && effectiveValue("kind") === "moment" && !effectiveValue("note_date")) return { error: "note_date" };
    if (definition.key === "prayer-records") {
      for (const [done, target] of [["fard_units", "target_fard"], ["before_units", "target_before"], ["after_units", "target_after"]]) {
        if (Number(payload[done] ?? record?.[done] ?? 0) > Number(payload[target] ?? record?.[target] ?? 0)) return { error: done };
      }
    }
    for (const [from, to] of [["start_date", "target_date"], ["start_date", "end_date"]]) {
      const a = effectiveValue(from);
      const b = effectiveValue(to);
      if (a && b && b < a && definition.fields.some(item => item.name === to)) return { error: to };
    }
    if (!record) {
      if (definition.journey && definition.key !== "habit-records") payload.journey_id = ctx.journeyId;
      if (definition.zone) payload.time_zone = ctx.timeZone;
    }
    return { payload };
  }

  function createModuleRecordsRepository(client) {
    const request = (...args) => client().request(...args);
    async function listAll(definition, query, signal) {
      const rows = await request(definition.resource, { query: { ...query, limit: 100 }, signal });
      if (!Array.isArray(rows) || rows.length > 100) throw new ApiError("invalid_response", 502);
      if (definition.single || (definition.hasId === false && !definition.cursorFields) || rows.length < 100) return rows;
      const result = [...rows];
      const cursorValue = row => definition.cursorFields
        ? definition.cursorFields.map(field => typeof row?.[field] === "string" ? row[field].toLowerCase() : "")
        : [typeof row?.id === "string" ? row.id.toLowerCase() : ""];
      const followsCursor = (current, previous) => {
        if (current.length !== previous.length || current.some(value => !isUuid(value))) return false;
        if (!definition.cursorFields) return current[0] < previous[0];
        return current[0] < previous[0] || current[0] === previous[0] && current[1] < previous[1];
      };
      let previous = null;
      for (const row of rows) {
        const current = cursorValue(row);
        if (current.some(value => !isUuid(value)) || previous && !followsCursor(current, previous)) {
          throw new ApiError("invalid_paginated_response", 502);
        }
        previous = current;
      }
      while (true) {
        const cursorQuery = definition.cursorFields
          ? { before_key_1: previous[0], before_key_2: previous[1] }
          : { before_id: previous[0] };
        const page = await request(definition.resource, {
          query: { ...query, limit: 100, ...cursorQuery }, signal
        });
        if (!Array.isArray(page) || page.length > 100) throw new ApiError("invalid_response", 502);
        for (const row of page) {
          const current = cursorValue(row);
          if (!followsCursor(current, previous)) throw new ApiError("invalid_paginated_response", 502);
          previous = current;
          result.push(row);
        }
        if (page.length < 100) return result;
      }
    }
    return Object.freeze({
      listResource(resource, query = {}, signal) {
        const cursorFields = COMPOSITE_RELATION_CURSORS[resource];
        return listAll(cursorFields
          ? { resource, hasId: false, cursorFields }
          : { resource }, query, signal);
      },
      async list(definition, { journeyId, range, includeArchived = false, signal } = {}) {
        const query = {};
        if (definition.journey || definition.journeyFilter) query.journey_id = journeyId;
        if (range) Object.assign(query, range);
        if (definition.archivable && includeArchived) query.include_archived = "true";
        return listAll(definition, query, signal);
      },
      async create(definition, payload, { signal } = {}) {
        const rows = await request(definition.resource, { method: "POST", body: payload, signal });
        const row = Array.isArray(rows) ? rows[0] : rows;
        if (!row) throw new ApiError("invalid_response", 502);
        return row;
      },
      async update(definition, record, payload, { signal } = {}) {
        const rows = await request(definition.resource, {
          method: "PATCH", query: definition.single ? {} : { id: record.id }, expectedVersion: record.version, body: payload, signal
        });
        const row = Array.isArray(rows) ? rows[0] : rows;
        if (!row) throw new ApiError("version_conflict", 409);
        return row;
      },
      async addHabitRevision(habit, schedule, effectiveDate, { signal } = {}) {
        const rows = await request("habit-revisions", {
          method: "POST", body: { habit_id: habit.id, effective_date: effectiveDate, ...schedule }, signal
        });
        return Array.isArray(rows) ? rows[0] : rows;
      }
    });
  }

  function rangeQuery(definition, range, timeZone) {
    if (definition.range === "date") return { range_from: range.start, range_to: range.end };
    const from = zonedLocalToUtc(`${range.start}T00:00`, timeZone);
    const to = zonedLocalToUtc(`${addDays(range.end, 1)}T00:00`, timeZone);
    return from && to ? { range_from: from, range_to: to } : null;
  }

  function createModuleRecordsController({ getClient, notify = () => {}, confirmAction = message => root.confirm?.(message) ?? false }) {
    const repository = createModuleRecordsRepository(getClient);
    let epoch = 0;
    let controller = null;
    let language = "ar";
    let ctx = null;
    const state = {
      active: "daily-reflections", lists: new Map(), preferences: { status: "idle", row: null },
      editing: null, busy: false, notice: "", error: "", archivedView: false, journey: { key: "", status: "idle", items: [] },
      attachments: { status: "idle", rows: [], links: [] }, attachmentProgress: "",
      noteFilter: { search: "", kind: "" },
      finance: { status: "idle", error: "", rows: emptyFinanceRows() },
      financeTab: "purchases", financeDate: null, financeDetail: null, financeBusy: false
    };
    const text = key => messages[language]?.[key] || messages.ar[key] || key;
    const name = definition => definition[language] || definition.ar;
    const localized = value => value && typeof value === "object" ? value[language] || value.ar : value;

    function reset() {
      epoch += 1;
      controller?.abort();
      controller = null;
      taskOptionsPromise = null;
      taskOptionsEpoch = -1;
      ctx = null;
      state.lists = new Map();
      state.preferences = { status: "idle", row: null };
      state.editing = null;
      state.archivedView = false;
      state.busy = false;
      state.notice = "";
      state.error = "";
      state.journey = { key: "", status: "idle", items: [] };
      state.attachments = { status: "idle", rows: [], links: [] };
      state.attachmentProgress = "";
      state.noteFilter = { search: "", kind: "" };
      state.finance = { status: "idle", error: "", rows: emptyFinanceRows() };
      state.financeTab = "purchases";
      state.financeDate = null;
      state.financeDetail = null;
      state.financeBusy = false;
    }

    function errorCode(error) {
      if (error?.code === "version_conflict") return "conflict";
      if (error?.status === 401 || error?.code === "unauthenticated") return "sessionEnded";
      if (error?.status === 403) return "forbidden";
      if (error?.status === 0 || error?.code === "network_error" || error?.code === "request_timeout") return "offline";
      if (error?.status === 400) return "rejected";
      return "error";
    }

    function consentMissing(definition) {
      if (!definition.consent) return false;
      const row = state.preferences.row;
      return definition.consent === "health" ? !row?.health_data_consent_at : !row?.prayer_recording_consent_at;
    }

    let preferencesPromise = null;
    let taskOptionsPromise = null;
    let taskOptionsEpoch = -1;
    let taskListGeneration = 0;
    let habitRecordsGeneration = 0;
    let journeyGeneration = 0;
    function invalidateHabitRecords() {
      habitRecordsGeneration += 1;
      journeyGeneration += 1;
      state.lists.delete("habit-records");
      state.journey = { key: "", status: "idle", items: [] };
    }
    function invalidateTasks() {
      taskListGeneration += 1;
      state.lists.delete("tasks");
      state.lists.delete("station-tasks");
      state.lists.delete("goal-task-links");
      taskOptionsPromise = null;
      taskOptionsEpoch = -1;
    }
    function loadPreferences(current) {
      if (state.preferences.status === "ready") return Promise.resolve();
      if (preferencesPromise && state.preferences.status === "loading") return preferencesPromise;
      state.preferences = { status: "loading", row: null };
      preferencesPromise = (async () => {
        try {
          const rows = await repository.list(BY_KEY.get("user-preferences"), {});
          if (current !== epoch) return;
          state.preferences = { status: "ready", row: rows[0] || null };
        } catch (error) {
          if (current !== epoch) return;
          state.preferences = { status: "error", row: null, error: errorCode(error) };
        }
      })();
      return preferencesPromise;
    }

    function loadTaskOptions() {
      if (state.lists.get("tasks")?.status === "ready") return Promise.resolve();
      if (taskOptionsPromise && taskOptionsEpoch === epoch) return taskOptionsPromise;
      const current = epoch;
      const taskGeneration = taskListGeneration;
      taskOptionsEpoch = current;
      state.lists.set("tasks", { status: "loading", rows: [] });
      notify();
      const pending = Promise.resolve().then(async () => {
        try {
          const rows = await repository.listResource("tasks", { journey_id: ctx.journeyId });
          if (current === epoch && taskGeneration === taskListGeneration) state.lists.set("tasks", { status: "ready", rows });
        } catch (error) {
          if (current === epoch && taskGeneration === taskListGeneration) state.lists.set("tasks", { status: "error", rows: [], error: errorCode(error) });
          throw error;
        } finally {
          if (taskOptionsPromise === pending) {
            taskOptionsPromise = null;
            taskOptionsEpoch = -1;
          }
          if (current === epoch) notify();
        }
      });
      taskOptionsPromise = pending;
      return pending;
    }

    async function loadDependency(key) {
      if (BY_KEY.has(key)) {
        await loadList(key);
      } else if (key === "tasks") {
        await loadTaskOptions();
      } else {
        throw new ApiError("dependency_unavailable", 503);
      }
    }

    async function loadList(key, { force = false, includeArchived = key === state.active && state.archivedView } = {}) {
      const definition = BY_KEY.get(key);
      if (!definition || !ctx) return;
      const existing = state.lists.get(key);
      if (!force && existing && existing.status !== "error") return;
      const current = epoch;
      const taskGeneration = taskListGeneration;
      const habitGeneration = habitRecordsGeneration;
      const isStale = () => current !== epoch ||
        key === "station-tasks" && taskGeneration !== taskListGeneration ||
        key === "habit-records" && habitGeneration !== habitRecordsGeneration;
      state.lists.set(key, { status: "loading", rows: existing?.rows || [] });
      notify();
      try {
        if (definition.dependencies?.length) {
          await Promise.all(definition.dependencies.map(loadDependency));
          if (isStale()) return;
        }
        await loadPreferences(current);
        if (isStale()) return;
        if (definition.single) {
          state.lists.set(key, { status: "ready", rows: state.preferences.row ? [state.preferences.row] : [] });
        } else if (consentMissing(definition)) {
          state.lists.set(key, { status: "consent", rows: [] });
        } else {
          const range = definition.range && !includeArchived ? rangeQuery(definition, { start: addDays(ctx.today, -365), end: addDays(ctx.today, 1) }, ctx.timeZone) : null;
          const rows = await repository.list(definition, { journeyId: ctx.journeyId, range, includeArchived, signal: undefined });
          if (isStale()) return;
          if (definition.habit && rows.length) {
            const revisions = await getClient().request("habit-revisions", {
              query: { journey_id: ctx.journeyId, effective_date_to: ctx.today, limit: 100 }
            });
            if (current !== epoch) return;
            const latest = new Map();
            for (const revision of Array.isArray(revisions) ? revisions : []) {
              const previous = latest.get(revision.habit_id);
              if (!previous || revision.effective_date > previous.effective_date) latest.set(revision.habit_id, revision);
            }
            for (const [index, row] of rows.entries()) {
              const revision = latest.get(row.id);
              if (revision) rows[index] = { ...row, frequency: revision.frequency, days: revision.days, target: revision.target, unit: revision.unit };
            }
          }
          const sorted = [...rows].sort((a, b) => String(b[definition.dateField] || b.updated_at || b.created_at || "").localeCompare(String(a[definition.dateField] || a.updated_at || a.created_at || "")));
          state.lists.set(key, { status: "ready", rows: sorted });
          if (key === "projects" && BY_KEY.has("project-milestones") && !state.lists.has("project-milestones")) {
            queueMicrotask(() => loadList("project-milestones"));
          }
        }
      } catch (error) {
        if (isStale()) return;
        state.lists.set(key, { status: "error", rows: [], error: errorCode(error) });
      }
      notify();
    }

    async function loadAttachments(force = false) {
      if (!ctx || (!force && ["loading", "ready"].includes(state.attachments.status))) return;
      const current = epoch;
      state.attachments = { status: "loading", rows: [], links: [] };
      notify();
      try {
        const attachments = [];
        let cursor = null;
        while (true) {
          const page = await getClient().request("attachments", {
            query: { limit: 100, ...(cursor || {}) }
          });
          if (!Array.isArray(page) || page.length > 100) throw new ApiError("invalid_response", 502);
          for (const row of page) {
            const previous = attachments.at(-1);
            const createdAt = timestampMicros(row?.created_at);
            const previousCreatedAt = previous ? timestampMicros(previous.created_at) : NaN;
            const sameTimestamp = previous && createdAt === previousCreatedAt;
            if (!isUuid(row?.id) || typeof row.created_at !== "string" || !Number.isFinite(createdAt) ||
                previous && (createdAt > previousCreatedAt ||
                  sameTimestamp && row.id.toLowerCase() >= previous.id.toLowerCase())) {
              throw new ApiError("invalid_paginated_response", 502);
            }
            attachments.push(row);
          }
          if (current !== epoch) return;
          if (page.length < 100) break;
          const last = page.at(-1);
          cursor = { before_created_at: last.created_at, before_id: last.id };
        }
        const links = await repository.listResource("attachment-links");
        if (current !== epoch) return;
        state.attachments = {
          status: "ready",
          rows: attachments.filter(row => row.state === "ready" && !row.deleted_at),
          links
        };
      } catch {
        if (current !== epoch) return;
        state.attachments = { status: "error", rows: [], links: [] };
      }
      notify();
    }

    function noteAttachments(noteId) {
      const ids = new Set(state.attachments.links.filter(link => link.note_id === noteId).map(link => link.attachment_id));
      return state.attachments.rows.filter(row => ids.has(row.id));
    }

    async function uploadNoteAttachment(noteId, file) {
      if (!file || state.busy || !ctx || ctx.readOnly) return;
      const client = getClient();
      if (typeof client.uploadAttachment !== "function") {
        state.error = "attachmentError";
        notify();
        return;
      }
      const current = epoch;
      state.busy = true;
      state.error = "";
      state.notice = "";
      state.attachmentProgress = text("attachmentPreparing");
      notify();
      try {
        await client.uploadAttachment(file, {
          noteId,
          onProgress: phase => {
            if (current === epoch) {
              const label = {
                preparing: "attachmentPreparing",
                uploading: "attachmentUploading",
                verifying: "attachmentVerifying"
              }[phase];
              state.attachmentProgress = text(label || "attachmentUploading");
              notify();
            }
          }
        });
        if (current !== epoch) return;
        state.attachmentProgress = "";
        state.notice = text("attachmentSaved");
        state.attachments.status = "idle";
        await loadAttachments(true);
      } catch (error) {
        if (current !== epoch) return;
        state.attachmentProgress = "";
        state.error = errorCode(error) === "error" ? "attachmentError" : errorCode(error);
      } finally {
        if (current === epoch) {
          state.busy = false;
          notify();
        }
      }
    }

    async function downloadAttachment(id) {
      if (state.busy) return;
      state.busy = true;
      state.error = "";
      notify();
      try {
        const result = await getClient().request("attachments", { query: { id } });
        if (typeof result?.download_url !== "string") throw new ApiError("invalid_response", 502);
        root.location?.assign?.(result.download_url);
      } catch (error) {
        state.error = errorCode(error);
      } finally {
        state.busy = false;
        notify();
      }
    }

    async function deleteAttachment(id) {
      if (state.busy || ctx?.readOnly || !confirmAction(text("attachmentDeleteConfirm"))) return;
      const current = epoch;
      state.busy = true;
      state.error = "";
      state.notice = "";
      notify();
      try {
        await getClient().request("attachments", { method: "DELETE", query: { id } });
        if (current !== epoch) return;
        state.notice = text("attachmentDeleted");
        state.attachments.status = "idle";
        await loadAttachments(true);
      } catch (error) {
        if (current === epoch) state.error = errorCode(error);
      } finally {
        if (current === epoch) {
          state.busy = false;
          notify();
        }
      }
    }

    async function loadJourney(range) {
      if (!ctx) return;
      const key = `${ctx.journeyId}:${range.start}:${range.end}`;
      if (state.journey.key === key && state.journey.status !== "error") return;
      const current = epoch;
      const generation = ++journeyGeneration;
      state.journey = { key, status: "loading", items: [] };
      try {
        await loadPreferences(current);
        await loadList("habits");
        if (current !== epoch || generation !== journeyGeneration) return;
        const sources = MODULES.filter(definition => definition.timeline &&
          definition.key !== "calendar-events" && !consentMissing(definition));
        const results = await Promise.all(sources.map(async definition => {
          const query = rangeQuery(definition, range, ctx.timeZone);
          if (!query) return [];
          const rows = await repository.list(definition, { journeyId: ctx.journeyId, range: query });
          return rows.map(record => ({ definition, record, date: localDateOf(record, definition, record.time_zone || ctx.timeZone) }));
        }));
        if (current !== epoch || generation !== journeyGeneration || state.journey.key !== key) return;
        const items = results.flat().filter(item => item.date >= range.start && item.date <= range.end)
          .sort((a, b) => a.date.localeCompare(b.date) || String(a.record[a.definition.dateField]).localeCompare(String(b.record[b.definition.dateField])));
        state.journey = { key, status: "ready", items };
      } catch (error) {
        if (current !== epoch || generation !== journeyGeneration || state.journey.key !== key) return;
        state.journey = { key, status: "error", items: [], error: errorCode(error) };
      }
      notify();
    }

    async function loadFinance(force = false) {
      if (!ctx) return;
      if (!force && ["loading", "ready"].includes(state.finance.status)) return;
      const current = epoch;
      state.finance = { status: "loading", error: "", rows: state.finance.rows };
      notify();
      try {
        const [subscriptions, occurrences, purchases, items, checklist, tasks, audit] = await Promise.all([
          repository.listResource("subscriptions"),
          repository.listResource("subscription-occurrences"),
          repository.listResource("shopping-lists"),
          repository.listResource("shopping-items"),
          repository.listResource("purchase-checklist-items"),
          repository.listResource("tasks", { journey_id: ctx.journeyId }),
          getClient().request("audit-events", { query: { limit: 100 } }).catch(() => [])
        ]);
        if (current !== epoch) return;
        state.finance = {
          status: "ready", error: "",
          rows: { subscriptions, occurrences, purchases, items, checklist, tasks, audit: Array.isArray(audit) ? audit : [] }
        };
      } catch (error) {
        if (current !== epoch) return;
        state.finance = { status: "error", error: errorCode(error), rows: state.finance.rows };
      }
      notify();
    }

    function invalidateFinance() {
      state.finance.status = "idle";
      state.finance.error = "";
      return loadFinance(true);
    }

    function financeDate() {
      return tracker.isDate(state.financeDate) ? state.financeDate : ctx?.today;
    }

    function financeBusyText() {
      return language === "ar" ? "جارٍ الحفظ على الخادم…" : "Saving to the server…";
    }

    function badge(label, tone) {
      return `<span class="tracker-badge tracker-badge-${escapeHtml(tone)}">${escapeHtml(label)}</span>`;
    }

    function subscriptionStateLabel(value) {
      return {
        due: language === "ar" ? "مستحق اليوم" : "Due today",
        needs_followup: language === "ar" ? "يحتاج متابعة · متأخر" : "Needs follow-up · past due",
        upcoming: language === "ar" ? "قادم" : "Upcoming",
        renewed: language === "ar" ? "جُدد اليوم" : "Renewed today",
        skipped: language === "ar" ? "تم تجاوزه اليوم" : "Skipped today",
        paused: language === "ar" ? "متوقف مؤقتاً" : "Paused",
        ended: language === "ar" ? "منتهٍ" : "Ended",
        unknown: language === "ar" ? "بلا تاريخ استحقاق" : "No due date"
      }[value] || value;
    }
    const subscriptionTone = value => value === "due" ? "due" : value === "needs_followup" ? "overdue" :
      value === "paused" ? "paused" : value === "ended" ? "ended" : value === "renewed" ? "done" :
      value === "upcoming" ? "upcoming" : "neutral";

    function occurrenceLabel(value) {
      return {
        due: language === "ar" ? "مستحق غير مسدد" : "Due, not paid",
        paid: language === "ar" ? "مسجل كمدفوع" : "Recorded paid",
        skipped: language === "ar" ? "تم تجاوزه" : "Skipped",
        cancelled: language === "ar" ? "ملغى" : "Cancelled"
      }[value] || value;
    }

    function purchaseStateLabel(value) {
      return {
        planned: language === "ar" ? "مخطط" : "Planned",
        in_progress: language === "ar" ? "قائمة التحقق قيد التنفيذ" : "Checklist in progress",
        checklist_complete: language === "ar" ? "اكتملت القائمة · الدفع غير مؤكد" : "Checklist complete · payment unconfirmed",
        completed: language === "ar" ? "مكتمل" : "Completed",
        cancelled: language === "ar" ? "ملغى" : "Cancelled",
        unknown: language === "ar" ? "غير محدد" : "Unknown"
      }[value] || value;
    }
    const purchaseTone = value => value === "completed" ? "done" : value === "cancelled" ? "ended" :
      value === "checklist_complete" ? "due" : value === "in_progress" ? "upcoming" : "neutral";

    function money(amount, currency) {
      if (amount === null || amount === undefined) return language === "ar" ? "بلا مبلغ" : "No amount";
      const code = tracker.normalizeCurrency(currency);
      return `<bdi dir="ltr">${escapeHtml(String(Math.round(Number(amount) * 100) / 100))}${code ? ` ${escapeHtml(code)}` : ""}</bdi>`;
    }

    function amountView(value) {
      if (value?.totals?.length) {
        return value.totals.map(item => money(item.amount, item.currency)).join(" · ");
      }
      return money(value?.amount, value?.currency);
    }

    function progressBar(progress, label) {
      if (progress.total === 0) return "";
      return `<div class="checklist-progress"><progress max="100" value="${progress.percent}" aria-label="${escapeHtml(label)}"></progress><span><bdi dir="ltr">${progress.completed}/${progress.total} · ${progress.percent}%</bdi></span></div>`;
    }

    function financeCardsView(status) {
      if (status === "loading") return `<p class="muted" role="status">${escapeHtml(text("loading"))}</p>`;
      if (status === "error") return `<p class="backend-task-error" role="alert">${escapeHtml(text(state.finance.error || "error"))}</p>
        <button class="secondary" type="button" data-finance-retry>${escapeHtml(text("retry"))}</button>`;
      return "";
    }

    function subscriptionHistory(subscription) {
      return state.finance.rows.occurrences
        .filter(item => item.subscription_id === subscription.id)
        .sort((a, b) => String(b.due_date || "").localeCompare(String(a.due_date || "")) || String(b.id).localeCompare(String(a.id)));
    }

    function subscriptionChangeLog(subscription) {
      return state.finance.rows.audit
        .filter(item => item.entity_type === "subscriptions" && item.entity_id === subscription.id)
        .slice(0, 8);
    }

    function subscriptionTaskList(subscription) {
      return tracker.tasksFor(state.finance.rows.tasks, "subscription_id", subscription.id);
    }

    function purchaseTaskList(purchase) {
      return tracker.tasksFor(state.finance.rows.tasks, "shopping_list_id", purchase.id);
    }

    function taskList(items, emptyText) {
      if (!items.length) return `<p class="muted">${escapeHtml(emptyText)}</p>`;
      return `<ul class="tracker-task-list">${items.map(task => `<li><span>${escapeHtml(task.title)}</span>
        <span class="muted">${escapeHtml(task.status === "completed" ? (language === "ar" ? "مكتملة" : "Completed") : (language === "ar" ? "نشطة" : "Active"))}</span></li>`).join("")}</ul>`;
    }

    function linkedTaskForm(field, id) {
      if (ctx?.readOnly) return "";
      const linked = new Set(state.finance.rows.tasks.filter(task => task[field]).map(task => task.id));
      const options = state.finance.rows.tasks.filter(task =>
        !task.deleted_at && task.status !== "archived" && (!task[field] || task[field] === id)
      );
      if (!options.length) return `<p class="muted">${escapeHtml(language === "ar" ? "لا توجد مهام متاحة للربط." : "No tasks available to link.")}</p>`;
      return `<form class="options" data-task-link-form data-link-field="${escapeHtml(field)}" data-link-id="${escapeHtml(id)}">
        <label class="field">${escapeHtml(language === "ar" ? "ربط مهمة" : "Link a task")}
          <select name="task_id" required><option value="">—</option>${options.filter(task => !linked.has(task.id)).map(task =>
            `<option value="${escapeHtml(task.id)}">${escapeHtml(task.title)}</option>`).join("")}</select></label>
        <button class="secondary" type="submit" ${state.financeBusy ? "disabled" : ""}>${escapeHtml(language === "ar" ? "ربط" : "Link")}</button>
      </form>`;
    }

    function subscriptionCard(subscription, { compact = false } = {}) {
      const stateValue = tracker.subscriptionState(subscription, ctx?.today);
      const todayOccurrence = tracker.occurrenceFor(state.finance.rows.occurrences, subscription.id, ctx?.today);
      // On the live path, today's paid/skipped renewal is the headline state, not the next future due date.
      const cardState = compact && todayOccurrence
        ? todayOccurrence.status === "paid" ? "renewed"
          : todayOccurrence.status === "skipped" ? "skipped" : stateValue
        : stateValue;
      const tasks = subscriptionTaskList(subscription);
      const provider = subscription.provider || (language === "ar" ? "بلا جهة محددة" : "No provider");
      const occurrenceActions = todayOccurrence?.status === "due" && !ctx?.readOnly
        ? `<button class="secondary" type="button" data-occurrence-action="paid" data-id="${escapeHtml(todayOccurrence.id)}" data-version="${todayOccurrence.version}" ${state.financeBusy ? "disabled" : ""}>${escapeHtml(language === "ar" ? "تسجيل الدفع يدوياً" : "Record paid manually")}</button>
           <button class="secondary" type="button" data-occurrence-action="skipped" data-id="${escapeHtml(todayOccurrence.id)}" data-version="${todayOccurrence.version}" ${state.financeBusy ? "disabled" : ""}>${escapeHtml(language === "ar" ? "تجاوز" : "Skip")}</button>` : "";
      const createAction = subscription.status === "active" && !todayOccurrence && !ctx?.readOnly
        ? `<button class="secondary" type="button" data-subscription-action="create" data-id="${escapeHtml(subscription.id)}" ${state.financeBusy ? "disabled" : ""}>${escapeHtml(language === "ar" ? "إنشاء استحقاق اليوم" : "Create today's occurrence")}</button>` : "";
      const management = compact || ctx?.readOnly ? "" : `<div class="options">
        <button class="secondary" type="button" data-subscription-action="edit" data-id="${escapeHtml(subscription.id)}" ${state.financeBusy ? "disabled" : ""}>${escapeHtml(text("edit"))}</button>
        ${subscription.status === "active" ? `<button class="secondary" type="button" data-subscription-action="paused" data-id="${escapeHtml(subscription.id)}" ${state.financeBusy ? "disabled" : ""}>${escapeHtml(language === "ar" ? "إيقاف مؤقت" : "Pause")}</button>` : ""}
        ${subscription.status === "paused" ? `<button class="secondary" type="button" data-subscription-action="active" data-id="${escapeHtml(subscription.id)}" ${state.financeBusy ? "disabled" : ""}>${escapeHtml(language === "ar" ? "استئناف" : "Resume")}</button>` : ""}
        ${subscription.status !== "cancelled" ? `<button class="secondary" type="button" data-subscription-action="cancelled" data-id="${escapeHtml(subscription.id)}" ${state.financeBusy ? "disabled" : ""}>${escapeHtml(language === "ar" ? "إنهاء الاشتراك" : "End subscription")}</button>` : ""}
        <button class="secondary" type="button" data-finance-detail="subscription" data-id="${escapeHtml(subscription.id)}">${escapeHtml(language === "ar" ? "السجل الكامل" : "Full log")}</button>
      </div>`;
      return `<article class="panel tracker-card tracker-subscription" data-tracker-subscription="${escapeHtml(subscription.id)}">
        <header class="tracker-card-head"><h3>${escapeHtml(subscription.name)}</h3>${badge(subscriptionStateLabel(cardState), subscriptionTone(cardState))}</header>
        <p class="muted">${escapeHtml(provider)} · ${money(subscription.amount, subscription.currency)} · ${escapeHtml(subscription.cadence)}</p>
        <p class="muted">${language === "ar" ? "البدء" : "Start"}: <bdi>${escapeHtml(subscription.start_date || "—")}</bdi> · ${language === "ar" ? "التجديد التالي" : "Next renewal"}: <bdi>${escapeHtml(subscription.next_due_date || "—")}</bdi></p>
        ${todayOccurrence ? `<p>${badge(occurrenceLabel(todayOccurrence.status), todayOccurrence.status === "paid" ? "done" : todayOccurrence.status === "due" ? "due" : "neutral")}</p>` : ""}
        ${stateValue === "needs_followup" ? `<p class="muted">${escapeHtml(language === "ar" ? "تجاوز موعد الاستحقاق دون تجديد مسجل. لن يُنشأ التجديد تلقائياً." : "The due date passed without a recorded renewal. No renewal is created automatically.")}</p>` : ""}
        ${tasks.length ? `<div><p class="eyebrow">${escapeHtml(language === "ar" ? "المهام المرتبطة" : "Linked tasks")}</p>${taskList(tasks)}</div>` : ""}
        ${occurrenceActions ? `<div class="options">${occurrenceActions}</div>` : ""}
        ${createAction ? `<div class="options">${createAction}</div>` : ""}
        ${management}
      </article>`;
    }

    function purchaseCard(item) {
      const { purchase, progress, state: purchaseStateValue, amount } = item;
      return `<article class="panel tracker-card tracker-purchase" data-tracker-purchase="${escapeHtml(purchase.id)}">
        <header class="tracker-card-head"><h3>${escapeHtml(purchase.title || name(BY_KEY.get("shopping-lists")))}</h3>${badge(purchaseStateLabel(purchaseStateValue), purchaseTone(purchaseStateValue))}</header>
        <p class="muted">${escapeHtml(purchase.vendor || (language === "ar" ? "بلا متجر" : "No store"))} · ${amountView(amount)}</p>
        <p class="muted"><bdi>${escapeHtml(purchase.purchase_date || "")}</bdi>${purchase.notes ? ` · ${escapeHtml(String(purchase.notes).slice(0, 100))}` : ""}</p>
        ${progress.total ? progressBar(progress, language === "ar" ? "تقدم قائمة التحقق" : "Checklist progress") : `<p class="muted">${escapeHtml(language === "ar" ? "لا توجد عناصر تحقق بعد. اكتمال القائمة لا يعني تسجيل الدفع." : "No checklist items yet. Checklist completion does not mean payment was recorded.")}</p>`}
        <div class="options">
          <button class="secondary" type="button" data-finance-detail="purchase" data-id="${escapeHtml(purchase.id)}">${escapeHtml(language === "ar" ? "فتح التفاصيل" : "Open details")}</button>
        </div>
      </article>`;
    }

    function renderLivePath(context) {
      setContext(context);
      if (!ctx) return "";
      if (state.finance.status === "idle") queueMicrotask(() => loadFinance());
      const today = tracker.isDate(ctx.today) ? ctx.today : tracker.localDateInZone(ctx.timeZone);
      const rows = state.finance.rows;
      const model = tracker.buildLivePath({
        today, subscriptions: rows.subscriptions, occurrences: rows.occurrences,
        purchases: rows.purchases, checklistItems: rows.checklist, tasks: rows.tasks
      });
      const loading = financeCardsView(state.finance.status);
      const detailPurchase = state.financeDetail?.type === "purchase"
        ? rows.purchases.find(item => item.id === state.financeDetail.id) : null;
      return `<section class="module-records live-path" data-module-records data-live-path aria-labelledby="live-path-heading">
        <div class="tracker-head"><div><p class="eyebrow">${escapeHtml(language === "ar" ? "المسار اليومي الحي" : "Live daily path")}</p>
          <h2 id="live-path-heading">${escapeHtml(language === "ar" ? "اليوم" : "Today")} · <bdi>${escapeHtml(today)}</bdi></h2>
          <p class="sub">${escapeHtml(language === "ar" ? "الاشتراكات والمشتريات المستحقة اليوم، مع حالة الإنجاز الفعلية." : "Subscriptions and purchases due today, with actual completion state.")}</p></div>
          <span class="tag">${escapeHtml(language === "ar" ? `${model.counts.subscriptions} اشتراك · ${model.counts.purchases} شراء` : `${model.counts.subscriptions} subscriptions · ${model.counts.purchases} purchases`)}</span></div>
        ${loading}
        ${state.finance.status === "ready" ? `
          <section class="tracker-section" aria-labelledby="live-subscriptions-heading">
            <h3 id="live-subscriptions-heading">${escapeHtml(language === "ar" ? "اشتراكات اليوم" : "Today's subscriptions")}</h3>
            <div class="tracker-grid">${model.subscriptions.map(item => subscriptionCard(item.subscription, { compact: true })).join("") ||
              `<p class="muted">${escapeHtml(language === "ar" ? "لا توجد اشتراكات مستحقة أو مجددة اليوم." : "No subscriptions are due or renewed today.")}</p>`}</div>
          </section>
          <section class="tracker-section" aria-labelledby="live-purchases-heading">
            <h3 id="live-purchases-heading">${escapeHtml(language === "ar" ? "مشتريات اليوم" : "Today's purchases")}</h3>
            ${model.purchases.length ? `<p class="muted">${escapeHtml(language === "ar" ? "الإجمالي" : "Total")}: ${model.summary.totals.length ? model.summary.totals.map(item => money(item.amount, item.currency)).join(" · ") : escapeHtml(language === "ar" ? "لا مبالغ مسجلة" : "No recorded amounts")} · ${escapeHtml(language === "ar" ? "تنفيذ قائمة التحقق" : "Checklist completion")}: ${model.summary.checklist.percent === null ? escapeHtml(language === "ar" ? "لا عناصر" : "No items") : `<bdi dir="ltr">${model.summary.checklist.completed}/${model.summary.checklist.total} · ${model.summary.checklist.percent}%</bdi>`}</p>` : ""}
            <div class="tracker-grid">${model.purchases.map(purchaseCard).join("") ||
              `<p class="muted">${escapeHtml(language === "ar" ? "لا توجد مشتريات مجدولة لهذا اليوم." : "No purchases scheduled for this day.")}</p>`}</div>
          </section>
          ${detailPurchase ? purchaseDetailView(detailPurchase) : ""}
        ` : ""}
      </section>`;
    }

    function purchaseDetailView(purchase) {
      const checklist = state.finance.rows.checklist.filter(item => item.shopping_list_id === purchase.id && !item.deleted_at);
      const progress = tracker.checklistProgress(checklist);
      const tasks = purchaseTaskList(purchase);
      const amount = tracker.purchaseAmount(purchase);
      const ordered = progress.items;
      return `<section class="panel tracker-detail" data-purchase-detail="${escapeHtml(purchase.id)}" aria-labelledby="purchase-detail-heading">
        <div class="tracker-card-head"><div><p class="eyebrow">${escapeHtml(language === "ar" ? "تفاصيل الشراء" : "Purchase details")}</p>
          <h3 id="purchase-detail-heading">${escapeHtml(purchase.title || name(BY_KEY.get("shopping-lists")))}</h3></div>
          <button class="secondary" type="button" data-finance-close>${escapeHtml(language === "ar" ? "إغلاق" : "Close")}</button></div>
        <p class="muted">${escapeHtml(purchase.vendor || "—")} · ${amountView(amount)} · <bdi>${escapeHtml(purchase.purchase_date || "")}</bdi> · ${escapeHtml(purchaseStateLabel(tracker.purchaseState(purchase, progress)))}</p>
        ${purchase.notes ? `<p>${escapeHtml(purchase.notes)}</p>` : ""}
        <p class="muted">${escapeHtml(language === "ar" ? "قائمة التحقق تُدار هنا وفي صفحة المشتريات من المصدر نفسه. اكتمالها لا يُسجل دفعاً مالياً." : "The checklist is managed here and on the purchases page from the same source. Completion does not record a financial payment.")}</p>
        <section aria-labelledby="checklist-heading">
          <div class="tracker-card-head"><h4 id="checklist-heading">${escapeHtml(language === "ar" ? "قائمة التحقق" : "Checklist")}</h4>
            ${progress.total ? `<span class="muted"><bdi dir="ltr">${progress.completed}/${progress.total} · ${progress.percent}%</bdi></span>` : `<span class="muted">${escapeHtml(language === "ar" ? "لا عناصر بعد" : "No items yet")}</span>`}</div>
          ${progressBar(progress, language === "ar" ? "تقدم قائمة التحقق" : "Checklist progress")}
          ${ordered.length ? `<ul class="checklist-list">${ordered.map(item => `<li class="checklist-item ${item.completed_at ? "is-done" : ""}">
            <label><input type="checkbox" data-checklist-toggle="${escapeHtml(item.id)}" ${item.completed_at ? "checked" : ""} ${state.financeBusy || ctx?.readOnly ? "disabled" : ""}>
              <span>${escapeHtml(item.title)}</span></label>
            ${ctx?.readOnly ? "" : `<button class="secondary" type="button" data-checklist-delete="${escapeHtml(item.id)}" ${state.financeBusy ? "disabled" : ""}>${escapeHtml(language === "ar" ? "حذف" : "Delete")}</button>`}
          </li>`).join("")}</ul>` : `<p class="muted">${escapeHtml(language === "ar" ? "أضف عناصر مثل «تجهيز المكتب» لحساب التقدم تلقائياً." : "Add items such as “prepare the desk” to calculate progress automatically.")}</p>`}
          ${ctx?.readOnly ? "" : `<form class="options" data-checklist-form data-purchase-id="${escapeHtml(purchase.id)}">
            <label class="field">${escapeHtml(language === "ar" ? "عنصر جديد" : "New item")}
              <input name="title" maxlength="200" required placeholder="${escapeHtml(language === "ar" ? "مثال: تجهيز المكتب" : "Example: prepare the desk")}"></label>
            <button class="primary" type="submit" ${state.financeBusy ? "disabled" : ""}>${escapeHtml(language === "ar" ? "إضافة عنصر" : "Add item")}</button>
          </form>`}
        </section>
        <section aria-labelledby="purchase-tasks-heading">
          <h4 id="purchase-tasks-heading">${escapeHtml(language === "ar" ? "المهام المرتبطة" : "Linked tasks")}</h4>
          ${taskList(tasks, language === "ar" ? "لا مهام مرتبطة بهذا الشراء." : "No tasks are linked to this purchase.")}
          ${linkedTaskForm("shopping_list_id", purchase.id)}
        </section>
        <div class="options">
          ${ctx?.readOnly ? "" : `<button class="secondary" type="button" data-subscription-action="edit-purchase" data-id="${escapeHtml(purchase.id)}" ${state.financeBusy ? "disabled" : ""}>${escapeHtml(text("edit"))}</button>`}
          <button class="secondary" type="button" data-finance-close>${escapeHtml(language === "ar" ? "رجوع" : "Back")}</button>
        </div>
      </section>`;
    }

    function subscriptionDetailView(subscription) {
      const history = subscriptionHistory(subscription);
      const changes = subscriptionChangeLog(subscription);
      const tasks = subscriptionTaskList(subscription);
      return `<section class="panel tracker-detail" data-subscription-detail="${escapeHtml(subscription.id)}" aria-labelledby="subscription-detail-heading">
        <div class="tracker-card-head"><div><p class="eyebrow">${escapeHtml(language === "ar" ? "سجل الاشتراك" : "Subscription log")}</p>
          <h3 id="subscription-detail-heading">${escapeHtml(subscription.name)}</h3></div>
          <button class="secondary" type="button" data-finance-close>${escapeHtml(language === "ar" ? "إغلاق" : "Close")}</button></div>
        <p class="muted">${escapeHtml(subscription.provider || "—")} · ${money(subscription.amount, subscription.currency)} · ${escapeHtml(subscription.cadence)} · ${escapeHtml(subscriptionStateLabel(tracker.subscriptionState(subscription, ctx?.today)))}</p>
        <h4>${escapeHtml(language === "ar" ? "سجل التجديدات" : "Renewal log")}</h4>
        ${history.length ? `<ul class="tracker-log">${history.map(item => `<li><bdi>${escapeHtml(item.due_date)}</bdi> · ${escapeHtml(occurrenceLabel(item.status))}${item.period_start ? ` · <bdi>${escapeHtml(item.period_start)}</bdi>` : ""}</li>`).join("")}</ul>` :
          `<p class="muted">${escapeHtml(language === "ar" ? "لا تجديدات مسجلة بعد. يمكن إنشاء استحقاق واحد لكل دورة دون تكرار." : "No renewals recorded yet. One occurrence per period can be created without duplication.")}</p>`}
        <h4>${escapeHtml(language === "ar" ? "سجل التغييرات" : "Change log")}</h4>
        ${changes.length ? `<ul class="tracker-log">${changes.map(item => `<li><bdi>${escapeHtml(String(item.occurred_at || "").slice(0, 16).replace("T", " "))}</bdi> · ${escapeHtml(item.action)}</li>`).join("")}</ul>` :
          `<p class="muted">${escapeHtml(language === "ar" ? "لا تغييرات مسجلة بعد." : "No changes recorded yet.")}</p>`}
        <h4>${escapeHtml(language === "ar" ? "المهام المرتبطة" : "Linked tasks")}</h4>
        ${taskList(tasks, language === "ar" ? "لا مهام مرتبطة بهذا الاشتراك." : "No tasks are linked to this subscription.")}
        ${linkedTaskForm("subscription_id", subscription.id)}
        <div class="options"><button class="secondary" type="button" data-finance-close>${escapeHtml(language === "ar" ? "رجوع" : "Back")}</button></div>
      </section>`;
    }

    function purchasesView() {
      const date = financeDate();
      const result = tracker.purchasesForDate(state.finance.rows.purchases, state.finance.rows.checklist, date, state.finance.rows.tasks);
      const detail = state.financeDetail?.type === "purchase"
        ? state.finance.rows.purchases.find(item => item.id === state.financeDetail.id) : null;
      return `<section class="tracker-section" aria-labelledby="purchases-heading">
        <div class="tracker-card-head"><h2 id="purchases-heading">${escapeHtml(language === "ar" ? "المشتريات حسب التاريخ" : "Purchases by date")}</h2>
          ${ctx?.readOnly ? "" : `<button class="primary" type="button" data-module-new="shopping-lists" ${state.busy || state.editing ? "disabled" : ""}>${escapeHtml(language === "ar" ? "إضافة شراء" : "Add purchase")}</button>`}</div>
        <div class="options finance-date-nav">
          <button class="secondary" type="button" data-finance-shift="-1">‹ ${escapeHtml(language === "ar" ? "السابق" : "Previous")}</button>
          <label class="field">${escapeHtml(language === "ar" ? "التاريخ المحلي" : "Local date")}<input type="date" data-finance-date value="${escapeHtml(date)}"></label>
          <button class="secondary" type="button" data-finance-shift="1">${escapeHtml(language === "ar" ? "التالي" : "Next")} ›</button>
          <button class="secondary" type="button" data-finance-today>${escapeHtml(language === "ar" ? "اليوم" : "Today")}</button>
        </div>
        <p class="muted">${escapeHtml(language === "ar" ? "يعرض مشتريات هذا اليوم فقط؛ لا تختلط الاشتراكات الدورية إلا عند وجود تجديد فعلي مسجل." : "Shows only this day's purchases; recurring subscriptions are not mixed in unless a real renewal is recorded.")}</p>
        <div class="tracker-summary">
          <span>${escapeHtml(language === "ar" ? "العدد" : "Count")}: <bdi>${result.summary.count}</bdi></span>
          <span>${escapeHtml(language === "ar" ? "مكتمل" : "Completed")}: <bdi>${result.summary.completed}</bdi></span>
          <span>${escapeHtml(language === "ar" ? "غير مكتمل" : "Incomplete")}: <bdi>${result.summary.pending}</bdi></span>
          <span>${escapeHtml(language === "ar" ? "الإجمالي" : "Total")}: ${result.summary.totals.length ? result.summary.totals.map(item => money(item.amount, item.currency)).join(" · ") : escapeHtml(language === "ar" ? "لا مبالغ" : "No amounts")}</span>
          <span>${escapeHtml(language === "ar" ? "إنجاز القوائم" : "Checklist completion")}: <bdi dir="ltr">${result.summary.checklist.percent === null ? "—" : `${result.summary.checklist.percent}%`}</bdi></span>
        </div>
        ${result.summary.incompleteAmount ? `<p class="muted">${escapeHtml(language === "ar" ? `مشتريات بلا مبلغ أو عملة قابلة للحساب: ${result.summary.incompleteAmount}` : `Purchases without a calculable amount or currency: ${result.summary.incompleteAmount}`)}</p>` : ""}
        <div class="tracker-grid">${result.rows.map(purchaseCard).join("") ||
          `<p class="muted">${escapeHtml(language === "ar" ? "لا توجد مشتريات في هذا اليوم. جرّب يوماً آخر أو أضف شراءً جديداً." : "No purchases on this day. Try another day or add a purchase.")}</p>`}</div>
        ${detail ? purchaseDetailView(detail) : ""}
      </section>`;
    }

    function subscriptionsView() {
      const detail = state.financeDetail?.type === "subscription"
        ? state.finance.rows.subscriptions.find(item => item.id === state.financeDetail.id) : null;
      const ordered = [...state.finance.rows.subscriptions].sort((a, b) =>
        Number(tracker.subscriptionState(a, ctx?.today) === "needs_followup") - Number(tracker.subscriptionState(b, ctx?.today) === "needs_followup") ||
        String(a.next_due_date || "").localeCompare(String(b.next_due_date || "")));
      return `<section class="tracker-section" aria-labelledby="subscriptions-page-heading">
        <div class="tracker-card-head"><h2 id="subscriptions-page-heading">${escapeHtml(language === "ar" ? "إدارة الاشتراكات" : "Subscription management")}</h2>
          ${ctx?.readOnly ? "" : `<button class="primary" type="button" data-module-new="subscriptions" ${state.busy || state.editing ? "disabled" : ""}>${escapeHtml(language === "ar" ? "إضافة اشتراك" : "Add subscription")}</button>`}</div>
        <p class="muted">${escapeHtml(language === "ar" ? "الاشتراكات المنتهية لا تُعرض كفعالة. التجديد يُسجل يدوياً، ولا يوجد خصم أو اتصال بمزود دفع." : "Ended subscriptions are never shown as active. Renewals are recorded manually; there is no charge or payment-provider integration.")}</p>
        <div class="tracker-grid">${ordered.map(item => subscriptionCard(item)).join("") ||
          `<p class="muted">${escapeHtml(language === "ar" ? "لا اشتراكات مسجلة بعد." : "No subscriptions recorded yet.")}</p>`}</div>
        ${detail ? subscriptionDetailView(detail) : ""}
      </section>`;
    }

    function reportsView() {
      const all = tracker.summarizePurchases(state.finance.rows.purchases, tracker.groupChecklist(state.finance.rows.checklist));
      const months = new Map();
      for (const purchase of state.finance.rows.purchases) {
        if (!tracker.isDate(purchase.purchase_date)) continue;
        const key = purchase.purchase_date.slice(0, 7);
        if (!months.has(key)) months.set(key, []);
        months.get(key).push(purchase);
      }
      const monthly = [...months.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 6).map(([month, purchases]) => {
        const summary = tracker.summarizePurchases(purchases, tracker.groupChecklist(state.finance.rows.checklist));
        return `<li><bdi>${escapeHtml(month)}</bdi> · ${escapeHtml(language === "ar" ? "العدد" : "Count")} <bdi>${summary.count}</bdi> · ${summary.totals.length ? summary.totals.map(item => money(item.amount, item.currency)).join(" · ") : escapeHtml(language === "ar" ? "لا مبالغ" : "No amounts")} · ${escapeHtml(language === "ar" ? "القوائم" : "Checklists")} <bdi dir="ltr">${summary.checklist.percent === null ? "—" : `${summary.checklist.percent}%`}</bdi></li>`;
      });
      const upcoming = state.finance.rows.subscriptions
        .filter(item => ["active", "paused"].includes(item.status) && tracker.isDate(item.next_due_date) && item.next_due_date >= ctx.today)
        .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date)).slice(0, 8);
      return `<section class="tracker-section" aria-labelledby="reports-heading">
        <h2 id="reports-heading">${escapeHtml(language === "ar" ? "ملخص المتابعة" : "Follow-up summary")}</h2>
        <div class="tracker-summary">
          <span>${escapeHtml(language === "ar" ? "المشتريات" : "Purchases")}: <bdi>${all.count}</bdi></span>
          <span>${escapeHtml(language === "ar" ? "مكتملة" : "Completed")}: <bdi>${all.completed}</bdi></span>
          <span>${escapeHtml(language === "ar" ? "إجمالي القيم" : "Value totals")}: ${all.totals.length ? all.totals.map(item => money(item.amount, item.currency)).join(" · ") : escapeHtml(language === "ar" ? "لا مبالغ" : "No amounts")}</span>
          <span>${escapeHtml(language === "ar" ? "إنجاز قوائم التحقق" : "Checklist completion")}: <bdi dir="ltr">${all.checklist.percent === null ? "—" : `${all.checklist.percent}%`}</bdi></span>
        </div>
        <h3>${escapeHtml(language === "ar" ? "حسب الشهر" : "By month")}</h3>
        ${monthly.length ? `<ul class="tracker-log">${monthly.join("")}</ul>` : `<p class="muted">${escapeHtml(language === "ar" ? "لا مشتريات مؤرخة بعد." : "No dated purchases yet.")}</p>`}
        <h3>${escapeHtml(language === "ar" ? "التجديدات القادمة" : "Upcoming renewals")}</h3>
        ${upcoming.length ? `<ul class="tracker-log">${upcoming.map(item => `<li><bdi>${escapeHtml(item.next_due_date)}</bdi> · ${escapeHtml(item.name)} · ${money(item.amount, item.currency)} · ${escapeHtml(subscriptionStateLabel(tracker.subscriptionState(item, ctx.today)))}</li>`).join("")}</ul>` :
          `<p class="muted">${escapeHtml(language === "ar" ? "لا تجديدات قادمة مسجلة." : "No upcoming renewals recorded.")}</p>`}
      </section>`;
    }

    function renderFinance(context) {
      setContext(context);
      if (!ctx) return "";
      if (state.finance.status === "idle") queueMicrotask(() => loadFinance());
      const editingFinance = state.editing && ["shopping-lists", "subscriptions", "purchase-checklist-items"].includes(state.editing.key);
      const tabs = [["purchases", language === "ar" ? "المشتريات" : "Purchases"],
        ["subscriptions", language === "ar" ? "الاشتراكات" : "Subscriptions"],
        ["reports", language === "ar" ? "التقارير" : "Reports"]].map(([key, label]) =>
        `<button type="button" data-finance-tab="${key}" class="${state.financeTab === key ? "active" : ""}" ${state.financeTab === key ? 'aria-current="page"' : ""} ${state.busy || state.editing ? "disabled" : ""}>${escapeHtml(label)}</button>`).join("");
      const detailSubscription = state.financeDetail?.type === "subscription"
        ? state.finance.rows.subscriptions.find(item => item.id === state.financeDetail.id) : null;
      return `<section class="module-records finance-hub" data-module-records aria-labelledby="finance-heading">
        <div class="tracker-head"><div><p class="eyebrow">${escapeHtml(language === "ar" ? "مصدر واحد للمتابعة" : "One source for follow-up")}</p>
          <h2 id="finance-heading">${escapeHtml(language === "ar" ? "المشتريات والاشتراكات" : "Purchases and subscriptions")}</h2>
          <p class="sub">${escapeHtml(language === "ar" ? "تُحفظ التغييرات على الخادم وتظهر نفسها في المسار اليومي." : "Changes are saved on the server and appear in the live daily path.")}</p></div></div>
        ${state.finance.status === "ready" ? renderLivePath(context) : ""}
        <div class="levels tracker-tabs">${tabs}</div>
        ${state.notice ? `<p class="backend-task-notice" role="status">${escapeHtml(state.notice)}</p>` : ""}
        ${state.error && !state.editing ? `<p class="backend-task-error" role="alert">${escapeHtml(text(state.error))}</p>` : ""}
        ${editingFinance ? formView() : ""}
        ${financeCardsView(state.finance.status)}
        ${state.finance.status === "ready" ? `<div class="finance-tab-body">
          ${state.financeTab === "purchases" ? purchasesView() : ""}
          ${state.financeTab === "subscriptions" ? subscriptionsView() : ""}
          ${state.financeTab === "reports" ? reportsView() : ""}
        </div>` : ""}
        ${state.financeTab !== "subscriptions" && detailSubscription ? subscriptionDetailView(detailSubscription) : ""}
      </section>`;
    }

    function recordTitle(definition, record) {
      if (definition.key === "notes" && !record.title) return definition.summary(record, language);
      if (definition.key === "habit-records") {
        return state.lists.get("habits")?.rows.find(item => item.id === record.habit_id)?.name || name(definition);
      }
      if (definition.hasId === false || definition.relationTitle) {
        const related = definition.fields.filter(item => item.type === "relation").map(item => {
          const row = state.lists.get(item.optionsFrom)?.rows.find(option => option.id === record[item.name]);
          return row?.title || row?.name || row?.body || "";
        }).filter(Boolean);
        return related.join(" · ") || name(definition);
      }
      const value = definition.title ? definition.title(record) : record.title || record.name || record.label;
      const option = definition.fields.find(item => item.name === "prayer_key")?.options.find(o => o.value === value);
      return localized(option ? option : value) || name(definition);
    }

    function persistedProgress(definition, record) {
      if (definition.key === "journey-paths" || definition.key === "stations") {
        const stations = state.lists.get("stations");
        const tasks = state.lists.get("station-tasks");
        if (stations?.status !== "ready" || tasks?.status !== "ready") return null;
        const ids = definition.key === "stations" ? [record.id] : stations.rows.filter(item => item.path_id === record.id).map(item => item.id);
        const related = tasks.rows.filter(item => ids.includes(item.station_id) && !item.recurrence_rule && !item.deleted_at && item.status !== "archived");
        return related.length ? { done: related.filter(item => item.status === "completed").length, total: related.length } : null;
      }
      const projects = state.lists.get("projects")?.rows || [];
      const milestones = state.lists.get("project-milestones")?.rows || [];
      const links = state.lists.get("goal-project-links")?.rows || [];
      if (definition.key === "projects") {
        const related = milestones.filter(item => item.project_id === record.id && item.status !== "cancelled");
        return related.length ? { done: related.filter(item => item.status === "completed").length, total: related.length } : null;
      }
      if (definition.key === "goals") {
        const progressSources = ["goal-project-links", "goal-task-links", "projects", "project-milestones", "tasks"]
          .map(key => state.lists.get(key));
        if (progressSources.some(source => source?.status !== "ready")) return null;
        const projectIds = links.filter(item => item.goal_id === record.id).map(item => item.project_id);
        const related = projects.filter(item => projectIds.includes(item.id) && !item.deleted_at && item.status !== "archived");
        const taskLinks = progressSources[1].rows;
        const taskIds = taskLinks.filter(item => item.goal_id === record.id).map(item => item.task_id);
        const tasks = progressSources[4].rows;
        const relatedTasks = tasks.filter(item => taskIds.includes(item.id) && !item.deleted_at &&
          item.status !== "archived" && !item.recurrence_rule);
        if (!related.length && !relatedTasks.length) return null;
        let done = 0, total = 0;
        for (const project of related) {
          const projectMilestones = milestones.filter(item => item.project_id === project.id && item.status !== "cancelled");
          if (projectMilestones.length) {
            done += projectMilestones.filter(item => item.status === "completed").length;
            total += projectMilestones.length;
          } else {
            done += project.status === "completed" ? 1 : 0;
            total += 1;
          }
        }
        done += relatedTasks.filter(item => item.status === "completed").length;
        total += relatedTasks.length;
        return { done, total };
      }
      return null;
    }

    function recordRow(definition, record) {
      const date = localDateOf(record, definition, record.time_zone || ctx?.timeZone);
      const time = definition.dateField && /T/.test(record[definition.dateField] || "")
        ? utcToZonedLocal(record[definition.dateField], record.time_zone || ctx.timeZone).slice(11) : "";
      const summary = definition.summary && !(definition.key === "notes" && !record.title)
        ? definition.summary(record, language) : "";
      const progress = persistedProgress(definition, record);
      const dueNotice = definition.key === "subscriptions" ? subscriptionDueNotice(record, ctx.today, language) : "";
      const shoppingRows = state.lists.get("shopping-items");
      const totals = definition.key === "shopping-lists" && shoppingRows?.status === "ready"
        ? shoppingTotals(shoppingRows.rows.filter(item => item.list_id === record.id && !item.archived_at)) : null;
      const progressSources = ["journey-paths", "stations"].includes(definition.key)
        ? [state.lists.get("stations"), state.lists.get("station-tasks")] : null;
      const goalProgressSources = definition.key === "goals"
        ? ["goal-project-links", "goal-task-links", "projects", "project-milestones", "tasks"]
          .map(key => state.lists.get(key)) : null;
      const relatedName = definition.key === "shopping-items"
        ? state.lists.get("shopping-lists")?.rows.find(item => item.id === record.list_id)?.title
        : definition.key === "subscription-occurrences"
          ? state.lists.get("subscriptions")?.rows.find(item => item.id === record.subscription_id)?.name
          : definition.key === "stations"
            ? state.lists.get("journey-paths")?.rows.find(item => item.id === record.path_id)?.title || ""
            : definition.key === "station-tasks"
              ? state.lists.get("stations")?.rows.find(item => item.id === record.station_id)?.title || ""
            : null;
      const archived = definition.archivable && (definition.archiveValue
        ? record[definition.archiveColumn] === definition.archiveValue
        : Boolean(record[definition.archiveColumn]));
      const actions = ctx?.readOnly ? "" : [
        definition.completeField ? `<button class="secondary" type="button" data-module-complete="${escapeHtml(definition.key)}" data-record-id="${escapeHtml(record.id)}">${escapeHtml(record[definition.completeField] ? text("reopen") : text("complete"))}</button>` : "",
        definition.archivable ? `<button class="secondary" type="button" data-module-${archived ? "restore" : "archive"}="${escapeHtml(definition.key)}" data-record-id="${escapeHtml(record.id)}" ${state.busy ? "disabled" : ""}>${escapeHtml(text(archived ? "restore" : "archive"))}</button>` : "",
        definition.key === "subscriptions" && record.status === "active" ? `<button class="secondary" type="button" data-module-create-occurrence="${escapeHtml(record.id)}">${escapeHtml(text("recordOccurrence"))}</button>` : "",
        definition.editable ? `<button class="secondary" type="button" data-module-edit="${escapeHtml(definition.key)}" data-record-id="${escapeHtml(record.id || "")}" ${state.busy ? "disabled" : ""}>${escapeHtml(text("edit"))}</button>` : ""
      ].filter(Boolean).join("");
      const attachmentRows = definition.key === "notes" ? noteAttachments(record.id) : [];
      const attachmentPanel = definition.key !== "notes" ? "" : `<section class="module-attachments" aria-label="${escapeHtml(text("attachmentHeading"))}">
        <h4>${escapeHtml(text("attachmentHeading"))}</h4>
        ${state.attachments.status === "loading" ? `<p class="muted" role="status">${escapeHtml(text("attachmentLoading"))}</p>` : ""}
        ${state.attachments.status === "error" ? `<p role="alert">${escapeHtml(text("attachmentError"))}</p><button class="secondary" type="button" data-module-attachment-retry>${escapeHtml(text("attachmentRetry"))}</button>` : ""}
        ${state.attachments.status === "ready" ? attachmentRows.map(file => `<div class="options">
          <span>${escapeHtml(file.content_type)} · ${escapeHtml(String(file.byte_size))} B</span>
          <button class="secondary" type="button" data-module-attachment-download="${escapeHtml(file.id)}" ${state.busy ? "disabled" : ""}>${escapeHtml(text("attachmentDownload"))}</button>
          ${ctx?.readOnly ? "" : `<button class="secondary" type="button" data-module-attachment-delete="${escapeHtml(file.id)}" ${state.busy ? "disabled" : ""}>${escapeHtml(text("attachmentDelete"))}</button>`}
        </div>`).join("") || `<p class="muted">${escapeHtml(text("attachmentEmpty"))}</p>` : ""}
        ${ctx?.readOnly ? "" : `<label class="field">${escapeHtml(text("attachmentAdd"))}<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf,text/plain" data-module-attachment-file data-note-id="${escapeHtml(record.id)}" ${state.busy ? "disabled" : ""}></label>`}
        ${state.attachmentProgress ? `<p role="status">${escapeHtml(state.attachmentProgress)}</p>` : ""}
      </section>`;
      return `<article class="panel backend-task module-record" data-module-record="${escapeHtml(record.id || "preferences")}" data-module-key="${escapeHtml(definition.key)}" data-module-group="${escapeHtml(definition.group)}">
        <h3>${escapeHtml(String(recordTitle(definition, record)).slice(0, 160))}</h3>
        <p class="muted">${escapeHtml([relatedName, date, time, summary].filter(Boolean).join(" · "))}</p>
        ${definition.key === "notes" ? `<p class="module-note-body">${escapeHtml(record.body)}</p>` : ""}
        ${dueNotice ? `<p role="status">${escapeHtml(dueNotice)}</p>` : ""}
        ${totals ? `<p class="muted">${escapeHtml(language === "ar" ? "إجمالي تقديري لكل عملة (يشمل العناصر المشتراة)" : "Estimated total by currency (including checked items)")}: ${totals.totals.length ? totals.totals.map(item => `<bdi dir="ltr">${escapeHtml(item.amount)} ${escapeHtml(item.currency)}</bdi>`).join(" · ") : escapeHtml(language === "ar" ? "لا توجد عناصر قابلة للحساب" : "No calculable items")}${totals.excluded ? ` · ${escapeHtml(language === "ar" ? `عناصر مستبعدة لغياب السعر أو العملة أو الكمية العددية الصحيحة: ${totals.excluded}` : `Items excluded due to missing price, currency, or whole-number quantity: ${totals.excluded}`)}` : ""}</p>` : definition.key === "shopping-lists" ? `<p role="status">${escapeHtml(shoppingRows?.status === "error" ? (language === "ar" ? "تعذر تحميل العناصر لحساب الإجمالي." : "Could not load items to calculate the total.") : text("loading"))}</p>` : ""}
        ${progress ? `<p class="muted">${escapeHtml(language === "ar" ? "التقدم من السجلات المرتبطة" : "Progress from linked records")}: <bdi dir="ltr">${progress.done}/${progress.total} · ${Math.round(progress.done / progress.total * 100)}%</bdi></p><progress max="${progress.total}" value="${progress.done}" aria-label="${escapeHtml(text("heading"))}"></progress>` : ""}
        ${progress && ["journey-paths", "stations"].includes(definition.key) ? `<p class="muted">${escapeHtml(language === "ar" ? "المهام غير المتكررة فقط؛ المتكررة غير محسوبة." : "Non-recurring tasks only; recurring tasks are excluded.")}</p>` : ""}
        ${progressSources && !progress ? `<p class="muted">${escapeHtml(progressSources.some(source => source?.status === "error") ? (language === "ar" ? "تعذر تحميل مصادر التقدم." : "Could not load progress sources.") : progressSources.every(source => source?.status === "ready") ? (language === "ar" ? "لا توجد مهام غير متكررة مرتبطة لحساب التقدم." : "No linked non-recurring tasks to calculate progress.") : text("loading"))}</p>` : ""}
        ${goalProgressSources && !progress ? `<p class="muted">${escapeHtml(goalProgressSources.some(source => source?.status === "error") ? (language === "ar" ? "تعذر تحميل سجلات المهام والمشاريع لحساب تقدم الهدف." : "Could not load task and project records for goal progress.") : goalProgressSources.every(source => source?.status === "ready") ? (language === "ar" ? "اربط الهدف بمهام أو مشاريع مكتملة/قيد التنفيذ لعرض التقدم." : "Link this goal to active tasks or projects to show progress.") : text("loading"))}</p>` : ""}
        ${actions ? `<div class="options">${actions}</div>` : ""}
        ${attachmentPanel}
      </article>`;
    }

    function fieldView(definition, item, draft, record) {
      const labelText = escapeHtml(localized(item.label) || item.name);
      if (record && item.createOnly) return "";
      if (item.scheduleDate && !record) return "";
      if (definition.key === "calendar-events" && record?.all_day_start && item.timed) return "";
      const value = draft[item.name];
      if (item.type === "days") {
        return `<fieldset class="field"><legend>${labelText}</legend><div class="options">${WEEKDAYS[language].map((day, index) =>
          `<label><input type="checkbox" name="${item.name}" value="${index}" ${value.includes(index) ? "checked" : ""}> ${escapeHtml(day)}</label>`).join("")}</div></fieldset>`;
      }
      if (item.type === "consent") {
        const since = record?.[item.name] ? ` <span class="muted">${escapeHtml(text("consentGiven"))} ${escapeHtml(String(record[item.name]).slice(0, 10))}</span>` : "";
        return `<label class="field"><span><input type="checkbox" name="${item.name}" ${item.required ? "required" : ""} ${value ? "checked" : ""}> ${labelText}</span>${since}</label>`;
      }
      if (item.type === "select") {
        return `<label class="field">${labelText}<select name="${item.name}" ${item.required ? "required" : ""}>${item.options.map(option =>
          `<option value="${escapeHtml(option.value)}" ${String(value) === option.value ? "selected" : ""}>${escapeHtml(option[language] || option.ar)}</option>`).join("")}</select></label>`;
      }
      if (item.type === "relation") {
        const options = state.lists.get(item.optionsFrom)?.rows || [];
        const optionLabel = option => option.title || option.name || option.body || option.id;
        const missing = value && !options.some(option => String(option.id) === String(value))
          ? `<option value="${escapeHtml(value)}" selected>${escapeHtml(language === "ar" ? "الاختيار السابق غير متاح" : "Previous selection unavailable")}</option>` : "";
        return `<label class="field">${labelText}<select name="${item.name}" ${item.required ? "required" : ""}><option value="">—</option>${missing}${options.map(option =>
          `<option value="${escapeHtml(option.id)}" ${String(value) === option.id ? "selected" : ""}>${escapeHtml(String(optionLabel(option)).slice(0, 160))}</option>`).join("")}</select></label>`;
      }
      if (item.type === "textarea") {
        return `<label class="field">${labelText}<textarea name="${item.name}" ${item.max ? `maxlength="${item.max}"` : ""} ${item.required ? "required" : ""}>${escapeHtml(value)}</textarea></label>`;
      }
      const type = item.type === "datetime" ? "datetime-local" : item.type === "time-zone" ? "text" : item.type;
      const attrs = [item.required ? "required" : "", item.max && item.type !== "number" ? `maxlength="${item.max}"` : "",
        item.min !== undefined ? `min="${item.min}"` : "", item.max !== undefined && item.type === "number" ? `max="${item.max}"` : "",
        item.step ? `step="${item.step}"` : "", item.pattern ? `pattern="${item.pattern}"` : ""].filter(Boolean).join(" ");
      return `<label class="field">${labelText}<input name="${item.name}" type="${type}" ${attrs} value="${escapeHtml(value)}"></label>`;
    }

    function formView() {
      const { key, record, draft } = state.editing;
      const definition = BY_KEY.get(key);
      const notes = [definition.habit && record ? text("scheduleNote") : "", definition.key === "calendar-events" && record?.all_day_start ? text("allDayEvent") : ""].filter(Boolean);
      return `<form class="panel backend-task-form" data-module-form="${escapeHtml(key)}" data-module-group="${escapeHtml(definition.group)}">
        <h3>${escapeHtml(name(definition))} · ${escapeHtml(record ? text("edit") : text("add"))}</h3>
        ${notes.map(note => `<p class="muted">${escapeHtml(note)}</p>`).join("")}
        ${definition.fields.map(item => fieldView(definition, item, draft, record)).join("")}
        <p class="backend-task-error" role="alert">${escapeHtml(state.error ? text(state.error) : "")}</p>
        <div class="options"><button class="primary" type="submit" ${state.busy ? "disabled" : ""}>${escapeHtml(state.busy ? text("saving") : text("save"))}</button>
        <button class="secondary" type="button" data-module-cancel ${state.busy ? "disabled" : ""}>${escapeHtml(text("cancel"))}</button></div>
      </form>`;
    }

    function listView(definition) {
      const list = state.lists.get(definition.key) || { status: "loading", rows: [] };
      const canCreate = !ctx?.readOnly && !definition.readOnly && !definition.generateOnly && !(definition.single && list.rows.length);
      const head = `<div class="options">${canCreate && !state.archivedView && list.status === "ready" ? `<button class="primary" type="button" data-module-new="${escapeHtml(definition.key)}" ${state.busy || state.editing ? "disabled" : ""}>${escapeHtml(text(definition.single ? "save" : "add"))}</button>` : ""}
        ${definition.archivable ? `<button class="secondary" type="button" data-module-archive-view="${escapeHtml(definition.key)}" ${state.busy || state.editing ? "disabled" : ""}>${escapeHtml(text(state.archivedView ? "activeView" : "archivedView"))}</button>` : ""}
        <button class="secondary" type="button" data-module-retry="${escapeHtml(definition.key)}" ${state.busy ? "disabled" : ""}>${escapeHtml(text("retry"))}</button></div>`;
      const notes = [definition.readOnly ? text("readOnly") : "", !definition.editable && !definition.readOnly ? text("appendOnly") : "",
        definition.key === "locations" ? text("defaultLocationSwitchUnavailable") : "",
        definition.single && list.status === "ready" && !list.rows.length ? text("noPreferences") : "",
        definition.hasId === false && !definition.cursorFields && list.rows.length >= 100 ? text("limit") : ""].filter(Boolean);
      const filterView = definition.key === "notes" && list.status === "ready" ? `<form data-note-filter class="panel">
        <label class="field">${escapeHtml(language === "ar" ? "البحث في العنوان والنص والرابط" : "Search title, text and URL")}
          <input type="search" name="search" maxlength="200" value="${escapeHtml(state.noteFilter.search)}"></label>
        <label class="field">${escapeHtml(language === "ar" ? "النوع" : "Kind")}
          <select name="kind">${[
            ["", language === "ar" ? "كل الأنواع" : "All kinds"],
            ...definition.fields.find(item => item.name === "kind").options.map(option => [option.value, localized(option)])
          ].map(([value, label]) => `<option value="${escapeHtml(value)}" ${state.noteFilter.kind === value ? "selected" : ""}>${escapeHtml(label)}</option>`).join("")}</select></label>
        <button class="secondary" type="submit">${escapeHtml(language === "ar" ? "بحث وتصفية" : "Search and filter")}</button>
      </form>` : "";
      const filtered = definition.key === "notes" ? list.rows.filter(record => {
        const search = state.noteFilter.search.toLocaleLowerCase();
        return (!state.noteFilter.kind || record.kind === state.noteFilter.kind) &&
          (!search || [record.title, record.body, record.url].some(value => String(value || "").toLocaleLowerCase().includes(search)));
      }) : list.rows;
      let body;
      if (list.status === "loading") body = `<p class="muted" role="status">${escapeHtml(text("loading"))}</p>`;
      else if (list.status === "error") body = `<p class="backend-task-error" role="alert">${escapeHtml(text(list.error || "error"))}</p>`;
      else if (list.status === "consent") body = `<p class="muted" role="status">${escapeHtml(text(definition.consent === "prayer" ? "consentPrayer" : "consentHealth"))}</p>`;
      else body = filtered.map(record => recordRow(definition, record)).join("") || `<p class="muted">${escapeHtml(
        list.rows.length && definition.key === "notes"
          ? language === "ar" ? "لا توجد ملاحظات تطابق البحث أو التصفية." : "No notes match the search or filter."
          : text("empty")
      )}</p>`;
      const privacyActions = definition.key === "user-preferences" && !ctx?.readOnly ? `<section class="panel module-privacy-actions">
        <h3>${escapeHtml(language === "ar" ? "حذف البيانات الحساسة" : "Delete sensitive data")}</h3>
        <p class="muted">${escapeHtml(language === "ar" ? "الحذف نهائي ويقتصر على سجلات حسابك في النوع المحدد." : "Deletion is permanent and limited to the selected record type in your account.")}</p>
        <div class="options">
          <button class="secondary" type="button" data-module-delete-sensitive="health" ${state.busy ? "disabled" : ""}>${escapeHtml(text("deleteHealth"))}</button>
          <button class="secondary" type="button" data-module-delete-sensitive="prayer" ${state.busy ? "disabled" : ""}>${escapeHtml(text("deletePrayer"))}</button>
        </div>
      </section>` : "";
      return `${head}${notes.map(note => `<p class="muted">${escapeHtml(note)}</p>`).join("")}${filterView}<div class="backend-task-list">${body}</div>${privacyActions}`;
    }

    async function deleteSensitiveRecords(kind) {
      const actions = {
        health: { resource: "delete-health-records", confirm: "deleteHealthConfirm", notice: "healthDeleted",
          affected: ["activity-sessions", "sleep-records", "meal-logs"] },
        prayer: { resource: "delete-prayer-records", confirm: "deletePrayerConfirm", notice: "prayerDeleted",
          affected: ["prayer-records"] }
      };
      const action = actions[kind];
      if (!action || state.busy || !ctx || ctx.readOnly || !confirmAction(text(action.confirm))) return;
      const current = epoch;
      state.busy = true;
      state.error = "";
      state.notice = "";
      notify();
      try {
        const result = await getClient().request(action.resource, { method: "POST", body: {} });
        if (current !== epoch) return;
        const count = result;
        if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0) {
          throw new ApiError("invalid_response", 502);
        }
        state.notice = text(action.notice).replace("{count}", String(count));
        for (const key of action.affected) state.lists.delete(key);
        state.journey = { key: "", status: "idle", items: [] };
        root.MihwarTaskSlice?.refresh?.();
      } catch (error) {
        if (current === epoch) state.error = errorCode(error);
      } finally {
        if (current === epoch) {
          state.busy = false;
          notify();
        }
      }
    }

    async function updateRecord(key, record, payload, notice) {
      if (state.busy || !ctx || ctx.readOnly) return;
      const current = epoch;
      const definition = BY_KEY.get(key);
      state.busy = true;
      state.error = "";
      state.notice = "";
      notify();
      try {
        await repository.update(definition, record, payload);
        if (current !== epoch) return;
        state.notice = notice;
        state.lists.delete(key);
        for (const dependent of MODULES.filter(item => item.dependencies?.includes(key))) state.lists.delete(dependent.key);
        state.journey = { key: "", status: "idle", items: [] };
        root.MihwarTaskSlice?.refresh?.();
        await loadList(key, { force: true });
        if (key === "subscription-occurrences") state.lists.delete("subscriptions");
        if (["subscriptions", "shopping-lists", "shopping-items", "purchase-checklist-items"].includes(key)) await loadFinance(true);
      } catch (error) {
        if (current !== epoch) return;
        state.error = errorCode(error);
      } finally {
        if (current === epoch) {
          state.busy = false;
          notify();
        }
      }
    }

    async function archiveRecord(key, id, restore = false) {
      const definition = BY_KEY.get(key);
      const record = findRecord(key, id);
      if (!definition?.archivable || !definition.archiveColumn || !record) return;
      const value = restore ? definition.restoreValue || null : definition.archiveValue || new Date().toISOString();
      const payload = { [definition.archiveColumn]: value };
      if (restore && record.status === definition.legacyArchivedStatus) {
        payload.status = definition.restoreLegacyStatus;
      }
      return updateRecord(key, record, payload, text(restore ? "restored" : "archived"));
    }

    async function createOccurrence(subscriptionId) {
      const subscription = state.lists.get("subscriptions")?.rows.find(item => item.id === subscriptionId);
      if (!subscription || subscription.status !== "active" || state.busy || ctx?.readOnly) return;
      const current = epoch;
      state.busy = true;
      state.error = "";
      state.notice = "";
      notify();
      try {
        await getClient().request("subscription-occurrences", {
          method: "POST", body: { subscription_id: subscription.id }
        });
        if (current !== epoch) return;
        state.notice = text("occurrenceRecorded");
        state.lists.delete("subscription-occurrences");
        await loadList("subscription-occurrences", { force: true });
        await loadFinance(true);
      } catch (error) {
        if (current !== epoch) return;
        state.error = error?.code === "occurrence_exists" ? "occurrenceExists" : errorCode(error);
      } finally {
        if (current === epoch) {
          state.busy = false;
          notify();
        }
      }
    }

    async function runFinanceAction(action) {
      if (state.financeBusy || !ctx || ctx.readOnly) return;
      const current = epoch;
      state.financeBusy = true;
      state.finance.error = "";
      state.notice = "";
      notify();
      try {
        await action();
        if (current !== epoch) return;
        await loadFinance(true);
      } catch (error) {
        if (current !== epoch) return;
        state.finance.error = errorCode(error);
      } finally {
        if (current === epoch) {
          state.financeBusy = false;
          notify();
        }
      }
    }

    function toggleChecklist(item) {
      if (!item) return;
      return runFinanceAction(async () => {
        await getClient().request("purchase-checklist-items", {
          method: "PATCH", query: { id: item.id }, expectedVersion: item.version,
          body: { completed_at: item.completed_at ? null : new Date().toISOString() }
        });
        state.notice = text("completed");
      });
    }

    function addChecklistItem(purchaseId, title) {
      const clean = String(title || "").trim();
      if (!clean || clean.length > 200 || !isUuid(purchaseId)) {
        state.finance.error = "validation";
        notify();
        return;
      }
      const siblings = state.finance.rows.checklist.filter(item => item.shopping_list_id === purchaseId);
      const position = siblings.reduce((max, item) => Math.max(max, Number(item.position || 0)), -1) + 1;
      return runFinanceAction(async () => {
        await getClient().request("purchase-checklist-items", {
          method: "POST", body: { shopping_list_id: purchaseId, title: clean, position }
        });
        state.notice = text("saved");
      });
    }

    function deleteChecklistItem(item) {
      if (!item) return;
      return runFinanceAction(async () => {
        await getClient().request("purchase-checklist-items", {
          method: "PATCH", query: { id: item.id }, expectedVersion: item.version,
          body: { deleted_at: new Date().toISOString() }
        });
        state.notice = text("archived");
      });
    }

    function linkTask(field, id, taskId) {
      const task = state.finance.rows.tasks.find(item => item.id === taskId);
      if (!task || !["subscription_id", "shopping_list_id"].includes(field)) return;
      return runFinanceAction(async () => {
        await getClient().request("tasks", {
          method: "PATCH", query: { id: task.id }, expectedVersion: task.version,
          body: { [field]: id }
        });
        state.notice = text("updated");
      });
    }

    function changeSubscriptionStatus(subscription, status) {
      if (!subscription || !["active", "paused", "cancelled"].includes(status)) return;
      return runFinanceAction(async () => {
        await getClient().request("subscriptions", {
          method: "PATCH", query: { id: subscription.id }, expectedVersion: subscription.version,
          body: { status }
        });
        state.notice = status === "active" ? text("restored") : text("updated");
      });
    }

    function transitionOccurrence(occurrenceId, version, status) {
      return runFinanceAction(async () => {
        await getClient().request("subscription-occurrences", {
          method: "PATCH", query: { id: occurrenceId }, expectedVersion: Number(version), body: { status }
        });
        state.notice = text("occurrenceRecorded");
      });
    }

    function setContext(context) {
      language = context.language === "en" ? "en" : "ar";
      const key = `${context.journeyId}|${context.timeZone}`;
      if (!ctx || ctx.key !== key) {
        reset();
        ctx = { ...context, key };
      } else ctx = { ...ctx, ...context, key };
      if (ctx.readOnly) state.editing = null;
    }

    function render(context, filterKeys) {
      setContext(context);
      if (Array.isArray(filterKeys) && filterKeys.includes("finance")) return renderFinance(context);
      const visible = Array.isArray(filterKeys) ? MODULES.filter(item => filterKeys.includes(item.key)) : MODULES;
      if (!visible.length) return `<section class="module-records" data-module-records><p role="alert">${escapeHtml(text("error"))}</p></section>`;
      if (!visible.some(item => item.key === state.active)) {
        state.active = visible[0].key;
        if (state.editing && !visible.some(item => item.key === state.editing.key)) state.editing = null;
      }
      for (const item of visible) {
        if (!state.lists.has(item.key)) queueMicrotask(() => loadList(item.key, {
          includeArchived: item.key === state.active && state.archivedView
        }));
      }
      if (state.active === "notes" && visible.some(item => item.key === "notes") && state.attachments.status === "idle") {
        queueMicrotask(() => loadAttachments());
      }
      const definition = BY_KEY.get(state.active);
      const tabs = GROUPS.map(([group, ar, en]) => {
        const items = visible.filter(item => item.group === group);
        if (!items.length) return "";
        return `<div class="module-group" data-module-group="${escapeHtml(group)}"><p class="eyebrow">${escapeHtml(language === "en" ? en : ar)}</p><div class="levels">${items.map(item =>
          `<button type="button" data-module-tab="${escapeHtml(item.key)}" class="${item.key === state.active ? "active" : ""}" ${item.key === state.active ? 'aria-current="page"' : ""} ${state.busy || state.editing ? "disabled" : ""}>${escapeHtml(name(item))}</button>`).join("")}</div></div>`;
      }).join("");
      return `<section class="module-records" data-module-records data-module-group="${escapeHtml(definition.group)}" data-module-active="${escapeHtml(definition.key)}" aria-labelledby="module-records-heading">
        <h2 id="module-records-heading">${escapeHtml(text("heading"))}</h2><p class="sub">${escapeHtml(text("intro"))}</p>
        ${tabs}
        ${state.notice ? `<p class="backend-task-notice" role="status">${escapeHtml(state.notice)}</p>` : ""}
        ${state.error && !state.editing ? `<p class="backend-task-error" role="alert">${escapeHtml(text(state.error))}</p>` : ""}
        ${state.editing && visible.some(item => item.key === state.editing.key) ? formView() : ""}
        <h3>${escapeHtml(name(definition))}</h3>
        ${listView(definition)}
      </section>`;
    }

    function renderJourney(context, range, sourceItems = [], renderSource = () => "", showEditor = true) {
      setContext(context);
      const key = `${ctx.journeyId}:${range.start}:${range.end}`;
      if (state.journey.key !== key) queueMicrotask(() => loadJourney(range));
      const journey = state.journey.key === key ? state.journey : { status: "loading", items: [] };
      const modules = journey.items.map(item => ({
        ...item, kind: "module",
        timeOrder: item.definition.range === "timestamp" ? Date.parse(item.record[item.definition.dateField]) : Number.NEGATIVE_INFINITY
      }));
      const base = sourceItems.map(event => ({
        kind: "source", event, date: event.localDate,
        timeOrder: event.sourceType === "calendar-event" && !event.original.allDay && !event.original.startsBeforeRange
          ? Date.parse(event.original.startAt) : Number.NEGATIVE_INFINITY
      }));
      const ordered = [...modules, ...base].sort((a, b) =>
        a.date.localeCompare(b.date) || a.timeOrder - b.timeOrder ||
        String(a.record?.id || a.event?.id || "").localeCompare(String(b.record?.id || b.event?.id || ""))
      );
      const rows = ordered.map(item => {
        if (item.kind === "source") return renderSource(item.event, range);
        const { definition, record, date } = item;
        return `<article class="panel backend-task" data-journey-source="${escapeHtml(definition.key)}">
          <p class="eyebrow">${escapeHtml(name(definition))}</p><h3>${escapeHtml(String(recordTitle(definition, record)).slice(0, 160))}</h3>
          <p class="muted">${escapeHtml(date)}${definition.dateField && /T/.test(record[definition.dateField] || "") ? ` · ${escapeHtml(utcToZonedLocal(record[definition.dateField], record.time_zone || ctx.timeZone).slice(11))}` : ""}${definition.summary && definition.summary(record) ? ` · ${escapeHtml(String(definition.summary(record)).slice(0, 160))}` : ""}</p>
          ${definition.editable && !ctx.readOnly ? `<button class="secondary" type="button" data-module-source-edit="${escapeHtml(definition.key)}" data-record-id="${escapeHtml(record.id)}" ${state.busy ? "disabled" : ""}>${escapeHtml(text("sourceEdit"))}</button>` : ""}
        </article>`;
      }).join("");
      const status = journey.status === "loading"
        ? `<p class="muted" role="status">${escapeHtml(text("loading"))}</p>`
        : journey.status === "error"
          ? `<p class="backend-task-error" role="alert">${escapeHtml(text(journey.error || "error"))}</p>` : "";
      return `<section class="module-journey" data-module-records><h2>${escapeHtml(text("journeyHeading"))}</h2>${status}${showEditor && state.editing ? formView() : ""}<div class="backend-timeline">${rows || (journey.status === "ready" ? `<p class="muted">${escapeHtml(text("journeyEmpty"))}</p>` : "")}</div></section>`;
    }

    function findRecord(key, id) {
      const definition = BY_KEY.get(key);
      if (definition?.single) return state.lists.get(key)?.rows[0] || null;
      return state.lists.get(key)?.rows.find(row => row.id === id) ||
        state.journey.items.find(item => item.definition.key === key && item.record.id === id)?.record || null;
    }

    function openEditor(key, record) {
      if (ctx?.readOnly) return;
      state.active = key;
      state.error = "";
      state.notice = "";
      state.editing = { key, record, draft: recordToDraft(BY_KEY.get(key), record, ctx) };
      notify();
    }

    async function save(form) {
      if (state.busy || !state.editing || ctx?.readOnly) return;
      const { key, record } = state.editing;
      const definition = BY_KEY.get(key);
      state.editing.draft = formToDraft(definition, form);
      const built = buildPayload(definition, state.editing.draft, { record, ctx });
      if (built.error) { state.error = "validation"; notify(); return; }
      if (key === "station-tasks") {
        const stations = state.lists.get("stations");
        if (stations?.status !== "ready") { state.error = "error"; notify(); return; }
        const stationId = built.payload.station_id;
        if (stationId && stationId !== record?.station_id && !stations.rows.some(station => station.id === stationId)) {
          state.error = "validation";
          notify();
          return;
        }
      }
      const current = epoch;
      state.busy = true;
      state.error = "";
      state.notice = "";
      notify();
      try {
        let existing = record;
        if (!existing && definition.uniqueDate) {
          const date = built.payload[definition.uniqueDate];
          const rows = await repository.list(definition, { journeyId: ctx.journeyId, range: { range_from: date, range_to: date } });
          if (current !== epoch) return;
          if (rows[0]) {
            state.editing = { key, record: rows[0], draft: state.editing.draft };
            state.notice = text("dayExists");
            existing = rows[0];
          }
        }
        if (definition.habit && existing) {
          const scheduleKeys = definition.fields.filter(item => item.schedule).map(item => item.name);
          const schedule = {};
          const fields = {};
          for (const [field, value] of Object.entries(buildPayload(definition, state.editing.draft, { record: existing, ctx }).payload || {})) {
            (scheduleKeys.includes(field) ? schedule : fields)[field] = value;
          }
          if (Object.keys(schedule).length) {
            const effective = state.editing.draft.effective_date;
            if (!/^\d{4}-\d{2}-\d{2}$/.test(effective) || effective < existing.start_date) throw new ApiError("validation_failed", 400);
            const full = Object.fromEntries(scheduleKeys.map(field => [field, schedule[field] ?? existing[field]]));
            try { await repository.addHabitRevision(existing, full, effective); }
            catch (error) { if (error?.status === 400) throw Object.assign(new ApiError("revision_exists", 400), { revision: true }); throw error; }
          }
          if (Object.keys(fields).length) await repository.update(definition, existing, fields);
        } else if (existing) {
          const payload = buildPayload(definition, state.editing.draft, { record: existing, ctx });
          if (payload.error) throw new ApiError("validation_failed", 400);
          if (Object.keys(payload.payload).length) await repository.update(definition, existing, payload.payload);
        } else {
          await repository.create(definition, built.payload);
        }
        if (current !== epoch) return;
        const dayNotice = state.notice;
        state.editing = null;
        state.notice = dayNotice ? `${dayNotice} ${text("updated")}` : text(record ? "updated" : "saved");
        if (definition.single || definition.key === "user-preferences") state.preferences = { status: "idle", row: null };
        if (key === "station-tasks") invalidateTasks();
        else state.lists.delete(key);
        if (definition.single) state.lists.clear();
        state.journey = { key: "", status: "idle", items: [] };
        state.busy = false;
        await loadList(key, { force: true });
        if (["subscriptions", "shopping-lists", "shopping-items", "purchase-checklist-items"].includes(key)) await loadFinance(true);
        if (definition.key === "calendar-events" || definition.habit || definition.key === "daily-reflections" || definition.key === "station-tasks") root.MihwarTaskSlice?.refresh?.();
      } catch (error) {
        if (current !== epoch) return;
        state.error = error?.revision ? "revisionExists" : error?.code === "validation_failed" ? "validation" : errorCode(error);
        if (state.error === "conflict") {
          state.lists.delete(key);
          await loadList(key, { force: true });
          const fresh = record && findRecord(key, record.id);
          if (fresh && state.editing) state.editing.record = fresh;
        }
      } finally {
        if (current === epoch) {
          state.busy = false;
          notify();
        }
      }
    }

    function bind(doc = root.document) {
      if (!doc) return;
      doc.addEventListener("input", event => {
        const form = event.target.closest?.("[data-module-form]");
        if (form && state.editing && form.dataset.moduleForm === state.editing.key) {
          state.editing.draft = formToDraft(BY_KEY.get(state.editing.key), form);
        }
      });
      doc.addEventListener("change", event => {
        const financeDateInput = event.target.closest?.("[data-finance-date]");
        if (financeDateInput) {
          const value = String(financeDateInput.value || "");
          if (tracker.isDate(value)) {
            state.financeDate = value;
            state.financeDetail = null;
            state.finance.error = "";
          } else {
            state.error = "validation";
          }
          notify();
          return;
        }
        const fileInput = event.target.closest?.("[data-module-attachment-file]");
        if (fileInput) {
          const file = fileInput.files?.[0];
          const noteId = fileInput.dataset.noteId;
          fileInput.value = "";
          if (file && noteId && !ctx?.readOnly) uploadNoteAttachment(noteId, file);
          return;
        }
        const form = event.target.closest?.("[data-module-form]");
        if (form && state.editing && form.dataset.moduleForm === state.editing.key) {
          state.editing.draft = formToDraft(BY_KEY.get(state.editing.key), form);
        }
      });
      doc.addEventListener("submit", event => {
        const filter = event.target.closest?.("[data-note-filter]");
        if (filter && state.active === "notes" && ctx) {
          event.preventDefault();
          const search = String(filter.elements.search?.value || "").trim().slice(0, 200);
          const kind = String(filter.elements.kind?.value || "");
          if (kind && !BY_KEY.get("notes").fields.find(item => item.name === "kind").options.some(option => option.value === kind)) {
            state.error = "validation";
          } else {
            state.noteFilter = { search, kind };
            state.error = "";
          }
          notify();
          return;
        }
        const checklistForm = event.target.closest?.("[data-checklist-form]");
        if (checklistForm) {
          event.preventDefault();
          addChecklistItem(checklistForm.dataset.purchaseId, checklistForm.elements.title?.value);
          return;
        }
        const linkForm = event.target.closest?.("[data-task-link-form]");
        if (linkForm) {
          event.preventDefault();
          linkTask(linkForm.dataset.linkField, linkForm.dataset.linkId, linkForm.elements.task_id?.value);
          return;
        }
        const form = event.target.closest?.("[data-module-form]");
        if (!form) return;
        event.preventDefault();
        if (!ctx?.readOnly) save(form);
      });
      doc.addEventListener("click", event => {
        const target = event.target.closest?.("[data-module-tab],[data-module-new],[data-module-edit],[data-module-cancel],[data-module-retry],[data-module-source-edit],[data-module-complete],[data-module-archive],[data-module-restore],[data-module-archive-view],[data-module-create-occurrence],[data-module-delete-sensitive],[data-module-attachment-download],[data-module-attachment-delete],[data-module-attachment-retry],[data-finance-tab],[data-finance-shift],[data-finance-today],[data-finance-detail],[data-finance-close],[data-finance-retry],[data-checklist-toggle],[data-checklist-delete],[data-subscription-action],[data-occurrence-action]");
        if (!target || !target.closest("[data-module-records]") || state.busy || state.financeBusy || !ctx) return;
        if (ctx.readOnly && target.matches("[data-module-new],[data-module-edit],[data-module-source-edit],[data-module-complete],[data-module-archive],[data-module-restore],[data-module-create-occurrence],[data-module-delete-sensitive],[data-module-attachment-delete],[data-checklist-toggle],[data-checklist-delete],[data-subscription-action],[data-occurrence-action]")) return;
        if (target.matches("[data-module-tab]")) {
          if (state.editing) return;
          if (state.active !== target.dataset.moduleTab && state.archivedView) {
            state.lists.delete(state.active);
            state.archivedView = false;
          }
          state.active = target.dataset.moduleTab;
          state.notice = "";
          state.error = "";
          notify();
          loadList(state.active);
        } else if (target.matches("[data-module-new]")) {
          openEditor(target.dataset.moduleNew, null);
        } else if (target.matches("[data-module-edit],[data-module-source-edit]")) {
          const key = target.dataset.moduleEdit || target.dataset.moduleSourceEdit;
          const record = findRecord(key, target.dataset.recordId);
          if (record) openEditor(key, record);
          if (target.matches("[data-module-source-edit]")) {
            root.document?.querySelector?.("[data-module-records] form")?.scrollIntoView?.({ block: "center" });
          }
        } else if (target.matches("[data-module-cancel]")) {
          state.editing = null;
          state.error = "";
          notify();
        } else if (target.matches("[data-module-retry]")) {
          state.error = "";
          if (BY_KEY.get(target.dataset.moduleRetry)?.single || BY_KEY.get(target.dataset.moduleRetry)?.consent) state.preferences = { status: "idle", row: null };
          loadList(target.dataset.moduleRetry, { force: true });
        } else if (target.matches("[data-module-complete]")) {
          const definition = BY_KEY.get(target.dataset.moduleComplete);
          const record = findRecord(definition.key, target.dataset.recordId);
          if (record) updateRecord(definition.key, record, { [definition.completeField]: record[definition.completeField] ? null : new Date().toISOString() }, text("completed"));
        } else if (target.matches("[data-module-archive]")) {
          archiveRecord(target.dataset.moduleArchive, target.dataset.recordId);
        } else if (target.matches("[data-module-restore]")) {
          archiveRecord(target.dataset.moduleRestore, target.dataset.recordId, true);
        } else if (target.matches("[data-module-archive-view]")) {
          if (!BY_KEY.get(target.dataset.moduleArchiveView)?.archivable) return;
          state.archivedView = !state.archivedView;
          state.lists.delete(target.dataset.moduleArchiveView);
          loadList(target.dataset.moduleArchiveView, { force: true, includeArchived: state.archivedView });
        } else if (target.matches("[data-module-create-occurrence]")) {
          createOccurrence(target.dataset.moduleCreateOccurrence);
        } else if (target.matches("[data-module-delete-sensitive]")) {
          deleteSensitiveRecords(target.dataset.moduleDeleteSensitive);
        } else if (target.matches("[data-module-attachment-download]")) {
          downloadAttachment(target.dataset.moduleAttachmentDownload);
        } else if (target.matches("[data-module-attachment-delete]")) {
          deleteAttachment(target.dataset.moduleAttachmentDelete);
        } else if (target.matches("[data-module-attachment-retry]")) {
          state.attachments = { status: "idle", rows: [], links: [] };
          loadAttachments(true);
        } else if (target.matches("[data-finance-tab]")) {
          state.financeTab = target.dataset.financeTab;
          state.financeDetail = null;
          state.notice = "";
          state.error = "";
          notify();
        } else if (target.matches("[data-finance-shift]")) {
          const delta = Number(target.dataset.financeShift);
          if (!Number.isInteger(delta) || Math.abs(delta) !== 1) return;
          state.financeDate = tracker.shiftDate(financeDate(), delta);
          state.financeDetail = null;
          notify();
        } else if (target.matches("[data-finance-today]")) {
          state.financeDate = ctx.today;
          state.financeDetail = null;
          notify();
        } else if (target.matches("[data-finance-detail]")) {
          const type = target.dataset.financeDetail;
          if (!["purchase", "subscription"].includes(type) || !isUuid(target.dataset.id)) return;
          state.financeDetail = { type, id: target.dataset.id };
          notify();
        } else if (target.matches("[data-finance-close]")) {
          state.financeDetail = null;
          notify();
        } else if (target.matches("[data-finance-retry]")) {
          loadFinance(true);
        } else if (target.matches("[data-checklist-toggle]")) {
          const item = state.finance.rows.checklist.find(row => row.id === target.dataset.checklistToggle);
          toggleChecklist(item);
        } else if (target.matches("[data-checklist-delete]")) {
          const item = state.finance.rows.checklist.find(row => row.id === target.dataset.checklistDelete);
          deleteChecklistItem(item);
        } else if (target.matches("[data-subscription-action]")) {
          const action = target.dataset.subscriptionAction;
          const id = target.dataset.id;
          if (action === "create") {
            createOccurrence(id);
          } else if (action === "edit") {
            const subscription = state.finance.rows.subscriptions.find(row => row.id === id);
            if (subscription) openEditor("subscriptions", subscription);
          } else if (action === "edit-purchase") {
            const purchase = state.finance.rows.purchases.find(row => row.id === id);
            if (purchase) openEditor("shopping-lists", purchase);
          } else {
            const subscription = state.finance.rows.subscriptions.find(row => row.id === id);
            changeSubscriptionStatus(subscription, action);
          }
        } else if (target.matches("[data-occurrence-action]")) {
          transitionOccurrence(target.dataset.id, target.dataset.version, target.dataset.occurrenceAction);
        }
      });
    }

    return Object.freeze({ state, render, renderJourney, renderLivePath, reset, bind, loadList, loadFinance, save, openEditor, findRecord, archiveRecord, deleteSensitiveRecords, deleteAttachment, invalidateTasks, invalidateHabitRecords,
      toggleChecklist, addChecklistItem, deleteChecklistItem, linkTask, changeSubscriptionStatus, transitionOccurrence });
  }

  return Object.freeze({
    MODULES, createModuleRecordsRepository, createModuleRecordsController,
    buildPayload, recordToDraft, zonedLocalToUtc, utcToZonedLocal, rangeQuery, nextOccurrence, subscriptionDueNotice, shoppingTotals
  });
});
