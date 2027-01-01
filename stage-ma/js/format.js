// AST -> שורת פקודה. כך כל לחיצה במסך כותבת את הפקודה, ואותה פקודה נכתבת גם בשפה השנייה (שורת "ב-MA2").
import { LANG } from "./lang.js";
const sign = n => (n < 0 ? "-" : "") + Math.abs(n);
const obj = t => t ? ` ${t.obj} ${t.id}` : "";

function list(l) {
  let last = null, out = l.lead ? l.lead + " " : "";
  l.terms.forEach((t, i) => {
    if (i) out += ` ${t.op} `;
    if (t.obj !== last) out += t.obj + " ";
    last = t.obj;
    out += t.name != null ? `"${t.name}"` : t.from == null ? "Thru" + (t.to == null ? "" : " " + t.to) : t.to === t.from ? t.from : `${t.from} Thru${t.to == null ? "" : " " + t.to}`;
  });
  return out;
}
const times = a => (a.fade != null ? ` Fade ${a.fade}` : "") + (a.delay != null ? ` Delay ${a.delay}` : "");

export function format(a, dialect = "ma3") {
  const L = LANG[dialect];
  switch (a.type) {
    case "select": return list(a);
    case "default": return a.obj;
    case "at": {
      const head = [a.list && list(a.list), a.attribute && `Attribute "${a.attribute}"`].filter(Boolean).join(" "), v = a.value;
      const only = v.values?.length === 1 && typeof v.values[0] === "string" && !a.attribute;
      const body = only ? (v.values[0] === "full" ? "Full" : "Zero")
        : "At " + (v.kind === "preset" ? `Preset ${v.preset}` : v.kind === "rel" ? `${v.by < 0 ? "-" : "+"} ${Math.abs(v.by)}` : v.values.map(x => x === "full" ? "Full" : x === "zero" ? "Zero" : sign(x)).join(" Thru "));
      return (head ? head + " " : "") + body + times(a);
    }
    case "time": return times(a).trim();
    case "preset": return `Preset ${a.preset}`;
    case "clear": return a.level;
    case "go": return L.go + obj(a.target);
    case "goto": return `Goto Cue ${a.cue}${obj(a.target)}${a.fade != null ? ` Fade ${a.fade}` : ""}`;
    case "off": return "Off" + (a.target ? obj(a.target) : " " + list(a.list));
    case "release": return "Release" + (a.attribute ? ` Attribute "${a.attribute}"` : a.list ? " " + list(a.list) : "");
    case "block": case "unblock": return `${a.type === "block" ? "Block" : "Unblock"}${obj(a.target)} Cue ${a.cue}`;
    case "selectObject": return "Select" + obj(a.target);
    case "object": return obj(a.target).trim();
    case "selectFrom": return (obj(a.target) + ` Cue ${a.cue}`).trim();
    case "store": {
      let s = "Store" + (a.what === "Cue" ? obj(a.target) + " Cue" + (a.id != null ? " " + a.id : "") : ` ${a.what}${a.id != null ? " " + a.id : ""}`);
      if (a.name != null) s += ` "${a.name}"`;
      if (a.fade != null) s += ` ${L.cueFade} ${typeof a.fade === "object" ? `${a.fade.in}/${a.fade.out}` : a.fade}`;
      if (a.delay != null) s += ` ${L.cueDelay} ${a.delay}`;
      return s + a.options.map(o => " /" + o).join("");
    }
  }
  throw new Error("אין כתיבה לסוג " + a.type);
}
