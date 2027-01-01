// מסך של שלב: תדריך וניחוש → ביצוע → שאלות על הדף → הסבר. מסך ההשוואה ירד, ומה שהיה בו נכנס להסבר (אוריה, 31.12)
// בכל מסך אפשר לחזור אחורה, וקדימה רק עד המקום שכבר ענית עליו (בתוך אותה יחידה).
import { live, chapterEnd } from "./stages.js";
import { STAGE_NAMES } from "./home.js";
import { h, md, inline, toast, bidi } from "./dom.js";
import { rangeOf } from "./fixtures.js";
import { Session, asLook } from "./session.js";
import { stageView, widthFor } from "./stageview.js";
import { motionOf } from "./rig3d.js";
import { sheetWindow, groupsWindow, presetsWindow, cuesWindow, dmxWindow } from "./windows.js";
import { patchWindow, gearTable, gearPanel, tableOf } from "./patchwin.js";
import { keypad, encoder, ENCODERS, wordsPanel, TEST_WORDS, gapPanel, blankIn, byHand, lineKeys, push, lineOf, tap, hundred, fullLine, display, numPad } from "./keypad.js";
import { parse, FREE } from "./parser.js";
import { format } from "./format.js";
import { addr } from "./patch.js";
import { load, save, midway, hash } from "./store.js";
import { icon } from "./icons.js";
import { openBook, help, readMore, fixturePage } from "./book.js";
import { fixtureBadge, fixtureCard, fixtureStrip, fullName, shortName, kindOf } from "./fixart.js";
import { spotOf } from "./spot.js";
import { pinButtons, unpin, applyPins } from "./pins.js";
import { WORK_LIGHT } from "./show.js";
import { swap, goHome } from "./nav.js";
import { changed, ranges, snapshot } from "./changed.js";
import { briefSheet, layersOf } from "./briefsheet.js";

const stars = n => h("span", { class: "stars", role: "img", "aria-label": `${n} מתוך 3 כוכבים` }, [1, 2, 3].map(i => h("i", { class: i <= n ? "on" : null }, "★")));

/* ---------- Fade חי: בזמן מעבר מציירים מחדש רק את הבמה והטבלה, ולא באמצע נגיעה ---------- */
let frame = 0, held = false;
addEventListener("pointerdown", () => { held = true; }, true);
for (const e of ["pointerup", "pointercancel"]) addEventListener(e, () => setTimeout(() => { held = false; }, 60), true);

/* ---------- סיבוב הטלפון: המקומות ב-CSS, ורק הבמה מצוירת מחדש ברוחב שלה. לא באמצע הקלדה בטופס ---------- */
const land = matchMedia("(orientation:landscape) and (max-height:520px) and (min-width:560px)");
let redraw = null;
land.addEventListener("change", () => { if (document.activeElement?.tagName !== "SELECT") redraw?.(); });

const BRIEF = "תדריך"; // הלשונית של דף התדריך

/* ---------- ביקורים: מה שקרה בכל שלב מאז שהאפליקציה נפתחה ---------- */
const visits = new Map();
let landing = null; // לאיזה מסך להגיע בשלב הבא, כשמגיעים אליו מהחצים
const flowOf = session => ["brief", session.checkpoints.length && "do", session.quiz.length && "quiz", "explain"].filter(Boolean);

function newVisit(data, stage) {
  const session = new Session(data.lib, data.rigs, stage, () => performance.now() / 1000), unit = +stage.id.split(".")[0];
  const state = {
    phase: "brief", reached: 0, guess: null, tab: session.isPatch ? "Patch" : unit === 0 ? "DMX" : unit === 3 ? "Groups" : unit === 4 ? "Presets" : unit > 4 ? "Cues" : "Sheet", peek: null, fid: null,
    tokens: [], attr: "Dimmer", last: null, target: false, more: false, seen: {}, note: null, stuck: false, misses: 0, lost: [], line: 0, quiz: {}, hint: null, changed: null, ring: [], programmer: false, draft: {}, stars: null, solved: false, news: 0, typing: false, desk: null, dkw: false, why: false
  };
  state.home = state.tab; // הלשונית של היחידה, למעבר מלבד לשלבים
  const visit = { session, state, stamp: hash(JSON.stringify([stage, session.rig, session.types.map(t => data.lib.type(t))], (k, v) => k === "note" ? undefined : v)) }; visits.set(stage.id, visit); // note = טקסט שנוסף אחרי פרסום, ולא פוסל שמירה
  visit.start = pack(visit);
  return visit;
}

/* ---------- אמצע שלב: נשמר אחרי כל פעולה, וחוזר אחרי רענון או סגירה (30.12) ----------
   נשמרות הפעולות, והן רצות מחדש על המנוע. צילום של המנוע היה צריך להכיר כל שדה בו, וכל שדה חדש שנשכח היה חוזר חסר. */
/** הטבעת והמטרה מוצגות לרגע, ולא נשמרות */
function pack({ session, state: { ring, goal, ...state } }) { return JSON.stringify({ session: session.save(), state: { ...state, changed: state.changed && { ...state.changed, marks: [...state.changed.marks] } } }); }
/** הביקור שנעצר באמצע, או null: אין שמירה, היא פגומה, או שהתוכן של השלב השתנה מאז */
function resumed(data, stage) {
  if (!midway.has(stage.id)) return null;
  const visit = newVisit(data, stage), kept = midway.load(stage.id, visit.stamp);
  const kind = v => Array.isArray(v) ? "list" : typeof v;
  try {
    for (const [k, v] of Object.entries(visit.state)) if (v !== null && k in kept.state && kind(v) !== kind(kept.state[k])) throw new Error(k); // גרסה אחרת שמרה את השדה הזה אחרת
    visit.session.resume(kept.session); if (kept.state.phase === "compare") kept.state.phase = "explain"; kept.state.reached = Math.min(kept.state.reached, flowOf(visit.session).length - 1); /* שמירה מלפני v20 */ Object.assign(visit.state, kept.state, { changed: kept.state.changed && { ...kept.state.changed, marks: new Set(kept.state.changed.marks) } }); visit.back = true; return visit;
  } catch { visits.delete(stage.id); midway.drop(stage.id); return null; }
}
let keepNow = null; // הקלדה בטופס לא מציירת מחדש, ואנדרואיד יכול לסגור את האפליקציה כשהיא ברקע
for (const e of ["input", "change", "pagehide", "visibilitychange"]) addEventListener(e, () => keepNow?.());

/** כניסה לשלב מהניווט (לא Again). שלב שכבר עבר מתחיל נקי, בלי הניחוש וההצלחה הקודמים (אוריה, 31.12). שלב שנעצר באמצע ועוד לא עבר חוזר כמו שהיה */
export function enter(id) { if (load().stages[id]) { visits.delete(id); midway.drop(id); } }

