# Mihwer-Sarh — Current State (Audit Snapshot)

**Agent 02 — Complete Product & UX Audit**
**Date:** 2026-12-02
**Mode:** Read-only source/evidence audit. No code, config, SQL, schema, Git operations, network calls, or deployments were performed. Only the ten Markdown reports listed at the end of this document were created.

---

## 1. Verdict in one paragraph

Mihwer-Sarh is **two products in one shell**: (a) a rich, fully interactive **local design-lab prototype** with fictional data (`app.js`, `living.js`, `paths-lab.js`, `organizer.js`, `habit-ui.js`, `immersive-journey.js`), and (b) a **real server-backed personal-data product** (`frontend/task-slice.js`, `frontend/module-records.js`, `frontend/auth.js`, `api/`, `supabase/migrations/`). The shell chooses between them at render time (`app.js:243-308`). The server-backed product has strong contracts (optimistic versions, RLS, auth, tests) but is **not yet proven for daily personal use**, has **no offline mode, no PWA, no cross-device user-data sync, no notifications**, and is split across several conflicting settings/translation surfaces. Existing independent audits converge on `NOT_READY_BLOCKED` (`docs/COMPREHENSIVE-FULL-SYSTEM-AUDIT/FINAL-VERDICT.md`, `docs/COMPREHENSIVE-FULL-SYSTEM-CLOSURE/FINAL-READINESS.md`, `MIHWAR-DAILY-USE-READINESS-REPORT.md:3-13`).

**Status legend used in this report set:** WORKS (code + evidence), PARTIAL (exists but limited/unproven), DISCONNECTED (present but not wired to its stated purpose), MISSING (no implementation found), NOT_TESTED (cannot claim), NEEDS_VERIFICATION (no measurement in evidence).

---

## 2. Entry points and what is actually deployed

| Item | Evidence | State |
|---|---|---|
| Single-page entry | `index.html:1-90`; `<html lang="ar" dir="rtl">`, 11 stylesheets, ~35 `defer` scripts | WORKS (loads) |
| Deployed output | `vercel.json:2-3` → `npm run build` → `build-output/` | WORKS (build step documented) |
| Build script | `scripts/prepare-static-assets.cjs:10-60, 68-121` copies root sources into `build-output/` and bundles `frontend/supabase-sdk-entry.js` + `adhan` into `vendor/` | WORKS |
| Auth mount point | `index.html:76` `<div id="mihwar-auth-root">` and `app.js` server-mode render | WORKS |
| Stale duplicate | `public/index.html:1-79` lacks `auth.css`, Supabase vendor, `frontend/auth.js`, `task-slice.js`, `owner-panel.js`, `mihwar-auth-root` and several prayer modules; it is an older snapshot, not the deployed source | DISCONNECTED / stale |
| Local personal server | `scripts/local-personal-server.cjs` on `http://127.0.0.1:4190/`; documented in `MIHWAR-DAILY-USE-READINESS-REPORT.md:64-73` | WORKS when started manually |
| Official hosted project | No linked Supabase/Vercel project recorded in repo; `MIHWAR-PRODUCT-INVENTORY.md:56` states none was linked at that audit | MISSING / NOT_TESTED |

**Important user-facing consequence:** opening `file:///.../index.html` activates *development mode* (`frontend/development-mode.js:17-31`) and shows a notice that edits are temporary, there is no session or account data, and only language/theme are saved on the device (`frontend/development-mode.js:33-41`). Real data work happens only on the served app. This explains the reported mismatch where a prayer record appeared after refresh but not in the database (`MIHWAR-DAILY-USE-READINESS-REPORT.md:10-11`).

---

## 3. Project structure map

