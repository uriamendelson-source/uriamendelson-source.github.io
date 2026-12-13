// ה-Programmer: שולחן העבודה הזמני. שלוש רמות: בחירה, ערכים פעילים, ערכים לא פעילים.
// values[fid][attr] = { val, active, t, fade?, delay? }
// val הוא אחד מאלה: { v: מספר } · { preset: "4.1" } · { release: true }
export class Programmer {
  constructor() { this.selection = []; this.values = {}; }

  /** הבחירה מצטברת, עד שנותנים ערך לפנס שנבחר. אחרי זה הבחירה הבאה מתחילה מחדש. (SelFix במדריך של MA2 ו-MA3) */
  select(fids, { lead = null, replace = false } = {}) {
    if (lead === "-") { this.selection = this.selection.filter(f => !fids.includes(f)); return; }
    const fresh = replace || (lead !== "+" && this.selection.some(f => this.hasActive(f)));
    this.selection = [...new Set(fresh ? fids : [...this.selection, ...fids])];
  }
  hasActive(fid) { return Object.values(this.values[fid] || {}).some(e => e.active); }
  set(fid, attr, val, t, times = {}) {
    (this.values[fid] ||= {})[attr] = { val, active: true, t, ...times };
  }
  /** רק ערכים פעילים נשמרים ב-Store. keep מסנן לפי תכונה (ל-Preset). */
  active(keep = () => true) {
    const out = {};
    for (const fid in this.values) for (const attr in this.values[fid]) {
      const { active, t, ...rest } = this.values[fid][attr];
      if (active && keep(+fid, attr)) (out[fid] ||= {})[attr] = structuredClone(rest);
    }
    return out;
  }
  /** אחרי Store Preset: הערך מוחלף בהפניה ונהיה לא פעיל (Keep Activation כבוי) */
  toPreset(stored, preset) { for (const [fid, attr] of stored) Object.assign(this.values[fid][attr], { val: { preset }, active: false }); }
  knockOut(fids) {
    for (const f of fids) delete this.values[f];
    this.selection = this.selection.filter(f => !fids.includes(f));
  }
  clearSelection() { this.selection = []; }
  clearActive() { for (const f in this.values) for (const a in this.values[f]) this.values[f][a].active = false; }
  clearAll() { this.selection = []; this.values = {}; }
  /** לחיצה אחת על Clear. מחזיר איזו רמה בוצעה. */
  clear() {
    if (this.selection.length) { this.clearSelection(); return "ClearSelection"; }
    if (Object.keys(this.values).some(f => this.hasActive(f))) { this.clearActive(); return "ClearActive"; }
    this.clearAll(); return "ClearAll";
  }
}
