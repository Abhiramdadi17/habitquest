import { store } from "../app.js";
import {
  todayStr, addDays, weekDates, activeHabitsOn, doneOn,
  habitStreak, overallStreak, isPerfectDay,
} from "../logic.js";

const WEEKS = 20; // heatmap window
const DOW = ["M", "T", "W", "T", "F", "S", "S"];

export function render(el) {
  const { habits, log } = store.state;
  const today = todayStr();
  const active = habits.filter((h) => !h.archivedAt);

  if (active.length === 0 && log.length === 0) {
    el.innerHTML = `
      <h2 class="screen-title">Stats</h2>
      <p class="empty-note">Nothing to chart yet — check off your first habit and this page lights up.</p>`;
    return;
  }

  const os = overallStreak(habits, log, today);
  const perfect30 = countPerfect(habits, log, today, 30);

  el.innerHTML = `
    <h2 class="screen-title">Stats</h2>

    <div class="stat-tiles">
      ${tile(os.current, "day streak")}
      ${tile(os.best, "best streak")}
      ${tile(`${Math.round((perfect30 / 30) * 100)}%`, "perfect days · 30d")}
      ${tile(os.freezesBanked, "freezes banked")}
    </div>

    <h3 class="stats-h">All habits</h3>
    <div class="heatmap-scroll">${heatmapHTML(combinedCells(habits, log, today), "var(--ember)")}</div>
    <p class="cell-readout" data-readout hidden></p>

    ${active.map((h) => {
      const s = habitStreak(habits, log, h, today);
      return `
        <h3 class="stats-h"><span class="stats-h-emoji">${h.emoji}</span> ${esc(h.name)}
          <small class="stats-h-sub">streak ${s.current} · best ${s.best}</small></h3>
        <div class="heatmap-scroll">${heatmapHTML(habitCells(h, log, today), h.color)}</div>`;
    }).join("")}

    <h3 class="stats-h">Check-offs per week</h3>
    ${trendHTML(habits, log, today)}
  `;

  for (const s of el.querySelectorAll(".heatmap-scroll")) s.scrollLeft = s.scrollWidth;

  for (const c of el.querySelectorAll(".hm-cell[data-info]")) {
    c.addEventListener("click", () => {
      const r = el.querySelector("[data-readout]");
      r.textContent = c.dataset.info;
      r.hidden = false;
    });
  }
}

function tile(value, label) {
  return `<div class="stat-tile"><span class="stat-tile-num">${value}</span><span class="stat-tile-label">${label}</span></div>`;
}

// cells: Map date -> {level:0..4, info}
function heatmapHTML(cells, color) {
  const today = todayStr();
  const thisMonday = weekDates(today)[0];
  let html = `<div class="heatmap" style="--hm:${color}">`;
  html += `<div class="hm-col hm-dow">${DOW.map((d) => `<span>${d}</span>`).join("")}</div>`;
  for (let w = WEEKS - 1; w >= 0; w--) {
    const monday = addDays(thisMonday, -7 * w);
    html += `<div class="hm-col">`;
    for (let i = 0; i < 7; i++) {
      const d = addDays(monday, i);
      if (d > today) { html += `<span class="hm-cell is-future"></span>`; continue; }
      const c = cells.get(d) ?? { level: 0, info: `${d} — nothing logged` };
      html += `<span class="hm-cell lvl-${c.level}" data-info="${esc(c.info)}" role="img" aria-label="${esc(c.info)}"></span>`;
    }
    html += `</div>`;
  }
  return html + `</div>`;
}

function combinedCells(habits, log, today) {
  const map = new Map();
  const start = addDays(weekDates(today)[0], -7 * (WEEKS - 1));
  for (let d = start; d <= today; d = addDays(d, 1)) {
    const act = activeHabitsOn(habits, d);
    if (act.length === 0) continue;
    const done = act.filter((h) => doneOn(log, h.id, d)).length;
    if (done === 0) { map.set(d, { level: 0, info: `${d} — 0 of ${act.length} done` }); continue; }
    const frac = done / act.length;
    const perfect = isPerfectDay(habits, log, d);
    const level = perfect ? 4 : Math.max(1, Math.ceil(frac * 3));
    map.set(d, { level, info: `${d} — ${done} of ${act.length} done${perfect ? " · perfect" : ""}` });
  }
  return map;
}

function habitCells(habit, log, today) {
  const map = new Map();
  for (const e of log) {
    if (e.type === "done" && e.habitId === habit.id) {
      map.set(e.date, { level: 4, info: `${e.date} — ${habit.name} done` });
    }
  }
  return map;
}

function trendHTML(habits, log, today) {
  const weeks = [];
  const thisMonday = weekDates(today)[0];
  for (let w = 7; w >= 0; w--) {
    const monday = addDays(thisMonday, -7 * w);
    const days = new Set(weekDates(monday));
    const count = log.filter((e) => e.type === "done" && days.has(e.date)).length;
    weeks.push({ monday, count });
  }
  const max = Math.max(1, ...weeks.map((w) => w.count));
  return `
    <div class="trend">
      ${weeks.map((w) => `
        <div class="trend-col" title="week of ${w.monday}: ${w.count}">
          <span class="trend-num">${w.count || ""}</span>
          <span class="trend-bar" style="height:${Math.max(4, Math.round((w.count / max) * 72))}px"></span>
          <span class="trend-label">${w.monday.slice(5).replace("-", "/")}</span>
        </div>`).join("")}
    </div>`;
}

function countPerfect(habits, log, today, days) {
  let n = 0;
  for (let i = 0; i < days; i++) {
    const d = addDays(today, -i);
    if (activeHabitsOn(habits, d).length > 0 && isPerfectDay(habits, log, d)) n++;
  }
  return n;
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
