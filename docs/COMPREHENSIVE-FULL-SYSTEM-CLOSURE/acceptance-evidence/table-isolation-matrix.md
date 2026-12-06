# مصفوفة جداول قاعدة الاختبار

جرد لجميع جداول `public` الـ54 وليس لجميع مخططات Supabase الداخلية. تشمل جداول مستخدمين وجداول إدارية أو أنظمة؛ إدراج الجدول لا يعني أن API يدعم عملياته. السياسات الفعلية وأعمدتها وأدوارها وتعبيراتها في [بيانات الكتالوج](./catalog-audit.txt)، والاستعلام في [SQL](./catalog-audit.sql). تفعيل RLS أو وجود سياسة لا يثبت سلوكاً.

الجدول يميز PostgreSQL عن API. يشير `PASS*` إلى نطاق المهام في [النتائج الفعلية](./rls-results.json) فقط: العمليات المفصلة في التقرير؛ حذف المهام في API غير مدعوم. جميع الخانات الأخرى `NOT_TESTED` في هذه الجولة، حتى إن وجدت أدلة من جولات سابقة. لم تختبر أي خانة انتهـاءً طبيعياً. العمودان لا يدعيان شمول جميع الحالات.

| الجدول | RLS / forced | أسماء السياسات وأوامرها | سلوك PostgreSQL A/B وanon | سلوك API A/B وبدون جلسة |
|---|---|---|---|---|
| `activation_codes` | نعم / نعم | لا توجد | NOT_TESTED | NOT_TESTED |
| `activation_redemptions` | نعم / نعم | لا توجد | NOT_TESTED | NOT_TESTED |
| `activity_sessions` | نعم / نعم | `activity_sessions_insert_own` (a)، `activity_sessions_select_own` (r) | NOT_TESTED | NOT_TESTED |
| `admin_audit_events` | نعم / نعم | لا توجد | NOT_TESTED | NOT_TESTED |
| `attachment_links` | نعم / نعم | `attachment_links_insert_pending_own` (a)، `attachment_links_select_own` (r) | NOT_TESTED | NOT_TESTED |
| `attachments` | نعم / نعم | `attachments_insert_own` (a)، `attachments_select_own` (r)، `attachments_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `audit_events` | نعم / نعم | `audit_events_select_own` (r) | NOT_TESTED | NOT_TESTED |
| `budget_category_limits` | نعم / نعم | `budget_category_limits_delete_own` (d)، `budget_category_limits_insert_own` (a)، `budget_category_limits_select_own` (r)، `budget_category_limits_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `budgets` | نعم / نعم | `budgets_delete_own` (d)، `budgets_insert_own` (a)، `budgets_select_own` (r)، `budgets_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `calendar_events` | نعم / نعم | `calendar_events_delete_own` (d)، `calendar_events_insert_own` (a)، `calendar_events_select_own` (r)، `calendar_events_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `daily_reflections` | نعم / نعم | `daily_reflections_delete_own` (d)، `daily_reflections_insert_own` (a)، `daily_reflections_select_own` (r)، `daily_reflections_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `discount_code_uses` | نعم / نعم | لا توجد | NOT_TESTED | NOT_TESTED |
| `discount_codes` | نعم / نعم | لا توجد | NOT_TESTED | NOT_TESTED |
| `finance_categories` | نعم / نعم | `finance_categories_delete_own` (d)، `finance_categories_insert_own` (a)، `finance_categories_select_own` (r)، `finance_categories_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `financial_accounts` | نعم / نعم | `financial_accounts_delete_own` (d)، `financial_accounts_insert_own` (a)، `financial_accounts_select_own` (r)، `financial_accounts_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `financial_transactions` | نعم / نعم | `financial_transactions_select_own` (r) | NOT_TESTED | NOT_TESTED |
| `goal_habit_links` | نعم / نعم | `goal_habit_links_insert_own` (a)، `goal_habit_links_select_own` (r) | NOT_TESTED | NOT_TESTED |
| `goal_project_links` | نعم / نعم | `goal_project_links_insert_own` (a)، `goal_project_links_select_own` (r) | NOT_TESTED | NOT_TESTED |
| `goal_task_links` | نعم / نعم | `goal_task_links_insert_own` (a)، `goal_task_links_select_own` (r) | NOT_TESTED | NOT_TESTED |
| `goals` | نعم / نعم | `goals_delete_own` (d)، `goals_insert_own` (a)، `goals_select_own` (r)، `goals_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `habit_records` | نعم / نعم | `habit_records_delete_own` (d)، `habit_records_insert_own` (a)، `habit_records_select_own` (r)، `habit_records_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `habit_revisions` | نعم / نعم | `habit_revisions_insert_own` (a)، `habit_revisions_select_own` (r) | NOT_TESTED | NOT_TESTED |
| `habits` | نعم / نعم | `habits_delete_own` (d)، `habits_insert_own` (a)، `habits_select_own` (r)، `habits_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `idempotency_keys` | نعم / نعم | لا توجد | NOT_TESTED | NOT_TESTED |
| `journal_entries` | نعم / لا | `journal_owner_select` (r) | NOT_TESTED | NOT_TESTED |
| `journeys` | نعم / نعم | `journeys_delete_own` (d)، `journeys_insert_own` (a)، `journeys_select_own` (r)، `journeys_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `locations` | نعم / نعم | `locations_delete_own` (d)، `locations_insert_own` (a)، `locations_select_own` (r)، `locations_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `meal_logs` | نعم / نعم | `meal_logs_insert_own` (a)، `meal_logs_select_own` (r)، `meal_logs_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `mihwer_users` | نعم / نعم | `mihwer_users_select_own` (r) | NOT_TESTED | NOT_TESTED |
| `note_goal_links` | نعم / نعم | `note_goal_links_insert_own` (a)، `note_goal_links_select_own` (r) | NOT_TESTED | NOT_TESTED |
| `note_project_links` | نعم / نعم | `note_project_links_insert_own` (a)، `note_project_links_select_own` (r) | NOT_TESTED | NOT_TESTED |
| `note_task_links` | نعم / نعم | `note_task_links_insert_own` (a)، `note_task_links_select_own` (r) | NOT_TESTED | NOT_TESTED |
| `notes` | نعم / نعم | `notes_delete_own` (d)، `notes_insert_own` (a)، `notes_select_own` (r)، `notes_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `notification_outbox` | نعم / نعم | لا توجد | NOT_TESTED | NOT_TESTED |
| `paths` | نعم / نعم | `paths_delete_own` (d)، `paths_insert_own` (a)، `paths_select_own` (r)، `paths_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `prayer_records` | نعم / نعم | `prayer_records_insert_with_consent` (a)، `prayer_records_select_with_consent` (r)، `prayer_records_update_with_consent` (w) | NOT_TESTED | NOT_TESTED |
| `project_milestones` | نعم / نعم | `project_milestones_delete_own` (d)، `project_milestones_insert_own` (a)، `project_milestones_select_own` (r)، `project_milestones_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `projects` | نعم / نعم | `projects_delete_own` (d)، `projects_insert_own` (a)، `projects_select_own` (r)، `projects_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `reminder_rules` | نعم / نعم | `reminder_rules_delete_own` (d)، `reminder_rules_insert_own` (a)، `reminder_rules_select_own` (r)، `reminder_rules_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `sarh_identity_links` | نعم / نعم | لا توجد | NOT_TESTED | NOT_TESTED |
| `shopping_items` | نعم / نعم | `shopping_items_delete_own` (d)، `shopping_items_insert_own` (a)، `shopping_items_select_own` (r)، `shopping_items_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `shopping_lists` | نعم / نعم | `shopping_lists_delete_own` (d)، `shopping_lists_insert_own` (a)، `shopping_lists_select_own` (r)، `shopping_lists_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `sleep_records` | نعم / نعم | `sleep_records_insert_own` (a)، `sleep_records_select_own` (r)، `sleep_records_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `stations` | نعم / نعم | `stations_delete_own` (d)، `stations_insert_own` (a)، `stations_select_own` (r)، `stations_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `study_courses` | نعم / نعم | `study_courses_delete_own` (d)، `study_courses_insert_own` (a)، `study_courses_select_own` (r)، `study_courses_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `study_lessons` | نعم / نعم | `study_lessons_delete_own` (d)، `study_lessons_insert_own` (a)، `study_lessons_select_own` (r)، `study_lessons_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `study_sessions` | نعم / نعم | `study_sessions_insert_own` (a)، `study_sessions_select_own` (r) | NOT_TESTED | NOT_TESTED |
| `subscription_occurrences` | نعم / نعم | `subscription_occurrences_select_own` (r) | NOT_TESTED | NOT_TESTED |
| `subscriptions` | نعم / نعم | `subscriptions_delete_own` (d)، `subscriptions_insert_own` (a)، `subscriptions_select_own` (r)، `subscriptions_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `task_occurrences` | نعم / نعم | `task_occurrences_delete_own` (d)، `task_occurrences_insert_own` (a)، `task_occurrences_select_own` (r)، `task_occurrences_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `task_subtasks` | نعم / نعم | `task_subtasks_delete_own` (d)، `task_subtasks_insert_own` (a)، `task_subtasks_select_own` (r)، `task_subtasks_update_own` (w) | NOT_TESTED | NOT_TESTED |
| `tasks` | نعم / نعم | `tasks_delete_own` (d)، `tasks_insert_own` (a)، `tasks_select_own` (r)، `tasks_update_own` (w) | PASS* للنطاق الموضح | PASS* للنطاق المدعوم؛ DELETE غير مدعوم |
| `user_access` | نعم / نعم | لا توجد | NOT_TESTED | NOT_TESTED |
| `user_preferences` | نعم / نعم | `user_preferences_delete_own` (d)، `user_preferences_insert_own` (a)، `user_preferences_select_own` (r)، `user_preferences_update_own` (w) | NOT_TESTED | NOT_TESTED |
