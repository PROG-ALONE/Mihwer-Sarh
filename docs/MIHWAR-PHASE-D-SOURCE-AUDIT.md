# MIHWAR — Phase D Source Audit (المرحلة 0)

Date: 2026-12-05  
Branch: `work/mihwar-completion`  
Repository: `/Volumes/SSD1/sarh-site (1)/Mihwer-Sarh`  
Status: audit and plan only. No product source, data, database, migration, dependency, commit,
push, Vercel setting, or deployment was changed.

## 0. Conclusion in one paragraph

The interface the owner wants is the **local preview** of the original static application:
`index.html` + `app.js` + `paths-lab.js` + `habit-ui.js` + `living.js` + the original CSS.
It is not the newer server-facing interface in `frontend/task-slice.js` and
`frontend/module-records.js`. The preview looks right because development mode disables the
server modules and feeds the original views from in-memory demo data. The correct completion
path is therefore **not** to publish the preview as-is. It is to make the original views accept
real Supabase records through an adapter, while keeping the existing server modules for
authentication, access control, writes, and RLS. Journey remains exempt.

## 1. Evidence and baseline

| Item | Result |
| --- | --- |
| Backup before any cleanup | `/Volumes/SSD1/Mihwar-Backups/Mihwer-Sarh_2026-12-05_pre-cleanup.tar.gz` |
| Backup SHA-256 | `5c0f9734be690e0d1d0f467328b63835566c350d18cadb0719236e0471e24aa0` |
| Git refs bundle | `/Volumes/SSD1/Mihwar-Backups/Mihwer-Sarh_2026-12-05_all-refs.bundle` |
| Git bundle SHA-256 | `af8c8f34962724f79b2007b272c7cb1af1d16625fa17ae7eadcb75a6867f02e0` |
| Working-tree status snapshot | `/Volumes/SSD1/Mihwar-Backups/Mihwer-Sarh_2026-12-05_git-status.txt` (138 entries) |
| Existing test suite | 431 tests, 417 pass, 14 skipped, 0 fail |
| TypeScript typecheck | clean (`tsc --noEmit`) |
| Vercel build (`npm run build`) | successful; `build-output/` regenerated at 18:17 |
| Vite build (`npm run build:new`) | successful; `dist/` regenerated at 18:17 |
| Local Supabase | running at `127.0.0.1:54341`; applied migrations end at `20261201100000` |
| Local personal server | `127.0.0.1:4190` responds 200; `/api/v1/auth-config` returns JSON |
| Vite dev server | not running (`4192` closed) |

The current worktree is large and dirty: 53 modified tracked files plus untracked Phase B,
documentation, migration, and test files. Nothing may be deleted or reorganised until the
dependency stage below.

## 2. The seven required answers

### Q1. What makes the local preview show the desired interface?

Three gates, in order:

1. `frontend/development-mode.js:17-31` enables development mode when the page is opened as
   `file://.../index.html`, or over loopback HTTP with exactly one `?mihwar-development=1`.
2. `frontend/auth.js:9-13` detects development mode and returns before creating the auth
   controller.
3. `frontend/task-slice.js:4` returns before exporting `MihwarTaskSlice`.

Because `window.MihwarTaskSlice` is absent, `app.js:244-247` computes
`serverScreen = false`. The preview branch at `app.js:297-304` then renders
`journey()`, `activitiesView()`, `organizerView()`, `documentView()`, or `pathsView()`.

In short: **the preview is the original application running without the server layer**.

### Q2. Which files draw that interface?

Entry and shell:

- `index.html:9-19` loads the eleven original stylesheets, including `style.css`,
  `living.css`, `paths-lab.css`, `organizer.css`, `journey-world.css`,
  `immersive-journey.css`, `tracker-theme.css`, and `mihwar-app.css`.
- `index.html:7-56` loads the original and server scripts in order.
- `index.html:61-86` defines the six destinations and the mobile navigation.

View-producing files:

| Area | File and function |
| --- | --- |
| Shell, routing, Journey, Notes | `app.js:170` `journey()`, `app.js:219` `documentView()`, `app.js:243` `render()` |
| Activities preview | `paths-lab.js:221` `activitiesView()` |
| Habits preview | `habit-ui.js:50` `recurringSection()` |
| Journey state and scenery | `living.js:228` `livingState()`, `living.js:787` `scenery()` |
| Heatmap and trackers | `progress-heatmap.js:48` `build()`, `:139` `renderWeek()`, `:179` `renderHabitTracker()` |
| Organizer preview | `organizer.js:82` `organizerView()` |
| Visual styling | `style.css`, `tracker-theme.css`, `mihwar-app.css`, `paths-lab.css`, `organizer.css`, `immersive-journey.css` |

Server-facing styling exists in `auth.css`, `tracker-theme.css`, and `mihwar-app.css` under
`.module-product`, `.mihwar-auth-*`, and `[data-backend-*]` selectors.

### Q3. Which files provide the real functions?

