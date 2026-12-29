// חלון ה-Patch: טבלה, הוספה, שינוי כתובת ו-Mode, Invert ומחיקה.
import { h, bidi, md } from "./dom.js";
import { addr } from "./patch.js";
import { help, readMore } from "./book.js";
import { icon } from "./icons.js";
import { shortName, fullName } from "./fixart.js";
import { ranges } from "./changed.js";

const parseAddr = text => { const m = String(text).trim().match(/^(?:(\d+)\.)?(\d+)$/); return m ? { universe: +(m[1] || 1), address: +m[2] } : null; };
// סימן השאלה יושב מחוץ ל-label, כדי שנגיעה בו לא תפתח את המקלדת
let serial = 0;
const field = (label, input, about) => { const id = `f${++serial}`; input.id = id; return h("div", { class: "field" }, h("div", null, h("label", { for: id }, label), about && help(about)), input); };
const num = (value, extra) => h("input", { type: "text", inputmode: "decimal", value, dir: "ltr", autocomplete: "off", ...extra });

/** דף הציוד: מה צריך להיות ב-Patch בסוף. בתדריך, ותחת ההוראה בזמן הביצוע (שם גם כמה כבר נכנס תקין) */
export function kitTable(session, progress) {
  const cell = v => h("td", null, h("bdi", { dir: "ltr" }, String(v)));
  return h("table", { class: "kit" },
    h("tr", null, ["פנס", "כמות", "ערוצים לפנס", "Mode", "Fixture", progress && "נכנסו"].filter(Boolean).map(t => h("th", null, t))),
    session.kit.map(r => h("tr", { class: progress && r.ready === r.count ? "in" : null },
      cell(shortName(session.lib.type(r.type))), cell(r.count), cell(r.channels), cell(r.mode), cell(r.count > 1 ? `${r.from}–${r.to}` : r.from),
      progress && h("td", null, h("bdi", { dir: "ltr" }, r.ready === r.count ? `✓ ${r.ready}` : String(r.ready))))));
}
/** שורה שנפתחת מתחת להוראה: "דף הציוד" */
const panel = (note, open, toggle, body) => h("div", { class: "kitbox" },
  h("button", { type: "button", class: "fold", "aria-expanded": String(open), onclick: toggle }, icon(open ? "less" : "more"), h("b", null, "דף הציוד"), note && h("span", null, note)),
  open && body());
export function kitPanel(session, open, toggle) {
  const rows = session.kit, sum = key => rows.reduce((n, r) => n + r[key], 0);
  return panel(`נכנסו ${sum("ready")} מתוך ${sum("count")}`, open, toggle, () => [kitTable(session, true), readMore("layout")]);
}
/** שלב שהטבלה שלו כתובה בתדריך (1.7): אותה טבלה בדיוק, כי הכתובת החסרה בה היא התרגיל */
export const tableOf = brief => brief.match(/^\|.*(?:\n\|.*)*/m)?.[0] || null;
export const sheetPanel = (table, open, toggle) => panel("הטבלה מהתדריך", open, toggle, () => md(table));
const NONE = new Set(); // marks: מה השתנה עכשיו, ומסומן ברשימה

/**
 * editable: בשלבי Patch אפשר להוסיף ולמחוק. בשאר השלבים רק Invert.
 * draft: מה שהוקלד בטופס, נשמר בין ציורים.
 */
