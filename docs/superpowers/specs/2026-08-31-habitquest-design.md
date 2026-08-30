# HabitQuest — Design Spec

**Date:** 2026-08-31
**Status:** Approved by Abhiram
**Goal:** A fun, game-flavored habit tracker Abhiram uses daily on his phone to build consistency and discipline.

## Summary

A zero-build vanilla PWA (HTML/CSS/JS, no framework, no npm) installed via "Add to Home Screen". Multiple habits with daily or N-times-per-week cadence. All data on-device (localStorage) with JSON export/import backup. The fun layer: XP and levels, per-habit and overall streaks, a flame companion that grows with the overall streak, streak freezes, and polished check-off animations.

## Delivery & hosting

- PWA: `manifest.webmanifest`, `sw.js` (cache-first app shell, works fully offline), icons.
- Developed and verified locally; later pushed to GitHub → GitHub Pages for the HTTPS install URL. Nothing is published without Abhiram's explicit go-ahead.
- Project lives at `D:\habitquest`, its own git repo.

## Screens (bottom-tab navigation, mobile-first)

### 1. Today (home)
- Header: level number + title, XP progress bar, overall streak flame with day count.
- Habit cards for everything due today: emoji icon, name, big tap target to check off.
- Weekly-target habits show "2/3 this week" progress on the card.
- Check-off: spring animation + "+10 XP" float-up. All habits done → confetti + "+25 perfect day" bonus. Level-up → full-screen moment.
- A control to view/check off **yesterday** (backfill limit: yesterday only).

### 2. Stats
- Per-habit and combined GitHub-style contribution heatmaps.
- Current and best streaks per habit and overall; completion percentages; week-by-week trend.

### 3. Habits (manage + settings)
- Add / edit / archive habits: name, emoji, color, cadence (daily, or target N times per week, N=1–7).
- Archiving hides a habit but keeps its history; no hard deletion of log data.
- Settings: JSON export (download) / import (restore), theme toggle.

## Game mechanics

- **XP:** +10 per habit check-off; +25 bonus when every habit due that day is done ("perfect day").
- **Levels:** smooth increasing curve — XP to reach level *n* is `100 * n * (n + 1) / 2` cumulative (i.e., each level needs `100 * n` more). Titles ascend: Spark, Ember, Flame, Blaze, Inferno, Unstoppable (then "Unstoppable II", III…).
- **Per-habit streak:** consecutive scheduled periods completed. Daily habit → consecutive days. Weekly habit → consecutive ISO weeks hitting the target (current week counts as alive while it can still be met).
- **Overall streak:** consecutive perfect days; the headline number. Rendered as a flame that grows/intensifies with streak length (stage thresholds e.g. 1, 3, 7, 14, 30, 60, 100 days).
- **Streak freezes:** each 7 consecutive perfect days earns 1 freeze, max 2 banked. A missed day auto-consumes a freeze to preserve the overall streak, with a visible notice. Freeze consumption is recorded as a log event.
- **Backfill rule:** yesterday can be checked off; anything older is locked.
- Removing/archiving a habit mid-day recomputes what "perfect day" means from that point forward only (history is judged against the habits that were active then, derived from habit `createdAt`/`archivedAt` dates).

## Architecture

```
habitquest/
  index.html            app shell: 3 screens + tab bar
  css/style.css         design tokens (CSS custom properties), light/dark, animations
  js/store.js           load/save/migrate/export/import (localStorage, versioned)
  js/logic.js           pure functions: streaks, weekly windows, XP, levels, freezes
  js/ui/today.js        Today screen renderer
  js/ui/stats.js        Stats screen renderer (heatmaps)
  js/ui/habits.js       Habits/settings screen renderer
  js/app.js             boot, routing between tabs, state wiring
  sw.js                 cache-first service worker
  manifest.webmanifest  PWA manifest
  icons/                app icons
  test/logic.test.js    unit tests, run with `node test/logic.test.js`
```

- ES modules, no build step, no dependencies.
- UI skills applied at build time: frontend-design (visual direction), motion-design (animation timing/easing), dataviz (heatmap).

## Data model

Log is the source of truth; everything gamified is derived.

```json
{
  "version": 1,
  "habits": [
    { "id": "h_x1", "name": "Gym", "emoji": "🏋️", "color": "#e0a458",
      "cadence": { "type": "daily" },
      "createdAt": "2026-08-31", "archivedAt": null }
  ],
  "log": [
    { "type": "done",   "date": "2026-08-31", "habitId": "h_x1" },
    { "type": "freeze", "date": "2026-09-04" }
  ],
  "settings": { "theme": "auto" }
}
```

- Weekly cadence: `{ "type": "weekly", "target": 3 }`.
- Streaks, XP, level, freeze bank are **recomputed from the log on every load** — no stored derived state, so nothing can drift or corrupt, and rule changes re-score history consistently.
- Dates are local-timezone `YYYY-MM-DD` strings; day boundary is local midnight.

## Error handling & reliability

- `store.js` guards every save with try/catch; on failure (quota, private mode) an in-app banner warns that data isn't persisting.
- Versioned schema with a migration function per version bump.
- Import validates the JSON shape and version before replacing data, and offers export-first.
- Malformed stored data → fall back to empty state but keep the raw string available for manual recovery (don't overwrite until the next successful save).

## Testing

- Unit tests (plain node, no framework) for `logic.js`: streak math across gaps, weekly-window edges (ISO week boundaries, partial current week), level curve, freeze earn/spend order, yesterday-backfill boundary, archived-habit perfect-day rules.
- UI verified in browser preview at mobile viewport (375×812), light and dark, including offline reload via service worker.

## Out of scope (YAGNI)

- Accounts, cloud sync, multi-device.
- Push notifications/reminders (PWA notifications on mobile are unreliable without a server; revisit later).
- Social features, sharing, widgets.
