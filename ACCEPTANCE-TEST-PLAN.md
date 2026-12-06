# Acceptance Test Plan — Mihwer-Sarh Redesign

**Agent 02 — 2026-12-02.** Plan only; no tests were run in this audit. Where a status is given, it reflects **existing evidence** in the repository (`NOT_TESTED`, `PARTIAL`, `PASS (dated run)`), not a fresh execution. Do not use the owner's personal account; use `mihwer-isolated-test` and a dedicated test account, per the isolation guards (`scripts/isolated-test-guard.cjs`, `MIHWAR-DAILY-USE-READINESS-REPORT.md:31, 40`).

---

## 1. Scope and rules

1. Every test names: environment (preview / isolated test / disposable restore), account, viewport, language, theme, and the evidence file to be written.
2. Server assertions must use **independent DB reads**, not only UI text (`MIHWAR-DAILY-USE-READINESS-REPORT.md:10-11` shows why UI-only proof is unsafe).
3. Never claim "no mock data" without checking unauthenticated, expired, unavailable, and authenticated-empty states (`frontend/task-slice.js:51, 93, 95-96`; unit test `unit-tests.txt:32`).
4. Unmeasured performance/a11y results are `NOT_TESTED` until a tool produces a file.
5. PWA tests run only on served origin; `file://` preview must never register a service worker (`frontend/development-mode.js:17-31`).

---

## 2. Coverage matrix (current vs required)

| Area | Current evidence | Required for acceptance |
|---|---|---|
| General Node tests | 365 pass / 0 fail / 14 skip (dated) | Green after every change; new tests for new components |
| pgTAP DB tests | 213/213 then 207/207 (different dates) | Full RLS behavioral matrix across all 54 tables |
| API integration | 13/13 real + 5/5 + 8/8 local (dated) | All resource families, consent/trial/storage paths |
| Browser end-to-end | one `file://` screenshot | 5 tabs × 4 periods × 3 viewports × 2 languages × 4 themes |
| Session lifecycle | API renewal only; browser NOT_TESTED | expiry, renewal, failed renewal, recovery, sign-out |
| Backup/restore | manual dump, restore NOT_TESTED | verified restore in disposable stack |
| Offline/PWA | MISSING | installability + cached shell + outbox/conflict |
| Performance | static counts only | Lighthouse + heap trace with recorded numbers |
| Accessibility | code primitives only | keyboard/AT walkthrough + contrast per theme |

---

## 3. Test suites

### 3.1 Mode & shell integrity

| ID | Given / When / Then | Evidence | Current |
|---|---|---|---|
| M-01 | Given `file:///.../index.html`; when loaded; then development notice is visible and badge says Preview; no session/account data is presented as saved | `frontend/development-mode.js:33-41` | PARTIAL |
| M-02 | Given served app, unauthenticated; when any journey/practices/module tab opens; then auth view appears and no example task content is rendered | `frontend/task-slice.js:51, 93`; `unit-tests.txt:32` | PASS (unit) / browser NOT_TESTED |
| M-03 | Given signed-in session; when any page renders; then no "Fictional example" tag appears on data records, and the mode badge is Account | `app.js:265, 98`; `app.js:243-291` | NOT_TESTED |
| M-04 | For every visible `.top-actions` control in account mode; when activated; then a real result or an `aria-disabled` explanation occurs — never a silent no-op | `app.js:264, 540-542` | FAIL (known) |
| M-05 | When a write completes on any surface; then the exact destination label is shown (`Saved to your account` / `On this device only` / `Example — not saved`) | `app.js:6, 27-31`; `task-slice.js:64-65` | NOT_TESTED |

### 3.2 Navigation & periods

