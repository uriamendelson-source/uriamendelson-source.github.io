// שורת הפקודה, לוחית המקשים, ה-Encoder ו"מילה חסרה".
import { h } from "./dom.js";
import { rangeOf } from "./fixtures.js";
import { help } from "./book.js";
import { icon } from "./icons.js";
import { knob } from "./dials.js";

/* ---------- שורת הפקודה כרשימת מילים ---------- */
export function push(tokens, key) {
  const last = tokens.at(-1), digit = /^[\d.]$/.test(key);
  if (digit && last != null && /^-?[\d.]+$/.test(last)) tokens[tokens.length - 1] += key;
  else if (digit && last === "-" && (tokens.at(-2) === "At" || tokens.at(-2) === "Thru")) tokens[tokens.length - 1] += key; // At -30: ערך שלילי, צמוד
  else tokens.push(key);
  return tokens;
}
export const lineOf = tokens => tokens.join(" ");

/** המקשים 100 ו-Full, לפי MA (אוריה, 29.12). 100 מקליד 1, 0, 0 ולא מוסיף At. Full משפיע על העוצמה בלבד: תכונה שנבחרה ב-Encoder יורדת מהשורה */
export const hundred = tokens => [..."100"].reduce(push, tokens);
export const fullLine = tokens => [...(tokens.at(-1)?.startsWith("Attribute") ? tokens.slice(0, -1) : tokens), "Full"];

/** השורה כחלונות במסך הפקודה: המילה בתווית, והמספרים שאחריה גדולים */
export function fieldsOf(tokens) {
  const out = [];
  for (const t of tokens) {
    const last = out.at(-1), word = t.startsWith("Attribute") ? t.match(/"(?:Color )?([^"]+)"/)[1] : t;
    if (t === "Thru" || /^[-+\d.]/.test(t)) { if (last) last.v += (last.v && " ") + t; else out.push({ l: "", v: t }); }
    else if (last && !last.v && !last.l.startsWith("/")) last.l += ` ${word}`;
    else out.push({ l: word, v: "" });
  }
  return out;
}
export function display(tokens) {
  const all = fieldsOf(tokens), show = all.slice(-3);
  return h("output", { class: "typing", "data-line": lineOf(tokens), "aria-label": lineOf(tokens) }, all.length > 3 && h("i", { class: "cut" }, "…"),
    show.map((f, i) => h("span", { class: "fld" + (i === show.length - 1 ? " now" : "") }, h("i", null, f.l), h("b", null, f.v || (/^\/|Go\+$/.test(f.l) ? "" : "_")))));
}

/** נגיעה בפנס או בקבוצה: משלים את השורה, או מחזיר פקודה שרצה מיד כשהשורה ריקה */
export function tap(tokens, word, id, selected) {
  if (!tokens.length) return { run: `${selected ? "- " : ""}${word} ${id}` };
  const last = tokens.at(-1);
  if (/^\d+$/.test(last)) tokens.push("+", word, String(id));
  else if (last === word) tokens.push(String(id));
  else if (["Thru", "+", "-"].includes(last)) tokens.push(String(id));
  else tokens.push(word, String(id));
  return {};
}

const KEYS = [
  [["Fixture"], ["Group"], ["Thru"], ["+"], ["-"]],
  [["7"], ["8"], ["9"], ["At"], ["Full"]],
  [["4"], ["5"], ["6"], ["Store"], ["Clear"]],
  [["1"], ["2"], ["3"], ["0"], ["."]]
];
const key = (label, sub, onclick, extra) => h("button", { type: "button", class: "key" + (/^[\d.]$/.test(label) ? " n" : label === "Store" || label === "Clear" ? " a" : ""), "data-k": label, onclick, ...extra }, h("b", null, label), sub && h("small", null, sub));

/** לחיצה ארוכה על Clear = ClearAll, כמו בקונסולה */
function clearKey(run) {
  let timer = null, long = false;
  const stop = () => clearTimeout(timer);
  return key("Clear", null, () => { stop(); if (!long) run("Clear"); long = false; }, {
    onpointerdown: () => { long = false; timer = setTimeout(() => { long = true; run("ClearAll"); }, 600); },
    onpointerleave: stop, onpointercancel: stop, oncontextmenu: e => e.preventDefault()
  });
}

