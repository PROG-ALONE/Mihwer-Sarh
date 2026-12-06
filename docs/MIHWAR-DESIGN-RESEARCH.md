# MIHWAR — Phase A: Product Discovery, Architecture Audit & Rebuild Research

> **Status:** Phase A research only. No product file, database, migration, Supabase project, Vercel deployment, tab, design, or Git state was changed to produce this document.
>
> **Date:** 2026-12-05
> **Project:** `/Volumes/SSD1/sarh-site (1)/Mihwer-Sarh`
> **Governing direction:** rebuild Mihwar on a correct technical foundation (`index.html → Frontend → Supabase`) with an exceptional UX. Python and any backend separate from Supabase are forbidden. Journey is completely exempt. No tab may be added, removed, renamed, or reordered without the owner's explicit decision.
>
> This document supersedes the earlier visual-redesign research. It starts from the real `index.html`, the real frontend modules, the real API layer, the real Supabase schema, and real empty/populated states.

---

## 1. Executive Summary

Mihwar is currently a **static, RTL-first single-page application** served from `index.html`, written in vanilla JavaScript IIFEs, backed by **Supabase Auth + PostgreSQL/PostgREST + Storage**, but accessed through an additional **Node/Vercel API layer** under `api/`. That layer is a BFF/proxy that verifies the Supabase session, enforces access/trial state, then forwards data requests to PostgREST using the user's token and the anon key. Attachments and owner/access operations also flow through it.

The application already contains the required product scope:

- habits and habit records,
- tasks, occurrences, subtasks and priorities,
- subscriptions and subscription occurrences,
- shopping/purchase lists and checklist items,
- paths/goals/stations/milestones,
- notes/reflections/ideas/links/moments,
- authentication and account access.

It does **not** contain Python. It does **not** contain a separate Python backend. It also does **not** contain Supabase Edge Functions today.

The rebuild is therefore not a greenfield feature build. It is:

1. a **frontend architecture rebuild** (from global IIFEs to modular TypeScript/Vite modules while `index.html` remains the entry),
2. a **backend simplification** (remove the custom Node BFF from the runtime path and use Supabase directly, with Edge Functions only where privileged server logic is unavoidable),
3. a **UX/design rebuild** for every section except Journey,
4. a **careful compatibility project** because the current schema, RLS, auth flows, evidence, and trial behavior must not be broken blindly.

### Critical findings

| # | Finding | Impact |
|---|---|---|
| F1 | Current runtime is Supabase-backed but **not Supabase-only**: `api/` is a Node/Vercel BFF between the browser and PostgREST/Storage. | Conflicts with the required target. Must be replaced by direct Supabase access + Edge Functions. |
| F2 | No Python backend, app runtime, Flask, Django, or FastAPI exists. Only legacy evidence filenames end in `.py.txt`. | The no-Python constraint is already satisfied; it must remain satisfied. |
| F3 | There are six visible navigation destinations, not seven: Journey, Activities, Paths/Goals, Notes, Organizer, Settings. | The required seven product areas do not map one-to-one to tabs. Requires an owner decision. |
| F4 | Organizer is a finance hub with `المشتريات`, `الاشتراكات`, `التقارير`, plus hidden accounting tables (accounts, budgets, limits, transactions). | Conflicts with “لا تضف قسماً مالياً” and with treating purchases/subscriptions as product sections. Requires an owner decision. |
| F5 | The effective trial is **48 hours**, set by `202612020001_trial_48_hours.sql`, not 72 hours. | Any onboarding/access copy or test must use 48 hours. |
| F6 | Journey (`day/week/month/year`) still uses the legacy prototype layer and is explicitly exempt. | The rebuild must not restyle, reorder, or refactor Journey UI/behavior. Shared shell changes must be isolated. |
| F7 | “Populated” evidence is only partially populated: a journey and one task exist; notes/purchases/subscriptions remain empty. | Do not claim every module's populated state was verified. |
| F8 | There is no `supabase/functions/` Edge Functions directory. | Edge Functions must be introduced in the target plan, not assumed to exist. |
| F9 | Current build copies an explicit file list into `build-output/`; app JS/CSS is not bundled. | A move to Vite changes build topology and must be planned, not improvised. |
| F10 | Tests currently pass: **431 total, 417 pass, 14 skipped, 0 fail**. The build test regenerates untracked `build-output/`. | Baseline is green; `build-output/` is generated, not source. |

---

## 2. Method and Evidence Boundaries

### 2.1 What was inspected

- `index.html` in full.
- `app.js`, `frontend/auth.js`, `frontend/api-client.js`, `frontend/task-slice.js`, `frontend/module-records.js`, and related frontend modules.
- API handlers under `api/v1/` and shared libraries under `api/_lib/`.
- `supabase/config.toml`, all 26 migration files, core RLS/trigger definitions, storage policies.
- `package.json`, `vercel.json`, build scripts and tests.
- Environment variable names (no secret values reproduced).
- Existing screenshots under `docs/MIHWAR-DEDICATED-EXECUTION/evidence/design-research/`.
- Reference library `/Volumes/SSD1/ui` (media-only) and public product research for the required app categories.

### 2.2 What was run

- `npm test` → 431 tests, 417 pass, 14 skipped, 0 fail.
- Local isolated Supabase harness health check on port 4191 → `{"ok":true,"project":"mihwer-isolated-test"}`.
- Existing empty/populated screenshots captured earlier the same day (15:46 and 15:57), after the current product code timestamp (15:28).
- No migrations, no database writes beyond the isolated harness's test users/data used for screenshots, no deployment, no commits.

### 2.3 What remains unverified

- Exact behavior of RLS `current_user_id()` **after trial expiry** when the frontend reads directly through PostgREST. The UI/tests describe retained data/read-only behavior, while `current_user_id()` historically requires active access. This must be tested before replacing the BFF.
- Whether every one of the ~56 public tables has a policy that is correct for direct browser access (the BFF currently adds a server-side access check in front of PostgREST).
- Real Supabase email/phone delivery in production (local harness uses test sessions).
- SARH linked-mode end-to-end behavior against a real SARH environment.
- Screen-reader and keyboard behavior across all auth stages.
- Performance under large datasets (thousands of task occurrences, habit records, subscription occurrences).
- Browser support matrix beyond Chromium.

---

## 3. `index.html` Findings

File: `index.html` (93 lines)

- `lang="ar" dir="rtl"`.
- Title: `مِحوَر — استوديو الرحلة`.
- Loads 11 CSS files individually:
  `style.css`, `roadmap.css`, `living.css`, `paths-lab.css`, `organizer.css`, `cards.css`, `journey-world.css`, `immersive-journey.css`, `auth.css`, `tracker-theme.css`, `mihwar-app.css`.
