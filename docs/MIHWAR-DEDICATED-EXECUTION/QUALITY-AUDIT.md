# Mihwar-only Dedicated Execution — Testing, Security & Quality Audit

**Agent:** Agent 6 (Testing, Security & Quality)  
**Date:** 2026-12-05  
**Scope (read-only):** `/Volumes/SSD1/sarh-site (1)/Mihwer-Sarh` only.

## 0. Rules observed

- No source file, SQL, config, test, `.env`, or Git state was modified. No git writes.
- No external connections were made. No tests were re-run (per instruction: do not re-run previously successful tests without reason).
- No secret values were printed. `.env.local` was inspected **by key name only**.
- Only this report file was written. Target directory already existed; no prior `QUALITY-AUDIT.md` existed.

Method: static source/test inspection with `file:line` evidence. Dynamic test totals quoted from the task context are labelled **claims**, not re-verified facts.

---

## 1. Verified facts vs claims

### 1.1 Verified this session (static evidence)

| Fact | Evidence |
|---|---|
| 45 `*.test.cjs` files exist | `find . -name '*.test.cjs'` (root 16, `api/` 6, `frontend/` 19, `scripts/` 4) |
| 15 pgTAP `*.test.sql` files exist | `supabase/tests/*.test.sql` (15 files); `scripts/test-isolated-pgtap.cjs:22-28` runs them via `supabase test db` |
| `npm test` runs only `.test.cjs` files | `package.json:9` — `node --test *.test.cjs api/*.test.cjs frontend/*.test.cjs scripts/*.test.cjs` |
| `node_modules` is present, so pure-unit suites are locally runnable | `ls -d node_modules` → present |
| 13 explicit skip markers found statically | `frontend/module-records.integration.test.cjs:72,178,230,313,460,564,676,749` (7); `frontend/server.integration.test.cjs:89,148,160,233,288` (5); `api/attachments.local.integration.test.cjs:30` (1) |
| `api/v1/auth-config.js` is the **only** v1 adapter directly required by a test | `grep 'require(.*v1/' *.test.cjs api/*.test.cjs ...` → only `api/auth-config.test.cjs:5` |
| Token is passed only in `Authorization`/`apikey` headers to Supabase; no session token in URL construction | `api/_lib/identity.js:44,120,159,271`; `api/_lib/mihwar-data.js:123-128`; `api/_lib/mihwar-attachments.js:115-120,137-145`; `frontend/api-client.js:101-110` |
| Only signed **storage** tokens are placed in a URL (not auth tokens) | `api/_lib/mihwar-attachments.js:275-277` (upload), `:398-411` (download, `expiresIn: 60`) |
| Test-identity provider is hard-disabled outside test mode | `api/_lib/identity.js:184-187`; asserted at `api/backend.test.cjs:164-183` |
| No embedded service-role JWT marker found | scan for base64 role marker `c2VydmljZV9yb2xl` in `.js/.cjs/.html/.json/.md` → none |
| Client app code never references the service-role env var | name-only scan: `api/_lib/identity.js`, `api/auth-config.test.cjs`, `api/sarh-identity.test.cjs`, `api/attachments.local.integration.test.cjs`, `scripts/local-browser-harness.cjs`, `scripts/test-local-api-integrations.cjs`, `build-output/vendor/supabase.umd.js` (library identifier, 21 occurrences). No `app.js`/`frontend/*.js` client module matches. |
| No CORS headers anywhere in source | no `access-control-allow-*` in `api/`, `frontend/`, `app.js`, `vercel.json`; responses set only content-type + cache-control: `api/_lib/access.js:7-12`, `api/_lib/mihwar-data.js:78-80`, `api/_lib/mihwar-attachments.js:29-38`, adapters copy only those two: `api/v1/[resource].js:17-18`, `api/v1/access.js:17-18` |
| No application-level rate limiter / no repo rate-limit config | no limiter in `api/`; `vercel.json:9-12` only sets `maxDuration: 10`; `supabase/config.toml` has no `[auth.rate_limit]` section |
| Only upstream (Aladhan) 429 is handled/tested | `frontend/live-prayer-service.js:100`; `frontend/live-prayer-service.test.cjs:51-58,61-75` |
| Central link-sync RPC is service-role-only in DB | `supabase/migrations/202612020001_trial_48_hours.sql:96-99` (`revoke ... from public, anon, authenticated; grant ... to service_role`) |
| No pgTAP assertion covers that RPC privilege boundary | `grep 'sync_sarh_linked_access' supabase/tests/*.test.sql` → no match (privilege tests exist for other RPCs: `supabase/tests/mihwar_habit_records.test.sql:40-42`, `mihwar_legacy_store_hardening.test.sql:10-23`, `mihwar_subscription_occurrences.test.sql:52-53`) |
| Browser session uses SDK persistence with PKCE | `frontend/auth.js:258-266`; partial assertions at `frontend/auth.test.cjs:295-298` (storageKey, persistSession, autoRefreshToken, detectSessionInUrl — **`flowType` not asserted**) |
| Refresh-rotation replay guard exists and is unit-tested | `frontend/auth.js:190-232`, invalid-code set at `:22`; tests `frontend/auth.test.cjs:121-171` |
| API client retries only 502/503/504 on GET | `frontend/api-client.js:19,91,124,135`; GET-only retry test at `frontend/api-client.test.cjs:63` |
| Isolation guard blocks personal environment | `scripts/isolated-test-guard.cjs:3-36`; enforced by `scripts/test-isolated-pgtap.cjs:15-20`, `scripts/test-local-api-integrations.cjs:88-102`, `frontend/server.integration.test.cjs:15-27`, `frontend/module-records.integration.test.cjs:20-35` |
| `.env.local` key names (values never read/printed) | only `VERCEL_OIDC_TOKEN` present; no `SUPABASE_*`, `SERVICE_ROLE`, `DATABASE_URL`, or `JWT_SECRET` key names in that file. `.gitignore:2-4` ignores `.env`, `.env.*`, except `.env.example`. |