const please = onclick => key("Please", null, onclick, { class: "key please" });
const backspace = (onclick, empty) => key("⌫", null, onclick, { class: "key back", "aria-label": "מחיקת המילה האחרונה", disabled: empty });

/** מחיקה ו-Please יושבים ליד שורת הפקודה */
export const lineKeys = ({ erase, submit, empty = false }) => [backspace(erase, empty), please(submit)];

/** בסוף הפיידר. כשאין פיידר, בסוף השורה שמעל המקשים */
const key100 = (press, set) => key("100", null, () => set ? set() : press("100"), { class: "key h100" });

/** לוחית המספרים של ה-Patch, במקום המקלדת של הטלפון. כמו המחשבון ב-MA. next ריק בשדה הכתובת של שורה */
export function numPad({ digit, erase, next, ok, okLabel, close, dot = "." }) {
  const hold = e => e.preventDefault(), stay = { onpointerdown: hold, onmousedown: hold }; // המקש לא לוקח את הפוקוס מהשדה
  const pad = (label, sub, onclick, extra) => key(label, sub, onclick, { ...stay, ...extra }), digit_ = d => pad(d, null, () => digit(d));
  return h("div", { class: "numpad", dir: "ltr" },
    h("button", { type: "button", class: "padclose", "aria-label": "לסגור את המקלדת", ...stay, onclick: close }, icon("more")),
    h("div", { class: "numgrid" },
      ["7", "8", "9"].map(digit_), pad("⌫", null, erase, { class: "key back", "aria-label": "מחיקת ספרה" }), next ? pad("Next", null, next) : h("span"),
      ["4", "5", "6"].map(digit_), pad(okLabel, null, ok, { class: "key ok" }),
      ["1", "2", "3", "0"].map(digit_), dot ? digit_(dot) : h("span")));
}

export function keypad({ press, run }) {
  return h("div", { class: "keypad", dir: "ltr" },
    KEYS.map(row => row.map(([k, sub]) => k === "Clear" ? clearKey(run) : key(k, sub, () => press(k)))));
}

/* ---------- Encoder: בוחרים תכונה ומגלגלים ---------- */
export const ENCODERS = [["Dim", "Dimmer"], ["Pan", "Pan"], ["Tilt", "Tilt"], ["R", "Color R"], ["G", "Color G"], ["B", "Color B"]];
/* ---------- יחידה 6: שאר המילים של MA, מעל לוחית המקשים ---------- */
const WORDS = ["Cue", "Preset", "Sequence", "Go+", "Goto", "Off", "Block", "Release", ["Dimmer", 'Attribute "Dimmer"'], "/Merge", "/CueOnly", "/Overwrite"];
export const TEST_WORDS = ["Preset", "Cue", "CueFade", "Go+", "/Merge"]; // במבחנים של יחידות 4 ו-5, מעל המקשים
export const wordsPanel = ({ press, list = WORDS, with100 = false }) => h("div", { class: "words", dir: "ltr" }, list.map(w => { const [label, word] = Array.isArray(w) ? w : [w, w]; return h("button", { type: "button", onclick: () => press(word) }, label); }), with100 && key100(press));

/** fader: false במבחן שבו מקלידים. נשארים רק הכפתורים של התכונות */
export function encoder({ show, attr, choose, run, press, t = 0, fader = true, typed = null, type, none, live, empty = false }) {
  const fid = show.programmer.selection[0], base = attr, [min, max] = rangeOf(base);
  const has = fid && show.patch.mode(show.patch.get(fid)).attrs.find(a => a.base === base);
  const value = has ? Math.round(show.look(t)[fid][has.attr].v) : 0;
  const cmd = v => base === "Dimmer" ? `At ${v}` : `Attribute "${base}" At ${v}`;
  const full = has && empty ? () => run(cmd(100)) : null; // 31.12, קלולס 323: ה-100 ליד החוגה לא רק כותב בשורה
  const out = h("b", null, typed ?? (has ? String(value) : "–")), tap = () => has ? type() : none();
  return h("div", { class: "encoder", dir: "ltr" },
    h("div", { class: "chips", role: "group", "aria-label": "תכונה" }, ENCODERS.map(([label, name]) => h("button", { type: "button", "aria-pressed": String(name === attr), onclick: () => choose(name) }, label)), help(base === "Dimmer" ? "at" : base.startsWith("Color") ? "color" : "pantilt"), !fader && key100(press, full)),
    fader && h("div", { class: "fader" },
      h("button", { type: "button", class: "val" + (typed != null ? " on" : ""), "aria-label": `ערך ${base}, לכתוב מספר`, onclick: tap }, h("small", null, attr.replace("Color ", "")), out),
      knob({ label: `אנקודר ${base}`, value, min, max, show: v => { if (has && typed == null) out.textContent = v; }, commit: v => has ? run(cmd(v)) : none(), tap, live: has ? live : undefined }),
      key100(press, full)));
}

