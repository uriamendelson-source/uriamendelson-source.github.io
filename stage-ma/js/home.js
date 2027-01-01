// מסך הבית: גלגל שלבים ענק של היחידה, השלב הנבחר תמיד למעלה, ו-Go+ שממלא את מרכז הגלגל. רק Go+ מתחיל שלב.
import { h, md, inline, bidi } from "./dom.js";
import { load } from "./store.js";
import { icon } from "./icons.js";
import { thumb } from "./stages.js";
import { openBook, sheet } from "./book.js";

/** שמות השלבים ("לפזר ריג שלם") לא מוצגים, רק המספר. בקשה של אוריה, 27.12. להחזיר אותם בכל המסכים: true */
export const STAGE_NAMES = false;

// בבית אין עברית (אוריה, 30.12). שמות היחידות לפי "שפה במסכים"
const UNITS = ["DMX & Addresses", "Patch", "Selection & Programmer", "Groups", "Presets", "Store, Cue, Go", "Tracking"];
// מתחת לשם הפרק, במילים פשוטות (31.12, קלולס 058). ההסבר בעברית מאחורי ה-?
const PLAIN = [["bulb", "How lights get orders"], ["list", "List your lights"], ["tap", "Pick lights, set them"], ["group", "Pick many at once"], ["palette", "Save colors and positions"], ["play", "Save looks, play them"], ["carry", "What carries over"]];
const STEP = 25; // מעלות בין שלב לשלב: 8 שלבים נכנסים בלי חפיפה
/** היחידה שעל המסך: זו שחזרת ממנה, ובפתיחה זו של השלב הבא. from = השלב שממנו חזרת */
let unit = null, from = null, watch = null;
export const showUnit = (n, id) => { unit = n; from = id ?? null; };

/** כמו המעבר בצד של הקיר: המסך דועך, ואז עוברים */
function toWall(e) {
  try { localStorage.setItem("stage-ma:tab", "wall"); } catch { /* מצב פרטי */ }
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  e.preventDefault(); const to = e.currentTarget.href; document.getElementById("app").classList.add("leave"); setTimeout(() => { location.href = to; }, 160);
}

