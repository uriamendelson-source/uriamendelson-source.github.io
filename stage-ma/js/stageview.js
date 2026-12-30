// הבמה מקדימה, בדו-ממד. שורה לכל סוג פנס, כדי שאפשר יהיה לגעת בכל אחד באצבע.
import { s } from "./dom.js";
import { rowName } from "./fixart.js";

const NAMES = 48, WIDTH = 400, H = 214, FLOOR = 196; // NAMES = טור הסוגים של השורות: Beam, Wash
/** רוחב הציור שממלא במה של w על h פיקסלים: הפנסים מתרחקים זה מזה, והעיגולים והמספרים לא נמתחים */
export const widthFor = (w, h) => Math.round(Math.min(620, Math.max(WIDTH, (H + 5) * w / h)));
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
// בשאר הריגים אותו סוג תלוי בכמה מקומות, אז השורה נקבעת לפי המקום: רחוק למעלה, קרוב למטה, רצפה בתחתית
const CLASS = {
  Beam: { beam: "down", moves: true }, Wash: { beam: "down", moves: true }, Spot: { beam: "down", moves: true }, Profile: { beam: "down" }, "Pin Spot": { beam: "down", end: 5, r: 6 },
  Uplight: { beam: "up" }, "Pixel Bar": { beam: "up" }, Strobe: { beam: null, glow: true }, Blinder: { beam: null, glow: true }, Dimmer: { beam: null, r: 6 }
};
const byType = rig => rig.positions.every(p => ROWS[p.type]); // ריג האימון והחווה: שורה לכל סוג
const placeOf = (rig, type, fid) => rig.positions.find(p => p.type === type && fid >= p.fid && fid < p.fid + p.count);
function rows(show, rig) {
  if (byType(rig)) return fid => ROWS[show.patch.get(fid).type] || { y: 120 };
  const far = list => list.sort((a, b) => b.line[2] - a.line[2]), hung = far(rig.positions.filter(p => p.line[3] > 0.2)), floor = far(rig.positions.filter(p => p.line[3] <= 0.2));
  const step = Math.min(34, ((floor.length ? 132 : 160) - 20) / Math.max(1, hung.length - 1)), y = new Map([...hung.map((p, i) => [p, 20 + i * step]), ...floor.map((p, i) => [p, 192 - (floor.length - 1 - i) * 30])]);
  return fid => { const type = show.patch.get(fid).type; return { ...CLASS[show.lib.type(type).class], ...(step < 29 && { r: 7, side: true }), y: y.get(placeOf(rig, type, fid)) ?? 120, hit: Math.min(14, Math.max(9, step / 2)) }; };
}

export function colorOf(row) {
  const get = n => Object.entries(row).filter(([k]) => k === n || k.startsWith(n + " [")).map(([, c]) => c.v);
  const [r, g, b] = ["Color R", "Color G", "Color B"].map(n => get(n)[0]);
  if (r === undefined) return WARM;
  return [r, g, b].map(v => Math.round(v * 2.55));
}
const level = row => Math.max(0, ...Object.entries(row).filter(([k]) => k === "Dimmer" || k.startsWith("Dimmer [")).map(([, c]) => c.v)) / 100;

/** מקום לכל פנס לפי הסוג שלו: מה שב-Patch מתפרס על הקו של הסוג בריג */
function places(show, rig, L, W) {
  const groups = new Map(), out = new Map();
  for (const fid of show.patch.ids()) {
    const t = show.patch.get(fid).type, p = byType(rig) ? null : placeOf(rig, t, fid);
    if (p) out.set(fid, L + 14 + (p.count > 1 ? p.line[0] + (p.line[1] - p.line[0]) * (fid - p.fid) / (p.count - 1) : (p.line[0] + p.line[1]) / 2) * (W - L - 28));
    else groups.set(t, [...(groups.get(t) || []), fid]);
  }
  for (const [type, fids] of groups) {
    const line = rig.positions.find(p => p.type === type)?.line || [0.1, 0.9];
    fids.forEach((fid, i) => out.set(fid, L + 14 + (fids.length > 1 ? line[0] + (line[1] - line[0]) * i / (fids.length - 1) : (line[0] + line[1]) / 2) * (W - L - 28)));
  }
  return out;
}

let serial = 0; // מזהה לכל דעיכה של קרן
/** קרן שדועכת עם המרחק: כך קרניים שנפגשות לא מכסות זו את זו */
function beam(points, [x1, y1, x2, y2], color, power) {
  const id = `beam${++serial}`;
  return [s("linearGradient", { id, gradientUnits: "userSpaceOnUse", x1, y1, x2, y2 }, s("stop", { offset: 0, "stop-color": color, "stop-opacity": power.toFixed(2) }), s("stop", { offset: 1, "stop-color": color, "stop-opacity": 0 })),
    s("polygon", { points, fill: `url(#${id})` })];
}
const PERSON = "M0 -46a5.5 5.5 0 1 1 .01 0zM-7 -43q7 -3 14 0l2 20h-4l-1 23h-3l-1 -20l-1 20h-3l-1 -23h-4z";

