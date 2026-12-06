# Full UX Audit — Mihwer-Sarh

**Agent 02 — 2026-12-02.** Read-only audit. All findings cite source/evidence paths. Unmeasured items are labelled `NEEDS_VERIFICATION` or `NOT_TESTED` — no invented timings, conversion rates, or usability-study results.

---

## 1. Who the product is for and what must be preserved

Mihwer is a **personal journey studio**: a calm, visual road of moments (`day → week → month → year`) tied to tasks, habits, worship, sleep, notes, paths, and everyday shopping/subscriptions. Identity markers to preserve: Arabic-first RTL default (`index.html:2`), the `◈` brand and "MIHWAR / DESIGN LAB" tagline (`index.html:59`), the flowing journey road and traveler (`app.js:100-102`, `immersive-journey.js`), approximate astronomical/prayer context with explicit non-authoritative caveats (`living.js:65-79`), and the "you choose what you share" privacy framing (`app.js:44-48`). The redesign must **not** turn it into a generic task manager, a wallet, or a social network.

---

## 2. Current screen map

| Tab (desktop + mobile) | Route | What renders in prototype mode | What renders in server mode | Evidence |
|---|---|---|---|---|
| Journey | `#day`, `#week`, `#month`, `#year` | Prototype road/calendars; `days` Map + fictional stations | `task-slice.render()` with server road on `#day`; period nav; auth view if not signed in | `app.js:69, 243-299`; `index.html:61, 80` |
| Practices | `#activities` | `activitiesView()` + prototype filters/tracker | `task-slice` tasks, habits, timeline, heatmap | `app.js:299, 306-307` |
| Paths | `#paths` | `pathsView()` life paths + ideas | Module page: locations, paths, stations, projects, goals, milestones, links | `app.js:268` |
| Notes | `#notes` | Document/moment form (prototype) | Module page: notes + note links | `app.js:269, 299` |
| Organizer | `#organizer` | `organizerView()` shopping + subscriptions | Module page: shopping lists/items, subscriptions, occurrences | `app.js:270, 299` |
| Settings | `data-utility="settings"` | Theme + language selects inside living settings tab | Module page: `user-preferences` record | `app.js:271, 502-513`; `living.js:575-580` |
| Hidden/derived | `#document`, `#sharing`, `#preview`, `#goals` | Document/share preview/detail views | `modulePage` maps `goals` → goals module | `app.js:69, 246, 299` |

Secondary controls: search (`#open-search`), voice (`#open-voice`), add (`#open-add`) in `.top-actions` (`index.html:68-72`). All three are **disabled in server mode** (`app.js:264`) and one (`voice`) is explicitly non-functional even in prototype mode (`app.js:55, 541`).

---

## 3. First use

**Flow A — opening the local file (most likely first contact):**
`file:///.../index.html` → development mode detected (`frontend/development-mode.js:17-31`) → bilingual notice: temporary edits, no session/account data, language+theme saved on device only (`development-mode.js:33-41`) → prototype day road with "Fictional example" tag (`app.js:98`) → user can simulate completion, edit sleep times, add example moments; all lost on reload except reflections and display preferences.

- Friction: the notice is accurate but generic; users may still enter meaningful personal reflections (`paths-lab.js:79-99` persists them to `localStorage`) and believe they are in their account.
- Friction: "Add" button works here but is dead after sign-in — the meaning changes with no explanation.

**Flow B — served app (`http://127.0.0.1:4190/`):**
`index.html` → `frontend/auth.js` controller mounts sign-in card in `#mihwar-auth-root` → email/password, magic link, phone OTP, signup/recovery, or verification stage (`frontend/auth.js:113-160`) → on verified session, `task-slice` loads access status + journey + tasks → main shell renders server screens.

- Friction: signup is gated by `auth-config` (email delivery not configured shows disabled action and explicit message, `frontend/auth.js:128-136`).
- Friction: new accounts have no journey → empty state asks to create one (`frontend/task-slice.js:50, 55, 756`); this is good, but it is the first of many generic module pages the user must discover.
- Risk: prior session-expiry message cause unknown (`docs/COMPREHENSIVE-FULL-SYSTEM-CLOSURE/REMAINING-ISSUES.md:7-8`) — NOT_TESTED in browser.

---

## 4. Dashboard (the day screen)

Two distinct dashboards:

1. **Prototype dashboard** — road with 4 example stations, "Today at a glance" ring `n/3`, sleep panel, "document your moment" panel (`app.js:103-120`, `app.js:6, 23`). It is coherent as a design artifact.
2. **Server dashboard** — `journey-product` wrapper: period nav, `dayStations()` road from real records (`app.js:280-296`), then `data-backend-task-slice` content with tasks, next prayer, task form, timeline, and collapsible `extraSection`s for appointments and other modules (`frontend/task-slice.js:749-835`).

