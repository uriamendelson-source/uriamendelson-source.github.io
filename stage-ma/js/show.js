// Show: קובץ המופע. מחבר Patch, Programmer, Groups, Presets, Sequences ו-Executors, ומבצע פקודות.
import { FEATURE_GROUPS, clampTo, findAttrs, toDmx } from "./fixtures.js";
import { Patch, UNIVERSE } from "./patch.js";
import { Programmer } from "./programmer.js";
import { Sequence } from "./sequence.js";
import { Player } from "./playback.js";
import { LANG } from "./lang.js";
import { CommandError, parse } from "./parser.js";
import { format } from "./format.js";

// ה-Pools שברירת המחדל שלהם Universal. השאר Selective: Gobo, Beam ו-Focus הם הנחה שלנו.
const UNIVERSAL_POOLS = [1, 4];
/** אור עבודה: Sequence 99 שרץ ברקע בשלבים שבהם צריך לראות את הפנסים. נכבה לבד כשמריצים קיו, ולא מופיע בלשונית Cues */
export const WORK_LIGHT = 99;
const stop = (code, message) => { throw new CommandError(code, message); };

export class Show {
  constructor(library, { dialect = "ma3" } = {}) {
    this.lib = library; this.dialect = dialect; this.defaultObject = LANG[dialect].defaultObject; this.patch = new Patch(library); this.programmer = new Programmer();
    this.groups = new Map(); this.presets = new Map(); this.sequences = new Map(); this.players = new Map(); this.executors = new Map();
    this.env = { num: (val, fid, attr) => this.num(val, fid, attr), home: (fid, attr) => this.home(fid, attr) };
    this.addSequence(1, "Main"); this.selectedSequence = 1; this.assign(LANG[dialect].mainExecutor, 1);
  }
  get L() { return LANG[this.dialect]; }
  addSequence(id, name) { const s = new Sequence(id, name); this.sequences.set(id, s); this.players.set(id, new Player(s, this.env)); return s; }
  assign(executor, seq) { this.executors.set(String(executor), seq); }

  /* ---------- ערכים ---------- */
  attr(fid, attr) { const f = this.patch.get(+fid); return f && this.patch.mode(f).byName[attr]; }
  home(fid, attr) { return this.attr(fid, attr)?.home ?? 0; }
  /** הערך המספרי של val. Preset נקרא עכשיו, ולא כשנשמר: לכן שינוי ב-Preset מעדכן את כל הקיוז. */
  num(val, fid, attr) {
    if (!val || val.release) return undefined;
    return val.preset ? this.presetValue(this.presets.get(val.preset), fid, attr) : val.v;
  }
  /** Selective: רק לפנסים שנשמרו בו. Universal: לכל פנס שיש לו את התכונה. */
  presetValue(p, fid, attr) { const a = p && this.attr(fid, attr); return a ? p.data[fid]?.[attr] ?? p.uni[this.uniKey(fid, a)] : undefined; }
  /** תאים של אותו פנס ("Color R [2/4]") חולקים ערך. טבעת נפרדת ("Color R (Aura)") היא תכונה משלה. אותו כלל כמו findAttrs. */
  uniKey(fid, a) { return this.attr(fid, a.base) ? a.attr : a.base; }
  /** [התכונה, הערך] של כל מה שה-Preset נותן לפנס */
  presetFor(p, fid) { return this.patch.mode(this.patch.get(fid)).attrs.map(a => [a.attr, this.presetValue(p, fid, a.attr)]).filter(x => x[1] !== undefined); }

