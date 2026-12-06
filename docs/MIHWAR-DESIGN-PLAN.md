# MIHWAR — Phase A: Rebuild Architecture & Design Plan (Awaiting Approval)

> **Status:** Phase B executed and verified (2026-12-05) without switching any product screen. **D1 and D2 are approved.** D3 behavior is verified (reads persist, writes blocked after the 48-hour trial); its formal acceptance and Phase C execution remain open. No product file, database, migration, Supabase project, Vercel deployment, tab, design, or Git state was changed by the rebuild work.
>
> **Date:** 2026-12-05
> **Companion research:** `docs/MIHWAR-DESIGN-RESEARCH.md`
> **Target:** `index.html → Frontend → Supabase` only. No Python. No backend separate from Supabase. Journey fully exempt.
>
> **Approved navigation:** keep the six existing destinations exactly; no add/remove/reorder. Activities contains two peer modes (Tasks / Habits); Organizer contains two peer modes (Purchases / Subscriptions). Reports and financial framing are hidden from the UI; no table, row, relation, or data is deleted.

---

## 1. Objective and Success Criteria

### 1.1 Objective

Rebuild Mihwar as a technically correct, Supabase-only product with an exceptional Arabic-first UX:

- `index.html` remains the application entry.
- The frontend is modular HTML/CSS/TypeScript built with Vite.
- Supabase is the only backend: Auth, PostgreSQL/PostgREST, Storage, Edge Functions, RLS.
- Vercel hosts the static frontend only.
- Every required product area has its own interaction model inside one Mihwar identity.
- Journey is visually and behaviorally identical; it is not redesigned, reordered, or refactored at the UI level.
- Existing data and product functions are preserved.

### 1.2 Success criteria

1. Opening `index.html` (dev/build preview) boots the app through a Vite module entry; there is no second app entry.
2. No runtime request goes to a custom `/api` backend. Data goes directly to Supabase PostgREST under RLS; privileged operations go to Supabase Edge Functions.
3. No Python appears anywhere in the build, runtime, scripts, or deployment.
4. Every required area is usable: habits, tasks, subscriptions, purchases, big goals, journaling, sign-up/sign-in.
5. No financial section is added. Existing hidden accounting tables are preserved but not exposed through new UI.
6. Journey (`#day/#week/#month/#year`) is pixel- and behavior-identical before/after.
7. RLS cross-user isolation is proven by integration tests for every exposed table.
8. Auth flows (email/password, magic link/OTP, phone where enabled, recovery, verification, sign-out) work against Supabase Auth with no security regression.
9. Empty, loading, error, success, offline, trial-expired, and permission-denied states are designed and tested.
10. The app is fully usable at 390×844, 768×1024, and 1440×900, in Arabic RTL and English LTR, dark and light themes.
11. All existing tests continue to pass, and new tests cover direct data access, auth, storage, and Journey parity.
12. Vercel serves only static assets; no Node/Vercel function is required at runtime.

### 1.3 Non-goals

- No new tabs, routes, navigation levels, or product sections without approval.
- No tab rename/reorder/split without approval.
- No Journey design/content/order/function/interaction changes.
- No payment-provider integration.
- No financial dashboard or accounting section.
- No data migration, deletion, or destructive schema change in Phase A or before a documented backup/rollback plan.
- No passkeys, SSO, social login, or new auth methods unless separately approved.
- No household sharing/invitations unless separately approved and modeled.
- No AI features, offers, recipes, or notification delivery expansion unless approved.

---

## 2. Approved Decisions and Remaining Gate

### D1 — APPROVED (2026-12-05): keep the six existing destinations

No tab is added, removed, renamed, or reordered.

| Visible destination | Approved product responsibility |
|---|---|
| Journey | Exempt; unchanged in design, content, order, functions, and interactions |
| Activities | Two independent peer modes: **Tasks** and **Habits** |
| Paths (desktop) / Goals (mobile) | Big Goals; keep both existing labels and the same route |
| Notes | Journaling; existing note/idea/link/moment kinds remain available |
| Organizer | Two independent peer modes: **Purchases** and **Subscriptions** |
| Settings | Utility only; account, display, prayer, consents, access |
| Auth gate | Sign-up/sign-in; not a tab |

Approved behavior:

- Activities exposes a clear mode switch between Tasks and Habits. Both are first-class; neither is buried as a secondary module.
- Organizer exposes a clear mode switch between Purchases and Subscriptions. Reports is not a peer mode.
- The route set and hash names remain compatible with the current app.
- The desktop/mobile label difference (`مساراتي` vs `أهدافي`) remains until a separate approval.

### D2 — APPROVED (2026-12-05): hide the financial framing, delete nothing

- Remove **Reports** and all financial/accounting framing from the visible Organizer.
- Organizer shows Purchases and Subscriptions only.
- Do **not** delete, rename, migrate, or alter:
  - `financial_accounts`
  - `financial_categories`
  - `financial_budgets`
  - `financial_limits`
  - `financial_transactions`
  - any related rows, relations, policies, or audit entries.
- Do not expose these tables through new UI.
- Subscription cost is contextual information inside Subscriptions (amount, cycle, next renewal), not a finance dashboard.
- No payment-provider integration is added.

> “لا تضف قسماً مالياً” is implemented as: no financial section, no reports, no budgets/accounts/transactions UI. Existing data remains untouched.

### D3 — VERIFIED behavior: trial-expired direct reads (acceptance still open)

Current effective trial is **48 hours**. Data is retained.

Phase B verified on the isolated local stack (see `docs/MIHWAR-PHASE-B-EVIDENCE/RLS-MATRIX.md`):

- after expiry, authenticated reads of own rows continue (direct PostgREST and private Storage);
- writes and new Storage uploads are blocked;
- `get_own_access_status` reports `trial_expired`;
- no data is deleted and no fake payment flow exists.

This matches the recommended behavior. No policy migration is proposed or needed. The owner still needs to formally accept this behavior before Phase D removes the BFF; if a different behavior is required later, work stops and a separate approval is requested.

### Fixed constraints for all phases

1. Journey remains completely exempt.
2. No tab or section is added without approval.
3. No Python.
4. Supabase is the only backend: Auth, Postgres/PostgREST, Storage, Edge Functions, RLS.
5. No real-data changes, migrations, Supabase/Vercel settings changes, or deployment without separate approval.

---

## 3. Target Architecture

### 3.1 Topology

