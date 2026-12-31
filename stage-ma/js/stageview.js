// הבמה מהקהל. שורה לכל סוג פנס, כדי שאפשר יהיה לגעת בכל אחד באצבע. כאן השמות, המספרים והמגע, והפנסים עצמם ב-rig3d.js.
import { s } from "./dom.js";
import { rowName } from "./fixart.js";
import { stage3, toggleRow, hung, onFloor, isHead } from "./rig3d.js";

const NAMES = 48, WIDTH = 400, H = 214; // NAMES = טור הסוגים של השורות: Beam, Wash
/** רוחב הציור שממלא במה של w על h פיקסלים: הפנסים מתרחקים זה מזה, והעיגולים והמספרים לא נמתחים */
export const widthFor = (w, h) => Math.round(Math.min(620, Math.max(WIDTH, (H + 5) * w / h)));
// גובה על המסך של כל סוג. down = קרן כלפי מטה, up = פנס רצפה
const ROWS = {
  // ריג האימון
  "martin-mac-250-krypton": { y: 14, beam: "down", moves: true }, "clay-paky-sharpy": { y: 46, beam: "down", moves: true }, "martin-mac-aura": { y: 78, beam: "down", moves: true },
  "generic-dimmer": { y: 110, beam: null }, "chauvet-dj-colorband-pix": { y: 152, beam: "up" }, "astera-ax3-lightdrop": { y: 196, beam: "up" },
  // ריג החווה
  "farm-tmb4": { y: 14, beam: "down" }, "farm-bambi-300": { y: 46, beam: "down", moves: true }, "farm-wash": { y: 78, beam: "down", moves: true },
  "farm-di640": { y: 110, beam: null }, "farm-6retro": { y: 152, beam: "up" }, "farm-cl54": { y: 196, beam: "up" }, "farm-phantom-f5": { y: 172, beam: null }
};
const WARM = [255, 215, 154];
// בשאר הריגים אותו סוג תלוי בכמה מקומות, אז השורה נקבעת לפי המקום: רחוק למעלה, קרוב למטה, רצפה בתחתית
const CLASS = {
  Beam: { beam: "down", moves: true }, Wash: { beam: "down", moves: true }, Spot: { beam: "down", moves: true }, Profile: { beam: "down" }, "Pin Spot": { beam: "down", size: 0.7 },
  Uplight: { beam: "up" }, "Pixel Bar": { beam: "up" }, Strobe: { beam: null, glow: true }, Blinder: { beam: null, glow: true }, Dimmer: { beam: null }
};
const byType = rig => rig.positions.every(p => ROWS[p.type]); // ריג האימון והחווה: שורה לכל סוג
const placeOf = (rig, type, fid) => rig.positions.find(p => p.type === type && fid >= p.fid && fid < p.fid + p.count);
function rows(show, rig) {
  if (byType(rig)) return fid => ROWS[show.patch.get(fid).type] || { y: 120 };
  const far = list => list.sort((a, b) => b.line[2] - a.line[2]), hung = far(rig.positions.filter(p => p.line[3] > 0.2)), floor = far(rig.positions.filter(p => p.line[3] <= 0.2));
  const step = Math.min(32, (floor.length ? 104 : 150) / Math.max(1, hung.length - 1)), y = new Map([...hung.map((p, i) => [p, 14 + i * step]), ...floor.map((p, i) => [p, 196 - (floor.length - 1 - i) * (floor.length > 2 ? 30 : 44)])]);
  return fid => { const type = show.patch.get(fid).type; return { ...CLASS[show.lib.type(type).class], ...(step < 29 && { side: true, k: Math.max(0.42, (step - 2) / 30), tall: step }), y: y.get(placeOf(rig, type, fid)) ?? 110 }; };
}

