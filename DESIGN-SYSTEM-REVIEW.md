# Design System Review — Mihwer-Sarh

**Agent 02 — 2026-12-02.** Read-only review. No source files changed. Visual claims beyond the one documented screenshot are `NOT_TESTED` (`docs/COMPREHENSIVE-FULL-SYSTEM-AUDIT/VISUAL-QA.md:3-23`).

---

## 1. What exists today

| Layer | Files | Observation |
|---|---|---|
| Base tokens + shell | `style.css:1-21` (minified-ish single-line CSS) | `:root{color-scheme:dark; --bg…--shadow}` plus `body[data-theme=light|blue|maroon]` overrides on line 3. Global focus-visible outline (`button,select,input,textarea:focus-visible`). |
| Journey world | `journey-world.css` (2,532 lines), `immersive-journey.css` (3,269 lines) | Largest stylesheets; contain scene, road, traveler, responsive and reduced-motion rules (`immersive-journey.css:201, 425, 473, 809`) |
| Living UI | `living.css` (929 lines) | Panels, forms, day/night scene, settings tab |
| Feature CSS | `paths-lab.css` (328), `organizer.css` (223), `cards.css` (133), `tracker-theme.css` (297), `roadmap.css` (120), `auth.css` (239) | Each defines its own component vocabulary and some tokens |
| Total | ~8,091 lines across 10 files (`wc -l *.css`) | 10 stylesheets loaded on **every** screen (`index.html:9-18`) |

Token examples:
- `style.css:1` defines `--bg, --surface, --surface2, --text, --muted, --line, --accent, --green, --gold, --blue, --shadow`.
- `tracker-theme.css:2-12` **redefines** a similar set (`--bg:#090f27`, `--surface:#111a34`, …) for the tracker.
- `cards.css:2` uses `--card-tint: color-mix(in srgb, var(--accent) 10%, var(--surface2))`; `cards.css:89-93` adds four priority colours; `immersive-journey.css:815-818` re-applies those priority colours to road rows.
- `auth.css` uses its own `.mihwar-auth-*` namespace with only two focus rules (`auth.css:65, 107-108`).

---

## 2. Strengths worth keeping

1. **A real token vocabulary already exists** in `style.css:1-3`; theming is expressed as attribute selectors on `body[data-theme]`, which is a clean extension point.
2. **Four themes** — dark, light, blue, maroon — defined centrally (`style.css:3`) and exposed in UI (`living.js:575-580`). Preserve all four; Mihwer's identity includes this visual range.
3. **Accessibility primitives are present**: global focus-visible (`style.css:3`), component focus rings (`cards.css:75-78`, `paths-lab.css:24, 64, 78, 121, 234-237`, `tracker-theme.css:53, 247, 274-278`), `aria-pressed` tracking states, `prefers-reduced-motion` blocks in four files (`roadmap.css:118`, `tracker-theme.css:294`, `immersive-journey.css:201/425/473/809`).
4. **The road is the brand**: SVG path variants `flow/map/density` (`app.js:100-101`) and traveler animation (`immersive-journey.js`) are distinctive and should be treated as a first-class component, not decorative background.
5. **Priority semantics** are encoded both in data (`task-priority.js`) and colour (`cards.css:89-119`, `immersive-journey.css:815-818`) — consistent conceptual model.

---

## 3. Problems

| # | Problem | Evidence | Impact |
|---|---|---|---|
| 1 | **No single source of tokens** — base, tracker, cards, auth each define/redefine colours | `style.css:1-3`, `tracker-theme.css:2-12`, `cards.css:2, 89-119`, `auth.css:65-108` | A theme change can leave tracker/auth surfaces inconsistent; NOT_TESTED visually |
| 2 | **10 global stylesheets on every route** | `index.html:9-18` | Large CSS parse/recalc cost (estimate — no measurement). See `PERFORMANCE-AUDIT.md` |
| 3 | **Four parallel i18n tables** | `app.js:3-58`, `living.js:3-120`, `frontend/task-slice.js:46-120`, `frontend/module-records.js:381/414` | Mixed-language screens; changes must be made in several places |
| 4 | **Cards and charts are ad hoc** — no shared card/ring/chart component | `app.js:98, 103-105`, `cards.css`, `progress-heatmap.js`, `task-slice.js:718-734` | Different padding, radii, labels, empty states for the same concept |
| 5 | **No state pattern library** — loading/empty/error/online/offline strings duplicated per module | `task-slice.js:46-120, 204-231, 529-538`, `module-records.js:381, 414` | Inconsistent tone and placement; offline has only a string, no banner |
| 6 | **Detail pages are dialogs** | `index.html:88`, `app.js:474, 492-497` | No URL, no back/forward, poor deep-linking and small-screen ergonomics |
| 7 | **Theme not persisted for signed-in users** | only `app.js:63, 504, 507` write to `document.body.dataset.theme`; persistence via `development-mode.js:52-59` only in dev mode; `user_preferences` has no theme field (`module-records.js:342-355`) | User must re-choose theme every session |
| 8 | **Language preference not applied from server** | `task-slice.js:750` reads `document.documentElement.lang`; `module-records.js:345` exposes `locale` as a field but nothing applies it to the shell | Settings page and actual UI disagree |
| 9 | **Modern CSS dependency not guarded** | `cards.css:2` uses `color-mix()` | Older browsers may lose card tinting; needs verification |
| 10 | **Duplicate/copy drift** | `public/index.html:1-79` older than `index.html`/`build-output/index.html`; `build-output/` duplicates all sources | Risk of editing the wrong file; build overwrites |
| 11 | **RTL/LTR parity unproven** | `app.js:252` switches `lang`/`dir`; only one screenshot exists (`VISUAL-QA.md:5`) | Icons, arrows, road direction, date pickers may not mirror correctly — NOT_TESTED |