```
Browser
  │
  ├─ index.html
  │    └─ /src/main.ts (Vite module entry)
  │
  ├─ Supabase Auth (supabase-js, PKCE, persisted session)
  │
  ├─ Supabase PostgREST (direct, user JWT, RLS on every table)
  │
  ├─ Supabase Storage (private buckets, owner-scoped policies)
  │
  └─ Supabase Edge Functions (privileged only)
       ├─ access-status / access-redeem (trial, activation, SARH licensing)
       ├─ attachments-finalize / attachments-delete
       ├─ owner-admin
       ├─ auth-config (optional dynamic flags; no secrets)
       └─ notifications / scheduled jobs (if retained)

Vercel
  └─ static build output only (no API functions)

External
  └─ AlAdhan API (prayer times), optional SARH licensing called only by Edge Functions
```

### 3.2 Responsibility split

| Layer | Owns | Must not own |
|---|---|---|
| `index.html` + shell | document entry, root mount points, base meta, font/CSS links | business logic, data access |
| Frontend | rendering, routing, forms, validation, optimistic UI, error/loading states, session UX, access-aware UI | secret keys, authorization decisions, privileged writes |
| Supabase Auth | identity, tokens, verification, recovery, session refresh | profile business logic beyond triggers |
| PostgreSQL + RLS | data integrity, ownership, constraints, versions, audit, consent gating | presentation |
| PostgREST | CRUD API for tables/views/RPCs | custom pricing/licensing decisions |
| Storage | private files, signed uploads, owner-scoped paths | metadata authorization beyond policies |
| Edge Functions | privileged logic: access/licensing, owner admin, attachment finalize, notifications, external SARH | general CRUD that RLS can handle directly |
| Vercel | static hosting/CDN, headers, previews | runtime backend, secrets, database access |

### 3.3 Why Edge Functions are allowed

The user allows Supabase Edge Functions for server logic. They are part of Supabase, not a separate backend. They are used only where the browser cannot be trusted:

- granting/revoking access,
- redeeming activation codes,
- calling SARH licensing with server-held configuration,
- owner/admin operations,
- attachment finalization/checksum/deletion,
- scheduled notifications.

Everything else uses PostgREST + RLS.

---

## 4. Proposed Project Structure

```
/
├─ index.html                      # app entry (kept)
├─ package.json
├─ vite.config.ts
├─ tsconfig.json
├─ vercel.json                     # static-only target
├─ src/
│  ├─ main.ts                      # boot: styles, auth, router, shell
│  ├─ shell/
│  │  ├─ app-shell.ts              # header, nav, auth root, view root
│  │  ├─ nav.ts                    # six destinations, exact labels/order
│  │  └─ journey-mount.ts          # unchanged Journey boundary
│  ├─ router/
│  │  ├─ routes.ts                 # hash routes compatible with today
│  │  └─ router.ts
│  ├─ auth/
│  │  ├─ auth-controller.ts        # existing stages/flows, new UI
│  │  ├─ session.ts                # getSession/onAuthStateChange/refresh
│  │  ├─ auth-view.ts              # split-screen premium gateway
│  │  └─ access.ts                 # trial/activated/expired state
│  ├─ data/
│  │  ├─ supabase.ts               # browser client (anon key only)
│  │  ├─ errors.ts                 # typed error mapping
│  │  ├─ repositories/
│  │  │  ├─ tasks.ts
│  │  │  ├─ habits.ts
│  │  │  ├─ goals.ts
│  │  │  ├─ journal.ts
│  │  │  ├─ purchases.ts
│  │  │  ├─ subscriptions.ts
│  │  │  ├─ settings.ts
│  │  │  └─ access.ts
│  │  └─ realtime.ts               # only if needed; no new feature commitment
│  ├─ state/
│  │  ├─ store.ts                  # small observable store
│  │  └─ selectors.ts
│  ├─ features/
│  │  ├─ activities/
│  │  │  ├─ tasks-view.ts
│  │  │  ├─ tasks-form.ts
│  │  │  ├─ habits-view.ts
│  │  │  └─ habits-form.ts
│  │  ├─ goals/
│  │  ├─ journal/
│  │  ├─ organizer/
│  │  │  ├─ purchases-view.ts
│  │  │  ├─ subscriptions-view.ts
│  │  │  └─ organizer-layout.ts
│  │  └─ settings/
│  ├─ ui/
│  │  ├─ button.ts, field.ts, dialog.ts, sheet.ts, toast.ts
│  │  ├─ empty-state.ts, skeleton.ts, error-state.ts
│  │  ├─ tabs.ts, segmented.ts, card.ts, list.ts
│  │  └─ charts/ (streak grid, progress, renewals)
│  ├─ styles/
│  │  ├─ tokens.css                # follows current emerald/gold identity
│  │  ├─ base.css
│  │  ├─ shell.css
│  │  ├─ modules.css
│  │  ├─ auth.css
│  │  └─ journey-legacy.css        # untouched Journey styles
│  └─ types/
├─ supabase/
│  ├─ migrations/                  # existing 26; additive only if approved
│  ├─ functions/
│  │  ├─ access-status/
│  │  ├─ access-redeem/
│  │  ├─ attachments-finalize/
│  │  ├─ owner-admin/
│  │  └─ auth-config/ (optional)
│  └─ config.toml
├─ tests/
│  ├─ unit/
│  ├─ integration/                 # local Supabase + RLS
│  ├─ e2e/                         # auth + critical flows
│  └─ visual/                      # screenshots, Journey parity
└─ docs/
   ├─ MIHWAR-DESIGN-RESEARCH.md
   └─ MIHWAR-DESIGN-PLAN.md
```

### 4.1 Migration approach

Do **not** big-bang rewrite. Use a strangler sequence:

1. Introduce Vite/TypeScript and a test harness alongside the current static files.
2. Build the shell, router, auth, and data layer for non-Journey surfaces.
3. Move one product area at a time behind the existing hash routes.
4. Keep Journey’s legacy module boundary intact and mount it through a thin adapter without changing its rendered DOM/CSS/behavior.
5. Remove the Node BFF only after direct-Supabase parity and RLS tests pass.
6. Remove legacy files only after the owner approves; Phase A deletes nothing.

### 4.2 Frontend technology choice

- **TypeScript + Vite + native DOM components.**
- No React/Vue dependency unless approved. The current product is DOM-rendered; native modules keep the rebuild close to existing behavior and avoid a second framework migration.
- Path aliases (`@/`) and strict TypeScript.
- CSS custom properties and scoped classes; no CSS-in-JS.
- No external icon/font dependency unless approved; current font stack (`SF Arabic`, `Geeza Pro`, `Noto Naskh Arabic`, system) is retained.

---

## 5. Frontend Architecture

### 5.1 Routing

