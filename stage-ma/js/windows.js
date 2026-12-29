// החלון המתחלף: Fixture Sheet, Groups, Presets, Cues ו-DMX. חלון ה-Patch ב-patchwin.js. t = הזמן עכשיו, כדי ש-Fade ייראה חי.
import { WORK_LIGHT } from "./show.js";
import { h, s } from "./dom.js";
import { FEATURE_GROUPS, findAttrs } from "./fixtures.js";
import { addr } from "./patch.js";
import { help } from "./book.js";

const COLS = [["Dim", "Dimmer"], ["Pan", "Pan"], ["Tilt", "Tilt"], ["R", "Color R"], ["G", "Color G"], ["B", "Color B"]];
const typeOf = (show, fid) => show.lib.type(show.patch.get(fid).type);
const attrsOf = (show, fid, base) => show.patch.mode(show.patch.get(fid)).attrs.filter(a => a.base === base);

/** attr: העמודה של התכונה שנבחרה ב-Encoder מודגשת. פס ליד המספר: דולק. פס ומספר אדומים: בין 1 ל-10, כדי שערך שנשכח יבלוט */
const NONE = new Set(); // marks: מה השתנה בשורה האחרונה. השורה שלו ברשימה מסומנת
export function sheetWindow({ show, onTap, t = 0, attr = null, marks = NONE }) {
  const ids = show.patch.ids();
  if (!ids.length) return h("p", { class: "empty" }, "אין פנסים ב-Patch.");
  const look = show.look(t), prog = show.programmer, sel = prog.selection, kind = fid => typeOf(show, fid).class;
  // הפנסים שנבחרו או שיש להם ערך קודם, כדי שלא צריך לגלול אליהם
  const touched = f => sel.includes(f) || prog.values[f];
  const order = [...sel.filter(f => ids.includes(f)), ...ids.filter(f => !sel.includes(f) && touched(f)), ...ids.filter(f => !touched(f))];
  const span = i => { let n = i; while (n < order.length && kind(order[n]) === kind(order[i])) n++; return n - i; };
  const on = base => base === attr ? " on" : "", low = (base, v) => base !== "Pan" && base !== "Tilt" && v > 0 && v <= 10;
  return h("table", { class: "sheet", dir: "ltr" },
    h("thead", null, h("tr", null, h("th", { class: "side" }), h("th", { class: "id" }, "Fix"), COLS.map(([label, base]) => h("th", { "data-c": label, class: on(base) || null }, label)))),
    h("tbody", null, order.map((fid, i) => {
      const dim = Math.round(Object.entries(look[fid]).find(([k]) => k === "Dimmer" || k.startsWith("Dimmer ["))?.[1].v || 0), first = !i || kind(order[i - 1]) !== kind(fid), n = first && span(i);
      return h("tr", { class: (sel.includes(fid) ? "sel " : "") + (dim > 10 ? "lit" : dim > 0 ? "near" : "") + (marks.has(`fix:${fid}`) ? " marked" : "") },
        first && h("td", { class: "side" + (n < 2 ? " one" : ""), rowspan: n }, h("span", null, kind(fid))),
        h("th", { class: "id" }, h("button", { type: "button", onclick: () => onTap(fid) }, String(fid))),
        COLS.map(([label, base]) => {
          const a = attrsOf(show, fid, base)[0];
          if (!a) return h("td", { "data-c": label, class: "none" + on(base) }, "...");
          const v = Math.round(look[fid][a.attr].v);
          return h("td", { "data-c": label, class: (prog.values[fid]?.[a.attr]?.active ? "active" : "") + (v === 0 ? " zero" : low(base, v) ? " low" : "") + on(base) }, String(v));
        }));
    })));
}

export function groupsWindow({ show, onTap, onMaster, marks = NONE }) {
  const groups = [...show.groups.values()].sort((a, b) => a.id - b.id);
  if (!groups.length) return h("p", { class: "empty" }, "אין עדיין Groups. בוחרים פנסים, ואז Store Group ומספר.");
  return h("div", { class: "groups" }, groups.map((g, i) => {
    const out = h("output", null, `${g.master}%`);
    return h("div", { class: "group" + (marks.has(`group:${g.id}`) ? " marked" : "") },
      h("button", { type: "button", dir: "ltr", onclick: () => onTap(g.id) }, h("b", null, `Group ${g.id}`), h("span", null, g.name || "בלי שם"), h("small", null, h("strong", null, [...new Set(g.fixtures.map(f => typeOf(show, f).class))].join(", ")), " ", g.fixtures.join(" "))),
      h("div", { class: "master" }, h("div", null, "Master", i === 0 && help("master")),
        h("input", { type: "range", dir: "ltr", min: 0, max: 100, step: 5, value: g.master, "aria-label": `Master של Group ${g.id}`, oninput: e => { out.textContent = `${e.target.value}%`; }, onchange: e => onMaster(g.id, +e.target.value) }),
        out));
  }));
}

/* ---------- Presets ---------- */
const swatch = rgb => s("svg", { viewBox: "0 0 10 10", class: "swatch", "aria-hidden": "true" }, s("rect", { width: 10, height: 10, fill: `rgb(${rgb.map(v => Math.round(v * 2.55)).join(",")})` }));
const RGB = ["Color R", "Color G", "Color B"];

