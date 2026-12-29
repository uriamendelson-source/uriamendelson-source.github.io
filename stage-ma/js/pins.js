// מה נשאר למעלה כשהמקלדת של הטלפון פתוחה (שלבי Patch). ברירת המחדל: ההוראה (אוריה, 29.12). אפשר לשחרר אותה, ולנעוץ את הבמה או את דף הציוד.
import { h } from "./dom.js";
import { icon } from "./icons.js";

const KEY = "stage-ma:pins", NAMES = { task: "ההוראה", stage: "הבמה", kit: "דף הציוד" };
const on = { task: true, stage: false, kit: false };
try { Object.assign(on, JSON.parse(localStorage.getItem(KEY))); } catch { /* ברירת המחדל */ }
const show = root => { for (const k in NAMES) root.classList.toggle(`no-${k}`, !on[k]); };
function set(root, k, v) { on[k] = v; show(root); try { localStorage.setItem(KEY, JSON.stringify(on)); } catch { /* מצב פרטי: נשאר עד שסוגרים */ } }

/** תחת "עוד": שלושה כפתורים. kit רק בשלב שיש בו דף ציוד */
export const pinButtons = (root, kit, redraw) => h("div", { class: "pins", role: "group", "aria-label": "מה נשאר למעלה בזמן הקלדה" }, h("p", null, "נשאר למעלה בזמן הקלדה:"),
  h("div", null, Object.keys(NAMES).filter(k => k !== "kit" || kit).map(k => h("button", { type: "button", "aria-pressed": String(on[k]), onclick: () => { set(root, k, !on[k]); redraw(); } }, icon("pin"), NAMES[k]))));

/** על ההוראה עצמה, רק כשהמקלדת פתוחה. pointerdown לא מעביר פוקוס, כדי שהמקלדת לא תיסגר */
export const unpin = root => h("button", { type: "button", class: "iconbtn unpin", "aria-label": "לשחרר את ההוראה", onpointerdown: e => e.preventDefault(), onmousedown: e => e.preventDefault(), onclick: () => set(root, "task", false) }, icon("pin"));

let tall = 0, wide = 0, watching = null;
/** המקלדת פתוחה: יש שדה פעיל, והמסך התקצר (interactive-widget=resizes-content ב-index.html) */
function update() {
  if (innerWidth !== wide) { wide = innerWidth; tall = 0; }
  tall = Math.max(tall, innerHeight);
  const field = document.activeElement, open = field?.matches?.('input[type="text"]') && innerHeight < tall * 0.8;
  if (watching?.classList.contains("kbd") === !!open) return;
  watching?.classList.toggle("kbd", !!open); if (open) field.scrollIntoView({ block: "nearest" });
}
export function watchKeyboard(root) {
  if (!watching) for (const e of ["resize", "focusin", "focusout"]) addEventListener(e, () => setTimeout(update, 0));
  watching = root; show(root); update();
}
