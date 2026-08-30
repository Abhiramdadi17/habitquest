// Daily reminders, entirely on-device.
//
// The service worker is what actually shows a notification, but it cannot read
// localStorage. So the page writes a small snapshot into Cache Storage (which
// the worker *can* read) and the worker decides from that. One code path owns
// the decision — the page only ever nudges the worker to re-check.

import { petState, todayStr } from "./logic.js";

export const REMINDER_CACHE = "habitquest-reminder";
export const SNAPSHOT_URL = "__habitquest-reminder";
export const SYNC_TAG = "habitquest-reminder";
export const DEFAULT_TIME = "20:00";

let timer = null;

export function reminderSupported() {
  return typeof Notification !== "undefined" && "serviceWorker" in navigator && "caches" in window;
}

export function permissionState() {
  if (!reminderSupported()) return "unsupported";
  return Notification.permission; // "default" | "granted" | "denied"
}

export async function requestPermission() {
  if (!reminderSupported()) return "unsupported";
  return Notification.requestPermission();
}

async function readSnapshot() {
  try {
    const c = await caches.open(REMINDER_CACHE);
    const res = await c.match(SNAPSHOT_URL);
    return res ? await res.json() : null;
  } catch {
    return null;
  }
}

// Mirror just enough state for the worker to write a good notification.
export async function syncSnapshot(state) {
  if (!reminderSupported()) return;
  const r = state.settings.reminder ?? {};
  const ps = petState(state.habits, state.log, todayStr());
  const prev = await readSnapshot();
  const snap = {
    enabled: !!r.enabled,
    time: r.time || DEFAULT_TIME,
    date: todayStr(),
    remaining: ps.remaining,
    total: ps.total,
    streak: ps.streak,
    petName: state.settings.petName || "Your flame",
    lastNotified: prev?.lastNotified ?? null,
  };
  try {
    const c = await caches.open(REMINDER_CACHE);
    await c.put(
      SNAPSHOT_URL,
      new Response(JSON.stringify(snap), { headers: { "Content-Type": "application/json" } })
    );
  } catch {
    /* storage blocked — reminders just won't fire */
  }
}

// Ask the worker to evaluate the snapshot right now.
export async function checkNow(force = false) {
  if (!reminderSupported()) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    (reg.active ?? reg.waiting)?.postMessage({ type: "check-reminder", force });
  } catch {
    /* no worker yet */
  }
}

// Precise firing while the app is open, plus catch-up when it was closed.
export function scheduleInPage(state) {
  clearTimeout(timer);
  const r = state.settings.reminder;
  if (!r?.enabled || permissionState() !== "granted") return;

  const [h, m] = String(r.time || DEFAULT_TIME).split(":").map(Number);
  const now = new Date();
  const at = new Date(now);
  at.setHours(h, m, 0, 0);

  if (at <= now) {
    checkNow(); // time already passed today — the worker decides if it's still owed
    at.setDate(at.getDate() + 1); // then wait for tomorrow
  }
  timer = setTimeout(() => {
    checkNow();
    scheduleInPage(state);
  }, at - now + 500);
}

// Background delivery when the app is closed. Chrome/Android only, and the
// browser decides the cadence — this is best-effort, never guaranteed.
export async function registerPeriodicSync() {
  try {
    const reg = await navigator.serviceWorker.ready;
    if (!("periodicSync" in reg)) return false;
    const status = await navigator.permissions.query({ name: "periodic-background-sync" });
    if (status.state !== "granted") return false;
    await reg.periodicSync.register(SYNC_TAG, { minInterval: 12 * 60 * 60 * 1000 });
    return true;
  } catch {
    return false;
  }
}

export async function backgroundDeliveryAvailable() {
  try {
    const reg = await navigator.serviceWorker.ready;
    if (!("periodicSync" in reg)) return false;
    const tags = await reg.periodicSync.getTags();
    return tags.includes(SYNC_TAG);
  } catch {
    return false;
  }
}