| ID | Given / When / Then | Evidence | Current |
|---|---|---|---|
| N-01 | For desktop and mobile nav; when route changes; then active tab label/route match for all 5 tabs, with `aria-current="page"` | `index.html:60-86`; `app.js:260` | FAIL (known collapse) |
| N-02 | When switching day/week/month/year; then one period component updates route, `task-slice` period, and active state consistently | `app.js:99, 277-279, 854-868` | PARTIAL |
| N-03 | Given legacy hash (`#activities`, `#goals`, `#document`, `#sharing`, `#preview`); when opened; then it redirects once to the new route without data loss | `app.js:69-73` | NOT_TESTED |
| N-04 | Given a list with focus; when navigating with wheel/touch/keyboard; then exactly one item advances and inputs/dialogs are never hijacked | `app.js:397-425` | NOT_TESTED |
| N-05 | Given back/forward; when used across 10 navigations; then route, scroll position and period state restore correctly | `app.js:75, 452-473` | NOT_TESTED |

### 3.3 Data CRUD & integrity

| ID | Given / When / Then | Evidence | Current |
|---|---|---|---|
| D-01 | Given test account with a journey; when create/edit/archive/restore a task via UI; then API + independent DB read match name, date, estimate, priority, version | `frontend/task-slice.js:59-63, 1090-1120`; `api/backend.test.cjs:354-391` | PARTIAL (browser day not fully proven) |
| D-02 | When a stale `expected_version` is sent; then `version_conflict` maps to refresh-and-retry and **no overwrite** occurs | `frontend/api-client.js:66-89`; `task-slice.js:65-67, 227-231` | PARTIAL (unit-level) |
| D-03 | Given subtask not complete; when parent completion attempted; then blocked with `subtasksRequired` message | `living.js:48` | PARTIAL |
| D-04 | Given prayer consent absent; when prayer record write attempted; then denied server-side and no local-only success message | `module-records.js:267-279`; migration `202612020002` | NOT_TESTED |
| D-05 | Given health consent absent; when health record write attempted; then denied | `module-records.js:249-255` | NOT_TESTED |
| D-06 | Given two users; when each lists records; then no cross-owner rows are returned, including composite relations and archived filters | `api/backend.test.cjs:226-391` | PARTIAL (pgTAP/API, not full matrix) |
| D-07 | Given malformed query/filter; when API called; then 400 and no widened query | `api/backend.test.cjs:252-270` | PASS (API test) |
| D-08 | Given a note with goal/task/project links; when edited and reloaded; then links survive and appear in detail page | `frontend/module-records.js:214-232, 279` | NOT_TESTED in browser |

### 3.4 Periods, timeline & progress

| ID | Given / When / Then | Evidence | Current |
|---|---|---|---|
| T-01 | Given seeded tasks/appointments across a week/month/year; when each period view loads; then day buckets and totals match an independent SQL aggregation | `TIMELINE-AUDIT.md:5-8`; `frontend/day-sources.js` | PARTIAL (API pass, browser NOT_TESTED) |
| T-02 | After reload of any period; then date ranges, counts and statuses equal the pre-reload values | `REMAINING-ISSUES.md:10` | NOT_TESTED |
| T-03 | Given DST boundary and two time zones; when period computed; then local dates and all-day/recurring labels remain correct | `frontend/time-zone.js`, `living.js:65-77`, `TIMELINE-AUDIT.md:18` | NOT_TESTED |
| T-04 | Given future/cancelled/deferred items; when progress computed; then exclusions match the documented `periodSource` text | `app.js:12-15` | PARTIAL |
| T-05 | When the same completion is visible on road, practices heatmap and dashboard ring; then all three show the same definition and source label | `app.js:103-105`, `progress-heatmap.js`, `task-slice.js:718-734` | NOT_TESTED |

### 3.5 Settings & preferences

| ID | Given / When / Then | Evidence | Current |
|---|---|---|---|
| S-01 | When server `locale` changes; then `<html lang/dir>` and all visible strings update, with no mixed-language screen | `task-slice.js:750`; `module-records.js:345`; `app.js:252` | FAIL (known) |
| S-02 | When theme changes in a signed-in session; then it survives refresh and matches on second device | `app.js:502-513`; `development-mode.js:15`; `style.css:1-3` | FAIL (known) |
| S-03 | When prayer method changes in settings; then displayed times change and `daily-worship` uses the same value | `daily-worship.js:9, 68-95`; `module-records.js:349-354` | NOT_TESTED |
| S-04 | Given time zone change; then journey date, prayer display and heatmap buckets update consistently | `app.js:78-80`, `module-records.js:346` | NOT_TESTED |
| S-05 | Given only one settings entry point; when old prototype settings links are used; then they redirect or are labelled Preview | `living.js:575-580`, `app.js:271` | NOT_TESTED |