| Capability | Real implementation |
| --- | --- |
| Auth and session | `frontend/auth.js`, `api/v1/auth-config.js` |
| API transport | `frontend/api-client.js` |
| Access and trial | `api/v1/access.js`, `api/_lib/access.js`, `api/_lib/identity.js` |
| Tasks | `frontend/task-repository.js` |
| Habits, revisions, records, events | `frontend/day-sources.js` |
| Other records and finance data | `frontend/module-records.js` |
| Server Activities/Journey view | `frontend/task-slice.js:749` `render()`, `:847` `renderModulePage()` |
| Daily summary, worship, prayer | `frontend/daily-summary.js`, `frontend/daily-worship.js`, `frontend/daily-live-prayer.js` |
| Backend routes | `api/v1/[resource].js`, `api/v1/access.js`, `api/v1/attachments.js` |
| Schema and RLS | `supabase/migrations/`, `supabase/tests/` |

The real functions are present and tested, but the **visual layer they render is not the
preview design**. That is the main gap.

### Q4. Is the preview UI connected to the old or the new system?

It is connected to **neither a live old backend nor the new Supabase system**. It is connected
to in-memory demo state:

- `living.js:220-233` creates four demo stations and their tasks.
- `paths-lab.js:127` starts with `extendedTasks = []`.
- `habit-ui.js:2` starts with `recurringHabits = []`.
- `organizer.js:35` starts with empty purchases and subscriptions.
- `living.js:228` is the only state source used by `activitiesView()`.

The demo state is not saved to Supabase. Only language and theme persist locally through
`frontend/development-mode.js:52-59`; daily reflections persist in `localStorage` through
`paths-lab.js:79-99`.

The preview must not be published as the final application: on HTTPS it would either show the
auth/server interface or, if forced, would show unsaved demo data. Both violate the brief.

### Q5. Can the same interface run through Vite/Vercel without losing its appearance?

The **files can be bundled**, but the **same preview appearance is not currently served**:

- `scripts/prepare-static-assets.cjs:8-55` copies every original UI file, including
  `app.js`, `paths-lab.js`, `habit-ui.js`, `progress-heatmap.js`, and all CSS.
- `build-output/` is the Vercel output (`vercel.json:3`). It was stale before this audit
  (`index.html` 15:29 vs 16:53) and was regenerated successfully by `npm run build`; the
  source-to-artifact timestamp mismatch is therefore closed, but any future deployment must
  rebuild rather than reuse the folder.
- `vite.config.mts:27` injects `src/main.ts`; that file only mounts the Phase B banner when
  `?mihwar_new=1` (`src/bootstrap.ts:7-12`), so it does not create the preview either.
- On a hosted HTTPS URL, development mode is false (`frontend/development-mode.js:24-30`), so
  `task-slice.js` loads and `app.js:247` selects the server interface.

Therefore: **Vite/Vercel can serve the files, but not the requested design until the original
views are wired to server data.** That is the central implementation stage.

### Q6. What is the difference between preview data and real data?

| Concept | Preview | Real server |
| --- | --- | --- |
| Tasks | Four fixed demo stations/tasks from `living.js:220-233` | `tasks` rows mapped by `frontend/task-repository.js:36-63` |
| Task completion | `status: done/pending` in memory | `status: active/completed/paused/archived`; no `completed_at` column |
| Habits | Empty in-memory recurring habits | `habits`, `habit-revisions`, `habit-records` loaded by `day-sources.js:186-244` |
| Habit statuses | Demo/station habits only | `completed/partial/skipped`; `skipped` excluded and `partial` shown as incomplete in the heatmap (`day-sources.js:217-221`) |
| Extended tasks | In-memory array, empty on load | Not a separate table; subtasks and task dates are the source |
| Purchases/subscriptions | In-memory `organizerState` | `shopping-*` and `subscription-*` records through `module-records.js` |
| Identity/access | None; preview notice only | Supabase session, 48-hour trial, RLS, `trial_active/trial_expired` |
| Persistence | Page memory, plus `localStorage` display/reflection | Supabase with RLS and versioned writes |

Truthfulness constraints for the redesign:

- Do not show a completion timestamp for tasks; only current status is available.
- Do not treat `skipped` habit days or unrecorded days as failures.
- Do not present demo extended tasks as real records.
- Do not mix prayer/worship records into task completion percentages.

### Q7. Are there duplicate copies of the same screen or function?

Yes. There are four overlapping layers:

| Layer | Location | Role | Risk |
| --- | --- | --- | --- |
| Original preview UI | `app.js`, `living.js`, `paths-lab.js`, `habit-ui.js`, `organizer.js`, root CSS | The requested visual design | Demo data only |
| Server UI | `frontend/task-slice.js`, `frontend/module-records.js`, `tracker-theme.css`, `mihwar-app.css` | Auth, RLS, real writes, real reads | Different design |
| Phase B scaffold | `src/`, `vite.config.mts`, `?mihwar_new=1` | Tooling proof, banner only | Not an app screen |
| Build snapshots | `build-output/`, `dist/`, `public/index.html` | Deployment artefacts / stale copies | Confusion about which version is live |

