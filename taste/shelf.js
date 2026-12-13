import { el, chipRow, imgUrl, icon, toast, keyFile } from "./ui.js";
import { DOMAINS, FOR, PROJECTS } from "./domains.js";
import { loadItems, imageOf, saveItem, deleteItem, attachImage } from "./items.js";
import { toJpeg } from "./capture.js";

const f = { domains: new Set(), for: new Set(), projects: new Set() };
let more = false;
const hit = (set, arr) => !set.size || arr.some(x => set.has(x));

export async function renderShelf(root) {
  root.textContent = "";
  root.appendChild(el("h2", null, "מדף"));
  const grid = el("div", "grid");
  let seq = 0; // סינון מהיר פעמיים: רק הציור האחרון ממשיך
  const draw = async () => {
    const my = ++seq;
    const items = (await loadItems()).filter(i => i.status !== "ארכיון" && hit(f.domains, i.domains) && hit(f.for, i.for) && hit(f.projects, i.projects));
    if (my !== seq) return;
    grid.textContent = "";
    if (!items.length) grid.appendChild(el("p", "dim", "אין פריטים שמתאימים."));
    for (const it of items) {
      const t = el("button", "tile" + (it.image ? "" : " noimg")); t.type = "button";
      if (it.image) { const b = await imageOf(it.id); if (my !== seq) return; if (b) { const im = el("img"); im.src = imgUrl(it.id, b); im.alt = it.why || ""; t.appendChild(im); } }
      else t.appendChild(el("div", "meta", it.source));
      const m = [it.domains.join(" · "), it.why].filter(Boolean).join(" — ");
      if (m) t.appendChild(el("div", "meta", m));
      t.addEventListener("click", () => openItem(it, draw));
      grid.appendChild(t);
    }
  };
  root.appendChild(chipRow(DOMAINS, f.domains, draw));
  const moreBox = el("div"); moreBox.hidden = !more;
  moreBox.appendChild(el("p", "dim", "רפרנס ל..."));
  moreBox.appendChild(chipRow(FOR, f.for, draw));
  moreBox.appendChild(el("p", "dim", "פרויקט"));
  moreBox.appendChild(chipRow(PROJECTS, f.projects, draw));
  const tg = el("button", "btn ghost", more ? "פחות סינון" : "עוד סינון"); tg.type = "button";
  tg.addEventListener("click", () => { more = !more; moreBox.hidden = !more; tg.textContent = more ? "פחות סינון" : "עוד סינון"; });
  root.appendChild(tg); root.appendChild(moreBox); root.appendChild(grid);
  await draw();
}

export async function openItem(it, onClose) {
  const v = document.getElementById("viewer"); v.textContent = "";
  const card = el("div", "card");
  const top = el("div", "row");
  const x = el("button", "btn ghost iconbtn"); x.type = "button"; x.setAttribute("aria-label", "סגירה"); x.appendChild(icon("close"));
  x.addEventListener("click", () => { v.hidden = true; onClose && onClose(); });
  top.appendChild(x); card.appendChild(top);
  if (it.image) { const b = await imageOf(it.id); if (b) { const im = el("img", "bigimg"); im.src = imgUrl(it.id, b); im.alt = ""; card.appendChild(im); } }
  else {
    const lab = el("label", "btn", "הוסף תמונה"); const inp = el("input"); inp.type = "file"; inp.accept = "image/*"; inp.hidden = true;
    inp.addEventListener("change", async () => { const file = inp.files[0]; if (!file) return; try { await attachImage(it, await toJpeg(file)); toast("נוסף"); openItem(it, onClose); } catch (e) { toast("התמונה לא נקראה. לנסות קובץ אחר"); } });
    lab.appendChild(inp); keyFile(lab, inp); card.appendChild(lab);
  }
  const why = el("input", "field"); why.placeholder = "למה? (לא חובה)"; why.value = it.why || "";
  why.addEventListener("change", () => { it.why = why.value.trim(); saveItem(it); });
  card.appendChild(why);
  if (it.url) { const a = el("a", "btn", "פתח את המקור"); a.href = it.url; a.target = "_blank"; a.rel = "noopener"; card.appendChild(a); }
  const sel = { d: new Set(it.domains), f: new Set(it.for), p: new Set(it.projects) };
  const persist = () => { it.domains = [...sel.d]; it.for = [...sel.f]; it.projects = [...sel.p]; return saveItem(it); };
  card.appendChild(el("p", "dim", "תחום")); card.appendChild(chipRow(DOMAINS, sel.d, persist));
  card.appendChild(el("p", "dim", "רפרנס ל...")); card.appendChild(chipRow(FOR, sel.f, persist));
  card.appendChild(el("p", "dim", "פרויקט")); card.appendChild(chipRow(PROJECTS, sel.p, persist));
  const row = el("div", "row");
  const arch = el("button", "btn", "לארכיון"); arch.type = "button";
  arch.addEventListener("click", async () => { it.status = "ארכיון"; await saveItem(it); v.hidden = true; onClose && onClose(); });
  const del = el("button", "btn ghost", "מחיקה"); del.type = "button";
  del.addEventListener("click", () => {
    if (del.dataset.sure) { deleteItem(it.id).then(() => { v.hidden = true; onClose && onClose(); }); return; }
    del.dataset.sure = "1"; del.textContent = "בטוח? לחץ שוב";
  });
  row.appendChild(arch); row.appendChild(del); card.appendChild(row);
  v.appendChild(card); v.hidden = false;
}