```
Mihwer-Sarh/
├─ index.html                 SPA shell (prototype + server mount)
├─ app.js                     navigation, i18n words, hash routing, dialogs,
│                             prototype day/week/month/year, search/voice/add
├─ living.js                  journey road, stations, sleep, prayer, celestial,
│                             settings/theme UI (prototype + helpers)
├─ paths-lab.js               life paths, ideas, extended tasks, daily reflections (localStorage)
├─ organizer.js               shopping lists + subscription definitions (in-memory)
├─ habit-ui.js / habit-engine.js  recurring habits UI + scheduling engine (in-memory)
├─ immersive-journey.js       traveler animation, reduced motion
├─ journey-timeline.js, progress-*.js, celestial.js, system-log.js, scroll-gesture.js
├─ style.css + 10 more CSS    ~8,100 lines total; see DESIGN-SYSTEM-REVIEW.md
├─ frontend/
│  ├─ auth.js                 Supabase Auth: email/password, magic link, phone OTP,
│  │                          recovery, verification, session provider, SARH link token
│  ├─ api-client.js           fetch wrapper, timeout 12s, GET retry on 502/503/504
│  ├─ task-slice.js           server-backed journey/tasks/habits/timeline/prayers,
│  │                          auth/loading/error/conflict/access states
│  ├─ module-records.js       30+ typed CRUD resource definitions and generic forms
│  ├─ task-repository.js, day-sources.js, daily-summary.js, daily-worship.js,
│  │  daily-live-prayer.js, live-prayer-service.js, worship-schedule.js,
│  │  development-mode.js, owner-panel.js, sarh-link.js, time-zone.js,
│  │  data-validation.js, paged-request.js, prayer-summary.js, supabase-sdk-entry.js
│  └─ *.test.cjs              extensive unit/integration tests
├─ api/_lib/                  identity, access, mihwar-data, mihwar-attachments
├─ api/v1/                    [resource].js, access.js, attachments.js, auth-config.js
├─ supabase/migrations/       20 SQL migrations (schema, RLS, consent, trial, SARH link, storage)
├─ supabase/tests/            14 pgTAP SQL files
├─ scripts/                   build, personal server, isolation guards, browser harness, cleanup
├─ docs/COMPREHENSIVE-*/      prior deep audits + evidence (screenshots, JSON, matrices)
├─ build-output/              generated deployment artifact (do not edit)
├─ public/                    older static snapshot (do not treat as source of truth)
└─ MIHWAR-*.md / MIHWER-*.md  historical product, architecture, progress, release reports
```

Counts in evidence: 43 `*.test.cjs` + 14 pgTAP SQL files; ~199 JS files and 42 CSS files when generated/duplicated copies are included (`docs/COMPREHENSIVE-FULL-SYSTEM-AUDIT/SYSTEM-INVENTORY.md:21-27`).

---

## 4. What actually works (evidence-backed)

