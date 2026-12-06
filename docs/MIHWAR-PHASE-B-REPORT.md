# MIHWAR — Phase B Report (Foundation and Safety)

Date: 2026-12-05
Scope: Phase B only. No product screen was switched, no BFF removed, no migration executed,
no Supabase/Vercel setting changed, no real data touched, no deployment, no commit/push.

## 1. Outcome

Phase B is complete and verified. The new `index.html → TypeScript/Vite` foundation boots only
through `?mihwar_new=1`; the default app and Journey are unchanged. Direct Supabase access, RLS,
consent, storage and the 48-hour trial boundary were exercised on the isolated local stack, and
typed repositories match the current BFF for list/create/versioned-update behavior.

## 2. Stage results

| Stage | Result | Evidence |
| --- | --- | --- |
| B0 — Isolated baseline | Done. Harness on `127.0.0.1:4191`, Journey screenshots at 1440/768/390 for day/week/month/year | `docs/MIHWAR-PHASE-B-EVIDENCE/baseline/` |
| B1 — Toolchain | Vite 8, TypeScript 7, Vitest 4, `tsconfig` strict, `.mts` configs; no framework | `package.json`, `tsconfig.json` |
| B2 — Guarded boot | Default load unchanged; flag mounts only a neutral banner; Journey DOM/visual unchanged | Section 4 |
| B3 — Supabase client | Anon-only client, config validation, `.env.example`, service-role scan clean | Section 4 |
| B4 — Router/store/UI | 13 legacy screens preserved; unknown → `day`; store + primitives; no product mounting | `tests/unit/`, `src/ui/` |
| B5 — RLS matrix | Two-user isolation, consent gating, private storage, trial boundary verified | `docs/MIHWAR-PHASE-B-EVIDENCE/RLS-MATRIX.md` |
| B6 — Repositories | Typed list/create/versioned update; descriptor parity with BFF; live parity on tasks | `src/data/`, `tests/integration/repository-parity.integration.test.ts` |
| B7 — Design foundation | Tokens/base CSS scoped to `.mihwar-*`; dev-only gallery under flags | `src/styles/`, `src/dev/` |
| B8 — Gate | Full suites, build, security scan, Journey check, this report | This document |

## 3. Files added or changed

Added:

- `src/main.ts`, `src/bootstrap.ts`, `src/config.ts`, `src/vite-env.d.ts`
- `src/data/supabase.ts`, `src/data/resources.ts`, `src/data/repository.ts`
- `src/router/routes.ts`, `src/router/router.ts`
- `src/state/store.ts`
- `src/ui/elements.ts`
- `src/styles/tokens.css`, `src/styles/base.css`
- `src/dev/gallery.ts`, `src/dev/gallery.css`
- `src/types/database.ts` (generated from the local schema; no migration)
- `tests/unit/*.test.ts`, `tests/integration/*.integration.test.ts`
- `.env.example`, `tsconfig.json`, `vite.config.mts`, `vitest.config.mts`
- `docs/MIHWAR-PHASE-B-EVIDENCE/RLS-MATRIX.md`, this report

Changed (tooling only):

- `scripts/prepare-static-assets.cjs` — exports `STATIC_FILES` so Vite can copy the same legacy assets.
- `package.json` — adds `dev:new`, `build:new`, `test:unit`, `test:phase-b:integration`.

Not changed: any file under `api/`, `frontend/`, `supabase/`, `vercel.json`; any legacy root
`.js`/`.css`/`index.html`; any dataset. The pre-existing dirty Git tree was left untouched; the
comparison against `docs/MIHWAR-PHASE-B-EVIDENCE/baseline/git-status-before.txt` shows only
additive untracked entries.

### Deviation from the written B2 step

