// טקסט בעברית ממורכז, ומה שיוצא יותר משלוש שורות מיושר לימין (אוריה, 30.12). נמדד על המסך, כי זה תלוי ברוחב
const TEXT = ".task p, .page .text p, dialog p, .hint:not(.menu) span, .sheet .card p, .tip, .g-ask, .g-msg";
let waiting = false;
function align() {
  waiting = false;
  for (const el of document.querySelectorAll(TEXT)) {
    const line = parseFloat(getComputedStyle(el).lineHeight), height = el.scrollHeight;
    if (height && line) el.classList.toggle("long", height > line * 3.5);
  }
}
const soon = () => { if (!waiting) { waiting = true; requestAnimationFrame(align); } };
new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["open", "hidden", "style"] });
addEventListener("resize", soon);
document.addEventListener("toggle", soon, true);
document.fonts?.ready.then(soon);
soon();
