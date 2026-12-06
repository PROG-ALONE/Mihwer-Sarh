# Mihwar-only Backend & API Audit (Agent 2)

Date: 2026-12-05. Scope: `/Volumes/SSD1/sarh-site (1)/Mihwer-Sarh` only. Read-only review; **no source, SQL, config, test, `.env`, or Git state was changed by this agent**. The only file created is this report.

## 1. Method and status of evidence

- Inspected `api/_lib/{identity,mihwar-data,mihwar-attachments,access}.js`, `api/v1/{[resource],access,attachments,auth-config}.js`, `scripts/local-personal-server.cjs`, `frontend/api-client.js` and the frontend callers (`task-repository.js`, `module-records.js`, `task-slice.js`, `owner-panel.js`, `day-sources.js`, `auth.js`).
- Ran `npm test` once (read-only): **396 pass / 0 fail / 14 skipped**. The 14 skips are live-integration tests gated on an allow-listed isolated deployment + bearer tokens (`frontend/server.integration.test.cjs:8-13,89,148`; `frontend/module-records.integration.test.cjs:16,72,178,230,313,564,676,749`). Therefore **no real database/network API behavior was verified in this run**; statements about live RLS/RPC behavior below are either verified by unit tests with mocked `fetchImpl`, or are explicitly labelled documented claims.
- Per instruction, no external connections were made. The "real `auth-config` endpoint returns HTTP 200" item is accepted from the task context, not re-verified here.
- Ran two small in-process probes with mocked `fetchImpl` (no files written) to confirm edge-case behavior; results are recorded below.

## 2. Verified facts (API behavior, not architecture)

| Area | Verified behavior | Evidence |
|---|---|---|
| Auth | Bearer token is verified server-side at `/auth/v1/user`; email or phone must be confirmed; permissions are derived from `get_own_access_status`, never from client input. | `api/_lib/identity.js:89-181`; `api/backend.test.cjs:47-138` |
| Linked mode | `SarhIdentityProvider` calls SARH licensing, then syncs via `sync_sarh_linked_access`; write permission requires `lifetime`/`trial_active`; otherwise read-only. | `api/_lib/identity.js:25-78` |
| Fail closed | Missing/untrusted Supabase config, unknown access status, invalid identity, inactive profile, and unavailable identity adapters all return 401/403/503 with a code, no stack/SQL details. | `api/_lib/identity.js:95-113,127-143,255-282`; `api/_lib/mihwar-data.js:82-87`; `api/backend.test.cjs:38-45,140-162,939-947` |
| Resource surface | 51 resources registered; writes force `owner_id` from verified profile, reject caller-supplied owner/version/id fields, and require `expected_version` for PATCH (`409 version_conflict` on stale versions). | `api/_lib/mihwar-data.js:5-59,64,104-111,344-391,419-421`; `api/backend.test.cjs:655-700,875-937` |
| Special RPCs | `habit-records` POST/PATCH and `subscription-occurrences` POST/PATCH go through fixed RPCs; `delete-prayer-records`/`delete-health-records` ignore client bodies and call fixed owner RPCs. | `api/_lib/mihwar-data.js:319-330,363-386,160-177`; `api/backend.test.cjs:556-653,753-779` |
| Attachments | Three-step `prepare` → signed PUT → `finalize` with byte-size/magic-byte/SHA-256 checks, staging-then-promotion, second entitlement check before promotion, short-lived download signing, owner-scoped list/metadata/delete. | `api/_lib/mihwar-attachments.js:214-293,304-412,414-481`; `frontend/api-client.js:145-241` |
| Access/admin | `status`, `start`, `redeem`, 10 admin actions call fixed RPCs; redemption codes are hashed client-invisible; admin RPC owner enforcement is in the database (`require_owner()`), not in the API layer. | `api/_lib/access.js:68-132,139-193`; `supabase/migrations/20261122000000_owner_admin.sql:174-195`; `api/access.test.cjs:31-97,135-219` |
| Frontend contract alignment | Every resource name used by the frontend exists in backend `RESOURCES`; only `reminder-rules` and `task-occurrences` are backend-only/unused by these front-end files. Envelope `{ data: ... }` matches `api-client.js:127` (including numeric RPC results used by `module-records.js:1242-1247`). | `api/_lib/mihwar-data.js:5-59`; `frontend/api-client.js:111-127`; `frontend/module-records.js:1242-1247` |
| Calendar all-day filter | `all_day_date_from`/`all_day_date_to` are only accepted together with a valid `overlap_from`/`overlap_to` pair. Direct probe: all-day pair alone → `400 validation_failed`; with overlap pair → `200` and the expected `or` filter. This matches the documented contract, so it is **not a bug**, but see the test-coverage note below. | `api/_lib/mihwar-data.js:274-282`; `MIHWAR-API-CONTRACTS.md:51`; probe 2026-12-05 |
| SARH status normalization | Raw SARH statuses (`lifetime`, `revoked`) are normalized to `activated`/`trial_expired` by `get_own_access_status()` before reaching the API, so the frontend whitelist (`trial_not_started`, `trial_active`, `trial_expired`, `activated`, `suspended`) is consistent. No bug here. | `supabase/migrations/202612020001_trial_48_hours.sql:3-19,32-49`; `frontend/task-slice.js:408` |