The plan said to add one module script to `index.html`. Adding it directly changed the default
`npm run build` artifact, so the entry is injected at build/dev time by a Vite
`transformIndexHtml` plugin instead. `index.html` remains byte-identical for the legacy pipeline.
The Vite build also sets `publicDir: false` and copies the same static list as the legacy build,
because `public/` is a stale snapshot (it lacks for example `frontend/auth.js`).

## 4. Verification

Legacy suite (unchanged):

```text
npm test → 431 tests, 417 pass, 14 skipped, 0 fail
```

Phase B unit suite:

```text
npm run test:unit → 5 files, 19 tests passed
```

Phase B integration suite (isolated local stack; skipped when env vars are absent):

```text
npm run test:phase-b:integration → 3 files, 13 tests passed
- supabase-client: auth health, no session, RLS-safe anon read
- rls-matrix: two-user isolation, spoofing, consent, storage, 48-hour boundary, all 56 tables probed
- repository-parity: list equality, cross-visibility, versioned updates and 409s vs the live BFF
```

Typecheck and build:

```text
npm run typecheck → clean
npm run build:new → built; dist contains the module bundle plus legacy assets and vendor files
```

Browser checks on the Vite dev server (in-app browser, DOM assertions):

| Scenario | Result |
| --- | --- |
| Default `/` | no banner, no `data-mihwar-phase-b`, 6 desktop nav items, legacy `#view` present |
| `/?mihwar_new=1` | banner mounted once, dir `rtl`, 6 nav items; no product screen replaced |
| `/?mihwar_new=1&mihwar_gallery=1` (dev only) | gallery with 6 cards/8 buttons, dir `rtl`; `#view` untouched by the gallery |
| Built `dist` via preview | default no banner; flag mounts banner; legacy scripts load (200) |

Security scan: no `service_role` value, hosted URL, or JWT literal exists in new source, tests,
or configs. The only matches are the guard strings in tests and existing documentation. The anon
key never contains `service_role`; config rejects such keys.

Dependencies: only the already-approved `vite`, `typescript`, `vitest`, `@types/node` (plus the
pre-existing `esbuild`) are used. No DOM test environment or UI framework was added, to respect
the Phase B stop conditions; UI primitives are verified through the dev gallery instead.

## 5. RLS and D3 finding

Verified on `mihwer-isolated-test`: cross-owner reads/updates and owner spoofing are blocked;
health tables require `health_data_consent_at`; `mihwer-private` storage is owner-folder scoped;
anonymous reads are denied at both privilege and policy layers.

After the 48-hour boundary (`trial_started_at` moved 49 hours back by the service role for a
disposable test user):

- `rpc/get_own_access_status` → `trial_expired`;
- reads of own `tasks` and downloads of own private objects **continue**;
- task inserts and new storage uploads are **blocked**.

This is the current migration intent (`read_user_id()` returns the principal for expired trials;
write policies use `current_user_id()`). No migration is needed or proposed. Formal D3 acceptance
remains with the owner and is required before Phase D removes the BFF.

## 6. Open items and risks

1. **D3 formal acceptance** — the behavior is verified; accepting it is an owner decision.
2. **The write cap** — repository CRUD excludes the two RPC-backed resources (`habit-records`,
   `subscription-occurrences`) and delete operations; the BFF does not expose DELETE either. These
   need explicit parity work in Phase C.
3. **The `public/` snapshot is stale** — production still builds through the legacy script, so this
   is not a regression; when Vercel switches to `dist`, the stale snapshot must stay excluded.
4. **Baseline `/api/v1/access?action=status` returned 401** in the harness before any Phase B work;
   it was not part of this phase and remains unexplained.
5. `build:new` still prints Vite warnings that classic scripts cannot be bundled. Expected: they are
   copied verbatim, not bundled.

## 7. Requested approval

Phase B is ready for review. Phase C (new shell and Activities modes) requires owner approval,
including:

- acceptance of the verified D3 behavior;
- confirmation that the repository foundation may replace the corresponding BFF reads/writes
  screen by screen;
- any UI/dependency decisions that exceed the current Phase B set.
