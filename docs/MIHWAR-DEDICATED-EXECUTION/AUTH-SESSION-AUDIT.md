# Authentication & Sessions Audit — Mihwer-only dedicated execution

- Date: 2026-12-05
- Scope: read-only inspection of `/Volumes/SSD1/sarh-site (1)/Mihwer-Sarh` only.
- No source, SQL, config, test, `.env`, or Git state was modified. No external connections made. No secrets printed (only env variable *names* were listed from `.env.local`).
- Baseline not re-tested: real login, session persistence, and journey creation/reload were already verified on 2026-12-05 with `phase7-test@example.test` (evidence: `evidence/mihwer-session-verified.jpeg`). Server stop was a tool timeout (exit 143), not an app failure. Signup is disabled in the `mihwer-personal` local stack ("Signups not allowed"). This audit only records remaining gaps.

## Findings

### 1. HIGH — Deployable/static output is stale and cannot serve the SARH link page
- `scripts/prepare-static-assets.cjs:12,40` lists `sarh-link.html` and `frontend/sarh-link.js` as build inputs, but neither exists in `build-output/` (`find build-output -iname '*sarh*'` → empty).
- `build-output/frontend/auth.js` is 42,592 B (mtime 2026-12-01 13:35) while source `frontend/auth.js` is 47,369 B (2026-12-01 23:56). The build copy lacks the whole refresh-failure invalidation path present in source: `INVALID_REFRESH_CODES` (`frontend/auth.js:21-24`), `guardedAuthFetch` (`:190-210`), `invalidateRefresh` (`:212-232`), and `global.fetch` wrapping (`:259`).
- This matters because `vercel.json:3` sets `outputDirectory: build-output` and `scripts/local-personal-server.cjs:19` serves `build-output` as its static root. A locally served personal stack therefore runs older auth logic and returns 404 for `/sarh-link.html`.
- Additionally, auth-related source paths are currently untracked (`git status --short`): `frontend/auth.js`, `frontend/sarh-link.js`, `sarh-link.html`, `auth.css`, `api/v1/auth-config.js`, `api/auth-config.test.cjs`, `api/sarh-identity.test.cjs`, `build-output/`. A Git-based deploy would omit them until committed.
- Safe fix (owner/CI action, deliberately NOT performed here): run `npm run build` to regenerate `build-output/`, then commit the listed source files before deployment. No source change is required.

### 2. MEDIUM — Signup UI is presented as available while the local GoTrue project rejects it
- `api/v1/auth-config.js:34-35` reports `emailAuthEnabled: true` for any local project unless `MIHWAR_AUTH_EMAIL_ENABLED=false`; `scripts/local-personal-server.cjs:126-131` hardcodes `emailAuthEnabled: true`.
- `frontend/auth.js:131` enables the signup button whenever `emailAuthEnabled !== false`, and `:368-372` only blocks on `=== false`; so the local UI offers "إنشاء حساب" but the call fails with "Signups not allowed" (local Supabase guard is `enable_signup=false`, asserted in `scripts/local-browser-harness.cjs:140-145`, config stub at `:217-222`).
- Owner approval required: enable signup in the `mihwer-personal` Supabase auth config (outside this repository), or explicitly configure email auth as disabled so the UI fails closed with the existing message at `frontend/auth.js:131`. There is no reliable anon-key-only capability probe, so the site cannot detect `enable_signup` itself. No local code change made.

### 3. MEDIUM — Email recovery link is only partially handled; manual OTP form is too narrow
- `frontend/auth.js:264` sets `detectSessionInUrl: false`; initialization only handles a `?code` query parameter and scrubs it (`:304-312`). It does not parse `#access_token=...&type=recovery` fragments used by Supabase recovery links, nor any recovery token in the URL.
- The recovery UI at `:136-137` and validation at `:618-632` require a 6–8 digit code (`pattern="[0-9]{6,8}"`, `^\d{6,8}$`). A long/hex recovery token (or a link-delivered session) cannot be entered.
- The footnote at `:155` says the return code is removed from the address after opening the email link, but only `?code` is removed (`:304-312`); recovery-hash material is left in the URL.
- Safe local fix: accept both flows explicitly — either (a) relax the token pattern/validation to the token format configured in the email template and correct the footnote, or (b) add an explicit `type=recovery` hash handler that calls `auth.setSession(...)` while keeping the recovery-private gating at `:587-616` and `:722,732`. Choice (b) changes the recovery flow, so confirm email-template/session behavior with the owner before implementing.

### 4. MEDIUM — Sign-in forms reject legacy passwords shorter than 12 characters before any server call
- `frontend/auth.js:128-129` puts `minlength="${MIN_PASSWORD_LENGTH}"` (12, see `:20`) on both email and phone sign-in password inputs.
- Actual sign-in validation only requires a non-empty string (`:552-554`, `:465-468`). An existing account created with a shorter password can never submit the form from the UI.
- Safe local fix: remove `minlength` from the two sign-in form templates only, keep it on signup/password-reset (`:131-132,137-138`), and add a DOM-level test (`frontend/auth.test.cjs` currently has no `minlength` assertions).

