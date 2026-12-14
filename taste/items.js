import * as db from "./db.js";
import { markDirty, markDeleted } from "./sync.js";
import { dropImgUrl } from "./ui.js";
export const loadItems = async () => (await db.getAll("items")).sort((a, b) => b.saved.localeCompare(a.saved));
export async function saveItem(it, opts) {
  // a screen opened before the image arrived still holds the item without it
  if (!it.image) { const old = await db.get("items", it.id); if (old && old.image) { it.image = old.image; if (old.image_auto) it.image_auto = true; } }
  await db.put("items", it); markDirty(it.id, opts);
}
export async function deleteItem(id) { await db.del("items", id); await db.del("images", id); markDeleted(id); }
export async function imageOf(id) { const r = await db.get("images", id); return r ? r.blob : null; }
// auto: the image was taken from the link, so the user's own screenshot may replace it
export async function attachImage(it, blob, { auto = false } = {}) {
  await db.put("images", { id: it.id, blob });
  dropImgUrl(it.id);
  it.image = `img/${it.id}.jpg`;
  if (auto) it.image_auto = true; else delete it.image_auto;
  await saveItem(it, { img: true });
}
export const isUnsorted = it => !it.sorted && (it.status === "חדש");
export function today() { const d = new Date(), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }
