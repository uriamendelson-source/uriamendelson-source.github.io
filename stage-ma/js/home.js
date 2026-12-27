// מסך הבית: בלוק אחד להמשך, ורק היחידה הנוכחית פתוחה. כל השלבים זמינים.
import { h, md, inline } from "./dom.js";
import { load } from "./store.js";
import { icon } from "./icons.js";
import { openBook } from "./book.js";

/** שמות השלבים ("לפזר ריג שלם") לא מוצגים, רק המספר. בקשה של אוריה, 27.12. להחזיר אותם בכל המסכים: true */
export const STAGE_NAMES = false;

export function homeScreen({ root, data }) {
  const done = load().stages, all = data.units.units.flatMap(u => u.stages);
  const next = all.find(s => !done[s.id]), here = next || all[0];
  const count = list => list.filter(s => done[s.id]).length;
  root.replaceChildren(
    h("a", { class: "block", href: `#${here.id}` },
      h("span", null, "במה MA"),
      h("b", { dir: "ltr" }, here.id),
      STAGE_NAMES && h("strong", null, inline(here.title)),
      h("small", null, next ? `נוגעים כדי ${count(all) ? "להמשיך" : "להתחיל"}` : "סיימת הכול. נוגעים כדי לחזור להתחלה")),
    h("button", { type: "button", class: "bookrow", onclick: () => openBook({ chapter: here.id.split(".")[0] }) }, icon("book"), "הספר"),
    ...data.units.units.map(u => h("details", { class: "unit", open: u.stages.includes(here), name: "units" },
      h("summary", null, h("h2", null, inline(u.title)), h("small", null, u.draft && "גרסה ראשונה · ", h("bdi", null, `${count(u.stages)}/${u.stages.length}`))),
      h("ul", { class: STAGE_NAMES ? null : "short" }, u.stages.map(s => {
        const r = done[s.id];
        return h("li", null, h("a", { href: `#${s.id}`, class: s === next ? "next" : null },
          h("b", { dir: "ltr" }, s.id), STAGE_NAMES && h("span", null, inline(s.title)),
          r ? h("i", { class: "got", "aria-label": `${r.stars} כוכבים` }, "★".repeat(r.stars)) : null));
      })),
      h("details", { class: "onpc" }, h("summary", null, "משימת onPC (במחשב)"), md(u.onpc)))),
    h("p", { class: "foot" }, "הפקודות לפי המדריך של MA. עוד לא נוסו ב-onPC."));
}
