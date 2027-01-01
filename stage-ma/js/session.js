// Session: שלב אחד, בלי מסך. בונה מצב התחלתי, מריץ את הפתרון כדי לדעת מה המטרה,
// ובודק אחרי כל פעולה אילו נקודות ביקורת (checkpoints) כבר עברו.
import { Show, WORK_LIGHT } from "./show.js";
import { parse } from "./parser.js";
import { addr } from "./patch.js";
import { shortName } from "./fixart.js";
import { checkShow, checkPatch, words } from "./checks.js";

export function newShow(lib, rigs, block, dialect = "ma3") {
  const s = new Show(lib, { dialect });
  if (block.kind === "ma") {
    const rig = rigs.rigs.find(r => r.id === block.rig);
    if (s.patch.loadRig(rig).length) throw new Error("הריג לא נקי");
    (rig.groups || []).forEach(([name, list], i) => s.groups.set(i + 1, { id: i + 1, name, fixtures: s.fixturesOf(parse("Fixture " + list)), master: 100 }));
  }
  for (const it of block.given) {
    const r = apply(s, rigs, it);
    if (!r.ok) throw new Error(`מצב התחלתי: ${r.message}`);
  }
  if (block.kind === "ma") s.programmer.clearAll();
  return s;
}

/** פעולה אחת מהפתרון או מהמסך. מחזיר { ok, message?, problems?, ask? } */
export function apply(s, rigs, it, t = it.t || 0) {
  if (it.k === "cmd") {
    const r = s.exec(it.cmd, { t, choice: it.choice });
    return r.ok ? r : { ...r, message: r.error?.message || r.ask.message };
  }
  if (it.k === "master") { s.groups.get(it.id).master = it.value; return { ok: true }; }
  if (it.k === "fader") { s.players.get(it.id).fader = it.value; return { ok: true }; }
  if (it.k === "invert") { const f = s.patch.get(it.fid), key = "invert" + it.axis; f[key] = it.set ?? true; return { ok: true }; }
  if (it.k === "rig") { const problems = s.patch.loadRig(rigs.rigs.find(r => r.id === it.rig)); return { ok: !problems.length, problems }; }
  if (it.k === "remove") return { ok: s.patch.remove(it.fid), message: `אין Fixture ${it.fid}` };
  if (it.k === "add") {
    // כל השורה או כלום: בעיה בפנס אחד לא משאירה חצי טבלה
    const size = s.lib.mode(it.type, it.mode).footprint, step = it.step || size, added = [], problems = [];
    for (let i = 0; i < it.count; i++) {
      const fid = it.fid + i, r = s.patch.add({ fid, type: it.type, mode: it.mode, universe: it.universe, address: it.address + i * step }, { force: it.expect === "overlap" });
      if (r.ok) added.push(fid); else problems.push(...r.problems);
    }
    if (problems.length) added.forEach(f => s.patch.remove(f));
    return { ok: !problems.length, problems, message: problems[0]?.message };
  }
  if (it.k === "edit") { // פנסים שכבר ב-Patch, אחרי השינוי: כולם או אף אחד
    const was = new Map(s.patch.fixtures); it.rows.forEach(f => s.patch.remove(f.fid));
    const problems = it.rows.flatMap(f => s.patch.add(f).problems); if (problems.length) s.patch.fixtures = was;
    return { ok: !problems.length, problems, message: problems[0]?.message };
  }
  if (it.k === "desk") { Object.assign(s.programmer, structuredClone(it.desk)); return { ok: true }; }
  throw new Error("פעולה לא מוכרת " + it.k);
}

const isBookCheck = text => /^(channel|range) /.test(text);
const DERIVED = /^(first|last|free) /; // בשלב "כתובת לבחירתך" אי אפשר לדרוש כתובת מסוימת

