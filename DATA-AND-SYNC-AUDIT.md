# Data & Sync Audit — Mihwer-Sarh

**Agent 02 — 2026-12-02.** Analysis only. **No migrations executed, no schema changed, no database writes, no credentials printed, no network calls.** Evidence is from source files and existing reports.

---

## 1. Sources of truth

| Data | Source of truth today | Persistence | Evidence |
|---|---|---|---|
| Example days, stations, tasks, sleep, privacy/share previews | `days: Map`, `state` objects in `app.js`/`living.js` | Tab memory only; lost on reload | `app.js:81-88`, `app.js:6, 27-31` |
| Daily reflections | `localStorage` key `mihwer.dailyReflections` | Device/browser only | `paths-lab.js:79-99` |
| Display preferences (dev mode only) | `localStorage` key `mihwar-development-display-v1` | Device only; only when `MihwarDevelopmentMode.enabled` | `frontend/development-mode.js:15, 52-59` |
| Worship/prayer settings | `localStorage` key `mihwer.worship.settings.v1` | Device only | `frontend/daily-worship.js:9, 68-95` |
| Auth session | Supabase Auth session storage key `mihwar-independent-auth-v1` | Browser; server-verified via `/auth/v1/user` | `frontend/auth.js:261`, `api/_lib/identity.js` |
| Tasks, journeys, habits, records, notes, finance, study, health | Supabase PostgreSQL via `/api/v1/[resource]` | Server; owner-scoped RLS | `frontend/module-records.js:89-342`, `api/v1/[resource].js`, `supabase/migrations/20261120210000_mihwar_core.sql` |
| Entitlement (trial/lifetime/SARH link) | Server tables `user_access` / `sarh_linked_access` | Server; synced from SARH | `supabase/migrations/202612010002_sarh_linked_access.sql`, `api/sarh-identity.test.cjs` |
| Attachments | Private Supabase Storage + DB metadata | Server | `api/v1/attachments.js`, `api/_lib/mihwar-attachments.js`, migrations `20261122*`/`20261202*` |
| System log | `systemLogEntries[]` in memory | Lost on refresh; not an audit trail | `system-log.js:35-43` |

**Key principle already in the code:** when authenticated, example content is hidden; unauthenticated/unavailable states do not fall back to mock data (`frontend/task-slice.js:51, 93, 95-96`; unit test `acceptance-evidence/unit-tests.txt:32`). Preserve this.

---

## 2. Database shape (from migrations, read only)

Core migration `supabase/migrations/20261120210000_mihwar_core.sql` establishes:
- private schema `mihwer_private` with `current_user_id()` reading JWT claim `mihwer_user_id` and checking active profile (lines 1-27);
- `public.mihwer_users` with status/disabled/deletion_pending (lines 29-35);
- `public.sarh_identity_links` (lines 37-45);
- `public.user_preferences` with `locale`, `time_zone`, `week_starts_on`, `calendar_kind`, `prayer_method`, `asr_method`, consent timestamps, `version` (lines 47-60);
- `public.journeys` with one active journey per owner and `version` (lines 62-74);
- `locations` with consent timestamp and version (lines 76+).

Further migrations add: trial access, suspended access, habit validation, owner admin, legacy-store hardening, subscription occurrences, private attachment storage/lifecycle/note links, independent Supabase Auth, shopping prices, note moments, onboarding (later **disabled** by `20261130100000_disable_story_onboarding.sql`), SARH linked access, snapshot ordering, worship record keys, 48-hour trial, private-storage trial guard, upload staging. Total **20 migration files**; 54 public tables observed in isolated DB, RLS enabled on 54 and FORCE RLS on 53 (`docs/COMPREHENSIVE-FULL-SYSTEM-AUDIT/EXECUTIVE-SUMMARY.md:22`).

`frontend/module-records.js:89-342` defines 30+ typed resources with per-resource: date fields, time zones, consent gates, archive columns, cursor fields for composite relations, `generateOnly` (derived) and `readOnly` flags. This is a strong contract layer.

---

## 3. Integrity and conflict handling — what works