- Preserve hash routes exactly: `#day`, `#week`, `#month`, `#year`, `#activities`, `#paths`, `#goals`, `#notes`, `#organizer`, `#settings`, plus legacy `#document`, `#sharing`, `#preview`.
- `#paths` and `#goals` resolve to the same goals feature.
- Unknown hash → `#day`.
- Router owns screen mounting, active nav state, focus management, scroll restoration, and document title.
- No route renames. Any rename is gated by D1/D2 approval.
- The router must not mount two screens at once (fixes the current legacy/server duplication).

### 5.2 State

Use a small observable store, not a framework:

```ts
type State = {
  session: SessionState;
  access: AccessState;
  route: RouteState;
  tasks: AsyncSlice<Task[]>;
  habits: AsyncSlice<Habit[]>;
  goals: AsyncSlice<Goal[]>;
  journal: AsyncSlice<JournalEntry[]>;
  purchases: AsyncSlice<ShoppingList[]>;
  subscriptions: AsyncSlice<Subscription[]>;
  settings: AsyncSlice<Preferences>;
  ui: { theme: "dark" | "light"; language: "ar" | "en"; toasts: Toast[] };
};
```

Rules:

- Repositories return typed domain objects.
- Store slices hold `idle | loading | ready | error | stale` and `lastUpdated`.
- Mutations update the relevant slice and invalidate dependent selectors.
- No global mutable `window` state for new code.
- Per-user cache key; clear on sign-out/user change.
- Optimistic updates only for low-risk toggles (task/habit check-off, list check-off) with rollback.

### 5.3 Session management

- Create one browser Supabase client with the anon key only.
- `persistSession: true`, `autoRefreshToken: true`, `detectSessionInUrl: false`, PKCE.
- On boot: `getSession()` → verify user → load access status → render app.
- `onAuthStateChange` handles `SIGNED_IN`, `SIGNED_OUT`, `TOKEN_REFRESHED`, `USER_UPDATED`.
- On `401`: attempt one refresh; if it fails, clear session and show sign-in with a contextual message.
- On sign-out: clear store, unsubscribe realtime, remove user-scoped caches, route to welcome.
- Session expiry and trial expiry are distinct states in the UI.

### 5.4 Error handling

| Condition | UI | Behavior |
|---|---|---|
| Network/offline | inline banner + retry | keep last data, mark stale |
| 401 after refresh | auth screen | clear session, explain |
| 403 access expired | read-only banner | keep data visible if policy allows; block writes |
| 403 RLS/permission | inline error | no retry loop |
| 404 missing record | empty/detail message | no crash |
| 409 version conflict | conflict message | reload record, let user reapply |
| 429 rate limit | toast | backoff, no auto-retry storm |
| 5xx/502/503/504 | error state | retry GET only, bounded |
| Validation | field-level | preserve input |

- Writes are never auto-retried blindly; use idempotency where the schema supports it.
- Every async view has loading, empty, error, and success states.
- No raw Supabase error text shown to users; map to Arabic/English messages and log a safe diagnostic code.

### 5.5 Access and permissions

- Client UI reflects access but never enforces it.
- Authorization is always RLS + Edge Functions.
- `get_own_access_status`/Edge Function returns `trial_active`, `trial_expired`, `activated`, `read_only`, or equivalent.
- Write controls are disabled with an explanation when read-only; direct API writes are still blocked server-side.
- Owner/admin UI is available only through an Edge Function that verifies role server-side.

### 5.6 Data repositories

Each repository:

- wraps `supabase.from(table)` / `rpc`,
- applies user scoping implicitly via RLS (never trusts a client `owner_id`),
- maps snake_case rows to typed camelCase domain objects,
- handles pagination (`limit/offset` or keyset),
- maps errors,
- exposes `list`, `get`, `create`, `update`, `archive/delete` as allowed.

Examples:

```ts
// tasks
list({ from, to, status, priority, cursor })
create(input)
update(id, patch, expectedVersion)
complete(occurrenceId)
archive(id)

// habits
list()
create(input)
update(id, patch)
log(habitId, date, value)
history(habitId, range)

// subscriptions
list()
upcoming(range)
recordRenewal(subscriptionId, occurrence)
pause(id) / resume(id) / cancel(id)

// purchases
lists()
listItems(listId)
addItem(listId, item)
checkItem(itemId, checked)
clearCompleted(listId)

// goals
list()
get(id)
create(input)
update(id, patch)
addMilestone(goalId, milestone)
toggleMilestone(milestoneId)

// journal
list(range, kind)
get(id)
create(input)
update(id, patch)
remove(id)
attach(noteId, file)
```

---

## 6. Supabase Architecture

### 6.1 Auth

- Supabase Auth is the only identity provider.
- Preserve current methods: email/password, email magic link/OTP, phone OTP (if enabled), recovery, set password, verification, sign-out.
- Preserve PKCE and existing security semantics.
- Password minimum 12 (local config); production settings must match.
- Email/phone verification remains required for data access.
- Profile provisioning remains the `auth.users` trigger.
- Add English UI alongside Arabic; no security logic rewrite.
- Do not add passkeys/SSO/social login without approval.

### 6.2 Database reuse

No table rename, drop, or destructive change is proposed. The existing schema already covers the required scope.

| Product area | Primary tables |
|---|---|
| Auth/profile/access | `auth.users`, `mihwer_users`, `user_access`, activation tables |
| Settings | `user_preferences` |
| Habits | `habits`, `habit_revisions`, `habit_records` |
| Tasks | `tasks`, `task_occurrences`, `task_subtasks` |
| Subscriptions | `subscriptions`, `subscription_occurrences` |
| Purchases | `shopping_lists`, `shopping_items`, `purchase_checklist_items` |
| Big goals | `paths`, `stations`, `goals`, `projects`, `project_milestones`, goal link tables |
| Journaling | `notes`, note link tables, `daily_reflections`, `attachments`, `attachment_links` |
| Journey (exempt) | `journeys`, `locations`, plus existing path/station links |
| Operations | `audit_events`, `reminder_rules`, `notification_outbox`, `idempotency_keys` |
| Finance (unexposed) | `financial_accounts`, `financial_categories`, `financial_budgets`, `financial_limits`, `financial_transactions` |

### 6.3 RLS plan

1. **Audit every exposed table** against direct browser access:
   - select/insert/update/delete policy exists,
   - owner predicate is `owner_id = mihwer_private.current_user_id()`,
   - no policy trusts client-supplied `owner_id`,
   - no recursion,
   - `WITH CHECK` matches `USING`.
2. **Verify read-only and append-only tables** are enforced by policy, not just UI.
3. **Verify consent-gated tables** reject writes without consent.
4. **Verify `current_user_id()` behavior** for active, expired-trial, activated, and revoked users.
5. **Add tests for two users** on every exposed table: A cannot read/write B.
6. **Storage policies**: first path segment must equal the user id; private buckets only; MIME/size limits.
7. **No service-role key in the browser.** Only anon key.
8. **Edge Functions** use the service role internally only when required, with explicit authorization checks and no client-controlled owner ids.