function quizFrom(lib, text) {
  const [kind, type, mode, n, a, b] = words(text), channels = lib.mode(type, mode).channels, c = channels[n - 1], model = `${lib.type(type).model} (${lib.type(type).class})`;
  if (kind === "channel") {
    const others = [...new Set(channels.map(x => x.attr).filter(x => x !== a && x !== "-" && !x.endsWith(" fine")))].slice(0, 3);
    return { type, mode, q: `${model}, Mode ${mode}: מה יושב בערוץ ${n}?`, ...shuffled(a, others) };
  }
  const right = c.ranges.find(r => a >= r[0] && a <= r[1])[2], others = [...new Set(c.ranges.map(r => r[2]).filter(l => l !== right && !l.includes(b)))].slice(0, 3);
  return { type, mode, q: `${model}: ערוץ ${n} (${c.attr}) על ${a}. מה קורה?`, ...shuffled(right, others) };
}
function shuffled(right, others) { const options = [right, ...others].sort(); return { options, answer: options.indexOf(right) }; }

const groupList = s => [...s.groups.values()].map(g => [g.id, g.fixtures]);
const patchRows = s => s.patch.ids().map(fid => { const f = s.patch.get(fid); return { fid, type: f.type, mode: f.mode, universe: f.universe, address: f.address }; });

/** האם הבדיקה הזו שייכת לשורה בדף התדריך. "active" לא שייכת לאף שורה: זה הניקוי שבסוף */
export function layerOf(text, { kind, from, to }) {
  const cue = text.match(/^(?:cue|ref|fade|written) ([\d.]+)/), fid = /^\d/.test(text) ? parseInt(text, 10) : null;
  return kind === "cue" ? !!cue && +cue[1] === from : kind === "fix" ? fid != null && fid >= from && fid <= to : kind === "now" && fid != null;
}
/** cueLook נותן מספרים, והבמה מצפה ל-{ v } */
export const asLook = look => Object.fromEntries(Object.entries(look).map(([fid, row]) => [fid, Object.fromEntries(Object.entries(row).map(([a, v]) => [a, { v }]))]));
/** מתי הבדיקה, ביחס לפעולה האחרונה שלפניה. "@12 =" אחרי "@10 Go+" הוא 2 שניות אחרי ה-Go */
const after = (check, act) => Math.max(0, (check.t || 0) - (act.t || 0));
const STEP = 0.001; // שתי פעולות אף פעם לא באותו זמן: מי שבא אחרון גובר

export class Session {
  /** clock: שעון בשניות. הבדיקות רצות בלי שעון, והמסך עם שעון אמיתי, כדי שיראו את ה-Fade */
  constructor(lib, rigs, stage, clock = () => 0) {
    this.clock = clock; this.lib = lib; this.rigs = rigs; this.stage = stage; this.block = stage.block; this.isPatch = this.block.kind === "patch";
    this.rig = rigs.rigs.find(r => r.id === this.block.rig); if (!this.rig) throw new Error(`${stage.id}: אין ריג ${this.block.rig}`);
    this.quiz = []; this.checkpoints = []; this.look = ""; this.solo = false; this.build(); this.restart();
  }
  restart() { this.show = newShow(this.lib, this.rigs, this.block); this.cp = 0; this.start = this.clock(); this.skip = 1; this.last = 0; this.lastGo = null; this.log = []; }
  now() { return Math.max(this.last, this.clock() - this.start + this.skip); }
  /** יש Fade שעוד רץ */
  moving() { const t = this.now(); return [...this.show.players.values()].some(p => p.until > t); }

