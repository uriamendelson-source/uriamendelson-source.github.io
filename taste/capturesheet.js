// Capture window: opens when something is shared, or from "+".
import * as db from "./db.js";
import { typeOf, sourceOf, toJpeg, newId, localStamp, extractUrl } from "./capture.js";
import { orderedDomains, rememberDomains } from "./domains.js";
import { chipRow, el, toast, imgUrl, keyFile } from "./ui.js";
import { saveItem } from "./items.js";

const $ = id => document.getElementById(id);
let cap = null, selected = new Set(), onDone = () => {}, wired = false;

function wire() {
  if (wired) return; wired = true;
  keyFile(document.querySelector("#sheet label.file"), $("pick"));
  $("pick").addEventListener("change", e => { const f = e.target.files && e.target.files[0]; if (f) { cap.file = f; showImage(f); } e.target.value = ""; });
  $("save").addEventListener("click", onSave);
  $("cancel").addEventListener("click", async () => { for (const pid of (cap ? cap.ids : [])) await db.del("pending", pid); close(); });
}
export function openCapture(g, done) {
  wire(); onDone = done || (() => {});
  cap = g; selected = new Set();
  $("url").value = g.url; $("why").value = "";
  showImage(g.file);
  const box = $("chips"); box.textContent = ""; box.appendChild(chipRow(orderedDomains(), selected));
  $("sheet").hidden = false;
}
function close() { $("sheet").hidden = true; cap = null; }
function showImage(file) {
  const prev = $("preview"); prev.textContent = "";
  if (file) { const im = el("img"); im.src = URL.createObjectURL(file); im.alt = ""; prev.appendChild(im); $("pick-label").textContent = "החלף צילום"; }
  else $("pick-label").textContent = "הוסף צילום";
}
function onSave() {
  const url = extractUrl($("url").value) || cap.url;
  if (!url && !cap.file) { toast("אין קישור ואין תמונה. להדביק קישור או להוסיף צילום"); return; }
  doSave();
}
async function doSave() {
  $("save").disabled = true;
  try {
    const url = extractUrl($("url").value) || cap.url;
    const id = newId();
    let image = null;
    if (cap.file) { image = await toJpeg(cap.file); await db.put("images", { id, blob: image }); }
    await saveItem({
      id, url, source: sourceOf(url), type: typeOf(url, !!cap.file),
      image: image ? `img/${id}.jpg` : null,
      domains: [...selected], for: [], projects: [], tags: [],
      why: $("why").value.trim(), saved: localStamp(),
      status: "חדש", used_in: []
    }, { img: !!image });
    for (const pid of cap.ids) await db.del("pending", pid);
    rememberDomains([...selected]);
    close(); toast("נשמר"); onDone();
  } catch (e) { toast("שגיאה בשמירה: " + e.message + ". לנסות שוב"); }
  $("save").disabled = false;
}
