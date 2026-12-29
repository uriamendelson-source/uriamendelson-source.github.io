// מה השתנה על הבמה אחרי שורה אחת, במילים: "MAC Aura 201–206: Dimmer 70".
import { shortName } from "./fixart.js";

/** מספרים רצופים כטווח: 201–206, 211–218 */
export const ranges = list => list.reduce((out, n) => { const r = out.at(-1); if (r && r[1] === n - 1) r[1] = n; else out.push([n, n]); return out; }, []).map(([a, b]) => a === b ? `${a}` : `${a}–${b}`);

const named = (show, fids) => {
  const types = new Map(); for (const f of [...fids].sort((a, b) => a - b)) { const t = show.patch.get(f).type; types.set(t, [...(types.get(t) || []), f]); }
  return [...types].map(([t, list]) => `${shortName(show.lib.type(t))} ${ranges(list).join(", ")}`);
};
/** before, after: { look, selection }. מחזיר { title, rows }: כותרת בעברית, ושורות באנגלית */
export function changed(show, before, after) {
  const by = new Map();
  for (const fid of show.patch.ids()) {
    const seen = new Set();
    for (const a of show.patch.mode(show.patch.get(fid)).attrs) {
      const v = Math.round(after.look[fid][a.attr].v); if (seen.has(a.base) || v === Math.round(before.look[fid][a.attr].v)) continue;
      seen.add(a.base); const key = show.patch.get(fid).type + a.base; if (!by.has(key)) by.set(key, { base: a.base, fids: [], values: [] }); by.get(key).fids.push(fid); by.get(key).values.push(v);
    }
  }
  if (by.size) return { title: "השתנה:", rows: [...by.values()].map(x => `${named(show, x.fids)[0]}: ${x.base} ${new Set(x.values).size > 1 ? `${x.values[0]}…${x.values.at(-1)}` : x.values[0]}`) };
  if (String(before.selection) !== String(after.selection)) return after.selection.length ? { title: "נבחרו:", rows: named(show, after.selection) } : { title: "אין פנסים נבחרים.", rows: [] };
  return { title: "על הבמה לא השתנה כלום.", rows: [] };
}
