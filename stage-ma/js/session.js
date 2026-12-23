// Session: שלב אחד, בלי מסך. בונה מצב התחלתי, מריץ את הפתרון כדי לדעת מה המטרה,
// ובודק אחרי כל פעולה אילו נקודות ביקורת (checkpoints) כבר עברו.
import { Show } from "./show.js";
import { parse } from "./parser.js";
import { checkShow, checkPatch, words } from "./checks.js";

export function newShow(lib, rigs, block, dialect = "ma3") {
  const s = new Show(lib, { dialect });
  if (block.kind === "ma") {
    const rig = rigs.rigs.find(r => r.id === block.rig);
    if (s.patch.loadRig(rig).length) throw new Error("הריג לא נקי");
  }
  for (const it of block.given) {
    const r = apply(s, rigs, it);
    if (!r.ok) throw new Error(`מצב התחלתי: ${r.message}`);
  }
  if (block.kind === "ma") s.programmer.clearAll();
  return s;
}

/** פעולה אחת מהפתרון או מהמסך. מחזיר { ok, message?, problems?, ask? } */
export function apply(s, rigs, it) {
  if (it.k === "cmd") {
    const r = s.exec(it.cmd, { t: it.t || 0, choice: it.choice });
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
  throw new Error("פעולה לא מוכרת " + it.k);
}

const isBookCheck = text => /^(channel|range) /.test(text);
const DERIVED = /^(first|last|free) /; // בשלב "כתובת לבחירתך" אי אפשר לדרוש כתובת מסוימת

function quizFrom(lib, text) {
  const [kind, type, mode, n, a, b] = words(text), channels = lib.mode(type, mode).channels, c = channels[n - 1], model = lib.type(type).model;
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

export class Session {
  constructor(lib, rigs, stage) {
    this.lib = lib; this.rigs = rigs; this.stage = stage; this.block = stage.block; this.isPatch = this.block.kind === "patch";
    this.rig = rigs.rigs.find(r => r.id === this.block.rig); if (!this.rig) throw new Error(`${stage.id}: אין ריג ${this.block.rig}`);
    this.quiz = []; this.checkpoints = []; this.look = ""; this.build(); this.restart();
  }
  restart() { this.show = newShow(this.lib, this.rigs, this.block); this.cp = 0; }

  build() {
    const goal = newShow(this.lib, this.rigs, this.block);
    const given = new Set(groupList(goal).map(g => g[0]));
    let acts = [], checks = [], say = [], stored = new Set();
    const close = () => {
      // בדיקה לפני הפעולה הראשונה מתארת את המצב ההתחלתי. היא לא תחנה, ולא נדבקת לפעולה שאחריה (0.6, 14.12)
      if (!acts.length) { checks = []; return; }
      if (checks.length) {
        const last = acts.at(-1);
        this.checkpoints.push({
          checks, acts, say: say.join("\n") || this.checkpoints.at(-1)?.say || "", // תחנה בלי הוראה משלה ממשיכה את הקודמת
          // נקודה שאחרי בחירה בלבד אפשר לדלג עליה: מי שכתב "Fixture 101 At 50" בשורה אחת לא טעה
          skippable: last.k === "cmd" && parse(last.cmd, "ma3").type === "select",
          groups: [...goal.groups.values()].filter(g => stored.has(g.id)).map(g => [g.id, [...g.fixtures]]),
          look: this.isPatch ? null : goal.look(0), patch: patchRows(goal)
        });
        acts = []; checks = []; say = [];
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
      const r = apply(goal, this.rigs, it);
      if (!r.ok) throw new Error(`${this.stage.id}: ${r.message}`);
      if (it.k === "cmd" && r.ast.type === "store" && r.ast.what === "Group") stored.add(r.did.group);
      acts.push(it);
    }
    close();
    this.goal = goal; this.givenGroups = given;
  }

  get current() { return this.checkpoints[this.cp] || null; }
  get done() { return this.cp >= this.checkpoints.length; }
  /** מה עוד לא תואם בנקודה i. מערך ריק = עבר */
  diff(i = this.cp) {
    const c = this.checkpoints[i], out = [];
    if (!c) return out;
    const s = this.show;
    for (const k of c.checks) {
      try { this.isPatch ? checkPatch(s, ["=", ...words(k.text)]) : checkShow(s, k.text, k.t || 0); }
      catch (e) { out.push(e.message); }
    }
    for (const [id, fids] of c.groups) {
      const g = s.groups.get(id);
      if (!g) out.push(`עוד לא שמרת Group ${id}`);
      else if (JSON.stringify(g.fixtures) !== JSON.stringify(fids)) out.push(`ב-Group ${id} לא אותם פנסים או לא באותו סדר`);
    }
    if (this.isPatch) out.push(...this.patchDiff(c.patch));
    // בסוף השלב, פנס שאף אחד לא ביקש לא אמור לדלוק
    else if (i === this.checkpoints.length - 1) {
      const now = s.look(0), extra = s.patch.ids().filter(f => now[f].Dimmer && now[f].Dimmer.v > c.look[f].Dimmer.v + 1);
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
  /** אחרי כל פעולה: מתקדם כל עוד הנקודה הנוכחית עוברת */
  advance() {
    const from = this.cp;
    for (;;) {
      if (this.done) break;
      if (!this.diff(this.cp).length) this.cp++;
      else if (this.current.skippable && this.cp + 1 < this.checkpoints.length && !this.diff(this.cp + 1).length) this.cp += 2;
      else break;
    }
    return this.cp - from;
  }
  act(item) { const r = apply(this.show, this.rigs, item); if (r.ok) r.advanced = this.advance(); return r; }
  exec(cmd, choice) { return this.act({ k: "cmd", cmd, choice }); }
  /** מריץ את הפתרון עד הסוף: לשלב שכבר נענה, כשחוזרים אליו אחרי שהאפליקציה נסגרה */
  solve() { this.restart(); for (const c of this.checkpoints) for (const a of c.acts) { const r = this.act({ ...a }); if (!r.ok) throw new Error(`${this.stage.id}: ${r.message}`); } }
  /** הפתרון של הנקודה הנוכחית, ומה שכבר בוצע ממנו לא מסומן: רק טקסט לרמז */
  hint() { return (this.current?.acts || []).map(describe); }
}

export function describe(it) {
  if (it.k === "cmd") return it.cmd;
  if (it.k === "master") return `פיידר של Group ${it.id} ל-${it.value}%`;
  if (it.k === "invert") return `Patch: Invert ${it.axis} ל-Fixture ${it.fid}`;
  if (it.k === "remove") return `Patch: למחוק את Fixture ${it.fid}`;
  if (it.k === "rig") return "Patch: כל הציוד, לפי הרשימה";
  if (it.k === "add") return `Patch: Fixture ${it.fid}${it.count > 1 ? ` (Amount ${it.count})` : ""}, ${it.mode}, ${it.universe}.${String(it.address).padStart(3, "0")}`;
  return it.k;
}