export function colorOf(row) {
  const get = n => Object.entries(row).filter(([k]) => k === n || k.startsWith(n + " [")).map(([, c]) => c.v);
  const [r, g, b] = ["Color R", "Color G", "Color B"].map(n => get(n)[0]);
  if (r === undefined) return WARM;
  return [r, g, b].map(v => Math.round(v * 2.55));
}
const level = row => Math.max(0, ...Object.entries(row).filter(([k]) => k === "Dimmer" || k.startsWith("Dimmer [")).map(([, c]) => c.v)) / 100;

/** מקום לכל פנס לפי הסוג שלו: מה שב-Patch מתפרס על הקו של הסוג בריג */
function places(show, rig, L, W, R) {
  const groups = new Map(), out = new Map();
  for (const fid of show.patch.ids()) {
    const t = show.patch.get(fid).type, p = byType(rig) ? null : placeOf(rig, t, fid);
    if (p) out.set(fid, L + 14 + (p.count > 1 ? p.line[0] + (p.line[1] - p.line[0]) * (fid - p.fid) / (p.count - 1) : (p.line[0] + p.line[1]) / 2) * (W - L - R));
    else groups.set(t, [...(groups.get(t) || []), fid]);
  }
  for (const [type, fids] of groups) {
    const line = rig.positions.find(p => p.type === type)?.line || [0.1, 0.9];
    fids.forEach((fid, i) => out.set(fid, L + 14 + (fids.length > 1 ? line[0] + (line[1] - line[0]) * i / (fids.length - 1) : (line[0] + line[1]) / 2) * (W - L - R)));
  }
  return out;
}

const FIXED = { "Pixel Bar": "Pixel", Uplight: "Uplight", Strobe: "Face", Blinder: "Face", Dimmer: "Bulb" };
/** איזה גוף מציירים: ראש נע לפי הסוג, ופנס קבוע לפי מה שהוא עושה */
const kindOf = (type, cls, spec) => type === "farm-phantom-f5" ? "Haze" : spec.moves ? isHead(cls) && cls !== "Par" ? cls : "Spot" : FIXED[cls] || (spec.beam === "up" ? "Uplight" : spec.beam === "down" ? "Par" : "Bulb");

