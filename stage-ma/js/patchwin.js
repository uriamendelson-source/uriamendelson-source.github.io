// חלון ה-Patch: טבלה, הוספה, שינוי כתובת ו-Mode, Invert ומחיקה.
import { h, bidi } from "./dom.js";
import { addr } from "./patch.js";
import { help } from "./book.js";
import { icon } from "./icons.js";
import { shortName, fullName, rowName } from "./fixart.js";
import { ranges } from "./changed.js";

const parseAddr = text => { const m = String(text).trim().match(/^(?:(\d+)\.)?(\d+)$/); return m ? { universe: +(m[1] || 1), address: +m[2] } : null; };
// סימן השאלה יושב מחוץ ל-label, כדי שנגיעה בו לא תפתח את המקלדת
let serial = 0;
const field = (label, input, about) => { const id = `f${++serial}`; input.id = id; return h("div", { class: "field" }, h("div", null, h("label", { for: id }, label), about && help(about)), input); };

/* ---------- דף הציוד: רכיב אחד ל-0.7, ל-1.6 ול-1.7 (30.12) ----------
   גלוי: סוג, שם, כמות וערוצים. Fixture וכתובת מכוסים, ונגיעה בתא מגלה תשובה אחת. שורה שנכנסה נכון מתגלה לבד. */
/** שלב שהטבלה שלו כתובה בתדריך (1.7). ממנה יודעים איזו כתובת חסרה, והיא התרגיל */
export const tableOf = brief => brief.match(/^\|.*(?:\n\|.*)*/m)?.[0] || null;
const unknownIn = table => new Set(table.split("\n").map(l => l.split("|").map(c => c.trim())).filter(c => c[5] === "?").map(c => +c[4]));
const kindWord = type => rowName(type).replace("LED ", "");
const span = (from, to) => from === to ? String(from) : `${from}–${to}`;

/** table: הטבלה מהתדריך, ואז יש עמודת כתובת. בלעדיה הכתובות לבחירתך, ובמקומה ה-Mode. here: סוג הפנס שעליו מדובר עכשיו. all: כל השורות, או רק שלו */
export function gearTable({ session, table, state, redraw, here = null, all = true }) {
  const lib = session.lib, unknown = table ? unknownIn(table) : null, every = session.gear, mine = every.filter(r => r.type === here);
  // מקופל: רק השורה של הפנס הבחור. נכנסה כבר (✓)? מראים גם את הבאה שעוד לא נכנסה (אוריה, 31.12)
  const at = every.indexOf(mine.at(-1)), next = mine.length && mine.every(r => r.ready === r.count) ? [...every.slice(at + 1), ...every.slice(0, at)].find(r => r.ready !== r.count) : null;
  const rows = all || !mine.length ? every : every.filter(r => mine.includes(r) || r === next);
  const col = (cls, text) => [h("col", { class: cls }), text];
  const cols = [col("c-m", ""), col("c-k", "סוג"), col("c-n", "פנס"), col("c-q", "כמות"), col("c-c", "ערוצים"), col("c-a", "Fixture"), col("c-x", table ? "כתובת" : "Mode")];
  const body = rows.map(r => {
    const type = lib.type(r.type), done = r.ready === r.count, name = shortName(type), note = table && r.step > r.channels, open = note && state.note === r.from;
    const lid = (key, what, value) => {
      const id = `${r.from}${key}`, on = done || !!state.seen[id];
      return h("td", null, h("button", { type: "button", class: "lid" + (on ? " open" : ""), "data-lid": id, "aria-label": on ? null : `לגלות את ${what} של ${name}`, onclick: () => { if (!done) { state.seen[id] = !state.seen[id]; redraw(); } } }, on ? h("bdi", { dir: "ltr" }, value) : icon("eye")));
    };
    const tr = h("tr", { class: [r.type === here && "now", done && "in"].filter(Boolean).join(" ") || null },
      h("td", null, done ? h("span", { class: "ok", role: "img", "aria-label": "נכנס" }, "✓") : note && h("button", { type: "button", class: "bang", "aria-label": `הערה על ${name}`, "aria-expanded": String(open), onclick: () => { state.note = open ? null : r.from; redraw(); } }, "i")),
      h("td", { class: "kind" }, h("bdi", null, kindWord(type))), h("td", { class: "name" }, h("bdi", null, name)), h("td", null, String(r.count)), h("td", null, String(r.channels)),
      lid("f", "ה-Fixture", span(r.from, r.to)),
      !table ? h("td", null, h("bdi", { dir: "ltr" }, r.mode)) : unknown.has(r.from) && !done ? h("td", null, h("span", { class: "calc" }, "לחשב")) : lid("a", "הכתובת", addr(r.universe, r.address)));
    return [tr, open && !done && h("tr", { class: "note" }, h("td", { colspan: cols.length }, bidi(`הפנס צריך ${r.channels} ערוצים, ושומרים לו ${r.step}. `), h("b", null, bidi(`בטופס: Address step ${r.step}.`))))];
  });
  return h("table", { class: "kit" }, h("colgroup", null, cols.map(c => c[0])), h("tr", null, cols.map(c => h("th", null, c[1]))), body);
}
/** מתחת להוראה: כותרת שמחליפה בין שורה אחת לכל הדף, והטבלה */
export function gearPanel(args, toggle) {
  const rows = args.session.gear, sum = key => rows.reduce((n, r) => n + r[key], 0);
  return h("div", { class: "kitbox" },
    h("div", { class: "gearhead" },
      h("button", { type: "button", class: "fold", "aria-expanded": String(args.all), onclick: toggle }, icon(args.all ? "less" : "more"), h("b", null, "דף הציוד"), h("span", null, `נכנסו ${sum("ready")} מתוך ${sum("count")}`)),
      help("layout")),
    h("div", { class: "wrap" }, gearTable(args)));
}
const NONE = new Set(); // marks: מה השתנה עכשיו, ומסומן ברשימה

