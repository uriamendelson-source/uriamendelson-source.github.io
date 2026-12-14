// Image from a link: only sites whose files the browser is allowed to read.
// Everything that comes from outside is checked (host, type, size) and redrawn as JPEG before it is saved.
import * as db from "./db.js";
import { loadItems, attachImage } from "./items.js";
import { toJpeg } from "./capture.js";

const MAX_BYTES = 12 * 1024 * 1024;
const TYPES = /^image\/(jpeg|png|webp|gif)\b/i;
const NONE = "taste-noimg"; // ids whose link has no image: not asked again

// {site: arena|youtube|vimeo} can bring an image; arena-page and blocked cannot; null = any other link
export function linkKind(url) {
  let u; try { u = new URL(url); } catch (e) { return null; }
  const h = u.hostname.replace(/^(www|m)\./, ""), p = u.pathname;
  let m;
  if (h === "are.na") return (m = /^\/block\/(\d+)\/?$/.exec(p)) ? { site: "arena", id: m[1] } : { site: "arena-page" };
  if (h === "youtu.be" || h === "youtube.com") {
    const id = h === "youtu.be" ? p.split("/")[1] : p === "/watch" ? u.searchParams.get("v") : (m = /^\/(shorts|live|embed)\/([^/]+)/.exec(p)) ? m[2] : "";
    return /^[\w-]{11}$/.test(id || "") ? { site: "youtube", id, tall: p.startsWith("/shorts/") } : null;
  }
  if (h === "vimeo.com") return /\/\d+(\/|$)/.test(p) ? { site: "vimeo", url } : null;
  if (/^(pin\.it|([a-z]{2}\.)?pinterest\.[a-z.]+|behance\.net|dribbble\.com)$/.test(h)) return { site: "blocked" };
  return null;
}
export const canFetch = k => !!k && (k.site === "arena" || k.site === "youtube" || k.site === "vimeo");

class NoImage extends Error {}
async function get(url) {
  const res = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(15000) });
  if (res.ok) return res;
  if ([400, 401, 403, 404, 410].includes(res.status)) throw new NoImage();
  throw new Error("HTTP " + res.status);
}
async function picture(src, host, ratio) {
  let u; try { u = new URL(src); } catch (e) { throw new NoImage(); }
  if (u.protocol !== "https:" || u.hostname !== host) throw new NoImage();
  const b = await (await get(u.href)).blob();
  if (!TYPES.test(b.type) || b.size > MAX_BYTES) throw new NoImage();
  try { return await toJpeg(b, 1280, 0.8, ratio); } catch (e) { throw new NoImage(); }
}
async function fromLink(k) {
  if (k.site === "arena") {
    const j = await (await get(`https://api.are.na/v3/blocks/${k.id}`)).json();
    return picture(j && j.image && j.image.large && j.image.large.src, "images.are.na");
  }
  if (k.site === "vimeo") {
    const j = await (await get(`https://vimeo.com/api/oembed.json?width=1280&url=${encodeURIComponent(k.url)}`)).json();
    return picture(j && j.thumbnail_url, "i.vimeocdn.com");
  }
  const base = `https://i.ytimg.com/vi/${k.id}/`;
  try { return await picture(base + "maxresdefault.jpg", "i.ytimg.com"); }
  catch (e) { if (!(e instanceof NoImage)) throw e; }
  // the smaller picture is 4:3 with black bars; a regular video is cut back to 16:9
  return picture(base + "hqdefault.jpg", "i.ytimg.com", k.tall ? 0 : 16 / 9);
}

const readNone = () => { try { const a = JSON.parse(localStorage.getItem(NONE) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } };

async function pass(res) {
  for (const it of await loadItems()) {
    if (it.image || !it.url || it.status === "ארכיון") continue;
    const k = linkKind(it.url);
    if (!canFetch(k) || res.failed.includes(it.id) || readNone().includes(it.id)) continue;
    try {
      const jpeg = await fromLink(k);
      // read again: the item may have changed or been deleted while the image was on its way
      const fresh = await db.get("items", it.id);
      if (!fresh || fresh.image || fresh.url !== it.url) continue;
      await attachImage(fresh, jpeg, { auto: true });
      res.added.push(it.id);
    } catch (e) {
      if (e instanceof NoImage) { localStorage.setItem(NONE, JSON.stringify([...readNone(), it.id])); res.none.push(it.id); }
      else res.failed.push(it.id); // no network or a busy site: tried again next time
    }
  }
}

let running = null, again = false;
// Completes every item that still has no image. One pass at a time; a call during a pass asks for one more.
export function completeImages() {
  again = true;
  if (!running) running = (async () => {
    const res = { added: [], none: [], failed: [] };
    try { while (again) { again = false; await pass(res); } } finally { running = null; }
    return res;
  })();
  return running;
}
