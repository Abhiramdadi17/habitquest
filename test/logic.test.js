import assert from "node:assert/strict";
import {
  todayStr, addDays, isoWeekKey, weekDates,
  activeHabitsOn, doneOn, weekCount, isPerfectDay,
  habitStreak, overallStreak, totalXP, levelFor, stageFor, petState,
} from "../js/logic.js";

let n = 0;
function test(name, fn) {
  try { fn(); n++; }
  catch (e) { console.error(`FAIL: ${name}`); throw e; }
}

const daily = (id, createdAt, archivedAt = null) =>
  ({ id, name: id, emoji: "x", color: "#fff", cadence: { type: "daily" }, createdAt, archivedAt });
const weekly = (id, target, createdAt, archivedAt = null) =>
  ({ id, name: id, emoji: "x", color: "#fff", cadence: { type: "weekly", target }, createdAt, archivedAt });
const done = (date, habitId) => ({ type: "done", date, habitId });

// --- dates ---
test("addDays across month end", () => {
  assert.equal(addDays("2026-01-31", 1), "2026-02-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});
test("todayStr formats a Date", () => {
  assert.equal(todayStr(new Date(2026, 7, 31, 9, 0)), "2026-08-31");
});
test("weekDates gives Mon..Sun containing the date", () => {
  const w = weekDates("2026-09-02"); // a Wednesday
  assert.equal(w[0], "2026-08-31");
  assert.equal(w[6], "2026-09-06");
  assert.equal(w.length, 7);
  const sun = weekDates("2026-09-06");
  assert.equal(sun[0], "2026-08-31");
});
test("isoWeekKey stable across one week, changes at Monday", () => {
  const k = isoWeekKey("2026-08-31");
  for (const d of weekDates("2026-08-31")) assert.equal(isoWeekKey(d), k);
  assert.notEqual(isoWeekKey("2026-09-07"), k);
  assert.equal(isoWeekKey("2026-01-01"), "2026-W01"); // Jan 1 2026 is a Thursday
});

// --- habit activity ---
test("activeHabitsOn respects createdAt/archivedAt", () => {
  const h1 = daily("a", "2026-08-10");
  const h2 = daily("b", "2026-08-20", "2026-08-25");
  assert.deepEqual(activeHabitsOn([h1, h2], "2026-08-09").map(h => h.id), []);
  assert.deepEqual(activeHabitsOn([h1, h2], "2026-08-21").map(h => h.id), ["a", "b"]);
  assert.deepEqual(activeHabitsOn([h1, h2], "2026-08-26").map(h => h.id), ["a"]);
});
test("doneOn / weekCount", () => {
  const log = [done("2026-08-31", "a"), done("2026-09-01", "a"), done("2026-08-30", "a")];
  assert.equal(doneOn(log, "a", "2026-08-31"), true);
  assert.equal(doneOn(log, "a", "2026-08-29"), false);
  assert.equal(weekCount(log, "a", "2026-09-02"), 2); // Mon 31 + Tue 01; Sun 30 is prior week
});

// --- perfect day ---
test("perfect day: all active dailies done", () => {
  const habits = [daily("a", "2026-08-01"), daily("b", "2026-08-01"), weekly("w", 3, "2026-08-01")];
  const log = [done("2026-08-31", "a"), done("2026-08-31", "b")];
  assert.equal(isPerfectDay(habits, log, "2026-08-31"), true);
  assert.equal(isPerfectDay(habits, [done("2026-08-31", "a")], "2026-08-31"), false);
});
test("perfect day with zero dailies needs at least one check-off", () => {
  const habits = [weekly("w", 3, "2026-08-01")];
  assert.equal(isPerfectDay(habits, [done("2026-08-31", "w")], "2026-08-31"), true);
  assert.equal(isPerfectDay(habits, [], "2026-08-31"), false);
});

// --- daily habit streak ---
test("daily streak current ends today or yesterday", () => {
  const h = daily("a", "2026-08-20");
  const log = [done("2026-08-28", "a"), done("2026-08-29", "a"), done("2026-08-30", "a")];
  assert.deepEqual(habitStreak([h], log, h, "2026-08-31"), { current: 3, best: 3 });
  const log2 = [...log, done("2026-08-31", "a")];
  assert.deepEqual(habitStreak([h], log2, h, "2026-08-31"), { current: 4, best: 4 });
});
test("daily streak gap resets current, keeps best", () => {
  const h = daily("a", "2026-08-20");
  const log = [done("2026-08-24", "a"), done("2026-08-25", "a"), done("2026-08-26", "a"),
               done("2026-08-28", "a"), done("2026-08-29", "a")];
  assert.deepEqual(habitStreak([h], log, h, "2026-08-30"), { current: 2, best: 3 });
});
test("daily streak zero when missed yesterday and today", () => {
  const h = daily("a", "2026-08-20");
  const log = [done("2026-08-25", "a")];
  assert.equal(habitStreak([h], log, h, "2026-08-31").current, 0);
});

// --- weekly habit streak ---
test("weekly streak counts consecutive at-target weeks; current week alive", () => {
  const h = weekly("w", 3, "2026-08-10");
  const log = [
    done("2026-08-17", "w"), done("2026-08-18", "w"), done("2026-08-19", "w"),
    done("2026-08-24", "w"), done("2026-08-25", "w"), done("2026-08-26", "w"),
    done("2026-08-31", "w"),
  ];
  assert.deepEqual(habitStreak([h], log, h, "2026-08-31"), { current: 2, best: 2 });
  const log2 = [...log, done("2026-09-01", "w"), done("2026-09-02", "w")];
  assert.deepEqual(habitStreak([h], log2, h, "2026-09-02"), { current: 3, best: 3 });
});
test("weekly streak breaks when current week is impossible", () => {
  const h = weekly("w", 7, "2026-08-10");
  const log = weekDates("2026-08-24").map(d => done(d, "w")); // full prior week
  // Sunday 2026-09-06 with 0 done this week: only 1 day left, needs 7 -> dead
  assert.equal(habitStreak([h], log, h, "2026-09-06").current, 0);
  assert.equal(habitStreak([h], log, h, "2026-09-06").best, 1);
});

// --- overall streak + freezes ---
test("overall streak earns and spends a freeze", () => {
  const h = daily("a", "2026-08-01");
  const log = [];
  for (let i = 1; i <= 7; i++) log.push(done(`2026-08-0${i}`, "a"));
  log.push(done("2026-08-09", "a"), done("2026-08-10", "a")); // 08 missed
  const s = overallStreak([h], log, "2026-08-10");
  assert.equal(s.current, 9); // 7 + frozen day preserved + 09 + today(10)
  assert.equal(s.best, 9);
  assert.equal(s.freezesBanked, 0);
  assert.deepEqual(s.freezeDates, ["2026-08-08"]);
});
test("freeze bank caps at 2", () => {
  const h = daily("a", "2026-08-01");
  const log = [];
  for (let i = 1; i <= 21; i++) log.push(done(todayStr(new Date(2026, 7, i)), "a"));
  const s = overallStreak([h], log, "2026-08-21");
  assert.equal(s.current, 21);
  assert.equal(s.freezesBanked, 2);
});
test("no freeze -> streak resets", () => {
  const h = daily("a", "2026-08-01");
  const log = [done("2026-08-01", "a"), done("2026-08-02", "a"), done("2026-08-04", "a")];
  const s = overallStreak([h], log, "2026-08-04");
  assert.equal(s.current, 1); // 03 missed with no freeze -> reset; today (04) perfect -> 1
  assert.equal(s.best, 2);
});
test("incomplete today does not break streak", () => {
  const h = daily("a", "2026-08-01");
  const log = [done("2026-08-01", "a"), done("2026-08-02", "a")];
  const s = overallStreak([h], log, "2026-08-03");
  assert.equal(s.current, 2);
});

// --- XP & levels ---
test("totalXP counts dones and perfect-day bonuses", () => {
  const h = daily("a", "2026-08-01");
  const log = [done("2026-08-01", "a"), done("2026-08-02", "a"), done("2026-08-03", "a")];
  assert.equal(totalXP([h], log, "2026-08-03"), 3 * 10 + 3 * 25);
});
test("level curve and titles", () => {
  assert.deepEqual(levelFor(0), { level: 1, title: "Spark", into: 0, need: 100 });
  assert.equal(levelFor(99).level, 1);
  assert.deepEqual(levelFor(100), { level: 2, title: "Ember", into: 0, need: 200 });
  assert.deepEqual(levelFor(250), { level: 2, title: "Ember", into: 150, need: 200 });
  assert.equal(levelFor(300).title, "Flame");
  assert.equal(levelFor(600).title, "Blaze");
  assert.equal(levelFor(1000).title, "Inferno");
  assert.equal(levelFor(1500).title, "Unstoppable");
  assert.equal(levelFor(2100).title, "Unstoppable II");
  assert.equal(levelFor(2800).title, "Unstoppable III");
});

// --- pet ---
test("stage thresholds", () => {
  const want = [[0, 0], [1, 1], [2, 1], [3, 2], [7, 3], [14, 4], [30, 5], [60, 6], [100, 7], [150, 7]];
  for (const [streak, stage] of want) assert.equal(stageFor(streak), stage, `streak ${streak}`);
});
const MORNING = new Date(2026, 7, 31, 9);
const EVENING = new Date(2026, 7, 31, 20);

test("pet moods: sleepy, happy, sulky", () => {
  const h = daily("a", "2026-08-01");
  const h2 = daily("b", "2026-08-01");
  const perfectYd = [done("2026-08-30", "a")];
  assert.equal(petState([h], perfectYd, "2026-08-31", MORNING).mood, "sleepy");
  assert.equal(petState([h], [], "2026-08-31", MORNING).mood, "sulky");
  assert.equal(
    petState([h, h2], [done("2026-08-30", "a"), done("2026-08-30", "b"), done("2026-08-31", "a")], "2026-08-31", MORNING).mood,
    "happy"
  );
});
test("blazing when dailies done but a weekly target is still open", () => {
  const h = daily("a", "2026-08-01");
  const w = weekly("w", 3, "2026-08-01");
  const ps = petState([h, w], [done("2026-08-31", "a")], "2026-08-31", MORNING);
  assert.equal(ps.mood, "blazing");
  assert.equal(ps.allIn, false);
  assert.equal(ps.remaining, 1);
});
test("azure when every habit including weekly targets is satisfied", () => {
  const h = daily("a", "2026-08-01");
  const w = weekly("w", 2, "2026-08-01");
  // 08-31 is a Monday, so both "w" entries land in the current ISO week
  const log = [done("2026-09-01", "a"), done("2026-08-31", "w"), done("2026-09-01", "w")];
  const ps = petState([h, w], log, "2026-09-01", new Date(2026, 8, 1, 9));
  assert.equal(ps.mood, "azure");
  assert.equal(ps.allIn, true);
  assert.equal(ps.remaining, 0);
});
test("determined in the evening when nothing is done yet", () => {
  const h = daily("a", "2026-08-01");
  const perfectYd = [done("2026-08-30", "a")];
  assert.equal(petState([h], perfectYd, "2026-08-31", EVENING).mood, "determined");
});
test("frozen when a banked freeze covered yesterday", () => {
  const h = daily("a", "2026-08-01");
  const log = [];
  for (let i = 1; i <= 7; i++) log.push(done(`2026-08-0${i}`, "a")); // earn freeze, miss 08
  assert.equal(petState([h], log, "2026-08-09", new Date(2026, 7, 9, 9)).mood, "frozen");
});
test("petState reports remaining and best", () => {
  const h = daily("a", "2026-08-01");
  const h2 = daily("b", "2026-08-01");
  const ps = petState([h, h2], [done("2026-08-31", "a")], "2026-08-31", MORNING);
  assert.equal(ps.remaining, 1);
  assert.equal(ps.total, 2);
  assert.equal(ps.best, ps.streak);
});

console.log(`OK ${n} tests`);
