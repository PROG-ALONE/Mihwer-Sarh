# Mihwar-only Dedicated Execution — Database, Supabase & RLS Audit

**Agent:** Agent 4 (Database, Supabase & RLS)  
**Date:** 2026-12-05  
**Scope (read-only):** `/Volumes/SSD1/sarh-site (1)/Mihwer-Sarh` only. Two local stacks: `mihwer-personal` (Kong `54341`, DB `54342`) and `mihwer-isolated-test` (Kong `54331`, DB `54332`).

## 0. Rules observed

- No source file, SQL, config, test, `.env`, or Git state was modified. No migrations were executed, no `db reset`/`db push`, no DB writes, no external connections.
- Read-only SQL was run via `docker exec <db-container> psql -U postgres -d postgres -c "SELECT …"` against **local** containers only. No secrets were printed; `.env.local` was inspected **by key name only** (only `VERCEL_OIDC_TOKEN` is present as a key).
- RLS was **not disabled** anywhere; no `ALTER TABLE … DISABLE ROW LEVEL SECURITY` was issued.
- The previously passing two-user RLS behavioral test was **not re-run** (per instruction). Its result is treated as a **documented claim**, not a fresh verification.
- Only this report file was written. The target directory already existed; `DATABASE-RLS-AUDIT.md` was absent, so it was created.

---

## 1. Verified facts vs documented claims

### 1.1 Verified this session (local read-only introspection + source)

| Fact | Evidence |
|---|---|
| 25 migration files exist: 10 tracked, 15 untracked | `git ls-files supabase/migrations` (10); `git status --porcelain supabase/migrations` (15 `??`); `ls supabase/migrations` (25 `.sql`) |
| Both local DBs have **20 applied** migrations, latest `20261201100000` | `SELECT version FROM supabase_migrations.schema_migrations ORDER BY 1` in each container (identical 20-row lists) |
| **5 untracked migrations are not applied in either local DB** | Applied set ends at `20261201100000`; pending: `202612010002`, `202612010003`, `202612020001`, `202612020002`, `20261202130000` |
| Isolated DB: 54 public tables, all with RLS; **53 forced**, `journal_entries` is `relforcerowsecurity=false` | `pg_class` classified by `nspname='public'`, `relkind='r'`, `relrowsecurity`, `relforcerowsecurity` |
| Personal DB: 53 public tables, all with RLS **and all forced** | same query; `force=false` set is empty |
| `journal_entries` exists **only** in isolated-test and has **no source migration** | table set diff `comm -13`; repo-wide grep found it only in `docs/COMPREHENSIVE-FULL-SYSTEM-CLOSURE/acceptance-evidence/catalog-audit.txt:26` and `table-isolation-matrix.md:33` |
| `sarh_linked_access` table **does not exist** in either local DB | `SELECT to_regclass('public.sarh_linked_access')` → NULL in both |
| `access_status()` uses `interval '72 hours'` in **both** local DBs | `pg_get_functiondef(mihwer_private.access_status)` in both; source `supabase/migrations/20261121210000_trial_access.sql:85` and `20261120210000_mihwar_core.sql` |
| 179 policy rows in isolated DB; 178 identical in personal (only `journal_entries|journal_owner_select` differs) | `pg_policies` dumps diffed with `comm` |
| `anon` has **no table privileges** in `public`; `authenticated` has only the granted minimum | `has_table_privilege('anon'/'authenticated', …, 'SELECT/INSERT/UPDATE/DELETE')` over all 54 tables |
| All `public` RPC functions deny `EXECUTE` to `anon`; admin RPCs are granted to `authenticated` but internally guarded | `has_function_privilege('anon'/'authenticated', p.oid, 'EXECUTE')`; `public.admin_access_overview(integer)` calls `mihwer_private.require_owner()` |
| Only bucket is `mihwer-private` (`public=false`) | `SELECT id, public FROM storage.buckets` |
| No views exist in `public` (no view-based RLS bypass surface) | `pg_class` `relkind='v'` filter → 0 rows |
| One SECURITY DEFINER function deviates from the `set search_path=''` standard: `public.save_journal_entry(text,uuid,bigint,text,text,text)` uses `search_path=pg_catalog, public, mihwer_private` | `pg_proc.proconfig`; function body is isolated-only |