export function presetsWindow({ show, onTap, marks = NONE }) {
  const list = [...show.presets.values()].sort((a, b) => parseFloat(a.id) - parseFloat(b.id));
  if (!list.length) return h("p", { class: "empty" }, "אין עדיין Presets. נותנים ערך, ואז Store Preset ומספר.");
  return h("div", { class: "groups" }, list.map(p => {
    const first = p.mode === "Universal" ? p.uni : Object.values(p.data)[0] || {}, rgb = RGB.map(a => first[a]), color = rgb.every(v => v !== undefined);
    const what = Object.entries(first).filter(([a]) => !RGB.includes(a) || !color).slice(0, 3).map(([a, v]) => `${a} ${Math.round(v)}`).join(" · ");
    return h("div", { class: "group" + (marks.has(`preset:${p.id}`) ? " marked" : "") }, h("button", { type: "button", dir: "ltr", onclick: () => onTap(p.id) }, color && swatch(rgb), h("b", null, `Preset ${p.id}`), h("span", null, p.name),
      h("small", null, h("strong", null, FEATURE_GROUPS[p.id.split(".")[0]]), " ", p.mode === "Universal" ? "Universal" : `Selective: ${Object.keys(p.data).join(" ")}`, what && ` · ${what}`)));
  }));
}

/* ---------- Cues: מה כתוב בכל קיו, ומה הגיע ב-Tracking ---------- */
/** עמודה לכל קבוצה שמופיעה ברשימה, בלי קבוצות שכבר נכללות באחת קודמת */
function columnsOf(show, seq) {
  const used = new Set(seq.cues.flatMap(c => Object.keys(c.data).map(Number))), covered = new Set(), out = [];
  for (const g of show.groups.values()) if (g.fixtures.some(f => used.has(f)) && !g.fixtures.every(f => covered.has(f))) { out.push({ name: g.name || `Group ${g.id}`, fid: g.fixtures.find(f => used.has(f)) }); g.fixtures.forEach(f => covered.add(f)); }
  return out;
}
export function cuesWindow({ show, peek, onPeek, onFader, marks = NONE }) {
  const lists = [...show.sequences.values()].filter(q => q.cues.length && q.id !== WORK_LIGHT);
  if (!lists.length) return h("p", { class: "empty" }, "אין עדיין קיוז. נותנים ערכים, ואז Store Cue ומספר.");
  const cell = (seq, cue, state, fid) => {
    const dim = findAttrs(show.patch.mode(show.patch.get(fid)), "Dimmer")[0]?.attr, e = state[fid]?.[dim], out = cue.data[fid]?.[dim]?.val.release, color = RGB.map(a => state[fid]?.[a]);
    return h("td", { class: e?.hard || out ? "written" : "tracked" },
      out ? "Rel" : e ? (e.hard ? "" : "‹") + Math.round(show.num(e.val, fid, dim) ?? 0) : "·",
      color.some(Boolean) && h("span", { class: color.some(c => c?.hard) ? "own" : null }, swatch(color.map((c, i) => (c && show.num(c.val, fid, RGB[i])) ?? 100))));
  };
  return h("div", { class: "cues" }, lists.map((seq, k) => {
    const player = show.players.get(seq.id), cols = columnsOf(show, seq), out = h("output", null, `${player.fader}%`), exec = [...show.executors].find(([, id]) => id === seq.id)?.[0];
    return h("section", null,
      h("header", { dir: "ltr" }, h("b", null, `Sequence ${seq.id}`), exec && [h("small", null, `Executor ${exec}`),
        h("input", { type: "range", min: 0, max: 100, step: 5, value: player.fader, "aria-label": `פיידר של Executor ${exec}`, oninput: e => { out.textContent = `${e.target.value}%`; }, onchange: e => onFader(seq.id, +e.target.value) }), out], k === 0 && help("cuesheet")),
      h("div", { class: "scroll" }, h("table", { dir: "ltr" },
        h("tr", null, h("th", null, "Cue"), cols.map(c => h("th", null, c.name))),
        seq.cues.map(c => { const state = seq.resolve(c.no), id = `${seq.id}:${c.no}`; return h("tr", { class: (player.current === c.no ? "running" : "") + (marks.has(`cue:${id}`) ? " marked" : "") },
          h("th", null, h("button", { type: "button", "aria-pressed": String(peek === id), onclick: () => onPeek(id) }, player.current === c.no && "▶ ", `${c.no} ${c.name}`, c.fade ? h("small", null, ` ${typeof c.fade === "object" ? `${c.fade.in}/${c.fade.out}` : c.fade}s`) : null)),
          cols.map(x => cell(seq, c, state, x.fid))); }))));
  }), h("p", { class: "muted" }, "מספר בולט נכתב בקיו עצמו. ", h("bdi", { dir: "ltr" }, "‹"), " ממשיך מקיו קודם. נגיעה בקיו מראה אותו על הבמה."));
}

export function dmxWindow({ show, t = 0 }) {
  const ids = show.patch.ids();
  if (!ids.length) return h("p", { class: "empty" }, "אין פנסים ב-Patch.");
  const dmx = show.dmx(t), sel = show.programmer.selection;
  const near = f => sel.includes(f) ? 2 : show.programmer.values[f] ? 1 : 0;
  const order = [...ids].sort((a, b) => near(b) - near(a) || a - b);
  return h("div", { class: "dmx", dir: "ltr" }, order.map(fid => {
    const f = show.patch.get(fid), mode = show.patch.mode(f), buf = dmx.get(f.universe);
    return h("section", null,
      h("h4", null, `Fixture ${fid} · ${typeOf(show, fid).class} · ${addr(f.universe, f.address)}`),
      h("div", null, mode.channels.map((c, i) => {
        const a = f.address + i, v = buf[a - 1] ?? 0;
        return h("span", { class: v ? "on" : null, title: c.attr }, h("small", null, String(a)), String(v), h("small", null, c.attr === "-" ? "" : c.attr.replace("Color ", "").slice(0, 7)));
      })));
  }));
}