## 3. Concrete gaps and bugs (ranked)

### G1 — Error response contract has drifted from the documented standard (medium)
The contract documents `error.message`, `fields`, `request_id`, `retryable` and codes such as `idempotency_conflict`, `rate_limited`, `dependency_unavailable`, `upload_rejected` (`MIHWAR-API-CONTRACTS.md:57-71`). Actual handlers return only `{ error: { code } }` (`api/_lib/mihwar-data.js:78-87,424-427`; `api/_lib/access.js:7-13,189-192`; `api/_lib/mihwar-attachments.js:29-38,519-522`), and `auth-config` returns a plain string error (`api/v1/auth-config.js:7,13,20,28`). There is no `request_id`, so the documented request tracing/observability is absent.
**Safe local fix:** add optional metadata fields to the shared `response()` helpers without changing existing `code` values or status codes; align `auth-config` to `{ error: { code } }` only if the auth UI is updated in the same local change.

### G2 — 405 responses omit `Allow` (low)
`auth-config` sets `Allow: GET` (`api/v1/auth-config.js:5-7`), but the data, access and attachments handlers return 405 without an `Allow` header (`api/_lib/mihwar-data.js:161,393`; `api/_lib/access.js:152,161`; `api/_lib/mihwar-attachments.js:518`). RFC 7231 expects it. Also, `POST /api/v1/attachments?action=<unknown>` returns 400 (`parseBody` at `mihwar-attachments.js:503`) rather than 405 (`:518`) because body parsing precedes action dispatch.
**Safe local fix:** add `Allow` in each handler's 405 branch and validate `action` before `parseBody`.

### G3 — "Disabled search/voice/add in account mode" is a UI design decision, not a missing-backend regression (medium clarity issue)
Verified: on server/account screens all `.top-actions` buttons are disabled (`app.js:264`); search is explicitly prototype-memory-only (`app.js:54,524-540`; `CURRENT-STATE.md:99`); voice is explicitly not connected (`app.js:55,541`; `CURRENT-STATE.md:100`); quick-add is prototype-only while server-side add lives in module/task forms (`app.js:542`; `CURRENT-STATE.md:101`; `frontend/module-records.js:631-636`, `frontend/task-repository.js:127-152`). There is no search or voice endpoint in `RESOURCES` or any `api/v1` route.
So: **add has backend support** (just not through the demo quick-add button); **search and voice have no backend support at all**. The claim "likely due to missing backend support" is only true for search/voice.
**Safe local fix:** either label the disabled controls explicitly in the UI, or add a new owner-scoped, bounded read-only `search` resource/RPC (never widen existing GET filters); do not re-enable voice without a deliberate external-service decision.

### G4 — Documented atomic operations are not exposed by the API (low; documentation drift)
`MIHWAR-API-CONTRACTS.md:116` describes `GET /v1/journeys/{journeyId}/timeline`, `:178-179` describe `POST /rpc/record_transaction` and `/rpc/record_subscription_payment`, `:82` describes `/rpc/record_prayer`, `:185-188` describe `/functions/v1/attachment-upload-intent` and `/attachment-finalize`. None exist as routes; no `record_transaction`, `record_subscription_payment`, `record_prayer`, `revise_habit` or `transition_task_occurrence` function exists in `supabase/migrations/` (grep 2026-12-05). Actual equivalents: timeline is assembled client-side; financial transactions are read-only (`api/_lib/mihwar-data.js:57`; `frontend/module-records.js:339`); subscription payments are only partially represented by `transition_own_subscription_occurrence` (`mihwar-data.js:363-374`); attachments use `/api/v1/attachments?action=prepare|finalize` (`mihwar-attachments.js:504-507`). Several of these are explicitly marked "proposed/not implemented" in the same document (`:16,81,170`), so this is drift, not a production regression.
**Safe local fix:** mark the proposed contracts as such in the doc, or expose only the needed operations as new narrow RPC-backed routes after local tests.

