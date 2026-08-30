import { shouldNotify, localDateStr } from "./js/reminder-rules.js";

const CACHE = "habitquest-v4";
const REMINDER_CACHE = "habitquest-reminder";
const SNAPSHOT_URL = "__habitquest-reminder";
const SYNC_TAG = "habitquest-reminder";
const SHELL = [
  ".",
  "index.html",
  "css/style.css",
  "js/app.js",
  "js/store.js",
  "js/logic.js",
  "js/ui/today.js",
  "js/ui/stats.js",
  "js/ui/habits.js",
  "js/ui/pet.js",
  "js/ui/fx.js",
  "js/ui/dialogue.js",
  "js/reminders.js",
  "js/reminder-rules.js",
  "manifest.webmanifest",
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE && k !== REMINDER_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

/* ---------------- reminders ---------------- */

async function readSnapshot() {
  const c = await caches.open(REMINDER_CACHE);
  const res = await c.match(SNAPSHOT_URL);
  return res ? res.json() : null;
}

async function writeSnapshot(snap) {
  const c = await caches.open(REMINDER_CACHE);
  await c.put(
    SNAPSHOT_URL,
    new Response(JSON.stringify(snap), { headers: { "Content-Type": "application/json" } })
  );
}

async function maybeNotify(force = false) {
  const snap = await readSnapshot();
  const verdict = shouldNotify(snap, new Date(), { force });
  if (!verdict.notify) return;

  await self.registration.showNotification(verdict.title, {
    body: verdict.body,
    tag: "habitquest-reminder", // replaces, never stacks
    icon: "icons/icon-192.png",
    badge: "icons/icon-192.png",
    data: { url: "./" },
  });

  if (verdict.record) await writeSnapshot({ ...snap, lastNotified: localDateStr() });
}

self.addEventListener("periodicsync", (e) => {
  if (e.tag === SYNC_TAG) e.waitUntil(maybeNotify());
});

self.addEventListener("message", (e) => {
  if (e.data?.type === "check-reminder") e.waitUntil(maybeNotify(e.data.force));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const c of clients) {
        if ("focus" in c) return c.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow("./");
    })()
  );
});

// Cache-first for everything (fully offline app); network fills gaps.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(
      (hit) =>
        hit ||
        fetch(e.request).then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
          return res;
        })
    )
  );
});
