// הספר: פרק לכל יחידה ודף לכל פנס. נפתח מעל המסך, כך שהשלב שמתחתיו נשאר כמו שהיה.
// סימן שאלה (help) מראה את השורה הקצרה של ערך, ומשם אפשר לעבור להרחבה.
import { h, md, inline } from "./dom.js";
import { icon } from "./icons.js";
import { fixtureCard } from "./fixart.js";

let data = null, entries = new Map();
export function initBook(d) {
  data = d; entries = new Map(d.book.chapters.flatMap(c => c.entries.map(e => [e.id, { ...e, chapter: c.n }])));
  // קישור לדף של פנס מתוך טקסט של שלב: [הדף](book:martin-mac-aura)
  document.addEventListener("open-book", e => openBook(e.detail));
}
export const entryOf = id => entries.get(id);

/** חלון אחד בכל פעם. נסגר ב-X, בכפתור "חזרה" של הטלפון ובנגיעה מחוץ לו */
export function sheet(dialog) { return show(dialog); }
function show(dialog) {
  document.querySelectorAll("dialog.book, dialog.tip").forEach(d => d.remove());
  dialog.addEventListener("close", () => dialog.remove());
  dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
  document.body.append(dialog); dialog.showModal();
  return dialog;
}
const closeButton = d => h("button", { type: "button", class: "iconbtn", "aria-label": "לסגור", onclick: () => d().close() }, icon("close"));

/* ---------- סימן שאלה ---------- */
export function help(id) {
  const e = entries.get(id); if (!e) throw new Error(`אין בספר ערך ${id}`);
  return h("button", { type: "button", class: "q", "aria-label": `מה זה ${e.title}`, onclick: ev => { ev.preventDefault(); ev.stopPropagation(); tip(e); } }, "?");
}
function tip(e) {
  const d = h("dialog", { class: "tip", "aria-label": e.title },
    h("h2", null, inline(e.title)), h("p", null, inline(e.short)),
    h("div", { class: "row2" },
      h("button", { type: "button", class: "primary", onclick: () => openBook({ entry: e.id }) }, "להרחבה בספר"),
      h("button", { type: "button", onclick: () => d.close() }, "סגור")));
  show(d);
}
/** "לקרוא על זה", אחרי טעות */
export const readMore = id => h("button", { type: "button", class: "key readmore", onclick: () => openBook({ entry: id }) }, icon("book"), h("span", null, "בספר: ", inline(entries.get(id).title)));
export const fixturePage = (id, mode) => h("button", { type: "button", class: "key readmore", onclick: () => openBook({ fixture: id, mode }) }, icon("book"), h("span", null, "הדף של ", h("bdi", null, data.lib.type(id).model)));

/* ---------- הספר ---------- */
const TABS = [["0", "DMX"], ["1", "Patch"], ["2", "Select"], ["3", "Groups"], ["4", "Presets"], ["5", "Cues"], ["6", "Tracking"], ["fixtures", "פנסים"]];

/** { entry } ערך מסוים · { chapter } פרק · { fixture, mode } דף של פנס · { fixtures: true } רשימת הפנסים */
export function openBook(where = {}) {
  const at = where.entry ? { tab: String(entries.get(where.entry).chapter), entry: where.entry } : where.fixture ? { tab: "fixtures", fixture: where.fixture, mode: where.mode } : { tab: where.fixtures ? "fixtures" : String(where.chapter ?? 0) };
  const body = h("div", { class: "bookbody", tabindex: -1 }), tabs = h("nav", { class: "booktabs", "aria-label": "פרקים" });
  const d = h("dialog", { class: "book", "aria-label": "הספר" }, h("header", null, h("b", null, "הספר"), closeButton(() => d)), body);
  const go = to => { Object.assign(at, { entry: null, fixture: null, mode: null }, to); draw(); };
  function draw() {
    tabs.replaceChildren(...TABS.map(([id, name]) => h("button", { type: "button", class: "key", "aria-pressed": String(id === at.tab), onclick: () => go({ tab: id }) }, name)));
    body.replaceChildren(tabs, ...[at.tab !== "fixtures" ? chapterView(at, d) : at.fixture ? fixtureView(at, go) : fixtureList(go)].flat());
    body.scrollTop = 0;
    if (at.entry) body.querySelector(`[data-entry="${at.entry}"]`)?.scrollIntoView({ block: "start" });
  }
  show(d); draw(); body.focus({ preventScroll: true });
}

