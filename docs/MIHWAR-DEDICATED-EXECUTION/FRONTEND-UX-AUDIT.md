# Mihwar — Frontend & UX/UI Dedicated Execution Audit

**Agent 5 — Frontend & UX/UI. Date: 2026-12-05. Read-only audit.**
No source, CSS, JS, config, test, `.env`, or Git state was modified. No network calls were made. No API or Auth contract changes are proposed — every fix below is local to the shell/UI layer.

---

## 1. Scope and method

Inspected (read-only) inside `/Volumes/SSD1/sarh-site (1)/Mihwer-Sarh` only:

- Entry/structure: `index.html` (90 lines), `style.css`, `auth.css`, `cards.css`, `living.css`, `immersive-journey.css`, `journey-world.css`, `organizer.css`, `paths-lab.css`, `roadmap.css`, `tracker-theme.css`.
- Root IIFE engines: `app.js` (545), `living.js` (1704), `celestial.js` (318), `habit-ui.js` (228), `habit-engine.js`, `immersive-journey.js` (419), `journey-timeline.js`, `extended-lifecycle.js`, `extended-validation.js`, `organizer.js`, `paths-lab.js` (566), `progress-*.js`, `scroll-gesture.js`, `station-task-archive.js`, `system-log.js`, `task-priority.js`.
- `frontend/` modules: `auth.js` (781), `task-slice.js` (1393), `owner-panel.js`, `development-mode.js`, `daily-summary.js`, `module-records.js`, etc.

Method: static code reading plus `grep` for state/ARIA/disabled/media-query patterns. **No browser run was performed in this session.** Items whose visible impact depends on layout, focus order, or a live session are marked `NEEDS_BROWSER_VERIFICATION`. Previously documented context was cross-checked against `FULL-UX-AUDIT.md` and `DESIGN-SYSTEM-REVIEW.md` (Agent 02) to avoid restating their system-level conclusions.

`build-output/` contains duplicated copies of the same sources; they were only searched, not treated as the source of truth (`build-output/app.js`, `build-output/frontend/auth.js`, etc. mirror the defects below). `docs/MIHWAR-DEDICATED-EXECUTION/` was empty before this report; this is the only file written.

---

## 2. Rendering and navigation map (as built)

Shell (`index.html:56-89`): `.topbar` with brand + desktop `.main-nav` (day, activities, paths, notes, organizer, settings) + `.top-actions` (search, voice, add); `.notice`; `main` containing `#mihwar-auth-root` and `#view`; fixed `.mobile-nav` with the same six destinations; one modal `<dialog id="dialog">`.

`app.js:243-308` `render()` is the single shell renderer:

- `serverScreen = taskSlice && (journeyScreen | activities | modulePage)` (`app.js:244-247`).
- When true, `#view` is filled from `taskSlice.render()` / `renderModulePage()` (`app.js:266-291`); the prototype notice is hidden and the top actions are disabled (`app.js:264-265`).
- When false, `#view` is filled from shell views: `journey()`, `documentView()`, `sharingView()`, `previewView()`, `activitiesView()`, `organizerView()`, `pathsView()` (`app.js:297-305`).
- `livingMount()` is called in both branches (`app.js:292, 300`); on the server day road several journey utilities are removed afterwards (`app.js:294`).
- Navigation is hash-driven (`app.js:69-74, 450-473`); dialogs are detail views (`app.js:474, 488-497`).
- Language/dir are switched on `documentElement` (`app.js:252`); static labels are hydrated from `words` via `[data-text]` / `[data-text-aria]` (`app.js:258-259`).

`frontend/auth.js:113-165` owns the auth card states (init loading, error/retry, welcome, all sign-in/up/verify stages, signed-in bar). `frontend/task-slice.js` owns server data states (loading, unauthenticated, expired, unavailable, error, trial states, no journey, empty, ready). `celestial.js` is pure computation (`sunPosition`, `moonPosition`, events, scene lighting) and has no DOM/UI surface; no frontend defect to report there.

