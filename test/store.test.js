import assert from "node:assert/strict";
import { createStore, STORAGE_KEY, CORRUPT_KEY } from "../js/store.js";
import { todayStr, addDays } from "../js/logic.js";

let n = 0;
function test(name, fn) {
  try { fn(); n++; }
  catch (e) { console.error(`FAIL: ${name}`); throw e; }
}

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    _map: map,
  };
}

const TODAY = todayStr();
const YESTERDAY = addDays(TODAY, -1);

test("fresh storage -> default state", () => {
  const s = createStore(fakeStorage());
  assert.equal(s.state.version, 1);
  assert.deepEqual(s.state.habits, []);
  assert.deepEqual(s.state.log, []);
  assert.equal(s.state.settings.theme, "auto");
  assert.equal(s.state.settings.petName, "");
});

test("save/load round trip", () => {
  const storage = fakeStorage();
  const s = createStore(storage);
  s.addHabit({ name: "Gym", emoji: "🏋️", color: "#e0a458", cadence: { type: "daily" } });
  const s2 = createStore(storage);
  assert.equal(s2.state.habits.length, 1);
  assert.equal(s2.state.habits[0].name, "Gym");
  assert.equal(s2.state.habits[0].createdAt, TODAY);
  assert.ok(s2.state.habits[0].id);
});

test("corrupt JSON -> default state, raw preserved", () => {
  const storage = fakeStorage({ [STORAGE_KEY]: "{not json" });
  const s = createStore(storage);
  assert.deepEqual(s.state.habits, []);
  assert.equal(storage.getItem(CORRUPT_KEY), "{not json");
});

test("future version -> throws", () => {
  const storage = fakeStorage({ [STORAGE_KEY]: JSON.stringify({ version: 99, habits: [], log: [] }) });
  assert.throws(() => createStore(storage), /version/i);
});

test("toggleDone on/off, today and yesterday only", () => {
  const s = createStore(fakeStorage());
  const h = s.addHabit({ name: "Read", emoji: "📖", color: "#fff", cadence: { type: "daily" } });
  s.toggleDone(h.id, TODAY);
  assert.equal(s.state.log.length, 1);
  s.toggleDone(h.id, TODAY);
  assert.equal(s.state.log.length, 0);
  s.toggleDone(h.id, YESTERDAY);
  assert.equal(s.state.log.length, 1);
  assert.throws(() => s.toggleDone(h.id, addDays(TODAY, -2)), /backfill/i);
  assert.throws(() => s.toggleDone(h.id, addDays(TODAY, 1)), /backfill/i);
});

test("editHabit patches, archiveHabit keeps log", () => {
  const s = createStore(fakeStorage());
  const h = s.addHabit({ name: "Run", emoji: "🏃", color: "#fff", cadence: { type: "daily" } });
  s.toggleDone(h.id, TODAY);
  s.editHabit(h.id, { name: "Jog", cadence: { type: "weekly", target: 3 } });
  assert.equal(s.state.habits[0].name, "Jog");
  assert.equal(s.state.habits[0].cadence.target, 3);
  s.archiveHabit(h.id);
  assert.equal(s.state.habits[0].archivedAt, TODAY);
  assert.equal(s.state.log.length, 1);
  s.unarchiveHabit(h.id);
  assert.equal(s.state.habits[0].archivedAt, null);
});

test("import validates shape", () => {
  const s = createStore(fakeStorage());
  assert.throws(() => s.importJSON("{}"), /invalid/i);
  assert.throws(() => s.importJSON("not json"), /invalid/i);
  assert.throws(() => s.importJSON(JSON.stringify({ version: 2, habits: [], log: [] })), /invalid/i);
});

test("export -> import round trip", () => {
  const s = createStore(fakeStorage());
  const h = s.addHabit({ name: "Gym", emoji: "🏋️", color: "#e0a458", cadence: { type: "daily" } });
  s.toggleDone(h.id, TODAY);
  s.setSetting("petName", "Cinder");
  const json = s.exportJSON();
  const s2 = createStore(fakeStorage());
  s2.importJSON(json);
  assert.deepEqual(s2.state, s.state);
});

test("save reports failure without throwing", () => {
  const storage = fakeStorage();
  const s = createStore(storage);
  storage.setItem = () => { throw new Error("quota"); };
  assert.equal(s.save(), false);
});

console.log(`OK ${n} tests`);