  build() {
    const goal = newShow(this.lib, this.rigs, this.block);
    const given = new Set(groupList(goal).map(g => g[0]));
    let acts = [], checks = [], say = [], stored = new Set(), time = 0, first = null, who = null; /* הפנס הראשון, והבחירה הראשונה, בתחנה */ this.touched = []; // הפנסים שהפתרון בוחר, לפי הסדר
    const close = () => {
      // בדיקה לפני הפעולה הראשונה מתארת את המצב ההתחלתי. היא לא תחנה, ולא נדבקת לפעולה שאחריה (0.6, 14.12)
      if (!acts.length) { checks = []; return; }
      if (checks.length) {
        const last = acts.at(-1), wait = Math.max(...checks.map(k => after(k, last)));
        // שלב שמתקן קיו בלי להריץ אותו: המטרה היא איך הקיו ייראה, ולא במה חשוכה
        const about = checks.map(k => k.text.match(/^(?:cue|written|ref|fade) ([\d.]+)/)).find(Boolean), storedCue = acts.map(a => a.cmd?.match(/^Store Cue ([\d.]+)/)).findLast(Boolean);
        const cue = about && ![...goal.players].some(([id, p]) => p.on && id !== WORK_LIGHT) ? +(storedCue || about)[1] : null;
        this.checkpoints.push({
          checks, acts, wait, cue, who: who || [], view: cue == null ? null : asLook(goal.cueLook(cue)), fid: goal.programmer.selection.at(-1) ?? first ?? this.touched.at(-1) ?? null, say: say.join("\n") || this.checkpoints.at(-1)?.say || "", // תחנה בלי הוראה משלה ממשיכה את הקודמת
          // נקודה שאחרי בחירה בלבד אפשר לדלג עליה: מי שכתב "Fixture 101 At 50" בשורה אחת לא טעה
          skippable: last.k === "cmd" && parse(last.cmd, "ma3").type === "select",
          groups: [...goal.groups.values()].filter(g => stored.has(g.id)).map(g => [g.id, [...g.fixtures]]),
          look: this.isPatch ? null : goal.look(time + wait), patch: patchRows(goal)
        });
        acts = []; checks = []; say = []; first = null; who = null;
      }
    };
    for (const it of this.block.steps) {
      if (it.k === "check") {
        if (isBookCheck(it.text)) this.quiz.push(quizFrom(this.lib, it.text));
        else if (!(this.block.free && DERIVED.test(it.text))) checks.push(it);
        continue;
      }
      close();
      if (it.k === "say") { say.push(it.text); continue; }
      if (it.k === "look") { this.look = it.text; continue; } // אחרי הסיום: על מה להסתכל לפני שממשיכים
      if (it.expect || it.k === "reject" || it.k === "ask") continue; // ניסיון שאמור להידחות: לא חלק מהפתרון
      time = Math.max(it.t || 0, time + STEP);
      const r = apply(goal, this.rigs, it, time);
      if (!r.ok) throw new Error(`${this.stage.id}: ${r.message}`);
      first ??= goal.programmer.selection[0] ?? null; if (!who && goal.programmer.selection.length) who = [...goal.programmer.selection];
      if (!this.isPatch) this.touched = [...new Set([...this.touched, ...goal.programmer.selection])];
      if (it.k === "cmd" && r.ast.type === "store" && r.ast.what === "Group") stored.add(r.did.group);
      acts.push(it);
    }
    close();
    this.goal = goal; this.givenGroups = given;
    // שלב שרק מריץ קיוז לא בוחר אף פנס. הנושא הוא מי שבודקים
    if (!this.isPatch && !this.touched.length) this.touched = this.checkpoints.flatMap(c => c.checks).map(k => +k.text.match(/\b(\d{3})\b/)?.[1]).filter(f => goal.patch.get(f)).slice(0, 1);
    for (const c of this.checkpoints) c.fid ??= this.touched[0] ?? null;
  }
  /** בשלב Patch: הפנס שהפתרון נוגע בו ראשון. ב-1.6 זה ה-MAC Aura שמוסיפים, ולא ה-Sharpy שכבר בטבלה */
  get subject() {
    const a = this.isPatch && this.checkpoints[0]?.acts[0]; if (!a) return null;
    return a.k === "add" ? a.type : a.k === "remove" ? this.block.given.find(g => g.k === "add" && a.fid >= g.fid && a.fid < g.fid + g.count)?.type : null;
  }
  /** שורה לכל רצף של פנסים זהים שצריכים להיות ב-Patch בסוף. ready: כמה מהם כבר נכנסו נכון. step: המרחק בין הכתובות (לדף של 1.7) */
  get gear() {
    const rows = [], broken = new Set(this.show.patch.check().flatMap(p => [p.at, p.fid]));
    for (const w of this.checkpoints.at(-1).patch) {
      const f = this.show.patch.get(w.fid), placed = this.block.free || f && f.universe === w.universe && f.address === w.address;
      const ready = f && f.type === w.type && f.mode === w.mode && !broken.has(w.fid) && placed ? 1 : 0, last = rows.at(-1);
      if (last && last.type === w.type && last.mode === w.mode && last.to === w.fid - 1) { if (last.count === 1) last.step = w.address - last.address; last.to = w.fid; last.count++; last.ready += ready; }
      else rows.push({ type: w.type, mode: w.mode, channels: this.lib.mode(w.type, w.mode).footprint, from: w.fid, to: w.fid, count: 1, ready, universe: w.universe, address: w.address, step: 0 });
    }
    return rows;
  }
  /** דף הציוד של שלב שהכתובות בו לבחירתך */
  get kit() { return this.block.free ? this.gear : null; }
  /** סוגי הפנסים שהשלב עוסק בהם. ראשון: זה שהשאלה עליו */
  get types() {
    const all = this.isPatch ? [...this.block.given, ...this.block.steps].flatMap(x => x.k === "add" ? [x.type] : x.k === "rig" ? this.rigs.rigs.find(r => r.id === x.rig).positions.map(p => p.type) : []) : this.touched.map(f => this.goal.patch.get(f).type);
    return [...new Set([this.subject, ...all, ...this.quiz.map(q => q.type)].filter(Boolean))];
  }
  /** שאלה על פנס אחד, או על דף של פנס: אין טעם להראות את כל הריג */
  get single() { return this.isPatch || this.touched.length === 1; }

