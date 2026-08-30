import { store, commit } from "../app.js";
import { renderPet, react as petReact, say, currentPetState } from "./pet.js";
import { xpFloat, confetti, levelUp, flameBurst } from "./fx.js";
import { eventLine } from "./dialogue.js";
import {
  todayStr, addDays, activeHabitsOn, doneOn, weekCount,
  totalXP, levelFor, overallStreak, isPerfectDay,
} from "../logic.js";

let viewDate = null; // null = today, otherwise "yesterday mode" date

export function render(el) {
  const { habits, log } = store.state;
  const today = todayStr();
  const date = viewDate ?? today;
  const isBackfill = date !== today;

  const active = activeHabitsOn(habits, date);
  const os = overallStreak(habits, log, today);
  const xp = totalXP(habits, log, today);
  const lvl = levelFor(xp);

  el.innerHTML = `
    <header class="hearth">
      <div id="pet-slot"></div>
      <div class="hearth-stats">
        <div class="streak-big">
          <span class="streak-num">${os.current}</span>
          <span class="streak-label">day streak</span>
          ${os.freezesBanked ? `<span class="freeze-pips" title="streak freezes">${"🧊".repeat(os.freezesBanked)}</span>` : ""}
        </div>
        <div class="level-line">
          <span class="level-title">Lv ${lvl.level} · ${lvl.title}</span>
          <span class="xp-nums">${lvl.into}/${lvl.need} XP</span>
        </div>
        <div class="xp-bar"><div class="xp-fill" style="width:${Math.round((lvl.into / lvl.need) * 100)}%"></div></div>
      </div>
    </header>

    <div class="pet-say" id="pet-say" hidden></div>

    ${isBackfill ? `
      <div class="backfill-note">
        Editing <strong>yesterday</strong> — forgot to log something?
        <button class="btn-small" data-act="back-to-today">Back to today</button>
      </div>` : ""}

    <div class="quest-list">
      ${active.length === 0
        ? `<p class="empty-note">No quests yet. Head to the <strong>Habits</strong> tab to add your first one.</p>`
        : active.map((h) => cardHTML(h, log, date)).join("")}
    </div>

    ${!isBackfill && active.length ? `
      <button class="link-btn" data-act="show-yesterday">Check off yesterday</button>` : ""}
  `;
  renderPet(el.querySelector("#pet-slot"));
  wire(el, date);
}

function cardHTML(h, log, date) {
  const done = doneOn(log, h.id, date);
  const weeklyChip =
    h.cadence.type === "weekly"
      ? `<small class="week-chip ${weekCount(log, h.id, date) >= h.cadence.target ? "is-met" : ""}">
           ${weekCount(log, h.id, date)}/${h.cadence.target} this week</small>`
      : "";
  return `
    <button class="quest-card ${done ? "is-done" : ""}" data-check="${h.id}" style="--chip:${h.color}"
            aria-pressed="${done}">
      <span class="habit-chip">${h.emoji}</span>
      <span class="quest-main">
        <strong>${esc(h.name)}</strong>
        ${weeklyChip}
      </span>
      <span class="check-ring" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor"
          stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </span>
    </button>`;
}

function wire(el, date) {
  el.querySelector('[data-act="show-yesterday"]')?.addEventListener("click", () => {
    viewDate = addDays(todayStr(), -1);
    commit();
  });
  el.querySelector('[data-act="back-to-today"]')?.addEventListener("click", () => {
    viewDate = null;
    commit();
  });
  for (const card of el.querySelectorAll("[data-check]")) {
    card.addEventListener("click", () => {
      const { habits, log } = store.state;
      const today = todayStr();
      const wasPerfect = isPerfectDay(habits, log, date);
      const before = currentPetState();
      const lvlBefore = levelFor(totalXP(habits, log, today)).level;
      const rect = card.getBoundingClientRect();
      const nowDone = store.toggleDone(card.dataset.check, date);
      const isNowPerfect = isPerfectDay(habits, store.state.log, date);
      const lvlAfter = levelFor(totalXP(habits, store.state.log, today));
      commit();

      const after = currentPetState();
      if (nowDone) {
        xpFloat(rect, "+10");
        celebrate({ before, after, wasPerfect, isNowPerfect, rect });
        if (lvlAfter.level > lvlBefore) levelUp(lvlAfter.level, lvlAfter.title);
      } else {
        petReact("wiggle");
        say(eventLine("undone"));
      }
      el.dispatchEvent(new CustomEvent("habit-toggled", {
        bubbles: true,
        detail: { habitId: card.dataset.check, nowDone, becamePerfect: !wasPerfect && isNowPerfect, date },
      }));
    });
  }
}

// Picks the biggest thing that just happened and stages the reaction for it:
// clearing every habit outranks a perfect day, which outranks a single check.
function celebrate({ before, after, wasPerfect, isNowPerfect, rect }) {
  const pet = document.querySelector("[data-pet]");
  const becamePerfect = !wasPerfect && isNowPerfect;
  const becameAllIn = !before.allIn && after.allIn;

  if (becameAllIn) {
    petReact("flare");
    flameBurst(pet, "azure");
    confetti();
    if (becamePerfect) xpFloat(rect, "+25 perfect!");
    say(eventLine("allIn"));
    return;
  }
  if (becamePerfect) {
    petReact("flare");
    flameBurst(pet, "ember");
    confetti();
    xpFloat(rect, "+25 perfect!");
    say(eventLine(after.best > before.best ? "newBest" : "perfect"));
    return;
  }

  petReact("hop");
  if (after.stage > before.stage) say(eventLine("milestone"));
  else if (after.remaining === 1) say(eventLine("lastOne"));
  else if (before.remaining === before.total) say(eventLine("firstOfDay"));
  else say(eventLine("cheer"));
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