### G5 — Local server serves stale build output (medium for local verification only)
`scripts/local-personal-server.cjs:19` sets `STATIC_ROOT = build-output`, but source files are newer than their built copies: `frontend/task-slice.js` (Dec 2 10:56) vs `build-output/frontend/task-slice.js` (Dec 1 13:35), same for `module-records.js` and `auth.js`; `diff` shows real differences (e.g. built `task-slice.js` still says "72 hours" and lacks read-only/SARH notice code). Vercel rebuilds at deploy time (`vercel.json:2`), so this affects only the local personal server.
**Safe local fix:** run `npm run build` before `npm run start:personal`. No source edit needed.

### G6 — Linked-mode `start` action is semantically a read (low)
`api/_lib/access.js:156` maps `POST action=start` to the read RPC `get_own_access_status` when `MIHWAR_SARH_MODE=linked`, and the permission gate at `:164-168` requires `data:write`, so a read-only linked user gets 403. In practice the DB never returns `trial_not_started` in linked mode (`supabase/migrations/202612020001_trial_48_hours.sql:3-19`), so the frontend (`frontend/task-slice.js:402-406`) will not call it. Low impact, but confusing contract.
**Safe local fix:** return 405/409 for `start` in linked mode instead of calling a read RPC.

### G7 — Finalize revalidation failure can leave a staged object pending (low)
`api/_lib/mihwar-attachments.js:350` calls `revalidate()`; if that call throws (network/503) or returns a different user (`:351`), no cleanup is attempted, leaving the staged object and `pending` metadata. Legitimate uploads are eventually bounded by the staging policy (`supabase/migrations/20261202130000_attachment_upload_staging.sql`, 2-hour window asserted in `api/backend.test.cjs:994`), but there is no immediate compensatory cleanup.
**Safe local fix:** wrap `revalidate()` in try/catch and call `cleanupPending()` on thrown errors, preserving the original error code.

### G8 — Minor consistency issues (low)
- Local `auth-config` omits `sarhAccountOrigin` (`scripts/local-personal-server.cjs:126-131`) while production includes it (`api/v1/auth-config.js:37`); harmless in standalone local mode.
- Vercel route handlers set only the two body headers (`api/v1/[resource].js:16-19`, `access.js:16-19`, `attachments.js:16-18`) while the local server also sets `x-content-type-options: nosniff` (`local-personal-server.cjs:46-53`).
- No rate limiting or idempotency keys anywhere; documented as future work (`MIHWAR-API-CONTRACTS.md:168,203`).
- Relationship cursor rules are validated but not directly asserted for the "all-day pair without overlap" case (`api/backend.test.cjs:498` rejects `{...eventRange, all_day_date_from}` because `all_day_date_to` is missing, not because overlap is missing). Add a focused regression test if this behavior matters.

## 4. Claims explicitly not verified in this run

- Live database RLS isolation, RPC transactionality, real storage promotion, real JWT verification against a hosted project, and cross-account isolation: the relevant integration tests are skipped (`frontend/server.integration.test.cjs:89,148`; `frontend/module-records.integration.test.cjs:72,178,230,313,564,676,749`); unit tests use mocked `fetchImpl` only.
- "Real `auth-config` HTTP 200": accepted from task context; no external request made by this agent.
- The proposed RPC/Edge-Function contracts in section G4 are documented intentions, not deployed behavior.

## 5. Conclusion

The implemented API is internally consistent, fail-closed on identity/ownership, and well covered by 396 unit tests. No high-severity API bug was found in the read-only review. The actionable items are contract/observability drift (G1), HTTP niceties (G2), clarity around the intentionally disabled demo controls (G3), stale local build output (G5), and two narrow robustness improvements (G6, G7). All proposed fixes are additive/local and require no schema or secret changes.
