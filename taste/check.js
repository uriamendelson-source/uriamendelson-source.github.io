// ?check=1: the rules that can be checked from code (שיטת פיתוח אפליקציות, 7, 7א, 5), plus radii, icons and items without image.
// Not checkable here: whether to animate at all, whether messages are true and helpful, extreme data (only horizontal overflow).
const OK_PX = new Set([0, 2, 4, 12, 18, 20]); // the scale in design.css, and 18 for the add button. + 999px (pill) and 50% (round)
const all = (root, sel) => [...root.querySelectorAll(sel)].filter(n => !n.closest("#checkpanel"));
const shown = n => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
const name = n => n.tagName.toLowerCase() + (typeof n.className === "string" && n.className ? "." + n.className.split(" ")[0] : "");
const uniq = a => [...new Set(a)];
const TAP = "button, a[href], label.btn, [role=button]";

export function auditRadii(root = document.body) {
  const bad = [];
  all(root, "*").filter(shown).forEach(n => {
    const cs = getComputedStyle(n);
    ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomLeftRadius", "borderBottomRightRadius"].forEach(k => {
      const first = cs[k].split(" ")[0];
      if (first === "50%") return;
      const px = parseFloat(first);
      if (px >= 900 || OK_PX.has(px)) return;
      bad.push(`${name(n)} ${k}=${first}`);
    });
  });
  return uniq(bad);
}
export function auditEmptyIcons(root = document.body) {
  const bad = [];
  all(root, "button, a, label").filter(shown).forEach(n => {
    if (!n.textContent.trim() && !n.getAttribute("aria-label")) bad.push(`${n.tagName.toLowerCase()} בלי טקסט ובלי aria-label`);
  });
  all(root, "svg").forEach(s => { if (!s.querySelector("path,circle,rect,line,polyline,polygon")) bad.push("svg ריק"); });
  return bad;
}
// every style rule of our own sheets, with the @media it sits in
function rules() {
  const out = [];
  const walk = (list, media, sheet) => [...list].forEach(r => {
    if (r.cssRules && r.media) walk(r.cssRules, r.media.mediaText, sheet);
    else if (r.style && r.selectorText) out.push({ r, media, sheet });
  });
  [...document.styleSheets].forEach(s => { try { walk(s.cssRules, "", (s.href || "").split("/").pop()); } catch (e) { /* foreign sheet */ } });
  return out;
}
// elements that no rule with this pseudo-class covers
function without(pseudo, list, nodes) {
  const sels = list.flatMap(x => x.r.selectorText.split(",")).filter(s => s.includes(pseudo)).map(s => s.split(pseudo).join("").trim() || "*");
  return uniq(nodes.filter(n => !sels.some(s => { try { return n.matches(s); } catch (e) { return false; } })).map(name));
}
const rgb = s => (s.match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number);
const lum = c => { const [r, g, b] = c.slice(0, 3).map(x => x / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const backOf = e => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length < 4 || c[3] > .9) return c; } return rgb(getComputedStyle(document.body).backgroundColor); };
const ratio = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05);
export function auditContrast(root = document.body) {
  const bad = [];
  all(root, "*").filter(shown).forEach(n => {
    const cs = getComputedStyle(n), size = parseFloat(cs.fontSize);
    const need = size >= 24 || (size >= 18.66 && +cs.fontWeight >= 700) ? 3 : 4.5;
    const test = (color, what) => { const k = ratio(rgb(color), backOf(n)); if (k < need) bad.push(`${what} ${k.toFixed(2)}:1`); };
    if ([...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) test(cs.color, name(n));
    if (n.matches("input[placeholder]")) test(getComputedStyle(n, "::placeholder").color, "טקסט רמז ב-" + name(n));
  });
  return uniq(bad);
}
export function auditTouch(root = document.body) {
  const nodes = all(root, TAP).filter(shown), list = rules();
  return {
    focus: without(":focus-visible", list, nodes),
    active: without(":active", list, nodes),
    action: uniq(nodes.filter(n => !["manipulation", "none"].includes(getComputedStyle(n).touchAction)).map(name)),
    hover: list.filter(x => x.r.selectorText.includes(":hover") && !/hover:\s*hover/.test(x.media)).map(x => x.r.selectorText)
  };
}
export function auditMotion(root = document.body) {
  const bad = [];
  all(root, "*").forEach(n => {
    const cs = getComputedStyle(n);
    const times = cs.transitionDuration.split(",").map(parseFloat);
    cs.transitionProperty.split(",").map(s => s.trim()).forEach((p, i) => {
      if (times[i % times.length] > 0 && p !== "transform" && p !== "opacity") bad.push(`${name(n)} transition: ${p}`);
    });
  });
  if (!rules().some(x => /prefers-reduced-motion/.test(x.media))) bad.push("אין כלל prefers-reduced-motion");
  return uniq(bad);
}
export function auditPage() {
  const bad = [], meta = (document.querySelector("meta[name=viewport]") || {}).content || "";
  if (/user-scalable\s*=\s*no|maximum-scale\s*=\s*1\b/.test(meta)) bad.push("הגדלה חסומה ב-viewport");
  if (!meta.includes("viewport-fit=cover")) bad.push("חסר viewport-fit=cover");
  if (document.documentElement.scrollWidth > innerWidth) bad.push(`גלילה לרוחב: ${document.documentElement.scrollWidth}px במסך ${innerWidth}px`);
  [document.documentElement, document.body].forEach(n => { if (getComputedStyle(n).overscrollBehaviorY !== "none") bad.push(`overscroll-behavior חסר ב-${n.tagName.toLowerCase()}`); });
  rules().forEach(({ r, sheet }) => { if (/\d\s*vh\b/.test(r.style.cssText)) bad.push(`vh במקום dvh: ${sheet} ${r.selectorText}`); });
  return uniq(bad);
}
export function auditType(root = document.body) {
  const small = uniq(all(root, "input:not([type=file]):not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea, select")
    .filter(n => parseFloat(getComputedStyle(n).fontSize) < 16).map(n => `${name(n)} ${getComputedStyle(n).fontSize}`));
  const nums = [], font = [];
  all(root, "*").filter(shown).forEach(n => {
    const own = [...n.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join("").trim();
    if (!own) return;
    const cs = getComputedStyle(n);
    if (/^\d+$|\d+ מתוך \d+|^נשארו \d+/.test(own) && !cs.fontVariantNumeric.includes("tabular-nums")) nums.push(`${name(n)} "${own.slice(0, 20)}"`);
    if (!cs.fontFamily.includes("Arimo")) font.push(`${name(n)} ${cs.fontFamily.slice(0, 30)}`);
  });
  // colours written straight into taste.css rules (variables defined with -- are fine)
  const hard = rules().filter(x => x.sheet === "taste.css" && [...x.r.style].some(p => !p.startsWith("--") && /#[0-9a-f]{3}|rgba?\((?!0, 0, 0, 0\))/i.test(x.r.style.getPropertyValue(p)))).map(x => x.r.selectorText);
  return { small, nums: uniq(nums), font: uniq(font), hard };
}
export async function runCheck(items) {
  const noImg = items.filter(i => i.status !== "ארכיון" && !i.image).map(i => i.id);
  const t = auditTouch(), ty = auditType();
  return {
    "צבעים כתובים ישירות": ty.hard, "פונט מחוץ למשתנה": ty.font, "בלי focus-visible": t.focus, "תנועה": auditMotion(),
    "עמוד (גלילה, viewport, vh, overscroll)": auditPage(), "ניגודיות": auditContrast(), "בלי active": t.active,
    "בלי touch-action": t.action, "hover בלי media": t.hover, "שדה מתחת ל-16": ty.small, "מספר בלי tabular-nums": ty.nums,
    "רדיוסים מחוץ לסולם": auditRadii(), "אייקונים ריקים": auditEmptyIcons(), "פריטים בלי תמונה": noImg
  };
}
export function showReport(rep) {
  const old = document.getElementById("checkpanel"); if (old) old.remove();
  const d = document.createElement("div"); d.id = "checkpanel"; d.className = "checkpanel";
  const line = ([t, a]) => `${t}: ${a.length ? a.length + "\n  " + a.slice(0, 8).join("\n  ") : "0, תקין"}`;
  d.textContent = ["בדיקה (?check=1)", ...Object.entries(rep).map(line)].join("\n");
  document.body.appendChild(d);
}