### 3.6 Session, access & security

| ID | Given / When / Then | Evidence | Current |
|---|---|---|---|
| A-01 | Given a valid session; when token renewal occurs in the browser; then private data is not cleared (`unit-tests.txt:34`) | `frontend/auth.js:212-233` | PARTIAL unit / browser NOT_TESTED |
| A-02 | Given an expired session; when any protected page opens; then expired message + sign-in path, no saved data rendered | `task-slice.js:52, 500-501`; `REMAINING-ISSUES.md:7` | BLOCKED (cause of past message unknown) |
| A-03 | Given failed renewal; then fail closed, no retry loop, clear message | `frontend/auth.js:190-233` | NOT_TESTED |
| A-04 | Given email/password, magic link, phone OTP, recovery, signup; when each flow runs on isolated stack; then verified session rules hold (`unit-tests.txt:5-27`) | `frontend/auth.js:113-160, 374-640` | PARTIAL (unit) |
| A-05 | Given trial expired/suspended/activated; then correct read-only or access views with no content leak | `task-slice.js:515-527`; migration `202612020001` | PARTIAL |
| A-06 | Given SARH link popup; when approved; then entitlement syncs and **no user data** is transferred | `frontend/sarh-link.js:19-34`; migration `202612010002`; `api/sarh-identity.test.cjs` | PARTIAL |

### 3.7 Backup, restore, continuity

| ID | Given / When / Then | Evidence | Current |
|---|---|---|---|
| B-01 | Given manual `pg_dump`; when restored into a **separate disposable** stack; then row counts/checksums match and app can read data | `MIHWAR-DAILY-USE-READINESS-REPORT.md:75-81` | NOT_TESTED |
| B-02 | Given circular FK in `financial_transactions`; when restore runs; then documented `--disable-triggers` path is verified safe | same | NOT_TESTED |
| B-03 | Given Docker/Supabase personal stack restart; when reopening served app; then session and records persist (owner-supervised, no automated account writes) | `MIHWAR-DAILY-USE-READINESS-REPORT.md:26, 37-73` | NOT_TESTED |
| B-04 | Given test tooling pointed at personal project/host; when run; then guard refuses before any connection | `scripts/isolated-test-guard.cjs`; report line 31 | PASS (dated) |
| B-05 | Given test run completed; then no orphan profiles/rows remain (`orphans_today=0`) | `EXECUTIVE-SUMMARY.md:31` | FAIL historically / improved |

### 3.8 PWA & offline

| ID | Given / When / Then | Evidence | Current |
|---|---|---|---|
| P-01 | When Lighthouse PWA audit runs on served origin; then manifest, icons, SW and installability pass | `PWA-AUDIT.md §1` | MISSING |
| P-02 | Given `file://` preview; when loaded; then no SW registration occurs and preview notice remains | `development-mode.js:17-41` | PASS by code / verify in browser |
| P-03 | Given airplane mode after one online visit; when app opens; then cached shell + honest offline banner, no fictional data | `PWA-AUDIT.md §4.2-4.4` | MISSING |
| P-04 | Given offline task completion; then queued badge; after reconnect, replay with `expected_version` and final saved state | `PWA-AUDIT.md §4.3` | MISSING |
| P-05 | Given remote change during offline edit; when replay; then conflict review UI and no silent overwrite | `task-slice.js:65-67`; `PWA-AUDIT.md §4.3` | MISSING |
| P-06 | Given account switch; when sign-out; then offline store partitioned/cleared | `PWA-AUDIT.md §5` | MISSING |