Issues:
- The two are visually similar but semantically opposite; there is no persistent "mode" badge on server screens (the prototype notice is hidden at `app.js:265`).
- `livingMount()` is called and then several journey utilities are removed on the server road (`app.js:292-295`) — a late DOM surgery that can leave duplicate or orphaned controls (visual proof NOT_TESTED).
- `document.body.classList.toggle("journey-day", ...)` is computed twice (`app.js:253, 281`) — an implementation smell, not a user-visible bug by itself.
- Progress on prototype is `completed/3` from memory (`app.js:103-105`); progress on server is heatmap/records (`progress-heatmap.js`, `task-slice.js:718-734`). Two different definitions of "progress" with similar visual language.

---

## 5. Navigation and menus

- Primary nav repeats **the exact same six items** in desktop and mobile bars (`index.html:60-67, 79-86`). Labels differ slightly: desktop practices/paths/notes/organizer; mobile uses `goals` label for `paths` (`index.html:63` vs `82`) — same destination, different name = ambiguity.
- Active-state logic collapses `day/week/month/year/document` into `day` (`app.js:260`), and `preview` into `sharing`; the highlighted tab therefore does not match the visible page for 4 routes.
- Period navigation exists twice: `levels()` helper (`app.js:99`) and the server `journeyNavigation` (`app.js:277-279`), differing in markup and aria labels.
- No breadcrumbs, no "back" affordance in the shell; hash/popstate are handled (`app.js:470-473`) but there is no visible history trail.
- `go()` pushes hash history and restores scroll positions via `screenScrollPositions` (`app.js:75, 455`) — good continuity, but scroll-route state (`is-focused`, `is-traveled`) is separate from scroll position and may conflict (needs verification).

---

## 6. Adding and editing data

| Surface | Prototype | Server |
|---|---|---|
| Task add/edit | `quickTaskCreate()` / `extendedCreate()` / `habitCreate()` (`app.js:494-496`) | Inline form in `task-slice.js:749-757, 1090-1120`: name, date, estimated minutes, priority; `save to server` |
| Subtasks | `habit-ui.js` / extended lifecycle | `task-slice` + `extended-lifecycle.js`; subtasks must be completed before parent (`living.js:48`) |
| Generic records | None | `module-records.js` builds forms from 30+ typed definitions (fields, dates, zones, consents, archive columns) — powerful but uniform and dense; e.g. finance, study, health, links |
| Appointments | Prototype example events | Editable name with `version_conflict` → `event_conflict` messaging (`task-slice.js:1004-1030`) |
| Worship | In-memory five-prayer recording | API-only save with consent; settings from `localStorage` (`daily-worship.js:9, 68-95`); no local fallback (`MIHWAR-DAILY-USE-READINESS-REPORT.md:10`) |

Friction points:
- Two different "add" entry points with the same button label; only one works in each mode.
- Module forms are generated from metadata, so labels and validation are consistent internally but **no progressive disclosure**: a user creating a goal sees field types (selects, dates, zones) with little guidance; empty/error/loading states are generic (`module-records.js:381, 414`).
- Conflict handling is correct at the data layer ("refresh and retry", `task-slice.js:65-67`) but there is no merge UI or drift indicator; a user who edits offline is not told what changed remotely.
- Prayer recording consent and health consent are gated server-side (`user_preferences` consent columns, core migration) — good privacy design, but consent management lives inside a generic settings record, not a clear first-use moment.

---

## 7. Search, filters, calendar, period views, timeline

**Search** — `app.js:540` opens a dialog; `design-search` input filters screen titles plus prototype `days`/stations/tasks (`app.js:524-534`). No server index, no results for saved tasks/notes/goals, and the button is disabled on server screens (`app.js:264`). **MISSING for real data.**

**Filters** — prototype activity filters in `paths-lab.js` (`aria-pressed` filters, `paths-lab.css:14`), archived/active toggle in `task-slice.js:63, 832`, habit tracker view toggle (`tracker-view` in `task-slice.js:727`). Filters are per-surface; there is no global filter state or saved views.

**Calendar / periods** — `day/week/month/year` grids (`app.js:172-210`, `app.js:333-337`), scroll-route stepping by wheel/touch (`app.js:309-411`), date selection sets `selectedDate` and toggles `followToday` (`app.js:478`). Server period content rebuilds from source records (`TIMELINE-AUDIT.md:5-8`). Browser-level consistency across periods after reload is **NOT_TESTED** (`TIMELINE-AUDIT.md:11-18`, `REMAINING-ISSUES.md:10`).

**Timeline** — derived from tasks + appointments with recurring/all-day/ongoing labels (`task-slice.js:70-76, 781, 830`), plus `journey-timeline.js` for ordering/overlap. Good conceptual model; overlap rules are not surfaced visually (needs verification).

**Progress** — `progress-heatmap.js` renders week/day rings and heatmaps for tasks/habits; `progress-contract.js` validates identity/source to avoid double counting (`MIHWAR-PRODUCT-INVENTORY.md:95-107, 129`). The API tests confirm chronology; visual/statistical equivalence across all periods is NOT_TESTED.

---

## 8. Notifications

