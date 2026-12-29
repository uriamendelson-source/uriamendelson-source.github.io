// בניית DOM בלי innerHTML, וכתיבה מצומצמת של markdown לטקסט של היחידות.
const SVG = "http://www.w3.org/2000/svg";

function fill(node, props, children) {
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : v);
  }
  node.append(...children.flat(Infinity).filter(c => c != null && c !== false));
  return node;
}
export const h = (tag, props, ...children) => fill(document.createElement(tag), props, children);
export const s = (tag, props, ...children) => fill(document.createElementNS(SVG, tag), props, children);

/** טקסט בעברית עם קטעים באנגלית ובמספרים. כל קטע מבודד, אחרת "Store, Cue, Go" בתוך משפט בעברית נקרא הפוך.
 *  קטע = מילים רצופות ("Fixture 101 At 50", "Group 1 - Fixture 103"), שם של Mode ("5: DIM RGBW") או מילה במירכאות. פסיק, נקודה וסוגריים מפרידים */
const WORD = String.raw`(?:"[A-Za-z0-9][^"א-ת]*"|\/?[A-Za-z0-9]+(?:[.\/'&=:+-][A-Za-z0-9]+)*(?:\[\d+\]|[+%])?|\[\d+\])`;
const RUN = new RegExp(String.raw`((?:Mode )?\d+: [A-Z]+(?: [A-Z]+)*|${WORD}(?: (?:[-+=] )?${WORD})*)`);
export const bidi = text => String(text).split(RUN).map((part, i) => i % 2 ? h("bdi", { dir: "ltr" }, part) : part);

/** **מודגש**, `קוד`, [קישור](https://...), [דף של פנס](book:מזהה) ומה שמראים על הבמה: [פנסים](fix:201-206), [קבוצה](group:2), [קיו](cue:3) ו-[התוצאה](now:) */
export function inline(text) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((?:https:\/\/|book:|fix:|group:|cue:|now:)[^)\s]*\))/).filter(Boolean).map(part => {
    if (part.startsWith("**")) return h("strong", null, inline(part.slice(2, -2)));
    if (part.startsWith("`")) return h("code", { dir: "ltr" }, part.slice(1, -1));
    const page = part.match(/^\[([^\]]+)\]\(book:([\w-]+)\)$/);
    if (page) return h("button", { type: "button", class: "inlink", onclick: () => document.dispatchEvent(new CustomEvent("open-book", { detail: { fixture: page[2] } })) }, inline(page[1]));
    const lamps = part.match(/^\[([^\]]+)\]\((fix|group|cue|now):(\d*)-?(\d*)\)$/);
    if (lamps) return h("button", { type: "button", class: "inlink", onclick: e => e.target.dispatchEvent(new CustomEvent("show-lamps", { bubbles: true, detail: { kind: lamps[2], from: +lamps[3], to: +lamps[4] } })) }, inline(lamps[1]));
    const link = part.match(/^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/);
    return link ? h("a", { href: link[2], target: "_blank", rel: "noopener noreferrer" }, link[1]) : bidi(part);
  });
}

/** פסקאות, רשימה ממוספרת וטבלה */
export function md(text) {
  const out = []; let list = null, table = null;
  for (const line of text.split("\n")) {
    const num = line.match(/^\s*\d+\.\s+(.*)$/);
    if (line.startsWith("|")) {
      list = null;
      if (/^\|[\s|:-]+\|$/.test(line)) continue;
      const cells = line.slice(1, -1).split("|").map(c => c.trim()), head = !table;
      if (head) { table = h("table"); out.push(h("div", { class: "scroll" }, table)); }
      table.append(h("tr", null, cells.map(c => h(head ? "th" : "td", null, inline(c)))));
      continue;
    }
    table = null;
    if (num) { if (!list) out.push(list = h("ol")); list.append(h("li", null, inline(num[1]))); continue; }
    list = null;
    if (line.trim()) out.push(h("p", null, inline(line)));
  }
  return out;
}

export function toast(message, kind = "") {
  document.querySelector(".toast")?.remove();
  const t = h("div", { class: "toast " + kind, role: "status" }, bidi(message));
  document.body.append(t);
  setTimeout(() => t.remove(), kind === "good" ? 2200 : 4200);
}
