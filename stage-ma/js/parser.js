// מפענח שורת פקודה של MA -> עץ פשוט (AST). לא יודע כלום על פנסים: רק על השפה.
import { LANG, OPTIONS, keyword } from "./lang.js";

export class CommandError extends Error { constructor(code, message, pos = null) { super(message); this.code = code; this.pos = pos; } }
/** שגיאות שלא מורידות כוכב: האפליקציה לא הבינה את השורה, ולכן היא גם לא יודעת להגיד מה לעשות (כלל 7) */
export const FREE = new Set(["one-command", "empty", "bad-char", "unknown-word", "unknown-option", "trailing", "subfixture"]);
const fail = (code, message, tok) => { throw new CommandError(code, message, tok ? tok.pos : null); };

const TOKEN = /\s*(?:"([^"]*)"|(\d+(?:\.\d+)*)|([a-z]+\+(?=\s|$)|[a-z]+)|\/([a-z]+)|([+\-/]))/iy;
export function tokenize(text, dialect = "ma3") {
  const out = []; TOKEN.lastIndex = 0;
  while (text.slice(TOKEN.lastIndex).trim()) {
    const at = TOKEN.lastIndex, m = TOKEN.exec(text);
    if (!m) fail("bad-char", `תו לא מוכר: ${text.slice(at).trim()[0]}`, { pos: at });
    const pos = at + m[0].length - m[0].trimStart().length, end = TOKEN.lastIndex;
    if (m[1] != null) out.push({ k: "str", v: m[1], pos });
    else if (m[2]) out.push({ k: "num", v: m[2], pos });
    else if (m[3]) { const w = keyword(m[3], dialect); if (!w) fail("unknown-word", `לא מכיר את המילה ${m[3]}`, { pos }); out.push({ k: "word", v: w, pos }); }
    else if (m[4]) { const o = OPTIONS[m[4].toLowerCase()]; if (!o) fail("unknown-option", `לא מכיר את האפשרות /${m[4]}`, { pos }); out.push({ k: "opt", v: o, pos }); }
    // glued: מינוס צמוד למספר הוא ערך שלילי (At -10). עם רווח הוא שינוי יחסי (At - 10).
    else out.push({ k: "op", v: m[5], pos, glued: /\d/.test(text[end] || "") && /\s/.test(text[end - 2] || " ") });
  }
  return out;
}

const SELECTABLE = ["Fixture", "Channel", "Group"];

class Parser {
  constructor(text, dialect, def) { this.d = dialect; this.L = LANG[dialect]; this.def = def || this.L.defaultObject; this.toks = tokenize(text, dialect); this.i = 0; }
  peek(n = 0) { return this.toks[this.i + n]; }
  is(k, v, n = 0) { const t = this.peek(n); return !!t && t.k === k && (v == null || t.v === v); }
  eat(k, v) { return this.is(k, v) ? this.toks[this.i++] : null; }
  need(k, v, message) { return this.eat(k, v) || fail("expected", message, this.peek() || { pos: null }); }
  num(message) { return parseFloat(this.need("num", null, message).v); }
  int(message) { const t = this.need("num", null, message); if (t.v.includes(".")) fail("subfixture", "תת-פנס (כמו 10.5) עוד לא נתמך כאן", t); return +t.v; }