| Mechanism | Implementation | Evidence |
|---|---|---|
| Owner scoping | API resolves identity from verified token, profile resolver, then scopes queries; filters reject non-scalar/empty values | `api/_lib/identity.js`, `api/_lib/mihwar-data.js`, `api/backend.test.cjs:185-270` |
| Optimistic concurrency | `version` columns; `expected_version` query param | `frontend/api-client.js:66-89`, `supabase/migrations/20261120210000_mihwar_core.sql:57, 72`, `frontend/task-repository.js` |
| Conflict UX | `version_conflict` → "refresh and retry"; habit/event conflicts mapped to specific messages | `frontend/task-slice.js:65-67, 227-231, 989-990, 1028-1029` |
| Validation | `extended-validation.js`, `progress-contract.js`, `habit-engine.js`, `data-validation.js`, server-side check constraints | `api/backend.test.cjs:252-290, 440-507` |
| Consent gating | prayer/health writes require consent timestamps in `user_preferences`; trial guard for private storage | `frontend/module-records.js:249-279`, `supabase/migrations/202612020002_private_storage_trial_guard.sql` |
| Failure classification | 401 → expired, 503/session_unavailable → unavailable, other → error; GET retries 502/503/504 once; 12s timeout | `frontend/task-slice.js:488-505`, `frontend/api-client.js:18-19, 33-40, 66-89` |
| Idempotency / ordering | Composite relation cursors validated deterministically | `api/backend.test.cjs:391-440`, `supabase/migrations/202612010003_sarh_snapshot_ordering.sql` |

---

## 4. What is missing or not proven

| Area | Status | Evidence / consequence |
|---|---|---|
| Offline queue / outbox | **MISSING** | No IndexedDB, no SW, no local write queue. `MIHWAR-IMPLEMENTATION-PROGRESS.md:522` explicitly says offline work is not implemented. `frontend/task-slice.js:77` shows "network" error text only. |
| Offline conflict replay / merge UI | **MISSING** | Only "refresh and retry". No per-field merge, no pending-change list, no last-write-wins policy documented. |
| Cross-device **user data** sync | **MISSING as product** | The DB can be reached from another device only via the personal local stack; no hosted project linked (`MIHWAR-PRODUCT-INVENTORY.md:56`). SARH link transfers **entitlement only**, not notes/tasks (`frontend/sarh-link.js:19-34`, migration `202612010002`). |
| Gist sync | **MISSING** | Repo-wide search found no Gist/GitHub sync implementation or config. Do not assume it exists. |
| Automatic backups | **MISSING** | Manual `pg_dump` command documented but not scheduled; restore untested (`MIHWAR-DAILY-USE-READINESS-REPORT.md:57-81`). |
| Restore verification | **NOT_TESTED** | Partial restore test performed on isolated DB with constraints; personal restore not done (`docs/.../PERSISTENCE-AND-RECOVERY.md:10-18`, `REMAINING-ISSUES.md:12`). `pg_dump` warns about circular constraints in `financial_transactions`; restore may need `--disable-triggers` (`MIHWAR-DAILY-USE-READINESS-REPORT.md:81`). |
| Full RLS behavioral matrix | **NOT_TESTED** | 213 (later 207) pgTAP tests and 13 API tests cover selected paths; CRUD for all 54 tables with two users/no session/expired session not done (`REMAINING-ISSUES.md:9, 23`). |
| Session expiry / renewal in browser | **NOT_TESTED / BLOCKED** | Standalone API renewal succeeded, browser path not proven; cause of a past expiry message unknown (`FINAL-READINESS.md:5-7`, `REMAINING-ISSUES.md:7-8`). |
| Date/aggregate consistency across periods after reload | **NOT_TESTED** | Only DOM presence checked (`REMAINING-ISSUES.md:10`, `TIMELINE-AUDIT.md:11-18`). |
| Test-data cleanup | **KNOWN DEFECT** | 110 historical orphan files remain in isolated test DB; current-run cleanup improved (`EXECUTIVE-SUMMARY.md:31`, `DEFECTS-AND-BLOCKERS.md:7`). |
| Personal account end-to-end | **BLOCKED** | Owner account excluded from automated tests by design; no automated writes to it (`EXECUTIVE-SUMMARY.md:30`, `FINAL-VERDICT.md:23-24`). |
| Access permissions UX | **PARTIAL** | Trial start/redeem/suspended/activated states exist (`frontend/task-slice.js:515-527`), but read-only mode after expiry is a single notice; no account-level permission viewer; SARH link is a separate popup page (`sarh-link.html`). |