  /** מה יוצא לבמה בזמן t: { fid: { attr: { v, src: "home" | "cue" | "programmer", seq?, cue? } } } */
  look(t = 0, { programmer = true } = {}) {
    const out = {};
    for (const fid of this.patch.ids()) {
      const row = out[fid] = {}, master = this.masterOf(fid);
      for (const a of this.patch.mode(this.patch.get(fid)).attrs) {
        let best = null; // LTP: הרשימה שהזיזה את התכונה אחרונה גוברת. HTP לדימרים יגיע ביחידה 10.
        for (const [seq, p] of this.players) {
          const v = p.at(fid, a.attr, t); if (v === undefined) continue;
          const { t0, cue } = p.tracks[fid][a.attr];
          if (!best || t0 >= best.t0) best = { v: a.base === "Dimmer" ? v * p.fader / 100 : v, t0, seq, cue };
        }
        let cell = best ? { v: best.v, src: "cue", seq: best.seq, cue: best.cue } : { v: a.home, src: "home" };
        const e = programmer && this.programmer.values[fid]?.[a.attr];
        if (e && (this.L.programmerFirst || !best || best.t0 <= e.t)) cell = { v: this.num(e.val, fid, a.attr) ?? a.home, src: "programmer" };
        if (a.base === "Dimmer") cell.v *= master;
        row[a.attr] = cell;
      }
    }
    return out;
  }
  masterOf(fid) { let m = 1; for (const g of this.groups.values()) if (g.master < 100 && g.fixtures.includes(fid)) m *= g.master / 100; return m; }
  /** איך קיו נראה, בלי להריץ אותו: לבדיקת שלב מול המטרה */
  cueLook(no, seq = this.selectedSequence) {
    const state = this.sequences.get(seq).resolve(no), out = {};
    for (const fid of this.patch.ids()) {
      out[fid] = {};
      for (const a of this.patch.mode(this.patch.get(fid)).attrs) out[fid][a.attr] = this.num(state[fid]?.[a.attr]?.val, fid, a.attr) ?? a.home;
    }
    return out;
  }
  /** 512 בתים לכל Universe, כמו בכבל */
  dmx(t = 0) {
    const look = this.look(t), out = new Map();
    for (const fid of this.patch.ids()) {
      const f = this.patch.get(fid), mode = this.patch.mode(f);
      if (!out.has(f.universe)) out.set(f.universe, new Uint8Array(UNIVERSE));
      const buf = out.get(f.universe), start = f.address - 1, scale = mode.virtualDimmer ? look[fid].Dimmer.v / 100 : 1;
      for (const a of mode.attrs) {
        if (a.coarse == null) continue;
        let v = look[fid][a.attr].v;
        if ((a.base === "Pan" && f.invertPan) || (a.base === "Tilt" && f.invertTilt)) v = -v;
        if (scale !== 1 && a.base.startsWith("Color ")) v *= scale;
        const n = toDmx(a.base, v, a.fine != null);
        buf[start + a.coarse] = a.fine != null ? n >> 8 : n;
        if (a.fine != null) buf[start + a.fine] = n & 255;
      }
    }
    return out;
  }

  /* ---------- פקודות ---------- */
  /** מבצע שורה. t = הזמן בשניות. choice = תשובה לשאלה ש-Store החזיר ("Merge", "Overwrite", "Create Second Cue", "Selective", "Universal").
      מחזיר { ok: true, command, did } או { ok: false, ask } או { ok: false, error }. כשזה לא ok, שום דבר לא השתנה. */
  exec(line, { t = 0, choice = null } = {}) {
    try {
      const ast = typeof line === "string" ? parse(line, this.dialect, this.defaultObject) : line, command = format(ast, this.dialect);
      const did = this[ast.type](ast, t, choice);
      return did.ask ? { ok: false, ast, command, ask: did.ask } : { ok: true, ast, command, did };
    } catch (e) {
      if (!(e instanceof CommandError)) throw e;
      return { ok: false, error: { code: e.code, message: e.message, pos: e.pos } };
    }
  }