  parse() {
    if (!this.toks.length) fail("empty", "השורה ריקה");
    const ast = this.command();
    if (ast.type === "at" && this.peek() && this.peek().k !== "num") fail("one-command", "בכל שורה פקודה אחת. קודם Please, ואז כותבים את הפקודה הבאה בשורה חדשה.", this.peek());
    if (this.peek()) fail("trailing", "המילה האחרונה לא נכנסת בשורה הזו. מוחקים אותה, או מתחילים שורה חדשה.", this.peek());
    return ast;
  }
  command() {
    const t = this.peek();
    // מילת אובייקט לבדה = שינוי ברירת המחדל, כמו ב-MA3: Channel ואז Please (Default Keyword)
    if (t.k === "word" && (t.v === "Fixture" || t.v === "Channel") && this.toks.length === 1) { this.i++; return { type: "default", obj: t.v }; }
    if (t.k === "word") switch (t.v) {
      case "Clear": case "ClearSelection": case "ClearActive": case "ClearAll": this.i++; return { type: "clear", level: t.v };
      case "Store": this.i++; return this.store();
      case "Go": case "Go+": return this.go();
      case "Goto": this.i++; return this.goto();
      case "Off": this.i++; return { type: "off", ...(this.isPlayback() ? { target: this.playback() } : { list: this.list() }) };
      case "Release": this.i++; return this.release();
      case "Block": case "Unblock": this.i++; return { type: t.v.toLowerCase(), ...this.cueRef(`אחרי ${t.v} כותבים Cue ומספר`) };
      case "Select": this.i++; return { type: "selectObject", target: this.playback() };
      case "Fade": case "Delay": return { type: "time", ...this.times() };
      case "CueFade": case "CueDelay": fail("misplaced", `${t.v} בא אחרי Store Cue`, t); break;
      case "Full": case "Zero": case "At": case "Attribute": return this.value(null);
      case "Preset": return { type: "preset", preset: this.preset() };
      case "Cue": { const c = this.cueRef(""); return { type: "selectFrom", ...c }; }
      case "Sequence": case "Executor": { const target = this.playback(); if (this.is("word", "Cue")) { this.i++; return { type: "selectFrom", cue: this.num("חסר מספר קיו"), target }; } return { type: "object", target }; }
      case "Thru": fail("misplaced", "לפני Thru כותבים Fixture או Group", t);
    }
    const list = this.list();
    return this.is("word", "At") || this.is("word", "Full") || this.is("word", "Zero") || this.is("word", "Attribute") ? this.value(list) : { type: "select", ...list };
  }

  /* ---------- רשימת פנסים: Fixture 1 Thru 6 + 9 - Group 2 ---------- */
  list() {
    const out = { lead: null, terms: [] }; let obj = this.def, op = "+";
    if (this.is("op", "+") || this.is("op", "-")) out.lead = this.toks[this.i++].v;
    for (;;) {
      const w = this.peek(); let named = false;
      if (w && w.k === "word" && SELECTABLE.includes(w.v)) { obj = w.v; this.i++; named = true; }
      const term = { op, obj }, s = this.eat("str");
      if (s) term.name = s.v;
      else if (this.is("num")) {
        term.from = this.int("");
        if (this.eat("word", "Thru")) term.to = this.is("num") ? this.int("") : null; // null = עד הסוף
        else term.to = term.from;
      } else if (this.eat("word", "Thru")) { term.from = null; term.to = this.is("num") ? this.int("") : null; }
      else fail("expected", named ? `אחרי ${obj} כותבים מספר` : "כאן צריך מספר של פנס או קבוצה", this.peek() || { pos: null });
      if (term.to != null && term.from != null && term.to < term.from && obj === "Group") fail("range", "טווח של קבוצות כותבים מהקטן לגדול", w);
      out.terms.push(term);
      if (this.is("op", "+") || this.is("op", "-")) op = this.toks[this.i++].v; else return out;
    }
  }

  /* ---------- ערכים: At 50 · At + 5 · At -30 Thru 30 · At Preset 4.1 · Full ---------- */
  value(list) {
    const out = { type: "at", list, attribute: null };
    if (this.eat("word", "Attribute")) out.attribute = this.need("str", null, "אחרי Attribute כותבים שם במרכאות, למשל \"Pan\"").v;
    if (this.eat("word", "Full")) out.value = { kind: "abs", values: ["full"] };
    else if (this.eat("word", "Zero")) out.value = { kind: "abs", values: ["zero"] };
    else {
      this.need("word", "At", "כאן צריך At ואחריו ערך");
      if (this.is("word", "Preset")) out.value = { kind: "preset", preset: this.preset() };
      else if (this.eat("word", "Full")) out.value = { kind: "abs", values: ["full"] };
      else if (this.eat("word", "Zero")) out.value = { kind: "abs", values: ["zero"] };
      else if (this.is("op") && !this.peek().glued) { const s = this.toks[this.i++].v; if (s === "/") fail("expected", "אחרי At כותבים ערך", this.peek(-1)); out.value = { kind: "rel", by: (s === "-" ? -1 : 1) * this.num("כמה להוסיף או להוריד?") }; }
      else { const values = [this.signed()]; while (this.eat("word", "Thru")) values.push(this.signed()); out.value = { kind: "abs", values }; }
    }
    return { ...out, ...this.times() };
  }
  signed() { const s = this.eat("op"); if (s && s.v === "/") fail("expected", "כאן צריך מספר", s); return (s && s.v === "-" ? -1 : 1) * this.num("אחרי At כותבים ערך, למשל 70"); }
  times() { const o = {}; for (;;) { if (this.eat("word", "Fade")) o.fade = this.num("אחרי Fade כותבים שניות"); else if (this.eat("word", "Delay")) o.delay = this.num("אחרי Delay כותבים שניות"); else return o; } }
  preset() {
    this.need("word", "Preset", "כאן צריך Preset");
    const t = this.need("num", null, "Preset כותבים עם שני מספרים: סוג ומספר, למשל 4.1"), p = t.v.split(".");
    if (p.length !== 2) fail("preset-id", "Preset כותבים עם שני מספרים: סוג ומספר, למשל 4.1", t);
    return `${+p[0]}.${+p[1]}`;
  }

