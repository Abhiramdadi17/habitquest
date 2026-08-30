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

const BURST = {
  ember: ["#ffd27a", "#ff9d47", "#ff5c39", "#ffb066"],
  azure: ["#dff0ff", "#8fd0ff", "#58b4ff", "#2a6df0"],
};

// Radial eruption from the pet: a shockwave ring plus flame tongues.
export function flameBurst(fromEl, variant = "ember") {
  if (reduced() || !fromEl) return;
  const r = fromEl.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const colors = BURST[variant] ?? BURST.ember;
  const host = layer();

  const ring = document.createElement("i");
  ring.className = `fx-ring fx-ring-${variant}`;
  ring.style.left = `${cx}px`;
  ring.style.top = `${cy}px`;
  host.appendChild(ring);
  ring.addEventListener("animationend", () => ring.remove());

  const count = 34;
  for (let i = 0; i < count; i++) {
    const p = document.createElement("i");
    p.className = "fx-flame";
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.35;
    const dist = 66 + Math.random() * 92;
    const size = 6 + Math.random() * 9;
    p.style.left = `${cx}px`;
    p.style.top = `${cy}px`;
    p.style.width = `${size}px`;
    p.style.height = `${size * 1.6}px`;
    p.style.background = colors[i % colors.length];
    p.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    p.style.setProperty("--dy", `${Math.sin(angle) * dist - 24}px`);
    p.style.animationDelay = `${Math.random() * 0.1}s`;
    p.style.animationDuration = `${0.75 + Math.random() * 0.5}s`;
    host.appendChild(p);
    p.addEventListener("animationend", () => p.remove());
  }
}

// Small affection cue when the pet is held.
export function emberHearts(fromEl) {
  if (reduced() || !fromEl) return;
  const r = fromEl.getBoundingClientRect();
  const host = layer();
  for (let i = 0; i < 5; i++) {
    const h = document.createElement("span");
    h.className = "fx-heart";
    h.textContent = "🔥";
    h.style.left = `${r.left + r.width * (0.25 + Math.random() * 0.5)}px`;
    h.style.top = `${r.top + r.height * 0.35}px`;
    h.style.animationDelay = `${i * 0.09}s`;
    h.style.setProperty("--drift", `${(Math.random() - 0.5) * 46}px`);
    host.appendChild(h);
    h.addEventListener("animationend", () => h.remove());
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
