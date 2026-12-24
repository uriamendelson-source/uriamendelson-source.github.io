// שורת הפקודה, לוחית המקשים, ה-Encoder, "מילה חסרה" ו"חלקים מוכנים".
import { h } from "./dom.js";
import { rangeOf } from "./fixtures.js";
import { tokenize } from "./parser.js";
import { help } from "./book.js";

/* ---------- שורת הפקודה כרשימת מילים ---------- */
export function push(tokens, key) {
  const last = tokens.at(-1), digit = /^[\d.]$/.test(key);
  if (digit && last != null && /^-?[\d.]+$/.test(last)) tokens[tokens.length - 1] += key;
  else if (digit && last === "-" && (tokens.at(-2) === "At" || tokens.at(-2) === "Thru")) tokens[tokens.length - 1] += key; // At -30: ערך שלילי, צמוד
  else tokens.push(key);
  return tokens;
}
export const lineOf = tokens => tokens.join(" ");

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
  [["Fixture", "פנס"], ["Group", "קבוצה"], ["Thru", "עד"], ["+", "ועוד"], ["-", "פחות"]],
  [["7"], ["8"], ["9"], ["At", "ל-"], ["Full", "מלא"]],
  [["4"], ["5"], ["6"], ["Store", "שמור"], ["Clear", "ניקוי"]],
  [["1"], ["2"], ["3"], ["0"], ["."]]
];
const key = (label, sub, onclick, extra) => h("button", { type: "button", class: "key", onclick, ...extra }, h("b", null, label), sub && h("small", null, sub));

/** לחיצה ארוכה על Clear = ClearAll, כמו בקונסולה */
function clearKey(run) {
  let timer = null, long = false;
  const stop = () => clearTimeout(timer);
  return key("Clear", "ניקוי", () => { stop(); if (!long) run("Clear"); long = false; }, {
    onpointerdown: () => { long = false; timer = setTimeout(() => { long = true; run("ClearAll"); }, 600); },
    onpointerleave: stop, onpointercancel: stop, oncontextmenu: e => e.preventDefault()
  });
}

const please = onclick => key("Please", "בצע", onclick, { class: "key please" });
const backspace = onclick => key("⌫", "מחק", onclick, { "aria-label": "מחיקת המילה האחרונה" });

/** מחיקה ו-Please יושבים ליד שורת הפקודה */
export const lineKeys = ({ erase, submit }) => [backspace(erase), please(submit)];

export function keypad({ press, run }) {
  return h("div", { class: "keypad", dir: "ltr" },
    KEYS.map(row => row.map(([k, sub]) => k === "Clear" ? clearKey(run) : key(k, sub, () => press(k)))));
}

/* ---------- Encoder: בוחרים תכונה ומגלגלים ---------- */
const ENCODERS = [["Dim", "Dimmer"], ["Pan", "Pan"], ["Tilt", "Tilt"], ["R", "Color R"], ["G", "Color G"], ["B", "Color B"]];
/* ---------- יחידה 6: שאר המילים של MA, מעל לוחית המקשים ---------- */
const WORDS = ["Cue", "Preset", "Sequence", "Go+", "Goto", "Off", "Block", "Release", ["Dimmer", 'Attribute "Dimmer"'], "/Merge", "/CueOnly", "/Overwrite"];
export const wordsPanel = ({ press }) => h("div", { class: "words", dir: "ltr" }, WORDS.map(w => { const [label, word] = Array.isArray(w) ? w : [w, w]; return h("button", { type: "button", onclick: () => press(word) }, label); }));