**State coverage is broadly good in code**: loading (`auth.js:118`; `task-slice.js:51, 534`), empty (`task-slice.js:50, 55, 832`; `habit-ui.js:72`), error (`auth.js:116`; `task-slice.js:528-539, 828-831`), success (`task-slice.js:64-67, 827`; `auth.js:88-96`), retry affordances (`task-slice.js:538, 826`; `auth.js:116`), and `aria-live` regions (`auth.js:120, 154-155`; `task-slice.js:534, 570, 819`) all exist. The defects below are about wiring, consistency, and mode changes — not absence of state plumbing.

---

## 3. Concrete defects and safe local fixes

Severity is a UX-impact judgment from static evidence, not a measured usability result.

### D1 — HIGH (known issue): Search, Voice and Add are dead controls in account mode

- **Evidence:** `app.js:264` — `document.querySelectorAll(".top-actions button").forEach(control=>{control.disabled=serverScreen;});`. `serverScreen` is true for every authenticated journey/activities/module screen (`app.js:244-247`). The click listeners are bound unconditionally at `app.js:540-542`, so the buttons are neither usable nor explained.
- **Why a naive fix is unsafe:** `#open-add` calls `quickTaskCreate()` (`app.js:542`), which writes to the **prototype** `livingState()` arrays (`paths-lab.js:282-286`). Re-enabling it unchanged in a server session would let a user "save" a task that never reaches the server. Search (`app.js:524-533`) only inspects the local `days` Map (`app.js:81`), which is empty on a fresh authenticated session. Voice is explicitly non-functional (`app.js:55, 541`).
- **Safe local fix (UI only):**
  1. Replace the blanket `disabled` assignment with mode-aware behavior in `app.js:264`: keep `#open-voice` enabled but always show the existing explanatory dialog (`app.js:55`); for `#open-add`, when a `[data-backend-task-slice] [data-task-add]` control exists, forward the click to it (reuses the existing server form with no API change), otherwise fall back to `quickTaskCreate()` in prototype mode.
  2. For `#open-search`, in server mode filter **client-side** over `window.MihwarTaskSlice.state.tasks` (already loaded in memory) and render the same `#search-results` markup; do not add any request. If a read-only client filter is judged out of scope, keep the button enabled and show a dialog that states search currently covers prototype data only — never leave a silently disabled control.
  3. Remove the contradictory `app.js:263` line that force-enables nav buttons on every render, or apply one consistent policy.
- **Needs browser verification:** authenticated `#day`, `#activities`, `#organizer` and `#settings` at 390×844, 768×1024, 1440×900; confirm each top action either performs a locally safe action or explains itself, and that focus is not trapped on a disabled button.

### D2 — MEDIUM: `#settings` deep link renders Paths in prototype mode

- **Evidence:** `app.js:69` includes `settings` in `appScreens`; `app.js:246` maps it to a server module page when `taskSlice` exists; but the local branch at `app.js:299` routes only `document|notes`, `sharing`, `preview`, `activities`, `organizer`, and otherwise falls through to `pathsView()`. So opening `index.html#settings` in local/development mode shows the Paths page under a Settings URL.
- **Safe local fix:** add an explicit local `settings` branch that renders the existing language/theme controls (`living.js:579-580`) inside a `.panel`, **or** drop `"settings"` from `appScreens` so the hash resolves to `#day` instead of a misleading screen. No API/Auth change.
- **Needs browser verification:** `file:///.../index.html#settings` and `?mihwar-development=1#settings` at all three viewports.

### D3 — MEDIUM: Theme/language are only persisted in development mode

- **Evidence:** `app.js:63` reads saved preferences only when `MihwarDevelopmentMode.enabled`; `app.js:502-513` writes them only inside the same guard; `frontend/development-mode.js:52-59` is the only localStorage persistence. In a signed-in session, selecting a theme (`app.js:504`) or language (`app.js:503`) changes the current DOM but is lost on reload. `DESIGN-SYSTEM-REVIEW.md` §3 item 7 independently notes the same gap for `user_preferences`.
- **Safe local fix:** rehydrate `language` and `document.body.dataset.theme` at boot for **all** modes from a shell-owned localStorage key (distinct from the Supabase `mihwar-independent-auth-v1` storage key, `auth.js:261`) and persist on the existing change handler outside the development guard. Do not write to `/api/v1/...` or to `user_preferences` — this keeps the API/Auth contract untouched.
- **Needs browser verification:** switch to English + light theme while signed in, reload, and check RTL→LTR flip and token application.

