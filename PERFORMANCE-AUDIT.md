# Performance & Stability Audit — Mihwer-Sarh

**Agent 02 — 2026-12-02.** Read-only. Static file counts and code paths were measured from source; **runtime timings, memory numbers, frame rates and bundle bytes over the wire were not measured** and are explicitly labelled `ESTIMATE` or `NEEDS_VERIFICATION`. No browser session, profiler, network capture, or deploy was run in this audit.

---

## 1. Measured static facts

| Metric | Value | How obtained |
|---|---|---|
| Root JS source lines (19 files) | 5,057 | `wc -l *.js` |
| `frontend/` JS source lines (20 files) | 6,088 | `wc -l frontend/*.js` |
| CSS source lines (10 files) | 8,091 | `wc -l *.css` |
| Largest stylesheets | `immersive-journey.css` 3,269; `journey-world.css` 2,532; `living.css` 929 | `wc -l` |
| Largest JS modules | `living.js` 1,704; `frontend/module-records.js` 1,618; `frontend/task-slice.js` 1,393; `frontend/auth.js` 781 | `wc -l` |
| Stylesheets loaded on every page | 10 (`style, roadmap, living, paths-lab, organizer, cards, journey-world, immersive-journey, auth, tracker-theme`) | `index.html:9-18` |
| Deferred scripts loaded on every page | ~35, including vendor Supabase UMD + Adhan | `index.html:19-54`; `scripts/prepare-static-assets.cjs:25-59` |
| Built vendor payload on disk | `build-output/vendor/supabase.umd.js` ≈ 779 KB; `adhan.umd.min.js` ≈ 15 KB | `ls -lh build-output/vendor` |
| Test files | 43 `*.test.cjs` + 14 pgTAP SQL | `SYSTEM-INVENTORY.md:14` |
| Generated duplicates | `public/` and `build-output/` mirror most sources | `scripts/prepare-static-assets.cjs:10-60, 110-111` |

These are file-size/code-volume facts, **not** performance measurements.

---

## 2. Load path analysis

**Sequence:** `index.html` parses head → 10 CSS links → 35 `defer` scripts execute in document order (`index.html:7-54`) → `DOMContentLoaded` calls `render()` (`app.js:545`) → `frontend/auth.js` controller initializes session (`frontend/auth.js:245-353`) → `task-slice` subscribes and refreshes on authenticated state (`frontend/task-slice.js:197, 311-414`) → module data loads via `/api/v1/*` (`frontend/module-records.js:580-624`).

Implications (ESTIMATE — requires Lighthouse/WebPageTest to confirm):
1. **No critical-CSS split**: all 8,091 CSS lines parse before first paint. On a phone this is likely a meaningful first-paint cost; magnitude NEEDS_VERIFICATION.
2. **All JS parsed even for routes not visited** — e.g. celestial calculations, immersive journey, organizer, attachments, heatmap. Parsing 11k+ lines plus a 779 KB Supabase bundle is likely the dominant startup cost; magnitude NEEDS_VERIFICATION.
3. **Vendor bundle is generated at build time** (`scripts/prepare-static-assets.cjs:90-97`) and is not tree-shaken; only `createClient` is needed. `frontend/supabase-sdk-entry.js` is 3 lines (`wc -l`), so most of the 779 KB is unused SDK surface. **ESTIMATE:** meaningful savings from a narrower build, but not measured.
4. **No service worker / cache**: every reload re-requests all assets. On localhost this is cheap; on any hosted deployment it would dominate repeat visits. (See `PWA-AUDIT.md`.)
5. **No code splitting or lazy loading** found in source; each screen's CSS/JS is global.

---

## 3. Navigation and render stability

| Concern | Evidence | Assessment |
|---|---|---|
| Full innerHTML replacement per render | `app.js:291`, `view.innerHTML=moduleContent` / prototype branch `app.js:299`; `frontend/task-slice.js:749-846` returns large HTML strings | WORKS, but rebuilds DOM and loses focus unless explicitly restored (`app.js:485-488` restores focus for one prototype action). Large datasets could make navigation feel slow — NEEDS_VERIFICATION. |
| Scroll continuity | `screenScrollPositions` map (`app.js:75`), `go()`/`hashchange`/`popstate` (`app.js:455, 470-473`), scroll-route focus (`app.js:332-395`) | Good intent; two independent state systems (raw scroll vs focused index) may desync — NOT_TESTED |
| Wheel listener with `passive:false` | `app.js:397-411` document-level wheel handler with `preventDefault()` for discrete wheel gestures | Potential scroll jank on trackpads; the `blocked` selector excludes inputs/dialog but needs profiling — NEEDS_VERIFICATION |
| Touch listeners | `app.js:412-425` uses passive touchstart/touchmove | Better; threshold 8px sets native-scroll intent window — WORKS by design |
| Late DOM surgery | `app.js:292-295` mounts living.js then removes several `.journey-utility` nodes | Risk of duplicate IDs/listeners remaining; NOT_TESTED visually |
| Timers / intervals | `immersive-journey.js` playback, `living.js` time updates, `frontend/task-slice.js:1347` updates live prayer; `screenTransitionTimer` (`app.js:96`) | Potential listener/timer accumulation across renders; **resource-leak status NOT_TESTED** — needs heap snapshots across 50+ navigations |
| API client retry | GET retry once on 502/503/504 (`frontend/api-client.js:18-19, 33-40`) and 12s timeout (`api-client.js:37`) | Bounded; safe. Abort handling present (`task-slice.js:444-462` checks `request_aborted`). |