function chapterView(at, d) {
  const c = data.book.chapters.find(x => String(x.n) === at.tab), unit = data.units.units.find(u => u.n === c.n);
  return [
    h("h2", null, inline(c.title)), md(unit.short),
    c.entries.map(e => h("section", { class: "entry" + (e.id === at.entry ? " here" : ""), "data-entry": e.id },
      h("h3", null, inline(e.title)), h("p", null, inline(e.short)),
      h("details", { open: e.id === at.entry }, h("summary", null, "עוד"),
        h("h4", null, "איך זה עובד"), h("p", null, inline(e.how)),
        h("h4", null, "איפה ומתי"), h("p", null, inline(e.when)),
        e.stages.length > 0 && h("p", { class: "muted" }, "מתרגלים את זה ב: ", e.stages.map((id, i) => [i ? " · " : "", h("a", { href: `#${id}`, onclick: () => d.close() }, id)])))))
  ].flat(Infinity);
}

const label = f => f.manufacturer === "Generic" ? f.model : `${f.manufacturer} ${f.model.replace(/ \(.*\)$/, "")}`;
function fixtureList(go) {
  const item = f => h("li", null, h("button", { type: "button", onclick: () => go({ tab: "fixtures", fixture: f.id }) }, h("b", null, h("bdi", null, label(f))), h("small", null, h("bdi", null, f.class), " · ", h("bdi", { dir: f.modes.length === 1 ? "rtl" : "ltr" }, f.modes.length === 1 ? "Mode אחד" : `${f.modes.length} Modes`))));
  const all = data.fixtures.fixtures;
  return [h("h2", null, "פנסים"), h("p", null, "לכל פנס: באילו Modes הוא עובד, מה יושב בכל ערוץ ומה עושה כל טווח."),
    h("ul", { class: "fixtures" }, all.filter(f => !f.farm).map(item)),
    h("h3", null, "הציוד של החווה"), h("p", { class: "muted" }, "לרוב הפנסים האלה לא מצאנו ספר הוראות. הטבלאות שלהם הן תחליף, רק בשביל מבחן 1.7."),
    h("ul", { class: "fixtures" }, all.filter(f => f.farm).map(item))];
}

// שמות הטווחים מגיעים מהספרייה באנגלית, כמו בספר של היצרן. כאן רק מנקים שאריות של שמות טכניים
const clean = t => t.replace(/^NoFunction\b ?/, "No function ").replace(/^WheelSlot (indexing|rotating) slot/, "Slot ($1)").replace(/^WheelSlot slot/, "Slot").replace(/^WheelShake slot/, "Shake, slot").replace(/^WheelRotation/, "Wheel rotation").replace(/^ColorPreset /, "").replace(/^PanTiltSpeed/, "Speed").replace(/^PrismRotation/, "Prism").trim();
function fixtureView(at, go) {
  const f = data.lib.type(at.fixture), mode = f.modes.find(m => m.name === at.mode) || f.modes[0], words = data.book.fixtures[f.id];
  const about = { ofl: "הטבלה מתוך Open Fixture Library. לא הושוותה לספר של היצרן.", manual: "הטבלה הושוותה לספר של היצרן.", generic: "ערוץ כללי, לא דגם מסוים." }[f.verified];
  const rows = mode.channels.map((c, i) => {
    const name = c.attr === "-" ? "ריק" : c.attr, head = [h("b", { class: "n" }, String(i + 1)), h("span", null, h("bdi", null, name), c.name && c.attr !== "-" && c.name !== c.attr ? h("small", null, h("bdi", null, c.name)) : null)];
    return h("li", null, c.ranges ? h("details", { open: c.ranges.length <= 4 }, h("summary", null, head, h("small", { class: "more" }, `${c.ranges.length} טווחים`)),
      h("table", { dir: "ltr" }, c.ranges.map(([a, b, what]) => h("tr", null, h("td", null, a === b ? String(a) : `${a}–${b}`), h("td", null, clean(what)))))) : h("div", null, head));
  });
  return [
    h("button", { type: "button", class: "up", onclick: () => go({ tab: "fixtures" }) }, icon("back"), "כל הפנסים"),
    h("h2", null, h("bdi", null, label(f))), fixtureCard(f),
    f.farm && h("p", { class: "warn" }, "לא מאומת. ", f.note),
    words && md(words),
    f.modes.length > 1 ? h("label", { class: "modepick" }, h("span", null, "Mode"), h("select", { dir: "ltr", onchange: e => go({ tab: "fixtures", fixture: f.id, mode: e.target.value }) }, f.modes.map(m => h("option", { value: m.name, selected: m === mode }, /^\d+-?ch/i.test(m.name) ? m.name : `${m.name} (${m.channels.length}ch)`)))) : null,
    h("ol", { class: "channels" }, rows),
    h("p", { class: "muted" }, about, f.manual && [" ", h("a", { href: f.manual, target: "_blank", rel: "noopener noreferrer" }, "לספר של היצרן (נפתח ברשת)")])
  ].filter(Boolean).flat(Infinity);
}