  /** "לבד": בודקים רק את התוצאה הסופית, בכל סדר. "בשלבים": תחנה אחרי תחנה. מחליפים באמצע, ומה שכבר במקום נספר */
  setSolo(on) {
    this.solo = on; if (this.done) return 0;
    this.cp = 0; if (on) return this.advance();
    // תחנה שמריצים בה קיו נחשבת גם אם כבר עברנו לקיו שאחריו. ניקוי שעוד לא נעשה לא מחזיר אחורה
    const passed = i => !this.diff(i, true).length, isGo = c => c.acts.some(a => /^Go/.test(a.cmd));
    while (!this.done && (passed(this.cp) || (isGo(this.current) && this.checkpoints.some((c, j) => j > this.cp && isGo(c) && passed(j))))) this.cp++;
    if (this.done) this.cp = this.checkpoints.length - 1;
    return this.cp + this.advance();
  }
  /** שורה בדף התדריך כבר במקום? fix: פנסים · group: קבוצה · cue: קיו שמור · now: מה שעל הבמה עכשיו */
  ready({ kind, from, to }) {
    const c = this.checkpoints.at(-1);
    if (kind === "group") return !this.groupDiff(c, from).length;
    const mine = c.checks.filter(k => layerOf(k.text, { kind, from, to }));
    return mine.length > 0 && !this.failing(c, mine).length;
  }
  failing(c, checks = c.checks) {
    const out = [];
    for (const k of checks) {
      try { this.isPatch ? checkPatch(this.show, ["=", ...words(k.text)]) : checkShow(this.show, k.text, this.at(after(k, c.acts.at(-1)))); }
      catch (e) { out.push(e.message); }
    }
    return out;
  }
  groupDiff(c, only = null) {
    const out = [];
    for (const [id, fids] of c.groups) {
      if (only != null && id !== only) continue;
      const g = this.show.groups.get(id);
      if (!g) out.push(`עוד לא שמרת Group ${id}`);
      else if (JSON.stringify(g.fixtures) !== JSON.stringify(fids)) out.push(`ב-Group ${id} לא אותם פנסים או לא באותו סדר`);
    }
    return out;
  }

