import { createStore } from "./store.js";
import { overallStreak, todayStr } from "./logic.js";
import { render as renderToday } from "./ui/today.js";
import { render as renderStats } from "./ui/stats.js";
import { render as renderHabits } from "./ui/habits.js";
import { syncSnapshot, scheduleInPage, registerPeriodicSync } from "./reminders.js";

export const store = createStore(localStorage);

const screens = {}; // name -> render(container)
export function registerScreen(name, render) {
  screens[name] = render;
}

let activeScreen = "today";

export function rerender() {
  const el = document.getElementById(`screen-${activeScreen}`);
  if (el && screens[activeScreen]) screens[activeScreen](el);
}

export function showScreen(name) {
  activeScreen = name;
  for (const s of document.querySelectorAll(".screen")) {
    s.hidden = s.id !== `screen-${name}`;
  }
  for (const t of document.querySelectorAll(".tab")) {
    t.classList.toggle("is-active", t.dataset.screen === name);
  }
  rerender();
}

export function warn(msg) {
  const b = document.getElementById("banner");
  b.textContent = msg;
  b.hidden = false;
  setTimeout(() => { b.hidden = true; }, 5000);
}

// Persist a mutation, surface storage failure, repaint.
export function commit() {
  if (!store.save()) warn("Couldn't save — storage is full or blocked. Export a backup!");
  rerender();
  syncSnapshot(store.state); // keep the worker's view of "what's left" current
  scheduleInPage(store.state);
}

export function applyTheme() {
  const t = store.state.settings.theme;
  if (t === "auto") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
}

function boot() {
  applyTheme();

  // Materialize any freeze consumptions into the log (visible record).
  const os = overallStreak(store.state.habits, store.state.log, todayStr());
  store.recordFreezes(os.freezeDates);

  for (const t of document.querySelectorAll(".tab")) {
    t.addEventListener("click", () => showScreen(t.dataset.screen));
  }
  showScreen("today");

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker
      .register("sw.js", { type: "module" })
      .then(async () => {
        await syncSnapshot(store.state);
        scheduleInPage(store.state); // also catches up a reminder we owed
        if (store.state.settings.reminder?.enabled) registerPeriodicSync();
      })
      .catch(() => {});
  }
}

registerScreen("today", renderToday);
registerScreen("stats", renderStats);
registerScreen("habits", renderHabits);

boot();