export function encoder({ show, attr, choose, run, t = 0 }) {
  const fid = show.programmer.selection[0], base = attr, [min, max] = rangeOf(base);
  const has = fid && show.patch.mode(show.patch.get(fid)).attrs.find(a => a.base === base);
  const value = has ? Math.round(show.look(t)[fid][has.attr].v) : 0;
  const cmd = v => base === "Dimmer" ? `At ${v}` : `Attribute "${base}" At ${v}`;
  const out = h("output", null, has ? String(value) : "–");
  return h("div", { class: "encoder", dir: "ltr" },
    h("div", { class: "chips", role: "group", "aria-label": "תכונה" }, ENCODERS.map(([label, name]) => h("button", { type: "button", "aria-pressed": String(name === attr), onclick: () => choose(name) }, label)), help(base === "Dimmer" ? "at" : base.startsWith("Color") ? "color" : "pantilt")),
    h("div", { class: "fader" },
      h("input", { type: "range", min, max, step: 5, value, "aria-label": `ערך ${base}`, oninput: e => { out.textContent = e.target.value; }, onchange: e => run(cmd(+e.target.value)) }),
      out));
}

/* ---------- יחידות 3–5: משלימים מילה חסרה ---------- */
const DISTRACTORS = ["Fixture", "Group", "Store", "At", "Thru", "Full", "Clear", "Please"];
// ביחידות 4–5 האפשרויות הן מילים שבאמת מתבלבלים ביניהן
const NEAR = {
  Preset: ["Cue", "Group", "Sequence"], "2.1": ["1.1", "4.1", "5.1"], "/Merge": ["/CueOnly", "/Overwrite"], At: ["Store", "Thru", "+"], Group: ["Fixture", "Preset", "Store"],
  Store: ["ClearAll", "Go+", "Goto"], ClearAll: ["Go+", "Off", "Store"], CueFade: ["CueDelay", "Fade"], Goto: ["Go+", "Off", "Store"], Executor: ["Cue", "Fixture", "Group"], Cue: ["Group", "Preset", "Sequence"]
};
export function gapPanel({ lines, at, gap, pick, runLine, near }) {
  const re = new RegExp(`(?<![\\w.])${gap.replace(/[.\/+]/g, "\\$&")}(?![\\w.])`, "g"), options = [gap, ...((near && NEAR[gap]) || DISTRACTORS.filter(w => w !== gap).slice(0, 3))].sort();
  const current = lines[at];
  const blank = current?.cmd?.match(re);
  return h("div", { class: "gap" },
    h("ol", { dir: "ltr", class: "script" }, lines.map((l, i) => h("li", { class: i < at ? "past" : i === at ? "now" : null },
      h("code", null, i < at ? l.text : l.cmd ? l.cmd.replace(re, "____") : l.text)))),
    !current ? h("p", null, "כל השורות רצו.") :
      !current.cmd ? h("p", null, current.k === "fader" ? "את זה עושים ביד: לשונית Cues, הפיידר של Executor 201." : "את זה עושים ביד: לשונית Groups, הפיידר Master.") :
        blank ? h("div", { class: "chips big", dir: "ltr" }, options.map(w => h("button", { type: "button", onclick: () => pick(w) }, w))) :
          h("button", { type: "button", class: "primary", onclick: runLine }, "Please (בצע את השורה)"));
}

/* ---------- מבחן יחידה 2: מרכיבים שורה מחלקים ---------- */
export function partsOf(commands) {
  const words = new Set(), attributes = new Set(), numbers = new Set();
  for (const c of commands) {
    const t = tokenize(c, "ma3");
    t.forEach((x, i) => {
      if (x.k === "word" && x.v !== "Attribute") words.add(x.v);
      else if (x.k === "num") numbers.add(x.v);
      else if (x.k === "str" && t[i - 1]?.v === "Attribute") attributes.add(`Attribute "${x.v}"`);
    });
  }
  return [[...words], [...attributes], [...numbers].sort((a, b) => a - b)];
}
export function partsPanel({ parts, press }) {
  return h("div", { class: "parts", dir: "ltr" },
    parts.map(group => h("div", { class: "chips" }, group.map(p => h("button", { type: "button", onclick: () => press(p) }, p)))));
}