### D4 — MEDIUM: Auth card is Arabic-only after an English language choice

- **Evidence:** `frontend/auth.js:116-155` hardcodes Arabic literals for every stage (titles, form labels, footnotes, errors). `updateAccountLanguage()` (`auth.js:77-86`) only translates the signed-in account bar, and `accountStatusMessage()` (`auth.js:88-96`) translates a fixed set of messages only for signed-in users. `app.js:252` sets `documentElement.lang = "en"` when English is chosen, but `auth.js` never reads it for the card. After switching language in settings (`living.js:579`) and signing out (`auth.js:641`), the gateway card reverts to Arabic.
- **Safe local fix:** add a small bilingual table for the pre-auth stage titles/buttons/footnotes and select by `document.documentElement.lang` in `render()` and `setMessage()` (`auth.js:167-176`), mirroring the existing `updateAccountLanguage()` pattern. Do not touch `signIn`, `verify*`, OTP or PKCE logic.
- **Needs browser verification:** EN selected → sign out → check all reachable stages (welcome, signin, signup gated state, recovery) at 390/768/1440.

### D5 — MEDIUM: Two competing "loading" announcements during sign-in

- **Evidence:** `#mihwar-auth-root` renders `aria-busy="true"` + "جارٍ فتح مِحوَر…" (`auth.js:118`) while `#view` simultaneously renders `task-slice.authView()` with `role="status" aria-live="polite"` and "جارٍ التحقق من الجلسة وتحميل المهام…" (`task-slice.js:51, 534-539`). Both are live at the same time on the served app.
- **Safe local fix:** in `app.js` `render()`, when `serverScreen && taskSlice.state.auth === "loading"`, leave `#view` empty (or mark that status node `aria-hidden="true"`) until auth resolves, keeping a single authoritative live region in the auth root. Alternatively drop `aria-live` from `task-slice.js:534` for the loading case only. No state or contract change.
- **Needs browser verification:** VoiceOver/NVDA announcement count on a cold load with an existing session.

### D6 — MEDIUM: Same destination, two different labels (desktop vs mobile)

- **Evidence:** desktop `index.html:63` — `<button data-screen="paths" data-text="paths">` → "مساراتي / My paths" (`app.js:4`); mobile `index.html:82` — `data-screen="paths"` with `data-text="goals"` → "أهدافي / My goals". Both navigate to `#paths` (`app.js:475-479`), but the visible label differs between breakpoints. `words.goals` and `words.paths` are separate entries (`app.js:4`).
- **Safe local fix:** use one key (`paths`) in both navs, or add a single `pathsNav` bilingual entry used by both. Pure markup/dictionary change.
- **Needs browser verification:** compare labels at 1440 (desktop nav) and 390/768 (mobile nav) in AR and EN.

### D7 — LOW/MEDIUM: Week legend is a paragraph-length string from another module

- **Evidence:** `app.js:192` passes `legend: typeof recurringWeekDetail === "function" ? ht("weekHabitNote") : ""` into `periodExperience()`, which renders it as a single `.muted period-legend` line (`app.js:165`). `ht("weekHabitNote")` resolves to the long two-sentence explanatory text at `habit-ui.js:19`. Cross-script `ht()` works here only because `render()` runs after `habit-ui.js` is evaluated (`index.html:38, 53`; `app.js:545`; `habit-ui.js:24`).
- **Safe local fix:** use the short `ht("weekHabit")` (or add `weekHabitNote` to the shell `words` table and use `t()`), and keep the long explanation where it already exists — the `details` source block in `loadedPeriodSummary()` (`app.js:133`). Avoid relying on a module-owned global from the shell renderer.
- **Needs browser verification:** `#week` at 390×844 — confirm the legend does not wrap into the trail.

### D8 — MEDIUM: Split ownership of `selectedDate` / `followToday` across three files

