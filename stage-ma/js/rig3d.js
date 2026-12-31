// הפנסים על הבמה בתלת-ממד: גוף, זרוע וראש, מצוירים על canvas מתחת לשמות ולמספרים של stageview.js.
// x ימינה, y למעלה, z אל הקהל. פנס תלוי מ-(0,0,0), וב-Pan 0 / Tilt 0 העדשה פונה ישר למטה. הזרוע היא Pan, הראש הוא Tilt.
// Tilt חיובי = אל הקהל, Pan חיובי = ימינה, כמו בטקסט של השלבים.
import { h } from "./dom.js";

const RAD = Math.PI / 180, CE = Math.cos(18 * RAD), SE = Math.sin(18 * RAD); // מבט מהקהל, 18 מעלות מלמעלה (אוריה, 31.12)
export const GROUND = 181, BACK = -125, FRONT = 62; // הגובה על המסך של הרצפה באמצע הבמה, ועומק הרצפה
/** הגובה על המסך של שורה תלויה או של שורה על הרצפה → מקום בעולם */
export const hung = Y => { const z = -60 + 100 * Math.max(0, Math.min(1, (Y - 14) / 104)); return { y: (GROUND - Y + z * SE) / CE, z }; };
export const onFloor = Y => ({ y: 0, z: (Y - GROUND) / SE });
const flat = p => [p[0], GROUND - (p[1] * CE - p[2] * SE)], toward = n => n[1] * SE + n[2] * CE; // toward > 0: פונה אלינו

// ---------- גופים ----------
const METAL = { base: [88, 107, 115], yoke: [116, 137, 145], head: [158, 178, 186], dark: [54, 68, 75] }, PICKED = { base: [196, 138, 62], yoke: [232, 172, 88], head: [150, 150, 138], dark: [70, 54, 34] };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function face(v, c, inside) { let n = unit(cross(sub(v[1], v[0]), sub(v[2], v[0]))); if (dot(n, sub(v[0], inside)) < 0) n = n.map(x => -x); return { v, n, c }; }
function box(x0, x1, y0, y1, z0, z1, c) {
  const mid = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], q = (...p) => face(p, c, mid);
  return [q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]), q([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]), q([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]),
    q([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]), q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]), q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1])];
}
const circle = (y, r, n) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) * 2 * Math.PI / n; return [r * Math.cos(a), y, r * Math.sin(a)]; });
function lathe(profile, c, n = 14) { // גוף עגול לפי רשימה של [גובה, רדיוס]
  const rings = profile.map(([y, r]) => circle(y, r, n)), out = [];
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; out.push(face([rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]], c, [0, (profile[k][0] + profile[k + 1][0]) / 2, 0])); }
  return [...out, face(rings[0], c, [0, profile[1][0], 0]), face(rings.at(-1), "dark", [0, profile[0][0], 0])];
}
function head(profile, [a0, a1], pivot, [bx, by, bz], lens, wide, leds) {
  return { pivot, lens, wide, leds, end: profile.at(-1)[0], base: box(-bx, bx, -by, 0, -bz, bz, "base"), head: lathe(profile, "head"), glass: circle(profile.at(-1)[0] - 0.05, lens, 16),
    yoke: [...box(-a1, a1, -by - 3, -by - 0.4, -4, 4, "yoke"), ...box(-a1, -a0, pivot - 3.6, -by - 3, -3.6, 3.6, "yoke"), ...box(a0, a1, pivot - 3.6, -by - 3, -3.6, 3.6, "yoke")] };
}
const HEADS = {
  Beam: head([[9, 3.5], [7.5, 6], [-7, 6.6], [-10.5, 5.8]], [8, 10.4], -19.5, [8.5, 6, 6.5], 4.9, 1.6),
  Wash: head([[7, 5.6], [5.6, 8.4], [1, 9.2], [0.2, 10.4], [-5.5, 10.4]], [11.8, 14.2], -20.5, [9.5, 5, 6.5], 9.2, 7.5, [[0, 0], ...[0, 1, 2, 3, 4, 5].map(i => [5.6 * Math.cos(i * Math.PI / 3), 5.6 * Math.sin(i * Math.PI / 3)])]),
  Spot: head([[11, 5], [9, 7.2], [-5, 7.2], [-7, 5.4], [-13, 5.4]], [8.8, 11.6], -21.5, [10, 6.5, 7], 4.5, 4.5),
  Par: head([[8, 4], [6.5, 5.6], [-8, 5.6], [-11, 6.2]], [6.4, 7.8], -14, [3, 3, 3], 5, 4) // פנס קבוע, בלי מנועים
};
const STILL = {
  Bulb: box(-1.6, 1.6, -4, 0, -1.6, 1.6, "base"), Haze: box(-13, 13, 0, 9, -7, 7, "head"),
  Pixel: [...box(-20, 20, 1.5, 9, -4, 4, "head"), ...box(-14, -10, 0, 1.5, -3, 3, "dark"), ...box(10, 14, 0, 1.5, -3, 3, "dark")],
  Uplight: [...box(-7, 7, 0, 3, -5, 5, "dark"), ...lathe([[3, 6], [14, 6.6]], "head", 10)], Face: box(-11, 11, -17, -2, -3, 3, "base")
};
export const isHead = kind => kind in HEADS;