/** small: תמונה קטנה, בלי שמות ומספרים. focus: הפנסים שהתרגיל עוסק בהם. האחרים, כל עוד הם באור עבודה, חיוורים ובלי קרן. person: מי שעומד על הבמה */
export function stageView({ show, rig, look, selected = [], ring = [], onTap = null, caption = "", focus = null, person = "", small = false, width = WIDTH, hot = null, ghost = false }) {
  const L = small ? 0 : NAMES, W = small ? 340 : width;
  const svg = s("svg", { viewBox: `0 -5 ${W} ${H + 5}`, class: "stageview", role: "img", "aria-label": caption || "הבמה", direction: "ltr" });
  const bars = s("g"), beams = s("g"), lamps = s("g"), named = new Map(), left = X => X > W - 26; // בריג צפוף המספר ליד הפנס ולא מעליו, כדי ששורה אחת לא תכסה את המספרים של השנייה
  svg.append(bars, beams, lamps);
  if (person) bars.append(s("path", { d: PERSON, class: "person", transform: `translate(${(L + W) / 2} ${FLOOR - 4})` }, s("title", null, person)));
  const x = places(show, rig, L, W), rowOf = rows(show, rig), bad = new Set(show.patch.check().flatMap(p => [p.at, p.fid]));
  for (const fid of show.patch.ids()) {
    const type = show.patch.get(fid).type, spec = rowOf(fid), row = look[fid], X = x.get(fid), Y = spec.y;
    if (!row) continue;
    if (!named.has(Y)) { named.set(Y, type); bars.append(s("line", { x1: L + 2, x2: W - 4, y1: Y, y2: Y, class: "bar" })); if (!small) bars.append(s("text", { x: 4, y: Y + 3.5, class: "rowname" }, rowName(show.lib.type(type)))); }
    const d = level(row), on = !!hot && hot.includes(fid), aside = hot ? !on : focus && !focus.includes(fid) && d <= 0.25, rgb = colorOf(row), color = `rgb(${rgb.join(",")})`;
    if (type === "farm-phantom-f5") { const fog = (row.Fog?.v || 0) / 100; if (fog) beams.append(s("ellipse", { cx: X, cy: Y + 30, rx: 90, ry: 22, class: "fog", opacity: fog * 0.3 })); }
    if (d > 0.01 && spec.glow) beams.append(s("circle", { cx: X, cy: Y, r: 20, fill: color, opacity: (0.35 * d).toFixed(2) }));
    const faint = on && ghost && d <= 0.01; // Pan, Tilt או צבע בפנס כבוי: קרן מקווקוות, כדי שיהיה מה לראות
    if ((d > 0.01 || faint) && spec.beam && (!aside || hot)) {
      let ex = X, ey = spec.beam === "up" ? Y - 74 : FLOOR;
      if (spec.moves) {
        const pan = (row.Pan?.v || 0) * Math.PI / 180, tilt = (row.Tilt?.v || 0) * Math.PI / 180, len = FLOOR - Y;
        ex = X + Math.sin(pan) * (0.3 + 0.7 * Math.abs(Math.sin(tilt))) * len * 0.9;
        ey = Y + Math.max(0.35, Math.abs(Math.cos(tilt))) * len;
      }
      const half = (spec.end || 14) * (0.35 + 0.85 * (faint ? 0.6 : d)), points = `${X - 3},${Y} ${X + 3},${Y} ${ex + half},${ey} ${ex - half},${ey}`; // הקרן גדלה עם הערך
      beams.append(...beam(points, [X, Y, ex, ey], color, (faint ? 0.2 : 0.1 + 0.75 * d) * (aside && hot ? 0.2 : 1)));
      if (faint) beams.append(s("polygon", { points, class: "ghost", stroke: color }));
    }
    if (d > 0.01 && !spec.glow && !aside) beams.append(s("circle", { cx: X, cy: Y, r: (spec.r || 9) + 2 + 8 * d, fill: color, opacity: (0.3 * d).toFixed(2) })); // הילה שגדלה עם הערך
    const sel = selected.includes(fid), r = spec.r || 9;
    const g = s("g", { class: "lamp" + (sel ? " sel" : "") + (bad.has(fid) ? " bad" : "") + (aside ? " aside" : "") + (on ? " hot" : ""), "data-fid": fid, ...(onTap && { tabindex: 0, role: "button", "aria-label": `Fixture ${fid}, ${show.lib.type(type).class}`, "aria-pressed": String(sel) }) },
      s("circle", { cx: X, cy: Y, r: spec.hit || 14, class: "hit" }),
      ring.includes(fid) && s("circle", { cx: X, cy: Y, r: r + 4, class: "ring" }),
      s("circle", { cx: X, cy: Y, r, class: "body" }),
      d > 0.005 && s("circle", { cx: X, cy: Y, r: ((r - 1) * (0.3 + 0.7 * d)).toFixed(1), fill: color, opacity: (0.6 + 0.4 * d).toFixed(2), class: "fill" }), // ריק באפס, והמילוי גדל
      !small && s("text", spec.side && spec.beam !== "up" ? { x: left(X) ? X - 9 : X + 9, y: Y + 3, class: "fid side" + (left(X) ? " left" : "") } : { x: X, y: spec.beam === "up" ? Y + 18 : Y - 12, class: "fid" }, String(fid)));
    if (onTap) {
      g.addEventListener("click", () => onTap(fid));
      g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTap(fid); } });
    }
    lamps.append(g);
  }
  if (!show.patch.ids().length) svg.append(s("text", { x: W / 2, y: H / 2, class: "empty", direction: "rtl" }, "ה-Patch ריק: אין עדיין פנסים"));
  return svg;
}