- **Evidence:** `selectedDate` is declared in `app.js:80`; `followToday` is declared in `living.js:202` but assigned from `app.js:478` and `app.js:538`. The `#selected-date` handler in `app.js:515` calls `render()` **before** `living.js:1654` sets `followToday`, so the first render uses a stale "follow today" flag. Separately, `task-slice.js:34` keeps its own `state.selectedDate`, updated by `data-backend-selected-date` (`task-slice.js:1301-1309`) and `data-tracker-picker` (`task-slice.js:1285-1299`).
- **Safe local fix:** make `app.js:515` delegate to the existing `setJourneyDate()` (`living.js:283`), which updates both variables and renders once. After screen/hash changes, continue to call the existing `setPeriodForScreen`/`setActivitiesSurface` hooks (`app.js:250-251`) so the slice stays in sync. No new request or session logic.
- **Needs browser verification:** pick a past date, press "Today", then cross midnight / change time zone (`living.js:1665, 1693`) in an authenticated session.

### D9 — LOW: Redundant tab stops on the day road

- **Evidence:** each `living.js:1004-1007` route row contains both `.route-open` and `.route-node` `<button>` elements carrying the same `action` and the same accessible title. Keyboard users get two stops per station for one operation; the node often has no visible text other than a checkmark.
- **Safe local fix:** keep the click target but add `tabindex="-1"` to `.route-node` (the `.route-open` button remains the semantic control), or merge them into one button. Local markup change only.
- **Needs browser verification:** Tab order through a 4+ station day road at 390 and 1440 with a screen reader.

### D10 — LOW: Prototype framing disappears on authenticated screens

- **Evidence:** `app.js:265` hides `.notice` and `#scenic-disclosure` whenever `serverScreen` is true. `FULL-UX-AUDIT.md` §4 independently notes there is no persistent mode badge on server screens. The `.notice` slot is available and already styled (`style.css:3`).
- **Safe local fix:** instead of hiding `.notice`, set its text to a server-mode status such as "From your saved records" using the same `[data-text]` mechanism; keep hiding only the fictional-data disclaimer. No API/Auth change.
- **Needs browser verification:** confirm the notice does not overlap the fixed auth bar on `#day` (`auth.css:190-201`).

### D11 — LOW: Fixed auth bar offset can overlap the topbar

- **Evidence:** `auth.css:190-201` places the authenticated account bar at `top:72px` with `z-index:45`, while `.topbar{min-height:84px}` (`style.css:3`). The two boxes can overlap by ~12px on desktop authenticated `#day`. The downstream scene offset uses `--mihwar-auth-bottom` with a 250px fallback (`auth.css:202-209`, `auth.js:71-75`), which is updated by ResizeObserver.
- **Safe local fix:** derive the offset from a shared CSS variable (e.g. `--topbar-height: 84px`) rather than a hard-coded 72px, and verify the fallback value against the real bar height.
- **Needs browser verification:** authenticated `#day` at 1440×900 and 768×1024; measure overlap of `.mihwar-auth-bar` with `.top-actions`.

### D12 — LOW: Escape handling duplicates native `<dialog>` behavior

- **Evidence:** `app.js:544` intercepts `Escape` with `preventDefault()` then `dialog.close()`. Native modal dialogs already fire `cancel` and close on Escape; the keydown interception can fight the browser depending on engine.
- **Safe local fix:** listen for the `cancel` event and let the browser close the dialog, or drop the custom handler entirely. No behavior change for other keys.
- **Needs browser verification:** open search/voice/settings dialogs at each viewport, press Escape, confirm focus returns to the opener.

### D13 — LOW: Success notice live-region inconsistency

- **Evidence:** most notices use `role="status" aria-live="polite"` (`task-slice.js:570, 819`; `auth.js:154-155`), but the page-level notice at `task-slice.js:827` is `<p class="backend-task-notice" role="status">` without `aria-live`.
- **Safe local fix:** add `aria-live="polite"` to that node. Cosmetic accessibility consistency only.
- **Needs browser verification:** save a task and confirm the confirmation is announced once.

---

## 4. Responsiveness assessment (static)

