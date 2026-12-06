# Architecture & Code Audit — Mihwer-only Dedicated Execution (Agent 1)

**Date:** 2026-12-05  
**Scope:** `/Volumes/SSD1/sarh-site (1)/Mihwer-Sarh` only. No other project was opened or read for action.  
**Mode:** Read-only. No source, SQL, config, test, `.env`, Git, migration, deploy, or external-network action was taken. The report path was **absent** before this write and is the only file created.  
**Legend:** `[V]` verified in this pass (file inspection, diff, or read-only command). `[D]` documented claim from earlier reports/evidence, not re-executed here.

## 0. Snapshot and preservation

- `[V]` Git: branch `work/mihwar-completion`, HEAD `14b3aa7`; **52 modified** files present and preserved. Untracked count drifted upward during the session (262 → 266 with `--untracked-files=all`) because sibling agents were writing their own reports; no file was removed or reset. Ignored artifacts (`.vercel/`, `public/`, `node_modules/`, profiles, media) were left untouched.
- `[V]` Read-only checks run: `npm run check:backend` (all `node --check` targets pass), `git diff --check` (clean). Node `v25.2.1`.
- `[V]` No `npm run build`, `npm test`, pgTAP, server start, or HTTP call was performed by this audit.

## 1. Architecture map

| Layer | Files / lines | Verified role |
|---|---|---|
| SPA shell | `index.html:1-90` | Arabic RTL shell; 10 stylesheets, ~35 `defer` scripts; auth mount at `:76`; no manifest/SW tags. |
| Dual-mode controller | `app.js:243-308` | Chooses prototype vs server rendering via `window.MihwarTaskSlice` (`serverScreen` at `:247`). Prototype modules: `living.js`, `paths-lab.js`, `organizer.js`, `habit-ui.js`, `immersive-journey.js`, `progress-*.js`, `celestial.js`. |
| Server-backed UI | `frontend/auth.js:20-44,245-255,640-675`; `frontend/api-client.js:33-143,145-241`; `frontend/task-slice.js:9,180-227,346-?,749-?,871-?`; `frontend/module-records.js:100-?` (36 definitions) | Supabase Auth + PKCE/session, Bearer API client with 12s timeout and GET retry on 502/503/504, trial/read-only state, typed module CRUD/forms. |
| API entry points | `api/v1/[resource].js:6-19`; `api/v1/access.js:6-19`; `api/v1/attachments.js:6-18`; `api/v1/auth-config.js:3-38` | Vercel Node functions. Generic resource route derives `resource` from query or last URL segment; three dedicated routes. |
| API domain logic | `api/_lib/mihwar-data.js:5-59,144-432`; `api/_lib/identity.js:18-181,215-282`; `api/_lib/access.js:69-196`; `api/_lib/mihwar-attachments.js:483-523` | 44 allow-listed resources, owner scoping, versions/cursors, identity verification, access/admin actions, attachment prepare/finalize/abort/download. |
| Data / security | `supabase/migrations/20261120210000_mihwar_core.sql:725-760,846-857`; `20261121230000_habit_record_validation.sql`; `202612010002_sarh_linked_access.sql`; `202612020001_trial_48_hours.sql`; 14 pgTAP files under `supabase/tests/` | Schema, RLS, `notification_outbox`, `audit_events`, `idempotency_keys`, habit RPCs, SARH link sync, 48h trial. |
| Build & serving | `scripts/prepare-static-assets.cjs:10-60,68-121`; `vercel.json:2-13`; `scripts/local-personal-server.cjs:16-19,103-147` | `npm run build` copies whitelisted sources into `build-output/` and bundles Supabase UMD + Adhan into `vendor/`. Local personal server serves `build-output/` plus the API lib handlers on `127.0.0.1:4190`. Deploy is disabled for `work/mihwar-completion` (`vercel.json:5-8`). |

## 2. Verified facts vs documented claims