### 1.2 Claims (not re-verified in this session)

- **"396 pass, 0 fail, 14 skipped" from a prior `npm test`** — user-provided context. I did not re-run. Static explicit skip markers total **13**, so the 14th skip was not located statically (could be a dynamic/subtest skip). No contradiction asserted; counted differently.
- **"Real API auth-config, RLS and login were verified separately"** — user-provided context. I found supporting *evidence artifacts* (`docs/COMPREHENSIVE-FULL-SYSTEM-CLOSURE/acceptance-evidence/{auth-results.json,rls-results.json,auth-test-snapshot.py.txt,rls-test-snapshot.py.txt}`) but did not execute them and cannot independently confirm their runtime results.
- **`MIHWAR-SECURITY-MODEL.md:77` lists `rate limit` as a required control** — this is a *requirement/claim*. No implementation or config implementing it was found in the repository (see 1.1). Documentation drift, not proof of enforcement.

---

## 2. Test inventory and classification

### 2.1 Mock-based unit tests (in-process fakes; prove logic, not live services)

- Root algorithmic/engine suites (16 files): `celestial.test.cjs` (11 tests), `habit-engine.test.cjs` (9), `progress-*.test.cjs` (19+7+8), `journey-timeline.test.cjs` (10), `extended-*.test.cjs` (9+4), `immersive-journey.test.cjs` (9), `scroll-gesture.test.cjs` (5), `station-task-archive.test.cjs` (2), `system-log.test.cjs` (2), `task-priority.test.cjs` (4), `activities-preview.test.cjs` (1). No network; pure computation/DOM stubs.
- `frontend/module-records.test.cjs` (59 tests), `frontend/task-slice.test.cjs` (26), `frontend/daily-worship.test.cjs` (14), `frontend/api-client.test.cjs` (11), `frontend/task-repository.test.cjs` (11), `frontend/app-routing.test.cjs` (9), `frontend/day-sources.test.cjs` (9), `frontend/live-prayer-service.test.cjs` (7), `frontend/prayer-summary.test.cjs` (2), etc. — fake `fetchImpl`, fake `vm` DOM, or in-memory repositories.
- `api/backend.test.cjs` (33), `api/access.test.cjs` (10), `api/attachments.test.cjs` (18), `api/sarh-identity.test.cjs` (3) — inject `fetchImpl`/`createTestIdentityProvider()`; still exercise real handler logic, but **no real network** (`api/backend.test.cjs:31-36,47-70`; `api/sarh-identity.test.cjs:17-35`).
- `frontend/auth.test.cjs` (29) — fake Supabase SDK and fake fetch (`frontend/auth.test.cjs:9-90`).

### 2.2 Real code, in-process (no network)

- `api/auth-config.test.cjs` (4 tests) calls the actual `api/v1/auth-config.js` handler with a fake response object: `api/auth-config.test.cjs:5,18-54`. Verifies fail-closed 503, 405, anon-key exposure, and absence of `service_role` in body (`:53`).

