// מסך הבית: בלוק אחד להמשך, וכל השלבים פתוחים.
import { h, md, inline } from "./dom.js";
import { load } from "./store.js";

export function homeScreen({ root, data }) {
  const done = load().stages, all = data.units.units.flatMap(u => u.stages);
  const next = all.find(s => !done[s.id]);
  const count = all.filter(s => done[s.id]).length;
  root.replaceChildren(
    h("a", { class: "block", href: `#${(next || all[0]).id}` },
      h("span", null, "במה MA"),
      h("b", { dir: "ltr" }, (next || all[0]).id),
      h("strong", null, inline((next || all[0]).title)),
      h("small", null, next ? `נוגעים כדי ${count ? "להמשיך" : "להתחיל"} · ${count} מתוך ${all.length}` : "סיימת הכול. נוגעים כדי לחזור להתחלה")),
    ...data.units.units.map(u => h("section", { class: "unit" },
      h("h2", null, inline(u.title)),
      h("details", { open: next?.id.startsWith(u.n + ".") }, h("summary", null, "בקצרה"), md(u.short)),
      h("ul", null, u.stages.map(s => {
        const r = done[s.id];
        return h("li", null, h("a", { href: `#${s.id}`, class: s === next ? "next" : null },
          h("b", { dir: "ltr" }, s.id), h("span", null, inline(s.title), h("small", null, s.type)),
          r ? h("i", { class: "got", "aria-label": `${r.stars} כוכבים` }, "★".repeat(r.stars)) : null));
      })),
      h("details", { class: "onpc" }, h("summary", null, "משימת onPC (במחשב)"), md(u.onpc)))),
    h("p", { class: "foot" }, "שום דבר כאן עוד לא נוסה ב-onPC או בשטח. חלק מפנסי החווה הם טבלאות חלופיות."));
}