  /** רשימה מהמפענח -> מספרי Fixture, לפי סדר הבחירה */
  fixturesOf(list) {
    let out = [];
    for (const term of list.terms) {
      const ids = term.obj === "Group" ? this.idsOfGroups(term) : this.idsOfFixtures(term);
      out = term.op === "-" ? out.filter(f => !ids.includes(f)) : [...new Set([...out, ...ids])];
    }
    return out;
  }
  idsOfGroups({ name, from, to }) {
    const hit = [...this.groups.values()].filter(g => name != null ? g.name === name : g.id >= (from ?? 0) && g.id <= (to ?? Infinity)).sort((a, b) => a.id - b.id);
    if (!hit.length) stop("no-group", `אין Group ${name ?? from}`);
    return hit.flatMap(g => g.fixtures);
  }
  idsOfFixtures({ obj, name, from, to }) {
    const key = obj === "Channel" ? "cid" : "fid", lo = from ?? -Infinity, hi = to ?? Infinity;
    const hit = [...this.patch.fixtures.values()].filter(f => f[key] != null && (name != null ? f.name === name : f[key] >= Math.min(lo, hi) && f[key] <= Math.max(lo, hi))).sort((a, b) => a[key] - b[key]);
    if (!hit.length) stop("no-fixture", obj === "Channel" ? (this.defaultObject === "Channel" ? "אין פנס עם Channel ID כזה: ברירת המחדל היא [Channel]. כותבים Fixture לפני המספר" : "אין פנס עם Channel ID כזה. כותבים Fixture לפני המספר") : `אין ב-Patch פנס ${name ?? from}`);
    if (hi < lo) hit.reverse(); // Fixture 106 Thru 101: אותם פנסים, בסדר הפוך
    return hit.map(f => f.fid);
  }
  selected() { const s = this.programmer.selection; if (!s.length) stop("no-selection", "לא נבחרו פנסים. קודם בוחרים Fixture או Group"); return s; }
  selection() { return { selection: [...this.programmer.selection] }; }
  default(a) { this.defaultObject = a.obj; return { obj: a.obj }; }

  select(a) { this.programmer.select(this.fixturesOf(a), { lead: a.lead }); return this.selection(); }
  at(a, t) {
    const fids = a.list ? this.fixturesOf(a.list) : this.selected(), writes = [], times = {};
    if (a.fade != null) times.fade = a.fade;
    if (a.delay != null) times.delay = a.delay;
    if (a.value.kind === "preset") {
      const p = this.presets.get(a.value.preset); if (!p) stop("no-preset", `אין Preset ${a.value.preset}`);
      for (const fid of fids) for (const [attr] of this.presetFor(p, fid)) writes.push([fid, attr, { preset: p.id }]);
      if (!writes.length) stop("preset-empty", `ב-Preset ${p.id} אין ערכים לפנסים האלה`);
    } else {
      const now = a.value.kind === "rel" ? this.look(t) : null;
      fids.forEach((fid, i) => {
        for (const x of findAttrs(this.patch.mode(this.patch.get(fid)), a.attribute || "Dimmer")) {
          const v = now ? now[fid][x.attr].v + a.value.by : spread(a.value.values, i, fids.length, x.base);
          writes.push([fid, x.attr, { v: clampTo(x.base, v) }]);
        }
      });
      if (!writes.length) stop("no-attribute", `לפנסים האלה אין ${a.attribute || "Dimmer"}`);
    }
    if (a.list) this.programmer.select(fids, { replace: true });
    for (const [fid, attr, val] of writes) this.programmer.set(fid, attr, val, t, times);
    return { fixtures: [...fids], writes: writes.length };
  }
  time(a) {
    const hit = this.selected().flatMap(fid => Object.values(this.programmer.values[fid] || {})).filter(e => e.active);
    if (!hit.length) stop("no-values", "אין ערכים פעילים לתת להם זמן");
    for (const e of hit) { if (a.fade != null) e.fade = a.fade; if (a.delay != null) e.delay = a.delay; }
    return { values: hit.length };
  }
  clear(a) {
    const p = this.programmer;
    if (a.level === "Clear") return { level: p.clear() };
    ({ ClearSelection: () => p.clearSelection(), ClearActive: () => p.clearActive(), ClearAll: () => p.clearAll() })[a.level]();
    return { level: a.level };
  }
  preset(a, t) {
    const p = this.presets.get(a.preset); if (!p) stop("no-preset", `אין Preset ${a.preset}`);
    if (this.L.presetAlone === "apply" && this.programmer.selection.length) return this.at({ list: null, attribute: null, value: { kind: "preset", preset: a.preset } }, t);
    this.programmer.select(this.patch.ids().filter(fid => this.presetFor(p, fid).length)); return this.selection();
  }
  release(a, t) {
    const fids = a.list ? this.fixturesOf(a.list) : this.selected(), writes = [];
    for (const fid of fids) { const m = this.patch.mode(this.patch.get(fid)); for (const x of a.attribute ? findAttrs(m, a.attribute) : m.attrs) writes.push([fid, x.attr]); }
    if (!writes.length) stop("no-attribute", `לפנסים האלה אין ${a.attribute}`);
    for (const [fid, attr] of writes) this.programmer.set(fid, attr, { release: true }, t);
    return { fixtures: [...fids], writes: writes.length };
  }