  /* ---------- קיוז ---------- */
  isPlayback() { return this.is("word", "Sequence") || this.is("word", "Executor"); }
  playback() {
    const w = this.eat("word", "Sequence") || this.eat("word", "Executor") || fail("expected", "כאן צריך Sequence או Executor", this.peek() || { pos: null });
    const n = this.need("num", null, `אחרי ${w.v} כותבים מספר`).v;
    return { obj: w.v, id: w.v === "Sequence" ? +n : n };
  }
  cueRef(message) {
    const out = { cue: null, target: null };
    if (this.isPlayback()) out.target = this.playback();
    this.need("word", "Cue", message || "כאן צריך Cue ומספר");
    out.cue = this.num("אחרי Cue כותבים מספר");
    if (!out.target && this.isPlayback()) out.target = this.playback();
    return out;
  }
  go() {
    const t = this.toks[this.i++];
    if (t.v === "Go+" && this.d === "ma2") fail("dialect", "ב-MA2 כותבים Go, בלי פלוס", t);
    return { type: "go", target: this.isPlayback() ? this.playback() : null };
  }
  goto() { const r = this.cueRef("אחרי Goto כותבים Cue ומספר"), o = { type: "goto", ...r }; if (this.eat("word", "Fade")) o.fade = this.num("אחרי Fade כותבים שניות"); return o; }
  release() {
    if (this.eat("word", "Attribute")) return { type: "release", attribute: this.need("str", null, "אחרי Attribute כותבים שם במרכאות").v, list: null };
    return { type: "release", attribute: null, list: this.peek() ? this.list() : null };
  }
  store() {
    const o = { type: "store", what: "Cue", target: null, id: null, name: null, options: [] };
    if (this.eat("word", "Group")) { o.what = "Group"; if (this.is("num")) o.id = this.int(""); }
    else if (this.is("word", "Preset")) { o.what = "Preset"; o.id = this.preset(); }
    else {
      if (this.isPlayback()) o.target = this.playback();
      if (this.eat("word", "Cue")) { if (this.is("num")) o.id = this.num(""); }
      else if (!o.target && this.is("num")) fail("expected", "Store של מה? Cue, Group או Preset", this.peek());
      if (!o.target && this.isPlayback()) o.target = this.playback();
    }
    for (let t; (t = this.peek());) {
      if (t.k === "str") { this.i++; o.name = t.v; }
      else if (t.k === "opt") { this.i++; o.options.push(t.v); }
      else if (o.what === "Cue" && t.k === "word" && /^(Cue)?(Fade|Delay)$/.test(t.v)) {
        this.i++; const isFade = t.v.endsWith("Fade"), want = isFade ? this.L.cueFade : this.L.cueDelay;
        if (t.v !== want) fail("dialect", `ב-${this.L.name} זמן של קיו כותבים ${want}`, t);
        const v = this.num(`אחרי ${t.v} כותבים שניות`);
        if (isFade && this.eat("op", "/")) o.fade = { in: v, out: this.num("אחרי הקו כותבים את זמן היציאה") };
        else o[isFade ? "fade" : "delay"] = v;
      } else break;
    }
    if (o.options.includes("Merge") && o.options.includes("Overwrite")) fail("options", "או Merge או Overwrite, לא שניהם");
    return o;
  }
}
/** def: ברירת המחדל למספר לבד, אם שינו אותה */
export const parse = (text, dialect = "ma3", def) => new Parser(text, dialect, def).parse();