- Loads about 40 application scripts individually with `defer`, plus vendor `adhan.umd.min.js` and `supabase.umd.js`.
- Contains the shell only:
  - header/topbar with brand and desktop navigation,
  - notice strip,
  - `#mihwar-auth-root` (auth gate, outside `#view`),
  - `#view` (application screens),
  - mobile bottom navigation,
  - one native `<dialog>` for search/voice/add and legacy moments.
- Desktop nav destinations:
  1. Journey — `data-screen="day"`
  2. Activities — `data-screen="activities"`
  3. Paths — `data-screen="paths"` (label `مساراتي`)
  4. Notes — `data-screen="notes"`
  5. Organizer — `data-screen="organizer"` (label `المشتريات والاشتراكات`)
  6. Settings — utility `data-utility="settings"`
- Mobile nav destinations:
  1. Journey
  2. Activities
  3. Paths (`data-screen="paths"`, label `أهدافي`)
  4. Notes
  5. Organizer (`data-screen="organizer"`, label `شراء واشتراكات`)
  6. Settings
- Desktop and mobile therefore have **different labels for the same destinations**: `مساراتي` vs `أهدافي`, `المشتريات والاشتراكات` vs `شراء واشتراكات`.
- Top actions: search (`⌕`), voice (`♩`), add (`＋`). In authenticated server mode these are disabled and replaced by explanatory notes.
- The shell is shared by Journey and all other screens. Any global shell/CSS change risks violating the Journey exemption.

---

## 4. Information Architecture, Navigation and Routes

### 4.1 Route set

`app.js:69` defines:

```js
const appScreens = new Set([
  "day","week","month","year","activities","paths","goals","notes",
  "organizer","settings","document","sharing","preview"
]);
```

- Routing is hash-based (`#day`, `#activities`, etc.).
- Unknown hashes fall back to `day`.
- `day/week/month/year` are Journey periods.
- `document`, `sharing`, `preview` are legacy prototype screens (journal/share/preview concepts) and are not primary nav destinations.
- `paths` and `goals` both resolve to the same product page; `paths` is the visible nav route.

### 4.2 Visible destinations vs required scope

| Visible destination | Current responsibility | Required scope coverage | Conflict |
|---|---|---|---|
| Journey | Day/week/month/year journey, stations, tasks, habits, prayer context | Journey is exempt | None, but must remain untouched |
| Activities | Saved tasks and habits, progress, filters, period controls, live daily path | Tasks + Habits | Two required sections in one tab |
| Paths / Goals | Paths, stations, goals, projects, milestones | Big goals | Naming differs desktop/mobile; includes path/station model beyond a simple goal tracker |
| Notes | Notes/reflections/ideas/links/moments; note links | Journaling | Journaling is broader than the current note record; no dedicated journal entry experience |
| Organizer | Purchases tab, Subscriptions tab, Reports tab, finance records | Purchases + Subscriptions | Finance framing and Reports conflict with “no financial section”; three sub-tabs collapse two required sections plus an out-of-scope one |
| Settings | Account/display, locale, time zone, week start, prayer settings, consents | Not in required list | Must remain a utility; not a product section |
| Auth gate | Welcome, sign-in, sign-up, verification, recovery, phone, expire | Signup/sign-in | Not a nav tab; currently a centered card, not a distinctive premium experience |

**Conclusion:** six visible destinations cover seven required product areas because Activities merges tasks+habits and Organizer merges purchases+subscriptions while also exposing Reports. This cannot be “fixed” by the agent alone. It is documented in §18 as a decision gate.

### 4.3 Modes

- **Legacy/prototype mode:** when the task slice is unavailable or unauthenticated, shell views render from `app.js`, `living.js`, `paths-lab.js`, `organizer.js`, with fictional data and local-only interactions.
- **Server mode:** authenticated and task slice available. `render()` computes:
  - `modulePage` for `paths/goals`, `notes`, `organizer`, `settings`,
  - `serverScreen` for journey, activities, or any module page,
  - `module-server` body class only for server screens that are not Journey,
  - `journey-day`, `journey-period`, `journey-worldwide` for Journey contexts.
- Server mode disables the top search/voice/add actions and shows a preview note instead (`app.js:264`, `app.js:298`).
- The dual mode is a major source of duplicated UI, dead actions, and inconsistent behavior. The target architecture should have one authenticated experience, with legacy prototype screens retired or isolated behind development flags.

---

## 5. Page-by-Page Inventory and Real States

### 5.1 Journey — `day` / `week` / `month` / `year`

**Status:** exempt from all design/content/function/order/interaction changes.

Current behavior:

- `app.js` renders period experiences (`journey()`, `periodExperience()`, `dayStations()`, `scenery()`).
- `frontend/task-slice.js` injects authenticated journey data and renders the live daily path.
- `frontend/live-tracker.js`, `frontend/daily-live-prayer.js`, `frontend/daily-worship.js`, and `frontend/prayer-summary.js` provide live/prayer context.
- Journey includes stations, route cards, completion toggles, period navigation, day viewport, and scroll gesture routing.
- Empty authenticated state: journey-creation gate.
- Populated state: journey name, progress, daily tasks/stations.

**Rule for the rebuild:** no Journey markup, CSS, data flow, labels, ordering, interaction, or content may be changed. Shared shell/design-system work must be scoped so Journey remains visually and behaviorally identical.

### 5.2 Activities — `activities`

Current responsibilities:

- Saved tasks list and task creation/edit.
- Habit tracker and habit creation/edit.
- Task filters, priority, archive, completion, occurrences.
- Progress tracker/heatmap.
- Period controls and summary.
- Live Daily Path mount (`renderLivePath`, `module-records.js:1233–1267`; called from `task-slice.js:809` and `module-records.js:1423`).
- Empty authenticated state: if no journey exists, a journey-creation gate appears; otherwise the activities surface loads.
- Populated state: journey `رحلة التصميم`, task `مراجعة خطة التصميم`, progress UI.

Design problems observed:

- The page is a dense stack of generic module sections rather than two clearly distinct product modes (Tasks, Habits).
- Account bar and preview notes dominate above the fold.
- The page title is generic (`مهامك المحفوظة`) and does not communicate the tasks+habits scope.
- Habit tracking and task management compete for hierarchy.
- Progress visualization is informative but visually separate from the list it summarizes.
- Empty state is a gate, not a designed onboarding moment for tasks/habits.

