import { store, commit, applyTheme, rerender, warn } from "../app.js";
import { todayStr } from "../logic.js";
import {
  reminderSupported, permissionState, requestPermission,
  registerPeriodicSync, backgroundDeliveryAvailable, checkNow, DEFAULT_TIME,
} from "../reminders.js";

const EMOJI = [
  "🏋️", "🏃", "🧘", "📖", "✍️", "💻", "🎸", "🎨",
  "💧", "🥗", "😴", "🦷", "🚿", "🧹", "💊", "🌅",
  "📵", "💰", "🗣️", "🧠", "🙏", "🚶", "🚴", "☀️",
];
const COLORS = ["#ff9d47", "#ff5c39", "#ffd27a", "#7fd069", "#5cc8ff", "#b78aff", "#ff8ab5", "#9be8d8"];

let editingId = null; // null = closed, "new" = adding
let showArchived = false;

export function render(el) {
  const active = store.state.habits.filter((h) => !h.archivedAt);
  const archived = store.state.habits.filter((h) => h.archivedAt);

  el.innerHTML = `
    <h2 class="screen-title">Habits</h2>
    <div class="habit-list">
      ${active.map(rowHTML).join("") ||
        `<p class="empty-note">No habits yet. Add your first quest below.</p>`}
    </div>
    <button class="btn-primary" data-act="add">+ New habit</button>

    ${archived.length ? `
      <button class="link-btn" data-act="toggle-archived">
        ${showArchived ? "Hide" : "Show"} archived (${archived.length})
      </button>
      ${showArchived ? `<div class="habit-list is-archived">${archived.map(rowHTML).join("")}</div>` : ""}
    ` : ""}

    <h2 class="screen-title" style="margin-top:28px">Settings</h2>
    <div class="settings-card">
      <label class="setting-row">
        <span>Theme</span>
        <select data-set="theme">
          ${["auto", "dark", "light"].map((t) =>
            `<option value="${t}" ${store.state.settings.theme === t ? "selected" : ""}>${t}</option>`).join("")}
        </select>
      </label>
      <label class="setting-row">
        <span>Pet name</span>
        <input data-set="petName" value="${esc(store.state.settings.petName)}" placeholder="Name your flame">
      </label>
      ${reminderRowsHTML()}
      <div class="setting-row">
        <span>Backup</span>
        <span class="setting-actions">
          <button class="btn-small" data-act="export">Export</button>
          <button class="btn-small" data-act="import">Import</button>
        </span>
      </div>
      <input type="file" accept="application/json" data-import-file hidden>
    </div>

    ${editingId ? formHTML() : ""}
  `;
  wire(el);
}

