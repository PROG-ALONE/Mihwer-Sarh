# Redesign Proposal — The Mihwer Experience

**Agent 02 — 2026-12-02.** Vision document. It preserves Mihwer's identity and core goals, and proposes changes in *experience and structure*, not a replacement product. No source files were modified.

---

## 1. The vision in one sentence

A calm, Arabic-first **journey studio** where every fact has one home, every action says where it was saved, and the day/week/month/year road remains the emotional centre — with the server as the single source of truth and the prototype demoted to an explicit preview.

---

## 2. Non-negotiables (Mihwer's identity)

| Keep | Why / evidence |
|---|---|
| `◈` brand, "مِحوَر / DESIGN LAB" tagline, "A journey that's yours" | `index.html:59`, `app.js:7-8` |
| Arabic default with RTL, full English LTR parity | `index.html:2`, `app.js:252` |
| The flowing road with stations and a traveler that follows time | `app.js:100-120`, `living.js:11-18`, `immersive-journey.js` |
| Day → week → month → year as *periods of one journey* | `app.js:99, 172-210, 277-279` |
| Prayer context with "approximate, check your local authority" caveats | `living.js:65-79` |
| Privacy-first sharing framing: "you choose what you share" | `app.js:44-48` |
| Four themes: dark, light, blue, maroon | `style.css:1-3`, `living.js:575-580` |
| Typed, consent-aware record system with optimistic versions | `frontend/module-records.js:89-342`, `frontend/api-client.js:66-89` |
| No financial/translator claims: organizer = lists + renewals, not payments | `MIHWAR-PRODUCT-INVENTORY.md:72-73` |

**Do not** turn Mihwer into a generic todo app, a wallet, a calendar clone, a social feed, or a "productivity OS". The road, the reflection, and the gentle pace are the product.

---

## 3. What must be fixed first (before any visual redesign)

1. **Mode honesty** — label preview vs account mode; remove or implement dead toolbar buttons (`app.js:264`, `frontend/development-mode.js:33-41`).
2. **One navigation model** — 5 tabs, one period switch, correct active states, stable labels (`index.html:60-86`, `app.js:260`).
3. **One settings surface** — theme and language actually persist for signed-in users; single prayer/time-zone source (`app.js:502-513`, `frontend/module-records.js:342-355`, `frontend/daily-worship.js:9`).
4. **Search or no search button** — either real server search or hidden control (`app.js:524-540`).
5. **Single progress language** — one definition of "complete" on road, heatmap and summaries (`app.js:103-105`, `progress-heatmap.js`).
6. **Data destination labels** on every write surface: `Saved to your account` / `On this device only` / `Example — not saved`.

Visual polish without these produces a prettier confusing app.

---

## 4. Proposed information architecture

```
┌───────────────────────────────────────────────────────────────┐
│ ◈ مِحوَر        [Journey] [Practices] [Paths] [Notes] [More]   │  ← 5 tabs
│                                            [Add ▾] [Account] │  ← global actions
├───────────────────────────────────────────────────────────────┤
│ CONTEXTUAL:  day | week | month | year   ·   < date >  Today │  ← one PeriodNav
├───────────────────────────────────────────────────────────────┤
│  JOURNEY / DAY                                                │
│  ┌────────────────────────────┐ ┌──────────────────────────┐ │
│  │  Road · stations · traveler│ │ Today at a glance        │ │
│  │  next prayer · time of day │ │ next 3 commitments       │ │
│  │  scroll to advance         │ │ sleep · source label     │ │
│  └────────────────────────────┘ └──────────────────────────┘ │
│  Timeline · record list · empty/loading/offline states        │
└───────────────────────────────────────────────────────────────┘
        phone: bottom bar 5 tabs; cards stack; road keeps scroll-routing
```

Detailed tab/route map: `NAVIGATION-REDESIGN.md §3-4`.

---

## 5. Shared component system (design language)

From `DESIGN-SYSTEM-REVIEW.md §4`:

- **Core tokens** (one file, four themes): colours, spacing, radius, typography, priority colours, state colours, journey colours.
- **Road component**: SVG path variants, stations, traveler, reduced-motion, focus/scroll — replacing the split between `app.js:100-120`, `living.js`, `immersive-journey.js`.
- **Card + StatCard**: consistent title / one metric / one action / source label.
- **StateBlock**: loading skeleton, empty, error with retry, offline with pending count — replacing per-module strings (`task-slice.js:529-538`, `module-records.js:381, 414`).
- **PeriodSwitch**, **Toast**, **AuthCard**, **AccountChip**, **RecordForm**, **DetailPage**.
- One i18n catalogue with `(ar,en)` pairs; server `locale` applied to `<html lang/dir>` (`app.js:252`, `frontend/module-records.js:345`).

