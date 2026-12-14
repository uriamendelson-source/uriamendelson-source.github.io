// החלון המתחלף: Fixture Sheet, Groups ו-DMX. חלון ה-Patch ב-patchwin.js.
import { h } from "./dom.js";
import { addr } from "./patch.js";
import { help } from "./book.js";

const COLS = [["Dim", "Dimmer"], ["Pan", "Pan"], ["Tilt", "Tilt"], ["R", "Color R"], ["G", "Color G"], ["B", "Color B"]];
const attrsOf = (show, fid, base) => show.patch.mode(show.patch.get(fid)).attrs.filter(a => a.base === base);

export function sheetWindow({ show, onTap }) {
  const ids = show.patch.ids();
  if (!ids.length) return h("p", { class: "empty" }, "אין פנסים ב-Patch.");
  const look = show.look(0), prog = show.programmer, sel = prog.selection;
  // הפנסים שנבחרו או שיש להם ערך קודם, כדי שלא צריך לגלול אליהם
  const touched = f => sel.includes(f) || prog.values[f];
  const order = [...sel.filter(f => ids.includes(f)), ...ids.filter(f => !sel.includes(f) && touched(f)), ...ids.filter(f => !touched(f))];
  return h("table", { class: "sheet", dir: "ltr" },
    h("thead", null, h("tr", null, h("th", null, "Fixture"), COLS.map(c => h("th", null, c[0])))),
    h("tbody", null, order.map(fid => h("tr", { class: sel.includes(fid) ? "sel" : null },
      h("th", null, h("button", { type: "button", onclick: () => onTap(fid) }, String(fid))),
      COLS.map(([, base]) => {
        const a = attrsOf(show, fid, base)[0];
        if (!a) return h("td", { class: "none" });
        const active = prog.values[fid]?.[a.attr]?.active, v = Math.round(look[fid][a.attr].v);
        return h("td", { class: active ? "active" : null }, String(v));
      })))));
}

export function groupsWindow({ show, onTap, onMaster }) {
  const groups = [...show.groups.values()].sort((a, b) => a.id - b.id);
  if (!groups.length) return h("p", { class: "empty" }, "אין עדיין Groups. בוחרים פנסים, ואז Store Group ומספר.");
  return h("div", { class: "groups" }, groups.map((g, i) => {
    const out = h("output", null, `${g.master}%`);
    return h("div", { class: "group" },
      h("button", { type: "button", dir: "ltr", onclick: () => onTap(g.id) }, h("b", null, `Group ${g.id}`), h("span", null, g.name || "בלי שם"), h("small", null, g.fixtures.join(" "))),
      h("div", { class: "master" }, h("div", null, "Master", i === 0 && help("master")),
        h("input", { type: "range", dir: "ltr", min: 0, max: 100, step: 5, value: g.master, "aria-label": `Master של Group ${g.id}`, oninput: e => { out.textContent = `${e.target.value}%`; }, onchange: e => onMaster(g.id, +e.target.value) }),
        out));
  }));
}

export function dmxWindow({ show }) {
  const ids = show.patch.ids();
  if (!ids.length) return h("p", { class: "empty" }, "אין פנסים ב-Patch.");
  const dmx = show.dmx(0), sel = show.programmer.selection;
  const near = f => sel.includes(f) ? 2 : show.programmer.values[f] ? 1 : 0;
  const order = [...ids].sort((a, b) => near(b) - near(a) || a - b);
  return h("div", { class: "dmx", dir: "ltr" }, order.map(fid => {
    const f = show.patch.get(fid), mode = show.patch.mode(f), buf = dmx.get(f.universe);
    return h("section", null,
      h("h4", null, `Fixture ${fid} · ${addr(f.universe, f.address)}`),
      h("div", null, mode.channels.map((c, i) => {
        const a = f.address + i, v = buf[a - 1] ?? 0;
        return h("span", { class: v ? "on" : null, title: c.attr }, h("small", null, String(a)), String(v), h("small", null, c.attr === "-" ? "" : c.attr.replace("Color ", "").slice(0, 7)));
      })));
  }));
}