export function homeScreen({ root, data, picked }) {
  const done = load().stages, units = data.units.units, all = units.flatMap(u => u.stages);
  const next = all.find(s => !done[s.id]), here = next || all[0], count = l => l.filter(s => done[s.id]).length, full = x => count(x.stages) === x.stages.length;
  let u = units.find(x => x.n === unit) || units.find(x => x.stages.includes(here));
  // פרק שנגמר: הבית נפתח על הפרק הבא שעוד לא נגמר. מי שבחר אותו במדף נשאר בו, והכפתור אומר Play again
  if (!picked && next && full(u)) { const i = units.indexOf(u); u = [...units.slice(i + 1), ...units.slice(0, i)].find(x => !full(x)); unit = u.n; }
  const list = u.stages, name = x => x.title.replace(/^[^·]*· /, "");
  const came = list.findIndex(s => s.id === from), open = list.findIndex(s => !done[s.id]), after = came < 0 || !done[from] ? -1 : list.findIndex((s, i) => i > came && !done[s.id]);
  // חזרת משלב שלא עברת: נשארים עליו. עברת: הגלגל מסתובב לשלב הבא
  let at = came >= 0 ? (!done[from] ? came : after >= 0 ? after : open >= 0 ? open : came) : Math.max(0, open);
  const start = came >= 0 ? came : at;
  from = null;
  const pick = n => { showUnit(n); homeScreen({ root, data, picked: true }); root.querySelector(`.dots [data-unit="${n}"]`).focus({ preventScroll: true }); };

  const nodes = list.map((s, i) => {
    const r = done[s.id];
    return h("button", { type: "button", class: "nw" + (r ? " ok" : ""), "data-id": s.id, onclick: () => { if (!dragged) turn(i); } },
      h("span", null, h("b", { class: "nb", dir: "ltr" }, s.id), r && h("i", { class: "got", role: "img", "aria-label": `${r.stars} כוכבים` }, "★".repeat(r.stars))));
  });
  const spin = h("div", { class: "stages", role: "group", "aria-label": "שלבים" }, nodes), rim = h("div", { class: "rim", "aria-hidden": "true" });
  const number = h("b", { dir: "ltr" }), plus = h("span", { class: "gp", dir: "ltr" });
  const go = h("a", { class: "block", draggable: "false", ondragstart: e => e.preventDefault(), onclick: e => { if (dragged) e.preventDefault(); } },
    h("span", { class: "in" }, h("span", { class: "no", dir: "ltr" }, icon("play"), number), plus, !next && h("small", null, "All done")));
  const wheel = h("div", { class: "wheel" }, rim, go, spin);

  const spinTo = deg => wheel.style.setProperty("--turn", `${deg}deg`);
  function turn(i, focus) {
    at = Math.max(0, Math.min(list.length - 1, i));
    spinTo(-at * STEP);
    nodes.forEach((b, k) => { b.classList.toggle("on", k === at); b.setAttribute("aria-pressed", String(k === at)); b.tabIndex = k === at ? 0 : -1; });
    const again = next && done[list[at].id]; // הכל עבר: Go+ ו-All done
    number.textContent = list[at].id; plus.textContent = again ? "Play again" : "Go+"; go.setAttribute("href", `#${list[at].id}`); go.setAttribute("aria-label", again ? `Play again: לשחק שוב את ${list[at].id}` : `Go+: להתחיל את ${list[at].id}`);
    if (focus) nodes[at].focus({ preventScroll: true });
  }

  // גרירה לרוחב (או סביב) מסובבת, ובהרמה הגלגל נצמד לשלב הקרוב. גרירה שמתחילה על Go+ לא מתחילה שלב
  let grab = null, dragged = false, R = 300;
  wheel.addEventListener("pointerdown", e => { grab = { x: e.clientX, y: e.clientY, deg: -at * STEP, now: -at * STEP, top: wheel.getBoundingClientRect().top + wheel.clientHeight / 2 }; dragged = false; });
  wheel.addEventListener("pointermove", e => {
    if (!grab) return;
    const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
    if (!dragged) { if (Math.hypot(dx, dy) < 8) return; dragged = true; wheel.classList.add("live"); try { wheel.setPointerCapture(e.pointerId); } catch { /* אצבע שכבר הורמה */ } }
    grab.now = Math.max(-(list.length - 1) * STEP - 10, Math.min(10, grab.deg + dx / R * 180 / Math.PI));
    spinTo(grab.now);
  });
  const drop = () => { if (!grab) return; const g = grab; grab = null; if (!dragged) return; wheel.classList.remove("live"); turn(Math.round(-g.now / STEP)); setTimeout(() => { dragged = false; }, 60); };
  wheel.addEventListener("pointerup", drop); wheel.addEventListener("pointercancel", drop);
  wheel.addEventListener("keydown", e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); turn(at + d, true); } });

  // עיגול מלמעלה, ומתחת למרכזו עד הקצה, בלי משולשים בפינות
  const shape = (W, h, g) => g <= W / 2 ? `circle(${g}px at 50% ${g}px)` : `path("M0 ${h}V${Math.round(g - Math.sqrt(g * g - W * W / 4))}A${g} ${g} 0 0 1 ${W} ${Math.round(g - Math.sqrt(g * g - W * W / 4))}V${h}Z")`;
  /** הגלגל לפי המקום שנשאר: R = רדיוס השלבים, n = קוטר שלב, g = רדיוס ה-Go+ עד קרוב לשלבים */
  function lay() {
    const W = wheel.clientWidth, H = wheel.clientHeight; if (!W || !H) return;
    const n = Math.round(Math.max(60, Math.min(96, W * .233, H * .2))); R = Math.round(Math.min(W * .855, 360));
    const cy = n / 2 + 12 + R, g = R - n / 2 - 10, top = cy - g, px = v => `${Math.round(v)}px`;
    wheel.style.setProperty("--n", px(n));
    nodes.forEach((b, i) => { const a = i * STEP * Math.PI / 180; b.style.left = px(R * Math.sin(a)); b.style.top = px(-R * Math.cos(a)); });
    spin.style.left = px(W / 2); spin.style.top = px(cy);
    const outer = R + n / 2 + 8;
    Object.assign(rim.style, { width: px(2 * outer), height: px(2 * outer), left: px(W / 2 - outer), top: px(cy - outer) });
    Object.assign(go.style, { top: px(top), height: px(Math.max(120, H - top)), clipPath: shape(W, Math.max(120, H - top), g) });
  }

  const about = () => sheet(h("dialog", { class: "tip", "aria-label": UNITS[u.n] }, h("h2", { dir: "ltr" }, UNITS[u.n]), md(u.short),
    h("button", { type: "button", class: "onpc", dir: "ltr", onclick: e => { e.target.closest("dialog").close(); onpc(); } }, "onPC task (computer)"),
    h("button", { type: "button", onclick: e => e.target.closest("dialog").close() }, "סגור")));
  const onpc = () => sheet(h("dialog", { class: "tip onpcbox", "aria-label": "משימת onPC" }, h("h2", null, "משימת onPC (במחשב)"), h("p", null, bidi("onPC היא התוכנה של MA למחשב. כאן משימה קצרה לתרגל בה את מה שלמדת ביחידה.")), md(u.onpc),
    h("p", { class: "muted" }, "הפקודות לפי המדריך של MA. עוד לא נוסו ב-onPC."), h("button", { type: "button", onclick: e => e.target.closest("dialog").close() }, "סגור")));

  // מדף הפרקים (סבב 6): תמונה רחבה לכל פרק, ודלוקה לפי מה שעברת. נגללת לרוחב, כדי לא לדחוק את הכפתור הגדול
  const shelf = h("div", { class: "dots shelf", dir: "ltr", role: "group", "aria-label": "יחידה" }, units.map(x => {
    const part = count(x.stages) / x.stages.length;
    const b = h("button", { type: "button", "data-unit": x.n, "aria-pressed": String(x === u), "aria-label": `יחידה ${x.n}, ${name(x)}, עברו ${count(x.stages)} מתוך ${x.stages.length}`, onclick: () => pick(x.n) }, thumb(x.n, part), h("b", null, String(x.n)), h("i"));
    b.style.setProperty("--v", `${Math.round(100 * part)}%`); b.classList.toggle("full", part === 1); return b;
  }));

  root.replaceChildren(
    // אותו סרגל כמו בדף הקיר (stage-wall). קישור רגיל: לקיר CSP ו-service worker משלו
    h("nav", { class: "apps", "aria-label": "לשוניות" }, h("a", { "aria-current": "page" }, icon("desk"), "Console"), h("a", { href: "wall/", onclick: toWall }, icon("wall"), "Wall")),
    shelf,
    h("div", { class: "unithead", dir: "ltr" }, h("h2", null, UNITS[u.n]), h("button", { type: "button", class: "q", "aria-label": `מה זה ${UNITS[u.n]}`, onclick: about }, "?"), h("bdi", { dir: "ltr" }, `${count(list)}/${list.length}`)),
    h("p", { class: "usub", dir: "ltr" }, icon(PLAIN[u.n][0]), PLAIN[u.n][1]),
    wheel,
    h("div", { class: "below" },
      h("button", { type: "button", class: "key", onclick: () => openBook({ chapter: u.n }) }, icon("book"), "Book")));

  const on = shelf.querySelector("[aria-pressed=true]"); shelf.scrollLeft = on.offsetLeft - (shelf.clientWidth - on.offsetWidth) / 2;
  watch?.disconnect(); watch = new ResizeObserver(lay); watch.observe(wheel);
  lay();
  // מציירים קודם את המקום שממנו באנו, ורק אז מסתובבים: כך רואים את הגלגל זז
  if (start !== at) { const to = at; at = start; wheel.classList.add("live"); turn(at); wheel.getBoundingClientRect(); requestAnimationFrame(() => requestAnimationFrame(() => { wheel.classList.remove("live"); turn(to); })); at = to; go.setAttribute("href", `#${list[to].id}`); }
  else turn(at);
}
