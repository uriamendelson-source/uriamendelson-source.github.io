// One-tap save: whatever was shared is saved at once, with the last-used domain. Tags are added later.
import * as db from "./db.js";
import { groupPending, typeOf, sourceOf, toJpeg, newId, localStamp } from "./capture.js";
import { lastDomain } from "./domains.js";
import { loadItems, saveItem, attachImage } from "./items.js";

const WINDOW = 180000;
// returns {item, kind: "new" | "joined"} or null
export async function saveShared(pending) {
  const g = groupPending(pending);
  if (!g || (!g.url && !g.file)) { for (const id of (g ? g.ids : pending.map(p => p.id))) await db.del("pending", id); return null; }
  const at = Math.max(...pending.filter(p => g.ids.includes(p.id)).map(p => p.at));
  const recent = (await loadItems()).find(i => i.shared_at && at - i.shared_at >= 0 && at - i.shared_at <= WINDOW);
  let out;
  if (recent && g.file && !g.url && (!recent.image || recent.image_auto)) {
    await attachImage(recent, await toJpeg(g.file)); out = { item: recent, kind: "joined" };
  } else if (recent && g.url && !g.file && !recent.url) {
    recent.url = g.url; recent.source = sourceOf(g.url); recent.type = typeOf(g.url, !!recent.image);
    await saveItem(recent); out = { item: recent, kind: "joined" };
  } else {
    const id = newId(), image = g.file ? await toJpeg(g.file) : null;
    if (image) await db.put("images", { id, blob: image });
    const d = lastDomain();
    const item = {
      id, url: g.url, source: sourceOf(g.url), type: typeOf(g.url, !!image),
      image: image ? `img/${id}.jpg` : null,
      domains: d ? [d] : [], for: [], projects: [], tags: [],
      why: "", saved: localStamp(), status: "חדש", used_in: [], shared_at: at
    };
    await saveItem(item, { img: !!image }); out = { item, kind: "new" };
  }
  for (const id of g.ids) await db.del("pending", id);
  return out;
}
