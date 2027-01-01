// מה נשאר למעלה כשמקלידים בשלבי Patch. הכלל (30.12): מה שמעתיקים ממנו. יש דף ציוד: הדף. אין: ההוראה. אפשר לשנות תחת "עוד".
import { h } from "./dom.js";
import { icon } from "./icons.js";

const KEY = "stage-ma:pins2", NAMES = { task: "ההוראה", stage: "הבמה", kit: "דף הציוד" };
// במסך גבוה יש מקום גם לבמה בזמן הקלדה (אוריה, 31.12: "ובכלל לא רואים את הבמה")
const DEFAULT = { sheet: { task: false, stage: matchMedia("(min-height:760px)").matches, kit: true }, plain: { task: true, stage: false, kit: false } };
let mine = {}; // רק מה ששינית בעצמך, בנפרד לשלב עם דף (sheet) ובלי (plain)
try { mine = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* ברירת המחדל */ }
const on = kind => ({ ...DEFAULT[kind], ...mine[kind] });
function set(kind, k, v) { mine[kind] = { ...mine[kind], [k]: v }; try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch { /* מצב פרטי: נשאר עד שסוגרים */ } }

/** kbd: המקלדת של האפליקציה פתוחה, ומה שלא נעוץ מוסתר (app.css) */
export function applyPins(root, kind, typing) {
  const now = on(kind);
  root.classList.toggle("kbd", typing);
  for (const k in NAMES) root.classList.toggle(`no-${k}`, !now[k]);
}
export const pinButtons = (kind, redraw) => h("div", { class: "pins", role: "group", "aria-label": "מה נשאר למעלה בזמן הקלדה" }, h("p", null, "נשאר למעלה בזמן הקלדה:"),
  h("div", null, Object.keys(NAMES).filter(k => k !== "kit" || kind === "sheet").map(k => h("button", { type: "button", "aria-pressed": String(on(kind)[k]), onclick: () => { set(kind, k, !on(kind)[k]); redraw(); } }, icon("pin"), NAMES[k]))));
/** על ההוראה עצמה, רק כשהמקלדת פתוחה. pointerdown לא מעביר פוקוס מהשדה */
export const unpin = (kind, redraw) => h("button", { type: "button", class: "iconbtn unpin", "aria-label": "לשחרר את ההוראה", onpointerdown: e => e.preventDefault(), onmousedown: e => e.preventDefault(), onclick: () => { set(kind, "task", false); redraw(); } }, icon("pin"));