If the expired-trial read-only behavior is not supported by current policies, propose a **targeted additive policy migration** after approval. Do not change it in Phase A.

### 6.4 Storage

- Keep private buckets `mihwer-private` and `mihwer-upload-staging`.
- Keep 20 MB limit and MIME allowlist unless a product requirement (e.g., audio journaling) is approved.
- Direct signed upload from the browser to Storage.
- Edge Function `attachments-finalize` verifies:
  - object exists,
  - owner path,
  - size/MIME,
  - checksum/content detection,
  - creates/links attachment metadata.
- Edge Function `attachments-delete` verifies ownership and removes metadata/object consistently.
- Attachments remain linked to notes unless an approved product requirement expands targets.

### 6.5 Edge Functions

| Function | Purpose | Auth check |
|---|---|---|
| `access-status` | trial/activation/SARH status | user JWT |
| `access-redeem` | redeem activation code | user JWT + rate limit |
| `attachments-finalize` | verify upload + metadata | user JWT + owner path |
| `owner-admin` | owner actions, codes, users | owner role verified server-side |
| `auth-config` (optional) | dynamic email/phone flags, SARH origin | public, no secrets |
| `notifications` (if retained) | scheduled outbox delivery | service role + scheduler |

No custom general CRUD function. If a query can be expressed in PostgREST + RLS, it stays there.

### 6.6 RPCs

Keep existing habit/subscription RPCs where they enforce invariants (revisions, renewal occurrences). Expose them directly to authenticated clients only if they validate ownership internally and are covered by tests. Otherwise wrap them in Edge Functions.

---

## 7. Data Migration and Cutover

### 7.1 Principles

- No data migration in Phase A.
- No deletion of tables, rows, files, or legacy code before approval.
- The existing database is the system of record.
- Direct Supabase access must reach parity with the BFF before the BFF is removed.

### 7.2 Cutover sequence

1. **Parity harness:** run the existing app and the new data layer side by side against the isolated Supabase instance; compare reads/writes for each resource.
2. **RLS suite:** two-user isolation, expired trial, consent, storage.
3. **Auth suite:** all stages, refresh, recovery, sign-out.
4. **Journey contract:** capture before/after DOM/screenshots and verify no visual/behavioral diff.
5. **Feature flags:** route new non-Journey features behind a build/runtime flag.
6. **BFF retirement:** remove `api/` from the runtime path only after all tests pass and the owner approves.
7. **Vercel switch:** static-only build; remove Node function config.
8. **Rollback:** keep the previous deployment and database untouched until acceptance.

### 7.3 Risks

- Hidden BFF-only authorization checks.
- RLS gaps on less-used tables.
- Trial-expired read behavior.
- Attachment finalize/checksum parity.
- SARH linked-mode parity.
- Journey data-contract drift.
- Vite asset/path changes.
- Legacy route compatibility.

Each risk has a test and a rollback step in §12.

---

## 8. Environment Variables and Vercel

### 8.1 Public frontend variables (safe to expose)

- `VITE_MIHWAR_SUPABASE_URL`
- `VITE_MIHWAR_SUPABASE_ANON_KEY`
- `VITE_MIHWAR_AUTH_EMAIL_ENABLED`
- `VITE_MIHWAR_AUTH_PHONE_ENABLED`
- `VITE_MIHWAR_SARH_MODE` (mode only; no secret)
- `VITE_MIHWAR_SARH_ACCOUNT_ORIGIN` (public origin only)

The anon key is designed to be public; security comes from RLS. **Never** expose `service_role`.

### 8.2 Server-side Edge Function secrets

- `SUPABASE_SERVICE_ROLE_KEY` (Edge runtime only)
- `MIHWAR_SARH_URL`
- `MIHWAR_SARH_SECRET` (if applicable)
- Any email/notification provider secret

These are set in Supabase, never in Vercel frontend env.

### 8.3 Vercel target

```json
{
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "framework": "vite"
}
```

Plus:

- SPA fallback to `index.html` (hash routing already avoids most rewrites).
- Long-cache hashed assets; no-cache for `index.html`.
- Security headers: CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, frame restrictions.
- No `functions` block.
- Preview and production use separate Supabase projects or clearly separated keys.

> Changing `vercel.json` and the output directory requires approval because it changes deployment topology.

---

## 9. Design System

### 9.1 Identity

Mihwar's current identity is already strong: deep green/teal surfaces, warm gold accents, a journey metaphor, Arabic-first typography. The rebuild refines it rather than replacing it.

Current tokens to preserve/refine (`mihwar-app.css`):

- dark bg `#0c1311`, soft `#111b17`, surface `#16211c`
- line `#2d4038`, strong `#3f5a4f`
- ink `#eef4ef`, muted `#a7b8af`
- accent `#64d6b0`, strong `#36b58b`, soft `#13352a`
- gold `#e4c78c`, blue `#9fc3ef`, danger `#f0a09a`
- radius `16px`, shadow `0 18px 44px #03080666`
- font stack `SF Arabic`, `Geeza Pro`, `Noto Naskh Arabic`, system

Light theme counterparts already exist and should be refined, not reinvented.

### 9.2 Typography

- Arabic-first; no negative letter-spacing for Arabic.
- Display: 32–44px, weight 700, line-height 1.2.
- Section title: 22–28px, 700.
- Body: 15–16px, line-height 1.65.
- Metadata: 12–13px, muted.
- Numerals: tabular for stats, dates, amounts.
- English: same scale, no faux-Arabic styling.
- Avoid more than three weights per screen.

### 9.3 Spacing and layout

- 4/8px spacing scale: 4, 8, 12, 16, 24, 32, 48.
- Page max width aligned with current shell (about 1512px), comfortable reading width for journal.
- 12-column desktop grid; single column mobile.
- Cards: 16–20px radius, 1px line, restrained shadow; no glass everywhere.
- Use logical properties (`margin-inline`, `padding-inline`, `inset-inline`) for RTL/LTR.

### 9.4 Color semantics

- Accent/emerald: primary action, progress, success.
- Gold: attention, milestone, premium accent, not a generic decoration.
- Blue: informational/secondary.
- Danger: destructive/irreversible only.
- Muted: metadata, not disabled text.
- Do not use color alone to convey state; pair with icon/text.

### 9.5 Components