---

## 5. Mode-driven data split — the main integrity risk

`app.js:243-308` decides at render time whether to show server data or prototype data based on `window.MihwarTaskSlice` existing and its `state.auth`. In dev mode `frontend/task-slice.js:4` returns before registering, so only prototype data exists.

Risks:
1. A user can enter the same fact twice (e.g. a reflection in `file://` localStorage and a note on the server) with no reconciliation.
2. Prayer settings exist in three places (prototype `living.js` memory, `daily-worship.js` localStorage, `user_preferences` server record); the API-only prayer save has no local fallback (`MIHWAR-DAILY-USE-READINESS-REPORT.md:10`), so a refresh in preview mode looks like saved data but is not.
3. Status feedback says "server confirmed save" (`frontend/task-slice.js:64-65`) only for real writes — good, but the prototype has no equivalent "not saved" marker at the exact field level (only global header/notice).
4. Theme is device-local only; language is partially server-stored but not applied (`task-slice.js:750`, `module-records.js:345`) — a cross-device preference mismatch is guaranteed.

**Rule for the redesign:** every write surface must declare its destination in the UI (`Saved to your account` / `On this device only` / `Example — not saved`) and every destination must have a single owning module.

---

## 6. Safe migration principles (analysis only — nothing executed)

The existing migration set is append-only and dated (`supabase/migrations/2026*`). Any future change must:

1. Be a **new** migration file, never an edit to an applied one; verify checksums as done in `MIHWAR-DAILY-USE-READINESS-REPORT.md:24`.
2. Preserve `mihwer_private.current_user_id()` ownership checks and SELECT-vs-write guard separation (migration `202612010002` lines 66-76 deliberately changed only SELECT policies).
3. Keep RLS + FORCE RLS on every new table; revoke from `public, anon, authenticated` before granting narrow privileges.
4. Treat consent columns as first-class; never widen prayer/health access without explicit user consent.
5. Add fields with safe defaults and backfill logic; avoid destructive ALTERs and circular dependencies (mind `financial_transactions` dump warning, `MIHWAR-DAILY-USE-READINESS-REPORT.md:81`).
6. Test against `mihwer-isolated-test` only — guards reject the personal project/host (`scripts/isolated-test-guard.cjs`, `MIHWAR-DAILY-USE-READINESS-REPORT.md:31, 40`).
7. Verify restore into a **separate disposable stack** first; never `supabase db reset` or `docker volume rm/prune` on the personal environment (`MIHWAR-DAILY-USE-READINESS-REPORT.md:73`).
8. Keep secret material outside the repository (`~/MihwarPersonal/supabase/.env` mode 600, `MIHWAR-DAILY-USE-READINESS-REPORT.md:23`).

---

## 7. Recommended sync model (vision, not implemented)

- **Server is authoritative** for account data; device storage is a cache, never a second truth.
- **Outbox** for writes attempted while offline: store operation, entity, payload, version snapshot, timestamp, and a user-visible pending badge. Replay on reconnect with `expected_version`.
- **Conflict states**: `saved`, `pending`, `conflict (server changed)`, `failed (retry)`, `requires sign-in`. Show them inline on the record and in a global sync status menu.
- **Backups**: scheduled logical dump + documented restore drill; expose "last backup" in More → Backups; keep one verified restore evidence file.
- **Cross-device**: keep SARH link for entitlement; add explicit opt-in account data sync only when there is a hosted, authenticated endpoint and a consent/privacy policy — never via Gist or unauthenticated storage.
- **Export/delete**: self-service data export and account deletion are currently missing (`MIHWAR-PRODUCT-INVENTORY.md:133`) and should precede any "sync" marketing.

---

## 8. Acceptance gates before calling data trustworthy

1. Full browser journey on a **separate test account**: sign in → create journey → task/habit/prayer/note writes → reload → verify via independent DB read.
2. Session expiry + renewal + failed renewal in browser.
3. RLS behavioral matrix across all tables and roles (two users, anonymous, expired).
4. Backup restore into a disposable stack with recorded checksums and row counts.
5. Offline write → reconnect → replay → conflict dialog test (after outbox exists).
6. Confirm no mock data appears in any authenticated state.
