# Navigation Redesign — Mihwer-Sarh

**Agent 02 — 2026-12-02.** Read-only proposal. No files except this report were created. Paths cite current source as evidence.

---

## 1. Principles

1. **One shell, one truth.** Navigation must never switch data reality silently. Prototype preview is a clearly labelled, isolated mode; signed-in mode is the real product.
2. **Preserve the journey metaphor.** "Journey" (`رحلتي`) stays the primary tab; day/week/month/year remain *periods inside* it, not competing top-level tabs.
3. **Task-first daily loop.** The daily screen answers: what matters today, what did I complete, what is next on the road.
4. **No dead controls.** Any control shown must do something in the current mode, or be hidden with a reason available in one tap.
5. **Stable names.** Same label on desktop and mobile; same route for the same label.
6. **RTL-first, mirrored cleanly.** Default `lang="ar" dir="rtl"` (`index.html:2`) with LTR parity (`app.js:252`).

---

## 2. Current navigation problems (evidence)

| Problem | Evidence |
|---|---|
| Six top tabs and six mobile tabs, with different labels for the same route (`paths` → "paths" desktop vs "goals" mobile) | `index.html:60-67`, `index.html:79-86` |
| Active tab collapses `day/week/month/year/document` → `day`, and `preview` → `sharing` | `app.js:260` |
| Two period-navigation implementations with different markup/aria | `app.js:99` vs `app.js:277-279` |
| Toolbar controls (search/voice/add) disabled in server mode with no explanation | `app.js:264`, `index.html:68-72` |
| Voice button is informational only | `app.js:55, 541` |
| Settings reached via `data-utility` not a route; prototype settings live in a living.js tab; server settings are a module page | `index.html:66, 85`, `living.js:575-580`, `app.js:271` |
| Journeys currently require an invisible "create journey" step before tasks | `frontend/task-slice.js:50, 55, 756` |
| Route changes use hash + popstate; scroll-route state separate from scroll position | `app.js:75, 452-473` |

---

## 3. Proposed tab structure

### 3.1 Primary navigation (max 5 tabs)

| # | Tab (AR / EN) | Route | Purpose | Replaces |
|---|---|---|---|---|
| 1 | رحلتي / My journey | `#journey` (default `#journey/day`) | Visual road, today's commitments, prayer context, period views | `day/week/month/year`, hidden `document` |
| 2 | المهام والعادات / Practices | `#practices` | Tasks, subtasks, habits, extended tasks, heatmap, timeline | `activities` |
| 3 | مساراتي / My paths | `#paths` | Locations, journey paths, stations, projects, goals, milestones, links | `paths` + `goals` |
| 4 | ملاحظاتي / My notes | `#notes` | Notes, ideas, moments, links | `notes` + prototype document view |
| 5 | المزيد / More | `#more` | Organizer, settings, account, SARH link, backups, system log, preview mode switch | `organizer` + utility settings |

Rationale: five stable tabs fit a mobile bottom bar and preserve the existing five content areas; "More" absorbs utilities instead of presenting a gear as a peer to life areas. Desktop keeps the same five for consistency, with an optional account chip on the right.

### 3.2 Secondary navigation (contextual, inside each tab)

| Context | Secondary control | Behavior |
|---|---|---|
| Journey | Period switch `يوم / أسبوع / شهر / سنة` | One shared component; updates route `#journey/:period` and `task-slice.setPeriodForScreen()` (`frontend/task-slice.js:854-868`) |
| Journey · day | Date picker + "Today" | Uses `selectedDate`/`followToday` model (`app.js:478, 515`) |
| Practices | View switch `tasks / habits / timeline` | Maps to existing `trackerView`/`activitySections` (`frontend/task-slice.js:37-38, 727`) |
| Paths | Segment `paths / projects / goals` | Maps to existing module record groups (`frontend/module-records.js:150-226`) |
| Notes | Search + tag/link filters | New server search (currently missing — `app.js:524-540` is memory-only) |
| More | Sub-menu list with persistent links | `#more/organizer`, `#more/settings`, `#more/account`, `#more/backups`, `#more/preview` |

### 3.3 Global actions (top-right on desktop; in More on phone)

- **Add** — one button that opens a *chooser sheet*: Moment / Task / Habit / Note / Shopping item / Subscription. Each option routes to the correct real form (prototype quick-add only in preview mode).
- **Search** — enabled only when a server-backed index exists; until then, hidden in real mode and replaced in preview mode with "Preview search (local examples only)".
- **Account chip** — avatar/initial, session state, and a menu: profile, trial/activation, SARH link (`sarh-link.html`), sign out. Currently auth state is rendered in a separate card (`frontend/auth.js:113-160`).
- **Mode badge** — "Preview / لا بيانات محفوظة" shown only when `MihwarDevelopmentMode.enabled` (`frontend/development-mode.js:17-31`).

**Remove** the voice button from primary chrome; keep a single informational entry under More labeled "Voice — not connected" until a real service exists (`app.js:55, 541`).

---

## 4. Route and tab map (target)

```
#/journey/day        ← default, authenticated or preview
#/journey/week
#/journey/month
#/journey/year
#/practices/tasks
#/practices/habits
#/practices/timeline
#/paths
#/paths/goals
#/notes
#/notes/:recordId    ← detail page
#/more/organizer
#/more/settings
#/more/account
#/more/backups
#/more/preview       ← explicit prototype, file:// only
```