/**
 * editable: בשלבי Patch אפשר להוסיף ולמחוק. בשאר השלבים רק Invert.
 * draft: מה שהוקלד בטופס, נשמר בין ציורים.
 */
export function patchWindow({ session, editable, draft, redraw, act, edit, pad, marks = NONE, news = null }) {
  const show = session.show, lib = session.lib, patch = show.patch, rig = session.rig;
  const types = rig.positions.map(p => p.type), name = t => fullName(lib.type(t)), modes = type => lib.type(type).modes.map(m => m.name);
  const problems = new Map(); for (const p of patch.check()) for (const f of [p.at, p.fid]) if (f) problems.set(f, p.message);

  // שדה מספרים אמיתי (קורא מסך, הדבקה), שרק לא פותח את המקלדת של הטלפון: הלוחית של האפליקציה נפתחת במקומה
  const num = (k, value, extra) => h("input", { type: "text", inputmode: "none", value, dir: "ltr", autocomplete: "off", "data-f": k, class: pad.field === k ? "on" : null, onfocus: () => pad.focus(k), onclick: () => pad.focus(k), ...extra });

  const form = () => {
    draft.type ||= types[0];
    if (!modes(draft.type).includes(draft.mode)) draft.mode = modes(draft.type)[0];
    const bind = key => ({ oninput: e => { draft[key] = e.target.value; } });
    const submit = force => {
      const where = parseAddr(draft.address), fid = +draft.fid, count = +(draft.count || 1);
      if (!where || !Number.isInteger(fid) || !Number.isInteger(count) || count < 1 || count > 64) return draft.error = { message: "צריך Fixture ID וכתובת. כתובת כותבים כמו 1.121" }, redraw();
      const item = { k: "add", fid, count, type: draft.type, mode: draft.mode, ...where, ...(+draft.step && { step: +draft.step }), ...(force && { expect: "overlap" }) };
      const r = act(item);
      draft.error = r.ok ? null : { message: r.message, inForm: true, force: !force && r.problems.every(p => p.code === "overlap" || p.code === "past-end") };
      if (r.ok) { draft.fid = ""; draft.address = ""; draft.step = ""; draft.last = "form"; pad.close(); }
      redraw();
    };
    return h("form", { class: "patchform", dir: "ltr", onsubmit: e => { e.preventDefault(); submit(false); } },
      field("Fixture Type", h("select", { dir: "ltr", onchange: e => { draft.type = e.target.value; draft.mode = null; draft.picked = true; draft.last = "form"; redraw(); } }, types.map(t => h("option", { value: t, selected: t === draft.type }, name(t)))), "type"),
      field("Mode", h("select", { dir: "ltr", onchange: e => { draft.mode = e.target.value; } }, modes(draft.type).map(m => h("option", { value: m, selected: m === draft.mode }, m))), "mode"),
      field("Fixture ID", num("fid", draft.fid || "", bind("fid")), "fid"),
      field("Amount", num("count", draft.count || "1", bind("count")), "amount"),
      field("Address", num("address", draft.address || "", { placeholder: "1.001", ...bind("address") }), "address"),
      field("Address step", num("step", draft.step || "", { placeholder: "רצוף", ...bind("step") }), "step"),
      draft.error && h("p", { class: "error", role: "alert" }, bidi(draft.error.message), draft.error.force && h("button", { type: "button", onclick: () => submit(true) }, "להוסיף בכל זאת")),
      h("button", { type: "submit", class: "ck go" }, "Add Fixtures"));
  };

  const toggle = (fid, axis) => h("button", { type: "button", class: "ck", "aria-pressed": String(patch.get(fid)["invert" + axis]), onclick: () => { act({ k: "invert", fid, axis, set: !patch.get(fid)["invert" + axis] }); redraw(); } }, `Invert ${axis}`);

  const rowEditor = f => {
    const mode = patch.mode(f);
    return h("div", { class: "rowedit" },
      mode.byName.Pan && toggle(f.fid, "Pan"), mode.byName.Tilt && toggle(f.fid, "Tilt"), (mode.byName.Pan || mode.byName.Tilt) && help("invert"),
      editable && field("Address", num("row", draft.rowaddr ?? addr(f.universe, f.address), { oninput: e => { draft.rowaddr = e.target.value; }, onchange: e => {
        const where = parseAddr(e.target.value);
        draft.error = where ? edit([{ ...f, ...where }]) : { message: "כתובת כותבים כמו 1.121" };
        if (!draft.error) { draft.rowaddr = null; pad.close(); }
        redraw();
      } }), "address"),
      editable && h("button", { type: "button", class: "ck mem", onclick: () => { draft.open = null; act({ k: "remove", fid: f.fid }); redraw(); } }, "Delete"),
      !editable && !mode.byName.Pan && h("p", null, "אין מה לשנות בפנס הזה."));
  };

  const groups = types.map(type => [type, patch.ids().filter(f => patch.get(f).type === type)]).filter(g => g[1].length).sort((a, b) => a[1][0] - b[1][0]); // לפי מספר, כמו במיון של הקונסולה: 500 לפני 600 (אוריה, 29.12)
  // Mode לכל הסוג בבת אחת: הכתובות מתעדכנות ברצף מהראשון
  const setMode = (fids, mode) => {
    const first = patch.get(fids[0]), size = lib.mode(first.type, mode).footprint;
    draft.error = edit(fids.map((fid, i) => ({ ...patch.get(fid), mode, address: first.address + i * size })));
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
      h("header", { dir: "ltr" }, editable && fids.length > 1 ? fold(type, fids, true) : [h("b", { class: "num" }, ranges(fids).join(", ")), h("b", null, `${name(type)} ×${fids.length}`)],
        editable && modes(type).length > 1 && h("select", { "aria-label": "Mode לכולם", onchange: e => setMode(fids, e.target.value) }, modes(type).map(m => h("option", { value: m, selected: m === patch.get(fids[0]).mode }, m))),
        editable && h("button", { type: "button", class: "ck mem", onclick: () => { act(fids.map(fid => ({ k: "remove", fid }))); redraw(); } }, "Delete all")),
      fids.map(fid => {
        const f = patch.get(fid), open = draft.open === fid;
        return [h("button", { type: "button", class: "row" + (problems.has(fid) ? " bad" : "") + (marks.has(`patch:${fid}`) ? " marked" : ""), dir: "ltr", "aria-expanded": String(open), onclick: () => { draft.open = open ? null : fid; draft.last = open ? "form" : "row"; draft.rowaddr = null; redraw(); } },
          icon(open ? "less" : "more"), h("b", null, String(fid)), h("span", null, f.mode), h("span", null, `${addr(f.universe, f.address)} – ${f.address + patch.mode(f).footprint - 1}`), h("small", null, [f.invertPan && "Inv Pan", f.invertTilt && "Inv Tilt"].filter(Boolean).join(" "))),
          open && rowEditor(f)];
      }))),
    problems.size > 0 && h("p", { class: "error" }, bidi([...new Set(problems.values())].join(" · "))),
    editable && draft.error && !draft.error.inForm && h("p", { class: "error", role: "alert" }, bidi(draft.error.message)),
    editable && h("h3", { dir: "ltr" }, "Add Fixtures"),
    editable && form());
}
