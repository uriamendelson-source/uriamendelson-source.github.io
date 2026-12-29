import { el, toast, keyFile } from "./ui.js";
import { themeOfDay } from "./themes.js";
import { loadItems, isUnsorted, today } from "./items.js";
import { doExport, doImport } from "./backup.js";
import { syncParts } from "./syncui.js";
import { closeAll } from "./nav.js";

const GOAL = 3;
export async function renderHome(root, go) {
  const again = () => { closeAll(); renderHome(root, go); }; // the open sync form goes away with the old drawing
  root.textContent = "";
  const items = await loadItems(), t = today();
  const doneToday = items.filter(i => i.saved.startsWith(t)).length + items.filter(i => (i.sorted_at || "").startsWith(t)).length;
  const unsorted = items.filter(isUnsorted).length;
  const th = themeOfDay();

  const grid = el("div", "home"); root.appendChild(grid);
  const hero = el("div", "box hero");
  hero.appendChild(el("p", "dim", "נושא היום"));
  hero.appendChild(el("div", "theme", th.he));
  const b = el("button", "btn primary", "לגלוש"); b.type = "button"; b.addEventListener("click", () => go("sources", th.q));
  hero.appendChild(b);

  const goal = el("div", "goal");
  goal.appendChild(el("div", null, `היום: ${Math.min(doneToday, 99)} מתוך ${GOAL} שמירות ומיונים`));
  const bar = el("div", "bar"); const fill = el("div", "fill"); fill.style.width = Math.min(100, doneToday / GOAL * 100) + "%"; bar.appendChild(fill);
  goal.appendChild(bar); hero.appendChild(goal); grid.appendChild(hero);

  const c2 = el("button", "box sq count", ""); c2.type = "button"; c2.appendChild(el("b", null, String(unsorted))); c2.appendChild(el("span", "dim", "לא ממוינים")); c2.addEventListener("click", () => go("sort"));
  const c3 = el("button", "box sq count", ""); c3.type = "button"; c3.appendChild(el("b", null, String(items.length))); c3.appendChild(el("span", "dim", "סה״כ")); c3.addEventListener("click", () => go("shelf"));
  const sync = syncParts(again);
  const bk = el("div", "box sq"); bk.appendChild(el("b", null, "גיבוי ידני"));
  const pair = el("div", "pair");
  const ex = el("button", "btn", "ייצוא"); ex.type = "button";
  ex.addEventListener("click", async () => { try { toast(await doExport()); } catch (e) { toast("הייצוא לא הצליח: " + e.message + ". לנסות שוב"); } });
  const lab = el("label", "btn", "ייבוא"); const inp = el("input"); inp.type = "file"; inp.accept = ".zip,application/zip"; inp.hidden = true;
  inp.addEventListener("change", async () => {
    const f = inp.files[0]; inp.value = ""; if (!f) return;
    try { const m = await doImport(f); toast(m); again(); } catch (e) { grid.querySelector(".warnmsg")?.remove(); const w = el("p", "warnmsg", "הייבוא נעצר, לא נטען כלום. לייצא קובץ חדש ולנסות שוב:\n" + e.message); grid.appendChild(w); w.scrollIntoView({ block: "center" }); }
  });
  lab.appendChild(inp); keyFile(lab, inp); pair.appendChild(ex); pair.appendChild(lab); bk.appendChild(pair);
  [c2, c3, sync.tile, bk, sync.form].forEach(x => grid.appendChild(x)); // the form opens under the squares, full width
}