| Capability | Where | Evidence / state |
|---|---|---|
| Navigation shell, hash routes, period tabs, dialogs, scroll-routing | `app.js:69-99, 243-308, 452-545` | WORKS in prototype; unit tests in `frontend/app-routing.test.cjs`, `frontend/period-navigation.test.cjs` |
| Dual prototype/server rendering | `app.js:243-308`; `frontend/task-slice.js:4` (dev mode early-return) | WORKS as designed; source of much user confusion (see UX audit) |
| Local day model, example stations/tasks, sleepRhythm, simulated completion | `app.js:81-120`, `living.js` | WORKS as prototype; explicitly fictional and volatile |
| Astronomy (sun/moon, prayer methods, high-latitude rule, DST caution) | `celestial.js`, `living.js:65-79`, `vendor/adhan.umd.min.js` | WORKS; validated against JPL samples in `MIHWER-ASTRONOMICAL-VALIDATION.md` |
| Journey day/week/month/year rebuild from source records | `frontend/task-slice.js`, `frontend/day-sources.js`, `frontend/task-repository.js` | WORKS in API/unit tests (`TIMELINE-AUDIT.md:5-8`); browser proof NOT_TESTED |
| Task CRUD, archive/restore, subtasks, priorities, extended tasks, habits, records | `frontend/task-slice.js`, `frontend/module-records.js`, `habit-engine.js`, `extended-*.js` | WORKS in tests; generic module forms for 30+ resources |
| Auth: signup, email confirm, password sign-in, magic link, phone OTP, recovery, session persistence | `frontend/auth.js:113-160, 245-640` | WORKS in unit tests (`acceptance-evidence/unit-tests.txt:1-27`); full browser recovery/session-expiry NOT_TESTED |
| Server API with owner scoping, pagination bounds, RLS, status/consent gating | `api/v1/[resource].js`, `api/_lib/identity.js`, `api/_lib/mihwar-data.js`, `api/_lib/access.js` | WORKS in isolated tests (see §6) |
| Private attachments storage | `api/v1/attachments.js`, `api/_lib/mihwar-attachments.js`, migrations `20261122*` / `20261202*` | WORKS in tests (`api/attachments.test.cjs`, `api/attachments.local.integration.test.cjs`) |
| SARH account linking (entitlement only) | `frontend/sarh-link.js:1-40`, `supabase/migrations/202612010002_sarh_linked_access.sql`, `api/sarh-identity.test.cjs` | WORKS as identity/entitlement proof; **does not sync user data** |
| Trial/activation/access states | `frontend/task-slice.js:46-88, 515-527`, `supabase/migrations/202612020001_trial_48_hours.sql` | WORKS in tests; UI state coverage partial |
| Build and backend syntax checks | `package.json:7-15` | WORKS (`MIHWAR-DAILY-USE-READINESS-REPORT.md:36`) |

---

## 5. What is disconnected, partial, or missing

| Area | Finding | Evidence |
|---|---|---|
| `file://` vs served app | Prototype notice and temporary state; users may believe data is saved | `frontend/development-mode.js:33-41`, `MIHWAR-DAILY-USE-READINESS-REPORT.md:10-13` |
| Search | Only searches screens/moments/tasks in prototype memory; **disabled on server screens** | `app.js:524-540`; `app.js:264` disables all `.top-actions` when `serverScreen` |
| Voice button | Explicit dialog says voice is not connected; no microphone permission requested | `app.js:55, 541` |
| Add button | Prototype quick-add; disabled on server screens | `app.js:264, 542`; server add lives in `task-slice.js`/`module-records.js` forms |
| Theme | Four themes exist in CSS/UI but persist **only in development mode**; `user_preferences` has `locale` but no theme column | `style.css:1-3`, `living.js:575-580`, `app.js:502-513`, `frontend/module-records.js:342-355` |
| Language | Four parallel translation tables; server `locale` field is editable but UI language is taken from `document.documentElement.lang`, not from saved preference | `app.js:3-58`, `living.js:3-120`, `frontend/task-slice.js:133, 176-177, 750`, `frontend/module-records.js:345` |
| Notifications | No scheduler, permission prompt, worker, or delivery service | No implementation found; `MIHWAR-PRODUCT-INVENTORY.md:77`, `MIHWAR-IMPLEMENTATION-ROADMAP.md:89` |
| Offline / queue / conflict replay | No IndexedDB, no SW, no outbox; error text exists but writes are not queued | `frontend/task-slice.js:77, 227-231`, `MIHWAR-IMPLEMENTATION-PROGRESS.md:522` |
| PWA installability | No manifest, service worker, icons, or install prompt in app source | Repo-wide search found none (only Chrome profile artifacts) |
| Sharing / invitations / real uploads | Preview only; no link creation, no permissions, no file upload in UI | `app.js:44-48`, `MIHWAR-PRODUCT-INVENTORY.md:71, 125` |
| Finances / subscriptions | Definitions and shopping lists only; no payments, ledger, or due-date charging | `organizer.js`, `frontend/module-records.js:288-339`, `MIHWAR-PRODUCT-INVENTORY.md:72-73` |
| System log | In-memory array, lost on refresh; not an audit trail | `system-log.js:35-43`, `MIHWAR-PRODUCT-INVENTORY.md:121` |
| Cross-device user data | Server DB can be accessed from another device only if the personal stack is exposed; no hosted/mobile sync product | `MIHWAR-DAILY-USE-READINESS-REPORT.md:57-62`, `MIHWAR-SECURITY-MODEL.md:104` |
| Test cleanup | Test API deletes Auth users but historically left 110 orphan profile rows in isolated DB | `docs/COMPREHENSIVE-FULL-SYSTEM-AUDIT/EXECUTIVE-SUMMARY.md:31`, `DEFECTS-AND-BLOCKERS.md:7` |