- App shell: brand, six nav destinations, settings utility, account menu.
- Section header: eyebrow, title, one-line purpose, primary action.
- Cards and list rows with clear hierarchy.
- Forms: label above field, helper text, inline error, required indicator, visible focus.
- Segmented control for Tasks/Habits and Purchases/Subscriptions.
- Bottom sheet on mobile for create/edit; side panel/dialog on desktop.
- Toasts for transient success; inline errors for forms.
- Skeletons for loading; designed empty states; retryable error states.
- Progress: ring/bar, streak grid, renewal timeline, goal pace line.
- Destructive confirmation with explicit object name.

### 9.6 Motion

- 150–240ms ease-out for enter/expand; 120ms for press.
- No parallax or continuous background motion behind dense content.
- Respect `prefers-reduced-motion`.
- Focus-visible rings on every interactive element.
- Minimum 44×44px touch targets.

### 9.7 Dark/light

- Both themes use the same semantic tokens.
- Test contrast for text, muted text, borders, and state colors.
- No theme switch that changes layout.
- Persist theme per user preference; fall back to system.

### 9.8 Mobile

- Bottom navigation retained (six destinations) but labels shortened only with approval.
- Safe-area insets.
- Sticky primary action per section.
- Bottom sheets for forms.
- One-handed check-off and quick add.
- No horizontal scrolling for primary content.

### 9.9 Accessibility

- Semantic landmarks, headings, lists, and forms.
- One `<h1>` per screen.
- Visible focus, keyboard order, Escape handling in dialogs.
- `aria-live` for async status, not duplicated announcements.
- Error messages linked to fields.
- Arabic/English `lang` and `dir` updates.
- Reduced motion and high-contrast checks.

---

## 10. Per-Section Design Concepts

Each section gets an independent interaction model inside the same design system. None adds a new tab.

### 10.1 Tasks (inside Activities)

**Concept:** “Today's focus, with a calm backlog.”

- Hero: date, completion summary, one primary “إضافة مهمة”.
- Segmented control: Tasks / Habits.
- Views: Today, Upcoming, All/Projects; filters for priority and status.
- Task row: checkbox, title, project/area, due date, priority; tap opens detail sheet.
- Quick add with title + date + priority; advanced fields in the sheet.
- Detail: subtasks, notes, reschedule, archive.
- Completion is immediate and reversible.
- Empty: “ما الذي تريد إنجازه اليوم؟” with one example task.
- Do not duplicate Journey's daily path; link conceptually, not visually.

**Uses:** `tasks`, `task_occurrences`, `task_subtasks`.

### 10.2 Habits (inside Activities)

**Concept:** “Consistency you can see.”

- Hero: today's check-in count, current streak, success rate.
- Habit rows: icon/color, name, cadence, today's check, streak.
- Detail: schedule, history grid, best streak, notes.
- Check-off with undo; missed-day handling without shame.
- Empty: “ابدأ بعادة واحدة صغيرة” with a suggested cadence.
- Statistics secondary to today's check-in.

**Uses:** `habits`, `habit_revisions`, `habit_records`.

### 10.3 Subscriptions (inside Organizer)

**Concept:** “Renewal horizon.”

- Hero: next renewal + count of upcoming renewals.
- Timeline grouped by week/month; days-until-renewal is the dominant metric.
- Card: service, amount/cycle, next date, status.
- Detail: manual “تسجيل تجديد”, pause/resume/cancel, notes, occurrence history.
- Manual renewal is explicit; no payment-provider claim.
- Cost summary is contextual and secondary; no financial dashboard.
- Empty: “أضف أول اشتراك لتتابع موعد تجديده”.

**Uses:** `subscriptions`, `subscription_occurrences`.

### 10.4 Purchases (inside Organizer)

**Concept:** “A live list, not an expense log.”

- Hero: active lists with item counts.
- List detail: quick add, category groups, unchecked first, checked collapsed.
- Item row: check-off, quantity, note; large touch targets.
- Add multiple quickly; clear completed with confirmation.
- Sharing is **not** added unless approved; no “who added it” claims.
- No accounts/budgets/transactions.
- Empty: “أنشئ قائمة تسوق أولى” with example categories.

**Uses:** `shopping_lists`, `shopping_items`, `purchase_checklist_items`.

### 10.5 Big Goals (Paths/Goals)

**Concept:** “A goal story: why → target → pace → next step.”

- Hero: active goals with progress rings and target dates.
- Goal detail: why, outcome, target date, milestones, pace line, next action.
- Milestones as a vertical path; current step highlighted.
- Add/edit goal with outcome, why, target date, milestones.
- Review cadence reminder; no new scheduling engine.
- Preserve paths/stations metaphor where data supports it.
- Empty: “ما الوجهة التي تعمل من أجلها؟”.

**Uses:** `goals`, `paths`, `stations`, `projects`, `project_milestones`, link tables.

### 10.6 Journaling (Notes)

**Concept:** “A daily page and a timeline of your life.”

- Hero: today's date + “اكتب اليوم” + writing streak (if derivable).
- Composer: title, body, mood/tags if supported, attachments, link to goal/project.
- Timeline/calendar: entries by date; “في مثل هذا اليوم” memories using existing dates.
- Filter by note kind: note, idea, link, moment.
- Attachments available inside the entry flow, not as a separate admin tab.
- Prompts are optional starting points; no AI.
- Empty: “صفحة اليوم بانتظارك” with a prompt.
- Privacy: private by default; no sharing claims.

**Uses:** `notes`, `daily_reflections`, note links, `attachments`, `attachment_links`.

### 10.7 Settings (utility)

**Concept:** “A calm account sheet.”

- Sections: Account, Appearance & language, Time & calendar, Prayer, Privacy & consent, Access.
- One title, no repeated “الإعدادات”.
- Consent items visually distinct with clear consequences.
- Sign out in the account section; destructive actions separated.
- Access/trial status uses the 48-hour truth.
- No product-section framing.

### 10.8 Auth (gate)

**Concept:** “The threshold of the journey.”

- Desktop: split screen — brand/story panel (Mihwar mark, Arabic/English line, journey motif) + focused auth panel.
- Mobile: single column, compact brand, focused form.
- One primary method; email link/OTP and phone as secondary where enabled.
- Clear stage transitions: sign-in, sign-up, verify, recovery, set password, expired.
- Password visibility, requirements, inline validation, loading, error.
- Premium but restrained motion; reduced-motion support.
- Preserve all existing security and methods.
- No fake social proof or unsupported claims.

### 10.9 Journey

**No concept. No change.** The Journey remains exactly as it is. New design tokens are scoped away from it. Any shared-shell change requires explicit approval and a visual diff.

---

## 11. Implementation Phases (After Approval)

### Phase B — Foundation and Safety (final plan)

**Goal:** build a safe, testable foundation for the Supabase-only rebuild without switching any user-facing screen, without touching Journey, and without changing the database, API, Supabase, or Vercel settings.

**Phase B is not:** the auth redesign, the section redesign, BFF removal, migration execution, or deployment. Those remain in Phases C–G.

