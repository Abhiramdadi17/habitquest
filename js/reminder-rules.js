// Whether a reminder is owed right now. Shared by the service worker (which
// shows the notification) and the unit tests, so the rules have one home.

export function localDateStr(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function reminderText(snap, remaining) {
  const name = snap.petName || "Your flame";
  const thing = remaining === 1 ? "1 habit" : `${remaining} habits`;
  let body = `${thing} left today.`;
  if (snap.streak > 1) body += ` Your ${snap.streak}-day streak is riding on it.`;
  else if (snap.streak === 1) body += " Don't lose the streak you just started.";
  return { title: `${name} is getting cold`, body };
}

/**
 * @param snap  the page-written snapshot of reminder settings + what's left
 * @param now   evaluation time
 * @param force skip the time/once-a-day gates (the "Send now" test button)
 * @returns {{notify:boolean, reason?:string, remaining?:number, record?:boolean,
 *            title?:string, body?:string}}
 */
export function shouldNotify(snap, now = new Date(), { force = false } = {}) {
  if (!snap || !snap.enabled) return { notify: false, reason: "disabled" };

  const today = localDateStr(now);

  if (!force) {
    if (snap.lastNotified === today) return { notify: false, reason: "already-sent" };
    const [h, m] = String(snap.time || "20:00").split(":").map(Number);
    if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) {
      return { notify: false, reason: "too-early" };
    }
  }

  // A snapshot written on an earlier day means today is untouched, so every
  // habit is still due.
  const remaining = snap.date === today ? snap.remaining : snap.total;
  if (!(remaining > 0)) return { notify: false, reason: "nothing-due" };

  return { notify: true, remaining, record: !force, ...reminderText(snap, remaining) };
}
