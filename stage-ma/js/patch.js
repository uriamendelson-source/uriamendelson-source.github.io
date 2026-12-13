// Patch: איזה פנס (Fixture ID) יושב על איזו כתובת DMX. שני מספרים שונים, וזה הדבר הראשון שלומדים.
export const UNIVERSE = 512;
export const addr = (u, a) => `${u}.${String(a).padStart(3, "0")}`;

export class Patch {
  constructor(library) { this.lib = library; this.fixtures = new Map(); }

  /** מחזיר את רשימת הבעיות של פנס מול ה-Patch הקיים, בלי להוסיף אותו */
  problems(f) {
    const out = [], mode = this.lib.mode(f.type, f.mode), last = f.address + mode.footprint - 1;
    if (!Number.isInteger(f.fid) || f.fid < 1) out.push({ code: "bad-fid", message: "Fixture ID הוא מספר שלם מ-1" });
    if (!Number.isInteger(f.universe) || f.universe < 1) out.push({ code: "bad-universe", message: "Universe הוא מספר שלם מ-1" });
    if (!Number.isInteger(f.address) || f.address < 1 || f.address > UNIVERSE) out.push({ code: "bad-address", message: "כתובת DMX היא מ-1 עד 512" });
    else if (last > UNIVERSE) out.push({ code: "past-end", message: `הפנס צריך ${mode.footprint} ערוצים ומגיע עד ${last}. ב-Universe יש 512.` });
    for (const o of this.fixtures.values()) {
      if (o === f) continue;
      if (o.fid === f.fid) out.push({ code: "fid-taken", fid: o.fid, message: `Fixture ${f.fid} כבר קיים` });
      if (o.universe !== f.universe) continue;
      const from = Math.max(o.address, f.address), to = Math.min(o.address + this.mode(o).footprint - 1, last);
      if (from <= to) out.push({ code: "overlap", fid: o.fid, from, to, message: `חפיפה עם Fixture ${o.fid} בערוצים ${addr(f.universe, from)} עד ${addr(f.universe, to)}` });
    }
    return out;
  }
  /** force: מוסיף גם עם חפיפה, בשביל שלבי "מצא את הטעות". Fixture ID כפול לא נכנס אף פעם. */
  add(f, { force = false } = {}) {
    const fixture = { name: "", cid: null, invertPan: false, invertTilt: false, ...f }, problems = this.problems(fixture);
    const ok = !problems.length || (force && problems.every(p => p.code === "overlap" || p.code === "past-end"));
    if (ok) this.fixtures.set(fixture.fid, fixture);
    return { ok, problems };
  }
  remove(fid) { return this.fixtures.delete(fid); }
  get(fid) { return this.fixtures.get(fid); }
  mode(f) { return this.lib.mode(f.type, f.mode); }
  ids() { return [...this.fixtures.keys()].sort((a, b) => a - b); }

  /** כל הבעיות ב-Patch הקיים. כל חפיפה פעם אחת. */
  check() {
    return this.ids().flatMap(fid => this.problems(this.get(fid)).filter(p => p.code !== "overlap" || p.fid > fid).map(p => ({ ...p, at: fid })));
  }
  /** הכתובת הפנויה הראשונה לפנס בגודל הזה */
  firstFree(universe, footprint, from = 1) {
    const used = new Uint8Array(UNIVERSE + 1);
    for (const f of this.fixtures.values()) if (f.universe === universe) used.fill(1, f.address, f.address + this.mode(f).footprint);
    for (let a = from; a + footprint - 1 <= UNIVERSE; a++) { let i = 0; while (i < footprint && !used[a + i]) i++; if (i === footprint) return a; a += i; }
    return null;
  }
  /** טוען ריג מ-rigs.json. מחזיר את הבעיות שנמצאו */
  loadRig(rig) {
    const out = [];
    for (const p of rig.positions) {
      const step = p.spacing || this.lib.mode(p.type, p.mode).footprint, [x0, x1, y, h] = p.line;
      for (let i = 0; i < p.count; i++) {
        const x = p.count > 1 ? x0 + (x1 - x0) * i / (p.count - 1) : (x0 + x1) / 2;
        const r = this.add({ fid: p.fid + i, name: `${p.name} ${i + 1}`, type: p.type, mode: p.mode, universe: p.universe, address: p.address + i * step, position: p.id, layer: p.layer, x, y, h });
        out.push(...r.problems.map(q => ({ ...q, at: p.fid + i })));
      }
    }
    return out;
  }
}
