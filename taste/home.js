import { el, toast, keyFile } from "./ui.js";
import { themeOfDay } from "./themes.js";
import { loadItems, isUnsorted, today } from "./items.js";
import { doExport, doImport } from "./backup.js";
import { renderSyncBox } from "./syncui.js";
import { closeAll } from "./nav.js";

const GOAL = 3;
export async function renderHome(root, go) {
  const again = () => { closeAll(); renderHome(root, go); }; // the open sync form goes away with the old drawing
  root.textContent = "";
  const items = await loadItems(), t = today();
  const doneToday = items.filter(i => i.saved.startsWith(t)).length + items.filter(i => (i.sorted_at || "").startsWith(t)).length;
  const unsorted = items.filter(isUnsorted).length;
  const th = themeOfDay();

  const hero = el("div", "box hero");
  hero.appendChild(el("p", "dim", "נושא היום"));
  hero.appendChild(el("div", "theme", th.he));
  const b = el("button", "btn primary", "לגלוש"); b.type = "button"; b.addEventListener("click", () => go("sources", th.q));
  hero.appendChild(b); root.appendChild(hero);

  const goal = el("div", "box");
  goal.appendChild(el("div", null, `היום: ${Math.min(doneToday, 99)} מתוך ${GOAL}`));
  const bar = el("div", "bar"); const fill = el("div", "fill"); fill.style.width = Math.min(100, doneToday / GOAL * 100) + "%"; bar.appendChild(fill);
  goal.appendChild(bar); goal.appendChild(el("p", "dim", "שמירה או מיון של פריט נספרים"));
  root.appendChild(goal);

  const counters = el("div", "row");
  const c2 = el("button", "box count", ""); c2.type = "button"; c2.appendChild(el("b", null, String(unsorted))); c2.appendChild(el("span", "dim", "לא ממוינים")); c2.addEventListener("click", () => go("sort"));
  const c3 = el("button", "box count", ""); c3.type = "button"; c3.appendChild(el("b", null, String(items.length))); c3.appendChild(el("span", "dim", "סה״כ")); c3.addEventListener("click", () => go("shelf"));
  [c2, c3].forEach(c => counters.appendChild(c)); root.appendChild(counters);

  renderSyncBox(root, again);
  const bk = el("div", "box"); bk.appendChild(el("p", "dim", "גיבוי ידני"));
  const row = el("div", "row");
  const ex = el("button", "btn", "ייצוא"); ex.type = "button";
  ex.addEventListener("click", async () => { try { toast(await doExport()); } catch (e) { toast("הייצוא לא הצליח: " + e.message + ". לנסות שוב"); } });
  const lab = el("label", "btn", "ייבוא"); const inp = el("input"); inp.type = "file"; inp.accept = ".zip,application/zip"; inp.hidden = true;
  inp.addEventListener("change", async () => {
    const f = inp.files[0]; inp.value = ""; if (!f) return;
    try { const m = await doImport(f); toast(m); again(); } catch (e) { const w = el("p", "warnmsg", "הייבוא נעצר, לא נטען כלום. לייצא קובץ חדש ולנסות שוב:\n" + e.message); bk.appendChild(w); }
  });
  lab.appendChild(inp); keyFile(lab, inp); row.appendChild(ex); row.appendChild(lab); bk.appendChild(row); root.appendChild(bk);
}