### 5.3 Paths / Goals — `paths` / `goals`

Current responsibilities:

- Paths, stations, goals, projects, milestones, goal links.
- Generic module records plus path/goal-specific views.
- Empty state shows the generic module hero and a create action.
- Populated evidence shows the same generic module framing and module tabs.

Design problems:

- “Paths” (desktop) and “Goals” (mobile) name the same destination differently.
- The page reads like a database of modules, not a goal story with progress, milestones, and next action.
- Path/station metaphor is present in data but weakly expressed in the UI.
- Hero and account chrome push the actual goals below the fold.
- No strong distinction between a long-term goal, a project, and a path step.

### 5.4 Notes — `notes`

Current responsibilities:

- Notes/reflections/ideas/links/moments.
- Note links to goals/projects/ideas.
- Attachments (via API/storage) are linked to notes only.
- Generic module record list; filter tabs for note kinds and links.
- Empty state: module hero plus “لا توجد سجلات محفوظة بعد”.
- Populated evidence (after creating journey/task) still shows no saved notes: **the populated state for notes was not verified**.

Design problems:

- Journaling is not expressed as a daily, reflective experience; it is a record table.
- No calendar/timeline or “On This Day” style memory surface.
- No prompts, mood, or entry-focused writing canvas.
- Attachment capability exists technically but is not part of a coherent journal entry flow.
- Tabs for “ربط الملاحظات بالأهداف/بالمشاريع/بإلهام” are administrative, not user-goal-oriented.

### 5.5 Organizer — `organizer`

Current responsibilities:

- Finance hub with three tabs (`module-records.js:1413–1415`):
  - `purchases` — `المشتريات`
  - `subscriptions` — `الاشتراكات`
  - `reports` — `التقارير`
- Purchases: shopping lists, items, purchase checklist items, “إضافة شراء”, date-based purchase records, previous/next/today controls.
- Subscriptions: subscription records, renewal dates, occurrences; copy explicitly says renewals are recorded manually and there is **no payment-provider integration**.
- Reports: aggregated finance view.
- Hidden/available data tables also include financial accounts, categories, budgets, limits, and transactions.
- Mobile evidence: the Organizer tab is crowded at 390px; the finance tab bar sits below daily subscription/purchase summaries; the background scenery shows through cards.
- Desktop evidence: the organizer tabs and finance content sit low in a generic module page; the account bar dominates.

Design problems:

- The hub is framed as finance, which directly conflicts with “لا تضف قسماً مالياً”.
- Purchases and subscriptions are peers with Reports instead of being first-class product sections.
- The date-based purchase model is closer to an expense log than a shared shopping list.
- Subscription renewal is manual and lacks the calm “upcoming renewals” hierarchy users expect from dedicated trackers.
- No clear empty state that teaches the difference between a purchase list and a subscription.

### 5.6 Settings — `settings`

Current responsibilities:

- Account/display name, locale, time zone, week start, calendar kind.
- Sleep/wake times.
- Prayer city/country/method, tune offsets.
- Health-data consent, prayer-recording consent.
- Sign out.
- The word `الإعدادات` is repeated as nav label, page heading, and section heading in the evidence.

Design problems:

- Repeated titles and generic module framing.
- Account bar and auth state dominate.
- Consent settings are mixed with display preferences without a clear risk hierarchy.
- Settings is not part of the required product scope, but it is necessary infrastructure and must remain available as a utility.

### 5.7 Auth — `#mihwar-auth-root`

Current stages (`frontend/auth.js`):

`welcome`, `signin`, `phonesignin`, `phoneotp`, `signup`, `phonesignup`, `phonerecovery`, `verify`, `verifyphone`, `recovery`, `setpassword`, `setphonepassword`, `expired`.

Current capabilities:

- Email/password sign-in and sign-up.
- Email magic link / OTP verification.
- Optional phone sign-in/sign-up and phone OTP.
- Password recovery and set-password.
- Sign out.
- Supabase client with PKCE, persisted session, auto-refresh, `detectSessionInUrl: false`, storage key `mihwar-independent-auth-v1`.
- Reads `/api/v1/auth-config` for Supabase URL, anon key, email/phone enablement, and linked-mode SARH origin.
- Session provider verifies the session and emits `mihwar:authenticated`; `app.js` then navigates to `day`.

Design problems:

- Centered card (`mihwar-auth-card` / `auth-gateway`), Arabic only, no distinct premium identity.
- No split-screen story, no product proof, no visual continuity with the journey metaphor.
- Many stages share generic form styling; verification/recovery feel like utility screens.
- Account state is not visually integrated with the app shell.
- Security logic is real and must be preserved, not reimplemented loosely.

---

## 6. Functional Inventory by Domain

### 6.1 Habits

- Models: `habits`, `habit_revisions`, `habit_records`.
- Create/edit habit, revisions, records.
- Habit UI in `frontend/task-slice.js`, `habit-engine.js`, `habit-ui.js`, `living.js` legacy.
- Progress and heatmap integration.
- RLS: habit records owner-scoped; revisions append-only.
- Required UX from references: cadence, streak, success rate, pace, daily goal, recovery from missed days, not just a checkbox list.

### 6.2 Tasks

- Models: `tasks`, `task_occurrences`, `task_subtasks`, priorities, archive.
- Create/edit/task occurrence/subtask, complete, archive, filter, period summary.
- `task-repository.js`, `task-slice.js`, `task-priority.js`, `station-task-archive.js`.
- RLS: owner-scoped, versioned.
- Required UX from references: capture, scheduling, today/tomorrow, projects/areas, priority, recurrence, quick add, completion satisfaction.

### 6.3 Subscriptions

- Models: `subscriptions`, `subscription_occurrences`.
- Manual renewal recording; no payment provider.
- Upcoming renewals, amount, cycle, occurrence history.
- RLS: subscriptions owner-scoped; occurrences read-only through policy.
- Required UX from references: calm renewal horizon, cost awareness, pause/cancel status, reminders, no fake payment integration.

### 6.4 Purchases

- Models: `shopping_lists`, `shopping_items`, `purchase_checklist_items`.
- Lists, items, checklist, date-based purchase view.
- RLS: owner-scoped.
- Required UX from references: fast shared list, categories, check-off, quantities, “already have”, offers/recipes only if they do not require a new feature commitment; no accounting.
- Current gap: no real sharing/invitation model for a household list; do not invent one without approval.

### 6.5 Big Goals

