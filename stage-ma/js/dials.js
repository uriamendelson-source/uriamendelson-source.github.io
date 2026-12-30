// נוב ופיידר עומד, כמו בציוד. גרירה יחסית: הפקד זז מהמקום שהוא נמצא בו, ולא קופץ לאצבע. הפקודה יוצאת פעם אחת, כשמרימים.
import { h } from "./dom.js";

const STEP = 5;
// נוב מסתובב לפי זווית האצבע סביב המרכז, עם כיוון השעון מעלה. קרוב למרכז הזווית קופצת, ולכן שם לא סופרים
const DEAD = 14, wrap = d => ((d + 540) % 360) - 180;
const angle = (from, e) => Math.hypot(e.clientX - from.cx, e.clientY - from.cy) < DEAD ? null : Math.atan2(e.clientY - from.cy, e.clientX - from.cx) * 180 / Math.PI;
/** גרירה ישרה למעלה או למטה (מהמרכז, או אל המרכז וממנו): כמו פיידר. כל תנועה אחרת מסובבת. מוחלט פעם אחת, בתחילת התנועה */
const straight = (from, e) => {
  const mx = e.clientX - from.x, my = e.clientY - from.y, rx = from.x - from.cx, ry = from.y - from.cy;
  return Math.abs(mx) < Math.abs(my) / 2 && (Math.hypot(rx, ry) < DEAD || Math.abs(mx * rx + my * ry) > Math.abs(mx * ry - my * rx));
};
function drag(el, { value, min, max, per, turn, show, commit, tap, live, text = v => String(v) }) {
  let from = null, now = value, big = null;
  // הערך בגדול מעל הפקד, כי האצבע מכסה אותו. ובאותו רגע הבמה מגיבה (live)
  const lift = () => { big?.remove(); big = null; live?.(null); };
  const move = () => {
    if (!big) { big = h("div", { class: "bubble", "aria-hidden": "true", dir: "ltr" }); document.body.append(big); const r = el.getBoundingClientRect(); big.style.left = `${Math.min(innerWidth - 60, Math.max(60, r.left + r.width / 2))}px`; big.style.top = `${Math.max(84, r.top - 12)}px`; }
    big.textContent = text(now); live?.(now);
  };
  const snap = v => Math.min(max, Math.max(min, Math.round(v / STEP) * STEP));
  // turn: כמה מעלות ליחידה. הסימן על הנוב זז עם האצבע גם בין קפיצות הערך
  const mark = v => { if (turn) el.style.setProperty("--a", `${(v - min) * turn - (max - min > 100 ? (max - min) * turn / 2 : 135)}deg`); };
  const set = v => { now = v; el.style.setProperty("--v", now); el.setAttribute("aria-valuenow", now); show?.(now); mark(now); };
  const done = () => { if (now !== value) commit(now); };
  set(value);
  el.addEventListener("pointerdown", e => { e.preventDefault(); const r = el.getBoundingClientRect(); from = { x: e.clientX, y: e.clientY, v: now, moved: false, cx: r.left + r.width / 2, cy: r.top + r.height / 2, mode: null, sum: 0 }; from.last = turn ? angle(from, e) : null; try { el.setPointerCapture(e.pointerId); } catch { /* אצבע שכבר הורמה */ } });
  el.addEventListener("pointermove", e => {
    if (!from) return;
    if (!from.moved) { if (turn ? Math.hypot(e.clientX - from.x, e.clientY - from.y) <= 6 : Math.abs(from.y - e.clientY) <= 6) return; from.moved = true; from.mode = !turn || straight(from, e) ? "line" : "turn"; }
    if (from.mode === "line") { set(snap(from.v + (from.y - e.clientY) / per())); move(); return; }
    const a = angle(from, e);
    if (a !== null && from.last !== null) from.sum += wrap(a - from.last);
    from.last = a;
    from.sum = Math.min((max - from.v) * turn, Math.max((min - from.v) * turn, from.sum)); // בקצה חוזרים מיד, בלי "להתגלגל בחזרה"
    const raw = from.v + from.sum / turn; set(snap(raw)); mark(raw); move();
  });
  el.addEventListener("touchstart", e => e.preventDefault(), { passive: false }); // בלי זה, אחרי גרירה מהירה הדפדפן בולע את הנגיעה הבאה
  el.addEventListener("pointerup", () => { const f = from; from = null; if (!f) return; if (!f.moved) return tap?.(); mark(now); lift(); done(); });
  el.addEventListener("pointercancel", () => { from = null; set(value); lift(); });
  el.addEventListener("keydown", e => {
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); set(snap(now + d * STEP)); done(); } else if (tap && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); tap(); }
  });
  el.put = v => { set(v); done(); }; // לכלי הבדיקה: כמו גרירה עד הערך והרמה
  return el;
}
const slider = (cls, label, min, max, child) => h("div", { class: cls, role: "slider", tabindex: 0, "aria-label": label, "aria-valuemin": min, "aria-valuemax": max }, child);

/** אנקודר: מסובבים בגרירה, ונגיעה בלי גרירה פותחת הקלדה */
export const knob = ({ label, value, min, max, show, commit, tap, live }) =>
  drag(slider("knob", label, min, max, h("i")), { value, min, max, show, commit, tap, live, per: () => max - min > 100 ? .7 : 2, turn: (max - min > 100 ? 720 : 270) / (max - min) });

/** פיידר כמו ב-Executor: עומד, כובע שזז על סקאלה, בלי פס שמתמלא */
export function stand(label, value, commit, live) {
  const out = h("output"), el = slider("fad", label, 0, 100, h("i"));
  el.setAttribute("aria-orientation", "vertical");
  drag(el, { value, min: 0, max: 100, show: v => { out.textContent = `${v}%`; }, commit, live, text: v => `${v}%`, per: () => Math.max(.4, (el.clientHeight - 24) / 100) });
  return [out, el];
}
