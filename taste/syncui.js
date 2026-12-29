import { el, icon, toast } from "./ui.js";
import { getCfg, setCfg, clearCfg, testConnection, syncNow, pendingCount, lastStatus } from "./sync.js";
import { openLayer, closeLayer } from "./nav.js";

// Two parts of the home grid: a square with the status, and a full-width form that opens under the squares.
export function syncParts(onSynced) {
  const tile = el("div", "box sq"); tile.appendChild(el("b", null, "סנכרון"));
  const status = el("div", "dim"); tile.appendChild(status);
  const form = el("div", "box syncform"); form.hidden = true;
  let layer = null; // the open form is a step of its own: back closes it, not the app
  const show = () => { form.hidden = false; form.scrollIntoView({ block: "nearest" }); layer = openLayer("sync", () => { form.hidden = true; }); };
  const hide = () => closeLayer(layer);
  function line() {
    const c = getCfg(), s = lastStatus();
    if (!c) { status.textContent = "לא מחובר. הרפרנסים נשמרים רק בטלפון."; return; }
    const age = s ? new Date(s.at).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" }) : "";
    const wait = pendingCount() ? "ממתינים: " + pendingCount() : "", bad = s && !s.ok;
    status.textContent = [wait || (bad ? "" : "הכול מסונכרן"), bad ? "שגיאה: " + s.msg : age].filter(Boolean).join(" · ");
  }
  line();
  const row = el("div", "row");
  const toggle = getCfg() ? iconBtn("sliders", "הגדרות סנכרון") : el("button", "btn", "חיבור"); toggle.type = "button"; toggle.addEventListener("click", () => { form.hidden ? show() : hide(); });
  if (getCfg()) {
    const now = iconBtn("sync", "סנכרן עכשיו"); now.type = "button";
    now.addEventListener("click", async () => { now.disabled = true; try { const r = await syncNow(); toast(`עלו ${r.up}, ירדו ${r.down}`); if (r.down) onSynced && onSynced(); } catch (e) { toast("הסנכרון לא הצליח: " + e.message + ". לנסות שוב"); } now.disabled = false; line(); });
    row.appendChild(now);
  }
  row.appendChild(toggle); tile.appendChild(row);

  if (getCfg()) form.appendChild(el("p", "url", getCfg().repo));
  form.appendChild(el("p", "dim", "פעם אחת, בגיטהאב: 1) ריפו חדש, פרטי, בשם taste-data. 2) Settings ← Developer settings ← Fine-grained tokens: גישה רק לריפו הזה, הרשאת Contents: Read and write, תוקף שנה. 3) להדביק כאן. המפתח נשאר רק בטלפון הזה."));
  const repo = el("input", "field"); repo.placeholder = "בעלים/taste-data"; repo.dir = "ltr"; repo.autocomplete = "off"; repo.value = (getCfg() || {}).repo || "";
  const tok = el("input", "field"); tok.type = "password"; tok.placeholder = getCfg() ? "מפתח חדש (ריק = להשאיר)" : "המפתח"; tok.dir = "ltr"; tok.autocomplete = "off";
  const go = el("button", "btn primary", "בדוק ושמור"); go.type = "button";
  go.addEventListener("click", async () => {
    go.disabled = true;
    try {
      const old = getCfg();
      setCfg(repo.value, tok.value || (old ? old.token : ""));
      const name = await testConnection();
      tok.value = ""; toast("מחובר: " + name); hide();
      syncNow().then(() => { onSynced && onSynced(); }).catch(() => redraw());
    } catch (e) { toast("שגיאה: " + e.message); }
    go.disabled = false; line();
  });
  const off = el("button", "btn ghost", "ניתוק"); off.type = "button"; off.addEventListener("click", () => { clearCfg(); toast("נותק"); hide(); redraw(); });
  form.appendChild(repo); form.appendChild(tok);
  const r2 = el("div", "row"); r2.appendChild(go); if (getCfg()) r2.appendChild(off); form.appendChild(r2);
  function redraw() { const n = syncParts(onSynced); tile.replaceWith(n.tile); form.replaceWith(n.form); }
  return { tile, form };
}
function iconBtn(name, label) { const b = el("button", "btn iconbtn"); b.setAttribute("aria-label", label); b.appendChild(icon(name)); return b; }
