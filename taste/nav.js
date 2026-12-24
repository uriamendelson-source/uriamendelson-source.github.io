// One step back in every state. Every screen, and every window open above it, is one entry in the browser history.
// So Android's back button, the back gesture and our own close buttons all take the same single step,
// and the app closes only from the first screen, when nothing is open above it.
const SEEN = "taste-seen"; // this window only: what is showing now, for the next page that loads in it
const HOME = { v: "home", arg: null, layers: [] };
let cur = { v: "home", arg: null };
let open = [];                    // windows, bottom to top: [{key, close}]
let draw = async () => {};        // (v, arg) draws a screen
let reopen = async () => false;   // (key) opens a window again after a reload; false = it cannot

export const current = () => cur;
export const hasWindow = () => open.length > 0;
const entry = () => ({ v: cur.v, arg: cur.arg, layers: open.map(l => l.key) });
const stateOf = s => (s && typeof s.v === "string" && Array.isArray(s.layers) ? s : HOME);
const sign = s => JSON.stringify([s.v, s.arg, s.layers]);
const mark = () => sessionStorage.setItem(SEEN, JSON.stringify({ sign: sign(entry()), state: stateOf(history.state) }));
const readSeen = () => { try { return JSON.parse(sessionStorage.getItem(SEEN)) || {}; } catch (e) { return {}; } };

// The browser steps back a moment after it is asked to. Whatever we do meanwhile waits for it, in order.
const jobs = []; let moving = false, timer = null;
function step(job) { jobs.push(job); next(); }
function next() { while (!moving && jobs.length) jobs.shift()(); if (!moving) mark(); }
function arrived() { clearTimeout(timer); moving = false; next(); }
function back(n) { step(() => { moving = true; timer = setTimeout(arrived, 1000); history.go(-n); }); }

// ---- windows: the add sheet, an item, the delete question, the sync form ----
// close() only hides the window. It runs on every way out: our button, the back button, a change of screen.
// restored: the window is opened again for an entry that already exists, so no new entry is added.
export function openLayer(key, close, restored = false) {
  const l = { key, close }; open.push(l);
  if (!restored) { const s = entry(); step(() => history.pushState(s, "")); }
  return l;
}
function closeFrom(i) { const gone = open.splice(i).reverse(); gone.forEach(l => l.close()); return gone.length; }
export function closeLayer(l) { const i = open.indexOf(l); if (i >= 0) back(closeFrom(i)); }
export function closeAll() { if (open.length) back(closeFrom(0)); }

// ---- screens ----
export function goTo(v, arg = null) {
  closeAll();
  if (cur.v !== v || cur.arg !== arg) {
    const y = window.scrollY;
    cur = { v, arg };
    const s = entry();
    step(() => { history.replaceState({ ...stateOf(history.state), y }, ""); history.pushState(s, ""); });
  }
  window.scrollTo(0, 0);
  return draw(v, arg);
}

// The window of this entry is gone (after a reload, or a step forward): open it again, or step over the entry
async function bringBack(to) {
  for (const key of to.layers.slice(open.length)) if (!(await reopen(key))) { history.back(); return; }
}
// The browser moved to another entry: make the page match it
async function land(state) {
  const to = stateOf(state);
  let k = 0; while (k < open.length && open[k].key === to.layers[k]) k++;
  closeFrom(k); mark();
  if (to.v !== cur.v || to.arg !== cur.arg) {
    const mine = cur = { v: to.v, arg: to.arg };
    mark();
    await draw(to.v, to.arg);
    if (cur !== mine) return;
    window.scrollTo(0, to.y || 0);
  }
  await bringBack(to);
}

// Every share loads the page again on top of the last one, so the entries behind it may show the very same screen.
// n tells them apart, dup counts them, and one step back passes over all of them. first: the window itself was opened
// by a share, so its first entry is the shelf (floor: that entry is the last one in the count).
function passSame() {
  const s = stateOf(history.state), seen = readSeen();
  if (seen.sign !== sign(s) || seen.state.n === s.n) return false; // another screen, or this very entry (the phone closed the app and opened it again)
  if (s.first) { history.replaceState(HOME, ""); land(HOME); } // nothing further back: go home, not out
  else history.go(-(s.dup || 0) - (s.floor ? 0 : 1));
  return true;
}
// A window opened by a share: back returns to the app that shared, until the user touches this one. From the first
// tap on, home is behind the shelf. It must be a real tap: the browser skips entries that a page adds on its own.
function homeBehind() {
  const s = history.state;
  if (s && s.first) { history.replaceState(HOME, ""); history.pushState({ ...HOME, v: s.v }, ""); mark(); }
}

// shared: the page was opened by a share, and starts at the shelf
export async function start(drawScreen, reopenWindow, shared) {
  draw = drawScreen; reopen = reopenWindow;
  history.scrollRestoration = "manual";
  window.addEventListener("popstate", e => { if (moving) arrived(); else land(e.state); });
  window.addEventListener("pageshow", e => { if (e.persisted && !passSame()) mark(); });
  const how = performance.getEntriesByType("navigation")[0];
  const returned = !!how && how.type === "back_forward";
  const url = location.search.includes("shared") ? "/taste/" : undefined; // a reload must not look like a new share
  let s = stateOf(history.state);
  if (shared && !history.state) {
    s = { ...HOME, v: "shelf", n: Date.now() };
    const seen = readSeen();
    if (!seen.sign) s.first = true;
    else if (seen.sign === sign(s)) { s.dup = (seen.state.dup || 0) + 1; s.floor = !!(seen.state.first || seen.state.floor); }
  }
  history.replaceState(s, "", url);
  window.addEventListener("click", homeBehind, { capture: true, once: true });
  const mine = cur = { v: s.v, arg: s.arg };
  const passing = returned && passSame();
  if (!passing) mark();
  await draw(cur.v, cur.arg);
  if (!passing && cur === mine && !open.length) await bringBack(s); // unless the user already moved on
}