  /* ---------- Sequence ו-Executor ---------- */
  seqId(target) {
    if (!target) return this.selectedSequence;
    const id = target.obj === "Executor" ? this.executors.get(String(target.id)) : target.id;
    if (!this.sequences.has(id)) stop("no-" + target.obj.toLowerCase(), target.obj === "Executor" ? `ל-Executor ${target.id} לא מוצמדת רשימה` : `אין Sequence ${target.id}`);
    return id;
  }
  /** [הרשימה, המספר שלה], אחרי שווידאנו שהקיו קיים */
  cueOf(a) { const id = this.seqId(a.target), s = this.sequences.get(id); if (!s.cue(a.cue)) stop("no-cue", `אין Cue ${a.cue} ב-Sequence ${id}`); return [s, id]; }
  selectObject(a) { this.selectedSequence = this.seqId(a.target); return { sequence: this.selectedSequence }; }
  // Executor 201 או Sequence 1 לבדם: ב-MA3 בוחרים את הרשימה, וב-MA2 את הפנסים שבה
  object(a) {
    if (this.dialect === "ma3") return this.selectObject(a);
    const fids = this.sequences.get(this.seqId(a.target)).cues.flatMap(c => Object.keys(c.data).map(Number));
    this.programmer.select([...new Set(fids)]); return this.selection();
  }
  selectFrom(a) { const [s] = this.cueOf(a); this.programmer.select(Object.keys(s.cue(a.cue).data).map(Number)); return this.selection(); }
  go(a, t) {
    const id = this.seqId(a.target), cue = this.players.get(id).go(t);
    if (!cue) stop("empty-sequence", `ב-Sequence ${id} אין קיוז. קודם Store`);
    if (id !== WORK_LIGHT) this.players.get(WORK_LIGHT)?.off();
    return { sequence: id, cue: cue.no };
  }
  goto(a, t) { const [, id] = this.cueOf(a); this.players.get(id).goto(a.cue, t, a.fade); if (id !== WORK_LIGHT) this.players.get(WORK_LIGHT)?.off(); return { sequence: id, cue: a.cue }; }
  off(a) {
    if (a.target) { const id = this.seqId(a.target); this.players.get(id).off(); return { sequence: id }; }
    const fids = this.fixturesOf(a.list); this.programmer.knockOut(fids); return { fixtures: fids };
  }
  block(a) { const [s] = this.cueOf(a); return { values: s.block(a.cue) }; }
  unblock(a) { const [s] = this.cueOf(a); return { values: s.unblock(a.cue) }; }