Charts: reuse `progress-heatmap.js` for rings and week/day patterns; label sources and exclusions exactly as `app.js:14` already does in text.

---

## 6. Page-by-page target experience

### 6.1 Dashboard — Journey / Day
- Top: greeting + selected date + mode badge.
- Hero: the road with stations derived from saved records; traveler follows real time; approximate prayer markers when configured.
- Side: "Today at a glance" with completion ring, next 3 commitments, sleep rhythm, next prayer.
- Below: timeline of tasks/appointments/prayers for the day, each with a status chip and a detail link.
- Empty (new account): three cards — create journey, add first moment, add first task — each with one action.
- Loading: skeleton road + "Checking session…" (`frontend/task-slice.js:51`).
- Error/offline: StateBlock with retry; queued changes listed.

### 6.2 Periods — Week / Month / Year
- Same road language scaled to a week strip, month grid, year grid (`app.js:172-210`).
- Each cell: completion state + count, not just colour; tooltips/labels convey meaning.
- Selecting a cell opens that day's journey; period data and statistics must match after reload (currently NOT_TESTED — `TIMELINE-AUDIT.md:11-18`).

### 6.3 Practices
- Segments: tasks / habits / timeline.
- Tasks: inline add with name/date/estimate/priority (`frontend/task-slice.js:59-62`), archive/restore, subtasks with parent-completion rule (`living.js:48`).
- Habits: recurring definitions + records with effective dates (`habit-engine.js`), heatmap from `progress-heatmap.js`.
- Timeline: derived from tasks + appointments, with all-day/recurring/ongoing labels (`frontend/task-slice.js:70-76`).

### 6.4 Paths
- Life paths remain a catalogue of areas, not a second task database (`MIHWAR-PRODUCT-INVENTORY.md:119`).
- Goals connect to projects/tasks/habits via the existing link resources (`frontend/module-records.js:196-226`) — show the links as first-class UI, not buried metadata.
- Daily reflections stay local-only and are labelled as such until a deliberate sync decision is made.

### 6.5 Notes
- Notes, ideas, moments with links to goals/tasks/projects (`frontend/module-records.js:279, 214-232`).
- Detail page with URL; edit with version-safe save.
- Sharing panel stays a **preview** with explicit "no link created / no permissions changed" text (`app.js:44-48`).

### 6.6 Organizer (under More)
- Shopping lists/items and subscription definitions with upcoming renewals.
- Explicit subtitle: "Your everyday lists and upcoming renewal dates" (`app.js:4`) — never imply payments or a ledger.

### 6.7 Settings (one page)
Sections: Display (language, theme), Time (zone, calendar, week start), Worship (method, asr, consent), Privacy (export/delete, offline data), Account (session, trial/activation, SARH link), About/Preview (mode switch + notice).

### 6.8 More
Organizer, Settings, Account, Backups (last backup + restore guidance, currently manual — `MIHWAR-DAILY-USE-READINESS-REPORT.md:75-81`), System log (labelled "session only, not an audit trail" — `system-log.js`), Install app (after PWA phases), Preview mode (explicit).

---

## 7. Key user flows (target)

**First use:** welcome → language/theme once → sign in → consent at first prayer/health record → create journey → guided first moment/task → day dashboard.

**Daily:** open → day dashboard → complete 1–3 items → confirmation toast → timeline updates → week reflection.

**Offline:** queue action → status chip "3 pending" → reconnect → auto-replay → conflict review if server changed → saved badge.

**Cross-device:** entitlement follows via SARH link (`frontend/sarh-link.js`); account data follows only via the authenticated server (no Gist, no anonymous storage).

---

## 8. Visual direction (conservative evolution)

- Keep the dark, layered, starry/road aesthetic from `style.css:1-3` and `journey-world.css`; increase contrast and spacing rather than changing palette.
- Use `cards.css` priority colours as accents only; never the sole signal.
- Motion: traveler and road remain, but all motion stops under `prefers-reduced-motion` (`immersive-journey.css:809`).
- Typography: one scale across all modules; current modules set their own sizes in minified CSS — consolidate.
- Icons: unify the mixed glyph set (`◈ ✓ ✳ ✎ ⚙ ⌕ ♩ ＋`) into one consistent family while keeping `◈` as the brand mark (`index.html:59-85`).

---

## 9. What success looks like

- A new user can reach a meaningful saved day in under a short guided flow; no duplicate setup screens (claim to be verified by test, not asserted here).
- No control is dead; no fact has two homes; no screen mixes example and saved data without a label.
- Theme/language/zone survive refresh and match across devices where an account exists.
- A reviewer can point to one component definition for any card, state, or period switch.
- The product still *feels* like Mihwer: a quiet road through a person's day, not a dashboard grid of numbers.
