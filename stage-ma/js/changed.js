// מה השתנה אחרי שורה אחת, במילים ("MAC Aura 201–206: Dimmer 70") ובסימונים לרשימות (כלל 6: אחרי כל שורה רואים מה השתנה).
import { WORK_LIGHT } from "./show.js";
import { shortName } from "./fixart.js";
import { addr } from "./patch.js";

/** מספרים רצופים כטווח: 201–206, 211–218 */
export const ranges = list => list.reduce((out, n) => { const r = out.at(-1); if (r && r[1] === n - 1) r[1] = n; else out.push([n, n]); return out; }, []).map(([a, b]) => a === b ? `${a}` : `${a}–${b}`);

const byTypes = (lib, patch, fids) => {
  const types = new Map(); for (const f of [...fids].sort((a, b) => a - b)) { const t = patch.get(f).type; types.set(t, [...(types.get(t) || []), f]); }
  return [...types].map(([t, list]) => `${shortName(lib.type(t))} ${ranges(list).join(", ")}`);
};

/** צילום של כל מה ששורה יכולה לשנות: הבמה, הבחירה, ה-Programmer, ה-Patch והרשימות */
export function snapshot(show, t) {
  const cues = new Map(), lists = [...show.sequences.values()].filter(q => q.id !== WORK_LIGHT);
  for (const q of lists) for (const c of q.cues) cues.set(`${q.id}:${c.no}`, { written: JSON.stringify([c.data, c.fade, c.name]), look: JSON.stringify(show.cueLook(c.no, q.id)) });
  const map = (list, f) => new Map([...list].map(([id, x]) => [id, f(x)]));
  return {
    look: show.look(t), selection: [...show.programmer.selection], values: structuredClone(show.programmer.values), cues,
    patch: map(show.patch.fixtures, f => ({ ...f })), groups: map(show.groups, g => `${g.fixtures} ${g.name}`), masters: map(show.groups, g => g.master), presets: map(show.presets, p => JSON.stringify([p.data, p.uni, p.name])),
    faders: new Map(lists.map(q => [q.id, show.players.get(q.id).fader])), running: new Map(lists.map(q => [q.id, show.players.get(q.id).current]))
  };
}

const differ = (a, b) => [...b.keys()].filter(k => a.get(k) !== b.get(k));
const seconds = f => f == null ? "" : ` · ${typeof f === "object" ? `${f.in}/${f.out}` : f}s`;

/**
 * before, after: צילומים. stored: מה שנשמר עכשיו ("Preset 4.1 "Red"").
 * מחזיר { title, rows, also, marks, real }: כותרת בעברית, שורות באנגלית, מה עוד התעדכן, סימונים לרשימות, והאם באמת השתנה משהו.
 */
