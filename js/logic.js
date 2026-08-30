// Pure game/streak math. No DOM, no storage. Everything derives from
// (habits, log, todayStr) so state can never drift from the log.

export function parseDate(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12); // noon dodges DST edges
}

export function todayStr(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(dateStr, n) {
  const d = parseDate(dateStr);
  d.setDate(d.getDate() + n);
  return todayStr(d);
}

export function weekDates(dateStr) {
  const d = parseDate(dateStr);
  const monday = new Date(d);
  monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(monday);
    x.setDate(monday.getDate() + i);
    return todayStr(x);
  });
}

export function isoWeekKey(dateStr) {
  const d = parseDate(dateStr);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); // Thursday of this week
  const year = d.getFullYear();
  const jan4 = new Date(year, 0, 4, 12);
  const week1Mon = new Date(jan4);
  week1Mon.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7));
  const week = 1 + Math.round((d - week1Mon) / (7 * 86400000));
  return `${year}-W${String(week).padStart(2, "0")}`;
}

export function activeHabitsOn(habits, dateStr) {
  return habits.filter(
    (h) => h.createdAt <= dateStr && (!h.archivedAt || h.archivedAt > dateStr)
  );
}

export function doneOn(log, habitId, dateStr) {
  return log.some((e) => e.type === "done" && e.habitId === habitId && e.date === dateStr);
}

export function weekCount(log, habitId, dateStr) {
  const week = new Set(weekDates(dateStr));
  return log.filter((e) => e.type === "done" && e.habitId === habitId && week.has(e.date)).length;
}

// A day is perfect iff every active daily habit is done that day; with zero
// active dailies, at least one check-off that day. Weeklies never break it.
export function isPerfectDay(habits, log, dateStr) {
  const dailies = activeHabitsOn(habits, dateStr).filter((h) => h.cadence.type === "daily");
  if (dailies.length === 0) {
    return log.some((e) => e.type === "done" && e.date === dateStr);
  }
  return dailies.every((h) => doneOn(log, h.id, dateStr));
}

function eachDay(from, to, fn) {
  for (let d = from; d <= to; d = addDays(d, 1)) fn(d);
}

export function habitStreak(habits, log, habit, today) {
  if (habit.cadence.type === "daily") {
    let best = 0, run = 0, current = 0;
    eachDay(habit.createdAt, today, (d) => {
      if (doneOn(log, habit.id, d)) {
        run++;
        if (run > best) best = run;
      } else if (d !== today) {
        run = 0; // an unfinished today doesn't break the run
      }
    });
    current = run;
    return { current, best };
  }

  // weekly: consecutive ISO weeks at target
  const target = habit.cadence.target;
  const weeks = [];
  let d = weekDates(habit.createdAt)[0];
  const thisMonday = weekDates(today)[0];
  while (d <= thisMonday) {
    weeks.push(d);
    d = addDays(d, 7);
  }
  let best = 0, run = 0, current = 0;
  for (const monday of weeks) {
    const count = weekCount(log, habit.id, monday);
    const isCurrentWeek = monday === thisMonday;
    if (count >= target) {
      run++;
      if (run > best) best = run;
    } else if (isCurrentWeek) {
      const daysLeft = 7 - weekDates(today).indexOf(today); // incl. today
      if (count + daysLeft < target) run = 0; // week already unwinnable
      // else: alive — neither extends nor breaks
    } else {
      run = 0;
    }
  }
  current = run;
  return { current, best };
}

export const FREEZE_EARN_DAYS = 7;
export const FREEZE_BANK_MAX = 2;