/* ---------- יחידות 3–5: משלימים מילה חסרה ---------- */
const DISTRACTORS = ["Fixture", "Group", "Store", "At", "Thru", "Full", "Clear", "Please"];
// ביחידות 4–5 האפשרויות הן מילים שבאמת מתבלבלים ביניהן
const NEAR = {
  Preset: ["Cue", "Group", "Sequence"], "2.1": ["1.1", "4.1", "5.1"], "/Merge": ["/CueOnly", "/Overwrite"], At: ["Store", "Thru", "+"], Group: ["Fixture", "Preset", "Store"],
  Store: ["ClearAll", "Go+", "Goto"], ClearAll: ["Go+", "Off", "Store"], CueFade: ["CueDelay", "Fade"], Goto: ["Go+", "Off", "Store"], Executor: ["Cue", "Fixture", "Group"], Cue: ["Group", "Preset", "Sequence"]
};
const wordIn = gap => new RegExp(`(?<![\\w.])${gap.replace(/[.\/+]/g, "\\$&")}(?![\\w.])`, "g");
export const blankIn = (cmd, gap) => !!cmd?.match(wordIn(gap));
export const byHand = l => l.k === "fader" ? "את זה עושים ביד: לשונית Cues, הפיידר של Executor 201." : `את זה עושים ביד: לשונית Groups, הפיידר Master של Group ${l.id}.`;
/** השורות המוכנות, המילים לבחירה, ומתחתן Clear, Full ו-100 שתמיד זמינים (כלל 5). 100 והמקלדת פותחים את הלוחית המלאה */
export function gapPanel({ lines, at, gap, pick, runLine, near, run, full, type }) {
  const re = wordIn(gap), left = lines.slice(at).some(l => blankIn(l.cmd, gap)), window = !lines.some(l => blankIn(l.cmd, gap)), /* 5.5: מה שחסר הוא התשובה לחלון, לא מילה בשורה */ options = [gap, ...((near && NEAR[gap]) || DISTRACTORS.filter(w => w !== gap).slice(0, 3))].sort();
  const current = lines[at];
  const blank = current?.cmd?.match(re);
  return h("div", { class: "gap", "data-ready": !!current?.cmd && !blank },
    h("p", { class: "gaptitle" }, window ? "השורות מוכנות. הבחירה שלך היא בחלון שייפתח." : left ? "השורות מוכנות. חסרה בהן מילה אחת." : "המילה כבר במקום. נשאר ללחוץ Please."),
    h("ol", { dir: "ltr", class: "script" }, lines.map((l, i) => h("li", { class: i < at ? "past" : i === at ? "now" : null },
      h("code", null, i < at ? l.text : l.cmd ? l.cmd.replace(re, "____") : l.text)))),
    !current ? h("p", null, "כל השורות רצו.") :
      !current.cmd ? h("p", null, byHand(current)) :
        blank && h("div", { class: "chips big", dir: "ltr" }, options.map(w => h("button", { type: "button", onclick: () => pick(w) }, w))),
    h("div", { class: "gapkeys", dir: "ltr" }, clearKey(run), key("Full", null, full), key("100", null, () => type("100")), h("button", { type: "button", class: "key flat", "aria-label": "להקליד לבד", onclick: () => type() }, icon("keys"))));
}