#### Phase B principles

- Default runtime behavior stays exactly as today.
- New code is additive and gated behind an explicit development flag until Phase C.
- No product screen is replaced in Phase B.
- No table, row, migration, policy, bucket, or deployment setting is changed.
- Every stage ends with a checkpoint and evidence.
- Any required migration stops the phase and requests separate approval.

#### Stage map and priorities

| Stage | Priority | Purpose | Product runtime impact |
|---|---|---|---|
| B0 | P0 | Baseline freeze and evidence | None |
| B1 | P1 | Test/build tooling foundation | None |
| B2 | P1 | Guarded Vite/TypeScript boot | None by default |
| B3 | P1 | Supabase browser client and config | None by default |
| B4 | P2 | Router, store, UI primitives | None by default |
| B5 | P0 | RLS/access audit harness | None; local tests only |
| B6 | P2 | Repository layer and BFF parity harness | None; not wired to UI |
| B7 | P2 | Design tokens and non-Journey shell foundation | None; dev-only gallery |
| B8 | P0 | Phase B gate and Phase C readiness | None |

---

#### B0 — Baseline freeze and evidence (P0)

**Purpose:** make regression detectable before adding anything.

**Work**

- Record the current Git status without changing it.
- Run the full existing test suite and record results.
- Capture Journey at 390×844, 768×1024, and 1440×900: screenshots, DOM snapshots, and key computed styles.
- Capture the current network surface (Supabase Auth, `/api/v1/*`, Storage, AlAdhan).
- Record the current tab labels, route set, and body classes.
- Create the evidence folder:
  `docs/MIHWAR-PHASE-B-EVIDENCE/baseline/`.

**Files**

- `docs/MIHWAR-PHASE-B-EVIDENCE/baseline/*` (new evidence only).
- `docs/MIHWAR-DESIGN-PLAN.md` (decision record, already updated).

**Tests / checks**

- `npm test` → must match the recorded baseline: 431 total, 417 pass, 14 skipped, 0 fail.
- Manual Journey capture at three breakpoints.
- `git status --short` recorded; no cleanup, reset, or deletion.

**Acceptance**

- Baseline evidence exists and is reviewable.
- No product file, database, migration, Supabase, Vercel, or Git state changed.
- The exact current behavior is documented well enough to detect regressions.

**Gate:** baseline accepted before B1.

---

#### B1 — Test and build tooling foundation (P1)

**Purpose:** add the toolchain needed for TypeScript/Vite and integration tests without changing the runtime.

**Work**

- Add minimal dev dependencies:
  - `vite`
  - `typescript`
  - `vitest`
  - `@types/node`
- Add `tsconfig.json` with strict mode.
- Add `vite.config.ts` with `index.html` as the root entry and a separate `build:new` output.
- Add scripts without removing existing ones:
  - `typecheck`
  - `dev:new`
  - `build:new`
  - `test:unit`
- Keep `npm test`, `npm run build`, and `start:personal` behavior unchanged.
- Add `tests/unit/`, `tests/integration/`, and `tests/e2e/` folders.

**Files**

- `package.json`, `package-lock.json` (dev dependencies/scripts only).
- `tsconfig.json`, `vite.config.ts` (new).
- `tests/` structure (new).

**Tests / checks**

- `npm test` still passes.
- `npm run build` still produces the existing `build-output/` behavior.
- `npm run build:new` produces a separate `dist/` without replacing `build-output/`.
- `npm run typecheck` passes on the empty scaffold.

**Acceptance**

- Existing app and tests are unaffected.
- New tooling builds and type-checks.
- No runtime script is loaded by the default app yet.

---

#### B2 — Guarded Vite/TypeScript boot (P1)

**Purpose:** prove the new entry can load while the default app remains untouched.

**Work**

- Add `src/main.ts` and `src/config.ts`.
- Add `src/styles/tokens.css` with the existing Mihwar palette and font stack.
- Add a guarded bootstrap that does nothing unless explicitly enabled by a development query flag, for example:
  - `?mihwar_new=1`
- Add one additive module script reference to `index.html`.
- Do **not** remove or reorder any existing script or stylesheet.
- Do **not** alter any Journey markup or CSS.
- The guarded bootstrap renders only a neutral placeholder, not a product screen.

**Files**

- `index.html` (one additive module script tag only).
- `src/main.ts`, `src/config.ts`, `src/styles/tokens.css` (new).
- `src/vite-env.d.ts` (new).

**Tests / checks**

- Default load: exactly the current app; no new requests, no visual diff.
- `?mihwar_new=1`: placeholder loads without errors.
- Journey screenshots before/after: no pixel or DOM change.
- No request to `/api/v1/*` from the new bootstrap.

**Acceptance**

- Default behavior is unchanged.
- The new boot is reachable only through the flag.
- Journey is byte-identical in behavior and visually unchanged.

---

#### B3 — Supabase browser client and configuration (P1)

**Purpose:** establish direct Supabase access without using it for product data yet.

**Work**

- Add `src/data/supabase.ts` using only the anon key.
- Add `src/config.ts` validation for:
  - `VITE_MIHWAR_SUPABASE_URL`
  - `VITE_MIHWAR_SUPABASE_ANON_KEY`
  - email/phone enablement flags
- Add `.env.example` with names only, no secrets.
- Add generated database types at `src/types/database.ts` from the local schema; generation only, no migration.
- Configure PKCE, persisted session, auto-refresh, `detectSessionInUrl: false`.
- Keep the current auth and data flow untouched.

**Files**

- `src/data/supabase.ts`, `src/config.ts`, `src/types/database.ts` (new).
- `.env.example`, `src/vite-env.d.ts` (new).
- No change to `api/`, `frontend/`, or `supabase/migrations/`.

**Tests / checks**

- Unit: config rejects missing URL/key; accepts valid values.
- Unit: client initializes with anon key only.
- Security: scan the new source and bundle for service-role strings.
- Integration: `getSession()` returns null/anonymous without error when signed out.

**Acceptance**

- The new client works against the local Supabase instance.
- No service-role key exists in client code or bundle.
- Default app behavior is unchanged.

---

#### B4 — Router, store, and UI primitives (P2)

**Purpose:** prepare the target application structure without mounting product screens.

**Work**

- Implement a route registry that exactly preserves:
  - `#day`, `#week`, `#month`, `#year`
  - `#activities`, `#paths`, `#goals`, `#notes`, `#organizer`, `#settings`
  - legacy `#document`, `#sharing`, `#preview`
  - unknown → `#day`
- Implement a small observable store with typed slices and async states.
- Implement base UI primitives:
  - button, field, dialog, bottom sheet, toast
  - empty, skeleton, error state
  - segmented control, card, list row