- Models: `paths`, `stations`, `goals`, `projects`, `project_milestones`, goal link tables.
- Goal/path/station/project/milestone CRUD and linking.
- RLS: owner-scoped; link tables insert-only in places.
- Required UX from references: outcome, why, target date, milestones, pace, next action, review cadence, progress narrative.

### 6.6 Journaling

- Models: `notes`, note link tables, `attachments`, `attachment_links`, `daily_reflections`.
- Note kinds: note, idea, link, moment.
- Attachments only link to notes.
- RLS: notes owner-scoped; attachments and links read-only through policies; storage private.
- Required UX from references: daily entry, prompts, photos/audio, calendar/timeline, memories, privacy. New media capture must be approved as it may need new storage limits/UI.

### 6.7 Signup / Sign-in

- Supabase Auth direct from browser; API only supplies config.
- Email/password, magic link/OTP, phone OTP, recovery.
- Password minimum 12 in local config.
- Verified email/phone required by identity provider.
- Profile row provisioned by trigger on `auth.users`.

### 6.8 Settings / Account

- Preferences, locale, time zone, week start, calendar, sleep, prayer, consents.
- Access/trial status.
- Owner/admin tools exist behind access actions.

### 6.9 Cross-cutting functions

- Search, voice, add (disabled in server mode; legacy only).
- Attachments upload/download/delete.
- Reminder rules and notification outbox (no delivery worker verified).
- Audit events, idempotency keys, version conflicts (`expected_version`).
- Arabic/English strings, RTL, dark/light theme (theme persistence mostly development-mode only).

---

## 7. Authentication and Session Architecture

### 7.1 Current flow

1. `frontend/auth.js` loads.
2. Fetch `/api/v1/auth-config`.
3. Create Supabase client with PKCE, persisted session, auto-refresh.
4. Render the appropriate auth stage.
5. On success, verify session via Supabase.
6. Emit `mihwar:authenticated`.
7. `app.js` navigates to `#day`.
8. Task slice builds API client with a session provider that returns the verified access token.
9. Every data request goes to `/api/v1/...` with a bearer token.

### 7.2 Identity verification (server side)

- `MihwarAuthIdentityProvider` verifies the token against Supabase `/auth/v1/user`.
- Requires verified email or phone.
- Requires an active `mihwer_users` profile.
- Calls `get_own_access_status`.
- Grants `data:read`, `data:write`, `access:manage` depending on access.
- `SarhIdentityProvider` optionally verifies against external SARH licensing and syncs linked access.
- Test identity provider is blocked in Vercel/production.

### 7.3 Session risks

- Local harness sessions can become stale after Supabase restart; tokens can remain in the browser while the GoTrue session no longer exists.
- Direct-client migration must handle `401`, refresh failure, expired trial, and revoked access explicitly.
- Current auth UI is Arabic-only; the rebuild must add English without changing the security logic.

---

## 8. Current Technical Architecture

### 8.1 Runtime topology

```
index.html
  ├─ 11 CSS files
  ├─ vendor/adhan.umd.min.js
  ├─ vendor/supabase.umd.js
  ├─ legacy prototype JS (app.js, living.js, paths-lab.js, organizer.js, ...)
  ├─ frontend/*.js (auth, API client, task slice, module records, prayer, validation)
  └─ feature JS (progress engine, heatmap, habit engine/UI, immersive journey)

Browser
  ├─ Supabase Auth (direct, via supabase-js)
  ├─ /api/v1/* (Node/Vercel BFF, bearer token)
  │    ├─ identity/access verification
  │    ├─ PostgREST proxy with user token + anon key
  │    ├─ attachments: prepare → signed upload → finalize
  │    └─ access/licensing/owner actions
  ├─ Supabase Storage (signed upload URL returned by API)
  └─ external AlAdhan API (prayer times) and optional SARH licensing
```

### 8.2 API resources

`api/_lib/mihwar-data.js` declares about 46 `RESOURCES`, including:

- user preferences, journeys, locations, paths, stations, projects, goals;
- tasks, occurrences, subtasks;
- habits, revisions, records;
- milestones, goal links, calendar events, reflections;
- prayer/health/study/activity/sleep/meal records;
- notes and note links, attachments and links;
- shopping lists/items, purchase checklist;
- subscriptions and occurrences;
- financial accounts/categories/budgets/limits/transactions;
- audit events, reminder rules, delete RPCs.

`createHandler`:

- authenticates and authorizes,
- checks access,
- handles GET filters/pagination/lifecycle/date ranges,
- handles POST/PATCH with server-managed owner fields, habit/subscription RPCs, `expected_version`,
- proxies Supabase REST with the user's token and anon key,
- maps 401/403/503 and version conflicts.

### 8.3 Build and deployment

- `npm run build` runs `scripts/prepare-static-assets.cjs`.
- It copies an explicit `STATIC_FILES` list, assets, and vendor bundles into `build-output/`.
- App JS/CSS is not bundled; many files load individually.
- `vercel.json`: static output `build-output`, one Node function `api/v1/[resource].js` with `maxDuration: 10`.
- No Vite, no SPA framework, no Python.
- `npm run start:personal` is the official local server; the isolated harness uses port 4191.

### 8.4 Tests

- `npm test` = `node --test *.test.cjs api/*.test.cjs frontend/*.test.cjs scripts/*.test.cjs`.
- Latest: 431 tests, 417 pass, 14 skipped, 0 fail.
- Tests include schema/RLS, API, frontend logic, storage, static build, harness.
- `prepare-static-assets.test.cjs` regenerates `build-output/` (untracked).

### 8.5 Environment variables (names only)

- `MIHWAR_SUPABASE_URL`
- `MIHWAR_SUPABASE_ANON_KEY`
- `MIHWAR_AUTH_EMAIL_ENABLED`
- `MIHWAR_AUTH_PHONE_ENABLED`
- `MIHWAR_SARH_MODE`
- `MIHWAR_SARH_ACCOUNT_ORIGIN`
- `MIHWAR_SARH_URL`
- Harness: `MIHWAR_LOCAL_SUPABASE_WORKDIR`, `MIHWAR_LOCAL_BROWSER_PORT`, `MIHWAR_PERSONAL_SUPABASE_WORKDIR`

No secret values were exposed or reproduced.

---

## 9. Database Inventory

### 9.1 Migration set

26 migrations from `20261120210000_mihwar_core.sql` to `20261205120000_live_tracker.sql`.

### 9.2 Core tables (about 56 public tables)

