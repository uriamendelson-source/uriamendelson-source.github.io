// Export / import: one ZIP (items/*.json, img/*.jpg, store only).
import * as db from "./db.js";
import { makeZip, readZip } from "./zip.js";
import { loadItems, imageOf } from "./items.js";
import { markDirty } from "./sync.js";

const STATUSES = ["חדש", "ממוין", "בשימוש", "ארכיון", "חסרה תמונה"];
const ID = /^[0-9A-Za-z-]{6,40}$/;

export async function buildExport() {
  const items = await loadItems(), entries = [], te = new TextEncoder();
  for (const it of items) {
    entries.push({ name: `items/${it.id}.json`, data: te.encode(JSON.stringify(it, null, 2)) });
    if (it.image) { const b = await imageOf(it.id); if (b) entries.push({ name: `img/${it.id}.jpg`, data: new Uint8Array(await b.arrayBuffer()) }); }
  }
  const d = new Date(), p = n => String(n).padStart(2, "0");
  return { blob: makeZip(entries), name: `taste-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}.zip`, count: items.length };
}
export async function doExport() {
  const { blob, name, count } = await buildExport();
  const file = new File([blob], name, { type: "application/zip" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: "Taste" }); return count === 1 ? "יוצא פריט אחד" : `יוצאו ${count} פריטים`; } catch (e) { if (e.name === "AbortError") return "בוטל"; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  return `הורד ${name} (${count === 1 ? "פריט אחד" : count + " פריטים"})`;
}

// Validate the whole file first; only then load anything.
export function validate(files) {
  const te = new TextDecoder(); const items = []; const errors = [];
  for (const [name, data] of files) {
    if (name.startsWith("items/") && name.endsWith(".json")) {
      let it; try { it = JSON.parse(te.decode(data)); } catch (e) { errors.push("JSON לא תקין: " + name); continue; }
      if (!it || typeof it !== "object" || !ID.test(it.id || "")) { errors.push("מזהה לא תקין: " + name); continue; }
      if (name !== `items/${it.id}.json`) errors.push("שם הקובץ לא תואם למזהה: " + name);
      if (typeof it.url !== "string" || (it.url && !/^https?:\/\//.test(it.url))) errors.push("כתובת לא תקינה: " + it.id);
      if (!STATUSES.includes(it.status)) errors.push("סטטוס לא מוכר: " + it.id);
      for (const k of ["domains", "for", "projects", "tags", "used_in"]) if (!Array.isArray(it[k]) || it[k].some(x => typeof x !== "string")) errors.push(`שדה ${k} לא תקין: ${it.id}`);
      if (it.name !== undefined && typeof it.name !== "string") errors.push("שם לא תקין: " + it.id);
      if (typeof it.saved !== "string") errors.push("חסר תאריך שמירה: " + it.id);
      if (it.image) {
        const img = files.get(`img/${it.id}.jpg`);
        if (!img) errors.push("חסרה תמונה בקובץ: " + it.id);
        else if (img[0] !== 0xFF || img[1] !== 0xD8) errors.push("התמונה אינה JPEG: " + it.id);
      }
      items.push(it);
    } else if (!name.startsWith("img/")) errors.push("קובץ לא צפוי: " + name);
  }
  if (!items.length && !errors.length) errors.push("לא נמצאו פריטים בקובץ");
  return { items, errors };
}
export async function doImport(file) {
  const files = readZip(await file.arrayBuffer());
  const { items, errors } = validate(files);
  if (errors.length) throw new Error(errors.slice(0, 4).join("\n") + (errors.length > 4 ? `\n... ועוד ${errors.length - 4}` : ""));
  const have = new Set((await db.getAll("items")).map(i => i.id)); let added = 0;
  for (const it of items) {
    if (have.has(it.id)) continue;
    if (it.image) await db.put("images", { id: it.id, blob: new Blob([files.get(`img/${it.id}.jpg`)], { type: "image/jpeg" }) });
    await db.put("items", it); markDirty(it.id, { img: !!it.image }); added++;
  }
  return `${added === 1 ? "יובא פריט חדש אחד" : `יובאו ${added} פריטים חדשים`}, ${items.length - added} כבר היו`;
}