---

## 4. Target design system

### 4.1 Token model (single file, four themes)

Keep the existing names from `style.css:1` and add semantic aliases:

```
/* primitive */
--bg, --surface, --surface-2, --text, --muted, --line,
--accent, --accent-ink, --green, --gold, --blue, --shadow, --radius, --space-*

/* semantic */
--state-success, --state-warning, --state-danger, --state-info
--priority-urgent-important, --priority-urgent-not-important,
--priority-not-urgent-important, --priority-not-urgent-not-important
--journey-line, --journey-node, --journey-traveller
```

Themes: `dark` (default), `light`, `blue`, `maroon` — all four must define the same semantic set. `tracker-theme.css` primitives should be deleted from that file and consumed from the core token layer instead.

### 4.2 Shared component library (build once, reuse everywhere)

| Component | Used by today | Notes |
|---|---|---|
| `JourneyRoad` | `app.js:100-120`, `living.js`, `immersive-journey.js` | path variants, stations, traveler, reduced-motion, focus/scroll route in one place |
| `Card` / `StatCard` | `cards.css`, `app.js:103-105`, `task-slice.js` | one padding/radius/typography + optional priority accent |
| `Ring` / `Heatmap` | `progress-heatmap.js`, `app.js:104` | one progress model; label must say what the number counts |
| `PeriodSwitch` | `app.js:99`, `app.js:277-279` | single implementation with correct `aria-current` |
| `RecordForm` | `module-records.js` metadata forms | keep typed fields, add progressive disclosure and inline help |
| `StateBlock` | `task-slice.js:529-538`, `module-records.js:381/414` | four variants: loading (skeleton), empty (illustration + action), error (retry), offline (queue/status) |
| `Dialog`/`DetailSheet` | `index.html:88` | dialog for quick actions; **URL-backed detail page** for records |
| `Toast` | `task-slice.js:64-65, 1111` | confirmations currently inline strings; one timed status component |
| `AuthCard` | `auth.css`, `frontend/auth.js:113-160` | one visual language with the rest of the app |
| `AccountChip` | new | session state, menu, trial badge |

### 4.3 Cards, charts, and detail pages

- **Dashboard cards:** next commitment, completion ring, next prayer, sleep summary, and a "continue journey" card. Each card has a title, one primary metric, one action, and an explicit source label ("from saved records" vs "example").
- **Charts:** reuse `progress-heatmap.js` for week/day patterns; add no new chart library. Every chart must name its source and exclusions (`app.js:14` already models this with `periodSource` text).
- **Detail pages:** route-addressable (`#/notes/:id`, `#/practices/tasks/:id`), with header (title/date/source), body (fields/timeline), and footer actions (edit, archive, delete with confirm). Keep quick dialogs only for creation.
- **Empty states:** one template — icon, one-sentence explanation, one primary action, and a "why empty" hint (e.g. no journey yet, filter excludes future/deferred tasks — `app.js:12-15`).

### 4.4 Phone vs desktop

- Phone: bottom nav 5 tabs (see `NAVIGATION-REDESIGN.md`), stacked cards, road scroll-routing via existing wheel/touch gate (`app.js:397-425`), dialogs become near-full-screen sheets.
- Desktop: top nav + wider road, two-column journey (road + side panels from `app.js:103-105`), charts visible side by side.
- Use **one responsive stylesheet per component**, loaded from the shared library, instead of global monoliths. Target: core tokens + shell + per-route CSS, not 10 global files.

### 4.5 Accessibility baseline (must pass before visual polish)

- Preserve existing focus-visible rules; extend to all interactive cards and nav tabs.
- `aria-current="page"` on exact route; `aria-pressed` on toggles; `role="status"`/`role="alert"` on saves/errors; `aria-live="polite"` on auth status (`frontend/auth.js:128`).
- Colour is never the only priority signal — pair `cards.css:89-93` colours with text labels.
- `prefers-reduced-motion` must stop traveler playback (`immersive-journey.js`, `living.js:41` "stopped to respect reduced motion").
- Contrast ratios for all four themes: **NEEDS_VERIFICATION** (no measurement in evidence).
- Keyboard traversal of road and dialogs: **NOT_TESTED**.

---

## 5. Implementation order for the design system

1. Extract tokens from `style.css:1-3` into one canonical file; migrate `tracker-theme.css:2-12` and `cards.css:89-119` to consume them. Keep all four themes.
2. Build `StateBlock`, `Card`, `PeriodSwitch`, `Toast` first — these remove the most inconsistency with least visual risk.
3. Unify i18n into one catalogue with `(ar,en)` pairs per key; back it with the server `locale` preference (`frontend/module-records.js:345`) and apply it to `<html lang/dir>` (`app.js:252`).
4. Persist theme for signed-in users via a user preference field (schema work is **out of scope for this audit** — see `DATA-AND-SYNC-AUDIT.md` for safety rules).
5. Introduce URL-backed detail pages; retain dialogs for quick add.
6. Split the 10 global CSS files into core + route-scoped files and verify with browser tests.
7. Run a full responsive/i18n/theme/a11y visual pass and store evidence (which is currently missing).

---

## 6. What not to change

Do not discard the road metaphor, the four-theme palette, the astronomical care ("approximate — check your local authority", `living.js:65-77`), privacy framing (`app.js:44-48`), or the bilingual default. Do not replace the typed record system (`frontend/module-records.js`) with a generic form builder — its validation, consent and timezone handling are the product's strongest data assets.