- Identity/access: `mihwer_users`, `sarh_identity_links`, `user_access`, `activation_codes`, `activation_redemptions`, `admin_audit_events`, `discount_codes`, `discount_code_uses`.
- Preferences: `user_preferences`.
- Journey: `journeys`, `locations`, `paths`, `stations`.
- Goals/projects: `projects`, `goals`, `project_milestones`, goal link tables.
- Tasks: `tasks`, `task_occurrences`, `task_subtasks`.
- Habits: `habits`, `habit_revisions`, `habit_records`.
- Calendar/reflection: `calendar_events`, `daily_reflections`.
- Wellbeing: prayer/health/study/activity/sleep/meal record tables.
- Notes: `notes`, note link tables, `attachments`, `attachment_links`.
- Purchases: `shopping_lists`, `shopping_items`, `purchase_checklist_items`.
- Subscriptions: `subscriptions`, `subscription_occurrences`.
- Finance: `financial_accounts`, `financial_categories`, `financial_budgets`, `financial_limits`, `financial_transactions`.
- Operations: `reminder_rules`, `notification_outbox`, `audit_events`, `idempotency_keys`.

### 9.3 RLS and security model

- RLS enabled and forced on all public tables; grants revoked by default.
- Default policy: `owner_id = mihwer_private.current_user_id()` for select/insert/update/delete.
- Read-only tables: attachments, attachment_links, subscription_occurrences, financial_transactions.
- Append-only: habit_revisions, study_sessions; insert-only link tables.
- Consent-gated: activity_sessions, sleep_records, meal_logs require `health_data_consent_at`; prayer records require `prayer_recording_consent_at`.
- Private tables: sarh_identity_links, notification_outbox, idempotency_keys.
- `mihwer_users` only self-select with active status.
- Audit triggers on most tables; version/time-zone triggers.
- Provisioning trigger on `auth.users` after insert creates `mihwer_users`.
- `current_user_id()` uses `verified_user_id()`.
- `verified_user_id()` accepts Supabase `sub`, falls back to legacy `mihwer_user_id` only if `sub` is absent, and requires an active `mihwer_users` row.

### 9.4 Trial/access

- Original trial migration: 72 hours.
- Later migration `202612020001_trial_48_hours.sql` sets the effective trial to **48 hours**.
- Data is described as retained after expiry.
- Risk: `current_user_id()`/access gating may block reads after expiry. This is unverified and must be tested before a direct-client cutover.

### 9.5 Storage

- Private bucket `mihwer-private`, 20 MB limit, MIME allowlist (JPEG/PNG/WebP/PDF/text).
- Private staging bucket `mihwer-upload-staging`.
- Storage policies key the first path folder to `current_user_id()`.
- Attachments link to notes only.
- Upload flow: prepare → signed upload → finalize with content detection/checksum → abort/retry.
- Deletes/aborts and download metadata are handled through the API.

---

## 10. Read/Write Operations Matrix

| Domain | Read | Write | Server logic today | Target |
|---|---|---|---|---|
| Preferences/settings | yes | yes | API proxy + access check | PostgREST + RLS |
| Journey/paths/stations | yes | yes | API proxy | PostgREST + RLS (Journey code untouched) |
| Goals/projects/milestones | yes | yes | API proxy | PostgREST + RLS |
| Tasks/occurrences/subtasks | yes | yes | API proxy, versioning | PostgREST + RLS |
| Habits/revisions/records | yes | yes | API proxy + RPC | PostgREST + RLS/RPC |
| Notes/reflections/links | yes | yes | API proxy | PostgREST + RLS |
| Attachments | metadata | upload/finalize/delete | API signed upload + checksum | Storage + Edge Function for finalize/delete |
| Shopping/purchases | yes | yes | API proxy | PostgREST + RLS |
| Subscriptions/occurrences | yes | yes (manual renewal) | API proxy + RPC | PostgREST + RLS/RPC |
| Finance accounts/budgets/etc. | yes | yes | API proxy | Out of required scope; keep tables/RLS, no new UI |
| Access/trial/licensing | yes | redeem/activate | API + optional SARH | Edge Function |
| Owner/admin | yes | yes | API + role checks | Edge Function |
| Auth | session | sign-in/up/recovery | Supabase Auth direct + config API | Supabase Auth direct; config from public env/Edge |

---

## 11. All Current Functions (inventory level)

### 11.1 Shell and legacy

- Hash navigation across 13 screens.
- Journey period navigation and scroll gesture routing.
- Legacy day/week/month/year rendering with fictional/loaded states.
- Legacy journal document/share/preview screens.
- Legacy search dialog (screens + local records).
- Voice dialog (informational only).
- Quick add task, extended task, habit dialogs.
- Moment creation dialog.
- Language and theme switching (development-mode persistence only).
- Station/moment detail dialogs and completion toggles.

### 11.2 Authenticated application

- Auth stage machine and session verification.
- Task/habit/activity loading, filtering, creation, editing, completion, archive.
- Module record generic list/form/detail for all modules.
- Finance hub (purchases, subscriptions, reports).
- Live Daily Path.
- Prayer times, live prayer, worship schedule, daily worship records.
- Progress engine, contract/adapters, heatmap, priority, archive.
- Attachments prepare/upload/finalize/delete.
- Access status/start/redeem and owner actions.
- Data validation, paged requests, day sources, daily summary, prayer summary.
- Development mode storage preferences/errors.

### 11.3 Inconsistencies

- Search/voice/add are disabled in server mode but remain visually present.
- Legacy and server screens can render simultaneously (`preview` note plus server content).
- Desktop/mobile labels differ.
- Some routes (`document`, `sharing`, `preview`) are legacy-only.
- Theme/language persistence is partial.
- Account bar and preview note consume prime space.
- Reports/finance framing conflicts with the required scope.

---

## 12. Duplicate and Legacy Files

| Path | Nature | Risk |
|---|---|---|
| Root `app.js`, `living.js`, `paths-lab.js`, `organizer.js`, `style.css`, `roadmap.css`, `cards.css`, etc. | Legacy/prototype layer still loaded | Mixed mode, dead actions, style collisions |
| `frontend/*.js` | Authenticated server modules | Source of truth for current behavior |
| `public/` | Untracked/ignored duplicate copy of legacy root files | Confusion, stale copies; not tracked |
| `build-output/` | Generated by build/test | Not source; regenerated by tests |
| `vendor/adhan.umd.min.js` | Vendored duplicate of npm package | Build/vendor drift |
| Root screenshots/videos/docs | Evidence and acceptance artifacts | Clutter; not runtime |

No files were deleted in Phase A.

---

## 13. Python and Separate-Backend Findings