function reminderRowsHTML() {
  const r = store.state.settings.reminder ?? {};
  const perm = permissionState();

  if (!reminderSupported() || perm === "unsupported") {
    return `<div class="setting-row"><span>Daily reminder</span>
      <span class="setting-hint">Not supported in this browser</span></div>`;
  }

  const blocked = perm === "denied";
  const on = !!r.enabled && !blocked;

  return `
    <div class="setting-row">
      <span>Daily reminder</span>
      <label class="switch">
        <input type="checkbox" data-set="reminderEnabled" ${on ? "checked" : ""} ${blocked ? "disabled" : ""}>
        <span class="switch-track" aria-hidden="true"></span>
      </label>
    </div>
    ${on ? `
      <label class="setting-row">
        <span>Remind me at</span>
        <input type="time" data-set="reminderTime" value="${esc(r.time || DEFAULT_TIME)}">
      </label>
      <div class="setting-row">
        <span>Test it</span>
        <button class="btn-small" data-act="test-reminder">Send now</button>
      </div>` : ""}
    ${blocked ? `
      <p class="setting-note is-warn">Notifications are blocked for this site. Turn them back on in
      your browser's site settings, then flip this switch.</p>` : ""}
    ${on ? `<p class="setting-note" data-reminder-note>Checking delivery…</p>` : ""}
  `;
}

function rowHTML(h) {
  const cad = h.cadence.type === "daily" ? "daily" : `${h.cadence.target}× / week`;
  return `
    <div class="habit-row" data-id="${h.id}">
      <span class="habit-chip" style="--chip:${h.color}">${h.emoji}</span>
      <span class="habit-row-main">
        <strong>${esc(h.name)}</strong>
        <small>${cad}</small>
      </span>
      ${h.archivedAt
        ? `<button class="btn-small" data-act="unarchive" data-id="${h.id}">Restore</button>`
        : `<button class="btn-small" data-act="edit" data-id="${h.id}">Edit</button>`}
    </div>`;
}

function formHTML() {
  const h = editingId === "new"
    ? { name: "", emoji: EMOJI[0], color: COLORS[0], cadence: { type: "daily" } }
    : store.state.habits.find((x) => x.id === editingId);
  const isWeekly = h.cadence.type === "weekly";
  return `
    <div class="sheet-backdrop" data-act="close"></div>
    <form class="sheet" data-form>
      <h3>${editingId === "new" ? "New habit" : "Edit habit"}</h3>
      <label>Name
        <input name="name" value="${esc(h.name)}" placeholder="e.g. Gym" required maxlength="40">
      </label>
      <div class="picker-label">Icon</div>
      <div class="emoji-grid">
        ${EMOJI.map((e) => `<button type="button" class="emoji-opt ${e === h.emoji ? "is-picked" : ""}" data-emoji="${e}">${e}</button>`).join("")}
      </div>
      <div class="picker-label">Color</div>
      <div class="color-row">
        ${COLORS.map((c) => `<button type="button" class="color-opt ${c === h.color ? "is-picked" : ""}" style="--c:${c}" data-color="${c}" aria-label="color ${c}"></button>`).join("")}
      </div>
      <div class="picker-label">How often?</div>
      <div class="cadence-row">
        <button type="button" class="cad-opt ${!isWeekly ? "is-picked" : ""}" data-cad="daily">Every day</button>
        <button type="button" class="cad-opt ${isWeekly ? "is-picked" : ""}" data-cad="weekly">Times per week</button>
        <input name="target" type="number" min="1" max="7" value="${isWeekly ? h.cadence.target : 3}"
               class="target-input" ${isWeekly ? "" : "hidden"} aria-label="times per week">
      </div>
      <div class="sheet-actions">
        ${editingId !== "new" ? `<button type="button" class="btn-small btn-danger" data-act="archive">Archive</button>` : ""}
        <span style="flex:1"></span>
        <button type="button" class="btn-small" data-act="close">Cancel</button>
        <button type="submit" class="btn-primary" style="margin:0">Save</button>
      </div>
    </form>`;
}

function wire(el) {
  el.querySelector('[data-act="add"]')?.addEventListener("click", () => {
    editingId = "new"; rerender();
  });
  el.querySelector('[data-act="toggle-archived"]')?.addEventListener("click", () => {
    showArchived = !showArchived; rerender();
  });
  for (const b of el.querySelectorAll('[data-act="edit"]')) {
    b.addEventListener("click", () => { editingId = b.dataset.id; rerender(); });
  }
  for (const b of el.querySelectorAll('[data-act="unarchive"]')) {
    b.addEventListener("click", () => { store.unarchiveHabit(b.dataset.id); commit(); });
  }

  el.querySelector('[data-set="theme"]')?.addEventListener("change", (e) => {
    store.setSetting("theme", e.target.value); applyTheme(); commit();
  });
  el.querySelector('[data-set="petName"]')?.addEventListener("change", (e) => {
    store.setSetting("petName", e.target.value.trim()); commit();
  });

  el.querySelector('[data-set="reminderEnabled"]')?.addEventListener("change", async (e) => {
    const r = { ...(store.state.settings.reminder ?? {}) };
    if (e.target.checked) {
      const perm = await requestPermission();
      if (perm !== "granted") {
        warn(perm === "denied"
          ? "Notifications are blocked — enable them in your browser's site settings."
          : "Reminders need notification permission.");
        rerender();
        return;
      }
      r.enabled = true;
      r.time = r.time || DEFAULT_TIME;
      store.setSetting("reminder", r);
      commit();
      registerPeriodicSync().then(() => showDeliveryNote(el));
      return;
    }
    r.enabled = false;
    store.setSetting("reminder", r);
    commit();
  });

  el.querySelector('[data-set="reminderTime"]')?.addEventListener("change", (e) => {
    const r = { ...(store.state.settings.reminder ?? {}), time: e.target.value || DEFAULT_TIME };
    store.setSetting("reminder", r);
    commit();
  });

  el.querySelector('[data-act="test-reminder"]')?.addEventListener("click", () => {
    checkNow(true); // bypasses the time check so you can see what it looks like
  });

  showDeliveryNote(el);

  el.querySelector('[data-act="export"]')?.addEventListener("click", () => {
    const blob = new Blob([store.exportJSON()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `habitquest-backup-${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  const fileInput = el.querySelector("[data-import-file]");
  el.querySelector('[data-act="import"]')?.addEventListener("click", () => fileInput.click());
  fileInput?.addEventListener("change", async () => {
    const f = fileInput.files[0];
    if (!f) return;
    if (!confirm("Replace ALL current data with this backup?")) return;
    try {
      store.importJSON(await f.text());
      applyTheme(); commit();
    } catch (e) {
      warn(e.message);
    }
  });

  // --- form ---
  const form = el.querySelector("[data-form]");
  if (!form) return;
  for (const b of el.querySelectorAll('[data-act="close"]')) {
    b.addEventListener("click", () => { editingId = null; rerender(); });
  }
  for (const b of form.querySelectorAll(".emoji-opt")) {
    b.addEventListener("click", () => pick(form, ".emoji-opt", b));
  }
  for (const b of form.querySelectorAll(".color-opt")) {
    b.addEventListener("click", () => pick(form, ".color-opt", b));
  }
  const targetInput = form.querySelector('[name="target"]');
  for (const b of form.querySelectorAll(".cad-opt")) {
    b.addEventListener("click", () => {
      pick(form, ".cad-opt", b);
      targetInput.hidden = b.dataset.cad !== "weekly";
    });
  }
  form.querySelector('[data-act="archive"]')?.addEventListener("click", () => {
    if (!confirm("Archive this habit? Its history is kept.")) return;
    store.archiveHabit(editingId);
    editingId = null;
    commit();
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = form.querySelector('[name="name"]').value.trim();
    if (!name) return;
    const emoji = form.querySelector(".emoji-opt.is-picked").dataset.emoji;
    const color = form.querySelector(".color-opt.is-picked").dataset.color;
    const cad = form.querySelector(".cad-opt.is-picked").dataset.cad;
    const cadence = cad === "daily"
      ? { type: "daily" }
      : { type: "weekly", target: Math.min(7, Math.max(1, Number(targetInput.value) || 3)) };
    if (editingId === "new") store.addHabit({ name, emoji, color, cadence });
    else store.editHabit(editingId, { name, emoji, color, cadence });
    editingId = null;
    commit();
  });
}

// Says plainly whether reminders can arrive while the app is closed.
async function showDeliveryNote(el) {
  const note = el.querySelector("[data-reminder-note]");
  if (!note) return;
  const background = await backgroundDeliveryAvailable();
  note.textContent = background
    ? "Fires in the background too, but your phone decides the exact moment — it can arrive late. Nothing leaves your device."
    : "Arrives while HabitQuest is open, and catches up next time you open it. For background reminders, install it to your home screen. Nothing leaves your device.";
}

function pick(form, sel, btn) {
  for (const x of form.querySelectorAll(sel)) x.classList.remove("is-picked");
  btn.classList.add("is-picked");
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
