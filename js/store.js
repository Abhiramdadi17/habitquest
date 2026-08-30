// Versioned persistence over a localStorage-like object (injectable for tests).
// Mutating methods save automatically and return what they changed.

import { todayStr, addDays } from "./logic.js";

export const STORAGE_KEY = "habitquest:v1";
export const CORRUPT_KEY = "habitquest:corrupt";
export const SCHEMA_VERSION = 1;

function defaultState() {
  return {
    version: SCHEMA_VERSION,
    habits: [],
    log: [],
    settings: {
      theme: "auto",
      petName: "",
      reminder: { enabled: false, time: "20:00" },
    },
  };
}

function validate(data) {
  return (
    data && typeof data === "object" &&
    data.version === SCHEMA_VERSION &&
    Array.isArray(data.habits) &&
    Array.isArray(data.log)
  );
}

function load(storage) {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return defaultState();
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    storage.setItem(CORRUPT_KEY, raw); // keep for manual recovery
    return defaultState();
  }
  if (typeof data?.version === "number" && data.version > SCHEMA_VERSION) {
    throw new Error(`Data version ${data.version} is newer than this app (${SCHEMA_VERSION})`);
  }
  if (!validate(data)) {
    storage.setItem(CORRUPT_KEY, raw);
    return defaultState();
  }
  data.settings = { ...defaultState().settings, ...data.settings };
  return data;
}

function assertBackfillable(dateStr) {
  const today = todayStr();
  if (dateStr !== today && dateStr !== addDays(today, -1)) {
    throw new Error(`backfill limited to today and yesterday (got ${dateStr})`);
  }
}

export function createStore(storage) {
  const state = load(storage);

  function save() {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }

  function habit(id) {
    const h = state.habits.find((h) => h.id === id);
    if (!h) throw new Error(`no habit ${id}`);
    return h;
  }

  return {
    state,
    save,

    addHabit({ name, emoji, color, cadence }) {
      const h = {
        id: `h_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        name, emoji, color, cadence,
        createdAt: todayStr(),
        archivedAt: null,
      };
      state.habits.push(h);
      save();
      return h;
    },

    editHabit(id, patch) {
      Object.assign(habit(id), patch);
      save();
    },

    archiveHabit(id) {
      habit(id).archivedAt = todayStr();
      save();
    },

    unarchiveHabit(id) {
      habit(id).archivedAt = null;
      save();
    },

    toggleDone(habitId, dateStr) {
      assertBackfillable(dateStr);
      const i = state.log.findIndex(
        (e) => e.type === "done" && e.habitId === habitId && e.date === dateStr
      );
      if (i >= 0) state.log.splice(i, 1);
      else state.log.push({ type: "done", date: dateStr, habitId });
      save();
      return i < 0; // true = now done
    },

    recordFreezes(dates) {
      const known = new Set(state.log.filter((e) => e.type === "freeze").map((e) => e.date));
      let added = false;
      for (const date of dates) {
        if (!known.has(date)) {
          state.log.push({ type: "freeze", date });
          added = true;
        }
      }
      if (added) save();
    },

    setSetting(key, value) {
      state.settings[key] = value;
      save();
    },

    exportJSON() {
      return JSON.stringify(state, null, 2);
    },

    importJSON(str) {
      let data;
      try {
        data = JSON.parse(str);
      } catch {
        throw new Error("Invalid backup: not JSON");
      }
      if (!validate(data)) throw new Error("Invalid backup: wrong shape or version");
      data.settings = { ...defaultState().settings, ...data.settings };
      state.habits = data.habits;
      state.log = data.log;
      state.settings = data.settings;
      save();
    },
  };
}
