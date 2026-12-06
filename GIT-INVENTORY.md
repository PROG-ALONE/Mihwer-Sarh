# Git inventory

Baseline commit: 14b3aa755e042f84c19106d63d8a6f8367d8a6f8367d8262 (2026-11-22 11:29:26 +0300)

## Working tree
- 142 changed paths relative to HEAD.
- No commit, push, merge, or database operation was performed.

## Read-only disk/Git check
- `git fsck --full` completed; only dangling blobs were reported, with no missing/corrupt object errors.
- No filesystem repair or reinitialization was performed.

## Changed-path summary
 MIHWAR-API-CONTRACTS.md                            |   53 +-
 MIHWAR-FRONTEND-API-INTEGRATION-REPORT.md          |    8 +-
 MIHWAR-IMPLEMENTATION-PROGRESS.md                  |  440 +++-
 MIHWAR-IMPLEMENTATION-ROADMAP.md                   |   37 +
 MIHWAR-PRODUCT-INVENTORY.md                        |   44 +
 MIHWAR-RELEASE-CRITERIA.md                         |   27 +-
 MIHWAR-SECURITY-MODEL.md                           |   42 +-
 SARH-MIHWAR-INTEGRATION.md                         |  178 +-
 api/_lib/access.js                                 |   11 +-
 api/_lib/identity.js                               |  167 +-
 api/_lib/mihwar-attachments.js                     |  125 +-
 api/_lib/mihwar-data.js                            |  128 +-
 api/access.test.cjs                                |   39 +-
 api/attachments.local.integration.test.cjs         |   12 +-
 api/attachments.test.cjs                           |  240 +-
 api/backend.test.cjs                               |  463 +++-
 api/v1/[resource].js                               |    4 +-
 api/v1/access.js                                   |    4 +-
 api/v1/attachments.js                              |    4 +-
 app.js                                             |  235 +-
 frontend/app-routing.test.cjs                      |   70 +-
 frontend/daily-summary.js                          |   29 +-
 frontend/daily-summary.test.cjs                    |   19 +-
 frontend/day-sources.js                            |  139 +-
 frontend/day-sources.test.cjs                      |  142 +-
 frontend/module-records.integration.test.cjs       |  534 ++++-
 frontend/module-records.js                         | 1310 +++++++++--
 frontend/module-records.test.cjs                   | 1181 +++++++++-
 frontend/server.integration.test.cjs               |   75 +
 frontend/task-repository.js                        |    9 +-
 frontend/task-repository.test.cjs                  |   64 +
 frontend/task-slice.js                             |  864 +++++++-
 frontend/task-slice.test.cjs                       |  627 +++++-
 habit-ui.js                                        |  218 +-
 immersive-journey.css                              |  486 +++++
 index.html                                         |   28 +-
 living.js                                          |   47 +-
 organizer.css                                      |   70 +
 organizer.js                                       |    7 +-
 package-lock.json                                  | 2287 ++++++++++++++++++++
 package.json                                       |   18 +-
 paths-lab.js                                       |   97 +-
 progress-heatmap.js                                |  130 +-
 progress-heatmap.test.cjs                          |  125 ++
 scripts/local-browser-harness.cjs                  |   60 +-
 scripts/prepare-static-assets.cjs                  |  125 +-
 scripts/test-isolated-pgtap.cjs                    |    4 +
 scripts/test-local-api-integrations.cjs            |   82 +-
 style.css                                          |   18 +
 supabase/config.toml                               |   22 +-
 .../mihwar_private_attachment_storage.test.sql     |   12 +-
 supabase/tests/mihwar_rls.test.sql                 |   20 +-
 supabase/tests/mihwar_tasks_access.test.sql        |   65 +-
 vercel.json                                        |    2 +-
 54 files changed, 10602 insertions(+), 645 deletions(-)

## Changed paths
 M MIHWAR-API-CONTRACTS.md
 M MIHWAR-FRONTEND-API-INTEGRATION-REPORT.md
 M MIHWAR-IMPLEMENTATION-PROGRESS.md
 M MIHWAR-IMPLEMENTATION-ROADMAP.md
 M MIHWAR-PRODUCT-INVENTORY.md
 M MIHWAR-RELEASE-CRITERIA.md
 M MIHWAR-SECURITY-MODEL.md
 M SARH-MIHWAR-INTEGRATION.md
 M api/_lib/access.js
 M api/_lib/identity.js
 M api/_lib/mihwar-attachments.js
 M api/_lib/mihwar-data.js
 M api/access.test.cjs
 M api/attachments.local.integration.test.cjs
 M api/attachments.test.cjs
 M api/backend.test.cjs
 M api/v1/[resource].js
 M api/v1/access.js
 M api/v1/attachments.js
 M app.js
 M frontend/app-routing.test.cjs
 M frontend/daily-summary.js
 M frontend/daily-summary.test.cjs
 M frontend/day-sources.js
 M frontend/day-sources.test.cjs
 M frontend/module-records.integration.test.cjs
 M frontend/module-records.js
 M frontend/module-records.test.cjs
 M frontend/server.integration.test.cjs
 M frontend/task-repository.js
 M frontend/task-repository.test.cjs
 M frontend/task-slice.js
 M frontend/task-slice.test.cjs
 M habit-ui.js
 M immersive-journey.css
 M index.html
 M living.js
 M organizer.css
 M organizer.js
 M package-lock.json
 M package.json
 M paths-lab.js
 M progress-heatmap.js
 M progress-heatmap.test.cjs
 M scripts/local-browser-harness.cjs
 M scripts/prepare-static-assets.cjs
 M scripts/test-isolated-pgtap.cjs
 M scripts/test-local-api-integrations.cjs
 M style.css
 M supabase/config.toml
 M supabase/tests/mihwar_private_attachment_storage.test.sql
 M supabase/tests/mihwar_rls.test.sql
 M supabase/tests/mihwar_tasks_access.test.sql
 M vercel.json