### 2.3 Real-service tests (gated; skipped by default)

- `frontend/server.integration.test.cjs` — 5 tests, all `{ skip: !configured && ... }` (`:89,148,160,233,288`); requires `MIHWAR_INTEGRATION_API_URL`, bearer tokens, `MIHWAR_INTEGRATION_ENV=isolated-test`, allowed host (`:8-13`), HTTPS/localhost + exact host match (`:15-27`).
- `frontend/module-records.integration.test.cjs` — 8 tests, 7 skipped via `{ skip: !configured }` (`:72,178,230,313,460,564,676,749`); requires two tokens + Supabase URL/anon key + host allowlists (`:11-18`).
- `api/attachments.local.integration.test.cjs` — 1 test, `skip: !workdir` (`:29-32`); uses real local Supabase (`supabase status`), real fetch, and local service-role key for admin setup (`:38-45`), guarded by project-id/config assertions (`:33-41`).
- 15 pgTAP files (≈230 assertion calls, `extensions.plan(...)`, e.g. `supabase/tests/mihwar_rls.test.sql:5,7-39`) — real DB, run only through `npm run test:db` → `scripts/test-isolated-pgtap.cjs:9-20,22-28`.

**Key coverage observation:** the default `npm test` result is dominated by mock-based unit tests; all real API/DB proof is either a separate command or skipped unless explicitly configured.

---

## 3. Security boundary review

### 3.1 Token handling — verified positives

- Strict bearer parse: `/^Bearer ([^\s]+)$/i`, rejects missing/malformed headers (`api/_lib/identity.js:215-220`).
- Server-side verification against Supabase `/auth/v1/user`, requires confirmed email or phone, rejects invalid UUID/unconfirmed identity (`api/_lib/identity.js:93-143`).
- Client-supplied identity fields are ignored; identity is rebuilt from provider output and frozen (`api/_lib/identity.js:235-241`); asserted at `api/backend.test.cjs:185-193`.
- Access tokens forwarded as bearer to PostgREST for RLS (`api/_lib/mihwar-data.js:119-128`); no use of service key on the data path.
- Refresh replay/invalidation guard with generation checks and deferred revalidation (`frontend/auth.js:190-232`); tested at `frontend/auth.test.cjs:121-171`.
- `getAccessToken()` returns `null` during recovery cleanup (`frontend/auth.js:720-728`).
- Signed storage URLs use a 60-second expiry (`api/_lib/mihwar-attachments.js:398-411`); test asserts session token is never sent to Storage (`frontend/api-client.test.cjs:84`).

