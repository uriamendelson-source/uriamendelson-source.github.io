// Sync to a private GitHub repo (one file per item: items/<id>.json, img/<id>.jpg).
// Config (repo + token) lives only on this device (localStorage). Never in code, never in the public site repo.
import * as db from "./db.js";
import { dropImgUrl } from "./ui.js";

const K = { cfg: "taste-sync", dirty: "taste-dirty", del: "taste-deleted", shas: "taste-shas", status: "taste-sync-status" };
const rd = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const wr = (k, v) => localStorage.setItem(k, JSON.stringify(v));

export const getCfg = () => rd(K.cfg, null);
export function setCfg(repo, token) {
  repo = (repo || "").trim().replace(/^https:\/\/github\.com\//, "").replace(/\.git$/, "").replace(/\/$/, "");
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error("שם הריפו צריך להיות בצורה בעלים/שם");
  if (!token || token.length < 20) throw new Error("המפתח קצר מדי");
  wr(K.cfg, { repo, token: token.trim() });
}
export function clearCfg() { [K.cfg, K.dirty, K.del, K.shas, K.status].forEach(k => localStorage.removeItem(k)); }
export const pendingCount = () => Object.keys(rd(K.dirty, {})).length + rd(K.del, []).length;
export const lastStatus = () => rd(K.status, null); // {ok, at, msg}

export function markDirty(id, { img = false } = {}) {
  const d = rd(K.dirty, {}); d[id] = { img: !!(img || (d[id] && d[id].img)), v: Date.now() + Math.random() }; wr(K.dirty, d);
  wr(K.del, rd(K.del, []).filter(x => x !== id));
  schedule();
}
export function markDeleted(id) {
  const d = rd(K.dirty, {}); delete d[id]; wr(K.dirty, d);
  const l = rd(K.del, []); if (!l.includes(id)) l.push(id); wr(K.del, l);
  schedule();
}

let fetchImpl = (...a) => fetch(...a);
export function _setFetch(f) { fetchImpl = f; }

async function gh(path, { method = "GET", body, raw = false } = {}) {
  const c = getCfg(); if (!c) throw new Error("לא הוגדר סנכרון");
  return fetchImpl(`https://api.github.com/repos/${c.repo}${path}`, {
    method,
    cache: "no-store", // GitHub lets the browser keep answers for a minute: an old list would undo a newer change
    headers: { Authorization: `Bearer ${c.token}`, Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
}
function b64(u8) { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
function unb64(s) { const bin = atob(s.replace(/\s/g, "")), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
const shas = () => rd(K.shas, {});
const setSha = (p, s) => { const m = shas(); if (s) m[p] = s; else delete m[p]; wr(K.shas, m); };

async function putFile(path, bytes, msg) {
  let sha = shas()[path];
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await gh(`/contents/${path}`, { method: "PUT", body: { message: msg, content: b64(bytes), ...(sha ? { sha } : {}) } });
    if (res.ok) { setSha(path, (await res.json()).content.sha); return; }
    if ((res.status === 422 || res.status === 409) && attempt === 0) {
      const g = await gh(`/contents/${path}`);
      sha = g.ok ? (await g.json()).sha : undefined; continue;
    }
    throw new Error(`GitHub ${res.status}`);
  }
}
async function delFile(path) {
  const g = await gh(`/contents/${path}`);
  if (g.status === 404) { setSha(path, null); return; }
  if (!g.ok) throw new Error(`GitHub ${g.status}`);
  const res = await gh(`/contents/${path}`, { method: "DELETE", body: { message: "delete " + path, sha: (await g.json()).sha } });
  if (!res.ok && res.status !== 404) throw new Error(`GitHub ${res.status}`);
  setSha(path, null);
}

export async function push() {
  let n = 0; const errs = [];
  const te = new TextEncoder();
  const dirty = rd(K.dirty, {});
  // remove an entry only if it was not marked again since this push read it
  const done = id => { const now = rd(K.dirty, {}); if (now[id] && now[id].v === dirty[id].v) { delete now[id]; wr(K.dirty, now); } };
  for (const id of Object.keys(dirty)) {
    try {
      const it = await db.get("items", id);
      if (!it) { done(id); continue; }
      if (dirty[id].img && it.image) { const im = await db.get("images", id); if (im) await putFile(`img/${id}.jpg`, new Uint8Array(await im.blob.arrayBuffer()), "img " + id); }
      await putFile(`items/${id}.json`, te.encode(JSON.stringify(it, null, 2)), "item " + id);
      done(id); n++;
    } catch (e) { errs.push(e.message); }
  }
  for (const id of rd(K.del, [])) {
    try { await delFile(`items/${id}.json`); await delFile(`img/${id}.jpg`); wr(K.del, rd(K.del, []).filter(x => x !== id)); n++; } catch (e) { errs.push(e.message); }
  }
  if (errs.length) throw new Error(errs[0]);
  return n;
}

export async function pull() {
  const res = await gh("/git/trees/HEAD?recursive=1");
  if (res.status === 409 || res.status === 404) return 0; // empty repo
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  const tree = (await res.json()).tree || [];
  const dirty = rd(K.dirty, {}), del = rd(K.del, []), known = shas(), seen = new Set();
  const imgSha = new Map(tree.filter(t => /^img\/.+\.jpg$/.test(t.path)).map(t => [t.path, t.sha]));
  let n = 0;
  for (const t of tree) {
    const m = /^items\/([0-9A-Za-z-]{6,40})\.json$/.exec(t.path); if (!m) continue;
    const id = m[1]; seen.add(t.path);
    const ip = `img/${id}.jpg`, isha = imgSha.get(ip);
    const newImg = !!isha && !!known[ip] && known[ip] !== isha; // replaced on another device, even if the item itself reads the same
    if (rd(K.dirty, {})[id] || del.includes(id) || (known[t.path] === t.sha && !newImg)) continue;
    const br = await gh(`/git/blobs/${t.sha}`); if (!br.ok) throw new Error(`GitHub ${br.status}`);
    let it; try { it = JSON.parse(new TextDecoder().decode(unb64((await br.json()).content))); } catch (e) { continue; }
    if (!it || it.id !== id || typeof it.url !== "string" || (it.url && !/^https?:\/\//.test(it.url))) continue;
    if (it.image && ((isha && known[ip] !== isha) || !(await db.get("images", id)))) {
      const ir = await gh(`/contents/${ip}`, { raw: true });
      if (ir.ok) { const b = new Uint8Array(await ir.arrayBuffer()); if (b[0] === 0xFF && b[1] === 0xD8 && !rd(K.dirty, {})[id]) { await db.put("images", { id, blob: new Blob([b], { type: "image/jpeg" }) }); dropImgUrl(id); setSha(ip, isha); } }
    }
    if (rd(K.dirty, {})[id]) continue; // changed here while it was downloading: the next push wins
    await db.put("items", it); setSha(t.path, t.sha); n++;
  }
  // removed on another device
  for (const p of Object.keys(known)) {
    const m = /^items\/(.+)\.json$/.exec(p);
    if (m && !seen.has(p) && !dirty[m[1]]) { await db.del("items", m[1]); await db.del("images", m[1]); setSha(p, null); setSha(`img/${m[1]}.jpg`, null); n++; }
  }
  return n;
}

let running = null, timer = null;
export function schedule() { if (!getCfg()) return; clearTimeout(timer); timer = setTimeout(() => { syncNow().catch(() => {}); }, 1500); }
export function syncNow() {
  if (!getCfg()) return Promise.reject(new Error("לא הוגדר סנכרון"));
  if (running) return running;
  running = (async () => {
    try {
      const up = await push(), down = await pull();
      wr(K.status, { ok: true, at: Date.now(), msg: `עלו ${up}, ירדו ${down}` });
      if (pendingCount()) setTimeout(schedule, 0); // changed while this run was busy
      return { up, down };
    } catch (e) { wr(K.status, { ok: false, at: Date.now(), msg: e.message }); throw e; }
    finally { running = null; }
  })();
  return running;
}
export async function testConnection() {
  const r = await gh("");
  if (r.status === 401) throw new Error("המפתח לא תקין או פג תוקף");
  if (r.status === 404) throw new Error("הריפו לא נמצא, או שהמפתח לא נותן גישה אליו");
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  const j = await r.json();
  if (!j.private) throw new Error("הריפו ציבורי. חייב להיות פרטי");
  if (j.permissions && !j.permissions.push) throw new Error("למפתח אין הרשאת כתיבה (Contents: Read and write)");
  return j.full_name;
}
