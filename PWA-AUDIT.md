# PWA & Offline Audit — Mihwer-Sarh

**Agent 02 — 2026-12-02.** Read-only. No files created except this report. All statements about absence are based on a repo-wide source search; Chrome-profile directories under `chrome-profile/`, `chrome-profile-day/` and `quality-evidence/` are browser test data, not application source.

---

## 1. Verdict: not a PWA

| PWA requirement | Present? | Evidence |
|---|---|---|
| Web app manifest (`manifest.json` / `*.webmanifest`) | **NO** | Search found only Vercel/Chrome profile manifests; none linked from `index.html:1-90` |
| App icons (192/512 PNG, maskable) | **NO** in app source | Only extension/favicon files inside browser profiles |
| Service worker registration | **NO** | No `navigator.serviceWorker` / `serviceWorker.register` in app JS; `index.html:7-54` has no SW script |
| Service worker file | **NO** | None in project source |
| Offline cache / asset precache | **NO** | No CacheStorage usage in app code |
| Install prompt (`beforeinstallprompt`) | **NO** | Not found |
| `theme-color` / `apple-mobile-web-app-capable` / display mode meta | **NO** | `index.html:4-6` has only charset, viewport, title |
| HTTPS-ready hosted origin | **NO hosted project linked** | `MIHWAR-PRODUCT-INVENTORY.md:56`; local app is `http://127.0.0.1:4190` |
| Offline data writes / queue | **NO** | No IndexedDB, no outbox; `MIHWAR-IMPLEMENTATION-PROGRESS.md:522` |
| Responsive viewport | **YES** | `index.html:5` `<meta name="viewport" content="width=device-width, initial-scale=1">` |
| Reduced-motion support | **YES** | `immersive-journey.css:201/425/473/809`, `roadmap.css:118`, `tracker-theme.css:294` |

**Conclusion:** installability, offline operation, and background capability are all **MISSING**. The app is a responsive web page, not an installable app.

---

## 2. Why this matters specifically for Mihwer

Mihwer is a *daily* journey tool: morning/evening reflection, prayer logging, task completion, and shopping lists. These are exactly the moments when a flaky connection or an unopened browser is most likely. Today:

- `file:///.../index.html` shows a temporary-preview notice and keeps only reflections/display prefs locally (`frontend/development-mode.js:33-41`, `paths-lab.js:79-99`).
- The served app requires a session and server access; prayer records are **API-only with no local fallback** (`MIHWAR-DAILY-USE-READINESS-REPORT.md:10`, `frontend/daily-worship.js:81-95`).
- Network failure produces an error string ("Could not reach the server", `frontend/task-slice.js:77, 97`; `frontend/module-records.js:381, 414`) but no queue, so the user's action is lost.
- `frontend/api-client.js:18-19, 33-40` retries GETs once on 502/503/504 with a 12s timeout — good, but bounded and non-persistent.

So offline failure is not just an installability gap; it is a **data-loss UX** risk.

---

## 3. Current local storage footprint (relevant to offline design)

| Key | Owner module | Contents | Retention |
|---|---|---|---|
| `mihwar-development-display-v1` | `frontend/development-mode.js:15, 52-59` | `{language, theme}` | Device; **dev mode only** |
| `mihwer.dailyReflections` | `paths-lab.js:79-99` | daily path reflections | Device; no server sync |
| `mihwer.worship.settings.v1` | `frontend/daily-worship.js:9, 68-95` | prayer calculation settings | Device; separate from server `user_preferences` |
| `mihwar-independent-auth-v1` | `frontend/auth.js:261` | Supabase session | Device; server-verified |

There is **no IndexedDB** anywhere in app code. `localStorage` is used only for the four keys above; it is not a viable offline data store for 30+ record types.

---

## 4. What to build (target PWA scope)

### 4.1 Installability (small, safe first step)

