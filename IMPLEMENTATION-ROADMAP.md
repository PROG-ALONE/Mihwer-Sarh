# Implementation Roadmap — From Audit to Experience

**Agent 02 — 2026-12-02.** This is a **plan only**. No code, HTML, CSS, JS, SQL, config, env, Git operation, migration, schema change, network call, or deployment was performed. Each phase has an explicit verification gate; nothing is marked done by this document.

---

## 0. Sequencing rule

Fix **truth and navigation before beauty**. The current app has two data realities and several dead controls (`CURRENT-STATE.md §8`, `FULL-UX-AUDIT.md §11`); a visual refresh would hide, not solve, that. Phase 0 and 1 are therefore mandatory prerequisites.

Priority legend: **P0** blocks daily trust; **P1** removes major friction; **P2** polish/scale. `NOT_TESTED` means evidence does not exist yet, not that the feature is broken.

---

## Phase 0 — Baseline & safety (P0, no product change)

| Step | Action | Evidence / owner area | Gate |
|---|---|---|---|
| 0.1 | Record a measurable baseline: Lighthouse on preview + served app (phone/desktop), 50-navigation heap trace, current bundle sizes | `PERFORMANCE-AUDIT.md` has only static counts | Baseline file committed as evidence (future work) |
| 0.2 | Full visual/i18n/theme/a11y matrix on existing app: 5 tabs × 4 periods × (phone/tablet/desktop) × (ar/en) × 4 themes | Only one screenshot exists (`VISUAL-QA.md:5`) | Screenshot matrix + keyboard walkthrough stored |
| 0.3 | Complete browser session-expiry/renewal/recovery drill on isolated test account | `FINAL-READINESS.md:5-7`, `REMAINING-ISSUES.md:7-8` | Pass or documented root cause |
| 0.4 | Fix test cleanup (110 orphan files) | `EXECUTIVE-SUMMARY.md:31`, `DEFECTS-AND-BLOCKERS.md:7` | `orphans_today=0` sustained |
| 0.5 | Confirm build copies the *intended* source; decide fate of stale `public/index.html` | `scripts/prepare-static-assets.cjs:10-60`, `public/index.html:1-79` | One documented entry source |

No user-visible change in Phase 0. Existing tests (`package.json:8-15`) remain green.

---

## Phase 1 — One shell, honest modes (P0)

| Step | Action | Source area | Gate |
|---|---|---|---|
| 1.1 | Introduce mode badge: Preview (dev/`file://`) vs Account (signed in) | `frontend/development-mode.js:17-41`, `app.js:265` | Badge present in both modes; notice no longer silently hidden on server screens |
| 1.2 | Replace duplicated nav with one `NAV_ITEMS` definition; 5 stable tabs; correct `aria-current` | `index.html:60-86`, `app.js:260` | Desktop/mobile labels and active states match for all routes |
| 1.3 | Replace two period-nav implementations with one `PeriodSwitch`; keep legacy hash redirects | `app.js:99, 277-279, 69-73` | `frontend/app-routing.test.cjs`, `frontend/period-navigation.test.cjs` updated and passing |
| 1.4 | Remove dead controls: hide search/voice/add in account mode until implemented, or implement them | `app.js:264, 540-542` | No enabled-looking button without an effect; `aria-disabled` + explanation if kept |
| 1.5 | Add data-destination labels on every write surface | `app.js:6, 27-31`, `frontend/task-slice.js:64-65` | "Saved to account / On this device / Example only" visible at point of action |
| 1.6 | Move voice to More as "not connected" | `app.js:55, 541` | No false affordance in primary chrome |

**Depends on:** Phase 0.2 screenshots for before/after comparison.
**Do not** start visual redesign until 1.1–1.5 pass.

---

## Phase 2 — One settings and one language/theme (P0/P1)

| Step | Action | Source area | Gate |
|---|---|---|---|
| 2.1 | Single settings page: Display / Time / Worship / Privacy / Account / Preview | `living.js:575-580`, `frontend/module-records.js:342-355`, `app.js:271` | Only one settings entry point; old links redirect |
| 2.2 | Apply saved `locale` to `<html lang/dir>` and to all UI strings; replace four translation tables with one catalogue | `app.js:3-58`, `living.js:3-120`, `task-slice.js:133, 176-177, 750`, `module-records.js:381/414` | Changing server preference changes the whole UI; no mixed-language screens |
| 2.3 | Persist theme for signed-in users (new preference field via **new migration only**, never editing applied migrations) | `style.css:1-3`, `development-mode.js:15`, `DATA-AND-SYNC-AUDIT.md §6` | Theme survives refresh and matches on second device; migration tested on isolated DB first |
| 2.4 | Unify prayer settings: one source of truth; consent prompt at first use, not buried | `daily-worship.js:9, 68-95`, `user_preferences`, `living.js:65-79` | Changing method in settings changes displayed times; no second silent store |
| 2.5 | Unify progress definition and labels | `app.js:103-105`, `progress-heatmap.js`, `task-slice.js:718-734` | Same number/source label on road, activities, dashboard |

**Note:** 2.3 requires a schema change. It is future work, governed by the safety rules in `DATA-AND-SYNC-AUDIT.md §6`; **this audit did not run it**.

---

## Phase 3 — Design system (P1)