?? .env.example
?? ACCEPTANCE-TEST-PLAN.md
?? CURRENT-STATE.md
?? DATA-AND-SYNC-AUDIT.md
?? DESIGN-SYSTEM-REVIEW.md
?? FULL-UX-AUDIT.md
?? GIT-INVENTORY.md
?? IMPLEMENTATION-ROADMAP.md
?? MIHWAR-COMPLETION-REPORT.md
?? MIHWAR-DAILY-USE-READINESS-REPORT.md
?? MIHWAR-FINAL-RELEASE-REPORT.md
?? MIHWAR-FINAL-VISUAL-QA-REPORT.md
?? MIHWAR-STORY-REMOVAL-REPORT.md
?? NAVIGATION-REDESIGN.md
?? PERFORMANCE-AUDIT.md
?? PWA-AUDIT.md
?? REDESIGN-PROPOSAL.md
?? activities-preview.test.cjs
?? activity-studio.css
?? api/auth-config.test.cjs
?? api/sarh-identity.test.cjs
?? api/v1/auth-config.js
?? auth.css
?? build-output/
?? dist/
?? docs/
?? frontend/auth.js
?? frontend/auth.test.cjs
?? frontend/daily-live-prayer.js
?? frontend/daily-live-prayer.test.cjs
?? frontend/daily-worship.js
?? frontend/daily-worship.test.cjs
?? frontend/development-mode.js
?? frontend/development-mode.test.cjs
?? frontend/finance-hub.test.cjs
?? frontend/live-prayer-service.js
?? frontend/live-prayer-service.test.cjs
?? frontend/live-tracker.js
?? frontend/live-tracker.test.cjs
?? frontend/period-navigation.test.cjs
?? frontend/sarh-link.js
?? frontend/supabase-sdk-entry.js
?? frontend/time-zone.js
?? frontend/time-zone.test.cjs
?? frontend/worship-schedule.js
?? imgs/
?? mihwar-app.css
?? recurring-tasks.js
?? sarh-link.html
?? scripts/cleanup-isolated-test-users.cjs
?? scripts/cleanup-isolated-test-users.test.cjs
?? scripts/isolated-supabase-status.cjs
?? scripts/isolated-supabase-status.test.cjs
?? scripts/isolated-test-guard.cjs
?? scripts/isolated-test-guard.test.cjs
?? scripts/local-personal-server.cjs
?? scripts/prepare-static-assets.test.cjs
?? src/
?? supabase/migrations/20261123170000_independent_supabase_auth.sql
?? supabase/migrations/20261127110000_shopping_item_prices.sql
?? supabase/migrations/20261127120000_note_moments.sql
?? supabase/migrations/20261127130000_story_onboarding.sql
?? supabase/migrations/20261127140000_story_resume_new_accounts.sql
?? supabase/migrations/20261127150000_story_prayer_settings.sql
?? supabase/migrations/20261127160000_story_sleep_preferences.sql
?? supabase/migrations/20261127170000_story_welcome_pending.sql
?? supabase/migrations/20261130100000_disable_story_onboarding.sql
?? supabase/migrations/202612010002_sarh_linked_access.sql
?? supabase/migrations/202612010003_sarh_snapshot_ordering.sql
?? supabase/migrations/20261201100000_worship_record_keys.sql
?? supabase/migrations/202612020001_trial_48_hours.sql
?? supabase/migrations/202612020002_private_storage_trial_guard.sql
?? supabase/migrations/20261202130000_attachment_upload_staging.sql
?? supabase/migrations/20261205120000_live_tracker.sql
?? supabase/templates/
?? supabase/tests/mihwar_auth_profile_provisioning.test.sql
?? supabase/tests/mihwar_independent_auth.test.sql
?? supabase/tests/mihwar_note_moments.test.sql
?? supabase/tests/mihwar_purchase_checklists.test.sql
?? supabase/tests/mihwar_shopping_prices.test.sql
?? supabase/tests/mihwar_signed_upload_trial_guard.test.sql
?? supabase/tests/mihwar_user_preferences.test.sql
?? supabase/tests/mihwar_worship_records.test.sql
?? tests/
?? tracker-plus.css
?? tracker-theme.css
?? tsconfig.json
?? vite.config.mts
?? vitest.config.mts