export function playScreen({ root, data, stage, next, unit }) {
  const saved = load().stages, visit = visits.get(stage.id) || resumed(data, stage) || newVisit(data, stage);
  const { session, state } = visit, rig = session.rig, flow = flowOf(session);
  const isPatch = session.isPatch, table = isPatch && !session.kit && tableOf(stage.brief), main = stage.book[0];
  if (visit.back) landing = null; // חוזרים בדיוק למקום שנעצר, גם כשמגיעים מהחצים
  else if (landing) { state.phase = landing === "end" ? flow[state.reached] : "brief"; landing = null; }
  else if (state.stars != null) state.phase = "brief"; // שלב גמור שנפתח מהרשימה
  const lines = session.checkpoints.flatMap(c => c.acts).map(a => ({ ...a, text: a.cmd || (a.k === "fader" ? `Executor 201 Fader ${a.value}%` : `Group ${a.id} Master ${a.value}%`) }));
  const layers = layersOf(stage.sheet), focus = layers.length ? [...session.touched, ...[...session.goal.sequences.values()].filter(q => q.id !== WORK_LIGHT).flatMap(q => q.cues.flatMap(c => Object.keys(c.data).map(Number)))] : null;
  const hasSheet = !!(isPatch && (session.kit || table)), pinKind = hasSheet ? "sheet" : "plain"; // שלב עם דף ציוד: 0.7, 1.6, 1.7
  const mode = stage.gap ? "gap" : stage.how ? "type" : unit.n >= 6 ? "words" : "keys", late = unit.n >= 4;

  /* ---------- פעולות ---------- */
  function after(r) {
    if (r.advanced > 0) {
      state.hint = null; state.target = false; state.stuck = false;
      if (session.done) return finishDoing();
      toast(`✓ עבר. עכשיו תחנה ${session.cp + 1} מתוך ${session.checkpoints.length}.`, "good");
    }
    syncLines();
  }
  function syncLines() { // שורות "ביד" (פיידר) מסומנות לבד כשהמצב מתאים
    const done = l => l?.k === "master" ? session.show.groups.get(l.id)?.master === l.value : l?.k === "fader" ? session.show.players.get(l.id)?.fader === l.value : false;
    while (done(lines[state.line])) state.line++;
  }
  /** מה השתנה: במילים, ובסימון ברשימות (כלל 6) */
  const tell = (before, stored) => { state.changed = changed(session.show, before, snapshot(session.show, session.now()), stored); if (state.changed.real) state.news++; };
  /** פעולה שהיא לא שורת פקודה: פיידר, Patch. אפשר כמה ביחד, ואז רואים את כולן כשינוי אחד */
  function act(items) {
    const before = snapshot(session.show, session.now()); let r = null;
    for (const item of [items].flat()) { r = session.act(item); if (!r.ok) return r; after(r); }
    tell(before);
    return r;
  }
  const edit = rows => { const r = act({ k: "edit", rows }); return r.ok ? null : { message: r.message }; };
  function run(cmd, choice) {
    state.peek = null; state.goal = null; cmd = titled(cmd);
    const inLine = mode === "gap" && same(cmd, lines[state.line]?.cmd); if (inLine) backToLines(); else if (mode === "gap") state.desk ??= desk();
    const before = snapshot(session.show, session.now()), r = session.exec(cmd, choice);
    if (r.ask) return ask(cmd, r.ask);
    if (r.error && (FREE.has(r.error.code) || inLine)) { toast(r.message); draw(); return false; } // כלל 7: ההודעה לא אומרת מה לעשות, או ששורה מוכנה נכשלה. השורה נשארת לתיקון, ובלי להוריד כוכב
    if (!r.ok) { miss({ what: "פקודה שלא עברה", cmd, detail: r.message }); toast(r.message, "bad"); draw(); return false; }
    state.tokens = []; tell(before, r.ast.type === "store" && stored(r)); if (inLine) state.line++;
    if (r.ast.type === "default") { state.changed = { title: "ברירת המחדל עכשיו:", rows: [`[${r.ast.obj}]`], also: [], marks: new Set(), real: true }; state.news++; state.dkw = false; toast(`ברירת המחדל עכשיו [${r.ast.obj}]: מספר לבד נחשב ${r.ast.obj}.`, "good"); }
    state.last = { ma3: r.command, ma2: format(r.ast, "ma2") };
    if (/Group|Preset/.test(cmd) && !/^Store/.test(cmd)) state.programmer = true;
    after(r); draw();
    return true;
  }
  /** במבחן השם נכנס לבד: על לוח המקשים אין אותיות */
  function titled(cmd) {
    if (mode !== "type") return cmd;
    let a; try { a = parse(cmd); } catch { return cmd; }
    if (a.type !== "store" || a.name || a.id == null) return cmd;
    const of = s => a.what === "Group" ? s.groups.get(a.id) : a.what === "Preset" ? s.presets.get(a.id) : s.sequences.get(s.selectedSequence).cue(a.id), name = !of(session.show) && of(session.goal)?.name;
    return name ? `${cmd} "${name}"` : cmd;
  }
  const stored = ({ ast, did }) => `${ast.what} ${did.group ?? did.preset ?? did.cue}${ast.name ? ` "${ast.name}"` : ""}`;
  /* שורות מוכנות (יחידות 3 עד 5): מה שעושים ביד בין השורות לא שובר אותן. ה-Programmer נשמר לפני הנגיעה הראשונה, וחוזר לפני השורה הבאה */
  const desk = () => structuredClone({ selection: session.show.programmer.selection, values: session.show.programmer.values });
  function backToLines() { if (!state.desk) return; if (JSON.stringify(state.desk) !== JSON.stringify(desk())) toast("ממשיכים מהשורות. מה שעשית ביד ב-Programmer ירד."); session.putBack(state.desk); state.desk = null; }
  const same = (a, b) => { try { return !!b && format(parse(a), "ma3") === format(parse(b), "ma3"); } catch { return false; } };
  function ask(cmd, question) {
    const dialog = h("dialog", { class: "ask" }, h("p", null, question.message),
      question.options.map(o => h("button", { type: "button", class: "ck", onclick: () => {
        const line = mode === "gap" ? lines[state.line] : null; // בשורה מוכנה גם התשובה לחלון היא חלק מהתרגיל
        dialog.remove();
        if (line?.choice && line.choice !== o) { miss({ what: "בחירה לא נכונה בחלון", detail: `בחרת ${o}, והנכון ${line.choice}` }); toast("לא זו. מה צריך להישאר מהקיו הקודם?", "bad"); return draw(); }
        run(cmd, o);
      } }, o)),
      h("button", { type: "button", onclick: () => dialog.remove() }, "סגור"));
    root.append(dialog); dialog.showModal();
    return false;
  }
  // כל מה שמוריד כוכב נרשם כאן, והציון נספר מהרשימה: כך מסך הסיום תמיד יודע להגיד על מה ירד
  const lose = why => state.lost.push(why);
  const miss = why => { state.misses++; state.stuck = true; lose(why); }; // אחרי טעות, כפתור הספר נצבע
  const submit = () => {
    if (state.tokens.length) return run(lineOf(state.tokens));
    if (mode !== "gap" || state.typing) return toast("השורה ריקה. קודם מקלידים פקודה, ואז Please.");
    const l = lines[state.line]; if (!l) return toast("כל השורות רצו.");
    if (!l.cmd) return toast(byHand(l)); if (blankIn(l.cmd, stage.gap)) return toast("קודם משלימים את המילה החסרה.");
    runLine();
  };
  const press = k => { if (k === "Full") return full(); state.tokens = k === "100" ? hundred([...state.tokens]) : push([...state.tokens], k); draw(); };
  /** Full מתבצע מיד, בלי Please. במקום שהוא לא נכנס בו רק אומרים, ולא מורידים כוכב */
  function full() {
    const line = fullLine(state.tokens); let a = null; try { a = parse(lineOf(line)); } catch { /* שורה באמצע */ }
    if (a?.type !== "at") return toast("Full לא נכנס כאן. הוא בא אחרי פנסים, או אחרי At.");
    if (!a.list && !session.show.programmer.selection.length) return toast("קודם בוחרים פנסים, ואז Full.");
    state.tokens = line; run(lineOf(line));
  }
  const erase = () => { state.tokens = state.tokens.slice(0, -1); draw(); };
  /** תכונה מה-Encoder: נכנסת לשורה ריקה, אחרי בחירה של פנסים, או במקום התכונה שכבר שם */
  function chooseAttr(name) {
    const t = state.tokens.at(-1)?.startsWith("Attribute") ? state.tokens.slice(0, -1) : state.tokens;
    let fits = !t.length; if (!fits) try { fits = parse(lineOf(t)).type === "select"; } catch { /* שורה באמצע */ }
    if (!fits) return toast(`${ENCODERS.find(e => e[1] === name)[0]} לא נכנס באמצע שורה. קודם Please, ואז בוחרים אותו לשורה חדשה.`);
    state.attr = name; state.tokens = name === "Dimmer" ? t : [...t, `Attribute "${name}"`]; draw();
  }
  /** טבעת סביב פנסים על הבמה, לשלוש שניות */
  let ringing = 0;
  function showLamps(fids) { clearTimeout(ringing); state.ring = fids; draw(); ringing = setTimeout(() => { state.ring = []; draw(); }, 3000); }
  function tapObject(word, id) {
    if (mode === "type" && word === "Fixture") { toast(`Fixture ${id}, ${shortName(typeOf(id))}. במבחן בוחרים פנסים בהקלדה.`); return showLamps([id]); }
    const tokens = [...state.tokens], r = tap(tokens, word, id, word === "Fixture" && session.show.programmer.selection.includes(id));
    if (r.run) run(r.run); else { state.tokens = tokens; draw(); }
  }
  const tapFixture = id => tapObject("Fixture", id);
  function tapPreset(id) { // כמו נגיעה ב-Pool: יש פנסים נבחרים? מחילים עליהם
    if (mode === "gap" && !state.typing) return toast("כאן השורות מוכנות. משלימים את המילה החסרה למטה.");
    if (!state.tokens.length) return session.show.programmer.selection.length ? run(`At Preset ${id}`) : toast("קודם בוחרים פנסים או Group.");
    if (state.tokens.at(-1) !== "Preset") press("Preset"); state.tokens = [...state.tokens, id]; draw();
  }

  function check() {
    const diff = session.diff();
    if (!diff.length) { after({ advanced: session.advance() }); return draw(); }
    miss({ what: "לחצת \"Check\" לפני שהכול התאים", detail: diff.slice(0, 2).join(" · ") + (diff.length > 2 ? ` · ועוד ${diff.length - 2}` : "") });
    state.hint = { title: "מה עוד לא תואם:", rows: diff.slice(0, 6) };
    draw();
  }
  function showHint() { lose({ what: "פתחת רמז" }); state.more = false; state.hint = { title: "הפתרון לנקודה הזו:", rows: session.hint(), code: true }; draw(); }
  function restart() {
    session.restart(); lose({ what: "התחלת מהתחלה" }); document.querySelector(".toast")?.remove();
    Object.assign(state, { dkw: false, tokens: [], last: null, changed: null, line: 0, desk: null, typing: false, hint: null, draft: {}, target: false, goal: null, more: false, stuck: false, peek: null, fid: null, quiz: {}, phase: flow[1], reached: 1 });
    draw(); clean(visit); window.scrollTo(0, 0);
  }
  /** התחלה מחדש מוחקת את השמירה. השמירה הבאה היא רק אחרי הפעולה הבאה */
  function clean(v) { v.start = pack(v); midway.drop(stage.id); }
  /** טבלה ריקה, ודף הציוד פתוח. לא טעות, אז לא מוריד כוכב */
  function rebuild() {
    act(session.show.patch.ids().map(fid => ({ k: "remove", fid })));
    Object.assign(state, { draft: {}, hint: null, more: false, kitAll: true }); draw();
  }
  /** לבד או בשלבים. לא טעות ולא רמז, אז לא מוריד כוכב */
  function setSolo(on) {
    Object.assign(state, { hint: null, more: false, target: false, goal: null, stuck: false, tab: on ? BRIEF : state.tab === BRIEF ? state.home : state.tab });
    after({ advanced: session.setSolo(on) }); draw();
  }
  const begin = on => { setSolo(on); forward1(); };
  const reach = phase => { if (phase === "explain" && state.stars == null) { state.stars = score(); const first = !load().stages[stage.id]; save(stage.id, state.stars, state.programmer, state.guess, state.lost); state.stuck = false;
    // הפרס (סבב 6): שלב שעברת לראשונה מדליק עוד חלק מהבמה של הפרק. שלב ששוחק שוב לא מדליק כלום
    if (first) { const n = passedHere(), len = unit.stages.length; visit.lit = (n - 1) / len; visit.ended = n === len; } } state.phase = phase; state.reached = Math.max(state.reached, flow.indexOf(phase)); };
  // שלב שיש בו על מה להסתכל נשאר על המסך עד "להמשיך". אחרת הערכים מתחלפים ונעלמים באותה שנייה
  function finishDoing() { document.querySelector(".toast")?.remove(); state.hint = null; reach(session.look || session.moving() ? "do" : flow[flow.indexOf("do") + 1]); }
  const passedHere = () => { const done = load().stages; return unit.stages.filter(s => done[s.id]).length; };
  /** הבמה של הפרק במסך הסיכום */
  function prize() {
    const to = passedHere() / unit.stages.length;
    if (visit.ended) { visit.ended = false; visit.lit = to; chapterEnd(unit.n, data.units.units.map(u => u.stages.filter(s => load().stages[s.id]).length / u.stages.length)); }
    return h("figure", { class: "prize" }, live(unit.n, visit.lit ?? to, to, q => { visit.lit = q; }), h("figcaption", { class: "count", dir: "ltr" }, `${passedHere()}/${unit.stages.length}`));
  }
  function score() { const n = state.lost.length; return n === 0 ? 3 : n === 1 ? 2 : 1; }
  const go = phase => { document.querySelector(".toast")?.remove(); state.peek = null; state.goal = null; reach(phase); draw(); window.scrollTo(0, 0); };
  const forward1 = () => go(flow[flow.indexOf(state.phase) + 1]);
  /** מהתחלה גם אחרי שעברת: ישר לביצוע, עם אותו ניחוש */
  const again = () => { const guess = state.guess; visits.delete(stage.id); const { session: s, state: fresh } = newVisit(data, stage); if (session.solo) { s.setSolo(true); fresh.tab = BRIEF; } Object.assign(fresh, { guess, phase: flow[1], reached: 1 }); landing = "end"; playScreen({ root, data, stage, next, unit }); clean(visits.get(stage.id)); window.scrollTo(0, 0); };
  /** באמצע השלב זה מוריד כוכב, כמו תחת "עוד". אחרי שעברת, מתחילים נקי (כלל 8: הכפתור נמצא בכל מסך) */
  const passed = () => state.stars != null || state.phase !== "brief" && state.phase !== "quiz" && (!flow.includes("do") || session.done);
  const againButton = () => h("button", { type: "button", class: "wide", "aria-label": "להתחיל מהתחלה", onclick: () => passed() ? again() : restart() }, "Again");

  /* ---------- חצים: בין המסכים של השלב, ובין השלבים שנענו ביחידה ---------- */
  const seen = s => saved[s.id] || load().stages[s.id] || visits.has(s.id) || midway.has(s.id);
  const at = unit.stages.indexOf(stage), before = unit.stages.slice(0, at).reverse().find(seen), later = unit.stages.slice(at + 1).find(seen);
  const jump = (s, where) => { landing = where; swap(s.id); };
  function arrows() {
    const i = flow.indexOf(state.phase);
    return {
      back: i > 0 ? () => go(flow[i - 1]) : before ? () => jump(before, "end") : null,
      // שלב שכבר עברת נפתח נקי במסך הראשון, ומשם אפשר להמשיך לשלב הבא בלי לשחק אותו שוב
      next: i < state.reached ? () => go(flow[i + 1]) : later && (i === flow.length - 1 || !state.reached && saved[stage.id]) ? () => jump(later, "start") : null
    };
  }

  /* ---------- ציור ---------- */
  const header = () => {
    const { back, next: forward } = arrows(), i = flow.indexOf(state.phase);
    return h("header", { class: "top" },
      h("button", { type: "button", class: "iconbtn", "aria-label": "לכל השלבים", onclick: goHome }, icon("home")),
      h("button", { type: "button", class: "iconbtn", "aria-label": "אחורה", disabled: !back, onclick: back }, icon("back")),
      h("div", null,
        !STAGE_NAMES && h("h1", null, "שלב ", h("bdi", null, stage.id)),
        h("small", null, STAGE_NAMES && h("bdi", null, stage.id), h("span", { class: "phases", role: "img", "aria-label": `מסך ${i + 1} מתוך ${flow.length}` }, flow.map((p, k) => h("i", { class: k === i ? "now" : k <= state.reached ? "past" : null })))),
        STAGE_NAMES && h("h1", null, inline(stage.title))),
      h("button", { type: "button", class: "iconbtn", "aria-label": "קדימה", disabled: !forward, onclick: forward }, icon("next")),
      h("button", { type: "button", class: "iconbtn" + (state.stuck ? " call" : ""), "aria-label": "הספר", onclick: () => openBook({ entry: main }) }, icon("book")));
  };

  /** הבמה ממלאת את כל הרוחב שלה. הגבהים כמו ב-CSS */
  const stageWidth = () => isPatch ? undefined : land.matches ? widthFor(innerWidth * 0.39, Math.max(120, innerHeight - (innerHeight <= 370 ? 156 : 174))) : widthFor(Math.min(innerWidth, 560), Math.min(innerWidth * 0.54, 240, innerHeight * (innerHeight > 860 ? 0.25 : innerHeight <= 700 || mode === "type" && late ? 0.18 : 0.23)));
  const lone = session.single; // שאלה על פנס אחד, בלי ריג
  const view = (show, look, extra) => stageView({ show, rig, look, focus, person: stage.person, ...extra });
  const about = (cp, caption) => cp.cue == null ? caption : `${caption}: Cue ${cp.cue}`;
  const goalView = (cp, caption) => h("figure", null, view(session.goal, cp.view || cp.look, { caption: about(cp, caption), ring: state.ring }), h("figcaption", null, bidi(about(cp, caption))));
  const mine = cp => cp.view ? asLook(session.show.cueLook(cp.cue)) : session.show.look(session.now());
  const typeOf = fid => { const f = session.show.patch.get(fid) || session.goal.patch.get(fid); return f && data.lib.type(f.type); };
  const types = session.types.map(t => data.lib.type(t));

  const firstOf = l => l?.kind === "fix" ? l.from : l?.kind === "group" ? session.goal.groups.get(l.from).fixtures[0] : null;
  /** הפנס שליד השאלה: מה שבחור עכשיו, ואם לא בחור כלום, האחרון שהיה בחור */
  function current() {
    if (isPatch) { const open = state.draft.last !== "form" && session.show.patch.get(state.draft.open), type = open ? data.lib.type(open.type) : state.draft.picked ? data.lib.type(state.draft.type) : types[0]; return { type, sel: open ? [open.fid] : [] }; } // ברירת המחדל של הטופס היא לא בחירה
    const sel = session.show.programmer.selection; if (sel.length) state.fid = sel.at(-1);
    const type = typeOf((!sel.length && !session.solo && session.current?.who[0]) || state.fid || (session.solo ? firstOf(layers.find(l => !session.ready(l))) : null) || session.current?.fid || session.touched[0]);
    return { type, sel };
  }
  /** כלל 3: ליד הציור תמיד כתוב על איזה פנס מדובר. בחורים, ואם אין, אלה שהשלב עוסק בהם. ב-Patch רק מספרים שכבר כתובים בשלב, כי לפעמים המספר הוא התרגיל */
  // מספרים שנאמרו במילים. מה שבתוך טבלת הציוד לא נאמר: הוא מכוסה
  const written = isPatch && new Set(`${stage.brief.replace(tableOf(stage.brief) || "", "")} ${session.checkpoints.map(c => c.say).join(" ")} ${stage.guess || ""}`.match(/(?<![\d.])\d{3}(?!\d)/g)?.map(Number));
  function spot(type, sel = [], short) {
    const of = list => list.filter(f => typeOf(f)?.id === type.id), all = of([...new Set([...session.goal.patch.ids(), ...session.show.patch.ids()])]).sort((a, b) => a - b);
    // בדף ציוד המספרים מכוסים: בציור רק מה שכבר נכנס, או מה שנאמר במילים
    const known = isPatch ? all.filter(f => session.show.patch.get(f) || written.has(f)) : all, about = of(session.touched);
    const fids = of(sel).length ? of(sel) : isPatch ? known : stage.about && about.includes(stage.about) ? [stage.about] : about.length ? about : all;
    return spotOf(fids, all, rig, short);
  }
  const currentFixture = () => { const { type, sel } = current(); return type && fixtureBadge(type, sel.length ? new Set(sel.map(f => typeOf(f).id)).size - 1 : 0, spot(type, sel.length ? sel : isPatch ? [] : session.solo || !session.current?.who.length ? [state.fid ?? session.current?.fid].filter(Boolean) : session.current.who, true)); };
  /** התא הרביעי בשורת הכפתורים: ציור ולידו המספרים בשתי שורות. שם הדגם והסוג בחלון More, ונגיעה בתא פותחת אותו */
  function fixtureCell(badge) {
    if (!badge) return null;
    // טווח אחד נשבר לשתי שורות (201 / –206). כמה טווחים: טווח בכל שורה
    const lines = badge.querySelectorAll(".num bdi");
    for (const n of lines) { const [from, to] = n.textContent.replace(/^Fixture /, "").split("–"); n.replaceChildren(...(lines.length > 1 ? [to ? `${from}–${to}` : from, h("br")] : to ? [from, h("br"), "–" + to] : [from])); }
    return h("button", { type: "button", class: "fxcell", "aria-label": "הפנס: " + badge.textContent.trim(), "aria-expanded": String(state.more), onclick: toggleMore }, badge);
  }
  const toggleMore = () => { state.more = !state.more; state.hint = null; draw(); };
  const fixtureName = () => { const { type, sel } = current(); if (!type) return null; const where = spot(type, sel.length ? sel : isPatch ? [] : session.current?.who || [], true); return h("p", { class: "fxname" }, h("bdi", { dir: "ltr" }, shortName(type)), " · ", h("bdi", null, kindOf(type).name), where && [" · ", h("bdi", { dir: "ltr" }, where.id)]); };
  /** לרוחב, במקום הציור: מספר השלב, שם הפנס והמספרים שלו יחד */
  function fixtureLine() {
    const { type, sel } = current(); if (!type) return null;
    const fids = session.show.patch.ids().filter(f => session.show.patch.get(f).type === type.id && (!sel.length || sel.includes(f)));
    return h("small", { class: "ttl" }, h("bdi", null, stage.id), " · ", h("b", null, h("bdi", { dir: "ltr" }, shortName(type)), " ", h("bdi", { dir: "ltr" }, ranges(fids).join(", "))));
  }
  const sheet = live => briefSheet({ session, layers, goal: stage.goal, deep: stage.deep, live, open: !!state.deep, toggle: () => { state.deep = !state.deep; draw(); }, slim: !!state.slim, shrink: () => { state.slim = !state.slim; draw(); } });
  /** נגיעה בשם, בהוראה או בדף התדריך: פנסים וקבוצה מסומנים על הבמה, וקיו מראה איך הוא אמור להיראות. נגיעה שנייה סוגרת */
  function lampsHere({ detail: { kind, from, to } }) {
    if (kind === "fix") return showLamps(session.show.patch.ids().filter(f => f >= from && f <= to));
    if (kind === "group") return showLamps(session.goal.groups.get(from)?.fixtures || []);
    const key = kind + from, look = kind === "cue" ? asLook(session.goal.cueLook(from)) : session.checkpoints.at(-1).look;
    state.goal = state.goal?.key === key ? null : { key, look, tag: kind === "cue" ? `המטרה: Cue ${from}` : "המטרה" }; state.target = false; state.peek = null; draw();
  }
  const soloText = () => {
    if (!layers.every(l => session.ready(l))) return "לעשות את מה שכתוב בלשונית תדריך, בכל סדר.";
    const left = session.diff()[0] || ""; return /^ערכים פעילים/.test(left) ? "הכול במקום. נשאר לנקות: לחיצה ארוכה על Clear." : `כמעט. ${left}`;
  };

  /** השאלה, ולידה הפנס שהיא עליו. בלי תמונה של ריג הפנס מופיע בגדול, למעלה */
  const asked = (text, type) => h("div", { class: "asked" }, h("div", null, text), type && fixtureBadge(type, 0, spot(type, [], true)));

  function brief() {
    const final = session.checkpoints.at(-1), done = state.stars != null, locked = state.reached > 0, /* אחרי שהתחלת, הניחוש כבר לא משתנה */ needsGuess = !!stage.guess && state.guess == null && !locked;
    const sheetArgs = { session, table, state, redraw: draw };
    const mark = i => !done ? null : i === stage.answer ? "right" : i === state.guess ? "wrong" : null;
    const hero = lone ? types.length > 1 ? fixtureStrip(types, t => spot(t, [], true)) : types[0] && fixtureCard(types[0], spot(types[0])) : final && (state.goal ? h("figure", null, view(session.goal, state.goal.look, { caption: state.goal.tag }), h("figcaption", null, bidi(state.goal.tag))) : goalView(final, "המטרה"));
    // שלב עם דף ציוד (0.7, 1.6, 1.7): הכול במסך אחד, והפנסים קטנים (אוריה, 31.12)
    return page(hasSheet ? "start fit" : "start", hero, [
      // 4.1: תזכורת לשלוש המילים שהשלב מניח (31.12, קלולס 076). אנגלית קצרה, העברית מאחורי ⓘ
      stage.id === "4.1" && h("div", { class: "recall" },
        [["save", "Store = save"], ["group", "Group = saved lights"], ["wash", "Wash = wide soft light"]].map(([m, t]) => h("bdi", { dir: "ltr" }, icon(m), ` ${t}`)),
        h("button", { type: "button", class: "why", "aria-label": "הסבר בעברית", "aria-expanded": String(!!state.why), onclick: () => { state.why = !state.why; draw(); } }, "ⓘ"),
        h("p", { hidden: !state.why }, "Store שומר את מה שבחרת. Group היא קבוצת פנסים שמורה, שבוחרים בבת אחת. Wash הוא פנס שמאיר שטח רחב באור רך.")),
      h("div", { class: "brief" + (stage.brief.split("\n")[0].length > 110 ? " long" : "") }, h("h2", null, "תדריך"), md(table ? stage.brief.replace(table, "") : stage.brief), stage.rig && h("div", { class: "rigtext" }, h("h3", null, "הריג"), stage.rig.split("\n").map(l => h("p", null, bidi(l.replace(/\*\*/g, ""))))), stage.how && !layers.length && [h("h3", null, "איך"), md(stage.how)]),
      hasSheet && h("div", { class: "kitbox" }, h("h2", null, "דף הציוד"), gearTable(sheetArgs)),
      stage.guess && h("div", { class: "guess" }, h("h2", null, done ? "הניחוש" : "נחש קודם"), lone ? md(stage.guess) : asked(md(stage.guess), stage.about ? typeOf(stage.about) : types[0]),
        h("div", { class: "options" + (stage.options.every(o => o.length <= 8) ? " short" : ""), role: "group" }, stage.options.map((o, i) => h("button", { type: "button", class: mark(i), disabled: locked, "aria-pressed": String(state.guess === i && !done), onclick: () => { state.guess = i; draw(); } }, inline(o), mark(i) && (mark(i) === "right" ? " ✓" : " ✗"))))),
      // התדריך המלא מגלה את התשובה לניחוש, אז הוא נפתח אחריו
      layers.length > 0 && (needsGuess ? h("p", { class: "muted" }, "דף התדריך המלא ייפתח אחרי הניחוש.") : [h("h2", null, "דף התדריך"), sheet(false), h("h2", null, "איך"), h("div", { class: "how" }, md(stage.how))])
    ], done ? [h("button", { type: "button", class: "primary wide", "aria-label": "להמשיך", onclick: forward1 }, "Next"), againButton()]
      : layers.length && !locked && !needsGuess ? [h("button", { type: "button", class: "primary wide", onclick: () => begin(true) }, "לנסות לבד"), h("button", { type: "button", class: "wide", onclick: () => begin(false) }, "בשלבים")]
      : [h("button", { type: "button", class: "primary wide", disabled: needsGuess, onclick: forward1 }, needsGuess ? h("bdi", { dir: "ltr" }, "↑ Pick an answer") : state.reached ? "להמשיך" : "לביצוע"), locked && againButton()]);
  }

  // 0.1, המסך הראשון עם מקלדת (31.12, קלולס 061): מודגש רק הצעד הבא, והשאר מעומעם ונשאר לחיץ
  function guide() {
    if (stage.id !== "0.1" || session.done || session.solo) return null;
    const want = [50, 100][session.cp];
    if (!session.diff().length) return { step: "check", mark: "check", say: "Check" };
    if (!session.show.programmer.selection.includes(501)) return { step: "lamp", mark: "tap", say: "Tap 501" };
    return { step: "dim", mark: "turn", say: want === 100 ? "Turn to 100" : `Turn to ${want}` };
  }
  function task() {
    const cp = session.current, total = session.checkpoints.length, g = guide();
    return h("div", { class: "task", "data-solo": session.solo }, fixtureLine(), isPatch && unpin(pinKind, draw),
      session.solo ? h("p", null, h("b", { dir: "ltr", class: "count" }, `${layers.filter(l => session.ready(l)).length}/${layers.length}`), bidi(soloText())) : h("p", null, total > 1 && h("b", { dir: "ltr", class: "count" }, `${session.cp + 1}/${total}`), g ? [h("bdi", { dir: "ltr", class: "step" }, icon(g.mark), ` ${g.say}`), h("button", { type: "button", class: "why", "aria-label": "הסבר בעברית", "aria-expanded": String(!!state.why), onclick: () => { state.why = !state.why; draw(); } }, "ⓘ"), h("span", { class: "he", hidden: !state.why }, inline(cp.say))] : inline(cp.say)),
      h("div", { class: "tools" },
        h("button", { type: "button", class: "go", onclick: check }, "Check"),
        layers.length > 0 && h("button", { type: "button", onclick: () => setSolo(!session.solo) }, session.solo ? "בשלבים" : "לבד"),
        h("button", { type: "button", onclick: showHint }, "Hint"),
        h("button", { type: "button", "aria-expanded": String(state.more), onclick: toggleMore }, "More"),
        fixtureCell(currentFixture())),
      state.more && h("div", { class: "hint menu" },
        fixtureName(),
        !isPatch && h("button", { type: "button", onclick: () => { state.target = !state.target; state.goal = null; state.more = false; draw(); } }, state.target ? "לחזור לבמה שלי" : "להראות את המטרה"),
        isPatch && pinButtons(pinKind, draw),
        session.kit && h("button", { type: "button", onclick: rebuild }, "למחוק הכול ולבנות מחדש"),
        h("button", { type: "button", onclick: restart }, "להתחיל מהתחלה"),
        h("button", { type: "button", class: "shut", onclick: () => { state.more = false; draw(); } }, "סגור")),
      state.hint && h("div", { class: "hint", role: "status" },
        h("b", null, state.hint.title), state.hint.rows.map(r => state.hint.code && !/[א-ת]/.test(r) ? h("code", { dir: "ltr" }, r) : h("span", null, bidi(r))),
        readMore(main), h("button", { type: "button", class: "shut", "aria-label": "לסגור", onclick: () => { state.hint = null; draw(); } }, "סגור")));
  }

  function windowPane() {
    const tabs = isPatch ? ["Patch", "DMX", "Sheet"] : late ? ["Sheet", "Groups", "Presets", "Cues", "DMX"] : ["Sheet", "Groups", "Patch", "DMX"];
    if (layers.length) tabs.unshift(BRIEF);
    const show = session.show, t = session.now(), marks = state.changed?.marks || new Set(), IN = { Sheet: "fix", Groups: "group", Presets: "preset", Cues: "cue", Patch: "patch" }, news = t => t !== state.tab && [...marks].some(m => m.startsWith(IN[t] + ":"));
    const body = {
      [BRIEF]: () => sheet(true),
      Sheet: () => sheetWindow({ show, t, marks, onTap: tapFixture, attr: mode === "keys" || mode === "type" ? state.attr : null }),
      Groups: () => groupsWindow({ show, marks, onLive: (id, v) => preview({ group: id }, v), onTap: id => tapObject("Group", id), onMaster: (id, value) => { act({ k: "master", id, value }); draw(); } }),
      Presets: () => presetsWindow({ show, marks, onTap: tapPreset }),
      Cues: () => cuesWindow({ show, marks, onLive: (id, v) => preview({ seq: id }, v), peek: state.peek, onPeek: id => { state.goal = null; state.peek = state.peek === id ? null : id; state.target = false; draw(); }, onFader: (id, value) => { act({ k: "fader", id, value }); draw(); } }),
      DMX: () => dmxWindow({ show, t }),
      Patch: () => patchWindow({ session, marks, news: isPatch && state.changed && toldRow(), editable: isPatch, draft: state.draft, redraw: draw, act, edit, pad: { field: visit.field, focus: focusField, close: closePad } })
    }[state.tab]();
    return h("div", { class: "window" + (state.tab === BRIEF && state.slim ? " slim" : "") },
      h("div", { class: "tabs", role: "tablist", dir: "ltr" }, tabs.map(t => h("button", { type: "button", role: "tab", class: news(t) ? "news" : null, "aria-selected": String(t === state.tab), onclick: () => { state.tab = t; draw(); } }, t)), state.tab !== BRIEF && help({ Patch: "patch", DMX: "dmxwin", Sheet: "sheet", Groups: "group", Presets: "preset", Cues: "cue" }[state.tab])),
      h("div", { class: "winbody" }, h("div", { inert: session.done && !["Cues", BRIEF].includes(state.tab) }, body)));
  }

  /** "השתנה: ..." בעברית, ואחריו השורות באנגלית */
  function toldRow() {
    const { title, rows, also } = state.changed, ltr = (list, max) => [list.slice(0, max).map((r, i) => [i > 0 && " · ", h("bdi", { dir: "ltr" }, r)]), list.length > max && ` ועוד ${list.length - max}`];
    return h("small", { class: "changed" }, title, " ", ltr(rows, 2), also.length > 0 && [" מתעדכן גם ", ltr(also, 1)]);
  }

  function controls() {
    if (isPatch) return visit.field ? h("div", { class: "controls pad" }, numbers()) : null;
    const cmd = h("div", { class: "cmdrow", dir: "ltr" },
      h("div", { class: "cmd", "aria-live": "polite" },
        // Default Keyword, כמו בשורת הפקודה של MA3: מה שמספר לבד אומר. נגיעה מסבירה ומציעה לשנות
        h("button", { type: "button", class: "dkw", "aria-label": `ברירת מחדל: ${session.show.defaultObject}`, "aria-expanded": String(state.dkw), onclick: () => { state.dkw = !state.dkw; draw(); } }, `[${session.show.defaultObject}]`),
        state.tokens.length ? display(state.tokens) : h("output", null, h("span", { class: "done" }, state.last ? state.last.ma3 : "Command line")),
        state.last && !state.changed && !stage.block.ma3 && h("small", null, `MA2: ${state.last.ma2}`),
        state.changed && !state.tokens.length && toldRow(), help("keys")),
      lineKeys({ erase, submit, empty: !state.tokens.length }));
    const enc = fader => encoder({ empty: !state.tokens.length, show: session.show, t: session.now(), attr: state.attr, run, press, fader, live: v => preview({ attr: state.attr }, v), choose: a => { visit.val = null; chooseAttr(a); }, typed: visit.val, type: () => { visit.val = visit.val == null ? "" : null; draw(); }, none: () => toast("קודם בוחרים פנסים.") });
    if (mode !== "gap" && mode !== "words" && mode !== "type" && visit.val != null) return h("div", { class: "controls pad val" }, enc(true), valuePad());
    if (mode === "gap" && state.typing) return h("div", { class: "controls typed" }, dkwRow(), cmd,
      h("button", { type: "button", class: "lines", "aria-label": "לשורות המוכנות", onclick: () => { state.typing = false; state.tokens = []; draw(); } }, icon("next"), h("span", null, "לשורות המוכנות")),
      enc(false), late && wordsPanel({ press, list: TEST_WORDS }), keypad({ press, run }));
    if (mode === "gap") return h("div", { class: "controls ofgap" }, dkwRow(), cmd, gapPanel({
      lines, at: state.line, gap: stage.gap, near: late, run, full, type: k => { state.typing = true; if (k) press(k); else draw(); },
      pick: w => { if (w !== stage.gap) { miss({ what: "מילה לא נכונה", detail: `בחרת ${w}, והנכונה ${stage.gap}` }); draw(); return toast("לא זו. מה השורה הזו צריכה לעשות?", "bad"); } runLine(); },
      runLine
    }));
    return h("div", { class: "controls" }, dkwRow(), cmd,
      mode === "words" ? wordsPanel({ press, with100: true }) : enc(mode !== "type"),
      mode === "type" && late && wordsPanel({ press, list: TEST_WORDS }), keypad({ press, run }));
  }
  /** מה ברירת המחדל ואיך משנים: כמו ב-MA3, כותבים את המילה ואז Please */
  const dkwRow = () => state.dkw && h("div", { class: "dkwrow" },
    h("p", null, bidi(`ברירת מחדל: מספר לבד נחשב ${session.show.defaultObject}. כדי לשנות, לוחצים על מילה ואז Please.`)),
    h("div", { dir: "ltr" }, ["Fixture", "Channel"].map(w => h("button", { type: "button", class: "key", "data-k": w, onclick: () => { state.dkw = false; state.tokens = [w]; draw(); } }, h("b", null, w))),
      h("button", { type: "button", class: "shut", onclick: () => { state.dkw = false; draw(); } }, "סגור")));
  function runLine() { const l = lines[state.line]; if (l?.cmd) run(l.cmd); }
  /** לוחית הערך של האנקודר: כמו המחשבון שנפתח ב-MA כשלוחצים עליו. visit.val = מה שהוקלד, ולא נשמר */
  function valuePad() {
    const [min, max] = rangeOf(state.attr), shut = () => { visit.val = null; draw(); }, put = v => { visit.val = v; draw(); };
    return numPad({
      digit: d => { if (d === "-") return put(visit.val.startsWith("-") ? visit.val.slice(1) : "-" + visit.val); if (visit.val.replace("-", "").length < 3) put(visit.val + d); },
      erase: () => put(visit.val.slice(0, -1)), dot: min < 0 ? "-" : null, okLabel: "Please", close: shut,
      ok: () => {
        if (!/\d/.test(visit.val)) return shut();
        const v = +visit.val; if (v < min || v > max) return toast(`הערך בין ${min} ל-${max}.`, "bad");
        visit.val = null; run(state.attr === "Dimmer" ? `At ${v}` : `Attribute "${state.attr}" At ${v}`);
      }
    });
  }

  /** הבמה: מה שקורה עכשיו, או המטרה, או הצצה לקיו מהרשימה */
  function stagebox(onTap) {
    // במה ריקה, או מוסתרת מאחורי דף פתוח כולו: שורה אחת במקום ציור. לרוחב לבמה יש טור משלה
    if (hasSheet && !land.matches && !session.done && !state.ring.length) {
      const n = session.show.patch.ids().length;
      if (!n || wholeSheet()) return h("div", { class: "stagebox line", "data-live": "" }, h("span", null, n ? `על הבמה: ${n} פנסים. הבמה נפתחת כשסוגרים את הדף` : "ה-Patch ריק: אין עדיין פנסים"));
    }
    const cp = session.current, target = state.target && cp && !isPatch, [seq, no] = state.peek ? state.peek.split(":").map(Number) : [], tag = state.goal ? state.goal.tag : target ? about(cp, "המטרה") : state.peek ? `Cue ${no}, הצצה` : null;
    return h("div", { class: "stagebox" + (tag ? " target" : ""), "data-live": tag ? null : "" },
      state.goal ? view(session.goal, state.goal.look, { caption: tag, width: stageWidth() }) : target ? view(session.goal, cp.view || cp.look, { caption: "המטרה", width: stageWidth() }) : state.peek ? view(session.show, asLook(session.show.cueLook(no, seq)), { caption: tag, width: stageWidth() }) : view(session.show, session.show.look(session.now()), { selected: session.show.programmer.selection, ring: state.ring, onTap, width: stageWidth(), motion: motionOf(visit) }),
      tag && h("span", { class: "tag" }, bidi(tag)));
  }
  /** בזמן גרירה של נוב או פיידר: הבמה מראה את הערך עוד לפני שמרימים. שום דבר לא נשמר. v = null: חוזרים למה שיש */
  function preview(what, v) {
    const box = root.querySelector(".do>.stagebox:not(.line)"); if (!box) return;
    if (v == null) return box.replaceWith(stagebox(session.done || isPatch ? null : tapFixture));
    const show = session.show, t = session.now(); let look, hot;
    if (what.attr) {
      hot = show.programmer.selection; look = show.look(t);
      for (const fid of hot) for (const a of show.patch.mode(show.patch.get(fid)).attrs) if (a.base === what.attr) look[fid][a.attr].v = what.attr === "Dimmer" ? v * show.masterOf(fid) : v;
    } else {
      const it = what.group ? show.groups.get(what.group) : show.players.get(what.seq), key = what.group ? "master" : "fader", was = it[key];
      it[key] = v; look = show.look(t); it[key] = was; // look רק קורא, ולכן מחזירים מיד
      hot = what.group ? it.fixtures : show.patch.ids().filter(f => Object.values(look[f]).some(c => c.seq === what.seq));
    }
    const fresh = h("div", { class: "stagebox", "data-live": "" }, view(show, look, { selected: show.programmer.selection, ring: state.ring, width: stageWidth(), motion: motionOf(visit), hot, ghost: !!what.attr && what.attr !== "Dimmer" }));
    fresh.style.height = box.style.height; box.replaceWith(fresh);
  }

  /** כל עוד קיו עובר, הבמה והמספרים זזים איתו */
  function animate() {
    cancelAnimationFrame(frame); let last = 0;
    const step = now => {
      if (stale() || state.phase !== "do") return;
      const running = session.moving();
      if (!held && (now - last > 45 || !running)) {
        last = now; const live = root.querySelector(".stagebox[data-live]"), body = ["Sheet", "DMX"].includes(state.tab) && root.querySelector(".winbody");
        if (live) { const fresh = stagebox(session.done || isPatch ? null : tapFixture); fresh.style.height = live.style.height; live.replaceWith(fresh); }
        if (body) { const top = body.scrollTop; body.replaceWith(windowPane().querySelector(".winbody")); root.querySelector(".winbody").scrollTop = top; }
        if (!running) return;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  function doing() {
    // סיימת ויש על מה להסתכל, או שחזרת לביצוע: רק לראות
    if (session.done) return h("section", { class: "do" + (isPatch ? " patching" : ""), "onshow-lamps": lampsHere },
      stagebox(null),
      h("div", { class: "task" }, currentFixture(), fixtureLine(), session.look ? h("p", null, h("b", { class: "passed" }, "✓ עבר. "), inline(session.look)) : h("p", null, "זה מה שעשית. כבר עברת את הביצוע.")), windowPane(),
      h("div", { class: "controls fin" }, h("button", { type: "button", class: "primary wide", "aria-label": "להמשיך", onclick: forward1 }, "Next"), againButton()));
    const g = guide();
    return h("section", { class: "do" + (isPatch ? " patching" : "") + (g ? " guide" : ""), "data-step": g?.step, "onshow-lamps": lampsHere },
      stagebox(isPatch ? null : tapFixture),
      task(), hasSheet && gearBox(), windowPane(), controls());
  }

  /** כל הדף, או רק השורה של הפנס שעליו מדובר. בזמן הקלדה מתחילים משורה אחת, ונגיעה בכותרת פותחת */
  const wholeSheet = () => visit.field ? !!visit.typingAll : state.kitAll ?? !state.news;
  const gearBox = () => gearPanel({ session, table, state, redraw: draw, here: current().type?.id, all: wholeSheet() }, () => { if (visit.field) visit.typingAll = !wholeSheet(); else state.kitAll = !wholeSheet(); draw(); });

  /* ---------- המקלדת של ה-Patch. visit.field = השדה שמקלידים בו, ולא נשמר: אחרי רענון המקלדת סגורה ---------- */
  const PAD_ORDER = ["fid", "count", "address", "step"];
  const fieldEl = () => visit.field && root.querySelector(`.patch input[data-f="${visit.field}"]`);
  function focusField(k) {
    if (visit.field === k) return;
    if (!visit.field) visit.typingAll = false;
    visit.field = k; visit.fresh = true; // הספרה הראשונה מחליפה את מה שכתוב
    state.draft.last = k === "row" ? "row" : "form"; if (k !== "row") state.draft.picked = true;
    draw();
    const el = fieldEl(), body = el?.closest(".winbody"); if (!body) return;
    const top = k === "row" ? el : el.closest(".patchform").previousElementSibling; // ה-"Add Fixtures" שמעל הטופס
    body.scrollTop += top.getBoundingClientRect().top - body.getBoundingClientRect().top - (k === "row" ? 24 : 0);
    el.scrollIntoView({ block: "nearest" });
  }
  function closePad() { visit.field = null; document.activeElement?.blur?.(); }
  function write(value) { const el = fieldEl(); if (!el) return; el.value = value; el.dispatchEvent(new Event("input", { bubbles: true })); el.focus({ preventScroll: true }); el.setSelectionRange(value.length, value.length); }
  const numbers = () => numPad({
    digit: d => { const now = visit.fresh ? "" : fieldEl()?.value || ""; visit.fresh = false; if (now.length < 8) write(now + d); },
    erase: () => { visit.fresh = false; write((fieldEl()?.value || "").slice(0, -1)); },
    next: visit.field === "row" ? null : () => focusField(PAD_ORDER[(PAD_ORDER.indexOf(visit.field) + 1) % PAD_ORDER.length]),
    okLabel: visit.field === "row" ? "Please" : "Add Fixtures",
    ok: () => { if (visit.field === "row") return fieldEl()?.dispatchEvent(new Event("change", { bubbles: true })); root.querySelector(".patchform").requestSubmit(); root.querySelector(".patch .error[role=alert]")?.scrollIntoView({ block: "nearest" }); fieldEl()?.scrollIntoView({ block: "nearest" }); },
    close: () => { closePad(); state.draft.rowaddr = null; draw(); }
  });

  function quiz() {
    const all = session.quiz.every((q, i) => state.quiz[i] === q.answer);
    return page("ask", null, [h("h2", null, "מהדף של הפנס"),
      session.quiz.map((q, i) => { const fresh = !i || session.quiz[i - 1].type !== q.type || session.quiz[i - 1].mode !== q.mode, wrong = state.quiz[i] != null && state.quiz[i] !== q.answer; return h("div", { class: "guess" }, fresh && fixtureCard(data.lib.type(q.type)), h("p", null, bidi(q.q)),
        fresh && fixturePage(q.type, q.mode),
        h("div", { class: "options", dir: "ltr" }, q.options.map((o, j) => h("button", {
          type: "button", class: state.quiz[i] === j ? (j === q.answer ? "right" : "wrong") : null, disabled: state.quiz[i] === q.answer,
          onclick: () => { if (j !== q.answer) miss({ what: "תשובה לא נכונה על הדף של הפנס", detail: `${q.q} ענית ${o}, והנכון ${q.options[q.answer]}` }); state.quiz[i] = j; draw(); }
        }, o, state.quiz[i] === j && (j === q.answer ? " ✓" : " ✗")))),
        wrong && h("p", { class: "error" }, "לא זה. פותחים את הדף, ומחפשים את הערוץ בטבלה.")); })],
      [h("button", { type: "button", class: "primary wide", disabled: !all, "aria-label": "להמשיך", onclick: forward1 }, "Next"), againButton()]);
  }

  /** על מה ירדו הכוכבים. בשלב שנשמר לפני שהתחלנו לרשום את זה, אומרים שלא נשמר */
  function lostStars() {
    if (state.stars === 3) return null;
    const shown = state.lost.slice(0, 5), rest = state.lost.length - shown.length;
    return h("div", { class: "guess lost" }, h("h2", null, state.stars === 2 ? "על מה ירד כוכב" : "על מה ירדו שני כוכבים"),
      h("ul", null, shown.map(l => h("li", null, h("b", null, l.what), l.cmd && [": ", h("code", { dir: "ltr" }, l.cmd)], l.detail && h("span", null, bidi(l.detail)))), rest > 0 && h("li", null, `ועוד ${rest}`)),
      h("p", { class: "muted" }, "שלושה כוכבים: בלי טעות, בלי רמז ובלי להתחיל מהתחלה. דבר אחד כזה מוריד כוכב, ושניים או יותר מורידים שניים. הניחוש לא נספר."));
  }

  function explain() {
    const ma2 = isPatch || stage.block.ma3 ? [] : lines.filter(l => l.cmd).map(l => format(parse(l.cmd, "ma3"), "ma2"));
    const missed = stage.guess && state.guess != null && state.guess !== stage.answer;
    return page("why", prize(), [
      h("p", { class: "score" }, h("b", { class: "passed" }, "✓ עבר"), stars(state.stars), state.programmer && h("span", null, "• נקודת מתכנת: Group")), lostStars(),
      stage.guess && h("div", { class: "guess" }, h("p", null, state.guess === stage.answer ? "ניחשת נכון: " : "התשובה: ", h("b", null, inline(stage.options[stage.answer]))), missed && h("p", { class: "muted" }, "ניחשת: ", inline(stage.options[state.guess]))),
      h("div", null, h("h2", null, "ההסבר"), md(stage.explain), stage.note && md(stage.note)),
      h("div", null, h("h2", null, "למה"), md(stage.why)),
      h("div", { class: "reads" }, stage.book.map(readMore)),
      stage.ma2 && h("p", null, "ב-MA2: ", inline(stage.ma2)),
      ma2.length > 0 && h("details", null, h("summary", null, "ב-MA2"), h("pre", { dir: "ltr" }, [...new Set(ma2)].join("\n")))
    ], exits());
  }
  /** סוף שלב: בית, שוב, הבא. Next הוא הכפתור המלא, כתוב עליו לאן, והוא מוביל לשלב הבא שעוד לא עבר. הכל עבר: הבית הוא המלא */
  function exits() {
    const done = load().stages, order = data.units.units.flatMap(u => u.stages.map(s => s.id)), i = order.indexOf(stage.id);
    const open = [...order.slice(i + 1), ...order.slice(0, i)].find(id => !done[id]), to = open || next;
    return h("div", { class: "ends", dir: "ltr" },
      h("button", { type: "button", class: "tohome" + (open ? "" : " primary"), "aria-label": to ? "לתפריט" : "סיימת את כל השלבים. לתפריט", onclick: goHome }, icon("home")),
      h("button", { type: "button", "aria-label": "להתחיל מהתחלה", onclick: again }, "Again"),
      to && h("a", { class: open ? "primary" : "", href: `#${to}`, "aria-label": `לשלב ${to}${open ? "" : ", כבר עברת אותו"}`, onclick: e => { e.preventDefault(); landing = "start"; swap(to); } }, "Next ", h("bdi", null, to), icon("next")));
  }

  /** כל מסך שהוא לא הקונסולה: הבמה קודם, אחריה הטקסט, והכפתור תמיד גלוי בתחתית. לרוחב: הבמה משמאל והטקסט מימין */
  const page = (name, hero, text, dock) => [
    h("section", { class: `page ${name}`, "onshow-lamps": lampsHere }, hero && h("div", { class: "hero" }, hero), h("div", { class: "text" }, text)),
    h("div", { class: "dockb" }, dock)];

  /** הוראה ארוכה לרוחב: האותיות קטנות עד 12.5, ומה שעדיין לא נכנס נגלל, עם דהייה בתחתית כל עוד יש המשך. ציור מחדש של אותה הוראה לא מקפיץ אותה */
  function fitTask(before) {
    const p = root.querySelector(".do .task p"); if (!p) return;
    const more = () => p.toggleAttribute("data-more", p.scrollTop + p.clientHeight < p.scrollHeight - 2);
    p.style.fontSize = "";
    for (let size = land.matches ? 18 : 19; size >= (land.matches ? 15 : 19) && p.scrollHeight > p.clientHeight + 2; size -= 1) p.style.fontSize = `${size}px`;
    // לאורך, ועדיין לא נכנס: ההוראה מקבלת את כל הגובה שלה, והבמה מתכווצת במקום שהאותיות יקטנו
    const page = p.closest(".do"), box = page.querySelector(":scope>.stagebox:not(.line)"), body = page.querySelector(".winbody");
    if (!land.matches && box) {
      box.style.height = ""; p.style.maxHeight = p.scrollHeight > p.clientHeight + 2 ? "none" : "";
      const short = () => page.scrollHeight - page.clientHeight > 1 || body && body.getBoundingClientRect().height < 60;
      for (let height = box.offsetHeight; height > 64 && short(); height -= 4) box.style.height = `${height - 4}px`;
      // דף התדריך בקונסולה: אם חסרה לו רק שורה, הבמה מוותרת על הגובה (2.8, מול v19)
      const cut = () => { const last = body && [...body.querySelectorAll(".live li")].at(-1); return last ? Math.ceil(last.getBoundingClientRect().bottom - body.getBoundingClientRect().bottom) : 0; };
      if (innerHeight > 760 && cut() > 1 && cut() <= 60) for (let height = box.offsetHeight; height > 140 && cut() > 1; height -= 4) box.style.height = `${height - 4}px`;
      // במסך נמוך גם הבמה במינימום לא מספיקה: אז האותיות יורדות, כדי שלחלון יישאר מקום (מול v19, 31.12)
      for (let size = 18; size >= 16 && short(); size--) p.style.fontSize = `${size}px`;
    }
    if (before?.text === p.textContent) p.scrollTop = before.top;
    p.addEventListener("scroll", more, { passive: true }); more();
  }

  const stale = () => !root.isConnected || root.dataset.stage !== stage.id || visits.get(stage.id) !== visit; // אחרי "להתחיל מהתחלה" טיימר של הניסיון הקודם לא מצייר אותו שוב
  /** שלב שנגמר, או שעוד לא נגעו בו, לא צריך שמירה */
  function keep() {
    if (stale()) return;
    const now = pack(visit); if (state.stars != null || now === visit.start) midway.drop(stage.id); else midway.save(stage.id, visit.stamp, now);
  }
  function draw() {
    if (stale()) return;
    // השדה שהקלדנו בו כבר לא על המסך: המקלדת נסגרת
    if (visit.field && (state.phase !== "do" || session.done || state.tab !== "Patch" || visit.field === "row" && !session.show.patch.get(state.draft.open))) visit.field = null;
    if (state.phase !== "do" || session.done) visit.val = null;
    // ציור מחדש לא מקפיץ את הגלילה בתוך החלון
    const scroll = root.querySelector(".winbody")?.scrollTop, read = root.dataset.phase === state.phase && root.querySelector(".page")?.scrollTop, tab = root.dataset.tab, told = root.querySelector(".do .task p"), before = told && { text: told.textContent, top: told.scrollTop }, dialog = root.querySelector("dialog");
    root.replaceChildren(header(), ...[{ brief, do: doing, quiz, explain }[state.phase]()].flat(), ...(dialog ? [dialog] : []));
    root.dataset.tab = state.tab; root.dataset.phase = state.phase; root.dataset.lost = state.lost.length; root.dataset.news = state.news;
    const body = root.querySelector(".winbody"); if (body && scroll && tab === state.tab) body.scrollTop = scroll;
    if (read) root.querySelector(".page").scrollTop = read;
    const line = root.querySelector(".typing"); if (line) { let size = 23; while (line.scrollWidth > line.clientWidth && size > 13) line.style.setProperty("--fs", `${--size}px`); line.scrollLeft = line.scrollWidth; } // פקודה ארוכה: הספרות קטנות, ורואים את הסוף
    const told2 = root.querySelector(".cmd .changed"); if (told2) told2.parentElement.classList.toggle("two", told2.scrollHeight > 20);
    fitTask(before);
    applyPins(root, pinKind, !!visit.field);
    const typing = fieldEl(); if (typing && document.activeElement !== typing) typing.focus({ preventScroll: true });
    if (typing && visit.fresh) typing.select(); // מסומן = הספרה הראשונה מחליפה
    if (state.phase === "do" && session.moving()) animate();
    const now = root.querySelector(".script .now"); if (now) now.parentElement.scrollTop = now.offsetTop - now.parentElement.offsetTop - 24;
    keep();
  }

  root.dataset.stage = stage.id; delete root.dataset.phase; redraw = draw; keepNow = keep; visit.field = null;
  const { back } = visit; visit.back = false;
  try { draw(); } catch (e) { // שמירה שהמסך לא יודע לצייר: מתחילים את השלב כרגיל
    if (!back) throw e;
    midway.drop(stage.id); visits.delete(stage.id); return playScreen({ root, data, stage, next, unit });
  }
  if (back) toast("ממשיכים מאיפה שעצרת. מה שעשית נשמר.");
}
