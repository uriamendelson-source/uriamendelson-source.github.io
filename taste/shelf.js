import { el, chipRow, imgUrl, icon, toast, keyFile } from "./ui.js";
import { DOMAINS, FOR, PROJECTS } from "./domains.js";
import { loadItems, imageOf, saveItem, deleteItem, attachImage } from "./items.js";
import { toJpeg } from "./capture.js";
import { openLayer, closeLayer } from "./nav.js";

const f = { domains: new Set(), for: new Set(), projects: new Set() };
let more = false;
// the height of an image is known only when it loads, and without it the browser loses the place on the shelf
const loaded = ims => Promise.race([Promise.all(ims.map(im => im.complete || new Promise(r => { im.onload = im.onerror = r; }))), new Promise(r => setTimeout(r, 1500))]);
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
    // the first drawing fills up as it goes; later ones replace it in one move, so the page does not shrink and jump
    const first = !grid.childElementCount, tiles = [], ims = [], add = t => { tiles.push(t); if (first) grid.appendChild(t); };
    if (!items.length) add(el("p", "dim", "אין פריטים שמתאימים."));
    for (const it of items) {
      const t = el("button", "tile" + (it.image ? "" : " noimg")); t.type = "button";
      if (it.image) { const b = await imageOf(it.id); if (my !== seq) return; if (b) { const im = el("img"); im.src = imgUrl(it.id, b); im.alt = it.name || it.why || ""; ims.push(im); t.appendChild(im); } }
      if (it.name) t.appendChild(el("div", "name", it.name));
      if (!it.image) t.appendChild(el("div", "meta", it.source));
      if (it.domains.length) t.appendChild(el("div", "meta", it.domains.join(" · "))); // ה"למה" רק בפריט עצמו
      t.addEventListener("click", () => openItem(it, draw));
      add(t);
    }
    await loaded(ims);
    if (my === seq && !first) grid.replaceChildren(...tiles);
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

let layer = null; // the open item. nav.js closes it with the back button, and the X closes it through nav.js
const field = (hint, value) => { const f = el("input", "field"); f.placeholder = hint; f.setAttribute("aria-label", hint); f.value = value || ""; return f; };

export async function openItem(it, onClose, restored = false) {
  closeLayer(layer); // one item at a time: another item, or this one again with its new image
  const v = document.getElementById("viewer"); v.textContent = "";
  const name = field("שם (לא חובה)", it.name), why = field("למה? (לא חובה)", it.why);
  name.maxLength = 120;
  let deleted = false;
  // also runs on closing: the back button can close the window before the field reports a change
  const keep = async () => {
    const n = name.value.trim(), w = why.value.trim();
    if (deleted || (n === (it.name || "") && w === (it.why || ""))) return;
    if (n) it.name = n; else delete it.name;
    it.why = w; await saveItem(it);
  };
  const mine = layer = openLayer("item:" + it.id, async () => { v.hidden = true; if (layer === mine) layer = null; await keep(); onClose && onClose(); }, restored);
  const card = el("div", "card");
  const top = el("div", "row");
  const x = el("button", "btn ghost iconbtn"); x.type = "button"; x.setAttribute("aria-label", "סגירה"); x.appendChild(icon("close"));
  x.addEventListener("click", () => closeLayer(mine));
  top.appendChild(x); card.appendChild(top);
  if (it.image) { const b = await imageOf(it.id); if (layer !== mine) return; if (b) { const im = el("img", "bigimg"); im.src = imgUrl(it.id, b); im.alt = ""; const box = el("div", "imgbox"); box.appendChild(im); card.appendChild(box); } }
  // the cover: a photo or a screenshot, also in place of the image that came with the link
  const had = !!it.image, lab = el("label", "btn", had ? "החלף תמונה" : "הוסף תמונה"); const inp = el("input"); inp.type = "file"; inp.accept = "image/*"; inp.hidden = true;
  inp.addEventListener("change", async () => { const file = inp.files[0]; if (!file) return; try { await attachImage(it, await toJpeg(file)); toast(had ? "התמונה הוחלפה" : "נוסף"); if (layer === mine) openItem(it, onClose); else onClose && onClose(); } catch (e) { toast("התמונה לא נקראה. לנסות קובץ אחר"); } });
  lab.appendChild(inp); keyFile(lab, inp); card.appendChild(lab);
  [name, why].forEach(f => { f.addEventListener("change", keep); card.appendChild(f); });
  if (it.url) { const a = el("a", "btn", "פתח את המקור"); a.href = it.url; a.target = "_blank"; a.rel = "noopener"; card.appendChild(a); }
  const sel = { d: new Set(it.domains), f: new Set(it.for), p: new Set(it.projects) };
  const persist = () => { it.domains = [...sel.d]; it.for = [...sel.f]; it.projects = [...sel.p]; return saveItem(it); };
  card.appendChild(el("p", "dim", "תחום")); card.appendChild(chipRow(DOMAINS, sel.d, persist));
  card.appendChild(el("p", "dim", "רפרנס ל...")); card.appendChild(chipRow(FOR, sel.f, persist));
  card.appendChild(el("p", "dim", "פרויקט")); card.appendChild(chipRow(PROJECTS, sel.p, persist));
  const row = el("div", "row");
  const arch = el("button", "btn", "לארכיון"); arch.type = "button";
  arch.addEventListener("click", async () => { it.status = "ארכיון"; await saveItem(it); closeLayer(mine); });
  const del = el("button", "btn ghost", "מחיקה"); del.type = "button";
  let ask = null; // the question is a step of its own: back takes it off, and the item stays open
  del.addEventListener("click", () => {
    if (ask) { deleted = true; deleteItem(it.id).then(() => closeLayer(mine)); return; }
    del.textContent = "בטוח? לחץ שוב";
    ask = openLayer("ask", () => { ask = null; del.textContent = "מחיקה"; });
  });
  row.appendChild(arch); row.appendChild(del); card.appendChild(row);
  v.appendChild(card); v.hidden = false;
}
