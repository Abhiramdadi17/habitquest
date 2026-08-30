// Celebration effects. All effects are skipped under prefers-reduced-motion
// (state still updates; only the spectacle is dropped).

const CONFETTI_COLORS = ["#ff9d47", "#ff5c39", "#ffd27a", "#7fd069", "#5cc8ff", "#b78aff"];

function reduced() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function layer() {
  return document.getElementById("fx-layer");
}

// "+10" drifting up from the element the user tapped.
export function xpFloat(from, text) {
  if (reduced()) return;
  const r = from.getBoundingClientRect ? from.getBoundingClientRect() : from;
  const s = document.createElement("span");
  s.className = "fx-xp";
  s.textContent = text;
  s.style.left = `${r.right - 46}px`;
  s.style.top = `${r.top + r.height / 2 - 10}px`;
  layer().appendChild(s);
  s.addEventListener("animationend", () => s.remove());
}

export function confetti() {
  if (reduced()) return;
  const host = layer();
  const w = window.innerWidth;
  for (let i = 0; i < 80; i++) {
    const p = document.createElement("i");
    p.className = "fx-confetti";
    p.style.left = `${Math.random() * w}px`;
    p.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    p.style.animationDelay = `${Math.random() * 0.4}s`;
    p.style.animationDuration = `${1.4 + Math.random() * 1.2}s`;
    p.style.setProperty("--drift", `${(Math.random() - 0.5) * 160}px`);
    p.style.setProperty("--spin", `${360 + Math.random() * 540}deg`);
    if (Math.random() < 0.5) p.style.borderRadius = "50%";
    host.appendChild(p);
    p.addEventListener("animationend", () => p.remove());
  }
}

// Full-screen moment. Dismisses on tap.
export function levelUp(level, title) {
  if (reduced()) return;
  const o = document.createElement("div");
  o.className = "fx-levelup";
  o.innerHTML = `
    <div class="fx-levelup-card">
      <div class="fx-levelup-burst">🔥</div>
      <div class="fx-levelup-kicker">LEVEL UP</div>
      <div class="fx-levelup-title">Lv ${level} · ${title}</div>
      <div class="fx-levelup-hint">tap to continue</div>
    </div>`;
  o.addEventListener("click", () => o.remove());
  document.body.appendChild(o);
  confetti();
}
