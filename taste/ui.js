// Small DOM helpers and code-drawn icons (no external assets).
export function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
const NS = "http://www.w3.org/2000/svg";
const PATHS = {
  home: "M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  grid: "M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z",
  cards: "M6 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM9 3h6M9 21h6",
  compass: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6L6 18",
  sync: "M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5",
  sliders: "M4 8h8M16 8h4M4 16h4M12 16h8M14 6v4M10 14v4",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"
};
export function icon(name, size = 22) {
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", size); s.setAttribute("height", size);
  s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", "1.8");
  s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); s.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(NS, "path"); p.setAttribute("d", PATHS[name]); s.appendChild(p);
  return s;
}
// Row of toggle chips. selected: Set. onChange(selected) after each toggle.
export function chipRow(options, selected, onChange) {
  const box = el("div", "chips");
  options.forEach(o => {
    const b = el("button", "chip" + (selected.has(o) ? " on" : ""), o); b.type = "button";
    b.addEventListener("click", () => { selected.has(o) ? selected.delete(o) : selected.add(o); b.classList.toggle("on", selected.has(o)); onChange && onChange(selected); });
    box.appendChild(b);
  });
  return box;
}
let tt;
export function toast(msg, action) {
  const t = document.getElementById("toast"); t.textContent = msg;
  if (action) { const b = el("button", "toastbtn", action.label); b.type = "button"; b.addEventListener("click", () => { t.hidden = true; action.fn(); }); t.appendChild(b); }
  t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, action ? 7000 : 2400);
}
// כפתור קובץ הוא <label>: כדי שאפשר יהיה להגיע אליו ולהפעיל אותו גם במקלדת
export function keyFile(lab, inp) {
  lab.tabIndex = 0; lab.setAttribute("role", "button");
  lab.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inp.click(); } });
}
const urls = new Map();
export function dropImgUrl(id) { const u = urls.get(id); if (u) { URL.revokeObjectURL(u); urls.delete(id); } }
export function imgUrl(id, blob) { if (!urls.has(id)) urls.set(id, URL.createObjectURL(blob)); return urls.get(id); }
