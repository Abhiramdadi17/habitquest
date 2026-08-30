import assert from "node:assert/strict";
import { shouldNotify, reminderText, localDateStr } from "../js/reminder-rules.js";

let n = 0;
function test(name, fn) {
  try { fn(); n++; }
  catch (e) { console.error(`FAIL: ${name}`); throw e; }
}

const TODAY = "2026-08-31";
const at = (h, m = 0) => new Date(2026, 7, 31, h, m);

const snapshot = (over = {}) => ({
  enabled: true,
  time: "20:00",
  date: TODAY,
  remaining: 2,
  total: 3,
  streak: 5,
  petName: "Cinder",
  lastNotified: null,
  ...over,
});

test("localDateStr formats local dates", () => {
  assert.equal(localDateStr(at(20)), TODAY);
});

test("silent when reminders are off", () => {
  assert.equal(shouldNotify(snapshot({ enabled: false }), at(21)).notify, false);
  assert.equal(shouldNotify(null, at(21)).notify, false);
});

test("silent before the chosen time, fires at or after it", () => {
  assert.equal(shouldNotify(snapshot(), at(19, 59)).reason, "too-early");
  assert.equal(shouldNotify(snapshot(), at(20, 0)).notify, true);
  assert.equal(shouldNotify(snapshot(), at(23, 30)).notify, true);
});

test("only one reminder a day", () => {
  assert.equal(shouldNotify(snapshot({ lastNotified: TODAY }), at(21)).reason, "already-sent");
  assert.equal(shouldNotify(snapshot({ lastNotified: "2026-08-30" }), at(21)).notify, true);
});

test("silent when the day is already complete", () => {
  assert.equal(shouldNotify(snapshot({ remaining: 0 }), at(21)).reason, "nothing-due");
});

test("a stale snapshot means the new day is wholly undone", () => {
  // written yesterday, when 0 were left; today nothing has been checked off
  const stale = snapshot({ date: "2026-08-30", remaining: 0, total: 3 });
  const v = shouldNotify(stale, at(21));
  assert.equal(v.notify, true);
  assert.equal(v.remaining, 3);
});

test("force bypasses the time and once-a-day gates but not completion", () => {
  const v = shouldNotify(snapshot({ lastNotified: TODAY }), at(9), { force: true });
  assert.equal(v.notify, true);
  assert.equal(v.record, false); // a test send must not consume today's reminder
  assert.equal(shouldNotify(snapshot({ remaining: 0 }), at(9), { force: true }).notify, false);
});

test("a real reminder records itself, a forced one does not", () => {
  assert.equal(shouldNotify(snapshot(), at(21)).record, true);
});

test("wording adapts to count and streak", () => {
  assert.deepEqual(reminderText(snapshot(), 1), {
    title: "Cinder is getting cold",
    body: "1 habit left today. Your 5-day streak is riding on it.",
  });
  assert.equal(
    reminderText(snapshot({ streak: 1 }), 2).body,
    "2 habits left today. Don't lose the streak you just started."
  );
  assert.equal(reminderText(snapshot({ streak: 0 }), 2).body, "2 habits left today.");
  assert.equal(reminderText(snapshot({ petName: "" }), 1).title, "Your flame is getting cold");
});

console.log(`OK ${n} tests`);
