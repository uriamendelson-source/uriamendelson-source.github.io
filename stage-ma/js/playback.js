// Player: מריץ Sequence. לכל תכונה יש מעבר משלה (from, to, התחלה, Delay, Fade),
// ולכן קיו חדש לא קוטע Fade של תכונה שהוא לא נוגע בה.
import { baseAttr, isSnap } from "./fixtures.js";

export class Player {
  /** env.num(val, fid, attr) = הערך המספרי (גם דרך Preset) · env.home(fid, attr) = ברירת המחדל של הפנס */
  constructor(seq, env) { this.seq = seq; this.env = env; this.current = null; this.fader = 100; this.tracks = {}; }
  get on() { return this.current != null; }
  /** מתי המעבר האחרון נגמר */
  get until() { return Math.max(0, ...Object.values(this.tracks).flatMap(r => Object.values(r)).map(k => k.t0 + k.delay + k.fade)); }

  /** Go: הקיו הבא. אחרי האחרון חוזרים לראשון. */
  go(t) {
    const next = this.on ? this.seq.after(this.current) || this.seq.cues[0] : this.seq.cues[0];
    if (next) this.run(next, t);
    return next || null;
  }
  goto(no, t, fade) { const c = this.seq.cue(no); if (c) this.run(c, t, fade); return c || null; }
  off() { this.current = null; this.tracks = {}; }

  run(cue, t, fadeOverride) {
    const target = this.seq.resolve(cue.no), cueFade = fadeOverride ?? cue.fade ?? 0;
    const pairs = new Set();
    for (const src of [target, this.tracks]) for (const fid in src) for (const attr in src[fid]) pairs.add(fid + "|" + attr);
    for (const key of pairs) {
      const i = key.indexOf("|"), fid = key.slice(0, i), attr = key.slice(i + 1), to = target[fid]?.[attr], old = this.tracks[fid]?.[attr];
      const moving = old && t < old.t0 + old.delay + old.fade;
      if (to && old && !old.release && JSON.stringify(old.val) === JSON.stringify(to.val) && !(to.hard && moving)) continue;
      if (!to && old.release) continue;
      const home = this.env.home(fid, attr), from = this.at(fid, attr, t) ?? home, end = to ? this.env.num(to.val, fid, attr) ?? home : home;
      const own = to?.hard ? to : {}, pick = f => typeof f === "object" && f ? (baseAttr(attr) === "Dimmer" && end < from ? f.out : f.in) : f;
      (this.tracks[fid] ||= {})[attr] = { from, val: to ? to.val : null, release: !to, cue: to ? to.cue : cue.no, t0: t, delay: (fadeOverride == null ? own.delay ?? cue.delay : 0) || 0, fade: pick(fadeOverride ?? own.fade ?? cueFade) || 0 };
    }
    this.current = cue.no;
  }
  /** הערך של תכונה בזמן t, או undefined אם הרשימה לא מחזיקה אותה */
  at(fid, attr, t) {
    const k = this.tracks[fid]?.[attr]; if (!k) return undefined;
    const run = t - k.t0 - k.delay, home = this.env.home(fid, attr);
    if (run < 0) return k.from;
    if (k.release && (run >= k.fade || isSnap(baseAttr(attr)))) return undefined;
    const end = k.release ? home : this.env.num(k.val, fid, attr) ?? home;
    if (run >= k.fade || isSnap(baseAttr(attr))) return end;
    return k.from + (end - k.from) * run / k.fade;
  }
}
