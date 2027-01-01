// בדיקת שורה שמתחילה ב-"=" מתוך פתרון של שלב. אותו קוד לאפליקציה ולבודק (check-units.mjs).
import { findAttrs } from "./fixtures.js";
import { addr } from "./patch.js";
import { parse } from "./parser.js";
import { shortName } from "./fixart.js";

export const words = s => [...s.matchAll(/"([^"]*)"|(\S+)/g)].map(m => m[1] ?? m[2]);
const must = (ok, message) => { if (!ok) throw new Error(message); };
const near = (a, b) => Math.abs(a - b) <= 0.5;

/** מצב המופע: ‎selected · active · dmx · cue · written · או "רשימה תכונה ערכים" */
export function checkShow(s, line, t = 0) {
  const w = words(line);
  if (w[0] === "default") return must(s.defaultObject === w[1], `ברירת המחדל היא [${s.defaultObject}], וצריך [${w[1]}]`);
  if (w[0] === "selected") { const want = w.slice(1).map(Number); return must(JSON.stringify(s.programmer.selection) === JSON.stringify(want), `נבחרו: ${s.programmer.selection.join(" ") || "אף אחד"}${want.length ? `, ורצינו ${want.join(" ")}` : ""}`); }
  if (w[0] === "active") { const n = Object.values(s.programmer.active()).reduce((a, x) => a + Object.keys(x).length, 0); return must(n === +w[1], `ערכים פעילים: ${n}, ורצינו ${w[1]}`); }
  if (w[0] === "dmx") { const [u, a] = w[1].split(".").map(Number), v = s.dmx(t).get(u)?.[a - 1]; const pct = Math.round(w[2] / 2.55); return must(v === +w[2], `בערוץ ${w[1]} יש ${v ?? 0}, ורצינו ${w[2]}` + (pct && pct % 5 === 0 ? ` (שזה אותו ${pct}%)` : "")); }
  if (w[0] === "fade") { const c = s.sequences.get(s.selectedSequence).cue(+w[1]); must(c, `עוד אין Cue ${w[1]}`); return must((c.fade || 0) === +w[2], `ל-Cue ${w[1]} יש מעבר של ${c.fade || 0} שניות, וצריך ${w[2]}`); }
  if (w[0] === "ref") { // = ref 3 501 4.1: בקיו 3 הצבע של 501 הוא הפניה ל-Preset, ולא מספרים
    const c = s.sequences.get(s.selectedSequence).cue(+w[1]), row = Object.values(c?.data[w[2]] || {});
    return must(row.some(e => e.val.preset === w[3]), `ב-Cue ${w[1]} ‏${w[2]} לא מחובר ל-Preset ${w[3]}`);
  }
  let cue = null, written = false;
  if (w[0] === "cue" || w[0] === "written") { written = w[0] === "written"; cue = +w[1]; line = line.replace(/^\S+\s+\S+\s+/, ""); }
  const m = line.match(/^((?:\d+|Thru|[+-]|\s)+?)\s+("[^"]+"|(?!Thru\b)[A-Za-z]+)\s+(.+)$/); must(m, "לא הבנתי את הבדיקה");
  const fids = s.fixturesOf(parse("Fixture " + m[1])), name = m[2].replace(/"/g, ""), want = m[3].trim().split(/\s+/);
  must(want.length === 1 || want.length === fids.length, `${want.length} ערכים ל-${fids.length} פנסים`);
  const look = cue == null ? s.look(t) : written ? null : s.cueLook(cue);
  fids.forEach((fid, i) => {
    const attrs = findAttrs(s.patch.mode(s.patch.get(fid)), name); must(attrs.length, `ל-${fid} אין ${name}`);
    for (const a of attrs) {
      const w1 = want[want.length === 1 ? 0 : i];
      if (written) { const e = s.sequences.get(s.selectedSequence).cue(cue).data[fid]?.[a.attr], has = !!e;
        if (w1 === "release") { must(e?.val.release, `${fid} ${a.attr} עוד לא משוחרר ב-Cue ${cue}`); continue; }
        must((w1 === "yes") === has, `${fid} ${a.attr} ${has ? "כתוב" : "לא כתוב"} ב-Cue ${cue}`); continue; }
      const v = cue == null ? look[fid][a.attr].v : look[fid][a.attr]; must(near(v, +w1), `${shortName(s.lib.type(s.patch.get(fid).type))} ${fid}: ${a.attr} = ${Math.round(v * 10) / 10}, וצריך ${w1}`);
    }
  });
}

/** מצב ה-Patch. w = המילים של השורה, בלי ה-"=" הראשון שבה: ["=", "first", "101", "1.001"] */
export function checkPatch(s, w) {
  const lib = s.lib, modeOf = fid => s.patch.mode(s.patch.get(fid)), has = fid => must(s.patch.get(+fid), `אין ב-Patch את Fixture ${fid}`);
  if (w[1] === "channels") { const n = s.patch.ids().reduce((a, f) => a + modeOf(f).footprint, 0); must(n === +w[2], `סך הערוצים ${n}, ורצינו ${w[2]}`); }
  else if (w[1] === "first" || w[1] === "last") { has(w[2]); const f = s.patch.get(+w[2]), a = addr(f.universe, f.address + (w[1] === "last" ? modeOf(+w[2]).footprint - 1 : 0)); must(a === w[3], `${w[2]} ${w[1] === "last" ? "נגמר" : "מתחיל"} ב-${a}, ורצינו ${w[3]}`); }
  else if (w[1] === "free") { const a = s.patch.firstFree(+w[2], +w[3]); must(String(a) === w[4], `הפנוי הראשון: ${a}`); }
  else if (w[1] === "clean") must(!s.patch.check().length, s.patch.check().map(p => p.message).join("; "));
  else if (w[1] === "channel") { const c = lib.mode(w[2], w[3]).channels[w[4] - 1]; must(c?.attr === w[5], `ערוץ ${w[4]} הוא ${c?.attr}`); }
  else if (w[1] === "range") { const r = lib.mode(w[2], w[3]).channels[w[4] - 1].ranges.find(x => w[5] >= x[0] && w[5] <= x[1]); must(r?.[2].includes(w[6]), `שם יש ${r?.[2]}`); }
  else must(false, "בדיקה לא מוכרת");
}