### 1.2 Documented claims (quoted, not re-verified)

| Claim | Source |
|---|---|
| Two-user RLS behavioral test passed (each account saw exactly own task; anon 401; cross-account update/delete rejected) | `docs/COMPREHENSIVE-FULL-SYSTEM-CLOSURE/acceptance-evidence/rls-results.json`; task context |
| 213/213 then 207/207 pgTAP tests passed on `mihwer-isolated-test` | `CURRENT-STATE.md:119`, `docs/COMPREHENSIVE-FULL-SYSTEM-AUDIT/EXECUTIVE-SUMMARY.md:18` |
| Q-01 decision: trial = **48 hours** | task context; `NAVIGATION-REDESIGN.md:113` points at `202612020001_trial_48_hours.sql` |
| "SARH account linking … WORKS as identity/entitlement proof" | `CURRENT-STATE.md:88` |
| "Trial/activation/access states … WORKS in tests" | `CURRENT-STATE.md:89` |
| "20 migration files; 54 public tables; RLS on 54, FORCE on 53" | `DATA-AND-SYNC-AUDIT.md:35`; `CURRENT-STATE.md:62` |
| Full CRUD RLS matrix across all 54 tables is `NOT_TESTED` | `DATA-AND-SYNC-AUDIT.md:65`; `ACCEPTANCE-TEST-PLAN.md:22` |

**Important conflict:** `CURRENT-STATE.md:88-89` and `DATA-AND-SYNC-AUDIT.md:17` describe SARH linked access / 48-hour trial as working or synced, but the objects implementing them are absent from both local DBs (verified in §1.1). Those claims can only be true in a different/unrecorded environment, not in the two stacks in scope.

---

## 2. Migration inventory and apply state

### 2.1 Applied vs pending

| # | Migration | Tracked? | Applied in both DBs? |
|---|---|---|---|
| 1–10 | `20261120210000_mihwar_core.sql` … `20261122150000_attachment_note_links.sql` | yes | yes |
| 11 | `20261123170000_independent_supabase_auth.sql` | no | yes |
| 12–18 | `20261127110000` … `20261127170000` (shopping prices, note moments, story onboarding/prayer/sleep/welcome) | no | yes |
| 19 | `20261130100000_disable_story_onboarding.sql` | no | yes |
| 20 | `202612010002_sarh_linked_access.sql` | no | **NO** |
| 21 | `202612010003_sarh_snapshot_ordering.sql` | no | **NO** |
| 22 | `20261201100000_worship_record_keys.sql` | no | yes |
| 23 | `202612020001_trial_48_hours.sql` | no | **NO** |
| 24 | `202612020002_private_storage_trial_guard.sql` | no | **NO** |
| 25 | `20261202130000_attachment_upload_staging.sql` | no | **NO** |

All 15 untracked files are present on disk — **no untracked work is missing**. The gap is purely in the two local databases' `supabase_migrations.schema_migrations` state.

### 2.2 Dependency chain of the 5 pending migrations (verified by reading each file)