export function overallStreak(habits, log, today) {
  const out = { current: 0, best: 0, freezesBanked: 0, freezeDates: [] };
  if (habits.length === 0) return out;
  const start = habits.reduce((a, h) => (h.createdAt < a ? h.createdAt : a), habits[0].createdAt);
  let current = 0, best = 0, earnRun = 0, bank = 0;

  const step = (d, isToday) => {
    if (activeHabitsOn(habits, d).length === 0) return;
    if (isPerfectDay(habits, log, d)) {
      current++;
      earnRun++;
      if (current > best) best = current;
      if (earnRun % FREEZE_EARN_DAYS === 0 && bank < FREEZE_BANK_MAX) bank++;
    } else if (isToday) {
      // today isn't over — never breaks the streak
    } else if (bank > 0) {
      bank--;
      out.freezeDates.push(d);
      earnRun = 0;
    } else {
      current = 0;
      earnRun = 0;
    }
  };

  if (start < today) eachDay(start, addDays(today, -1), (d) => step(d, false));
  if (start <= today) step(today, true);

  out.current = current;
  out.best = best;
  out.freezesBanked = bank;
  return out;
}

export const XP_PER_DONE = 10;
export const XP_PERFECT_BONUS = 25;

export function totalXP(habits, log, today) {
  let xp = log.filter((e) => e.type === "done").length * XP_PER_DONE;
  if (habits.length === 0) return xp;
  const start = habits.reduce((a, h) => (h.createdAt < a ? h.createdAt : a), habits[0].createdAt);
  eachDay(start, today, (d) => {
    if (activeHabitsOn(habits, d).length > 0 && isPerfectDay(habits, log, d)) {
      xp += XP_PERFECT_BONUS;
    }
  });
  return xp;
}

const TITLES = ["Spark", "Ember", "Flame", "Blaze", "Inferno", "Unstoppable"];

function roman(n) {
  const table = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let out = "";
  for (const [v, sym] of table) while (n >= v) { out += sym; n -= v; }
  return out;
}

export function levelFor(xp) {
  let level = 1, base = 0;
  while (xp >= base + 100 * level) {
    base += 100 * level;
    level++;
  }
  const title =
    level <= TITLES.length ? TITLES[level - 1] : `Unstoppable ${roman(level - TITLES.length + 1)}`;
  return { level, title, into: xp - base, need: 100 * level };
}

export const STAGE_THRESHOLDS = [1, 3, 7, 14, 30, 60, 100];

export function stageFor(streak) {
  return STAGE_THRESHOLDS.filter((t) => streak >= t).length;
}

// After this hour an untouched day reads as urgency, not drowsiness.
export const EVENING_HOUR = 18;

// A habit counts as satisfied when its own cadence is met: dailies today,
// weeklies once the week's target is reached.
function satisfiedToday(log, habit, today) {
  return habit.cadence.type === "daily"
    ? doneOn(log, habit.id, today)
    : weekCount(log, habit.id, today) >= habit.cadence.target;
}

export function petState(habits, log, today, now = new Date()) {
  const os = overallStreak(habits, log, today);
  const stage = stageFor(os.current);
  const active = activeHabitsOn(habits, today);
  const doneToday = log.some((e) => e.type === "done" && e.date === today);

  const perfect = active.length > 0 && isPerfectDay(habits, log, today);
  const allIn = active.length > 0 && active.every((h) => satisfiedToday(log, h, today));
  const remaining = active.filter((h) => !satisfiedToday(log, h, today)).length;

  const yd = addDays(today, -1);
  const ydActive = activeHabitsOn(habits, yd);
  const ydMissed = ydActive.length > 0 && !isPerfectDay(habits, log, yd);
  const savedByFreeze = ydMissed && os.freezeDates.includes(yd);

  let mood;
  if (perfect && allIn) mood = "azure";
  else if (perfect) mood = "blazing";
  else if (doneToday) mood = "happy";
  else if (savedByFreeze) mood = "frozen";
  else if (ydMissed) mood = "sulky";
  else if (now.getHours() >= EVENING_HOUR) mood = "determined";
  else mood = "sleepy";

  return {
    stage,
    mood,
    allIn,
    remaining,
    total: active.length,
    streak: os.current,
    best: os.best,
    freezesBanked: os.freezesBanked,
    freezeDates: os.freezeDates,
  };
}