**MISSING.** No notification permission request, scheduler, worker, or delivery path exists in app source. `app.js:55` "voice" button is an information dialog, not voice input. Any reminder design must be opt-in, server-scheduled, time-zone aware, and tied to the user's consent settings (see `MIHWAR-IMPLEMENTATION-ROADMAP.md:89` for the existing plan).

---

## 9. Settings — the largest ambiguity

Four separate settings surfaces overlap:

1. `living.js:51-58, 575-580` — prototype date/settings tab: Gregorian/Hijri, traveler persona, daily intention, country/method/asr/ramadan, location permission, theme select, language select. Most values are temporary until refresh (`living.js:31, 56, 58`).
2. `frontend/module-records.js:342-355` — server `user-preferences`: `locale`, `time_zone`, `week_starts_on`, `calendar_kind`, `prayer_method`, `asr_method`, consents, version.
3. `frontend/daily-worship.js:9, 68-95` — prayer settings in `localStorage` (`mihwer.worship.settings.v1`).
4. `frontend/development-mode.js:15, 52-59` — language/theme in `localStorage` (`mihwar-development-display-v1`) **only in dev mode**.

Consequences:
- Changing theme in a signed-in session is lost on reload (no persistence outside dev mode — repo-wide search of `dataset.theme` shows only `app.js` and `living.js`).
- Changing `locale` in server settings does **not** change UI language: `task-slice.js:750` reads `document.documentElement.lang`, which only the prototype `id="language"` select mutates (`app.js:502-504`).
- Prayer method can be set in prototype UI and in server preferences; which one drives calculations is mode-dependent (`daily-worship.js` uses its own saved settings).
- Time zone is partly derived from the browser (`app.js:78-80`) and partly an editable record — DST/multi-zone behavior NOT_TESTED (`TIMELINE-AUDIT.md:18`).

---

## 10. States and feedback

**Good existing patterns:** bilingual loading/auth/error/conflict/trial/suspended strings (`task-slice.js:46-120`), `role="alert"`/`role="status"` usage (`task-slice.js:204, 538, 569`, `module-records.js:381`), empty states for tasks/timeline (`task-slice.js:55, 71`), explicit privacy notes for sharing (`app.js:46-48`), reduced-motion handling (`immersive-journey.js`, `roadmap.css:118`, `tracker-theme.css:294`).

**Gaps:** on server screens the three top-actions are dead with no tooltip/disabled reason (`app.js:264`); module-page loading/error is generic; no offline banner (only an error code string); no skeleton states; no "saved just now" indicator persisted across navigation; share/attachment controls are previews with no real success/failure states.

---

## 11. Duplicated / ambiguous functions — priority list

| # | Duplication | Why it hurts | Fix owner area |
|---|---|---|---|
| 1 | Prototype vs server "add", "search", "voice" toolbar | Same controls, different behavior, silent disable | Navigation redesign |
| 2 | Two period-nav implementations and two active-tab rules | Wrong highlight; extra code | Navigation redesign |
| 3 | Four translation tables + server `locale` not applied | Mixed English/Arabic in one screen (`REMAINING-ISSUES.md:11`) | Design system |
| 4 | Theme (4 themes) not persisted for real accounts | Repeated setup; distrust | Settings unification |
| 5 | Two progress models (prototype `n/3` ring vs server heatmap) | Inconsistent self-assessment | Design system |
| 6 | Two prayer settings stores (localStorage vs user_preferences) | Wrong times / confusing consent | Data & sync |
| 7 | `public/` vs root vs `build-output/` copies | Stale UI may be edited by mistake | Build/docs hygiene |
| 8 | "Organizer" label = shopping/subscriptions in UI vs finance module in DB | Users expect purchases; they get local lists | Content/naming |

---

## 12. Proposed user flows (target state, detailed in REDESIGN-PROPOSAL.md)

**First use:** welcome → choose language/theme once → create or sign in → one consent step (prayer/health) → create first journey → guided "add your first moment/task" → day dashboard.

**Daily loop:** open app → today dashboard (road + top 3 commitments + next prayer + one tap to add) → complete task/habit/prayer with immediate server confirmation → timeline/progress updates → week/month/year for reflection.

**Reflection:** period view → select day/month → timeline + heatmap → open a record detail page → edit with version-safe save → back to period.

**Organize:** shopping list / subscriptions tab → quick add → upcoming renewals → no payment claims.

**Settings:** single page: display (language, theme, direction), time (zone, calendar, week start), worship (method, asr, consent), privacy (data export/delete), account (session, SARH link, trial/activation).

---

## 13. What to fix first (UX order)

1. **Make mode explicit and remove dead controls** — either hide prototype-only toolbar items in server mode or re-enable them with real server behavior; keep a small "Preview mode" badge on `file://`.
2. **One navigation model, correct active states, one period nav.**
3. **One settings surface** that actually persists language and theme for signed-in users.
4. **Real search over server records**, or remove the search button until it exists.
5. **Unify progress language** and label example data everywhere.
6. Then visual polish, charts, and cards — polish cannot fix a dead button.

All visual claims beyond the single documented screenshot (`VISUAL-QA.md:3-19`) remain `NOT_TESTED`; there was no new browser session in this audit.
