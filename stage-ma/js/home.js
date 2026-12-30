// מסך הבית: בלוק גדול להמשך, עיגולים 0 עד 6 להחלפת יחידה, ורק השלבים של היחידה שנבחרה. כל השלבים זמינים.
import { h, s as svg, md, inline } from "./dom.js";
import { load } from "./store.js";
import { icon } from "./icons.js";
import { openBook } from "./book.js";

/** שמות השלבים ("לפזר ריג שלם") לא מוצגים, רק המספר. בקשה של אוריה, 27.12. להחזיר אותם בכל המסכים: true */
export const STAGE_NAMES = false;

/** טבעת סביב מקש היחידה: מקטע לכל שלב, ומקטע חרדל לכל שלב שעבר */
const ring = (n, did) => svg("svg", { class: "prog", viewBox: "0 0 60 60", "aria-hidden": "true" },
  svg("circle", { class: "all", cx: 30, cy: 30, r: 28, pathLength: n, "stroke-dasharray": "0.8 0.2" }),
  did > 0 && svg("circle", { class: "did", cx: 30, cy: 30, r: 28, pathLength: n, "stroke-dasharray": `${"0.8 0.2 ".repeat(did)}0 ${n}` }));

/** היחידה שעל המסך: זו שחזרת ממנה, ובפתיחה זו של השלב הבא */
let unit = null;
export const showUnit = n => { unit = n; };

export function homeScreen({ root, data }) {
  const done = load().stages, units = data.units.units, all = units.flatMap(u => u.stages);
  const next = all.find(s => !done[s.id]), here = next || all[0], u = units.find(x => x.n === unit) || units.find(x => x.stages.includes(here));
  const count = list => list.filter(s => done[s.id]).length, name = x => x.title.replace(/^[^·]*· /, "");
  const pick = n => { showUnit(n); homeScreen({ root, data }); root.querySelector(`.dots [data-unit="${n}"]`).focus({ preventScroll: true }); };
  root.replaceChildren(
    // אותו סרגל כמו בדף הקיר (stage-wall). קישור רגיל: לקיר CSP ו-service worker משלו
    h("nav", { class: "apps", "aria-label": "לשוניות" }, h("a", { "aria-current": "page" }, icon("desk"), "קונסולה"), h("a", { href: "../stage-wall/" }, icon("wall"), "קיר")),
    h("a", { class: "block", href: `#${here.id}` },
      h("span", null, "במה MA"),
      h("b", { dir: "ltr" }, here.id),
      STAGE_NAMES && h("strong", null, inline(here.title)),
      h("small", null, next ? `נוגעים כדי ${count(all) ? "להמשיך" : "להתחיל"}` : "סיימת הכול. נוגעים כדי לחזור להתחלה")),
    h("div", { class: "rest" },
      h("div", { class: "dots", role: "group", "aria-label": "יחידה" }, units.map(x => h("button", { type: "button", class: "key n", "data-unit": x.n, "aria-pressed": String(x === u), "aria-label": `יחידה ${x.n}, ${name(x)}, עברו ${count(x.stages)} מתוך ${x.stages.length}`, onclick: () => pick(x.n) }, h("b", null, String(x.n)), ring(x.stages.length, count(x.stages))))),
      h("div", { class: "unithead" }, h("h2", null, inline(name(u)), u.draft && h("small", null, " גרסה ראשונה")), h("bdi", null, `${count(u.stages)}/${u.stages.length}`)),
      h("ul", { class: STAGE_NAMES ? "stages named" : "stages" }, u.stages.map(s => {
        const r = done[s.id];
        return h("li", null, h("a", { href: `#${s.id}`, class: "key" + (s === next ? " next" : "") },
          h("b", { dir: "ltr" }, s.id), STAGE_NAMES && h("span", null, inline(s.title)),
          r ? h("i", { class: "got", role: "img", "aria-label": `${r.stars} כוכבים` }, "★".repeat(r.stars)) : null));
      })),
      h("details", { class: "onpc" }, h("summary", null, "משימת onPC (במחשב)"), md(u.onpc)),
      h("button", { type: "button", class: "key bookrow", onclick: () => openBook({ chapter: u.n }) }, icon("book"), "הספר"),
      h("p", { class: "foot" }, "הפקודות לפי המדריך של MA. עוד לא נוסו ב-onPC.")));
}
