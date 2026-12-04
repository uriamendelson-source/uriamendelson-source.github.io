// ?check=1: radii must come from the scale, no empty icons, items without image.
const OK_PX = new Set([0, 3, 6, 12, 14, 20]); // + 999px (pill) and 50% (round)
export function auditRadii(root = document.body) {
  const bad = [];
  root.querySelectorAll("*").forEach(n => {
    const r = n.getBoundingClientRect(); if (!r.width || !r.height) return;
    const cs = getComputedStyle(n);
    ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomLeftRadius", "borderBottomRightRadius"].forEach(k => {
      const first = cs[k].split(" ")[0];
      if (first === "50%") return;
      const px = parseFloat(first);
      if (px >= 900 || OK_PX.has(px)) return;
      bad.push(`${n.tagName.toLowerCase()}${n.className ? "." + String(n.className).split(" ")[0] : ""} ${k}=${first}`);
    });
  });
  return [...new Set(bad)];
}
export function auditEmptyIcons(root = document.body) {
  const bad = [];
  root.querySelectorAll("button, a, label").forEach(n => {
    const r = n.getBoundingClientRect(); if (!r.width || !r.height) return;
    if (!n.textContent.trim() && !n.getAttribute("aria-label")) bad.push(`${n.tagName.toLowerCase()} בלי טקסט ובלי aria-label`);
  });
  root.querySelectorAll("svg").forEach(s => { if (!s.querySelector("path,circle,rect,line,polyline,polygon")) bad.push("svg ריק"); });
  return bad;
}
export async function runCheck(items) {
  const noImg = items.filter(i => i.status !== "ארכיון" && !i.image).map(i => i.id);
  return { radii: auditRadii(), icons: auditEmptyIcons(), noImage: noImg };
}
export function showReport(rep) {
  const old = document.getElementById("checkpanel"); if (old) old.remove();
  const d = document.createElement("div"); d.id = "checkpanel"; d.className = "checkpanel";
  const line = (t, a) => `${t}: ${a.length ? a.length + "\n  " + a.slice(0, 8).join("\n  ") : "0, תקין"}`;
  d.textContent = ["בדיקה (?check=1)", line("רדיוסים מחוץ לסולם", rep.radii), line("אייקונים ריקים", rep.icons), line("פריטים בלי תמונה", rep.noImage)].join("\n");
  document.body.appendChild(d);
}