### 3.9 Performance & accessibility

| ID | Given / When / Then | Evidence | Current |
|---|---|---|---|
| PF-01 | Lighthouse mobile/desktop on preview and served app; record FCP/LCP/TBT and bundle bytes | `PERFORMANCE-AUDIT.md` (no runtime numbers) | NOT_TESTED |
| PF-02 | 50 navigations with heap snapshots; then no monotonic growth / duplicate listeners | `app.js:291-295`, `system-log.js:35-43` | NOT_TESTED |
| PF-03 | Seeded large dataset (budget from PF-01); then list render and period computation within agreed budget | `module-records.js:580-624` | NOT_TESTED |
| AX-01 | Keyboard-only walkthrough of 5 tabs, dialogs, period switch, road; then visible focus and no trap | `style.css:3`, `cards.css:75-78`, `app.js:544` | NOT_TESTED |
| AX-02 | Reduced-motion enabled; then traveler playback stops and no forced animation | `immersive-journey.css:809`, `living.js:41` | code present / browser NOT_TESTED |
| AX-03 | Contrast check for dark/light/blue/maroon; then AA for text and priority chips | `style.css:1-3`, `cards.css:89-119`, `immersive-journey.css:815-818` | NOT_TESTED |
| AX-04 | RTL and LTR screenshots on phone/tablet/desktop; then no clipped labels, reversed icons or broken road direction | `index.html:2`, `app.js:252`, `VISUAL-QA.md` | NOT_TESTED |

---

## 4. Regression baseline to preserve

Existing suites must stay green after each phase: `npm test`, `npm run test:backend`, `npm run test:db`, `npm run test:api:local`, `npm run test:storage:local`, `npm run build`, `npm run check:backend` (`package.json:7-15`). Dated baselines: 365 general pass / 213/207 pgTAP / 13 API (`EXECUTIVE-SUMMARY.md`, `MIHWAR-DAILY-USE-READINESS-REPORT.md:32`).

---

## 5. Exit criteria for changing the readiness verdict

The verdict may move from `NOT_READY_BLOCKED` only when **all** of the following have evidence files:

1. M-01…M-05 pass, with no silent mode switch or dead control.
2. N-01…N-05 pass on desktop + mobile.
3. D-01…D-08 pass on a separate test account with independent DB reads.
4. T-01…T-05 pass including reload consistency and at least one DST case.
5. S-01…S-05 pass; theme/language/prayer settings have one source.
6. A-01…A-06 pass in browser (especially A-02/A-03, currently blocked).
7. B-01…B-05 pass, including restore into a disposable stack and clean test teardown.
8. P-01…P-06 pass if PWA scope is claimed; if PWA is explicitly out of scope, state that honestly and do not claim offline.
9. PF-01…PF-03 and AX-01…AX-04 have recorded measurements, not estimates.
10. No automated or manual test writes to the owner's personal account.

Until then, keep the existing verdict (`docs/COMPREHENSIVE-FULL-SYSTEM-AUDIT/FINAL-VERDICT.md:3`, `docs/COMPREHENSIVE-FULL-SYSTEM-CLOSURE/FINAL-READINESS.md:3`, `MIHWAR-DAILY-USE-READINESS-REPORT.md:5`).

---

## 6. Evidence naming convention (suggested)

Store artifacts under `docs/ACCEPTANCE-EVIDENCE/<date>-<phase>/` with: `results.json`, `browser-snapshot.txt`, `db-reads.sql.txt`, `screenshots/<id>-<viewport>-<lang>-<theme>.png`, `lighthouse-<profile>.json`, `heap-trace.txt`. Keep prior evidence directories untouched; they are historical records (`docs/COMPREHENSIVE-FULL-SYSTEM-CLOSURE/acceptance-evidence/`).

---

## 7. Out of scope for this plan

Real-user research, conversion analytics, push-notification delivery vendors, payment integrations, Gist sync, hosted cross-device data sync, and any change to the personal database. These require separate decisions and approvals before they can be tested.