backward compatibility: keep accepting legacy hashes `#day`, `#week`, `#month`, `#year`, `#activities`, `#paths`, `#notes`, `#organizer`, `#goals`, `#document`, `#sharing`, `#preview` via `screenFromHash()` (`app.js:69-73`) and redirect to the new route once, so existing bookmarks and tests (`frontend/app-routing.test.cjs`, `frontend/period-navigation.test.cjs`) do not break.

---

## 5. User flows

**First use (real mode)**
1. Serve app (`http://127.0.0.1:4190/`) → auth card in `#mihwar-auth-root` (`index.html:76`).
2. Sign in / create account (`frontend/auth.js:128-138`) → verify email or phone (`frontend/auth.js:406-424, 445-463`).
3. If no journey: single "Create your journey" step (`frontend/task-slice.js:50, 756`).
4. Land on `#/journey/day` with three guided empty-state cards: "Add a moment", "Add today's first task", "Set prayer context".
5. Consent prompts appear inline at the moment of first prayer/health record, not buried in settings.

**Daily loop**
`#/journey/day` → complete task or habit → server confirmation (`frontend/task-slice.js:64-65, 1111`) → road/timeline updates → `#/practices/timeline` for the day's sequence → `#/journey/week` for reflection.

**Reflect / edit**
`#/journey/month` → select day (`data-period-date`, `app.js:478`) → `#/journey/day` → open record detail page `#/notes/:id` or task detail → edit → version-safe save (`api-client.js:66-89`, `task-slice.js:227-231`). If `version_conflict`, show an inline "Server changed — refresh" action, never silently overwrite.

**Organize**
`#/more/organizer` → shopping lists + subscriptions; no financial ledger claims (`MIHWAR-PRODUCT-INVENTORY.md:72-73`).

**Account / access**
`#/more/account` → session state, trial 48h status (`supabase/migrations/202612020001_trial_48_hours.sql`), activation code, SARH link opener (`frontend/sarh-link.js:7-18`), sign out.

---

## 6. Responsive behavior

| Breakpoint | Primary nav | Secondary nav | Global actions |
|---|---|---|---|
| Phone (<768) | Fixed bottom bar, 5 tabs with icon + short label | Horizontal scrollable chip row under page head | Floating add button; search in context; account in More |
| Tablet (768–1100) | Compact top bar, 5 tabs | Same chip row | Add + account chip top-right |
| Desktop (>1100) | Full top bar + brand (`index.html:59`) | In-page segmented control | Full toolbar, no disabled items |

Current shell already has `.main-nav` and `.mobile-nav` duplicated (`index.html:60-86`); the redesign should **render one nav component twice from the same definition** so labels/active state cannot drift. Active state rule: highlight the primary tab; highlight the period/segment inside it. No collapsing of unrelated routes into one tab (`app.js:260` bug).

---

## 7. Accessibility requirements for navigation

- One `<nav aria-label>` per region; current duplicate `aria-label="التصاميم"` on both bars (`index.html:60, 79`) should become "Primary" / "Primary (mobile)" or a single responsive nav.
- Use `aria-current="page"` on the exact route, not a parent bucket; current code sets it per period button (`app.js:99, 278`) but top tabs use class only.
- Disabled actions must use `aria-disabled` with an adjacent explanation, or be removed — never a visually enabled button that does nothing (`app.js:264`).
- Dialogs: keep native `<dialog>` + labelled heading + focus return (`index.html:88`, `app.js:474`); test Escape and Tab containment (currently Escape handled at `app.js:544`).
- Keyboard scrolling on the journey road (`app.js:397-411`) must not swallow arrow-key scrolling inside forms/dialogs; the existing `blocked` selector lists inputs/dialog but needs browser verification.

---

## 8. Migration / implementation notes (no code changed here)

1. Introduce a single `NAV_ITEMS` definition consumed by both bars and by `render()` active logic; replace `app.js:260`.
2. Introduce one `PeriodNav` shared component; replace `levels()` (`app.js:99`) and server nav (`app.js:277-279`).
3. Keep `go()`/`hashchange` machinery (`app.js:452-473`) but normalize routes with the compatibility map; update `screenFromHash()` (`app.js:69-73`).
4. Move toolbar wiring from fixed IDs (`index.html:69-71`, `app.js:540-542`) into a mode-aware controller so server mode can hide or implement actions.
5. Add a mode badge driven by `window.MihwarDevelopmentMode.enabled` (`frontend/development-mode.js:6-13`).
6. Update tests `frontend/app-routing.test.cjs`, `frontend/period-navigation.test.cjs`, `frontend/daily-worship.test.cjs` expectations — **test updates are future work, not part of this audit**.

---

## 9. Definition of done for the navigation work

- Every visible control produces a visible result or a single-tap explanation in both modes.
- Top/mobile tab labels and active states match for all 5 tabs and all period/segment routes.
- Legacy hashes redirect without data loss.
- Server-mode search either returns saved records or is not shown; no memory-only search pretending to search account data.
- Theme and language changes persist for signed-in users (handled in settings redesign — see `DESIGN-SYSTEM-REVIEW.md`).
- Keyboard-only walkthrough of all tabs and dialogs passes on desktop and phone-sized viewport (browser test required; not performed in this audit).