- No Python entry point, package, backend, Flask, Django, or FastAPI.
- No Python runtime required by `package.json`.
- The only `.py`-like filenames are legacy evidence files ending in `.py.txt`.
- The actual separate backend is **Node/Vercel serverless** (`api/`), not Python.
- Target constraint: no backend separate from Supabase. The Node BFF must be removed from the runtime path in the rebuild, replaced by direct Supabase access and Supabase Edge Functions.

---

## 14. External Integrations

| Integration | Direction | Current use | Risk / note |
|---|---|---|---|
| Supabase Auth | outbound from browser | sign-in/up/recovery/session | Must remain the only auth provider |
| Supabase PostgREST | via Node BFF today | all data CRUD | Target: direct with RLS |
| Supabase Storage | signed URLs via API | attachments | Target: direct/Edge-assisted |
| AlAdhan API | outbound | live prayer times | External availability/privacy; local Adhan fallback exists |
| SARH licensing | outbound from API | optional linked access | Must move to Edge Function if retained |
| Payment providers | none | subscriptions are manual | Do not add payment integration; no financial section |

No other external integrations were found.

---

## 15. Empty vs Populated State Analysis

### 15.1 Empty state (authenticated, no journey)

Evidence: `docs/MIHWAR-DEDICATED-EXECUTION/evidence/design-research/current/`

- Desktop and mobile show the account bar first.
- Journey is replaced by a journey-creation gate.
- Activities is gated by journey creation.
- Paths, Notes, Organizer, Settings render the same generic module hero and empty record state.
- Settings repeats “الإعدادات” three times.
- Organizer's finance tabs sit below the fold; mobile nav is crowded.
- The visual background is a scenic journey image behind module cards, which weakens readability.

### 15.2 Populated state (journey + one task)

Evidence: `docs/MIHWAR-DEDICATED-EXECUTION/evidence/design-research/populated/`

- Journey `رحلة التصميم` and task `مراجعة خطة التصميم` exist.
- Activities shows progress UI and the saved task.
- Paths shows the same module framing with populated controls but no meaningful goal narrative.
- Notes still shows “لا توجد سجلات محفوظة بعد” — **notes were not populated**.
- Organizer still shows empty purchases/subscriptions/reports — **not populated**.
- Settings unchanged.
- Mobile organizer shows the three finance tabs plus date controls below daily summaries; the primary action is visually detached.
- Account bar and “local preview” messaging remain prominent.

### 15.3 Difference summary

| Surface | Empty | Populated | Meaning |
|---|---|---|---|
| Journey | creation gate | journey + progress | Real state transition verified |
| Activities | journey gate | task/progress | Real state transition verified |
| Paths | generic empty | generic populated shell | Goal content not deeply verified |
| Notes | generic empty | still empty | Populated state **not verified** |
| Organizer | empty finance hub | still empty | Populated state **not verified** |
| Settings | settings | settings | Same |
| Auth | welcome/sign-in | n/a | Separate gate |

Do not claim that all modules were tested with realistic populated data. They were not.

---

## 16. UX and Design Problems (current)

1. **Generic module template everywhere.** Paths, Notes, Organizer, Settings share the same hero, account bar, headings, and card stack. Each domain lacks its own interaction model.
2. **Account chrome dominates.** The signed-in account bar consumes the top of every non-Journey screen.
3. **Scenic background behind dense cards.** Readability and hierarchy suffer.
4. **Mobile navigation crowding.** Six destinations at 390px with long Arabic labels; organizer label is especially long.
5. **Desktop/mobile label mismatch.** Same routes, different names.
6. **Disabled top actions remain visible.** Search/voice/add look available but are disabled in server mode.
7. **Duplicate headings.** Settings repeats its title; module pages repeat section names.
8. **Finance framing conflicts with product scope.** Organizer reads as an accounting hub.
9. **No distinctive empty states.** Users see database empty messages, not onboarding.
10. **No coherent state system.** Loading, error, success, offline, and trial-expired states are inconsistent.
11. **Journaling is a record table.** No daily writing ritual, prompts, media canvas, timeline, or memories.
12. **Goals are records, not outcomes.** No strong “why”, milestones, pace, review, or next action.
13. **Habits and tasks compete.** Activities lacks a clear mode switch and hierarchy.
14. **Subscriptions lack a calm renewal horizon.** Renewal is manual but the UI does not make that trustworthy.
15. **Purchases are date/expense-shaped.** Not a fast, visual, shared shopping list.
16. **Auth is a plain centered form.** It does not express Mihwar's identity or premium quality.
17. **Journey and module worlds feel like two products.** The rebuild must unify the shell without touching Journey.

---

## 17. Reference Research (principles only; no identity copying)

The owner's reference folder `/Volumes/SSD1/ui` contains 11 PNGs and 9 MP4s, with no runnable HTML/CSS project. It was used for principles only: Arabic RTL finance app “نظامي”, quiet progress, glassy dashboard, task board, glassy navigation. No product features or visual identity were copied.

### 17.1 Habits — Habit Tracker, HabitKit, Streaks

**What is excellent**

- One-glance today view: which habits are done, which remain.
- Streaks and success rate create motivation without overwhelming.
- Visual grids/heatmaps make consistency tangible.
- Fast check-off with immediate feedback.
- Clear cadence: daily, specific weekdays, times per week.

**Page organization**

- Today's habits first; history/statistics second; individual habit detail third.
- Habit detail: identity, schedule, streak, completion history, notes.

**Create/edit**

- Short form: name, icon/color, cadence, reminder, start date.
- Preview of the streak/grid before saving.

**Daily interaction**

- Large tap targets, one-tap completion, undo.
- Missed-day handling without shame; “skip” vs “fail” distinction.

**Statistics**

- Streak, best streak, completion percentage, calendar grid, trend.
- Progress should answer “am I becoming consistent?” not just “how many checkboxes?”.

**Phone experience**

- Bottom-anchored actions, thumb-friendly check targets, compact grids.

**Useful Mihwar ideas**

- Habit identity + cadence + today's check-off + streak/heatmap + gentle recovery.
- Do not copy HabitKit's exact visual style.

### 17.2 Tasks — Todoist, TickTick, Sunsama

**What is excellent**

- Frictionless capture; keyboard-first quick add.
- Today/Upcoming views with a clear “what now” focus.
- Projects/areas, labels, priorities, recurrence, subtasks.
- Completion feedback and rescheduling.
- Sunsama's deliberate daily planning ritual and shutdown.

**Page organization**

- Inbox/capture → Today → Upcoming → Projects → Review.
- Task detail is a focused panel, not a full-page detour.

