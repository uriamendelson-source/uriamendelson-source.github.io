import { el, chipRow, imgUrl } from "./ui.js";
import { DOMAINS, FOR, PROJECTS } from "./domains.js";
import { loadItems, imageOf, saveItem, isUnsorted } from "./items.js";
import { localStamp } from "./capture.js";

export async function renderSort(root, onChange) {
  root.textContent = "";
  root.appendChild(el("h2", null, "מיון"));
  const all = (await loadItems()).filter(isUnsorted);
  let queue = [...all];
  const stage = el("div", "stage"); root.appendChild(stage);

  async function show() {
    stage.textContent = "";
    if (!queue.length) { stage.appendChild(el("p", "dim", "אין מה למיין. כל הפריטים ממוינים.")); onChange && onChange(); return; }
    const it = queue[0];
    stage.appendChild(el("p", "dim", queue.length === 1 ? "נשאר פריט אחד" : `נשארו ${queue.length}`));
    const card = el("div", "sortcard");
    const stamp = el("div", "stamp"); card.appendChild(stamp);
    if (it.image) { const b = await imageOf(it.id); if (b) { const im = el("img", "bigimg"); im.src = imgUrl(it.id, b); im.alt = ""; im.draggable = false; const box = el("div", "imgbox"); box.appendChild(im); card.appendChild(box); } }
    else card.appendChild(el("p", "dim url", it.url ? it.url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60) : ""));
    if (it.name) card.appendChild(el("p", "name", it.name));
    if (it.why) card.appendChild(el("p", null, it.why));
    const sel = { d: new Set(it.domains), f: new Set(it.for), p: new Set(it.projects) };
    const persist = () => { it.domains = [...sel.d]; it.for = [...sel.f]; it.projects = [...sel.p]; return saveItem(it); };
    const tags = el("div", "tags");
    tags.appendChild(chipRow(DOMAINS, sel.d, persist));
    tags.appendChild(el("p", "dim", "רפרנס ל...")); tags.appendChild(chipRow(FOR, sel.f, persist));
    tags.appendChild(el("p", "dim", "פרויקט")); tags.appendChild(chipRow(PROJECTS, sel.p, persist));
    card.appendChild(tags);
    stage.appendChild(card);

    const done = async () => {
      it.sorted = true; it.sorted_at = localStamp();
      if (it.status === "חדש") it.status = "ממוין";
      await saveItem(it); queue.shift(); onChange && onChange(); show();
    };
    const skip = () => { queue.push(queue.shift()); show(); };
    const row = el("div", "row");
    const b1 = el("button", "btn ghost", "דלג"); b1.type = "button"; b1.addEventListener("click", skip);
    const b2 = el("button", "btn primary", "ממוין"); b2.type = "button"; b2.addEventListener("click", done);
    const b3 = el("button", "btn ghost", "ארכיון"); b3.type = "button";
    b3.addEventListener("click", async () => { it.status = "ארכיון"; await saveItem(it); queue.shift(); show(); });
    row.appendChild(b1); row.appendChild(b2); row.appendChild(b3); stage.appendChild(row);

    // swipe: right = sorted, left = skip. Drag only from the image area so chips stay tappable.
    const handle = card.querySelector(".imgbox") || card.querySelector("p");
    let sx = null, dx = 0;
    handle.style.touchAction = "pan-y";
    handle.addEventListener("pointerdown", e => { sx = e.clientX; dx = 0; handle.setPointerCapture(e.pointerId); card.style.transition = "none"; });
    handle.addEventListener("pointermove", e => {
      if (sx == null) return; dx = e.clientX - sx;
      const tilt = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : dx / 30;
      card.style.transform = `translateX(${dx}px) rotate(${tilt}deg)`;
      stamp.textContent = dx > 40 ? "ממוין" : dx < -40 ? "דלג" : ""; stamp.style.opacity = Math.min(1, Math.abs(dx) / 120);
    });
    const end = () => {
      if (sx == null) return; sx = null; card.style.transition = "transform .2s ease-out";
      if (dx > 100) done(); else if (dx < -100) skip(); else { card.style.transform = ""; stamp.style.opacity = 0; }
    };
    handle.addEventListener("pointerup", end); handle.addEventListener("pointercancel", end);
  }
  await show();
}