1. Add `manifest.webmanifest` with `name: "مِحوَر — استوديو الرحلة"`, `short_name: "مِحوَر"`, `lang: "ar"`, `dir: "rtl"`, `start_url: "/#/journey/day"`, `display: "standalone"`, `background_color`/`theme_color` from the core tokens (`style.css:1-3`), and 192/512 + maskable icons derived from the existing `◈` brand (`index.html:59`).
2. Link it from `index.html` head and add `theme-color` meta.
3. Add icons to `scripts/prepare-static-assets.cjs:10-60` STATIC_FILES so `build-output/` contains them.
4. Handle `beforeinstallprompt` with a non-blocking, opt-in UI under More → Install; never auto-prompt.
5. Only present install on the served HTTPS/localhost origin — never on `file://` (development mode is a preview, `frontend/development-mode.js:17-31`).

### 4.2 Shell caching (service worker v1)

Precache: `index.html`, core CSS/JS shell, `vendor/` assets, `assets/` images. Runtime cache-first for static assets, network-first for API reads with a clear "showing cached data — last updated …" label, never cache authenticated responses in a shared cache. Versioned cache names with explicit cleanup of old caches. Do **not** cache auth/session or private record bodies without user consent and encryption considerations (`MIHWAR-SECURITY-MODEL.md:104` warns that client-side storage is not a secret store).

### 4.3 Offline scope (explicit, narrow)

**Allowed offline (device cache + outbox):** create/edit task, toggle task completion, add reflection/note, shopping item check, habit record draft, prayer record draft (with consent already recorded server-side).

**Not allowed offline:** auth changes, entitlement/trial/activation, attachments upload, finance transactions, sharing/permissions. These must show an honest "requires connection" state.

Outbox design: `{opId, entity, op, payload, expectedVersion, createdAt, attempts}` persisted in IndexedDB; replay with `expected_version` (`frontend/api-client.js:66-89`) on reconnect; surface states `pending → syncing → saved | conflict | failed`; never silently overwrite on conflict (`frontend/task-slice.js:65-67`).

### 4.4 Offline UX states

- Global status chip in the shell: "Connected / Offline · 3 pending changes".
- Per-record badge: `Saved to your account`, `On this device — waiting to sync`, `Server changed — review`, `Couldn't save — retry`.
- Empty state explains why content is missing: "No cached data for this period; connect to load from your account" (distinct from "No records yet").
- On sign-in/sign-out, clear or partition the IndexedDB store by user id to prevent cross-account leakage.

---

## 5. Risks and constraints

| Risk | Mitigation | Evidence |
|---|---|---|
| Private data on shared device | Opt-in offline, per-user partition, clear "remove offline data" action | `MIHWAR-SECURITY-MODEL.md:104` |
| Stale cached data presented as current | Timestamp label + network-first for reads | `frontend/task-slice.js:109` timeline staleness concerns |
| SW cache invalidation across frequent builds | Versioned cache names, precache manifest generated by `scripts/prepare-static-assets.cjs` | build script current list at lines 10-60 |
| `file://` preview confusion | Disable SW/manifest entirely in dev mode; keep explicit notice | `frontend/development-mode.js:33-41` |
| Service worker scope with hash routing | `start_url` with hash + navigation fallback to `index.html` | `app.js:69-73` hash routing |
| Consent gating for prayer/health offline | Do not allow first-time consent offline; only record drafts when consent already stored server-side | `frontend/module-records.js:249-279`, migration `202612020002` |

---

## 6. Phasing

1. **Phase A — installability only** (manifest, icons, meta, opt-in prompt). No data behavior change.
2. **Phase B — asset caching SW** (shell precache + static runtime cache, no private data cached).
3. **Phase C — read cache with timestamps** for non-sensitive lists; explicit stale banner.
4. **Phase D — outbox + IndexedDB** for the narrow write set; conflict UI and per-user partition.
5. **Phase E — verification** (offline drill, kill/restart, account switch, cache-bust after deploy).

Each phase must be independently verifiable; do not combine SW registration with outbox writes in one release.

---

## 7. Acceptance criteria

- Lighthouse PWA installability checks pass on the served origin.
- App installs on Android/Desktop; launched icon opens `#/journey/day` in standalone mode with correct RTL.
- Airplane-mode launch shows cached shell + honest offline banner; no fictional data appears.
- Queued task completion survives refresh and syncs on reconnect with correct `expected_version`.
- Simulated `version_conflict` shows review UI and does not overwrite server data.
- Signing out removes or partitions offline data for that account.
- `file://` preview never registers a service worker and still shows the temporary notice.
- Cache update after a build serves new assets without a manual hard reload.