**Create/edit**

- Natural-language date parsing is expected by power users; at minimum fast date/priority controls.
- Subtasks and notes inline.

**Daily interaction**

- Plan the day, work the list, reschedule leftovers, close the day.
- Avoid burying today's tasks under statistics.

**Statistics**

- Completion trends, workload by project, overdue count; secondary to the list.

**Phone experience**

- Quick add floating action, swipe complete/reschedule, bottom sheet detail.

**Useful Mihwar ideas**

- Separate Tasks from Habits visually and interactionally.
- Today-first hierarchy, quick capture, project/area grouping, reschedule instead of shame.
- Keep Journey's daily path intact and do not duplicate it.

### 17.3 Subscriptions — Bobby and specialized trackers

**What is excellent**

- Upcoming renewal horizon sorted by date.
- Monthly/yearly spend summary without accounting complexity.
- Clear status: active, paused, canceled, trial.
- Reminder before renewal; cancellation instructions/notes.
- Currency and billing cycle clarity.

**Page organization**

- Upcoming renewals → all subscriptions → summary.
- Detail: service, amount, cycle, next renewal, payment method label (not integration), notes, history.

**Create/edit**

- Service name, icon/color, amount, currency, cycle, start/next date, reminder, status.

**Daily interaction**

- Mostly read-only until renewal; manual “record renewal” is explicit.
- No fake bank/payment connection.

**Statistics**

- Monthly equivalent, yearly projection, category breakdown; keep it secondary and clearly derived.

**Phone experience**

- Timeline cards with days-until-renewal; swipe actions for pause/cancel.

**Useful Mihwar ideas**

- “Renewal horizon” as the hero; manual renewal clearly labeled; no payment-provider claims.
- Do not add a financial section; cost is contextual to subscriptions, not a finance hub.

### 17.4 Purchases — AnyList, Bring!

**What is excellent**

- Shared, live lists with instant sync.
- Categories/aisles and visual item recognition.
- Fast check-off while shopping; already-in-cart state.
- Quantities, notes, recipes/offers (Bring!).
- Notifications and multi-device continuity.

**Page organization**

- Lists → list detail → quick add → checked items.
- Completed items collapse, not disappear immediately.

**Create/edit**

- Item name, quantity, category, note; add multiple quickly.
- List sharing/invitations.

**Daily interaction**

- One-handed check-off, large targets, offline tolerance, undo.
- “Who added it” and “who checked it” only if sharing exists.

**Statistics**

- Minimal; purchase history is secondary. Avoid expense/accounting framing.

**Phone experience**

- Sticky quick-add, category sections, bottom-sheet item editor.

**Useful Mihwar ideas**

- Turn purchases into fast lists, not a date-based expense log.
- Category grouping, check-off, quantities, clear completed section.
- Do **not** invent household sharing without approval; the current schema has no sharing model.

### 17.5 Big Goals — Strides and goal trackers

**What is excellent**

- Multiple tracker types (habit, target, average, project) and combined reports.
- Pace line: are you ahead/behind to hit the target date?
- Milestones and progress percentage.
- Daily goals filtered by schedule.
- Templates and areas of life.

**Page organization**

- Goal list with progress → goal detail (why, target, milestones, pace, history) → review.
- Separate “today's actions” from long-term progress.

**Create/edit**

- Outcome, why, target date, metric/unit, starting value, milestones, cadence.

**Daily interaction**

- Log progress or complete next milestone; keep the next action obvious.

**Statistics**

- Pace, projected completion, consistency, milestone completion.

**Phone experience**

- Progress ring/bar, next milestone card, quick log.

**Useful Mihwar ideas**

- Goal detail should tell a story: why → target → pace → milestones → next action.
- Use the existing paths/stations/milestones data; do not invent a new goal engine.

### 17.6 Journaling — Day One, Notion

**What is excellent (Day One)**

- Multiple journals, daily entries, photos/video/audio.
- “On This Day” memories.
- Prompts and reminders.
- Calendar/timeline views.
- Privacy and data ownership.

**What is excellent (Notion)**

- Journal databases with calendar/monthly/weekly views.
- Mood/tags, templates, composable blocks.
- Flexible but easy to over-engineer.

**Page organization**

- Today's entry → timeline/calendar → memories → journal settings.
- Entry detail is a writing canvas, not a table row.

**Create/edit**

- Title/date, body, mood, tags, media, links to goals/projects.
- Prompts as optional starting points.

**Daily interaction**

- A low-friction daily writing ritual; autosave; reminder.
- Review past entries without leaving the journal.

**Statistics**

- Writing streak, entries per month, mood trends; subtle, not gamified heavily.

**Phone experience**

- Full-screen composer, camera/audio access, timeline scroll.

**Useful Mihwar ideas**

- A daily journal canvas on top of the existing notes model.
- Calendar/timeline and “On This Day” using existing dates.
- Prompts and mood only if they fit existing fields or are approved additive changes.

### 17.7 Auth — Linear, Superhuman, premium identity apps

**What is excellent**

- Linear: clean gateway, Google, email login link or code, passkeys, SSO, login restrictions, all-session sign-out.
- Superhuman: premium, gated onboarding, strong perceived quality, Google/Microsoft auth.
- Best-in-class auth feels like the product's front door, not a generic form.

**Page organization**

- Brand/story panel + focused auth panel.
- One primary method, secondary methods clearly separated.
- Verification/recovery use the same visual language.

**Create/edit**

- Minimal fields, inline validation, clear password requirements, show/hide password.
- Clear terms/privacy links.

**Daily interaction**

- Fast return sign-in, remembered session, graceful expired-session recovery.

**Phone experience**

- Single column, large targets, no horizontal split; brand reduced but present.

**Useful Mihwar ideas**

- Split-screen Arabic RTL auth: journey/identity story on one side, focused form on the other.
- Preserve all existing auth methods and security; do not add passkeys/SSO without approval.
- Premium motion and typography, reduced-motion support, accessible errors.

---

## 18. Conflicts Requiring an Owner Decision

### D1. Six visible tabs vs seven required product areas

Current: Journey, Activities, Paths/Goals, Notes, Organizer, Settings.

Required: habits, tasks, subscriptions, purchases, big goals, journaling, signup/sign-in.

Possible resolutions:

- **Option A (recommended, no nav change):** keep the six visible destinations exactly. Activities becomes a clear two-mode section (Tasks / Habits). Organizer becomes Purchases + Subscriptions only. Paths remains Big Goals. Notes becomes Journaling. Settings remains a utility. Auth remains a gate.
- **Option B (nav change):** add or split tabs to reach seven product sections. This violates the current “do not add/remove/reorder tabs” rule unless explicitly approved.
- **Option C (hybrid):** keep six tabs but rename/re-scope Organizer and Activities. Renaming also requires approval.