export function patchWindow({ session, editable, draft, redraw, act, edit, marks = NONE, news = null }) {
  const show = session.show, lib = session.lib, patch = show.patch, rig = session.rig;
  const types = rig.positions.map(p => p.type), name = t => fullName(lib.type(t)), modes = type => lib.type(type).modes.map(m => m.name);
  const problems = new Map(); for (const p of patch.check()) for (const f of [p.at, p.fid]) if (f) problems.set(f, p.message);

  const form = () => {
    draft.type ||= types[0];
    if (!modes(draft.type).includes(draft.mode)) draft.mode = modes(draft.type)[0];
    const bind = key => ({ oninput: e => { draft[key] = e.target.value; } });
    const submit = force => {
      const where = parseAddr(draft.address), fid = +draft.fid, count = +(draft.count || 1);
      if (!where || !Number.isInteger(fid) || !Number.isInteger(count) || count < 1 || count > 64) return draft.error = { message: "צריך Fixture ID וכתובת. כתובת כותבים כמו 1.121" }, redraw();
      const item = { k: "add", fid, count, type: draft.type, mode: draft.mode, ...where, ...(+draft.step && { step: +draft.step }), ...(force && { expect: "overlap" }) };
      const r = act(item);
      draft.error = r.ok ? null : { message: r.message, force: !force && r.problems.every(p => p.code === "overlap" || p.code === "past-end") };
      if (r.ok) { draft.fid = ""; draft.address = ""; draft.step = ""; }
      redraw();
    };
    return h("form", { class: "patchform", dir: "ltr", onsubmit: e => { e.preventDefault(); submit(false); } },
      field("Fixture Type", h("select", { dir: "ltr", onchange: e => { draft.type = e.target.value; draft.mode = null; draft.picked = true; redraw(); } }, types.map(t => h("option", { value: t, selected: t === draft.type }, name(t)))), "type"),
      field("Mode", h("select", { dir: "ltr", onchange: e => { draft.mode = e.target.value; } }, modes(draft.type).map(m => h("option", { value: m, selected: m === draft.mode }, m))), "mode"),
      field("Fixture ID", num(draft.fid || "", bind("fid")), "fid"),
      field("Amount", num(draft.count || "1", bind("count")), "amount"),
      field("Address", num(draft.address || "", { placeholder: "1.001", ...bind("address") }), "address"),
      field("Address step", num(draft.step || "", { placeholder: "רצוף", ...bind("step") }), "step"),
      draft.error && h("p", { class: "error", role: "alert" }, bidi(draft.error.message), draft.error.force && h("button", { type: "button", onclick: () => submit(true) }, "להוסיף בכל זאת")),
      h("button", { type: "submit", class: "primary" }, "Add Fixtures"));
  };

  const toggle = (fid, axis) => h("button", { type: "button", "aria-pressed": String(patch.get(fid)["invert" + axis]), onclick: () => { act({ k: "invert", fid, axis, set: !patch.get(fid)["invert" + axis] }); redraw(); } }, `Invert ${axis}`);

  const rowEditor = f => {
    const mode = patch.mode(f);
    return h("div", { class: "rowedit" },
      mode.byName.Pan && toggle(f.fid, "Pan"), mode.byName.Tilt && toggle(f.fid, "Tilt"), (mode.byName.Pan || mode.byName.Tilt) && help("invert"),
      editable && field("Address", num(addr(f.universe, f.address), { onchange: e => {
        const where = parseAddr(e.target.value);
        draft.error = where ? edit([f.fid], () => [{ ...f, ...where }]) : { message: "כתובת כותבים כמו 1.121" };
        redraw();
      } }), "address"),
      editable && h("button", { type: "button", onclick: () => { draft.open = null; act({ k: "remove", fid: f.fid }); redraw(); } }, "Delete"),
      !editable && !mode.byName.Pan && h("p", null, "אין מה לשנות בפנס הזה."));
  };

  const groups = types.map(type => [type, patch.ids().filter(f => patch.get(f).type === type)]).filter(g => g[1].length).sort((a, b) => a[1][0] - b[1][0]); // לפי מספר, כמו במיון של הקונסולה: 500 לפני 600 (אוריה, 29.12)
  // Mode לכל הסוג בבת אחת: הכתובות מתעדכנות ברצף מהראשון
  const setMode = (fids, mode) => {
    const first = patch.get(fids[0]), size = lib.mode(first.type, mode).footprint;
    draft.error = edit(fids, () => fids.map((fid, i) => ({ ...patch.get(fid), mode, address: first.address + i * size })));
    redraw();
  };

  // כמה סוגים בטבלה: כל סוג בשורה אחת, כדי שהטופס לא יברח למטה. סוג עם בעיה פתוח, ומה שפתחת או סגרת נשאר ככה
  draft.fold ||= {};
  const isOpen = (type, fids) => fids.length === 1 || !editable || (draft.fold[type] ?? (groups.length === 1 || fids.some(f => problems.has(f))));
  const where = fids => [...new Set(fids.map(f => patch.get(f).universe))].sort((a, b) => a - b).map(u => { const on = fids.map(f => patch.get(f)).filter(f => f.universe === u); return `${addr(u, Math.min(...on.map(f => f.address)))}–${Math.max(...on.map(f => f.address + patch.mode(f).footprint - 1))}`; });
  const fold = (type, fids, open) => h("button", { type: "button", class: "fold ids" + (!open && fids.some(f => problems.has(f)) ? " bad" : "") + (!open && fids.some(f => marks.has(`patch:${f}`)) ? " marked" : ""), "aria-expanded": String(open), onclick: () => { draft.fold[type] = !open; redraw(); } },
    icon(open ? "less" : "more"), h("b", null, ranges(fids).join(", ")), h("span", { class: "who" }, `${name(type)} ×${fids.length}`), !open && h("span", null, where(fids).join(", ")));

  return h("div", { class: "patch" }, news && h("p", { role: "status" }, news),
    !groups.length && h("p", { class: "empty" }, "ה-Patch ריק."),
    groups.map(([type, fids]) => !isOpen(type, fids) ? h("section", { dir: "ltr" }, fold(type, fids, false)) : h("section", null,
      h("header", { dir: "ltr" }, editable && fids.length > 1 && groups.length > 1 ? fold(type, fids, true) : [h("b", { class: "num" }, ranges(fids).join(", ")), h("b", null, `${name(type)} ×${fids.length}`)],
        editable && modes(type).length > 1 && h("select", { "aria-label": "Mode לכולם", onchange: e => setMode(fids, e.target.value) }, modes(type).map(m => h("option", { value: m, selected: m === patch.get(fids[0]).mode }, m))),
        editable && h("button", { type: "button", onclick: () => { act(fids.map(fid => ({ k: "remove", fid }))); redraw(); } }, "Delete all")),
      fids.map(fid => {
        const f = patch.get(fid), open = draft.open === fid;
        return [h("button", { type: "button", class: "row" + (problems.has(fid) ? " bad" : "") + (marks.has(`patch:${fid}`) ? " marked" : ""), dir: "ltr", "aria-expanded": String(open), onclick: () => { draft.open = open ? null : fid; redraw(); } },
          h("b", null, String(fid)), h("span", null, f.mode), h("span", null, `${addr(f.universe, f.address)} – ${f.address + patch.mode(f).footprint - 1}`), h("small", null, [f.invertPan && "Inv Pan", f.invertTilt && "Inv Tilt"].filter(Boolean).join(" "))),
          open && rowEditor(f)];
      }))),
    problems.size > 0 && h("p", { class: "error" }, bidi([...new Set(problems.values())].join(" · "))),
    editable && draft.error && !draft.error.force && h("p", { class: "error", role: "alert" }, bidi(draft.error.message)),
    editable && h("h3", { dir: "ltr" }, "Add Fixtures"),
    editable && form());
}