| Step | Action | Source area | Gate |
|---|---|---|---|
| 3.1 | Canonical token file with 4 complete themes; migrate tracker/cards/auth to consume it | `style.css:1-3`, `tracker-theme.css:2-12`, `cards.css:2, 89-119`, `auth.css:65-108` | No colour defined twice; all themes pass contrast check |
| 3.2 | Build `StateBlock`, `Card`, `StatCard`, `Toast`, `PeriodSwitch` | `task-slice.js:529-538`, `module-records.js:381/414`, `app.js:99` | Every module uses them; no bespoke empty/error text |
| 3.3 | URL-backed detail pages; dialogs only for quick add | `index.html:88`, `app.js:474, 492-497` | Deep link works; back/forward restores state |
| 3.4 | Split 10 global CSS files into core + route-scoped | `index.html:9-18` | Each route loads only what it uses; measure improvement vs Phase 0.1 |
| 3.5 | Phone/tablet/desktop responsive pass with RTL/LTR parity | `NAVIGATION-REDESIGN.md §6` | Matrix from Phase 0.2 re-run with no regressions |

---

## Phase 4 — Search, charts, organizer clarity (P1/P2)

| Step | Action | Gate |
|---|---|---|
| 4.1 | Server-backed search for notes/tasks/goals/habits (or remove search entirely) | Search returns saved records; nothing from example memory appears in account mode |
| 4.2 | Saved filters/views for practices ('today', 'upcoming', 'archived') | Reuse `task-slice.js:63` archive/active toggle and `paths-lab.css:14` filter pattern |
| 4.3 | Reuse `progress-heatmap.js` charts with explicit source/exclusion labels | Matches `app.js:14` `periodSource` wording |
| 4.4 | Organizer naming: "lists & renewals", no payment claims | Copy matches `app.js:4` and `MIHWAR-PRODUCT-INVENTORY.md:72-73` |

---

## Phase 5 — PWA & offline (P1 → P2, staged)

Follow `PWA-AUDIT.md §6` strictly, one phase at a time:

| Step | Action | Gate |
|---|---|---|
| 5.1 | Manifest + icons + meta + opt-in install prompt | Installability checks pass; no prompt on `file://` |
| 5.2 | Service worker: precache shell only; static runtime cache | Repeat visit cached; no private data cached |
| 5.3 | Read-cache with timestamps + stale banner | Offline shows honest data age |
| 5.4 | IndexedDB outbox for narrow write set with `expected_version` replay | Offline write → reconnect → saved/conflict UI works |
| 5.5 | Per-user offline partition + clear action on sign-out | No cross-account leakage |

**Do not** combine 5.2 and 5.4 in one release. Offline writes need the conflict UI from Phase 3.2.

---

## Phase 6 — Trust, continuity, scale (P0 evidence, P2 features)

| Step | Action | Evidence driver | Gate |
|---|---|---|---|
| 6.1 | Complete daily-use journey on a separate test account (no owner account writes) | `EXECUTIVE-SUMMARY.md:30`, `FINAL-VERDICT.md:23` | Full flow with independent DB reads |
| 6.2 | Backup schedule + verified restore into disposable stack | `MIHWAR-DAILY-USE-READINESS-REPORT.md:75-81` | Restore drill recorded with checksums/row counts |
| 6.3 | Full RLS behavioral matrix across all tables/roles | `REMAINING-ISSUES.md:9, 23` | Pass for two users, anonymous, expired |
| 6.4 | Large dataset budget test (counts to be set from Phase 0.1 baseline) | `PERFORMANCE-AUDIT.md §4` | No unbounded DOM growth |
| 6.5 | Self-service export/delete + account permission viewer | `MIHWAR-PRODUCT-INVENTORY.md:133` | Documented and tested |
| 6.6 | Notifications (opt-in, server-scheduled) — **only after** the above | `MIHWAR-IMPLEMENTATION-ROADMAP.md:89` | Consent + timezone + cancel tests pass |

---

## Dependency graph (compressed)

```
Phase 0 ──> Phase 1 ──> Phase 2 ──> Phase 3 ──> Phase 4 ──> Phase 5 ──> Phase 6
   │            │            │            │
   └── evidence gates remain mandatory at every step ──┘
Phase 2.3 (schema) requires Phase 6.3-style isolated DB verification before personal use
Phase 5.4 (outbox) requires Phase 3.2 (StateBlock) and Phase 4.1/2 conflict rules
```

---

## What not to do

- Do not edit applied migrations or run `supabase db reset` / `docker volume rm` on the personal environment (`MIHWAR-DAILY-USE-READINESS-REPORT.md:73`).
- Do not use the owner's account for automated tests (`EXECUTIVE-SUMMARY.md:30`).
- Do not copy SARH store schemas/keys into Mihwar (`MIHWAR-PRODUCT-INVENTORY.md:147`).
- Do not add Gist sync or anonymous cloud storage for user data — no such contract exists.
- Do not treat `public/index.html` or `build-output/` as edit targets (`scripts/prepare-static-assets.cjs:110-111` overwrites them).
- Do not announce `READY` until `ACCEPTANCE-TEST-PLAN.md` gates pass on a separate test account.

---

## Current readiness statement

Existing independent verdicts remain in force: **`NOT_READY_BLOCKED`** (`FINAL-VERDICT.md`, `FINAL-READINESS.md`, `MIHWAR-DAILY-USE-READINESS-REPORT.md:3-5`). This roadmap does not change that verdict; it defines the work and evidence required to change it.