### 5. MEDIUM — Non-whitelisted refresh/session errors leave a stale session marked "unavailable" instead of expired
- Expiry handling is limited to five error codes (`frontend/auth.js:21-24`) on token-enpoint 400/401/403 responses (`:190-232`); `sessionProvider.getAccessToken()` rethrows any `getSession()` error (`:721-727`).
- `frontend/api-client.js:56-63` converts that to `session_unavailable`/503; `frontend/task-slice.js:500-504` maps 503 to `auth="unavailable"` (retry) rather than `auth="expired"` (re-login). An SDK token that cannot be refreshed for an unrecognized reason remains "stored" and the UI offers retry instead of forcing a new login.
- Safe local fix: in `sessionProvider.getAccessToken()`, narrowly detect auth-invalid errors (e.g. missing/expired session, refresh-token unavailable) and call `forceLoginExpired()` (`:534-549`) before returning `null`; keep transient network errors retryable (existing test at `frontend/auth.test.cjs:152-171` requires that). Add tests for the expired event chain: no test currently references `mihwar:session-expired` even though `auth.js:755-757` listens for it and `task-slice.js:500-503` dispatches it.

### 6. MEDIUM — Core auth/profile/data fetches have no timeout
- `api/_lib/identity.js:117-123` (`/auth/v1/user`) and `:268-274` (`resolveMihwarProfile`) call `fetchImpl` without a signal; `api/_lib/mihwar-data.js:132` (`databaseRequest`) likewise. By contrast the SARH licensing call (`identity.js:42-47`), access-status RPC (`:155-164`), and sync RPC (`:57-65`) use `AbortSignal.timeout(10000)`.
- A hung Supabase endpoint can stall a request until the platform timeout (`vercel.json:9-12` sets 10 s for `[resource]`, but `access.js`/`attachments.js` are not covered) and, in the local personal server, indefinitely.
- Safe local fix: add a shared bounded timeout (e.g. `AbortSignal.timeout(10000)`) to these three fetches; existing tests use stub fetch implementations that ignore extra options, so impact is low. Add a hang-timeout test.

### 7. LOW — SARH link-window request has no freshness bound and no automated test
- `frontend/sarh-link.js:19-25` accepts any `sarh:link-request` message from the configured origin and `window.opener`, with only a 64-hex nonce check; there is no timestamp/TTL, so a stale request can be approved later. `:29-34` re-checks opener/origin at click time and posts the access token to the exact configured origin — the origin/source checks themselves are correct.
- No test file covers `frontend/sarh-link.js` (only `api/sarh-identity.test.cjs` exercises linked identity). `api/v1/auth-config.js:37` correctly returns `sarhAccountOrigin: null` outside linked mode, which the page handles at `frontend/sarh-link.js:10-12`.
- Safe local fix: add a VM-based test harness for origin/source/nonce rejection and approve-after-stale behavior; optionally include an issued-at field in the request and reject after a short TTL in coordination with the SARH side.

### 8. LOW — API identity and DB owner resolution use different claim sources
- API identity is derived from Supabase's `/auth/v1/user` response for the bearer token (`api/_lib/identity.js:117-149`, normalized at `:235-241`).
- DB ownership uses `auth.jwt()->>'sub'` with fallback to `mihwer_user_id` when `sub` is absent (`supabase/migrations/20261123170000_independent_supabase_auth.sql:37-52`, documented at `:80-81`).
- If a custom access-token hook ever omits `sub` and sets `mihwer_user_id` for a different account, API identity and DB-enforced owner could diverge. Existing DB RPC owner checks are otherwise sound (`supabase/migrations/20261122000000_owner_admin.sql:156-172`, tests in `supabase/tests/mihwar_owner_admin.test.sql:26-33`).
- Safe local fix: after Supabase verification, decode (without re-verifying) the JWT payload and reject when a present `sub`/`mihwer_user_id` claim does not equal `user.id`. Removing the DB fallback would require a migration and owner approval; not done here.

## Owner-approval / coordination checklist

1. Regenerate `build-output/` and commit the untracked auth/SARH files before any deploy (finding 1).
2. Decide whether `mihwer-personal` signup should be enabled in Supabase config, or keep the UI honestly disabled (finding 2).
3. Decide the recovery delivery format (numeric OTP vs link/hash session) before changing the recovery UI/copy (finding 3).
4. Coordinate any `sarh:link-request` payload change with the SARH side (finding 7).

## Report path

`/Volumes/SSD1/sarh-site (1)/Mihwer-Sarh/docs/MIHWAR-DEDICATED-EXECUTION/AUTH-SESSION-AUDIT.md`
