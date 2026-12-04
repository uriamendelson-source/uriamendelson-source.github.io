import * as db from "./db.js";
import { markDirty, markDeleted } from "./sync.js";
export const loadItems = async () => (await db.getAll("items")).sort((a, b) => b.saved.localeCompare(a.saved));
export async function saveItem(it, opts) { await db.put("items", it); markDirty(it.id, opts); }
export async function deleteItem(id) { await db.del("items", id); await db.del("images", id); markDeleted(id); }
export async function imageOf(id) { const r = await db.get("images", id); return r ? r.blob : null; }
export async function attachImage(it, blob) {
  await db.put("images", { id: it.id, blob });
  it.image = `img/${it.id}.jpg`;
  await saveItem(it, { img: true });
}
export const isUnsorted = it => !it.sorted && (it.status === "חדש");
export function today() { const d = new Date(), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }
