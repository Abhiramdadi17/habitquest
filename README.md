# HabitQuest 🔥

A habit tracker with a flame spirit living in it. Install it to your phone's home screen, check things off, and watch your companion grow — or sulk at you when you don't.

Zero dependencies, no build step, no accounts, no server. Everything stays on your device.

## What it does

- **Habits** — daily, or "N times per week". Emoji, colour, archive without losing history.
- **A pet that reacts** — the flame has seven moods and eight evolution stages tied to your streak. It talks when you tap it, objects when you poke it, and burns **blue** on the days you clear every single habit.
- **Streaks and XP** — perfect-day streaks, per-habit streaks, levels, and streak freezes that spend themselves to save a slip.
- **Stats** — contribution heatmaps per habit and combined, plus a weekly trend.
- **Reminders** — one gentle nudge a day at a time you choose. Silent if you're already done.
- **Offline** — a service worker caches the whole app; it runs with no network at all.

## Install it

Open the site on your phone in Chrome (Android) or Safari (iOS), then **Add to Home Screen**. It launches standalone, works offline, and only delivers background reminders once installed.

## Run it locally

Any static file server works — there is nothing to build.

```bash
python -m http.server 4173
```

## Tests

Plain Node, no framework:

```bash
node test/logic.test.js && node test/store.test.js && node test/reminders.test.js
```

## How it's put together

| File | Responsibility |
|---|---|
| `js/logic.js` | All streak, XP, level and pet-mood maths. Pure functions, no DOM. |
| `js/store.js` | Versioned localStorage persistence, export/import. |
| `js/reminder-rules.js` | When a reminder is owed — shared by the service worker and the tests. |
| `js/reminders.js` | Permission, scheduling, and the snapshot the worker reads. |
| `js/ui/*` | One module per screen, plus the pet, its dialogue, and the effects. |
| `sw.js` | Offline cache and notification delivery. |

Nothing derived is ever stored. Streaks, XP, levels and the pet's mood are all recomputed from the check-off log on load, so the state can't drift out of sync with reality.

### A note on reminder reliability

There is no server, so there is no guaranteed alarm. Reminders fire on time while the app is open, catch up the next time you open it, and use Periodic Background Sync when the app is installed — in that last case your phone decides the exact moment, so it can arrive late. The settings screen tells you which mode you're in.

## Licence

MIT