  get index() { return this.solo && !this.done ? this.checkpoints.length - 1 : this.cp; }
  get current() { return this.checkpoints[this.index] || null; }
  get done() { return this.cp >= this.checkpoints.length; }
  /** מה עוד לא תואם בנקודה i. מערך ריק = עבר. loose: בלי לבדוק שה-Programmer נקי */
  diff(i = this.index, loose = false) {
    const c = this.checkpoints[i]; if (!c) return [];
    const s = this.show, out = [...this.failing(c, loose ? c.checks.filter(k => !/^active /.test(k.text)) : c.checks), ...this.groupDiff(c)];
    if (this.isPatch) out.push(...this.patchDiff(c.patch));
    // בסוף השלב, פנס שאף אחד לא ביקש לא אמור לדלוק
    else if (i === this.checkpoints.length - 1) {
      const now = s.look(this.at(c.wait)), extra = s.patch.ids().filter(f => now[f].Dimmer && now[f].Dimmer.v > c.look[f].Dimmer.v + 1);
      if (extra.length && !out.length) out.push(`דולקים יותר מדי: ${extra.join(", ")}`);
    }
    return out;
  }
  patchDiff(want) {
    const s = this.show, out = [], fids = new Set(want.map(w => w.fid));
    for (const w of want) {
      const f = s.patch.get(w.fid);
      if (!f) out.push(`חסר Fixture ${w.fid}`);
      else if (f.type !== w.type || f.mode !== w.mode) out.push(`Fixture ${w.fid}: לא אותו סוג או Mode`);
      else if (!this.block.free && (f.universe !== w.universe || f.address !== w.address)) out.push(`Fixture ${w.fid} לא בכתובת הנכונה`);
    }
    const extra = s.patch.ids().filter(f => !fids.has(f));
    if (extra.length) out.push(`פנסים מיותרים: ${extra.join(", ")}`);
    if (this.block.free) { out.push(...s.patch.check().map(p => p.message)); if (want.every(w => w.universe === 1) && s.patch.ids().some(f => s.patch.get(f).universe !== 1)) out.push("הכול צריך להיות ב-Universe 1"); }
    return out;
  }
  /** הזמן שבו בודקים: כמה שניות אחרי ה-Go האחרון, או עכשיו */
  at(wait) { return wait && this.lastGo != null ? this.lastGo + wait : this.last; }
  /** אחרי כל פעולה: מתקדם כל עוד הנקודה הנוכחית עוברת */
  advance() {
    const from = this.cp;
    if (this.solo) { if (!this.done && !this.diff().length) this.cp = this.checkpoints.length; return this.cp - from; }
    for (;;) {
      if (this.done) break;
      if (!this.diff(this.cp).length) this.cp++;
      else if (this.current.skippable && this.cp + 1 < this.checkpoints.length && !this.diff(this.cp + 1).length) this.cp += 2;
      else break;
    }
    return this.cp - from;
  }
  /** שלב שדף הציוד שלו כולל כתובות (1.7): הפנסים כבר מכוונים אליהן, ולכן כתובת אחרת לא נכנסת (אוריה, 31.12). מחזיר את ההודעה, או null.
      בשורה שהכתובת שלה "?" לא מגלים אותה: זה התרגיל */
  mistuned(item) {
    const table = this.isPatch && !this.block.free && this.stage.brief.match(/^\|.*(?:\n\|.*)*/m)?.[0]; if (!table) return null;
    const hidden = new Set(table.split("\n").map(l => l.split("|").map(c => c.trim())).filter(c => c[5] === "?").map(c => +c[4]));
    const rows = item.k === "edit" ? item.rows : item.k === "add" ? Array.from({ length: item.count }, (_, i) => ({ fid: item.fid + i, type: item.type, universe: item.universe, address: item.address + i * (item.step || this.lib.mode(item.type, item.mode).footprint) })) : [];
    for (const f of rows) {
      const want = this.checkpoints.at(-1).patch.find(w => w.fid === f.fid && w.type === f.type);
      if (!want || want.universe === f.universe && want.address === f.address) continue;
      const row = this.gear.find(g => f.fid >= g.from && f.fid <= g.to), name = shortName(this.lib.type(f.type));
      if (hidden.has(row.from)) return `${name} ${f.fid} עצמו לא מכוון ל-${addr(f.universe, f.address)}. בדף כתוב "לחשב": מחשבים אותה מהשורה שמעליו.`;
      const gap = f.fid > row.from && row.step > row.channels ? ` בדף יש רווח: Address step ${row.step}.` : "";
      return `${name} ${f.fid} עצמו מכוון ל-${addr(want.universe, want.address)}, ולא ל-${addr(f.universe, f.address)}.${gap}`;
    }
    return null;
  }
  act(item) {
    const wrong = this.mistuned(item); if (wrong) return { ok: false, message: wrong, problems: [{ code: "dialed" }] };
    const t = this.now() + STEP, r = apply(this.show, this.rigs, item, t);
    if (r.ok) { this.last = t; this.log.push({ ...item, t }); if (["go", "goto"].includes(r.ast?.type)) this.lastGo = t; r.advanced = this.advance(); }
    return r;
  }
  exec(cmd, choice) { return this.act({ k: "cmd", cmd, choice }); }
  /** מחזיר את ה-Programmer למה שהיה, בלי לבדוק אם התחנה עברה */
  putBack(desk) { const item = { k: "desk", desk, t: this.now() }; apply(this.show, this.rigs, item); this.log.push(item); }
  /** אמצע השלב, לשמירה: כל מה ששינה את המופע, עם הזמן שלו, ואיפה עומדים. כל שינוי במופע חייב לעבור דרך act או putBack, אחרת הוא לא יחזור */
  save() { const { log, cp, solo, last, lastGo } = this; return { log, cp, solo, last, lastGo }; }
  /** מריץ את הרשימה מחדש. המנוע דטרמיניסטי, ולכן מגיעים לאותו מופע בדיוק. Fade שרץ כשעצרנו כבר נגמר */
  resume({ log, cp, solo, last, lastGo }) {
    this.restart(); for (const it of log) { const r = apply(this.show, this.rigs, it); if (!r.ok) throw new Error(`${this.stage.id}: ${r.message}`); }
    Object.assign(this, { log, cp, solo, last, lastGo }); this.skip = last + 60;
  }
  /** מריץ את הפתרון עד הסוף: לשלב שכבר נענה, כשחוזרים אליו אחרי שהאפליקציה נסגרה */
  solve() { this.restart(); for (const c of this.checkpoints) for (const a of c.acts) { const r = this.act({ ...a }); if (!r.ok) throw new Error(`${this.stage.id}: ${r.message}`); this.skip += 60; } }
  /** הפתרון של הנקודה הנוכחית, ומה שכבר בוצע ממנו לא מסומן: רק טקסט לרמז */
  hint() { const c = this.solo && !this.done ? this.checkpoints.find((c, i) => this.diff(i, true).length) || { acts: [{ k: "cmd", cmd: "ClearAll" }] } : this.current; return (c?.acts || []).flatMap(a => a.k === "rig" ? this.rigs.rigs.find(r => r.id === a.rig).positions.map(p => describe({ ...p, k: "add", step: p.spacing })) : describe(a)); }
}

export function describe(it) {
  if (it.k === "cmd") return it.cmd;
  if (it.k === "master") return `פיידר של Group ${it.id} ל-${it.value}%`;
  if (it.k === "fader") return `לשונית Cues: הפיידר של Sequence ${it.id} ל-${it.value}%`;
  if (it.k === "invert") return `Patch: Invert ${it.axis} ל-Fixture ${it.fid}`;
  if (it.k === "remove") return `Patch: למחוק את Fixture ${it.fid}`;
  if (it.k === "add") return `Patch: Fixture ${it.fid}${it.count > 1 ? ` (Amount ${it.count})` : ""}, ${it.mode}, ${addr(it.universe, it.address)}${it.step ? `, Address step ${it.step}` : ""}`;
  return it.k;
}
