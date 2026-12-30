"use strict";
{
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const read = (k, d) => { try { return JSON.parse(localStorage.getItem("fm1." + k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem("fm1." + k, JSON.stringify(v)); return true; } catch { return false; } };
const P = (d, f = "") => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true">${f}<path d="${d}"/></svg>`;
const R = (x, y, w, h, c = "currentColor") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="none"/>`, O = "var(--or)";
const IC = {
  keys: P("M4 10h40v28H4zM17 10v28M31 10v28", R(12, 10, 9, 16) + R(27, 10, 9, 16)), plug: P("M16 6v10M32 6v10M10 16h28v10a14 14 0 0 1-28 0zM24 40v6"), ear: P("M14 20a11 11 0 0 1 22 0c0 9-9 9-9 17a6 6 0 0 1-12 0M20 21a5 5 0 0 1 10 0"), fix: P("M30 6a11 11 0 0 0-9 16L6 37l6 6 15-15a11 11 0 0 0 15-13l-7 6-7-2-1-7z"),
  box: P("M6 15 24 6l18 9v19l-18 9-18-9zM6 15l18 9 18-9M24 24v19"), disc: P("M24 5a19 19 0 1 0 .1 0z", `<circle cx="24" cy="24" r="6" fill="currentColor" stroke="none"/>`), beat: P("M5 40h38", R(6, 22, 8, 14) + R(17, 8, 8, 28) + R(28, 26, 8, 10) + R(39, 15, 5, 21)), wave: P("M4 24c5-22 10-22 15 0s10 22 15 0 6-16 10-16"), back: P("M18 8 6 20l12 12M6 20h22a12 12 0 0 1 0 22H16"),
  x: P("M10 10l28 28M38 10 10 38"), folder: P("M5 38V10h14l5 6h19v22z"), play: P("M14 8v32l26-16z"), copy: P("M16 16h26v26H16zM8 32H6V6h26v2"), open: P("M26 6h16v16M42 6 22 26M20 10H6v32h32V28"), ok: P("M8 25l11 11L41 12"), next: P("M30 8 14 24l16 16"), prev: P("M18 8l16 16-16 16") };

/* ---------- צלילים ---------- */
const b64 = { to: u => btoa(String.fromCharCode(...u)), from: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)) };
let banks = [], extra = {}, cur = read("cur", [0, 7]), V = [], oct = 0;
const K0 = { mod: 0, ratio: 1, fb: 0, cut: 100 }, knobs = { ...K0 }, RT = [.5, 1, 1.41, 2, 3, 3.5, 5, 7]; let vol = read("vol", 80);
function loadBanks() {
  banks = [{ name: "התחלה", data: startBank() }];
  for (const [n, d] of Object.entries({ ...extra, ...read("banks", {}) })) try { const u = b64.from(d); if (u.length === 4096) banks.push({ name: n, data: u, own: true }); } catch {}
  if (!banks[cur[0]]) cur = [0, 7];
  setBank(cur[0], cur[1]);
}
function setBank(i, p = 0) { const d = banks[i].data; V = Array.from({ length: d.length / 128 }, (_, j) => voice(d, j * 128)); cur = [i, Math.min(p, V.length - 1)]; write("cur", cur); fresh(); }
// קובץ syx אחד או כמה ברצף, או החבילה (json: שם ← base64). כל בנק נבדק: גודל, כותרת וסכום ביקורת
function parse(name, u) {
  const out = {}; name = name.replace(/\.\w+$/, "");
  if (u[0] === 123) { for (const [n, d] of Object.entries(JSON.parse(new TextDecoder().decode(u)))) { const x = b64.from(d); if (x.length === 4096 && x.every(b => b < 128)) out[n.slice(0, 40)] = d; } return out; }
  let k = 0; for (let i = 0; i + 4104 <= u.length; i++) if (u[i] === 0xF0 && u[i + 1] === 0x43 && u[i + 3] === 9 && u[i + 4] === 0x20 && u[i + 4103] === 0xF7) {
    const d = u.slice(i + 6, i + 4102); if (d.every(b => b < 128) && (d.reduce((a, b) => a + b, 0) + u[i + 4102]) % 128 === 0) out[(name + (k++ ? " " + k : "")).slice(0, 40)] = b64.to(d); i += 4103; }
  return out;
}
async function addFiles(files) {
  const all = read("banks", {}); let n = 0;
  for (const f of files) { if (f.size > 4e6) continue; try { const r = parse(f.name, new Uint8Array(await f.arrayBuffer())); n += Object.keys(r).length; Object.assign(all, r); } catch {} }
  const ok = !n || write("banks", all); loadBanks(); sheet(!n ? "לא נמצא בנק תקין בקובץ." : ok ? (n === 1 ? "נוסף בנק אחד." : `נוספו ${n} בנקים.`) : "אין מקום לשמור בטלפון.");
}

/* ---------- שמע: תווים מוכנים מראש ברקע ---------- */
const SR = 32000, SEC = 2.5, ORDER = [60, 62, 64, 65, 67, 69, 71, 72, 59, 57, 55, 53, 61, 63, 66, 68, 70, 73, 74, 75, 76, 77, 78, 79, 58, 56, 54];
let ctx, out, filt, gen = 0, cache = new Map(), wk = null, timer, last = 60; const live = new Map();
const patch = () => { const v = V[cur[1]]; return knobs.alg != null ? { ...v, alg: knobs.alg } : v; }, lab = () => ({ mod: knobs.mod, ratio: knobs.ratio, fb: knobs.fb });
try { wk = new Worker("worker.js"); wk.onmessage = e => { const { id, n, d } = e.data; if (id !== gen) return; cache.set(n, d); feed(); }; wk.onerror = () => { wk = null; }; } catch {}
let queue = []; const feed = () => { let n; do n = queue.shift(); while (n != null && cache.has(n)); if (n != null && wk) wk.postMessage({ id: gen, v: patch(), n, sr: SR, sec: SEC, lab: lab() }); };
function fresh() { gen++; cache = new Map(); clearTimeout(timer); timer = setTimeout(() => { queue = ORDER.map(n => n + oct * 12); feed(); }, 60); }
const cutHz = () => knobs.cut >= 100 ? 20000 : 120 * 2 ** (knobs.cut / 100 * 7.2);
function audio() { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" }); out = ctx.createGain(); filt = ctx.createBiquadFilter(); filt.type = "lowpass"; filt.connect(out); const c = ctx.createDynamicsCompressor(); out.connect(c).connect(ctx.destination); mix(); } if (ctx.state !== "running") ctx.resume(); return ctx; }
const mix = () => { if (ctx) { out.gain.setTargetAtTime((vol / 100) ** 2 * .7, ctx.currentTime, .02); filt.frequency.setTargetAtTime(cutHz(), ctx.currentTime, .02); } };
function start(n, at = 0) { audio(); let d = cache.get(n); if (!d) { d = render(patch(), n, SR, SEC, lab()); cache.set(n, d); } const b = ctx.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.connect(g).connect(filt); s.start(at); return { s, g }; }
const stop = (h, at = ctx.currentTime) => { h.g.gain.setTargetAtTime(0, at, .09); h.s.stop(at + .7); };
const lit = (n, on) => $(`.keys [data-n="${n}"]`)?.classList.toggle("on", on);
const down = (id, n) => { if (live.has(id)) return; last = n; live.set(id, { n, h: start(n + oct * 12) }); lit(n, true); }, up = id => { const l = live.get(id); if (l) { stop(l.h); lit(l.n, false); live.delete(id); } };
const allUp = () => [...live.keys()].forEach(up);
function demo() { audio(); const v = V[cur[1]].name, low = /BASS|TB|303|KICK|BD|DRUM/i.test(v), s = /KICK|SNARE|HAT|BD|SN/i.test(v) ? [48, 48, 48, 48] : low ? [48, 48, 51, 55, 53, 48] : [60, 64, 67, 72], t = ctx.currentTime + .06; s.forEach((n, i) => { const h = start(n, t + i * .3); stop(h, t + i * .3 + .5); }); }
let echoT; const echo = () => { fresh(); clearTimeout(echoT); echoT = setTimeout(() => { if (tab() === "play" && !live.size) { const h = start(last + oct * 12); stop(h, ctx.currentTime + .6); } }, 160); };

/* ---------- המכשיר ---------- */
const WH = [53, 55, 57, 59, 60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79], BL = [[54, "OP1", 2], [56, "OP2", 4], [58, "OP3", 6], [61, "OP4", 10], [63, "OP5", 12], [66, "OP6", 16], [68, "PIT", 18], [70, "GLO", 20], [73, "MONO", 24], [75, "POLY", 26], [78, "", 30]];
const key = (n, l, w, c) => { const p = c > 16 || (w && c > 15) ? 1 : 0; return `<i data-n="${n}" class="${w ? "w" : ""}" style="grid-row:${p * 2 + (w ? 2 : 1)};grid-column-start:${p ? c - 16 : c};--lc:${c};--lr:${w ? 2 : 1}">${l}</i>`; };
const LK = [["MASTER", "עוצמה"], ["SELECT", "בנק"], ["PRESETS", "צליל"], ["ALGO", "אלגוריתם"]], KK = [["mod", "1 דוחף"], ["ratio", "2 יחס"], ["fb", "3 פידבק"], ["cut", "4 פילטר"]];
const kb = (k, t, box) => `<div class="kb"><label${box ? ` for="v-${k}"` : ""}>${t}</label><div class="knob" data-k="${k}" role="slider" tabindex="0" aria-label="${t}"></div>${box ? `<input id="v-${k}" data-v="${k}" inputmode="decimal" autocomplete="off" aria-label="${t}, ערך">` : ""}</div>`;
let hint = "";
function device() {
  $("#view").innerHTML = `<div class="dev"><div class="lcd"><button data-a="sheet" aria-label="בחירת צליל"><span id="nm"></span><svg id="alg" viewBox="0 0 180 112" aria-hidden="true"></svg><small id="ft"></small></button></div><div class="left">${LK.map(([k, t]) => kb(k, k)).join("")}</div><div class="say" id="say" role="status"></div><div class="k4">${KK.map(([k, t]) => kb(k, t, true)).join("")}</div><div class="btn">${["FX", "SEL", "ENV", "LFO", "EDIT", "GLO", "HOME", "SAVE", "ARP", "SEQ", "PLAY", "REC"].map(b => `<button data-c="${b}">${b}</button>`).join("")}</div><div class="bar"><button data-a="oct-">OCT-</button><button data-a="oct+">OCT+</button><button data-a="sheet">${IC.folder}צלילים</button><button data-a="demo" aria-label="השמעת דוגמה">${IC.play}</button></div><div class="keys" id="keys" role="group" aria-label="קלידים">${BL.map(([n, l, c]) => key(n, l, 0, c)).join("") + WH.map((n, i) => key(n, "", 1, i * 2 + 1)).join("")}</div></div>`;
  say(hint || "לסובב נוב, או ללחוץ על לחצן ולקרוא מה הוא עושה."); hint = "";
  const K = $("#keys"), at = e => +document.elementFromPoint(e.clientX, e.clientY)?.closest("#keys [data-n]")?.dataset.n || 0;
  K.onpointerdown = e => { e.preventDefault(); const n = at(e); if (n) { try { K.setPointerCapture(e.pointerId); } catch {} down("p" + e.pointerId, n); } };
  K.onpointermove = e => { const id = "p" + e.pointerId, l = live.get(id); if (!l) return; const n = at(e); if (n && n !== l.n) { up(id); down(id, n); } };
  K.onpointerup = K.onpointercancel = e => up("p" + e.pointerId); K.oncontextmenu = e => e.preventDefault();
  document.querySelectorAll(".knob").forEach(turn); document.querySelectorAll("[data-v]").forEach(i => { i.onfocus = () => i.select(); i.onkeydown = e => { if (e.key === "Enter") i.blur(); }; i.onblur = () => { const v = parseFloat(i.value); if (Number.isFinite(v) && v !== knobs[i.dataset.v]) { put(i.dataset.v, i.dataset.v === "ratio" ? RT.indexOf(RT.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a)) : v); echoIf(i.dataset.v); } paint(); }; });
  paint();
}
const say = (t, b) => { const s = $("#say"); if (s) s.innerHTML = `<span>${b ? `<b>${esc(b)}</b> ` : ""}${esc(t)}</span>`; };
const RNG = { MASTER: () => [0, 100], SELECT: () => [0, Math.max(1, banks.length - 1)], PRESETS: () => [0, V.length - 1], ALGO: () => [0, 31], mod: () => [-60, 20], ratio: () => [0, 7], fb: () => [0, 7], cut: () => [0, 100] };
const get = k => ({ MASTER: () => vol, SELECT: () => cur[0], PRESETS: () => cur[1], ALGO: () => patch().alg, ratio: () => RT.indexOf(knobs.ratio) })[k]?.() ?? knobs[k];
function put(k, v) {
  const [lo, hi] = RNG[k](); v = Math.round(Math.min(hi, Math.max(lo, v))); if (v === get(k)) return;
  if (k === "MASTER") { vol = v; write("vol", v); mix(); } else if (k === "SELECT") { if (banks[v]) { reset(); setBank(v); } } else if (k === "PRESETS") { reset(); setBank(cur[0], v); } else if (k === "ALGO") { knobs.alg = v; fresh(); } else if (k === "cut") { knobs.cut = v; mix(); } else { knobs[k] = k === "ratio" ? RT[v] : v; fresh(); }
  paint();
}
const reset = () => { Object.assign(knobs, K0); delete knobs.alg; mix(); }, echoIf = k => { if (k !== "MASTER") { audio(); echo(); } };
// סיבוב לפי הזווית של האצבע, או גרירה ישרה למעלה ולמטה. כמו הנוב בבמה ובתופים
function turn(el) {
  const k = el.dataset.k, name = LK.find(x => x[0] === k)?.[1] || KK.find(x => x[0] === k)[1]; let d = null;
  el.onpointerdown = e => { e.preventDefault(); el.focus({ preventScroll: true }); try { el.setPointerCapture(e.pointerId); } catch {} audio(); say(CTRL[k], LK.some(x => x[0] === k) ? k : name); const r = el.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2; d = { cx, cy, x: e.clientX, y: e.clientY, v: get(k), was: get(k), mid: Math.hypot(e.clientX - cx, e.clientY - cy) < 12, a: Math.atan2(e.clientY - cy, e.clientX - cx) }; };
  el.onpointermove = e => { if (!d) return; const dx = e.clientX - d.x, dy = d.y - e.clientY, [lo, hi] = RNG[k](); if (!d.mode) { if (Math.hypot(dx, dy) < 6) return; d.mode = d.mid || Math.abs(dy) > Math.abs(dx) * 1.6 ? "line" : "turn"; }
    if (d.mode === "line") { if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy)) return put(k, d.was + dy / 160 * (hi - lo)); d.mode = "turn"; d.v = get(k); d.a = null; }
    const px = e.clientX - d.cx, py = e.clientY - d.cy; if (Math.hypot(px, py) < 12) { d.a = null; return; } const a = Math.atan2(py, px); if (d.a !== null) { let t = a - d.a; if (t > Math.PI) t -= 2 * Math.PI; if (t < -Math.PI) t += 2 * Math.PI; d.v = Math.min(hi, Math.max(lo, d.v + t * 180 / Math.PI / 270 * (hi - lo))); put(k, d.v); } d.a = a; };
  el.onpointerup = el.onpointercancel = () => { if (d && d.was !== get(k)) echoIf(k); d = null; };
  el.onkeydown = e => { const s = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (s) { e.preventDefault(); put(k, get(k) + s); say(CTRL[k], name); echoIf(k); } };
}
function paint() {
  if (!$("#nm")) return; const v = patch(); $("#nm").textContent = String(cur[1] + 1).padStart(3, "0") + " " + v.name; $("#ft").textContent = "ALG " + (v.alg + 1); drawAlg(v.alg);
  document.querySelectorAll(".knob").forEach(el => { const k = el.dataset.k, [lo, hi] = RNG[k](), x = get(k); el.style.setProperty("--a", ((x - lo) / (hi - lo) * 270 - 135).toFixed(1) + "deg"); el.setAttribute("aria-valuemin", lo); el.setAttribute("aria-valuemax", hi); el.setAttribute("aria-valuenow", x); });
  document.querySelectorAll("[data-v]").forEach(i => { if (document.activeElement !== i) i.value = knobs[i.dataset.v]; });
}
function drawAlg(a) {
  const G = graph(a), lev = {}, dep = n => lev[n] ??= G.car.includes(n) ? 0 : 1 + Math.max(...G.e.filter(e => e[0] === n).map(e => dep(e[1]))), N = [1, 2, 3, 4, 5, 6], pos = {}; N.forEach(dep);
  [...G.car].sort((x, y) => x - y).forEach((n, i) => pos[n] = 180 * (i + .5) / G.car.length);
  for (let d = 1; d < 5; d++) { const by = {}; N.filter(n => lev[n] === d).forEach(n => { const t = G.e.find(e => e[0] === n && lev[e[1]] === d - 1)[1]; (by[t] ??= []).push(n); }); for (const t in by) by[t].forEach((n, i) => pos[n] = Math.max(12, Math.min(168, pos[t] + (i - (by[t].length - 1) / 2) * 30))); }
  const y = n => 98 - lev[n] * 28, c = n => G.car.includes(n);
  $("#alg").innerHTML = G.e.map(([p, q]) => `<line x1="${pos[p]}" y1="${y(p)}" x2="${pos[q]}" y2="${y(q)}" stroke-width="2"/>`).join("") + N.map(n => `<g class="${c(n) ? "c" : ""}"><rect x="${pos[n] - 11}" y="${y(n) - 10}" width="22" height="20" rx="4"/><text x="${pos[n]}" y="${y(n) + 5}" text-anchor="middle" font-size="14" font-weight="700">${n}</text></g>`).join("");
}

/* ---------- בחירת צליל ---------- */
function sheet(msg = "") {
  if ($("#sheet").hidden) history.pushState({ sheet: 1 }, ""); allUp();
  $("#sheet").hidden = false; $("#sheet").innerHTML = `<div class="hd"><i></i><b>${esc(banks[cur[0]].name)}</b><button data-a="close" aria-label="סגירה">${IC.x}</button></div><div class="bd" style="padding-top:8px">${msg ? `<p class="see" role="status">${esc(msg)}</p>` : ""}<div class="pt">${V.map((v, i) => `<button data-p="${i}"${i === cur[1] ? ' aria-current="true"' : ""}>${esc(v.name)}</button>`).join("")}</div><h2 style="font-size:22px">בנקים</h2>${banks.map((b, i) => `<button class="li" data-b="${i}"${i === cur[0] ? ' aria-current="true"' : ""}><span>${esc(b.name)}</span><small>${b.data.length / 128} צלילים</small></button>`).join("")}<button class="b w" data-a="pick">${IC.folder}להוסיף מקובץ</button><input id="file" type="file" multiple hidden><p class="cap">קובץ syx של DX7, או החבילה ״FM-1 צלילים״. הכול נשמר רק בטלפון.</p></div>`;
  $("#file").onchange = e => addFiles([...e.target.files]);
}

/* ---------- מדריכים: מסך לכל שלב ---------- */
let done = read("done", {}); const isDone = (g, i) => !!done[g + i], count = g => GUIDES[g].s.filter((_, i) => isDone(g, i)).length;
const adr = a => a ? `<div class="adr"><code id="adr">${esc(a)}</code><button data-a="copy" data-t="adr" aria-label="העתקה">${IC.copy}</button>${a.startsWith("https") ? `<a href="${esc(a)}" target="_blank" rel="noopener" aria-label="פתיחה">${IC.open}</a>` : ""}</div>` : "";
function install() {
  const nx = INSTALL.find(g => count(g) < GUIDES[g].s.length);
  $("#view").innerHTML = `<div class="pg"><h1 class="ttl">מה עושים עכשיו?</h1><div class="sq">${INSTALL.map(g => { const G = GUIDES[g], c = count(g), n = G.s.length; return `<button data-g="${g}" class="${g === nx ? "next" : ""}">${IC[G.ic]}<span>${G.n}</span><small>${c === n ? "בוצע" : c ? `${c} מתוך ${n}` : G.w || `${n} שלבים`}</small></button>`; }).join("")}</div></div>`;
}
function step(g, i) {
  const G = GUIDES[g], s = G.s[i], end = i === G.s.length - 1;
  $("#view").innerHTML = `<div class="one"><div class="hd"><i></i><span>${G.n}</span><button data-a="${g === "learn" ? "play" : "home"}" aria-label="סגירה">${IC.x}</button></div><div class="seg" role="img" aria-label="שלב ${i + 1} מתוך ${G.s.length}">${G.s.map((_, j) => `<i class="${j === i ? "now" : isDone(g, j) ? "on" : ""}"></i>`).join("")}</div><div class="bd"><h2>${s.t}</h2><div>${s.h}</div>${adr(s.adr)}${s.more ? `<div style="margin-top:14px">${s.more}</div>` : ""}${s.code ? `<button class="b w" data-a="hydra">${IC.copy}<span>להעתיק את הקוד</span></button>` : ""}${s.play != null ? `<button class="b w" data-a="try" data-i="${i}">${IC.keys}לנסות על המכשיר</button>` : ""}${s.see ? `<div class="see"><b>מה אמור לקרות</b>${s.see}</div>` : ""}${s.cap ? `<p class="cap">${s.cap}</p>` : ""}</div><div class="ft">${i ? `<button class="b" data-a="prev" aria-label="לשלב הקודם">${IC.prev}</button>` : "<i></i>"}<button class="b go" data-a="did">${end ? `${IC.ok}סיימתי` : `עשיתי, הלאה${IC.next}`}</button></div></div>`;
}
const firstOpen = g => { const i = GUIDES[g].s.findIndex((_, i) => !isDone(g, i)); return i < 0 ? 0 : i; };
function fix() { $("#view").innerHTML = `<div class="pg"><h1 class="ttl">מה לא עובד?</h1>${FIX.map(([q, a]) => `<details><summary>${q}</summary><div class="fx">${a}</div></details>`).join("")}<p class="cap">נכתב ב-30.12.2026 לפי המסמכים של היצרן והקהילה, ועוד לא נוסה על מכשיר. הצלילים שבאפליקציה הם קירוב, בלי LFO ואפקטים.</p></div>`; }

/* ---------- ניווט ---------- */
const TABS = [["play", "keys", "לנגן"], ["install", "plug", "להתקין"], ["learn", "ear", "ללמוד"], ["fix", "fix", "תקלות"]], tab = () => { const h = location.hash.slice(1).split("/"); return h[0] === "g" ? (h[1] === "learn" ? "learn" : "install") : TABS.some(t => t[0] === h[0]) ? h[0] : "play"; };
const go = h => { if (location.hash === "#" + h) route(); else location.hash = h; };
function route() {
  allUp(); $("#sheet").hidden = true; const t = tab(), h = location.hash.slice(1).split("/");
  $("#tabs").innerHTML = TABS.map(([k, ic, n]) => `<button data-tab="${k}"${k === t ? ' aria-current="page"' : ""}>${IC[ic]}<span>${n}</span></button>`).join("");
  if (h[0] === "g" && Object.hasOwn(GUIDES, h[1]) && GUIDES[h[1]].s[+h[2]]) step(h[1], +h[2]); else if (t === "install") install(); else if (t === "learn") step("learn", firstOpen("learn")); else if (t === "fix") fix(); else device(); $("#view").scrollTop = 0;
}
const where = () => { const h = location.hash.slice(1).split("/"); return h[0] === "g" ? [h[1], +h[2]] : ["learn", firstOpen("learn")]; };
async function copy(t, b) { let ok = true; try { await navigator.clipboard.writeText(t); } catch { ok = false; } if (ok) { const s = b.querySelector("span"); if (s) s.textContent = "הועתק"; else b.innerHTML = IC.ok; } }
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const { a, c, g, p } = b.dataset;
  if (b.dataset.tab) go(b.dataset.tab); else if (g) go(`g/${g}/${firstOpen(g)}`);
  else if (c) { document.querySelectorAll(".btn .on").forEach(x => x.classList.remove("on")); b.classList.add("on"); say(CTRL[c], c); if (c === "HOME") { reset(); fresh(); paint(); } if (c === "PLAY") demo(); }
  else if (p != null) { reset(); setBank(cur[0], +p); sheet(); demo(); } else if (b.dataset.b != null) { reset(); setBank(+b.dataset.b); sheet(); $("#sheet .bd").scrollTop = 0; }
  else if (a === "sheet") sheet(); else if (a === "close") history.back(); else if (a === "pick") $("#file").click(); else if (a === "demo") demo();
  else if (a === "oct-" || a === "oct+") { allUp(); oct = Math.max(-3, Math.min(3, oct + (a === "oct+" ? 1 : -1))); fresh(); say(`אוקטבה ${oct > 0 ? "+" + oct : oct}. במכשיר: שני הכפתורים יחד מאפסים.`, "OCT"); }
  else if (a === "home") go("install"); else if (a === "play") go("play"); else if (a === "copy") copy($("#" + b.dataset.t).textContent, b); else if (a === "hydra") copy(HY, b);
  else if (a === "try") { const [G, i] = where(), s = GUIDES[G].s[i]; reset(); setBank(0, s.play); hint = s.hint || ""; go("play"); }
  else if (a === "prev") { const [G, i] = where(); go(`g/${G}/${i - 1}`); }
  else if (a === "did") { const [G, i] = where(); done[G + i] = 1; write("done", done); if (i + 1 < GUIDES[G].s.length) go(`g/${G}/${i + 1}`); else go(G === "learn" ? "play" : "install"); }
});
const QW = { KeyA: 60, KeyW: 61, KeyS: 62, KeyE: 63, KeyD: 64, KeyF: 65, KeyT: 66, KeyG: 67, KeyY: 68, KeyH: 69, KeyU: 70, KeyJ: 71, KeyK: 72 };
addEventListener("keydown", e => { if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && QW[e.code] && tab() === "play" && e.target.tagName !== "INPUT") down(e.code, QW[e.code]); }); addEventListener("keyup", e => up(e.code)); addEventListener("blur", allUp);
document.addEventListener("visibilitychange", () => { if (document.hidden) allUp(); });
addEventListener("hashchange", route); addEventListener("popstate", () => { if (!history.state?.sheet) $("#sheet").hidden = true; if ($("#nm")) paint(); });
loadBanks(); route();
window.addBanks = o => { extra = o; loadBanks(); paint(); }; // לעותק הפרטי, שמגיע עם בנקים
if ("serviceWorker" in navigator && location.protocol === "https:") { const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register("sw.js"); let once = false; navigator.serviceWorker.addEventListener("controllerchange", () => { if (had && !once && !live.size && tab() === "play" && $("#sheet").hidden) { once = true; location.reload(); } }); }
}
