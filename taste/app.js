import * as db from "./db.js";
import { openCapture } from "./capturesheet.js";
import { renderHome } from "./home.js";
import { renderShelf } from "./shelf.js";
import { renderSort } from "./sort.js";
import { renderSources } from "./sources.js";
import { icon, el } from "./ui.js";
import { loadItems } from "./items.js";
import { saveShared } from "./shared.js";
import { openItem } from "./shelf.js";
import { toast } from "./ui.js";
import { getCfg, syncNow } from "./sync.js";
import { completeImages, linkKind, canFetch } from "./linkimage.js";
import { start, goTo, current, hasWindow } from "./nav.js";

const view = document.getElementById("view");
const TABS = [["home", "בית", "home"], ["shelf", "מדף", "grid"], ["sort", "מיון", "cards"], ["sources", "מקורות", "compass"]];
const go = (name, arg) => goTo(name, arg);

// draws a screen. Which screen comes before or after it is the business of nav.js
async function drawScreen(name, arg) {
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("on", t.dataset.v === name));
  // מסך חדש בכל מעבר: ציור ישן שעוד ממתין לנתונים נכתב למקום שכבר הוסר, ולא מכפיל את המסך
  const box = el("div"); view.replaceChildren(box);
  if (name === "home") await renderHome(box, go);
  else if (name === "shelf") await renderShelf(box);
  else if (name === "sort") await renderSort(box, () => {});
  else if (name === "sources") renderSources(box, arg);
  if (new URLSearchParams(location.search).get("check") === "1") {
    const c = await import("./check.js");
    setTimeout(async () => c.showReport(await c.runCheck(await loadItems())), 300);
  }
}

// draw the current screen again without losing the scroll position
async function redraw() {
  const c = current(), y = window.scrollY;
  view.style.minHeight = view.offsetHeight + "px"; // hold the page open, or the browser jumps to the top
  await drawScreen(c.v, c.arg);
  view.style.minHeight = "";
  if (current() === c) window.scrollTo(0, y);
}
// after data arrived in the background: only home and shelf, and never under an open window
async function refresh() {
  if ((current().v === "home" || current().v === "shelf") && !hasWindow()) await redraw();
}
async function openById(id, restored) {
  const it = await db.get("items", id);
  if (it) openItem(it, redraw, restored);
  return !!it;
}
// nav.js asks to open a window again after a reload. Only an item can: a half-filled form is not kept
const reopen = async key => key.startsWith("item:") && openById(key.slice(5), true);
const edit = id => ({ label: "ערוך", fn: () => openById(id) });
// images from links come in the background; the save itself never waits for them
async function fillImages(sharedId) {
  const res = await completeImages();
  if (res.added.length) await refresh();
  if (res.failed.includes(sharedId)) toast("לא הגיעה תמונה. אנסה שוב בפתיחה הבאה", edit(sharedId));
  else if (res.none.includes(sharedId)) toast("אין תמונה בקישור הזה. אפשר להוסיף מתוך הפריט", edit(sharedId));
}
// what to say after a share: never fail quietly when the site gives no image
function savedMessage(r) {
  const k = !r.item.image && linkKind(r.item.url);
  if (k && k.site === "arena-page") return "נשמר רק קישור. זה ערוץ או פרופיל: לפתוח תמונה אחת ולשתף אותה";
  if (k && k.site === "blocked") return "נשמר. מהאתר הזה אין תמונה: לשתף צילום מסך תוך 3 דקות";
  if (canFetch(k)) return "נשמר. התמונה בדרך";
  return r.kind === "joined" ? "צורף לפריט הקודם" : "נשמר";
}

async function init() {
  // Not awaited: while a new version installs, register() waits for the whole download, and the screen stayed empty until then (29.12).
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js", { scope: "/taste/" }).catch(() => { /* works without */ });
  const bar = document.getElementById("tabbar");
  TABS.forEach(([v, label, ic]) => {
    const b = el("button", "tab"); b.type = "button"; b.dataset.v = v;
    b.appendChild(icon(ic)); b.appendChild(el("span", null, label));
    b.addEventListener("click", () => go(v));
    bar.appendChild(b);
  });
  document.getElementById("add").addEventListener("click", () => openCapture({ ids: [], url: "", file: null, title: "" }, async () => { await redraw(); window.scrollTo(0, 0); fillImages(); }));
  const pending = await db.getAll("pending");
  start(drawScreen, reopen, pending.length > 0); // not awaited: saving a share never waits for the screen or its images
  let sharedId;
  if (pending.length) {
    try {
      const r = await saveShared(pending);
      if (r) { sharedId = r.item.id; toast(savedMessage(r), edit(sharedId)); }
      if (current().v === "shelf") redraw(); else go("shelf");
    } catch (e) { toast("שגיאה בשמירה: " + e.message + ". לנסות לשתף שוב"); }
  }
  // after a sync, items that came from another device may still need their image
  const resync = async () => {
    if (getCfg()) { try { await syncNow(); await refresh(); } catch (e) { /* the home screen shows the status */ } }
  };
  fillImages(sharedId);
  resync().then(() => fillImages());
  const wake = () => resync().then(() => fillImages());
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
  window.addEventListener("online", wake);
  window.addEventListener("pageshow", e => { if (e.persisted) refresh(); }); // back to a page the browser kept: its data may be old
}
init();