// ---------- ציור ----------
const tones = {}, tone = n => tones[n] ||= getComputedStyle(document.documentElement).getPropertyValue(n).trim(); // הצבעים ב-app.css
const LIGHT = unit([-0.45, 0.7, 0.65]), css = (c, a = 1) => `rgba(${c.map(v => Math.max(0, Math.min(255, v)) | 0).join()},${a.toFixed(3)})`;
const trace = (g, pts) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
/** Tilt סביב ציר הזרוע, ואז Pan סביב הציר האנכי */
function turn({ pan, tilt }) {
  const cp = Math.cos(pan * RAD), sp = Math.sin(pan * RAD), ct = Math.cos(tilt * RAD), st = Math.sin(-tilt * RAD), yaw = p => [p[0] * cp + p[2] * sp, p[1], p[2] * cp - p[0] * sp];
  return { yaw, both: p => yaw([p[0], p[1] * ct - p[2] * st, p[1] * st + p[2] * ct]) };
}
const at = (o, q) => [o.x + q[0] * o.k, o.y + q[1] * o.k, o.z + q[2] * o.k];
function gather(out, faces, o, rot = p => p, lift = 0) {
  for (const f of faces) { const n = rot(f.n); if (toward(n) <= 0) continue; let depth = 0; const v = f.v.map(p => { const q = rot(p), w = at(o, [q[0], q[1] + lift, q[2]]); depth += w[1] * SE + w[2] * CE; return flat(w); }); out.push({ v, n, c: f.c, depth: depth / v.length }); }
}
function solid(g, faces, metal) {
  for (const f of faces.sort((a, b) => a.depth - b.depth)) { if (f.draw) { f.draw(); continue; } g.fillStyle = g.strokeStyle = css(metal[f.c].map(v => v * (0.3 + 0.75 * Math.max(0, dot(f.n, LIGHT))))); trace(g, f.v); g.fill(); g.stroke(); }
}
function glow(g, [x, y], r, c, a) { if (a <= 0.01) return; const G = g.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, css(c, a)); G.addColorStop(0.35, css(c, a * 0.45)); G.addColorStop(1, css(c, 0)); g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = G; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore(); }
function fixture(g, o, pose) {
  g.lineWidth = 0.5; g.globalAlpha = o.aside ? 0.45 : 1; const metal = o.picked ? PICKED : METAL, parts = [], lit = o.d > 0.005, bright = 0.2 + 0.8 * o.d;
  if (isHead(o.kind)) {
    const m = HEADS[o.kind], { yaw, both } = turn(pose), look = toward(both([0, -1, 0])), w = p => { const q = both(p); return at(o, [q[0], q[1] + m.pivot, q[2]]); };
    gather(parts, m.base, o); gather(parts, m.yoke, o, yaw); gather(parts, m.head, o, both, m.pivot);
    if (look > 0) { const c = w([0, m.end, 0]); parts.push({ depth: c[1] * SE + c[2] * CE + 0.4, draw() { // העדשה, ומולה סינוור
      trace(g, m.glass.map(p => flat(w(p)))); g.fillStyle = lit ? css(o.rgb.map(v => v * bright * (m.leds ? 0.5 : 0.95))) : tone("--rig-glass"); g.fill();
      if (m.leds && lit) { g.fillStyle = css(o.rgb.map(v => v * bright)); for (const [x, z] of m.leds) { const q = flat(w([x, m.end - 0.1, z])); g.beginPath(); g.ellipse(q[0], q[1], 1.7 * o.k, 1.7 * o.k * Math.max(0.25, look), 0, 0, 7); g.fill(); } }
      if (lit) glow(g, flat(c), m.lens * o.k * (1.5 + 3.4 * look ** 3), o.rgb, (0.25 + 0.7 * look * look) * o.d);
    } }); }
    solid(g, parts, metal);
  } else {
    gather(parts, STILL[o.kind], o); solid(g, parts, metal); const lamp = (p, r) => { const q = flat(at(o, p)); g.beginPath(); g.arc(q[0], q[1], r * o.k, 0, 7); g.fillStyle = lit ? css(o.rgb.map(v => v * bright)) : tone("--rig-bulb"); g.fill(); g.strokeStyle = o.picked ? css(PICKED.yoke) : tone("--rig-rim"); g.lineWidth = o.picked ? 1.6 : 0.8; g.stroke(); if (lit) glow(g, q, 13 * o.k, o.rgb, 0.7 * o.d); };
    if (o.kind === "Bulb") lamp([0, -8, 0], 4.6);
    if (o.kind === "Face") { lamp([-5.2, -9.5, 3], 4.2); lamp([5.2, -9.5, 3], 4.2); }
    if (lit && o.kind === "Pixel") { g.fillStyle = css(o.rgb.map(v => v * bright)); for (const x of [-16, -8, 0, 8, 16]) { trace(g, [[x - 3, 9.1, -3], [x + 3, 9.1, -3], [x + 3, 9.1, 3], [x - 3, 9.1, 3]].map(p => flat(at(o, p)))); g.fill(); } }
    if (lit && o.kind === "Uplight") { trace(g, circle(14.1, 5.4, 14).map(p => flat(at(o, p)))); g.fillStyle = css(o.rgb.map(v => v * bright)); g.fill(); }
  }
  g.globalAlpha = 1;
}
/** קרן: מהעדשה עד הרצפה, ושם כתם אור. בלי רצפה בדרך היא נמוגה באוויר */
function beam(g, o, pose) {
  if (!o.beam) return; let a, dir, w0, t, wide;
  if (o.beam === "up") { a = at(o, [0, o.kind === "Pixel" ? 9 : 14, 0]); dir = [0, 1, 0]; w0 = (o.kind === "Pixel" ? 17 : 4.5) * o.k; t = 74; wide = o.kind === "Pixel" ? 3 : 6; }
  else { const m = HEADS[o.kind], { both } = turn(pose), q = both([0, m.end, 0]); a = at(o, [q[0], q[1] + m.pivot, q[2]]); dir = both([0, -1, 0]); w0 = m.lens * o.k * 0.92; wide = m.wide; t = dir[1] < -0.05 ? a[1] / -dir[1] : 1e9; if (dir[2] < 0) t = Math.min(t, (BACK - a[2]) / dir[2]); }
  const end = Math.min(t, 420), b = [a[0] + dir[0] * end, a[1] + dir[1] * end, a[2] + dir[2] * end], lands = o.beam !== "up" && b[1] < 1 && end === t, A = flat(a), B = flat(b), d = o.faint ? 0.45 : o.d, w1 = (w0 + end * Math.tan(wide * RAD)) * (0.6 + 0.4 * d);
  const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, side = f => [[A[0] + nx * w0 * f, A[1] + ny * w0 * f], [A[0] - nx * w0 * f, A[1] - ny * w0 * f], [B[0] - nx * w1 * f, B[1] - ny * w1 * f], [B[0] + nx * w1 * f, B[1] + ny * w1 * f]];
  if (o.faint) { g.save(); g.setLineDash([4, 3]); g.strokeStyle = css(o.rgb, 0.75); g.lineWidth = 1; trace(g, side(1)); g.stroke(); g.restore(); return; }
  const power = (0.05 + 0.3 * d) * (o.weak ? 0.2 : 1), G = g.createLinearGradient(A[0], A[1], B[0] + 0.01, B[1]); G.addColorStop(0, css(o.rgb, power)); G.addColorStop(1, css(o.rgb, lands ? power * 0.28 : 0));
  g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = G; for (const f of [1, 0.55]) { trace(g, side(f)); g.fill(); }
  if (lands && b[2] > BACK + 2 && b[2] < 110) { const rx = Math.max(3, w1 * 1.05), ry = Math.max(2, rx * SE / Math.max(0.35, -dir[1])); g.translate(B[0], B[1]); g.scale(1, ry / rx); const R = g.createRadialGradient(0, 0, 0, 0, 0, rx), p = (0.15 + 0.6 * d) * (o.weak ? 0.25 : 1); R.addColorStop(0, css(o.rgb, p)); R.addColorStop(0.6, css(o.rgb, p * 0.5)); R.addColorStop(1, css(o.rgb, 0)); g.fillStyle = R; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); }
  g.restore();
}
const aim = o => ({ pan: o.pan, tilt: o.tilt }), PERSON = "M0 -46a5.5 5.5 0 1 1 .01 0zM-7 -43q7 -3 14 0l2 20h-4l-1 23h-3l-1 -20l-1 20h-3l-1 -23h-4z";
function paint(g, scene, poses) {
  const { L, W } = scene, pose = o => poses?.get(o.fid) || aim(o), line = (a, b, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); };
  if (scene.items.length) {
    const l = L + 2, r = W - 2, y = z => GROUND + z * SE; g.fillStyle = tone("--rig-floor"); g.fillRect(l, y(BACK), r - l, y(FRONT) - y(BACK)); for (const z of [BACK, BACK + 62, BACK + 125, FRONT]) line([l, y(z)], [r, y(z)], tone("--rig-grid"), 1); for (const f of [0, 0.25, 0.5, 0.75, 1]) line([l + (r - l) * f, y(BACK)], [l + (r - l) * f, y(FRONT)], tone("--rig-grid"), 1);
    for (const Y of scene.bars) line([L + 2, Y], [W - 4, Y], tone("--rig-bar"), 2);
  }
  for (const [x, y, a] of scene.fog) { g.globalAlpha = a; g.fillStyle = tone("--fog"); g.beginPath(); g.ellipse(x, y, 90, 22, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
  const all = [...scene.items].sort((a, b) => a.z - b.z || b.y - a.y), near = o => o.beam === "down" && toward(turn(pose(o)).both([0, -1, 0])) > 0;
  for (const o of all) if (!near(o)) beam(g, o, pose(o));
  if (scene.person) { g.save(); g.translate((L + W) / 2, GROUND + 4); g.fillStyle = tone("--t2"); g.fill(new Path2D(PERSON)); g.restore(); }
  for (const o of all) fixture(g, o, pose(o));
  for (const o of all) if (near(o)) beam(g, o, pose(o));
}

// ---------- תנועה ----------
const SPEED = { pan: 220, tilt: 192 }, RAMP = 0.3; // מעלות לשנייה, לפי הנתונים של Sharpy (540 ב-2.45, 250 ב-1.3). ההאצה היא הנחה
const motions = new WeakMap(), still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** התנועה של במה אחת. נשארת גם כשהמסך מצויר מחדש */
export function motionOf(key) { if (!motions.has(key)) motions.set(key, { pose: new Map(), rows: new Set(), hold: false, frame: 0, view: null, canvas: null }); return motions.get(key); }
function step(m, dt) {
  let moved = false; const calm = still();
  for (const o of m.view.scene.items) {
    if (!o.moves) continue; const p = m.pose.get(o.fid);
    if (!p) { m.pose.set(o.fid, { ...aim(o), vpan: 0, vtilt: 0 }); continue; }
    if (m.hold || m.rows.has(o.row)) { p.vpan = p.vtilt = 0; continue; }
    for (const a of ["pan", "tilt"]) {
      const gap = o[a] - p[a], v = "v" + a; if (!gap) { p[v] = 0; continue; } moved = true;
      const push = SPEED[a] / RAMP, want = Math.sign(gap) * Math.min(SPEED[a], Math.sqrt(2 * push * Math.abs(gap))); p[v] += Math.max(-push * dt, Math.min(push * dt, want - p[v]));
      if (calm || Math.abs(gap) < 0.3 && Math.abs(p[v]) < push * dt * 2 || Math.abs(p[v] * dt) >= Math.abs(gap) && Math.sign(p[v]) === Math.sign(gap)) { p[a] = o[a]; p[v] = 0; } else p[a] += p[v] * dt;
    }
  }
  return moved;
}
function render({ box, svg, scene, canvas }, poses) {
  const b = box.getBoundingClientRect(), r = svg.getBoundingClientRect(); if (!b.width || !b.height) return;
  const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(b.width * dpr), hh = Math.round(b.height * dpr), k = Math.min(r.width / scene.W, r.height / scene.H);
  if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; }
  const g = canvas.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, hh);
  g.setTransform(dpr * k, 0, 0, dpr * k, dpr * (r.left - b.left + (r.width - scene.W * k) / 2), dpr * (r.top - b.top + (r.height - scene.H * k) / 2 - scene.top * k)); g.lineJoin = "round"; paint(g, scene, poses);
}
function run(m) {
  if (m.frame) return; let last = performance.now();
  const next = now => { m.frame = 0; if (!m.view?.box.isConnected) return; const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now; const moved = step(m, dt); render(m.view, m.pose); if (moved) m.frame = requestAnimationFrame(next); };
  m.frame = requestAnimationFrame(next);
}
/** מחבר את הציור לשמות ולמספרים. motion = הבמה החיה, שבה הפנסים נוסעים אל הערך. בלי motion: תמונה */
export function stage3(svg, scene, motion) {
  const canvas = motion ? motion.canvas ||= h("canvas", { "aria-hidden": "true" }) : h("canvas", { "aria-hidden": "true" }), view = { svg, scene, canvas };
  const all = motion && scene.items.some(o => o.moves) && h("button", { type: "button", class: "holdall", "aria-pressed": String(motion.hold), "aria-label": "עצירת כל התנועות", onclick: () => { motion.hold = !motion.hold; all.setAttribute("aria-pressed", motion.hold); run(motion); } });
  view.box = h("div", { class: "stage3" }, canvas, svg, all);
  if (motion) { for (const o of scene.items) if (o.moves && !motion.pose.has(o.fid)) motion.pose.set(o.fid, { ...aim(o), vpan: 0, vtilt: 0 }); motion.view = view; run(motion); }
  new ResizeObserver(() => render(view, motion?.pose)).observe(view.box);
  return view.box;
}
/** נגיעה בשם של שורה עוצרת אותה, ונגיעה נוספת משחררת */
export function toggleRow(motion, row) { const on = !motion.rows.delete(row); if (on) motion.rows.add(row); run(motion); return on; }