---

## 4. Large datasets

- `module-records.js:580-624` loads with `limit: 100` and cursor pagination; `paged-request.js` and `frontend/api-client.js` bound queries. API tests verify pagination bounds and malformed-range rejection (`api/backend.test.cjs:226-270, 354-391`).
- `progress-heatmap.js` aggregates loaded records client-side; no virtualization found. Rendering thousands of DOM nodes from returned pages could degrade — NEEDS_VERIFICATION with a seeded large dataset (not done; no writes to real DB).
- Journeys are limited to one active per owner (`supabase/migrations/20261120210000_mihwar_core.sql:73-74`), which bounds one class of growth.
- `systemLogEntries[]` grows unbounded in memory during a session (`system-log.js:35-43`) — small per action but a slow leak over long sessions; ESTIMATE, not measured.

**Recommendation:** define and test a dataset budget (e.g. 1,000 tasks, 500 notes, 2 years of habit records) before promising scale. No such test exists in evidence.

---

## 5. Service worker, caching, installability

**MISSING.** Repo-wide search found no `serviceWorker.register`, no manifest, no offline cache, no install prompt in app source (only Chrome profile artifacts, which are test-browser data, not app code). Consequences:
- zero offline availability; zero repeat-visit caching; not installable.
- Network failure handling exists only as UI error strings (`frontend/task-slice.js:77, 488-505`, `frontend/module-records.js:381, 414`).
- No cache invalidation strategy to analyze; full analysis in `PWA-AUDIT.md`.

---

## 6. Stability evidence (from existing reports, not re-run)

| Evidence | Result | Caveat |
|---|---|---|
| `npm test` general | 365 pass, 0 fail, 14 skip (`EXECUTIVE-SUMMARY.md:17-19`) | Unit-level; no runtime profiling |
| pgTAP isolated | 213/213 (later 207/207) (`EXECUTIVE-SUMMARY.md:18`, `MIHWAR-DAILY-USE-READINESS-REPORT.md:32`) | Different dates; DB-level |
| API integration | 13/13 real, plus 5/5 and 8/8 local (`EXECUTIVE-SUMMARY.md:19`, `MIHWAR-DAILY-USE-READINESS-REPORT.md:32`) | Isolated environment only |
| Build & syntax checks | passed (`MIHWAR-DAILY-USE-READINESS-REPORT.md:36`) | No bundle-size budget enforced |
| Browser behavior | one `file://` screenshot; old harness `4182` refused connection; one `ERR_UNEXPECTED` resource unresolved | `VISUAL-QA.md:3-19`, `DEFECTS-AND-BLOCKERS.md:8, 10` |
| Session expiry/recovery in browser | NOT_TESTED / BLOCKED | `FINAL-READINESS.md:5-7` |

No memory, CPU, FPS, TTI, or network-waterfall measurement exists in the repository. Any number would be invented; none is given here.

---

## 7. Accessibility as a stability concern

Accessibility is both a quality and a stability risk because the journey road relies on custom wheel/touch focus and animation:
- `prefers-reduced-motion` handling exists (`immersive-journey.css:201/425/473/809`, `roadmap.css:118`, `tracker-theme.css:294`, `living.js:41`) — WORKS in code.
- Focus-visible rules exist across components (`style.css:3`, `cards.css:75-78`, `paths-lab.css:24, 64, 78, 121`, `auth.css:107-108`, `tracker-theme.css:53, 247, 274-278`).
- Real keyboard/AT walkthrough: NOT_TESTED (`VISUAL-QA.md:14`); contrast for four themes: NEEDS_VERIFICATION.

---

## 8. Prioritized performance work (estimates of effort, not measurements)

| Priority | Action | Evidence driver | Expected effect (ESTIMATE) |
|---|---|---|---|
| P0 | Measure first: Lighthouse on `file://` preview and served app, phone + desktop throttle; heap snapshot over 50 navigations | No runtime data exists | Baseline needed before any claim |
| P1 | Lazy-load route CSS/JS; load core shell + journey first | 10 CSS / 35 JS global (`index.html:9-54`) | Largest likely startup win |
| P1 | Tree-shake or replace Supabase UMD bundle | `build-output/vendor/supabase.umd.js` 779 KB; `frontend/supabase-sdk-entry.js` 3 lines | Large download/parse reduction |
| P1 | Add service worker + manifest | `PWA-AUDIT.md` | Repeat visit + offline; installability |
| P2 | Render list virtualization / windowing for module records | `module-records.js:580-624`, no virtualization found | Bounded DOM size for large datasets |
| P2 | Consolidate render path and preserve focus/scroll; audit timer cleanup | `app.js:291, 299, 292-295` | Fewer re-layouts, less leak risk |
| P2 | Add bundle-size and performance budgets to CI | `package.json:7-15` has no such script | Prevents regression |

---

## 9. Definition of done

- Documented Lighthouse/FPS/heap results on phone-sized and desktop profiles, with the exact command and date.
- No single route loads CSS/JS for unrelated routes.
- Repeat visit serves cached assets via service worker; offline shows a clear, honest state.
- 50+ navigation stress test shows no monotonic memory growth and no duplicate listeners.
- Large-dataset scenario renders within an agreed budget (budget to be set from the baseline measurement, not invented here).
- Keyboard-only and reduced-motion passes recorded with screenshots.