  /* ---------- Store ---------- */
  store(a, t, choice) {
    const how = choice || a.options.find(o => o === "Merge" || o === "Overwrite");
    if (a.what === "Group") return this.storeGroup(a, how);
    if (a.what === "Preset") return this.storePreset(a, how);
    const id = a.target?.obj === "Sequence" ? a.target.id : this.seqId(a.target), seq = this.sequences.get(id);
    let no = a.id, mode = how;
    if (no == null) {
      const last = seq?.cues.at(-1);
      if (!last) no = 1;
      else if (how === "Create Second Cue") { no = Math.floor(last.no) + 1; mode = null; }
      else if (how) no = this.players.get(id).current ?? last.no;
      else return { ask: { kind: "cue-number", message: "הרשימה לא ריקה. איפה לשמור?", options: ["Merge", "Overwrite", "Create Second Cue"] } };
    }
    if (!(no > 0)) stop("bad-cue", "מספר קיו מתחיל מ-0.001");
    if (seq?.cue(no) && !mode) return { ask: { kind: "cue-exists", message: `Cue ${no} כבר קיים`, options: ["Overwrite", "Merge"] } };
    const data = this.programmer.active();
    (seq || this.addSequence(id, "")).store(no, data, { mode: (mode || "merge").toLowerCase(), cueOnly: a.options.includes("CueOnly"), name: a.name, fade: a.fade, delay: a.delay });
    return { sequence: id, cue: no, values: Object.values(data).reduce((n, x) => n + Object.keys(x).length, 0) }; // 0 = קיו ריק. גם ב-MA זה מותר
  }
  storeGroup(a, how) {
    const fids = [...this.selected()];
    let id = a.id; if (id == null) { id = 1; while (this.groups.has(id)) id++; }
    const old = this.groups.get(id);
    if (old && !how) return { ask: { kind: "group-exists", message: `Group ${id} כבר קיים`, options: ["Overwrite", "Merge"] } };
    const fixtures = old && how === "Merge" ? [...new Set([...old.fixtures, ...fids])] : fids;
    this.groups.set(id, { id, name: a.name ?? old?.name ?? "", fixtures, master: old?.master ?? 100 });
    return { group: id, fixtures };
  }
  /** לפי המדריך: Dimmer וצבע נשמרים Universal, ו-Position נשמר Selective. אחרי השמירה הערכים ב-Programmer הם הפניה, ולא פעילים. */
  storePreset(a, how) {
    const fg = +a.id.split(".")[0], old = this.presets.get(a.id), data = {}, uni = {}; let n = 0, differ = false;
    if (!FEATURE_GROUPS[fg]) stop("preset-type", `אין סוג Preset ${fg}. יש 1 עד 7: ${Object.values(FEATURE_GROUPS).join(", ")}`);
    const active = this.programmer.active((fid, attr) => this.attr(fid, attr)?.fg === fg), stored = [];
    for (const fid in active) for (const attr in active[fid]) {
      const v = this.num(active[fid][attr].val, fid, attr), key = this.uniKey(fid, this.attr(fid, attr));
      if (v === undefined) continue;
      (data[fid] ||= {})[attr] = v; stored.push([fid, attr]); n++;
      if (key in uni) differ ||= uni[key] !== v; else uni[key] = v;
    }
    if (!n) stop("no-values", `אין ב-Programmer ערכים פעילים של ${FEATURE_GROUPS[fg]}`);
    const asked = ["Selective", "Universal"].includes(how) ? how : null;
    if (old && !how) return { ask: { kind: "preset-exists", message: `Preset ${a.id} כבר קיים`, options: ["Overwrite", "Merge"] } };
    const mode = asked || old?.mode || (UNIVERSAL_POOLS.includes(fg) ? "Universal" : "Selective");
    if (mode === "Universal" && differ && !asked) return { ask: { kind: "preset-mode", message: "לא כל הפנסים באותו ערך. Universal ישמור רק את הראשון", options: ["Selective", "Universal"] } };
    const p = { id: a.id, name: a.name ?? old?.name ?? "", mode, data: mode === "Selective" ? data : {}, uni: mode === "Universal" ? uni : {} };
    if (old && how === "Merge") {
      p.uni = { ...old.uni, ...p.uni };
      for (const fid in old.data) p.data[fid] = { ...old.data[fid], ...p.data[fid] };
    }
    this.presets.set(a.id, p);
    this.programmer.toPreset(stored, a.id);
    return { preset: a.id, values: n, mode };
  }
}

// At 0 Thru 100 על שישה פנסים: 0, 20, 40, 60, 80, 100, לפי סדר הבחירה
function spread(values, i, n, base) {
  const nums = values.map(v => v === "full" ? clampTo(base, Infinity) : v === "zero" ? 0 : v);
  if (nums.length === 1 || n === 1) return nums[0];
  const at = i / (n - 1) * (nums.length - 1), k = Math.min(Math.floor(at), nums.length - 2);
  return nums[k] + (nums[k + 1] - nums[k]) * (at - k);
}

/** משווה שני מראות (מ-cueLook) ומחזיר מה לא תואם: [{ fid, attr, want, got }] */
export function compareLooks(want, got, tolerance = 1) {
  const out = [];
  for (const fid in want) for (const attr in want[fid]) {
    const a = want[fid][attr], b = got[fid]?.[attr];
    if (b === undefined || Math.abs(a - b) > tolerance) out.push({ fid: +fid, attr, want: a, got: b });
  }
  return out;
}