export function changed(show, before, after, stored = null) {
  const marks = new Set(), out = (title, rows = [], also = [], real = true) => ({ title, rows, also, marks, real }), names = (fids, s = after) => byTypes(show.lib, s.patch, fids);
  const written = [...after.cues.keys()].filter(k => after.cues.get(k).written !== before.cues.get(k)?.written), touched = [...after.cues.keys()].filter(k => !written.includes(k) && before.cues.has(k) && after.cues.get(k).look !== before.cues.get(k).look);
  const groups = differ(before.groups, after.groups), masters = [...after.masters.keys()].filter(k => before.masters.has(k) && before.masters.get(k) !== after.masters.get(k)), presets = differ(before.presets, after.presets), faders = differ(before.faders, after.faders), running = [...after.running].filter(([k, no]) => no != null && before.running.get(k) !== no);
  for (const id of [...groups, ...masters]) marks.add(`group:${id}`); for (const id of presets) marks.add(`preset:${id}`); for (const k of [...written, ...touched, ...running.map(([k, no]) => `${k}:${no}`)]) marks.add(`cue:${k}`);
  const cueNames = list => list.length ? [`Cue ${list.map(k => k.split(":")[1]).join(", ")}`] : [];

  // ה-Patch: נכנסו, נמחקו, או השתנו
  const came = [...after.patch.keys()].filter(f => !before.patch.has(f)), left = [...before.patch.keys()].filter(f => !after.patch.has(f)), moved = [...after.patch.keys()].filter(f => before.patch.has(f) && JSON.stringify(before.patch.get(f)) !== JSON.stringify(after.patch.get(f)));
  for (const f of [...came, ...moved]) marks.add(`patch:${f}`);
  if (came.length) return out("נכנסו:", names(came)); if (left.length) return out("נמחקו:", names(left, before));
  if (moved.length) { const f = after.patch.get(moved[0]), was = before.patch.get(moved[0]), turned = ["Pan", "Tilt"].filter(a => !!f[`invert${a}`] !== !!was[`invert${a}`]); return out("השתנה:", [`${names(moved)[0]}: ${turned.length ? turned.map(a => `Invert ${a} ${f[`invert${a}`] ? "On" : "Off"}`).join(", ") : [f.mode !== was.mode && f.mode, (f.universe !== was.universe || f.address !== was.address) && addr(f.universe, f.address)].filter(Boolean).join(", ")}`]); }

  if (stored) return out("נשמר:", [stored], cueNames(touched));
  if (written.length) return out("נכתב:", cueNames(written), cueNames(touched)); // Block
  if (running.length) { const [seq, no] = running[0]; return out("רץ:", [`Cue ${no}${seconds(show.sequences.get(seq).cue(no).fade)}`]); }

  const by = new Map(), pick = f => show.patch.mode(show.patch.get(f)).attrs;
  for (const fid of show.patch.ids()) {
    const seen = new Set();
    for (const a of pick(fid)) {
      const v = Math.round(after.look[fid][a.attr].v); if (seen.has(a.base) || v === Math.round(before.look[fid][a.attr].v)) continue;
      seen.add(a.base); const key = show.patch.get(fid).type + a.base; if (!by.has(key)) by.set(key, { base: a.base, fids: [], values: [] }); by.get(key).fids.push(fid); by.get(key).values.push(v); marks.add(`fix:${fid}`);
    }
  }
  const lights = [...by.values()].map(x => `${names(x.fids)[0]}: ${x.base} ${new Set(x.values).size > 1 ? `${x.values[0]}…${x.values.at(-1)}` : x.values[0]}`);
  const hands = [...masters.map(id => `Group ${id} Master ${after.masters.get(id)}`), ...faders.map(id => `Executor ${[...show.executors].find(([, q]) => q === id)?.[0] ?? id} Fader ${after.faders.get(id)}`)];
  if (hands.length || lights.length) return out("השתנה:", [...hands, ...lights]);

  // על הבמה הכול אותו דבר, אבל ב-Programmer קרה משהו
  const news = new Map(), quiet = [];
  for (const fid of show.patch.ids()) for (const a of pick(fid)) {
    const now = after.values[fid]?.[a.attr], was = before.values[fid]?.[a.attr]; if (JSON.stringify([now?.val, now?.active]) === JSON.stringify([was?.val, was?.active]) && now?.t === was?.t) continue;
    if (!now || !now.active) { quiet.push(fid); continue; }
    const key = show.patch.get(fid).type + a.base; if (!news.has(key)) news.set(key, { base: a.base, fids: [], val: now.val }); const x = news.get(key); if (!x.fids.includes(fid)) x.fids.push(fid); marks.add(`fix:${fid}`);
  }
  if (news.size) return out("נכנס ל-Programmer:", [...news.values()].map(x => `${names(x.fids)[0]}: ${x.val.release ? `Release ${x.base}` : x.val.preset ? `${x.base} Preset ${x.val.preset}` : `${x.base} ${Math.round(x.val.v)}`}`));
  if (quiet.length) return out(Object.keys(after.values).length ? "הערכים כבר לא פעילים. הם לא יישמרו." : "ה-Programmer ריק.");
  if (String(before.selection) !== String(after.selection)) return after.selection.length ? out("נבחרו:", names(after.selection)) : out("אין פנסים נבחרים.");
  return out("לא השתנה כלום.", [], [], false);
}