Additional duplicates:

- `public/index.html` is a stale snapshot and is excluded from builds (`publicDir: false`).
- `build-output/` and `dist/` are generated and currently untracked.
- Both `frontend/task-slice.js` and `app.js` can render Activities; only one is active per URL.

No file will be deleted until the dependency stage proves which layer is canonical.

## 3. Additional findings that affect completion

1. **Local access timing failure is an environment gap, not yet a code gap.**
   `frontend/task-slice.js:193` requires `access.server_now` and `:210` reads
   `access.managed_by`. The migration that supplies `server_now` is
   `supabase/migrations/202612020001_trial_48_hours.sql`, which is untracked and **not applied**
   to the local stack: `supabase migration list` stops at `20261201100000`.
   Do not patch product code to hide this. Apply the migration to the isolated local stack only
   after separate approval, then re-test the real contract.
2. **The Vercel output was stale before this audit.** `build-output/index.html` predated the
   current `index.html`; it has now been regenerated successfully. Deployment must still run
   the build command so the artefact always matches the source.
3. **Deployment is deliberately disabled for this branch.** `vercel.json:5-7` disables
   deployment for `work/mihwar-completion`.
4. **The worktree is not committed.** The requested GitHub/Vercel stages cannot be represented
   by a commit hash yet.
5. **D2 is respected in the server Organizer page.** It renders `finance` only, while the
   preview Organizer shows purchases/subscriptions without financial/accounting framing.

## 4. Staged completion plan

Each stage stops for approval where the brief or governance requires it.

### D0 — Audit and backup (complete)

- Seven questions answered above.
- Source and refs backed up with checksums.
- Baseline tests and typecheck recorded.
- No cleanup, migration, commit, or deployment.

### D1 — Canonical visual shell and real-data adapter (next, approval required)

Goal: the original preview views become the only product UI, fed by real records.

1. Introduce a read-only `activities` view model built from
   `state.tasks`, `trackerSources.data.heatmapHabits`, and selected-day sources.
2. Change `paths-lab.js` and `habit-ui.js` to accept that model, with the current demo state
   retained only behind development mode.
3. Keep `frontend/task-slice.js` as the auth/access/data controller; do not duplicate writes.
4. Keep Journey rendering and interactions untouched; only wire its existing view to server
   records where already supported.
5. Verify the hosted/Vite path shows the same shell, with no `file://` dependency and no demo
   records.
6. Keep the six tabs, two Activities modes, two Organizer modes, and all existing functions.

Acceptance: a logged-in preview build shows the requested mountain/shell design; Activities
lists real task and habit records; a new record appears after reload; write actions remain
disabled when access is read-only.

### D2 — Tasks and Habits redesign

Implement the approved interaction model against real fields only. Preserve all 30 functions
listed in `docs/MIHWAR-PHASE-C-ACTIVITIES-PROPOSAL.md`. No new tables unless separately
approved. Do not infer completion times or count skipped/unrecorded days as failures.

### D3 — Remaining sections

Bring Paths, Notes, Organizer, and Settings to the same visual language through real records,
without adding tabs or financial framing. Journey remains exempt.

### D4 — Cleanup (after dependency proof)

- Inventory every candidate duplicate and its references.
- Move, do not delete, anything not proven dead.
- Remove stale snapshots only after the build no longer reads them.
- Re-run tests after each cleanup group.
- Produce before/after inventory.

### D5 — Verification

Mandatory: unit/integration tests, typecheck, production build, served-app browser test,
Supabase auth/RLS read/write test on the isolated stack, reload persistence, read-only trial
test, six-tab navigation, Journey regression check, and mobile/desktop visual checks.
Report actual versus not-run items.

### D6 — GitHub

Commit on a development branch with the existing work preserved; no merge to `main` before
review and approval; push only after approval.

### D7 — Vercel Preview

Connect the repository, build from the current source, deploy a **Preview** deployment only.
No Production deployment and no Production Supabase changes without separate approval.

### D8 — Final report

The 15 required items: commit hashes, preview link, build output, test results, cleanup
inventory, database/RLS evidence, known limits, and explicit not-tested items.

## 5. Approval gates

The following require explicit approval before action:

- applying any migration, including the local trial migration;
- changing any real data or Production Supabase setting;
- committing, pushing, merging to `main`, or opening a pull request;
- enabling or performing any Vercel deployment, especially Production;
- deleting files rather than moving them;
- adding any dependency beyond the approved set.

## 6. Current recommendation

Proceed with **D1 only**, using the existing real repositories and no new dependencies. The
first measurable milestone is a served build that keeps the preview shell and shows real
Supabase task/habit records after login. Do not start the visual redesign (D2) until D1 passes
its acceptance checks, and do not touch Journey.