- Implement focus management and single-screen mounting rules.
- Do not connect the router to product screens in Phase B.

**Files**

- `src/router/routes.ts`, `src/router/router.ts` (new).
- `src/state/store.ts`, `src/state/selectors.ts` (new).
- `src/ui/*` (new).
- `tests/unit/router.test.ts`, `tests/unit/store.test.ts` (new).

**Tests / checks**

- Every current hash resolves to the same screen identity.
- Unknown hash resolves to `day`.
- Only one screen can be mounted at a time.
- Store transitions: idle → loading → ready/error.
- Dialog/sheet focus trap and Escape behavior.

**Acceptance**

- Route compatibility table is complete and tested.
- No product screen is mounted by the new router yet.
- No visual change to the default app or Journey.

---

#### B5 — RLS and access audit harness (P0)

**Purpose:** prove that direct Supabase access is safe before any UI or BFF change.

**Work**

- Build an integration harness against the isolated local Supabase instance.
- Create two test users and seed isolated data.
- For every exposed table, verify:
  - owner can select/insert/update/delete as allowed;
  - user A cannot read user B's rows;
  - user A cannot write rows owned by user B;
  - read-only/append-only rules are enforced;
  - consent-gated tables reject unconsented writes;
  - version conflicts behave correctly.
- Verify `current_user_id()` and access status for:
  - active trial,
  - expired trial,
  - activated,
  - revoked/inactive.
- Verify private storage path isolation.
- Produce `docs/MIHWAR-PHASE-B-EVIDENCE/RLS-MATRIX.md` with pass/fail/gap per table.

**Files**

- `tests/integration/rls/*` (new).
- `scripts/` test harness additions (new; no production logic).
- `docs/MIHWAR-PHASE-B-EVIDENCE/RLS-MATRIX.md` (new).
- No migration, policy, bucket, or data change.

**Tests / checks**

- Two-user isolation matrix.
- Expired-trial read/write behavior.
- Consent and read-only enforcement.
- Storage owner-path isolation.
- No test may touch real data; local isolated instance only.

**Acceptance**

- Every exposed table has a recorded result.
- Any policy gap is documented with severity and a proposed fix.
- If a migration is required, B5 stops and requests separate approval.
- No database change was executed.

**Gate:** direct-access safety accepted before B6 and before any Phase D cutover.

---

#### B6 — Repository layer and BFF parity harness (P2)

**Purpose:** implement the direct-Supabase data layer and prove parity without wiring it to the UI.

**Work**

- Implement typed repositories for:
  - tasks and occurrences
  - habits and records
  - goals, paths, stations, milestones
  - journal/notes and links
  - purchases/lists/checklist
  - subscriptions/occurrences
  - settings/preferences
  - access status
- Use PostgREST + RLS; use existing RPCs only where invariants require.
- Add typed error mapping and pagination.
- Build a parity harness that compares direct reads/writes with the current BFF against the isolated local environment.
- Do not switch any screen to the new repositories in Phase B.

**Files**

- `src/data/repositories/*` (new).
- `src/data/errors.ts` (new).
- `tests/integration/parity/*` (new).
- No change to `frontend/`, `api/`, or migrations.

**Tests / checks**

- Read parity for each core resource.
- Create/update/archive parity in the isolated environment.
- Pagination and ordering parity.
- Version-conflict and error mapping.
- No cross-user leakage in repository calls.

**Acceptance**

- Core resources achieve documented parity or have an explicit, approved gap.
- Repositories are not mounted in the default app.
- No real data, API, or schema change.

---

#### B7 — Design tokens and non-Journey shell foundation (P2)

**Purpose:** establish the visual foundation without redesigning any screen yet.

**Work**

- Implement semantic tokens for the existing Mihwar identity:
  - dark/light surfaces
  - emerald accent, gold, blue, danger
  - typography, spacing, radii, shadows
  - focus, disabled, success, warning, error
- Implement RTL/LTR logical-property rules.
- Implement reduced-motion and 44px touch-target rules.
- Create a dev-only component gallery (not linked in navigation) for review.
- Scope all new styles away from Journey.
- Do not apply the new styles to any product screen in Phase B.

**Files**

- `src/styles/tokens.css`, `src/styles/base.css` (new).
- `src/ui/*` styles (new).
- `docs/MIHWAR-PHASE-B-EVIDENCE/design-foundation/` (new gallery screenshots).

**Tests / checks**

- Contrast checks for text, muted text, borders, and states.
- RTL/LTR snapshot checks.
- Reduced-motion behavior.
- Journey before/after screenshots: no change.
- No global selector that overrides Journey.

**Acceptance**

- Tokens and primitives are reviewable in isolation.
- Journey remains visually identical.
- No product screen uses the new design system yet.

---

#### B8 — Phase B gate and Phase C readiness (P0)

**Purpose:** stop, review, and decide before any product-facing switch.

**Work**

- Produce a Phase B report:
  - baseline vs current
  - test results
  - RLS matrix and gaps
  - parity results
  - security scan (no service role)
  - Journey parity evidence
  - open decisions (D3 and any gap)
- Update the risk register.
- Confirm no `/api` removal, no auth switch, no section rebuild, no migration, no Vercel change.
- Request explicit approval for Phase C.

**Files**

- `docs/MIHWAR-PHASE-B-EVIDENCE/PHASE-B-REPORT.md` (new).
- `docs/MIHWAR-DESIGN-PLAN.md` (status update only).

**Tests / checks**

- Full existing suite.
- New unit/integration suites.
- Default-app smoke test.
- Journey parity check.
- Bundle secret scan.
- `git status` review.

**Acceptance**

- All Phase B criteria pass.
- No product-facing behavior changed.
- D3 is resolved or explicitly deferred with a blocking condition.
- Owner approves Phase C.

---

#### Phase B overall acceptance criteria

1. The default app at `index.html` behaves exactly as before.
2. Journey is visually and behaviorally identical at all three breakpoints.
3. Existing `npm test` baseline remains green.
4. New TypeScript/Vite scaffold builds and type-checks.
5. No runtime request leaves for a new backend; the new client talks only to Supabase.
6. No service-role key appears in source or bundle.
7. RLS matrix exists and every exposed table has a result.
8. Any RLS gap or migration need is documented and blocked for approval.
9. Core repository parity is demonstrated in the isolated environment.
10. No product screen is switched in Phase B.
11. No migration, Supabase setting, Vercel setting, deployment, commit, or push is performed.
12. Phase B report and evidence are ready for owner review.

#### Phase B files affected (summary)

