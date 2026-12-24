import { el, toast } from "./ui.js";
import { getCfg, setCfg, clearCfg, testConnection, syncNow, pendingCount, lastStatus } from "./sync.js";
import { openLayer, closeLayer } from "./nav.js";

export function renderSyncBox(root, onSynced) {
  const box = el("div", "box"); box.appendChild(el("p", "dim", "סנכרון"));
  const status = el("div"); box.appendChild(status);
  const form = el("div", "syncform"); form.hidden = true;
  let layer = null; // the open form is a step of its own: back closes it, not the app
  const show = () => { form.hidden = false; layer = openLayer("sync", () => { form.hidden = true; }); };
  const hide = () => closeLayer(layer);
  function line() {
    const c = getCfg(), s = lastStatus();
    if (!c) { status.textContent = "לא מחובר. הרפרנסים נשמרים רק בטלפון."; return; }
    const age = s ? new Date(s.at).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" }) : "";
    status.textContent = `${c.repo} · ${pendingCount() ? "ממתינים: " + pendingCount() : "הכול מסונכרן"}` + (s ? (s.ok ? ` · ${age}` : ` · שגיאה: ${s.msg}`) : "");
  }
  line();
  const row = el("div", "row");
  const toggle = el("button", "btn", getCfg() ? "הגדרות" : "חיבור"); toggle.type = "button"; toggle.addEventListener("click", () => { form.hidden ? show() : hide(); });
  row.appendChild(toggle);
  if (getCfg()) {
    const now = el("button", "btn", "סנכרן עכשיו"); now.type = "button";
    now.addEventListener("click", async () => { now.disabled = true; try { const r = await syncNow(); toast(`עלו ${r.up}, ירדו ${r.down}`); if (r.down) onSynced && onSynced(); } catch (e) { toast("הסנכרון לא הצליח: " + e.message + ". לנסות שוב"); } now.disabled = false; line(); });
    row.appendChild(now);
  }
  box.appendChild(row);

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
      syncNow().then(() => { onSynced && onSynced(); }).catch(() => renderSyncBox2());
    } catch (e) { toast("שגיאה: " + e.message); }
    go.disabled = false; line();
  });
  const off = el("button", "btn ghost", "ניתוק"); off.type = "button"; off.addEventListener("click", () => { clearCfg(); toast("נותק"); hide(); renderSyncBox2(); });
  form.appendChild(repo); form.appendChild(tok);
  const r2 = el("div", "row"); r2.appendChild(go); if (getCfg()) r2.appendChild(off); form.appendChild(r2);
  box.appendChild(form);
  function renderSyncBox2() { const n = renderSyncBox(root, onSynced); box.replaceWith(n); }
  root.appendChild(box);
  return box;
}