**APPROVED (2026-12-05): Option A.** Keep the six visible destinations exactly. Activities has two independent peer modes (Tasks / Habits). Organizer has two independent peer modes (Purchases / Subscriptions). No tab is added, removed, renamed, or reordered.

### D2. “لا تضف قسماً مالياً” vs the existing Organizer finance hub

Current Organizer exposes `المشتريات`, `الاشتراكات`, `التقارير`, and hidden accounting tables (accounts, categories, budgets, limits, transactions).

Options:

- **Option A (recommended):** user-visible Organizer contains only Purchases and Subscriptions. Reports and financial framing are removed from the visible product. Accounting tables remain in the database untouched but unused.
- **Option B:** keep Reports as a secondary view. This risks violating “no financial section”.
- **Option C:** keep the current three-tab hub unchanged. This contradicts the required scope.

**APPROVED (2026-12-05): Option A.** Hide Reports and all financial/accounting framing from the UI. Do not delete, rename, migrate, or alter any table, row, relation, policy, or audit entry. Do not expose accounting tables through new UI.

### D3. Settings and auth are not in the seven-section list

- Settings is required infrastructure and must remain available as a utility, not marketed as a product section.
- Auth is a gate, not a tab.

**Proposed:** retain both; no tab change.

### D4. Journey exemption vs shared shell changes

The topbar, notice, auth root, and mobile nav are shared with Journey. A redesign of the shell could alter Journey.

**Proposed:** keep Journey markup/CSS/behavior byte-identical; scope all new design tokens and module styles under a non-Journey root class. Any shared-shell change requires explicit approval and visual diff evidence for Journey.

### D5. Manual subscriptions vs expectations

Subscriptions have no payment-provider integration and renewals are recorded manually.

**Proposed:** keep manual renewal explicit; do not add payment integration or a financial dashboard.

### D6. Trial duration

Effective trial is **48 hours**. Any UI copy, onboarding, or test must use 48 hours, not 72.

---

## 19. Risks and Unverified Items

| Risk | Severity | Mitigation |
|---|---|---|
| Direct PostgREST access after trial expiry is blocked by `current_user_id()` | High | Write RLS integration tests for expired-trial read behavior before cutover; decide read-only policy with owner |
| Some tables may rely on BFF checks rather than RLS | High | Audit every table/policy; add tests for cross-user isolation |
| RLS recursion or missing policies under direct client | High | Run local Supabase RLS suite; test all resources |
| Service-role key accidentally exposed in frontend | Critical | Never ship service-role key; Edge Functions only; secret scan |
| Journey regression during shell/design work | High | Isolate styles; pixel/behavior diffs for Journey; no Journey edits |
| Legacy and server modes coexist | Medium | One authenticated path; feature-flag/retire legacy screens |
| Tab/scope conflict unresolved | High | Owner decision before Phase B |
| Finance tables/Reports removal perceived as data loss | Medium | Hide UI only; no deletion; document data retained |
| Auth regression (PKCE, verification, recovery) | High | Preserve flows; E2E auth tests; no custom crypto |
| Attachment checksum/finalize logic lost in direct storage | Medium | Edge Function for finalize/delete; test MIME/size/path ownership |
| Vite migration breaks static file loading | Medium | Keep `index.html` entry; incremental module migration; build/test evidence |
| Large datasets performance | Medium | Pagination, indexes, query plans, virtualized lists if needed |
| Unverified notes/organizer populated states | Medium | Create realistic fixtures in Phase B test environment |
| AlAdhan outage | Low | Keep local Adhan fallback |
| SARH linked mode | Medium | Edge Function parity tests or explicitly out of first cutover |
| build-output regeneration | Low | Treat as generated; don't commit |

---

## 20. Evidence Index

### 20.1 Screenshots (existing, same-day)

Base: `docs/MIHWAR-DEDICATED-EXECUTION/evidence/design-research/`

- `current/1440x900-day.png`
- `current/1440x900-activities.png`
- `current/1440x900-paths.png`
- `current/1440x900-notes.png`
- `current/1440x900-organizer.png`
- `current/1440x900-settings.png`
- `current/768x1024-day.png`
- `current/768x1024-organizer.png`
- `current/768x1024-settings.png`
- `current/390x844-all-six.png`
- `current/390x844-day.png`
- `populated/1440x900-activities-populated.png`
- `populated/1440x900-paths-populated.png`
- `populated/1440x900-notes-populated.png`
- `populated/1440x900-organizer-populated.png`
- `populated/1440x900-settings-populated.png`
- `populated/1440x900-organizer-tabs.png`
- `populated/390x844-*` equivalents
- `populated/390x844-organizer-tabs.png`

### 20.2 Code evidence

- Shell and nav: `index.html`
- Legacy routing/actions: `app.js`
- Auth/session: `frontend/auth.js`
- API client/upload: `frontend/api-client.js`
- Authenticated tasks/habits: `frontend/task-slice.js`
- Module records/finance/live path: `frontend/module-records.js`
- BFF resources: `api/_lib/mihwar-data.js`
- Identity/access: `api/_lib/identity.js`
- Attachments: `api/_lib/mihwar-attachments.js`
- Schema/RLS: `supabase/migrations/*`
- Build: `scripts/prepare-static-assets.cjs`, `vercel.json`
- Tests: `*.test.cjs`, `api/*.test.cjs`, `frontend/*.test.cjs`, `scripts/*.test.cjs`

### 20.3 Runtime evidence

- Isolated harness health: `{"ok":true,"project":"mihwer-isolated-test"}` on port 4191.
- Tests: 431 total, 417 pass, 14 skipped, 0 fail.
- Only recorded request error during screenshot capture: `http 404 /favicon.ico`.

---

## 21. Phase A Conclusion

The real product is larger and more capable than its current interface suggests. The data model, RLS, auth, storage, and tests provide a strong foundation. The main problems are architectural and experiential:

- a custom BFF that blocks the required Supabase-only direction,
- a dual legacy/server frontend that produces dead actions and generic screens,
- a six-tab information architecture that does not match the seven required product areas,
- an Organizer finance framing that conflicts with “no financial section”,
- and a uniform module template that prevents each product area from expressing its own interaction model.

No implementation should begin until the owner resolves D1 and D2 and approves the plan in `docs/MIHWAR-DESIGN-PLAN.md`.