**Gaps:** no test asserts that session tokens never appear in error bodies, console output, or browser resource URLs; `flowType: "pkce"` (`frontend/auth.js:265`) is not asserted (`frontend/auth.test.cjs:295-298`); no unit test covers `Authorization` header arrays/objects (the parser's `typeof === "string"` branch at `api/_lib/identity.js:216`).

### 3.2 `.env.local` (by name only)

- Present, 1267 bytes, gitignored (`.gitignore:2-4`). Only key name found: `VERCEL_OIDC_TOKEN`. No service-role/anon/URL/JWT key names in that file. Values were never read or printed.
- Vercel-deployed environment variables cannot be verified from this scope; do not assume they are absent. Treat `VERCEL_OIDC_TOKEN` as a credential: it must remain untracked and out of build artifacts.

### 3.3 Service-role leakage risk

- Server-side usage is narrow: `MIHWAR_SUPABASE_SERVICE_ROLE_KEY` is read only in `api/_lib/identity.js:36,56-59` to call `sync_sarh_linked_access`; no client module references it.
- DB grants are least-privilege for that RPC (`supabase/migrations/202612020001_trial_48_hours.sql:96-99`), but **no pgTAP test locks this invariant** (§1.1).
- `api/v1/auth-config.js:31-38` deliberately publishes the **anon** key; `api/auth-config.test.cjs:53` asserts `service_role` is not in that one body. No test scans built client bundles for an embedded service-role JWT or the env var name.
- `build-output/vendor/supabase.umd.js` contains the identifier `service_role` 21 times — ordinary library code, not a key; the base64 JWT role marker scan found nothing.
- Local test harnesses legitimately read the local service-role key from `supabase status` output (`scripts/test-local-api-integrations.cjs:99-107`, `api/attachments.local.integration.test.cjs:44`, `scripts/local-browser-harness.cjs:151-157`). These are disposable isolated stacks (guard at `scripts/isolated-test-guard.cjs:3-36`).

**Residual risk:** browser profile directories (`chrome-profile*/`, `quality-evidence/phase*-profile-*/`) exist on disk and may contain persisted auth storage; gitignored (`.gitignore:11-13`) but should be checked/cleaned before any artifact sharing. No values inspected here.

### 3.4 CORS

- No `Access-Control-Allow-*` header is produced anywhere; all API responses carry only `content-type` and `cache-control: no-store` (`api/_lib/access.js:7-12`, `api/_lib/mihwar-data.js:78-80`, `api/_lib/mihwar-attachments.js:29-38`, `api/v1/[resource].js:17-18`, `api/v1/access.js:17-18`, `api/v1/attachments.js:17-18`). `auth-config` sets `Cache-Control: no-store, max-age=0` (`api/v1/auth-config.js:4`).
- Effect: no permissive cross-origin policy — a positive security posture — but also **no explicit, tested CORS contract**. No test asserts absence of wildcard ACAO or that `OPTIONS` is rejected. Note `api/v1/auth-config.js:5-8` handles non-GET with 405 but does not special-case preflight.

### 3.5 Rate limits

- No application-level limiter, no `429` response issued by Mihwar API code, no `[auth.rate_limit]` in `supabase/config.toml`, no Vercel rate-limit config in `vercel.json`.
- 429 is only consumed as an upstream external-provider signal (`frontend/live-prayer-service.js:100`), tested at `frontend/live-prayer-service.test.cjs:51-58`.
- `frontend/api-client.js:19` retry set excludes 429 — a 429 from the Mihwar API would surface as `ApiError(429)` unretried, but **no test covers it**.
- Large-input guards exist but are not rate limits: body caps (`api/_lib/mihwar-data.js:96` 100 KB, `api/_lib/access.js:24` 1 KB, `api/_lib/mihwar-attachments.js:54` 10 KB), pagination caps (`api/_lib/mihwar-data.js:308-311` max 100; `api/_lib/mihwar-attachments.js:414-417` max 100), file size cap 20 MB (`api/_lib/mihwar-attachments.js:8,223-227`).

**Conclusion:** the `rate limit` control claimed at `MIHWAR-SECURITY-MODEL.md:77` is not implemented or tested in this repository.

### 3.6 Error handling

- Consistent fail-closed mapping to stable codes: `api/_lib/access.js:189-192`, `api/_lib/mihwar-data.js:423-428`, `api/_lib/mihwar-attachments.js:519-522`, `api/v1/auth-config.js:12-28`; upstream 5xx → 503 `database_unavailable` (`api/_lib/mihwar-data.js:82-87`).
- No upstream body/token/detail is echoed to clients on generic errors.
- Thin Vercel adapters do not wrap `routeHandler` in try/catch (`api/v1/[resource].js:8-19`, `api/v1/access.js:8-19`, `api/v1/attachments.js:8-19`); inner handlers do catch, so residual exposure is limited to adapter-level serialization failures. Module-load promise creation (`api/v1/[resource].js:6`) has no error boundary either.

---

## 4. Coverage gaps (with target evidence)

| # | Gap | Evidence |
|---|---|---|
| G1 | Vercel request/response adapters (`[resource]`, `access`, `attachments`) have **zero direct tests**; resource is derived from URL path at `api/v1/[resource].js:13`, headers copied at `:17-18`. | only `api/auth-config.test.cjs:5` requires a v1 adapter |
| G2 | No CORS / preflight / security-header tests. | §3.4; grep for `access-control`/`OPTIONS` in `.test.cjs` → none |
| G3 | No rate-limit or 429-from-Mihwar-API test. | §3.5; `frontend/api-client.test.cjs:63` covers only 502/503/504 |
| G4 | No static test that service-role key/JWT cannot enter client bundles or auth-config output across all env shapes. | `api/auth-config.test.cjs:53` is a single-body check |
| G5 | No DB test locking `sync_sarh_linked_access` privileges. | §1.1 (migrations grant service_role; pgTAP has no assertion) |
| G6 | No test asserts `flowType: "pkce"`, token-in-URL absence, or no token in console/resource URLs. | `frontend/auth.js:265`; `frontend/auth.test.cjs:295-298` |
| G7 | Client modules with no direct test: `frontend/sarh-link.js`, `frontend/supabase-sdk-entry.js`, `frontend/data-validation.js`, `frontend/paged-request.js`, `habit-ui.js`, `living.js`, `organizer.js`. | `grep require(...)` across `.test.cjs` → no matches for these |
| G8 | Shipped artifacts not covered: tests import source, while deployment serves `build-output/`, `public/`, `.vercel/output/static/` copies. | `vercel.json:2-3`; three parallel JS trees exist on disk |
| G9 | Real-service suites are gated/skipped by default (12 integration tests + 1 local attachment test), so default green ≠ real-system proof. | §2.3 |
| G10 | No browser-level test for two-user isolation, sign-out storage clearing, or cross-origin fetch rejection. | Existing browser evidence is static snapshots under `docs/COMPREHENSIVE-FULL-SYSTEM-CLOSURE/*` (claim) |

---

## 5. Proposed independent test cases (new files; no source changes required)

All paths are **new test files to be added later** by an authorized agent. Each targets exact existing source lines.

### 5.1 Locally runnable, no external services (unit / static)

| New test file | Layer | Assertions / target lines |
|---|---|---|
| `api/v1-adapters.test.cjs` | Unit | Stub handler factory via `require.cache` before requiring adapters. Assert `resource` derived from URL (`api/v1/[resource].js:13`), `query` passthrough (`api/v1/access.js:13`), status + only two headers copied (`[resource].js:16-19`, `access.js:16-19`, `attachments.js:16-19`), and 401/405 propagation. |
| `api/security-headers.test.cjs` | Unit | With `NODE_ENV=test` + `createTestIdentityProvider()` (`api/backend.test.cjs:3` pattern), call all three handler factories with stub `fetchImpl`; assert no `access-control-allow-*` header, `cache-control: no-store` present (`api/_lib/access.js:7-12`, `mihwar-data.js:78-80`, `mihwar-attachments.js:29-38`), `Allow` on 405, and unsupported `OPTIONS` → 405. |
| `api/token-handling.test.cjs` | Unit | `authorization` as array/object/empty/multi-space → `unauthenticated` (`api/_lib/identity.js:215-220`); fake upstream echoing the token must not appear in handler response bodies (`:235-241`, `api/_lib/access.js:189-192`); verify `databaseAccessToken` is not enumerable in serialized identity (`:235-241`). |
| `api/service-role-boundary.test.cjs` | Static/unit | `fs` scan: `MIHWAR_SUPABASE_SERVICE_ROLE_KEY` only in `api/_lib/identity.js:36,56-59` among app source; no base64 role marker `c2VydmljZV9yb2xl` in `frontend/`, `app.js`, `build-output/static/**` (allow library `build-output/vendor/supabase.umd.js` identifiers only); assert `.gitignore:2-4` still ignores `.env*`; assert all four auth-config env combinations omit `service_role`. |
| `frontend/browser-token-storage.test.cjs` | Unit (vm + fake SDK) | Assert `flowType: "pkce"` (`frontend/auth.js:265`) in addition to existing 295-298 assertions; assert token never added to `URL.searchParams` by `api-client.js:85-89`; assert `getAccessToken()` null during recovery (`auth.js:720-728`); assert no `console.*` call receives a token (`:206,226` are fixed strings). |
| `frontend/api-client-429.test.cjs` | Unit | Fake fetch returning 429 → `ApiError` with `code`/`status=429`, exactly one attempt, no `onAuthStateChange("unavailable")`; contrast with 503 → one retry for GET (`frontend/api-client.js:19,91,121-125,135`). Closes G3 at unit layer. |
| `scripts/source-bundle-parity.test.cjs` | Static | Compare source JS against `build-output/static/**` and `.vercel/output/static/**` copies (byte/hash) and fail on drift; closes G8. Runs with `fs` only. |
| `scripts/test-suite-inventory.test.cjs` | Static | Assert count of `.test.cjs` files = 45 and pgTAP files = 15, every skip marker has an explicit `configured`/`workdir` reason, and every integration test file appears in `package.json:9-17` scripts. Makes skip accounting auditable. |

### 5.2 Requires isolated local Supabase (not "no external services")

| New test file | Layer | Assertions / target lines |
|---|---|---|
| `supabase/tests/mihwar_service_role_rpc_privileges.test.sql` | pgTAP | `extensions.ok(not has_function_privilege('anon','public.sync_sarh_linked_access(uuid,uuid,text,timestamptz,timestamptz)','EXECUTE'))`, same for `authenticated`, and positive for `service_role`; mirrors existing style at `supabase/tests/mihwar_habit_records.test.sql:40-42`. Closes G5. |
| `api/rate-limit.integration.test.cjs` | Integration (gated like `frontend/server.integration.test.cjs:8-27`) | Repeated bad-logins and repeated unauthenticated `/api/v1/*` calls produce 429 with `Retry-After`; **expected to fail today** — documents the missing control from `MIHWAR-SECURITY-MODEL.md:77`. Add only alongside an implementation decision. |
| `api/edge-headers.integration.test.cjs` | Integration (same guard) | `fetch` to isolated deployment: assert no ACAO header, `cache-control: no-store` on all `/api/v1/*`, `OPTIONS` → 405, no stack traces/token echoes in bodies. Closes G2 at runtime. |

### 5.3 Browser / E2E (needs isolated harness + browser)

| New test file | Layer | Assertions / target lines |
|---|---|---|
| `e2e/token-isolation.browser.test.cjs` | E2E | Two browser contexts with two isolated identities; assert B cannot read A's tasks/attachments; after sign-out assert `localStorage["mihwar-independent-auth-v1"]` cleared (`frontend/auth.js:261`); assert no access token in `document.URL`, `performance.getEntriesByType("resource")`, or console. Use only `scripts/local-browser-harness.cjs` with the guard from `scripts/isolated-test-guard.cjs:33-36`. |
| `e2e/cors-preflight.browser.test.cjs` | E2E | From a different origin, issue credentialed `fetch` with `Authorization`; assert browser blocks the response (no ACAO), i.e. no permissive CORS was introduced. |

---

## 6. What can be run locally **without external services**

Safe locally (no network, no external service) — for an authorized runner; I did not execute them:

- `npm test` — all 45 `.test.cjs` files (`package.json:9`). `node_modules` present.
- `npm run test:backend` — `NODE_ENV=test node --test api/*.test.cjs` (`package.json:10`).
- `npm run check:backend` — syntax checks only (`package.json:17`).
- `node --test <single unit file>` e.g. `frontend/auth.test.cjs`, `frontend/api-client.test.cjs`, `api/auth-config.test.cjs`.
- The §5.1 proposed static/unit files (they use `fs`/`vm`/injected fakes).
- Note: `npm run build` (`package.json:7`) is local but **writes** `build-output/` — not run here under the read-only rule.

Requires external/local services (do **not** treat as no-service tests):

- `npm run test:api:local` — needs `MIHWAR_LOCAL_SUPABASE_WORKDIR`, isolated project `mihwer-isolated-test`, `supabase status`, local service-role key (`scripts/test-local-api-integrations.cjs:85-107`).
- `npm run test:storage:local` — needs isolated local Supabase (`api/attachments.local.integration.test.cjs:15-45`).
- `npm run test:db` — needs `supabase` CLI + isolated stack (`scripts/test-isolated-pgtap.cjs:9-28`).
- `npm run test:integration` / remote integration tests — need isolated deployment, bearer tokens, host allowlist (`frontend/server.integration.test.cjs:8-27`, `frontend/module-records.integration.test.cjs:11-35`).
- `npm run start:personal` — **personal environment; explicitly out of scope** (`scripts/isolated-test-guard.cjs:3-8`).

---

## 7. Quality risks summary

1. **Mock/real conflation:** default green suite is mock-heavy; only 1 integration test is real local-service and 12 are skipped by default (G9).
2. **Unguarded invariants:** service-role-only RPC privileges and no-permissive-CORS are security properties with no regression tests (G4, G5, G2).
3. **Documented-vs-implemented drift:** `MIHWAR-SECURITY-MODEL.md:77` requires rate limiting; no implementation/config/test found (§3.5).
4. **Artifact drift:** tests import source while deployment serves three copies of the JS tree (G8).
5. **Credential residue risk:** `.env.local` holds an OIDC token by name; browser profile directories with possible persisted sessions exist on disk (gitignored but present) (§3.2, §3.3).
6. **Adapter blind spot:** thin Vercel handlers have no direct tests and no error boundary (G1, §3.6).

---

## 8. Limitations

- No tests were executed; no runtime pass/fail is asserted in this report.
- No secret values were read; env findings are name-only.
- Vercel dashboard secrets, deployed runtime headers, and live RLS behavior were outside scope; related statements are labelled claims (§1.2).
- Static test counts are approximate (`grep` of `test(` includes nested/helper call sites); the authoritative number remains the prior run's context value (396/0/14), not re-verified here.