- `[V]` **The prior "disabled buttons in account mode" observation is confirmed in code:** `app.js:264` sets `control.disabled = serverScreen` for every `.top-actions button`; the notice is also hidden at `:265`; click handlers still exist at `app.js:540-542` but cannot fire on server screens.
- `[V]` **"Missing resource functions" is mostly an alias, not a backend gap:** frontend keys `journey-paths` and `station-tasks` map to backend resources `paths` and `tasks` in `frontend/module-records.js:150,170`; all other frontend resource names resolve to the 44 entries in `api/_lib/mihwar-data.js:5-59`.
- `[V]` **Identity split exists:** `api/_lib/identity.js:90-92` delegates to `SarhIdentityProvider` (`:18-79`) only when `MIHWAR_SARH_MODE === "linked"`; independent mode verifies Supabase Auth and access status at `:93-181`. Profile lookup uses table `mihwer_users` at `:265`.
- `[V]` **`auth-config` response shapes differ:** hosted function returns five fields including `sarhAccountOrigin` (`api/v1/auth-config.js:31-38`) and is consumed at `frontend/task-slice.js:216`; local personal server returns only four fields (`scripts/local-personal-server.cjs:126-131`, hardcoded `emailAuthEnabled: true`, `phoneAuthEnabled: false`).
- `[V]` **PWA is not implemented in source:** no manifest link, service worker file/registration, IndexedDB outbox, or Notification permission code in `index.html`, `app.js`, `living.js`, `frontend/`, `api/`, or `scripts/`; the only `webmanifest` string is a MIME entry at `scripts/local-personal-server.cjs:30`.
- `[D]` Earlier acceptance evidence records auth-config 200, login/session/journey creation, and RLS behavioral isolation (`docs/COMPREHENSIVE-FULL-SYSTEM-CLOSURE/acceptance-evidence/auth-results.json`, `rls-results.json`; `FINAL-READINESS.md` still says `NOT_READY_BLOCKED`). These artifacts were read, not re-run.
- `[D]` `MIHWAR-API-CONTRACTS.md` is partly aspirational: it explicitly says proposed REST/RPC names do not imply existence (`:20,96`) and describes an offline/PWA section (`:190-195`) with no implementation.

## 3. Critical gaps

### G1 — `build-output/` is stale and is what the personal server actually serves `[V]`
`scripts/local-personal-server.cjs:19` serves `build-output/`. File comparison against current sources shows differences in **8 files**:

| File | Impact of staleness |
|---|---|
| `auth.css` (26 changed lines), `frontend/auth.js` (93) | Missing English account-bar translation, auth-offset observers, and invalid refresh-token handling added in source (2026-12-01 23:56). |
| `frontend/task-slice.js` (116) | Missing 48h (not 72h) trial text, trial read-only state/form, and SARH-account-origin link added in source; see source `:79-83,118-122,180-227`. |
| `frontend/module-records.js` (31) | Build output still shows write/delete/upload controls when trial has expired; source adds `ctx.readOnly` guards at `:889,952,1095,1109,1181`. |
| `frontend/daily-summary.js` (10), `frontend/daily-worship.js` (13), `immersive-journey.css` (5) | Smaller post-build fixes absent. |

Also `[V]` `build-output/frontend/story-onboarding.js` is an orphan from the removed story flow (`MIHWAR-STORY-REMOVAL-REPORT.md:21-22`); current `index.html`/`build-output/index.html` do not reference it. Cause: `scripts/prepare-static-assets.cjs:110-111` copies staging into output without pruning, and `scripts/prepare-static-assets.test.cjs:10,24,35` deliberately asserts that pre-existing output files survive.

### G2 — `public/` and `.vercel/output/` are stale snapshots `[V]`
- `public/index.html`, `public/app.js`, `public/auth.css` are old (Nov 22); `public/` has no `auth.css`, Supabase vendor, `frontend/auth.js`, `task-slice.js`, `owner-panel.js`, or auth mount. Current `vercel.json:3` uses `build-output`, so `public/` is not the current deploy source.
- `.vercel/output/` is from **Nov 21**: `builds.json` still configures `@vercel/static-build` with `outputDirectory: "public"`; `functions/` contains only `[resource].func` and `access.func` (no `attachments.func` or `auth-config.func`); `.vercel/output/static/` differs from `build-output/` in 20+ entries and lacks auth/development/prayer modules. `.vercel/output/config.json` routes every single-segment `/api/v1/<name>` through `[resource]?resource=<name>` with `check: true`; no explicit route for `access`/`attachments`/`auth-config` is visible. Whether that shadows the dedicated functions is **unverified** — it must be checked after a fresh local `vercel build`, not assumed.

### G3 — Dead toolbar controls in server/account screens `[V]`
`app.js:264-265` disables search/voice/add and hides the prototype notice with no replacement hint. The server-backed add path lives in `task-slice.js`/`module-records.js` forms; search is prototype-memory only (`app.js:524-534`); voice is a placeholder dialog (`app.js:541`). This is the most visible UX gap and matches the prior observation.