---

## 6. Test and evidence baseline (do not overclaim)

Documented runs (different dates/scopes; not one single run):

- **365 general Node tests passed, 0 failed, 14 skipped**; **213/213 pgTAP** on `mihwer-isolated-test`; **13/13 real API integration** → "591 total" (`docs/COMPREHENSIVE-FULL-SYSTEM-AUDIT/EXECUTIVE-SUMMARY.md:17-25`, `FINAL-VERDICT.md:5-11`).
- **207/207 pgTAP** and **5/5 + 8/8 API local** after tightening isolation guards (`MIHWAR-DAILY-USE-READINESS-REPORT.md:32`); the count changed between 213 and 207 across runs — treat both as dated snapshots, not a single current number.
- Build + `check:backend` + `git diff --check` passed (`MIHWAR-DAILY-USE-READINESS-REPORT.md:36`).
- Visual: **one** `file://` screenshot; responsive/i18n/theme/keyboard coverage NOT_TESTED (`VISUAL-QA.md:3-23`).
- Personal stack read-only checks: `auth_users=1`, `tasks=1`, `prayer_records` discrepancy reported; no automated writes to the personal account (`MIHWAR-DAILY-USE-READINESS-REPORT.md:7-13`).

These numbers prove code-level correctness in narrow scopes; they **do not** prove a complete daily-use journey on the owner's account, session expiry/recovery in the browser, backup restore, or full UI/RLS behavioral coverage.

---

## 7. Environments

| Environment | Endpoint / project | Purpose | State |
|---|---|---|---|
| Personal (owner data) | Supabase `mihwer-personal`, `127.0.0.1:54341/54342`, app `127.0.0.1:4190` | Real account and data | WORKS when started manually; no auto-start after reboot (`MIHWAR-DAILY-USE-READINESS-REPORT.md:57-73`) |
| Isolated test | `mihwer-isolated-test`, `54331/54332`, harness `4182` | Automated tests | Guards reject personal project/host; `4182` was refused when harness off (`SYSTEM-INVENTORY.md:29-33`, `DEFECTS-AND-BLOCKERS.md:8`) |
| SARH | separate `54321/54322` | Identity/entitlement link only | Not used for Mihwer user data (`SYSTEM-INVENTORY.md:33`) |
| Prototype preview | `file://.../index.html` | Design review | Clearly marked temporary |

---

## 8. The single most important structural problem

There is **one navigation shell with two data realities**, and the shell does not tell the user which reality they are in at the point of action. The prototype says "fictional example / temporary" in headers and notices (`app.js:6, 98`), but on server screens the header notice is hidden (`app.js:265`) while the **search/voice/add controls are silently disabled** (`app.js:264`). The result is a user who sees a familiar toolbar with dead buttons and no explanation. This and the settings/language duplication are the first things to fix, before any visual redesign.

---

## 9. Documents produced by this audit

1. `CURRENT-STATE.md` — this file
2. `FULL-UX-AUDIT.md`
3. `NAVIGATION-REDESIGN.md`
4. `DESIGN-SYSTEM-REVIEW.md`
5. `DATA-AND-SYNC-AUDIT.md`
6. `PERFORMANCE-AUDIT.md`
7. `PWA-AUDIT.md`
8. `REDESIGN-PROPOSAL.md`
9. `IMPLEMENTATION-ROADMAP.md`
10. `ACCEPTANCE-TEST-PLAN.md`

All are at the project root. No other file was modified.