| Breakpoint | Rules that apply | Observation |
|---|---|---|
| ≥851px | `style.css:3` base rules; `.main-nav` visible, `.mobile-nav{display:none}` | Desktop nav + 3 top actions + brand fit in `.shell{max-width:1512px}`. Auth card is 2-column (`auth.css:19-22`). |
| 768×1024 | `@media(max-width:850px)` in `style.css:3`, `living.css:174`, `immersive-journey.css:185/377/603`, `journey-world.css:420/1134`; `auth.css` 700px breakpoint does **not** apply | Desktop nav hidden, bottom nav shown; `.stage`/`.content-grid` collapse to one column; auth card remains 2-column within ~736px — plausible but unverified. |
| 520px and below | `style.css:3` `@media(max-width:520px)`, `living.css:123/179/562/887`, plus 350–420px rules in `cards.css`, `paths-lab.css`, `immersive-journey.css`, `journey-world.css` | `.levels` becomes a 4-column grid; `.side` becomes 1 column; `.grid` 2 columns; topbar wraps. |

**Risk to verify (not a confirmed defect):** `.mobile-nav` has six items (`index.html:79-86`) and each button gets `padding:4px 14px` with `font-size:11px` (`style.css:3`, `@media 850`). At 390px, the longest label is `organizerNav` ("شراء واشتراكات" / "Shop & subs", `app.js:4`, `index.html:84`). There is no width reduction for the mobile nav in the 520px block. Label wrapping or a tall bottom bar is likely; `immersive-journey.css:415/420/484`, `journey-world.css:1191/1220/2133` and `living.css:562/887/892` show the design team already anticipated 350/390px cases for the journey scene, but not for the nav. `NEEDS_BROWSER_VERIFICATION` at 390×844 in AR and EN, and at 320px if supported.

Cross-file `prefers-reduced-motion` coverage is strong (`style.css:3`; `auth.css` has none but contains no animation; `immersive-journey.css:201/425/473/809/1406/1611/1768/1877/2320/2526/2601/2973`; `journey-world.css:430/795/1226/1371/1723/1840/2143/2265/2474/2528`; `living.css:97/131/356/572/897/908`; `organizer.css:203`; `roadmap.css:118`; `tracker-theme.css:294`). No fix needed.

---

## 5. Accessibility notes

Working patterns observed: global `:focus-visible` (`style.css:3`), auth focus rings (`auth.css:65, 107-108`), `aria-pressed` on completion and habit controls (`app.js:120`; `habit-ui.js:47/63/64/65`), `aria-live` status regions (`auth.js:120, 154-155`; `task-slice.js:534, 570`; `living.js:592, 598, 606, 813, 913`; `habit-ui.js:94`), `role="list"`/`role="listitem"` on the day road (`living.js:987, 1004`), `aria-busy` on the walking traveler (`immersive-journey.js:249, 257`) and owner-panel loading (`owner-panel.js:121`), and `aria-current="page"` on period controls (`app.js:99, 278`; `task-slice.js:802-803`).

Gaps to address: D1 (dead controls), D4 (language parity), D5 (duplicate announcements), D9 (duplicate tab stops), D12 (Escape), D13 (live region). Also note `app.js:261-262` unconditionally strips `inert` from `.topbar`/`.mobile-nav` on every render; native `showModal()` top-layer inertness still applies, but this defeats any intentional `inert` set by another module — audit if a future controller starts relying on it.

---

## 6. Browser verification backlog (not executed here)

Priority order for the next browser session (authenticated journey required, not just login/error screens):

1. **D1** — authenticated `#day`, `#activities`, `#organizer`, `#settings` at 390×844, 768×1024, 1440×900: search/voice/add availability and behavior; no local-only writes.
2. **D2/D3/D4** — `#settings`, language + theme toggles, sign-out, reload, sign-in again in EN and AR.
3. **D5** — screen-reader announcement count on cold authenticated load.
4. **D8** — date pickers, "Today" button, midnight/time-zone rollover in both prototype and server modes.
5. **Responsive risk** — six-item mobile nav at 390px (and 320px) in AR and EN; measure bottom-bar height and label wrapping.
6. **D11/D10** — measure authenticated `#day` auth-bar/topbar overlap and notice placement at 1440 and 768.
7. **D7** — `#week` legend wrapping at 390px.
8. **D9/D12** — keyboard tab order through the day road and Escape behavior in each dialog.
9. Confirm the full authenticated journey across all three viewports (prior verification covered login/error screens and one full journey only).

No API, Auth, database, or Git operations are required for any of the above; all proposed fixes are local UI/shell changes in `app.js`, `auth.js` presentation strings, `auth.css`/`style.css`, and the two nav markup blocks in `index.html`.
