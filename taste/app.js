import * as db from "./db.js";
import { groupPending } from "./capture.js";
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

const view = document.getElementById("view");
const TABS = [["home", "בית", "home"], ["shelf", "מדף", "grid"], ["sort", "מיון", "cards"], ["sources", "מקורות", "compass"]];
let current = "home";

async function go(name, arg) {
  current = name;
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("on", t.dataset.v === name));
  window.scrollTo(0, 0);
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

async function init() {
  if ("serviceWorker" in navigator) { try { await navigator.serviceWorker.register("sw.js", { scope: "/taste/" }); } catch (e) { /* works without */ } }
  const bar = document.getElementById("tabbar");
  TABS.forEach(([v, label, ic]) => {
    const b = el("button", "tab"); b.type = "button"; b.dataset.v = v;
    b.appendChild(icon(ic)); b.appendChild(el("span", null, label));
    b.addEventListener("click", () => go(v));
    bar.appendChild(b);
  });
  document.getElementById("add").addEventListener("click", () => openCapture({ ids: [], url: "", file: null, title: "" }, () => go(current)));
  await go("home");
  const pending = await db.getAll("pending");
  if (pending.length) {
    try {
      const r = await saveShared(pending);
      await go("shelf");
      if (r) toast(r.kind === "joined" ? "צורף לפריט הקודם" : "נשמר", { label: "ערוך", fn: () => openItem(r.item, () => go("shelf")) });
    } catch (e) { toast("שגיאה בשמירה: " + e.message + ". לנסות לשתף שוב"); }
  }
  const resync = () => { if (getCfg()) syncNow().then(() => { if (current === "home" || current === "shelf") go(current); }).catch(() => {}); };
  resync();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) resync(); });
  window.addEventListener("online", resync);
  if (location.search.includes("shared")) history.replaceState(null, "", "/taste/");
}
init();
