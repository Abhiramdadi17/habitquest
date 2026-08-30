import { store, commit } from "../app.js";
import { petState, todayStr } from "../logic.js";

// The flame spirit: an SVG creature derived entirely from petState().
// Stages add body mass and ornaments; moods change the face.

let namingOpen = false;

export function renderPet(slot) {
  const { habits, log } = store.state;
  const ps = petState(habits, log, todayStr());
  const name = store.state.settings.petName;

  slot.innerHTML = `
    <div class="pet ${"mood-" + ps.mood}" data-pet data-stage="${ps.stage}" title="${esc(name || "your flame")}">
      ${flameSVG(ps.stage, ps.mood)}
    </div>
    <div class="pet-name">
      ${name && !namingOpen
        ? `<button class="pet-name-btn" data-act="rename">${esc(name)}</button>`
        : `<form class="pet-name-form" data-name-form>
             <input name="petname" maxlength="16" placeholder="Name your flame"
                    value="${esc(name)}" aria-label="Pet name">
             <button type="submit" class="btn-small">Save</button>
           </form>`}
    </div>
  `;

  const pet = slot.querySelector("[data-pet]");
  pet.addEventListener("click", () => react("wiggle"));

  slot.querySelector('[data-act="rename"]')?.addEventListener("click", () => {
    namingOpen = true;
    renderPet(slot);
    slot.querySelector('[name="petname"]')?.focus();
  });
  slot.querySelector("[data-name-form]")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = slot.querySelector('[name="petname"]').value.trim();
    if (!v) return;
    namingOpen = false;
    store.setSetting("petName", v);
    commit();
  });
}

// One-shot reaction animation on whatever pet is currently mounted.
export function react(kind) {
  const pet = document.querySelector("[data-pet]");
  if (!pet) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  pet.classList.remove("do-hop", "do-flare", "do-wiggle");
  void pet.offsetWidth; // restart animation
  pet.classList.add(`do-${kind}`);
}

function flameSVG(stage, mood) {
  const scale = (0.68 + stage * 0.046).toFixed(3);
  return `
  <svg viewBox="0 0 120 120" class="pet-svg" aria-hidden="true">
    <defs>
      <radialGradient id="pet-body" cx="50%" cy="70%" r="75%">
        <stop offset="0%" stop-color="var(--gold)"/>
        <stop offset="55%" stop-color="var(--ember)"/>
        <stop offset="100%" stop-color="var(--ember-hot)"/>
      </radialGradient>
    </defs>
    <g transform="translate(60 64) scale(${scale}) translate(-60 -64)">
      ${stage >= 5 ? `<circle class="pet-aura" cx="60" cy="66" r="52" fill="none"
          stroke="var(--gold)" stroke-width="1.5" stroke-dasharray="3 7" opacity="0.6"/>` : ""}
      <g class="pet-body-wrap">
        <path class="pet-body" fill="url(#pet-body)"
          d="M60 8 C64 30 34 42 34 74 a26 26 0 0 0 52 0 C86 50 70 44 68 30 C66 40 78 48 78 66 a18 18 0 0 1 -36 0 C42 44 56 34 60 8z
             M60 8 C56 30 26 46 26 76 a34 34 0 0 0 68 0 C94 46 64 30 60 8z"/>
        ${stage >= 2 ? `<path class="pet-inner" fill="var(--gold)" opacity="0.9"
          d="M60 52 C62 66 46 70 46 86 a14 14 0 0 0 28 0 C74 70 58 66 60 52z"/>` : ""}
        ${stage >= 3 ? `
          <circle class="pet-spark s1" cx="24" cy="46" r="2.5" fill="var(--gold)"/>
          <circle class="pet-spark s2" cx="96" cy="40" r="2" fill="var(--ember)"/>
          <circle class="pet-spark s3" cx="90" cy="86" r="2.2" fill="var(--gold)"/>` : ""}
        ${stage >= 7 ? `<path fill="var(--gold)" d="M46 10 l5 8 6 -10 6 10 5 -8 -3 14 a30 30 0 0 1 -16 0z" opacity="0.95"/>` : ""}
        <g class="pet-face">${face(mood)}</g>
      </g>
    </g>
  </svg>`;
}

function face(mood) {
  const eyeY = 76;
  if (mood === "sleepy") return `
    <path d="M48 ${eyeY} q5 4 10 0" stroke="#241205" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M62 ${eyeY} q5 4 10 0" stroke="#241205" stroke-width="3" fill="none" stroke-linecap="round"/>
    <ellipse cx="60" cy="${eyeY + 12}" rx="3.4" ry="4.6" fill="#241205" opacity="0.85"/>`;
  if (mood === "sulky") return `
    <path d="M46 ${eyeY - 7} l12 4" stroke="#241205" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M74 ${eyeY - 7} l-12 4" stroke="#241205" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="52" cy="${eyeY + 2}" r="3.4" fill="#241205"/>
    <circle cx="68" cy="${eyeY + 2}" r="3.4" fill="#241205"/>
    <path d="M53 ${eyeY + 14} q7 -6 14 0" stroke="#241205" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  if (mood === "ecstatic") return `
    <path d="M52 ${eyeY - 5} l1.6 3.6 3.9 .4 -2.9 2.6 .8 3.8 -3.4 -2 -3.4 2 .8 -3.8 -2.9 -2.6 3.9 -.4z" fill="#241205"/>
    <path d="M68 ${eyeY - 5} l1.6 3.6 3.9 .4 -2.9 2.6 .8 3.8 -3.4 -2 -3.4 2 .8 -3.8 -2.9 -2.6 3.9 -.4z" fill="#241205"/>
    <path d="M50 ${eyeY + 10} q10 10 20 0" stroke="#241205" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
  // happy
  return `
    <circle cx="52" cy="${eyeY}" r="4" fill="#241205"/>
    <circle cx="68" cy="${eyeY}" r="4" fill="#241205"/>
    <circle cx="53.4" cy="${eyeY - 1.4}" r="1.3" fill="#fff8ef"/>
    <circle cx="69.4" cy="${eyeY - 1.4}" r="1.3" fill="#fff8ef"/>
    <path d="M54 ${eyeY + 11} q6 5 12 0" stroke="#241205" stroke-width="3" fill="none" stroke-linecap="round"/>`;
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
