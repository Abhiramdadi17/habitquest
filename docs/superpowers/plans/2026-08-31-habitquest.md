# HabitQuest Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the HabitQuest PWA per `docs/superpowers/specs/2026-08-31-habitquest-design.md` — a fun on-device habit tracker with XP, streaks, and a flame-spirit pet.

**Architecture:** Zero-build vanilla ES-module PWA. `js/logic.js` holds all pure game/streak math (unit-tested with plain node). `js/store.js` persists a versioned JSON doc in localStorage; all derived state (XP, level, streaks, pet stage/mood) is recomputed from the log on load. Three screen renderers under `js/ui/`, wired by `js/app.js`. Service worker gives offline/installability.

**Tech Stack:** HTML/CSS/JS (ES modules), no dependencies, `node:test`-free plain node assert tests, GitHub Pages later.

## Global Constraints

- No build step, no npm, no external dependencies or CDNs.
- Dates are local-timezone `YYYY-MM-DD` strings; day boundary = local midnight.
- Derived state (XP, level, streaks, freezes, pet stage/mood) is never stored — always recomputed from `log`.
- Schema `version: 1`. Habit cadence: `{type:"daily"}` or `{type:"weekly", target:1..7}`.
- XP: +10 per done, +25 perfect-day bonus. Level n costs `100*n` XP beyond level n-1. Titles: Spark, Ember, Flame, Blaze, Inferno, Unstoppable (then Unstoppable II, III…).
- Freezes: +1 per 7 consecutive perfect days, bank max 2, auto-spent on a missed day, logged as `{type:"freeze",date}`.
- Backfill: today and yesterday only.
- Pet stages at overall streak ≥ 0,1,3,7,14,30,60,100 (8 visual stages).
- Mobile-first at 375×812; must work light + dark; UI must never horizontally scroll.
- Commit after every task in `D:\habitquest`.

---

### Task 1: Logic core (`js/logic.js`) with unit tests

**Files:**
- Create: `js/logic.js`, `test/logic.test.js`

