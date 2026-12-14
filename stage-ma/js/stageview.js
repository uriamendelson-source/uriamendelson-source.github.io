// הבמה מקדימה, בדו-ממד. שורה לכל סוג פנס, כדי שאפשר יהיה לגעת בכל אחד באצבע.
import { s } from "./dom.js";

const W = 360, H = 214, FLOOR = 196;
// גובה על המסך של כל סוג. down = קרן כלפי מטה, up = פנס רצפה
const ROWS = {
  // ריג האימון
  "martin-mac-250-krypton": { y: 20, beam: "down", moves: true }, "clay-paky-sharpy": { y: 48, beam: "down", moves: true }, "martin-mac-aura": { y: 78, beam: "down", moves: true },
  "generic-dimmer": { y: 113, beam: null, r: 6 }, "chauvet-dj-colorband-pix": { y: 160, beam: "up" }, "astera-ax3-lightdrop": { y: 192, beam: "up" },
  // ריג החווה
  "farm-tmb4": { y: 20, beam: "down" }, "farm-bambi-300": { y: 48, beam: "down", moves: true }, "farm-wash": { y: 78, beam: "down", moves: true },
  "farm-di640": { y: 106, beam: null, r: 6 }, "farm-6retro": { y: 160, beam: "up" }, "farm-cl54": { y: 192, beam: "up" }, "farm-phantom-f5": { y: 130, beam: null }
};
const WARM = [255, 215, 154];

function colorOf(row) {
  const get = n => Object.entries(row).filter(([k]) => k === n || k.startsWith(n + " [")).map(([, c]) => c.v);
  const [r, g, b] = ["Color R", "Color G", "Color B"].map(n => get(n)[0]);
  if (r === undefined) return WARM;
  return [r, g, b].map(v => Math.round(v * 2.55));
}
const level = row => Math.max(0, ...Object.entries(row).filter(([k]) => k === "Dimmer" || k.startsWith("Dimmer [")).map(([, c]) => c.v)) / 100;

/** מקום לכל פנס לפי הסוג שלו: מה שב-Patch מתפרס על הקו של הסוג בריג */
function places(show, rig) {
  const byType = new Map(), out = new Map();
  for (const fid of show.patch.ids()) { const t = show.patch.get(fid).type; byType.set(t, [...(byType.get(t) || []), fid]); }
  for (const [type, fids] of byType) {
    const line = rig.positions.find(p => p.type === type)?.line || [0.1, 0.9];
    fids.forEach((fid, i) => out.set(fid, 14 + (fids.length > 1 ? line[0] + (line[1] - line[0]) * i / (fids.length - 1) : (line[0] + line[1]) / 2) * (W - 28)));
  }
  return out;
}

export function stageView({ show, rig, look, selected = [], onTap = null, caption = "" }) {
  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "stageview", role: "img", "aria-label": caption || "הבמה", direction: "ltr" });
  const beams = s("g"), lamps = s("g");
  svg.append(
    s("line", { x1: 6, x2: W - 6, y1: 34, y2: 34, class: "truss" }),
    s("line", { x1: 6, x2: W - 6, y1: FLOOR + 8, y2: FLOOR + 8, class: "floor" }), beams, lamps);
  const x = places(show, rig), bad = new Set(show.patch.check().flatMap(p => [p.at, p.fid]));
  for (const fid of show.patch.ids()) {
    const type = show.patch.get(fid).type, spec = ROWS[type] || { y: 120 }, row = look[fid], X = x.get(fid), Y = spec.y;
    if (!row) continue;
    const d = level(row), rgb = colorOf(row), color = `rgb(${rgb.join(",")})`;
    if (type === "farm-phantom-f5") { const fog = (row.Fog?.v || 0) / 100; if (fog) beams.append(s("ellipse", { cx: X, cy: Y + 30, rx: 90, ry: 22, fill: "#cfd3cf", opacity: fog * 0.3 })); }
    if (d > 0.01 && spec.beam) {
      let ex = X, ey = spec.beam === "up" ? Y - 74 : FLOOR;
      if (spec.moves) {
        const pan = (row.Pan?.v || 0) * Math.PI / 180, tilt = (row.Tilt?.v || 0) * Math.PI / 180, len = FLOOR - Y;
        ex = X + Math.sin(pan) * (0.3 + 0.7 * Math.abs(Math.sin(tilt))) * len * 0.9;
        ey = Y + Math.max(0.35, Math.abs(Math.cos(tilt))) * len;
      }
      beams.append(s("polygon", { points: `${X - 3},${Y} ${X + 3},${Y} ${ex + 14},${ey} ${ex - 14},${ey}`, fill: color, opacity: (0.08 + 0.3 * d).toFixed(2) }));
    }
    const sel = selected.includes(fid), r = spec.r || 9;
    const g = s("g", { class: "lamp" + (sel ? " sel" : "") + (bad.has(fid) ? " bad" : ""), "data-fid": fid, ...(onTap && { tabindex: 0, role: "button", "aria-label": `Fixture ${fid}`, "aria-pressed": String(sel) }) },
      s("circle", { cx: X, cy: Y, r: 14, class: "hit" }),
      s("circle", { cx: X, cy: Y, r, class: "body" }),
      s("circle", { cx: X, cy: Y, r: r - 2, fill: color, opacity: d.toFixed(2) }),
      s("text", { x: X, y: spec.beam === "up" ? Y + 18 : Y - 12, class: "fid" }, String(fid)));
    if (onTap) {
      g.addEventListener("click", () => onTap(fid));
      g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTap(fid); } });
    }
    lamps.append(g);
  }
  if (!show.patch.ids().length) svg.append(s("text", { x: W / 2, y: H / 2, class: "empty", direction: "rtl" }, "ה-Patch ריק: אין עדיין פנסים"));
  return svg;
}