1. `202612010002_sarh_linked_access.sql:3-13` creates `public.sarh_linked_access` (RLS + FORCE, revoked from `public/anon/authenticated`) and `:52-64` creates `mihwer_private.read_user_id()`; `:69-75` rewrites **every SELECT policy** in `public`/`storage` from `current_user_id()` to `read_user_id()`.
2. `202612010003_sarh_snapshot_ordering.sql` replaces `public.sync_sarh_linked_access(...)` created in step 1 (depends on step 1's table).
3. `202612020001_trial_48_hours.sql:10,14` changes 72h → 48h, `:22` replaces `read_user_id()` with the "expired users may still read own data" variant, `:96` re-grants the sync RPC to `service_role`.
4. `202612020002_private_storage_trial_guard.sql:46` adds a `BEFORE INSERT OR UPDATE ON storage.objects` entitlement trigger.
5. `20261202130000_attachment_upload_staging.sql` depends on **all** of the above: `sarh_linked_access` (`:151`), `read_user_id()` (`:42,64,70,92,173-174`), and the strict private guard from step 4 whose behaviour it deliberately leaves unchanged. It adds staging bucket/policies (`:66-92`), a second storage trigger (`:166`), and an abort policy/trigger on `attachments` (`:171-197`).

**Ordering hazard:** filenames `202612010002`/`202612010003` sort *before* the already-applied `20261201100000`. A future `supabase db push` applies pending versions in filename order, so it would apply them out of authoring order. Functionally the chain resolves (no conflicting object names were found), but the baseline is inconsistent with the documented "20 migrations" and needs an explicit, reviewed decision before any local application. **No application was performed.**

---

## 3. Schema, RLS posture and grants (verified)

### 3.1 Strong points

- All 53 personal-DB public tables have RLS **and FORCE RLS**; isolated-test has 54/54 with RLS and 53/54 forced. Nothing was disabled.
- `anon` has zero privileges on every public table and zero EXECUTE on every public RPC (`has_function_privilege` checks).
- Ownership predicates are uniform: `owner_id = mihwer_private.current_user_id()` for CRUD, with consent sub-checks on `activity_sessions`, `meal_logs`, `sleep_records`, `prayer_records` (`20261120210000_mihwar_core.sql:924-940`, verified in `pg_policies`).
- `current_user_id()` derives identity from verified `auth.jwt()->>'sub'` (fallback `mihwer_user_id`), requires an existing non-deleted `mihwer_users` row, and returns NULL unless `access_status` is `trial_active`/`activated` (`20261123170000_independent_supabase_auth.sql`, verified in `pg_proc`). All SECURITY DEFINER helpers except the stray journal function use `set search_path=''` and `set row_security=off`.
- Service-only tables (`activation_codes`, `activation_redemptions`, `admin_audit_events`, `discount_code_uses`, `discount_codes`, `idempotency_keys`, `notification_outbox`, `sarh_identity_links`, `user_access`) have **no grants and no policies** — reachable only via definer RPCs.
- Every user-owned table has a composite/simple FK to `mihwer_users` (the only exception is the stray `journal_entries`).

### 3.2 Gaps / policy risks

1. **Stray `journal_entries` in isolated-test only** — `relrowsecurity=true`, `relforcerowsecurity=false`; sole policy `journal_owner_select` keyed on `auth.jwt()` `iss`/`sub`; written by `public.save_journal_entry(...)` SECURITY DEFINER with a permissive `search_path`; helper `mihwer_private.journal_requests` has `rls=false`. No migration/source file creates any of it. FORCE is off because the definer writes need to bypass RLS — so simply forcing RLS here would break that RPC. This artifact will vanish on a DB reset and is not reproducible from source. (Docs record it: `catalog-audit.txt:26`, `table-isolation-matrix.md:33`.)
2. **Latent anon write surface on `storage.objects`** — `mihwer_private_guard_{select,insert,update,delete}` are `TO public` and allow everything with `bucket_id <> 'mihwer-private'`; `anon` holds `SELECT, INSERT, UPDATE, DELETE` on `storage.objects`. Currently contained because the only bucket is private; adding any second bucket would expose anon writes. The pending staging migration adds restrictive guards (`20261202130000_attachment_upload_staging.sql:66-92`) but its condition still permits non-staging buckets for anon, so it does not fully close this. Do not create a second bucket until this is reviewed.
3. **Pending 48h/SARH/staging features cannot be verified locally** — see §5; existing pgTAP tests that assert 48h (`supabase/tests/mihwar_tasks_access.test.sql:44,210,236`, `mihwar_signed_upload_trial_guard.test.sql:31,78-112`) or `read_user_id()`-based policies (`mihwar_private_attachment_storage.test.sql:35,64`) cannot pass against the current 72h/no-SARH baseline.
4. **Write-grant/policy asymmetry (benign but worth noting)** — `habit_records` has INSERT/UPDATE/DELETE policies but only SELECT granted; writes intentionally go through `rpc/create_habit_record` / `rpc/update_habit_record` (`api/_lib/mihwar-data.js:319-330,375-386`). Conversely `activity_sessions` is granted UPDATE with no UPDATE policy, and `prayer_records` is granted DELETE with no DELETE policy; RLS still denies those operations. `financial_transactions` is SELECT-only with no write RPC found in source — writes must be service-role/internal; confirm with the backend owner.

---

## 4. Foreign keys and indexes (verified)

- FK coverage is good: every user table references `public.mihwer_users`, and link tables use composite `(owner_id, …)` FKs (e.g. `attachment_links` has 6 FKs, including `(owner_id, attachment_id) → attachments(owner_id, id)`). This is the second line of defence behind RLS.
- 85 non-primary indexes exist. Only two tables with an `owner_id` column have **no index whose leading column is `owner_id`**:
  - `attachment_links` (RLS-filtered, `authenticated` SELECT/INSERT) — only `pkey(id)`; expect sequential scans as attachment links grow.
  - `discount_code_uses` (service-only, no client grants) — lower priority.
- Representative good indexes confirmed: `attachments_owner_id_id_key`, `tasks_owner_id_id_key`, `tasks_owner_journey_dates` (partial, `deleted_at IS NULL`), `financial_transactions_one_subscription_payment`, `transactions_owner_occurred` (`20261120210000_mihwar_core.sql:697-704,1045`).

---

## 5. Trial duration: verified 72h vs documented 48h

- **Verified:** `mihwer_private.access_status()` in **both** containers contains `a.trial_started_at + interval '72 hours'` and the SARH branch also uses `72 hours`. Source: `20261121210000_trial_access.sql:85,137,221` (the comment still says "exactly 72 hours").
- **Documented decision:** Q-01 / `NAVIGATION-REDESIGN.md:113` require 48h; the fix exists only in source `202612020001_trial_48_hours.sql:10,14,41,48,90` (unapplied in both DBs).
- **Consequence:** local `get_own_access_status()` reports `trial_expires_at = start + 72 hours`, and `current_user_id()` treats a 48–72h-old trial as still active. The API (`api/_lib/identity.js:155`, `api/_lib/access.js:155-156`) simply calls these RPCs, so it inherits the 72h behaviour locally.
- **No migration was applied.** This section is a finding only.

---

## 6. Integration with `api/_lib/mihwar-data.js` (verified by reading source)

- Every REST request is scoped server-side with `{ owner_id: 'eq.' + profile.id }` (`mihwar-data.js:179`); RLS remains the authoritative second layer.
- Client payloads are rejected if they contain `owner_id`, `actor_id`, `user_id`, `mihwar_user_id`, `mihwer_user_id`, `version`, `created_at`, `updated_at` or `id` (`:64,104-111`), and POST injects `owner_id: profile.id` (`:340`).
- Resource→table/mode map (`:5-59`) matches the DB grants/policies: `attachments`/`attachment-links`/`financial-transactions` are read-only; `habit-records` and `subscription-occurrences` writes are routed to RPCs; deletes for prayer/health records use RPCs (`:35-36,160-177`).
- `identity.js:138-148` uses the verified Supabase Auth user UUID as both `subject` and `mihwarUserId`, and passes the same user JWT to PostgREST — consistent with `verified_user_id()` reading `sub`.
- Admin RPCs are reachable by `authenticated` but guarded in SQL (`mihwer_private.require_owner()`), so the API surface does not need special roles.
- **Observation:** `MIHWAR_SARH_MODE=linked` in `access.js:156` selects `get_own_access_status`, but the linked-access RPC/table are absent locally; that branch cannot be exercised against these stacks.

---

## 7. Gaps and risks (severity-ordered)

| # | Severity | Gap | Evidence | Impact |
|---|---|---|---|---|
| G1 | **High** | 5 untracked migrations, including 48h trial and SARH link, are unapplied in both local DBs | `schema_migrations` 20 rows vs 25 files | Docs claim "works"; local behaviour is 72h; SARH/staging tests cannot pass |
| G2 | **High** | Q-01 48h decision not reflected in live DBs | `pg_get_functiondef` 72h; `202612020001:14` unapplied | Trial expiry 24h later than policy |
| G3 | **Medium** | Docs undercount migrations (20 vs 25) and overstate readiness of linked access | `CURRENT-STATE.md:62,88-89`; `DATA-AND-SYNC-AUDIT.md:17,35` | Misleading release evidence |
| G4 | **Medium** | Stray `journal_entries` + `save_journal_entry` exist only in isolated DB, no source migration, FORCE RLS off | `catalog-audit.txt:26`; `pg_class`/`pg_proc` | Non-reproducible schema; one SECDEF deviation from `search_path=''` standard |
| G5 | **Medium** | `anon` has full CRUD on `storage.objects`; public-scoped guard policies allow any non-private bucket | `has_table_privilege`, `pg_policies` | Latent cross-bucket anon write if a new bucket is added |
| G6 | **Low** | No `owner_id`-leading index on `attachment_links` (and service-only `discount_code_uses`) | `pg_indexes`, corrected `pg_index` check | RLS-filtered scans degrade as data grows |
| G7 | **Low** | Grant/policy asymmetry on `activity_sessions`, `prayer_records`; `financial_transactions` has no discovered write path | `has_table_privilege`, policy dump, source grep | Benign denials; finance write path needs owner confirmation |
| G8 | **Info** | Full CRUD RLS matrix still `NOT_TESTED` (beyond the passed two-user task test) | `DATA-AND-SYNC-AUDIT.md:65` | Coverage claim remains narrow |

No finding requires or recommends disabling RLS.

---

## 8. Safe local fixes (proposals only — none executed)

These are recommendations for the orchestrator/owner; **nothing below was applied**.

1. **Decide the pending-migration policy explicitly.** Keep all 15 untracked files intact. If `mihwer-isolated-test` must reflect the 48h/SARH design, take a throwaway copy of the isolated DB first and apply the five pending files **in filename order** there, then verify `access_status()` returns 48h and `sarh_linked_access` exists. Never apply to `mihwer-personal` without a backup and an owner decision.
2. **Update the stale documentation claim** from 20 to 25 migration files and mark SARH linked access / 48h trial as "source-present, not applied in local stacks" until a verified run exists (`CURRENT-STATE.md:62,88-89`, `DATA-AND-SYNC-AUDIT.md:17,35`).
3. **Do not create a second storage bucket** until a restrictive, `authenticated`-only guard (verified owner folder) replaces the permissive `bucket_id <> 'mihwer-private'` clause for non-private buckets. The pending staging migration alone does not close this.
4. **Resolve the isolated-only journal artifact deliberately:** either add a reviewed migration that creates `journal_entries`, `journal_requests`, `save_journal_entry` and policies with `search_path=''`, or let a controlled isolated-DB reset remove it. Do not force RLS on `journal_entries` without also reworking the definer write path.
5. **Plan (not apply) `create index … on public.attachment_links(owner_id)`** in a future reviewed migration; measure with `EXPLAIN` under an `authenticated` role first.
6. **After (and only after) the pending migrations are applied in a disposable DB**, re-run the 48h and `read_user_id()` pgTAP tests that currently cannot pass on the 72h baseline (`mihwar_tasks_access.test.sql:44,210,236`, `mihwar_signed_upload_trial_guard.test.sql:31,78-112`, `mihwar_private_attachment_storage.test.sql:35,64`). Do not repeat the already-passing two-user task isolation test.
7. **Confirm the intended finance write path** with the backend owner; if transactions are meant to be user-created, the current SELECT-only grant and absent RPC are a functional gap, not an RLS issue.

---

## 9. Explicitly not done

- No migration executed; no `supabase db push/reset`; no `INSERT/UPDATE/DELETE/ALTER` statement; no container restarted; no Git operation that writes.
- No RLS disabled, weakened, or tested destructively.
- No repeat of the already-passing RLS behavioral test; no real-user data touched; personal stack used only for read-only introspection.
- No file other than this report was created or modified.
