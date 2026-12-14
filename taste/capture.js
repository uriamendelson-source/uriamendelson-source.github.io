// Pure helpers for capture: URL extraction/cleaning, type, image to JPEG, merging shares.
const TRACK = /^(utm_.*|igsh|igshid|fbclid|gclid|si|feature|ref|ref_src)$/i;

export function extractUrl(...fields) {
  for (const f of fields) {
    const m = (f || "").match(/https?:\/\/[^\s<>"']+/i);
    if (m) { try { return cleanUrl(m[0].replace(/[).,;]+$/, "")); } catch (e) { /* try next field */ } }
  }
  return "";
}
export function cleanUrl(u) {
  const x = new URL(u);
  if (x.protocol !== "http:" && x.protocol !== "https:") throw new Error("bad protocol");
  [...x.searchParams.keys()].forEach(k => { if (TRACK.test(k)) x.searchParams.delete(k); });
  x.hash = "";
  return x.toString();
}
export function sourceOf(url) {
  if (!url) return "file";
  const h = new URL(url).hostname.replace(/^www\./, "");
  if (h.endsWith("instagram.com")) return "instagram";
  if (h.endsWith("youtube.com") || h === "youtu.be") return "youtube";
  if (h.endsWith("vimeo.com")) return "vimeo";
  return h;
}
export function typeOf(url, hasImage) {
  if (!url) return "תמונה";
  const x = new URL(url), h = x.hostname.replace(/^www\./, "");
  if (h.endsWith("youtube.com") || h === "youtu.be" || h.endsWith("vimeo.com")) return "וידאו";
  if (/(fonts\.google|fontsinuse|fontshare|fonts\.adobe|myfonts)/.test(h)) return "פונט";
  if (/\.(jpe?g|png|gif|webp)$/i.test(x.pathname)) return "תמונה";
  return "אתר או כלי";
}
export async function toJpeg(blob, maxW = 1280, q = 0.8, ratio = 0) {
  const bmp = await createImageBitmap(blob);
  const h = ratio && bmp.width / bmp.height < ratio ? Math.round(bmp.width / ratio) : bmp.height;
  const k = Math.min(1, maxW / bmp.width);
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(h * k);
  const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, (bmp.height - h) / 2, bmp.width, h, 0, 0, c.width, c.height);
  bmp.close && bmp.close();
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error("toBlob")), "image/jpeg", q));
}
export function newId() {
  const d = new Date(), p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}-${Math.random().toString(16).slice(2, 6)}`;
}
export function localStamp() {
  const d = new Date(), p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
// Merge the newest pending share with another one within 3 minutes: one with a link, one with an image.
export function groupPending(list) {
  const sorted = [...list].sort((a, b) => b.at - a.at);
  if (!sorted.length) return null;
  const first = sorted[0];
  const urlOf = p => extractUrl(p.url, p.text, p.title);
  const group = [first];
  const needLink = !urlOf(first), needImg = !first.file;
  for (const p of sorted.slice(1)) {
    if (first.at - p.at > 180000) break;
    if ((needLink && urlOf(p) && !group.some(g => urlOf(g))) || (needImg && p.file && !group.some(g => g.file))) group.push(p);
  }
  return {
    ids: group.map(g => g.id),
    url: group.map(urlOf).find(Boolean) || "",
    file: group.map(g => g.file).find(Boolean) || null,
    title: group.map(g => g.title).find(Boolean) || ""
  };
}
