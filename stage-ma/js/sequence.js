// Sequence: רשימת קיוז. כל קיו שומר רק מה שנכתב בו, והשאר זולג קדימה (Tracking).
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export class Sequence {
  constructor(id, name = "") { this.id = id; this.name = name; this.cues = []; }
  cue(no) { return this.cues.find(c => c.no === no); }
  after(no) { return this.cues.find(c => c.no > no); }

  /** המצב המלא בקיו: { fid: { attr: { val, cue, hard, fade?, delay? } } }. hard = נכתב בקיו הזה, אחרת הגיע ב-Tracking. */
  resolve(no) {
    const state = {};
    for (const c of this.cues) {
      if (c.no > no) break;
      for (const fid in c.data) for (const attr in c.data[fid]) {
        const e = c.data[fid][attr];
        if (e.val.release) { if (state[fid]) delete state[fid][attr]; }
        else (state[fid] ||= {})[attr] = { ...e, cue: c.no, hard: c.no === no };
      }
    }
    return state;
  }

  store(no, data, { mode = "merge", cueOnly = false, name, fade, delay } = {}) {
    const next = cueOnly ? this.after(no) : null, before = next && this.resolve(next.no);
    let cue = this.cue(no);
    if (!cue) { cue = { no, name: "", fade: null, delay: 0, data: {} }; this.cues.push(cue); this.cues.sort((a, b) => a.no - b.no); }
    if (mode === "overwrite") cue.data = {};
    for (const fid in data) Object.assign(cue.data[fid] ||= {}, structuredClone(data[fid]));
    if (name != null) cue.name = name;
    if (fade != null) cue.fade = fade;
    if (delay != null) cue.delay = delay;
    if (next) this.restore(next, before);
    return cue;
  }
  /** Cue Only: כותב בקיו הבא את מה שצריך כדי שייראה בדיוק כמו קודם */
  restore(cue, before) {
    const now = this.resolve(cue.no);
    for (const fid of new Set([...Object.keys(before), ...Object.keys(now)])) for (const attr of new Set([...Object.keys(before[fid] || {}), ...Object.keys(now[fid] || {})])) {
      const was = before[fid]?.[attr], is = now[fid]?.[attr];
      if (!same(was?.val, is?.val)) (cue.data[fid] ||= {})[attr] = { val: was ? was.val : { release: true } };
    }
  }
  /** Block: הופך ערכים שהגיעו ב-Tracking לערכים כתובים, כדי ששינוי בקיו קודם לא יזלוג לכאן */
  block(no) {
    const state = this.resolve(no), cue = this.cue(no); let n = 0;
    for (const fid in state) for (const attr in state[fid]) if (!state[fid][attr].hard) { (cue.data[fid] ||= {})[attr] = { val: state[fid][attr].val }; n++; }
    return n;
  }
  /** Unblock: מוחק ערכים כתובים שזהים למה שהיה מגיע ממילא ב-Tracking */
  unblock(no) {
    const cue = this.cue(no), prev = this.cues[this.cues.indexOf(cue) - 1], state = prev ? this.resolve(prev.no) : {}; let n = 0;
    for (const fid in cue.data) {
      for (const attr in cue.data[fid]) if (same(cue.data[fid][attr].val, state[fid]?.[attr]?.val)) { delete cue.data[fid][attr]; n++; }
      if (!Object.keys(cue.data[fid]).length) delete cue.data[fid];
    }
    return n;
  }
}