### G4 — `auth-config` contract drift `[V]`
Hosted route (`api/v1/auth-config.js:31-38`) includes `sarhAccountOrigin`; local personal route (`scripts/local-personal-server.cjs:126-131`) does not. `MIHWAR-API-CONTRACTS.md:27` documents only four fields and therefore is stale relative to the hosted implementation. Consequence: SARH link affordance at `frontend/task-slice.js:216` is unavailable in local personal mode even when the server-backed UI is otherwise live.

### G5 — Documented contracts without implementations `[V/W]`
- `[V]` No route or handler for `GET /v1/journeys/{journeyId}/timeline` described in `MIHWAR-API-CONTRACTS.md:114-137`; `api/v1/` has only four files and `mihwar-data.js:5-59` has no timeline resource. Timeline is assembled client-side.
- `[V]` Proposed RPCs absent from all migrations: `record_prayer`, `record_transaction`, `record_subscription_payment`, `transition_task_occurrence`, `transition_subtask`, `revise_habit`, `record_habit_day`. Only `create_habit_record`/`update_habit_record` (`20261121230000_habit_record_validation.sql`) and the access/admin RPCs exist.
- `[V]` Attachment contract at `MIHWAR-API-CONTRACTS.md:183-188` names Supabase Edge Functions `attachment-upload-intent`/`attachment-finalize`; the implementation is `POST /api/v1/attachments?action=prepare|finalize` (`api/_lib/mihwar-attachments.js:483-517`).
- `[V]` `idempotency_keys` and `notification_outbox` tables exist (`20261120210000_mihwar_core.sql:725,750`) but no API handler reads `Idempotency-Key` and no worker consumes the outbox; grep found no such code in `api/`, `frontend/`, or `scripts/`.

## 4. Safe local fixes for a later execution step (not applied here)

1. **Refresh the artifact before any personal-mode UI verification.** Run `npm run build`, then confirm `build-output/frontend/task-slice.js` contains `48 ساعة` / `trialReadOnly` and `build-output/frontend/module-records.js` contains `ctx.readOnly`. Remove the orphan `build-output/frontend/story-onboarding.js` separately. Files: `scripts/prepare-static-assets.cjs:68-121`, `scripts/local-personal-server.cjs:19`. Do **not** blindly clear `build-output/`: `scripts/prepare-static-assets.test.cjs:10,24,35` intentionally preserves extra files, so a prune-on-build change must update that test in the same step.
2. **Align local `auth-config`.** Add `sarhAccountOrigin: null` (or a guarded value from env) to the JSON at `scripts/local-personal-server.cjs:126-131` so its shape matches `api/v1/auth-config.js:31-38` and the consumer at `frontend/task-slice.js:216`. Low-risk, single-site change; re-run `frontend/auth.test.cjs` and any local-server test afterwards.
3. **Make dead toolbar controls honest.** At `app.js:264-265`, replace silent `disabled=serverScreen` with either (a) hide `#open-search`/`#open-voice`/`#open-add` on server screens plus an explanatory line in the notice, or (b) rewire `#open-add` to the server-backed creation form. Keep `app.js:540-542` handlers consistent and check `frontend/app-routing.test.cjs`. UI-only; no API change.
4. **Regenerate, do not hand-edit, `.vercel/output/`.** After verifying `vercel.json:2-13`, run a local `vercel build` (deploy remains disabled at `:5-8`) and inspect the new `config.json`/`functions/` to confirm `attachments` and `auth-config` are exposed and not shadowed by the generic `[resource]` rewrite. Treat G2 route-shadowing as a question to answer, not a confirmed bug.
5. **Correct stale contract text.** Update `MIHWAR-API-CONTRACTS.md:27` (add `sarhAccountOrigin`), `:114-137` (mark timeline endpoint as client-side/not implemented), `:183-188` (replace Edge Function names with actual API actions), and `:190-195` (keep explicitly marked as not implemented). Documentation-only; no runtime risk.
6. **Preserve Git state.** No commit, stash, clean, migration, or environment edit. Re-check `git status --porcelain=v1` before/after any of the above.

## 5. Bottom line

The backend core and contracts are real and substantial (44 resources, identity/access gates, RLS migrations, tests), but the **served artifact is behind the source**, the **account-mode toolbar is knowingly dead**, and **PWA/offline/notifications plus several documented RPCs are absent**. The first two are safe, high-value local fixes; the route-shadowing question in `.vercel/output/` requires regeneration and verification before any claim. This audit does **not** certify daily-use readiness; prior evidence still classifies the product `NOT_READY_BLOCKED` `[D]`.
