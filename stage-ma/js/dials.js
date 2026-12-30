// נוב ופיידר עומד, כמו בציוד. גרירה יחסית: הפקד זז מהמקום שהוא נמצא בו, ולא קופץ לאצבע. הפקודה יוצאת פעם אחת, כשמרימים.
import { h } from "./dom.js";

const STEP = 5;
function drag(el, { value, min, max, per, upOnly, show, commit, tap, live, text = v => String(v) }) {
  let from = null, now = value, big = null;
  // הערך בגדול מעל הפקד, כי האצבע מכסה אותו. ובאותו רגע הבמה מגיבה (live)
  const lift = () => { big?.remove(); big = null; live?.(null); };
  const move = () => {
    if (!big) { big = h("div", { class: "bubble", "aria-hidden": "true", dir: "ltr" }); document.body.append(big); const r = el.getBoundingClientRect(); big.style.left = `${Math.min(innerWidth - 60, Math.max(60, r.left + r.width / 2))}px`; big.style.top = `${Math.max(84, r.top - 12)}px`; }
    big.textContent = text(now); live?.(now);
  };
  const snap = v => Math.min(max, Math.max(min, Math.round(v / STEP) * STEP));
  const set = v => { now = v; el.style.setProperty("--v", now); el.setAttribute("aria-valuenow", now); show?.(now); };
  const done = () => { if (now !== value) commit(now); };
  set(value);
  el.addEventListener("pointerdown", e => { e.preventDefault(); from = { x: e.clientX, y: e.clientY, v: now, moved: false }; try { el.setPointerCapture(e.pointerId); } catch { /* אצבע שכבר הורמה */ } });
  el.addEventListener("pointermove", e => {
    if (!from) return;
    const d = from.y - e.clientY + (upOnly ? 0 : e.clientX - from.x);
    if (Math.abs(d) > 6) from.moved = true;
    if (from.moved) { set(snap(from.v + d / per())); move(); }
  });
  el.addEventListener("touchstart", e => e.preventDefault(), { passive: false }); // בלי זה, אחרי גרירה מהירה הדפדפן בולע את הנגיעה הבאה
  el.addEventListener("pointerup", () => { const f = from; from = null; if (!f) return; if (!f.moved) return tap?.(); lift(); done(); });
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
  drag(slider("knob", label, min, max, h("i")), { value, min, max, show, commit, tap, live, per: () => max - min > 100 ? .7 : 2 });

/** פיידר כמו ב-Executor: עומד, כובע שזז על סקאלה, בלי פס שמתמלא */
export function stand(label, value, commit, live) {
  const out = h("output"), el = slider("fad", label, 0, 100, h("i"));
  el.setAttribute("aria-orientation", "vertical");
  drag(el, { value, min: 0, max: 100, upOnly: true, show: v => { out.textContent = `${v}%`; }, commit, live, text: v => `${v}%`, per: () => Math.max(.4, (el.clientHeight - 24) / 100) });
  return [out, el];
}