**Interfaces — Produces (all pure, exported):**
- `todayStr(d=new Date()) -> "YYYY-MM-DD"` (local)
- `addDays(dateStr, n) -> dateStr`
- `isoWeekKey(dateStr) -> "2026-W36"`; `weekDates(dateStr) -> [7 dateStrs Mon..Sun]`
- `activeHabitsOn(habits, dateStr)` — created ≤ date, not archived before date
- `dueToday(habit)` — daily always true; weekly true (targets are per-week, any day counts)
- `doneOn(log, habitId, dateStr) -> bool`; `weekCount(log, habitId, dateStr) -> n`
- `isPerfectDay(habits, log, dateStr)` — every active daily habit done that day AND no weekly habit's week is doomed by that day's inaction *(simplified per spec: perfect day = all active daily habits done + each weekly habit either already at target this week or done that day or still achievable — implement as: all daily done, and that's it for weeklies EXCEPT count weekly habit done-today toward perfect only if there are no daily habits? NO — final rule below)*
  - **Final rule (unambiguous):** a day is perfect iff every active **daily** habit is done that day, **and** if there are zero active daily habits, at least one check-off happened that day. Weekly habits contribute streaks/XP but never break a perfect day.
- `habitStreak(habits, log, habit, todayStr) -> {current, best}` — daily: consecutive days ending today-or-yesterday; weekly: consecutive ISO weeks at target, current week alive while still achievable
- `overallStreak(habits, log, todayStr) -> {current, best, freezesBanked, freezeDates:[]}` — walks days from first log date; perfect days extend; each 7-run earns a freeze (bank ≤ 2); a non-perfect day with a banked freeze consumes it (freeze event) and preserves current; otherwise current resets. Days before first habit creation are ignored; today being incomplete does not break the streak (streak counts through yesterday, plus today if perfect so far).
- `totalXP(habits, log) -> n` (10×done + 25×perfect days, excluding today's perfect bonus until day complete — include today if perfect now)
- `levelFor(xp) -> {level, title, into, need}` where `need = 100*level` for next
- `petState(habits, log, todayStr) -> {stage:0..7, mood}` mood ∈ `"sleepy"|"happy"|"ecstatic"|"sulky"`: sulky if yesterday existed and was not perfect (and no freeze covered it); sleepy if nothing done today; happy if some done; ecstatic if perfect today. Stage from `overallStreak.current` thresholds [1,3,7,14,30,60,100].

**Steps:**
- [ ] **Step 1:** Write `test/logic.test.js` using `assert` + hand-built fixtures covering: date math across month ends; ISO week boundaries (Sun/Mon); daily streak with gap; weekly streak (target 3) across weeks incl. alive current week; freeze earn at 7, bank cap 2, spend on miss; perfect-day rule (dailies only; zero-daily edge); XP totals; level curve (0→Spark L1, 100→L2, 300→L3…); pet stage thresholds and all four moods.
- [ ] **Step 2:** Run `node test/logic.test.js` → fails (module missing).
- [ ] **Step 3:** Implement `js/logic.js`.
- [ ] **Step 4:** `node test/logic.test.js` → all pass, prints `OK <n> tests`.
- [ ] **Step 5:** Commit `feat: logic core with tests`.

### Task 2: Store (`js/store.js`) with tests

**Files:**
- Create: `js/store.js`, `test/store.test.js`

**Interfaces — Produces:**
- `createStore(storage)` (storage = localStorage-like `{getItem,setItem}`; injectable for tests) →
  `{ state, save(), addHabit({name,emoji,color,cadence}), editHabit(id,patch), archiveHabit(id), toggleDone(habitId,dateStr), setSetting(k,v), exportJSON(), importJSON(str) }`
- Key `"habitquest:v1"`. `load`: missing → default `{version:1,habits:[],log:[],settings:{theme:"auto",petName:""}}`; malformed JSON → default but keep raw under `"habitquest:corrupt"`; future version → throw.
- `toggleDone` rejects dates other than today/yesterday; toggling off removes the done entry.
- `save()` returns `true/false` (try/catch), UI shows banner on false.
- `importJSON` validates shape (`version===1`, arrays present) else throws with message.

**Steps:**
- [ ] **Step 1:** Write `test/store.test.js` with a fake storage object: default init; round-trip save/load; corrupt JSON fallback + raw preserved; toggle on/off; backfill guard (2-days-ago throws); archive keeps log; import validation (bad shape throws, good replaces); export re-imports cleanly.
- [ ] **Step 2:** Run → fail. **Step 3:** Implement. **Step 4:** `node test/store.test.js` → OK. **Step 5:** Commit `feat: versioned store`.

### Task 3: App shell + design system

**Files:**
- Create: `index.html`, `css/style.css`, `js/app.js`, `.claude/launch.json` (static server config)

**Details:** Load the **frontend-design** skill before this task to set visual direction (dark-leaning cozy "campfire arcade" vibe; distinctive display font from Google Fonts is NOT allowed offline — use a system stack with character, e.g. `ui-rounded`/`"Segoe UI Variable Display"` fallbacks). CSS custom properties for full token set on `:root` (light) + `[data-theme]`/media overrides (mirroring the artifact theming pattern). Three `<section>` screens + fixed bottom tab bar (Today 🔥 / Stats 📊 / Habits ⚙️), tab switching in `app.js` (no router lib). App state: `createStore(localStorage)` + re-render current screen on every mutation. Serve with `npx`-free static server: use `python -m http.server 4173` via launch.json, or any available static server.

**Steps:**
- [ ] Build shell + tokens + tabs → open preview at mobile viewport → screenshot shows 3 switchable empty screens, no console errors, no horizontal scroll → commit `feat: app shell`.

### Task 4: Habits screen (CRUD + settings)

**Files:**
- Create: `js/ui/habits.js`; Modify: `js/app.js`, `css/style.css`

**Details:** List (active + collapsed archived), add/edit via bottom-sheet form: name (required), emoji picker (curated ~24 emoji grid), 8 preset colors, cadence toggle daily/weekly + target stepper 1–7. Archive with confirm. Settings block: theme (auto/light/dark), pet rename, Export (Blob download `habitquest-backup-YYYY-MM-DD.json`), Import (file input → confirm → `importJSON`). Verify via browser: create 3 habits (2 daily, 1 weekly×3), edit one, archive/unarchive, export downloads, import restores. Commit `feat: habits management`.

- [ ] Implement + verify in preview + commit.

### Task 5: Today screen + check-off flow

**Files:**
- Create: `js/ui/today.js`; Modify: `js/app.js`, `css/style.css`

**Details:** Header placeholder slot for pet (Task 6) + streak count + level title + XP bar (from `totalXP`/`levelFor`). Habit cards (emoji, name, weekly "n/target this week" chip) with large check control; tap → `toggleDone` → re-render. "Yesterday" link toggles the screen into backfill mode (amber banner, same cards for yesterday, exit control). Empty state points to Habits tab. Verify: check/uncheck updates XP bar and weekly chip; yesterday mode works; 2-days-ago impossible. Commit `feat: today screen`.

- [ ] Implement + verify in preview + commit.

### Task 6: Flame-spirit pet (`js/ui/pet.js`)

**Files:**
- Create: `js/ui/pet.js`; Modify: `js/ui/today.js`, `css/style.css`

**Details:** Inline SVG flame creature (layered teardrop body, inner glow, two eyes, tiny mouth) rendered from `petState()`. 8 stages: scale + added details (stage≥2 inner flame, ≥3 spark dots, ≥5 aura ring, ≥7 crown). Moods change eyes/mouth/filter (sleepy: half-closed lids + desaturate; happy: open; ecstatic: star eyes + bounce; sulky: down-turned + 60% opacity blue-shift). CSS keyframe idle flicker; tap → wiggle animation; check-off hop hook exposed as `pet.react("hop"|"flare")`. First-launch name prompt (inline card, stores `settings.petName`), name shown under pet. Load **motion-design** skill for timing/easing. Verify all moods/stages by temporarily seeding store from console, then clear. Commit `feat: flame-spirit pet`.

- [ ] Implement + verify in preview + commit.

### Task 7: Juice (XP float, confetti, level-up)

**Files:**
- Create: `js/ui/fx.js`; Modify: `js/ui/today.js`, `css/style.css`

**Details:** `fx.xpFloat(el,"+10")` absolute-positioned float-up-fade; `fx.confetti()` ~80 CSS-animated particles in a fixed overlay, auto-cleaned; `fx.levelUp(title)` full-screen overlay (pet flare + new title, tap to dismiss). Trigger rules in today.js: every check-on → xpFloat + pet hop; transition into perfect day → confetti + "+25"; `levelFor` level increase → levelUp. Respect `prefers-reduced-motion` (skip particles/overlays, keep state changes). Verify each trigger in preview. Commit `feat: celebration fx`.

- [ ] Implement + verify in preview + commit.

### Task 8: Stats screen

**Files:**
- Create: `js/ui/stats.js`; Modify: `js/app.js`, `css/style.css`

**Details:** Load **dataviz** skill first. Combined heatmap (last 20 weeks, GitHub-style grid, intensity = fraction of active dailies done + weekly done counts), per-habit heatmaps (habit color scale), streak cards (current/best per habit + overall from logic fns), completion % last 30 days, weekly trend (7 tiny bars per week × 8 weeks, inline SVG). All scrollable vertically only. Verify with seeded demo data spanning weeks, then clear. Commit `feat: stats screen`.

- [ ] Implement + verify in preview + commit.

### Task 9: PWA (manifest, icons, service worker)

**Files:**
- Create: `manifest.webmanifest`, `sw.js`, `icons/icon-192.png`, `icons/icon-512.png`, `icons/maskable-512.png`

**Details:** Manifest: name "HabitQuest", short_name "HabitQuest", standalone, portrait, theme/background colors from tokens, icons incl. maskable. Icons generated via a scratch node/canvas-free route: author `icons/icon.svg` (flame on rounded square) and rasterize with PowerShell + an available tool, or draw via browser canvas snapshot; simplest reliable path: render SVG in the preview and screenshot-crop is NOT acceptable — instead write a tiny `scratch/make-icons.html` page that draws to canvas and offers PNG data-URLs to save via the preview browser download… If tooling friction: ship SVG icon + PNGs generated by node with no deps using a minimal embedded PNG encoder is overkill — **use `magick` if installed, else fall back to serving `icon.svg` as any-purpose icon plus a 192/512 PNG produced through the browser canvas + manual save via preview**. sw.js: cache-first for app shell (versioned cache name, precache list, activate cleans old), network-falling-back-to-cache for everything else. Register in app.js. Verify: offline reload works (DevTools-equivalent: stop server, reload preview tab → app still loads). Commit `feat: PWA offline + install`.

- [ ] Implement + verify offline + commit.

### Task 10: Final verification + polish pass

- [ ] Run `node test/logic.test.js` and `node test/store.test.js` → all pass.
- [ ] Preview walkthrough at 375×812: fresh-user flow (name pet → add habits → check off → perfect day confetti), light + dark, no console errors, no horizontal scroll.
- [ ] Fix anything found; commit `chore: final polish`.
- [ ] Report to user with screenshots + phone install instructions (and offer GitHub Pages push — requires explicit OK since it publishes).

## Self-Review Notes

- Spec coverage: screens (T3–T8), mechanics (T1), store/backup (T2, T4), pet (T6), juice (T7), PWA (T9), testing (T1, T2, T10). Perfect-day ambiguity resolved with an explicit final rule (dailies-only + zero-daily edge). Icon generation has a decision path rather than a placeholder.
- Types/signatures consistent across tasks (store API consumed by T4/T5; logic API by T5/T6/T8; `pet.react` by T7).