/** small: תמונה קטנה, בלי שמות ומספרים. focus: הפנסים שהתרגיל עוסק בהם. האחרים, כל עוד הם באור עבודה, חיוורים ובלי קרן. person: מי שעומד על הבמה */
export function stageView({ show, rig, look, selected = [], ring = [], onTap = null, caption = "", focus = null, person = "", small = false, width = WIDTH, hot = null, ghost = false, motion = null }) {
  const L = small ? 0 : NAMES, W = small ? 340 : width, ids = show.patch.ids(), rowOf = rows(show, rig), top = Math.min(...ids.map(f => rowOf(f).y));
  const svg = s("svg", { viewBox: `0 -5 ${W} ${H + 5}`, class: "stageview", role: "img", "aria-label": (caption || "הבמה") + (person ? `, ${person}` : ""), direction: "ltr" });
  const names = s("g"), lamps = s("g"), named = new Map(), left = X => X > W - 30; // בריג צפוף המספר ליד הפנס ולא מעליו, כדי ששורה אחת לא תכסה את המספרים של השנייה
  svg.append(names, lamps);
  const free = !motion || !ids.some(f => rowOf(f).y === top && rowOf(f).side), x = places(show, rig, L, W, free ? 28 : 56), bad = new Set(show.patch.check().flatMap(p => [p.at, p.fid])); // בריג צפוף הפינה פנויה לכפתור העצירה
  const scene = { L, W, H: H + 5, top: -5, bars: [], fog: [], items: [], person: !!person };
  for (const fid of ids) {
    const type = show.patch.get(fid).type, cls = show.lib.type(type).class, spec = rowOf(fid), row = look[fid], X = x.get(fid), Y = spec.y;
    if (!row) continue;
    const up = spec.beam === "up", kind = kindOf(type, cls, spec), floor = Y > 145, k = (spec.k || 0.74) * (spec.size || 1);
    if (!named.has(Y)) {
      named.set(Y, type); if (!floor) scene.bars.push(Y);
      const text = rowName(show.lib.type(type)), stop = motion && spec.moves, mid = floor ? Y - 1 : Y + (spec.tall ? spec.tall / 2 + 1 : 10);
      if (!small) names.append(stop ? rowStop(motion, Y, text, mid, spec.tall || 30) : s("text", { x: 4, y: mid, class: "rowname" }, text));
    }
    const d = level(row), on = !!hot && hot.includes(fid), sel = selected.includes(fid), aside = hot ? !on : !!focus && !focus.includes(fid) && d <= 0.25, faint = on && ghost && d <= 0.01; // Pan, Tilt או צבע בפנס כבוי: קרן מקווקוות, כדי שיהיה מה לראות
    if (kind === "Haze") { const fog = (row.Fog?.v || 0) / 100; if (fog) scene.fog.push([X, Y - 16, fog * 0.3]); }
    scene.items.push({ fid, row: Y, kind, x: X, ...(floor ? onFloor(Y) : hung(Y)), k, d, rgb: colorOf(row), picked: sel || on, aside: aside && !sel, moves: !!spec.moves, faint, weak: aside && !!hot, beam: (d > 0.01 || faint) && spec.beam && (!aside || hot) ? spec.beam : null, pan: spec.moves ? row.Pan?.v || 0 : 0, tilt: spec.moves ? row.Tilt?.v || 0 : 0 });
    const cy = floor || up ? Y - 5 * k : Y + (kind === "Bulb" ? 6 : 15) * k, r = floor || up ? 11 : Math.max(9, 16 * k), beside = left(X) ? X - 13 * k - 3 : X + 13 * k + 3;
    const g = s("g", { class: "lamp" + (sel ? " sel" : "") + (bad.has(fid) ? " bad" : "") + (aside ? " aside" : "") + (on ? " hot" : ""), "data-fid": fid, ...(onTap && { tabindex: 0, role: "button", "aria-label": `Fixture ${fid}, ${cls}`, "aria-pressed": String(sel) }) },
      s("circle", { cx: X, cy, r: spec.tall ? Math.min(14, Math.max(9, spec.tall / 2)) : 15, class: "hit" }),
      ring.includes(fid) && s("circle", { cx: X, cy, r: r + 1, class: "ring" }),
      s("circle", { cx: X, cy, r, class: "body" }),
      !small && s("text", spec.side && !up ? { x: beside, y: Y + 12 * k + 2, class: "fid side" + (left(X) ? " left" : "") } : { x: X, y: floor || up ? Y + 12 : Y - 3, class: "fid" }, String(fid)));
    if (onTap) {
      g.addEventListener("click", () => onTap(fid));
      g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTap(fid); } });
    }
    lamps.append(g);
  }
  if (!ids.length) svg.append(s("text", { x: W / 2, y: H / 2, class: "empty", direction: "rtl" }, "ה-Patch ריק: אין עדיין פנסים"));
  return stage3(svg, scene, motion);
}
/** שם של שורה שזזה: נגיעה עוצרת את התנועה שלה */
function rowStop(motion, row, name, mid, tall) {
  const g = s("g", { class: "rowstop", role: "button", tabindex: 0, "aria-pressed": String(motion.rows.has(row)), "aria-label": `עצירת התנועה של ${name}` }, s("rect", { x: 0, y: mid - tall / 2 - 2, width: NAMES - 2, height: tall, class: "hit" }), s("text", { x: 4, y: mid, class: "rowname" }, name), tall > 24 && s("path", { d: `M4 ${mid + 4}h2.4v7h-2.4zM8.6 ${mid + 4}h2.4v7h-2.4z`, class: "pausemark" }));
  const go = () => g.setAttribute("aria-pressed", toggleRow(motion, row));
  g.addEventListener("click", go); g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
  return g;
}