| File / area | Change | Approval note |
|---|---|---|
| `index.html` | One additive module script tag for the guarded boot | Product file; no default behavior change |
| `package.json`, lockfile | Dev dependencies and scripts | No runtime dependency change |
| `tsconfig.json`, `vite.config.ts` | New build config | Separate `dist/`, no deployment |
| `src/**` | New TypeScript scaffold, client, router, store, UI, repositories | Not wired to product screens |
| `tests/**` | New unit/integration tests | Local isolated data only |
| `docs/MIHWAR-PHASE-B-EVIDENCE/**` | Baseline, RLS matrix, report, gallery | Evidence only |
| `api/**`, `frontend/**`, `supabase/migrations/**`, `vercel.json` | **No change** | Would require separate approval |

#### Phase B stop conditions

Stop immediately and request approval if:

- a migration or policy change is required,
- an RLS gap cannot be fixed without schema change,
- the guarded boot changes default behavior or Journey,
- a service-role key is needed in the browser,
- the BFF cannot be kept running in parallel during the phase,
- any step would touch real data, Supabase settings, or Vercel.

### Phase C — Auth

- Implement the new split-screen auth UI for all existing stages.
- Preserve Supabase flows, PKCE, verification, recovery, sign-out.
- Add Arabic/English, accessibility, error/loading states.
- Remove auth dependence on `/api/v1/auth-config` (public env or Edge config).
- Add auth E2E tests.

**Exit:** all auth methods pass; session refresh/sign-out correct; no security regression.

### Phase D — Data Layer and BFF Removal

- Implement repositories for every exposed table.
- Map reads/writes to PostgREST + RLS; use existing RPCs where invariants require.
- Implement typed error mapping, pagination, version conflicts.
- Port Journey's data access to the same client without changing its UI/behavior.
- Run parity tests against the BFF.
- Remove Node `/api` from the runtime path after approval.

**Exit:** all CRUD parity tests pass; two-user RLS suite passes; Journey contract unchanged.

### Phase E — Section Rebuilds (One at a Time)

Order:

1. Settings (lowest risk; validates design system).
2. Activities / Tasks.
3. Activities / Habits.
4. Organizer / Subscriptions.
5. Organizer / Purchases.
6. Paths / Big Goals.
7. Notes / Journaling.

For each:

- implement the section concept,
- connect repositories,
- design empty/loading/error/success,
- mobile/desktop/dark/light,
- screenshot evidence,
- tests.

**Exit:** each section meets its acceptance checklist; no tab changes beyond the approved decision.

### Phase F — Storage, Access, Edge Functions

- Direct signed upload + Edge finalize/delete.
- Access status/redeem Edge Functions.
- Optional SARH licensing Edge Function.
- Owner admin Edge Function.
- Notifications only if retained and approved.

**Exit:** attachment parity, access parity, storage isolation tests pass.

### Phase G — Hardening and Cutover

- Full test suite, accessibility, performance, cross-browser.
- Vercel static-only configuration.
- Production env verification (no service role in client).
- Rollback rehearsal.
- Owner acceptance; then deploy.

**Exit:** all acceptance criteria met; owner signs off.

---

## 12. Tests and Acceptance Criteria

### 12.1 Automated tests

- Unit: repositories, mappers, store, router, validation, error mapping.
- Integration (local Supabase):
  - two-user isolation for every exposed table,
  - insert/update/delete as owner,
  - read-only/append-only enforcement,
  - consent gating,
  - version conflict,
  - expired-trial behavior,
  - storage path isolation and MIME/size limits.
- Auth E2E: sign-up, verify, sign-in, magic link/OTP, recovery, set password, sign-out, refresh failure.
- Data E2E: create/edit/complete/archive for tasks/habits; renewal for subscriptions; list check-off for purchases; goal/milestone; journal entry/attachment.
- Journey parity: DOM snapshot/screenshot and interaction checks for day/week/month/year.
- Visual regression: 390×844, 768×1024, 1440×900; dark/light; ar/en.
- Performance: first contentful paint, interaction latency, large-list pagination.
- Security: no service-role key in bundle; no secret in source maps; CSP.

### 12.2 Acceptance checklist per section

- Clear purpose and hierarchy above the fold.
- One primary action.
- Create/edit flow with validation and error states.
- Empty, loading, error, success.
- Mobile bottom sheet and desktop dialog.
- RTL/LTR, dark/light, reduced motion.
- Keyboard and screen-reader basics.
- Data persists and reloads correctly.
- No Journey visual/behavior change.
- No new tab/route.
- No financial section.

### 12.3 Global acceptance

- 0 test failures; skipped tests documented.
- No console errors; no failed requests except accepted `favicon` if still unresolved.
- No `/api` runtime requests.
- No Python.
- No service-role exposure.
- Journey before/after evidence attached.
- Owner approval recorded.

---

## 13. Changes Requiring Explicit Approval

**Already approved (2026-12-05):**

1. **D1 — approved:** keep the six existing destinations; no add/remove/reorder; Activities has Tasks/Habits modes; Organizer has Purchases/Subscriptions modes.
2. **D2 — approved:** hide Reports and financial framing from the UI; do not delete or alter any table, row, relation, or data.

**Still requiring explicit approval:**

3. D3 formal acceptance (behavior verified: reads persist, writes blocked); no migration is proposed.
4. Replacing `vercel.json` output/build with Vite `dist` and removing Node functions.
5. Adding dependencies beyond the Phase B-approved set (`vite`, `typescript`, `vitest`, `@types/node`) — for example a framework, chart library, font, or icon set.
6. Adding any new auth method (passkeys, SSO, social login).
7. Adding sharing/invitations for purchases.
8. Adding audio/video journaling or raising storage limits.
9. Any schema migration, even additive.
10. Deleting or retiring legacy files/routes.
11. Changing shared shell markup/CSS that could affect Journey.
12. Enabling real notification delivery.
13. Any change to SARH licensing behavior.

---

## 14. Unverified Items and Tests to Add

- Expired-trial direct PostgREST reads.
- Every table's RLS policy under direct client.
- Attachment finalize/checksum parity outside the BFF.
- SARH linked mode end-to-end.
- Notes and Organizer populated states with realistic data.
- Large-dataset performance.
- Safari/Firefox behavior.
- Screen-reader auth flow.
- Production email/phone delivery and rate limits.
- Theme/language persistence across sessions.
- Notification outbox delivery (no worker verified).

---

## 15. Phase A Conclusion and Phase B Status

D1 and D2 are approved and recorded. The rebuild starts with a safe foundation: baseline evidence, Vite/TypeScript scaffold, direct Supabase client, route/store/UI primitives, an RLS audit harness, repository parity, and a Journey freeze. No product screen is switched in Phase B.

**Phase B final plan is ready for review. Awaiting explicit execution approval. No product file has been modified.**
