// דף התדריך: שורה לכל שכבה בתמונה, מי היא, מה התפקיד שלה ומה צריך להיות בה. במסך הפתיחה, ובלשונית "תדריך" בקונסולה.
import { h, s, md, inline, bidi } from "./dom.js";
import { colorOf } from "./stageview.js";
import { icon } from "./icons.js";

const LINK = /\((fix|group|cue|now):(\d*)-?(\d*)\)/;
/** שורות הטבלה מהמסמך: [שם](fix:101-106) | תפקיד | עוצמה | צבע, או [שם](group:1 · cue:1 · now:) | תפקיד | מה צריך להיות */
export const layersOf = sheet => (sheet || "").split("\n").filter(l => l[0] === "|" && LINK.test(l)).map(line => {
  const [who, role, ...what] = line.slice(1, -1).split("|").map(c => c.trim()), [, kind, from, to] = line.match(LINK);
  return { who, role, what: what.length > 1 ? [`עוצמה ${what[0]}`, what[1]].filter(Boolean) : what, level: what.length > 1 ? +what[0] : null, kind, from: +from, to: +to };
});

const swatch = (rgb, on) => s("svg", { viewBox: "0 0 14 14", class: "swatch", "aria-hidden": "true" }, s("circle", { cx: 7, cy: 7, r: 5.5, class: on ? null : "off", fill: on ? `rgb(${rgb.join(",")})` : "none" }));

/** live: בקונסולה. קצר יותר, ועם סימון של מה שכבר במקום */
export function briefSheet({ session, layers, goal, deep, open, toggle, live = false, slim = false, shrink }) {
  const look = session.checkpoints.at(-1).look;
  const aim = h("p", { class: "aim" }, h("b", null, "המטרה: "), inline(goal));
  // מצומצם: רק השכבה הבאה שעוד לא במקום (אוריה, 31.12: "לצמצם את התדריך לשורה או שתיים")
  const ready = live ? layers.filter(l => session.ready(l)).length : 0, shown = live && slim ? [layers.find(l => !session.ready(l)) || layers.at(-1)] : layers;
  return h("div", { class: "sheetbrief" + (live ? " live" : "") }, !live && aim,
    live && h("button", { type: "button", class: "fold", "aria-expanded": String(!slim), "aria-label": slim ? "לפתוח את התדריך" : "לצמצם את התדריך", onclick: shrink }, icon(slim ? "more" : "less"), h("bdi", { dir: "ltr" }, `${ready}/${layers.length}`)),
    h("ul", null, shown.map(l => {
      const ok = live && session.ready(l), row = l.kind === "fix" && look[l.from];
      return h("li", { class: ok ? "in" : null }, row && swatch(colorOf(row), l.level > 0),
        h("div", null, inline(l.who), h("span", null, l.what.map((x, i) => [i > 0 && " · ", bidi(x)])), !live && h("small", null, bidi(l.role))),
        live && h("b", { class: "tick", role: "img", "aria-label": ok ? "במקום" : "עוד לא" }, ok ? "✓" : "○"));
    })),
    live && !slim && aim,
    deep && !(live && slim) && h("button", { type: "button", class: "fold", "aria-expanded": String(open), onclick: toggle }, icon(open ? "less" : "more"), h("b", null, open ? "פחות" : "להעמיק")),
    deep && open && !(live && slim) && h("div", { class: "deep" }, md(deep)));
}
