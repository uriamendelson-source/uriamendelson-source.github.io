// מסך של שלב: תדריך וניחוש → ביצוע → שאלות על הדף → השוואה → הסבר.
// בכל מסך אפשר לחזור אחורה, וקדימה רק עד המקום שכבר ענית עליו (בתוך אותה יחידה).
import { STAGE_NAMES } from "./home.js";
import { h, md, inline, toast, bidi } from "./dom.js";
import { Session, asLook } from "./session.js";
import { stageView } from "./stageview.js";
import { sheetWindow, groupsWindow, presetsWindow, cuesWindow, dmxWindow } from "./windows.js";
import { patchWindow, kitTable, kitPanel } from "./patchwin.js";
import { keypad, encoder, wordsPanel, gapPanel, partsPanel, partsOf, lineKeys, push, lineOf, tap } from "./keypad.js";
import { parse } from "./parser.js";
import { format } from "./format.js";
import { addr } from "./patch.js";
import { load, save } from "./store.js";
import { icon } from "./icons.js";
import { openBook, help, readMore, fixturePage } from "./book.js";
import { fixtureBadge, fixtureCard, fixtureStrip, fullName } from "./fixart.js";

const stars = n => h("span", { class: "stars", role: "img", "aria-label": `${n} מתוך 3 כוכבים` }, [1, 2, 3].map(i => h("i", { class: i <= n ? "on" : null }, "★")));

/* ---------- Fade חי: בזמן מעבר מציירים מחדש רק את הבמה והטבלה, ולא באמצע נגיעה ---------- */
let frame = 0, held = false;
addEventListener("pointerdown", () => { held = true; }, true);
for (const e of ["pointerup", "pointercancel"]) addEventListener(e, () => setTimeout(() => { held = false; }, 60), true);

/* ---------- ביקורים: מה שקרה בכל שלב מאז שהאפליקציה נפתחה ---------- */
const visits = new Map();
let landing = null; // לאיזה מסך להגיע בשלב הבא, כשמגיעים אליו מהחצים
const flowOf = session => ["brief", session.checkpoints.length && "do", session.quiz.length && "quiz", "compare", "explain"].filter(Boolean);

function newVisit(data, stage, saved) {
  const session = new Session(data.lib, data.rigs, stage, () => performance.now() / 1000), unit = +stage.id.split(".")[0];
  const state = {
    phase: "brief", reached: 0, guess: null, tab: session.isPatch ? "Patch" : unit === 0 ? "DMX" : unit === 3 ? "Groups" : unit === 4 ? "Presets" : unit > 4 ? "Cues" : "Sheet", peek: null, fid: null,
    tokens: [], attr: "Dimmer", last: null, target: false, more: false, stuck: false, misses: 0, lost: [], line: 0, quiz: {}, hint: null, programmer: false, draft: {}, stars: null, solved: false
  };
  // נענה בפעם קודמת: מציגים את הפתרון, כי מה שנעשה אז לא נשמר
  if (saved) { session.solve(); Object.assign(state, { reached: flowOf(session).length - 1, guess: saved.guess ?? null, stars: saved.stars, lost: saved.lost || [], programmer: !!saved.programmer, solved: true, quiz: Object.fromEntries(session.quiz.map((q, i) => [i, q.answer])) }); }
  const visit = { session, state }; visits.set(stage.id, visit);
  return visit;
}

export function playScreen({ root, data, stage, next, unit }) {
  const saved = load().stages, visit = visits.get(stage.id) || newVisit(data, stage, saved[stage.id]);
  const { session, state } = visit, rig = session.rig, flow = flowOf(session);
  const isPatch = session.isPatch, main = stage.book[0];
  if (landing) { state.phase = landing === "end" ? flow[state.reached] : "brief"; landing = null; }
  else if (state.stars != null) state.phase = "brief"; // שלב גמור שנפתח מהרשימה
  const lines = session.checkpoints.flatMap(c => c.acts).map(a => ({ ...a, text: a.cmd || (a.k === "fader" ? `Executor 201 Fader ${a.value}%` : `Group ${a.id} Master ${a.value}%`) }));
  const mode = stage.gap ? "gap" : stage.how ? "parts" : unit.n >= 6 ? "words" : "keys", late = unit.n >= 4;

  /* ---------- פעולות ---------- */
  function after(r) {
    if (r.advanced > 0) {
      state.hint = null; state.target = false; state.stuck = false;
      if (session.done) return finishDoing();
      toast("✓ עבר. יש עוד שלב.", "good");
    }
    syncLines();
  }
  function syncLines() { // שורות "ביד" (פיידר) מסומנות לבד כשהמצב מתאים
    const done = l => l?.k === "master" ? session.show.groups.get(l.id)?.master === l.value : l?.k === "fader" ? session.show.players.get(l.id)?.fader === l.value : false;
    while (done(lines[state.line])) state.line++;
  }
  function act(item) {
    const r = session.act(item);
    if (r.ok) after(r);
    return r;
  }
  function edit(fids, build) {
    const patch = session.show.patch, before = new Map(patch.fixtures), next = build();
    fids.forEach(f => patch.remove(f));
    const problems = next.flatMap(f => patch.add(f).problems);
    if (problems.length) { patch.fixtures = before; return { message: problems[0].message }; }
    after({ advanced: session.advance() });
    return null;
  }
  function run(cmd, choice) {
    state.peek = null;
    const r = session.exec(cmd, choice);
    if (r.ask) return ask(cmd, r.ask);
    if (!r.ok) { miss({ what: "פקודה שלא עברה", cmd, detail: r.message }); toast(r.message, "bad"); draw(); return false; }
    state.tokens = [];
    state.last = { ma3: r.command, ma2: format(r.ast, "ma2") };
    if (/Group|Preset/.test(cmd) && !/^Store/.test(cmd)) state.programmer = true;
    after(r); draw();
    return true;
  }
  function ask(cmd, question) {
    const dialog = h("dialog", { class: "ask" }, h("p", null, question.message),
      question.options.map(o => h("button", { type: "button", onclick: () => {
        const line = mode === "gap" ? lines[state.line] : null; // בשורה מוכנה גם התשובה לחלון היא חלק מהתרגיל
        dialog.remove();
        if (line?.choice && line.choice !== o) { miss({ what: "בחירה לא נכונה בחלון", detail: `בחרת ${o}, והנכון ${line.choice}` }); toast("לא זו. מה צריך להישאר מהקיו הקודם?", "bad"); return draw(); }
        if (run(cmd, o) && line) { state.line++; syncLines(); draw(); }
      } }, o)),
      h("button", { type: "button", onclick: () => dialog.remove() }, "ביטול"));
    root.append(dialog); dialog.showModal();
    return false;
  }
  // כל מה שמוריד כוכב נרשם כאן, והציון נספר מהרשימה: כך מסך הסיום תמיד יודע להגיד על מה ירד
  const lose = why => state.lost.push(why);
  const miss = why => { state.misses++; state.stuck = true; lose(why); }; // אחרי טעות, כפתור הספר נצבע
  const submit = () => { if (state.tokens.length) run(lineOf(state.tokens)); };
  const press = k => { state.tokens = push([...state.tokens], k); draw(); };
  const erase = () => { state.tokens = state.tokens.slice(0, -1); draw(); };
  function tapObject(word, id) {
    if (mode === "parts") return toast("במבחן הזה לא נוגעים בפנסים: מרכיבים שורה מהחלקים.");
    const tokens = [...state.tokens], r = tap(tokens, word, id, word === "Fixture" && session.show.programmer.selection.includes(id));
    if (r.run) run(r.run); else { state.tokens = tokens; draw(); }
  }
  const tapFixture = id => tapObject("Fixture", id);
  function tapPreset(id) { // כמו נגיעה ב-Pool: יש פנסים נבחרים? מחילים עליהם
    if (mode === "gap") return toast("כאן השורות מוכנות. משלימים את המילה החסרה למטה.");
    if (!state.tokens.length) return session.show.programmer.selection.length ? run(`At Preset ${id}`) : toast("קודם בוחרים פנסים או Group.");
    if (state.tokens.at(-1) !== "Preset") press("Preset"); state.tokens = [...state.tokens, id]; draw();
  }

  function check() {
    const diff = session.diff();
    if (!diff.length) { after({ advanced: session.advance() }); return draw(); }
    miss({ what: "לחצת \"בדוק\" לפני שהכול התאים", detail: diff.slice(0, 2).join(" · ") + (diff.length > 2 ? ` · ועוד ${diff.length - 2}` : "") });
    state.hint = state.misses < 2 ? { title: `עוד לא. ${diff.length === 1 ? "דבר אחד לא תואם" : `${diff.length} דברים לא תואמים`}.`, rows: [] } : { title: "מה עוד לא תואם:", rows: diff.slice(0, 6) };
    draw();
  }
  function showHint() { lose({ what: "פתחת רמז" }); state.more = false; state.hint = { title: "הפתרון לנקודה הזו:", rows: session.hint(), code: true }; draw(); }
  function restart() {
    session.restart(); lose({ what: "התחלת מהתחלה" });
    Object.assign(state, { tokens: [], last: null, line: 0, hint: null, draft: {}, target: false, more: false, stuck: false, peek: null, fid: null });
    draw();
  }
  /** טבלה ריקה, ודף הציוד פתוח. לא טעות, אז לא מוריד כוכב */
  function rebuild() {
    for (const fid of session.show.patch.ids()) act({ k: "remove", fid });
    Object.assign(state, { draft: {}, hint: null, more: false, kitOpen: true }); draw();
  }
  const reach = phase => { state.phase = phase; state.reached = Math.max(state.reached, flow.indexOf(phase)); };
  // שלב שיש בו על מה להסתכל נשאר על המסך עד "להמשיך". אחרת הערכים מתחלפים ונעלמים באותה שנייה
  function finishDoing() { document.querySelector(".toast")?.remove(); state.hint = null; reach(session.look || session.moving() ? "do" : flow[flow.indexOf("do") + 1]); }
  function score() { const n = state.lost.length; return n === 0 ? 3 : n === 1 ? 2 : 1; }
  const go = phase => { document.querySelector(".toast")?.remove(); state.peek = null; reach(phase); draw(); window.scrollTo(0, 0); };
  const forward1 = () => go(flow[flow.indexOf(state.phase) + 1]);
  const replay = () => { visits.delete(stage.id); newVisit(data, stage, null); playScreen({ root, data, stage, next, unit }); window.scrollTo(0, 0); };

  /* ---------- חצים: בין המסכים של השלב, ובין השלבים שנענו ביחידה ---------- */
  const seen = s => saved[s.id] || load().stages[s.id] || visits.has(s.id);
  const at = unit.stages.indexOf(stage), before = unit.stages.slice(0, at).reverse().find(seen), later = unit.stages.slice(at + 1).find(seen);
  const jump = (s, where) => { landing = where; location.hash = s.id; };
  function arrows() {
    const i = flow.indexOf(state.phase);
    return {
      back: i > 0 ? () => go(flow[i - 1]) : before ? () => jump(before, "end") : null,
      next: i < state.reached ? () => go(flow[i + 1]) : i === flow.length - 1 && later ? () => jump(later, "start") : null
    };
  }

  /* ---------- ציור ---------- */
  const header = () => {
    const { back, next: forward } = arrows(), i = flow.indexOf(state.phase);
    return h("header", { class: "top" },
      h("a", { href: "#", class: "iconbtn", "aria-label": "לכל השלבים" }, icon("home")),
      h("button", { type: "button", class: "iconbtn", "aria-label": "אחורה", disabled: !back, onclick: back }, icon("back")),
      h("div", null,
        !STAGE_NAMES && h("h1", null, "שלב ", h("bdi", null, stage.id)),
        h("small", null, STAGE_NAMES && h("bdi", null, stage.id), h("span", { class: "phases", role: "img", "aria-label": `מסך ${i + 1} מתוך ${flow.length}` }, flow.map((p, k) => h("i", { class: k === i ? "now" : k <= state.reached ? "past" : null })))),
        STAGE_NAMES && h("h1", null, inline(stage.title))),
      h("button", { type: "button", class: "iconbtn", "aria-label": "קדימה", disabled: !forward, onclick: forward }, icon("next")),
      h("button", { type: "button", class: "iconbtn" + (state.stuck ? " call" : ""), "aria-label": "הספר", onclick: () => openBook({ entry: main }) }, icon("book")));
  };

  const view = (show, look, extra) => stageView({ show, rig, look, ...extra });
  const about = (cp, caption) => cp.cue == null ? caption : `${caption}: Cue ${cp.cue}`;
  const goalView = (cp, caption) => h("figure", null, view(session.goal, cp.view || cp.look, { caption: about(cp, caption) }), h("figcaption", null, bidi(about(cp, caption))));
  const mine = cp => cp.view ? asLook(session.show.cueLook(cp.cue)) : session.show.look(session.now());
  const typeOf = fid => { const f = session.show.patch.get(fid) || session.goal.patch.get(fid); return f && data.lib.type(f.type); };
  const types = session.types.map(t => data.lib.type(t));

  /** הפנס שליד השאלה: מה שבחור עכשיו, ואם לא בחור כלום, האחרון שהיה בחור */
  function currentFixture() {
    if (isPatch) { const open = session.show.patch.get(state.draft.open); return fixtureBadge(open ? data.lib.type(open.type) : state.draft.picked ? data.lib.type(state.draft.type) : types[0]); } // ברירת המחדל של הטופס היא לא בחירה
    const sel = session.show.programmer.selection; if (sel.length) state.fid = sel.at(-1);
    const type = typeOf(state.fid ?? session.current?.fid ?? session.touched[0]); if (!type) return null;
    return fixtureBadge(type, sel.length ? new Set(sel.map(f => typeOf(f).id)).size - 1 : 0);
  }
  /** השאלה, ולידה הפנס שהיא עליו. בלי תמונה של ריג הפנס מופיע בגדול, למעלה */
  const asked = (text, type) => h("div", { class: "asked" }, h("div", null, text), type && fixtureBadge(type));

  function brief() {
    const final = session.checkpoints.at(-1), done = state.stars != null, locked = state.reached > 0, /* אחרי שהתחלת, הניחוש כבר לא משתנה */ needsGuess = !!stage.guess && state.guess == null && !locked;
    const mark = i => !done ? null : i === stage.answer ? "right" : i === state.guess ? "wrong" : null;
    return h("section", { class: "page" },
      h("div", { class: "brief" }, h("h2", null, "תדריך"), md(stage.brief), stage.rig && h("div", { class: "rigtext" }, h("h3", null, "הריג"), stage.rig.split("\n").map(l => h("p", null, bidi(l.replace(/\*\*/g, ""))))), stage.how && [h("h3", null, "איך"), md(stage.how)]),
      session.single ? types.length > 1 ? fixtureStrip(types) : types[0] && fixtureCard(types[0]) : final && goalView(final, "המטרה"),
      session.kit && h("div", { class: "kitbox" }, h("h2", null, "דף הציוד"), kitTable(session)),
      stage.guess && h("div", { class: "guess" }, h("h2", null, done ? "הניחוש" : "נחש קודם"), session.single ? md(stage.guess) : asked(md(stage.guess), stage.about ? typeOf(stage.about) : types[0]),
        h("div", { class: "options", role: "group" }, stage.options.map((o, i) => h("button", { type: "button", class: mark(i), disabled: locked, "aria-pressed": String(state.guess === i && !done), onclick: () => { state.guess = i; draw(); } }, inline(o), mark(i) && (mark(i) === "right" ? " ✓" : " ✗"))))),
      done ? h("button", { type: "button", class: "primary wide", onclick: replay }, "לשחק שוב")
        : h("button", { type: "button", class: "primary wide", disabled: needsGuess, onclick: forward1 }, needsGuess ? "קודם ניחוש" : state.reached ? "להמשיך" : "לביצוע"));
  }

  function task() {
    const cp = session.current, total = session.checkpoints.length;
    return h("div", { class: "task" }, currentFixture(),
      h("p", null, total > 1 && h("b", { dir: "ltr", class: "count" }, `${session.cp + 1}/${total}`), inline(cp.say)),
      h("div", { class: "tools" },
        h("button", { type: "button", onclick: check }, "בדוק"),
        h("button", { type: "button", onclick: showHint }, "רמז"),
        h("button", { type: "button", "aria-expanded": String(state.more), onclick: () => { state.more = !state.more; state.hint = null; draw(); } }, "עוד")),
      state.more && h("div", { class: "hint menu" },
        !isPatch && h("button", { type: "button", onclick: () => { state.target = !state.target; state.more = false; draw(); } }, state.target ? "לחזור לבמה שלי" : "להראות את המטרה"),
        session.kit && h("button", { type: "button", onclick: rebuild }, "למחוק הכול ולבנות מחדש"),
        h("button", { type: "button", onclick: restart }, "להתחיל מהתחלה")),
      state.hint && h("div", { class: "hint", role: "status" },
        h("button", { type: "button", class: "iconbtn", "aria-label": "לסגור", onclick: () => { state.hint = null; draw(); } }, icon("close")),
        h("b", null, state.hint.title), state.hint.rows.map(r => state.hint.code && !/[א-ת]/.test(r) ? h("code", { dir: "ltr" }, r) : h("span", null, bidi(r))),
        readMore(main)));
  }

  function windowPane() {
    const tabs = isPatch ? ["Patch", "DMX", "Sheet"] : late ? ["Sheet", "Groups", "Presets", "Cues", "DMX"] : ["Sheet", "Groups", "Patch", "DMX"];
    const show = session.show, t = session.now();
    const body = {
      Sheet: () => sheetWindow({ show, t, onTap: tapFixture }),
      Groups: () => groupsWindow({ show, onTap: id => tapObject("Group", id), onMaster: (id, value) => { act({ k: "master", id, value }); draw(); } }),
      Presets: () => presetsWindow({ show, onTap: tapPreset }),
      Cues: () => cuesWindow({ show, peek: state.peek, onPeek: id => { state.peek = state.peek === id ? null : id; state.target = false; draw(); }, onFader: (id, value) => { act({ k: "fader", id, value }); draw(); } }),
      DMX: () => dmxWindow({ show, t }),
      Patch: () => patchWindow({ session, editable: isPatch, draft: state.draft, redraw: draw, act, edit })
    }[state.tab]();
    return h("div", { class: "window" },
      h("div", { class: "tabs", role: "tablist", dir: "ltr" }, tabs.map(t => h("button", { type: "button", role: "tab", "aria-selected": String(t === state.tab), onclick: () => { state.tab = t; draw(); } }, t)), help({ Patch: "patch", DMX: "dmxwin", Sheet: "sheet", Groups: "group", Presets: "preset", Cues: "cue" }[state.tab])),
      h("div", { class: "winbody" }, h("div", { inert: session.done && state.tab !== "Cues" }, body)));
  }

  function controls() {
    if (isPatch) return null;
    const cmd = h("div", { class: "cmdrow", dir: "ltr" },
      h("div", { class: "cmd", "aria-live": "polite" },
        h("output", null, state.tokens.length ? lineOf(state.tokens) : state.last ? h("span", { class: "done" }, state.last.ma3) : h("span", { class: "done" }, "Command line")),
        state.last && !stage.block.ma3 && h("small", null, `MA2: ${state.last.ma2}`), help("keys")),
      lineKeys({ erase, submit }));
    if (mode === "parts") return h("div", { class: "controls" }, cmd, partsPanel({ parts: partsOf(lines.filter(l => l.cmd).map(l => l.cmd)), press }));
    if (mode === "gap") return h("div", { class: "controls" }, cmd, gapPanel({
      lines, at: state.line, gap: stage.gap, near: late,
      pick: w => { if (w !== stage.gap) { miss({ what: "מילה לא נכונה", detail: `בחרת ${w}, והנכונה ${stage.gap}` }); draw(); return toast("לא זו. מה השורה הזו צריכה לעשות?", "bad"); } runLine(); },
      runLine
    }));
    return h("div", { class: "controls" }, cmd,
      mode === "words" ? wordsPanel({ press }) : encoder({ show: session.show, t: session.now(), attr: state.attr, run, choose: a => { state.attr = a; if (a !== "Dimmer" && !state.tokens.length) state.tokens = [`Attribute "${a}"`]; else if (a === "Dimmer" && state.tokens[0]?.startsWith("Attribute")) state.tokens = []; draw(); } }),
      keypad({ press, run }));
  }
  function runLine() {
    const l = lines[state.line]; if (!l?.cmd) return;
    state.line++;
    if (!run(l.cmd)) state.line--; // אם נפתח חלון, השורה תסומן אחרי התשובה
    draw();
  }

  /** הבמה: מה שקורה עכשיו, או המטרה, או הצצה לקיו מהרשימה */
  function stagebox(onTap) {
    const cp = session.current, target = state.target && cp && !isPatch, [seq, no] = state.peek ? state.peek.split(":").map(Number) : [], tag = target ? about(cp, "המטרה") : state.peek ? `Cue ${no}, הצצה` : null;
    return h("div", { class: "stagebox" + (tag ? " target" : ""), "data-live": tag ? null : "" },
      target ? view(session.goal, cp.view || cp.look, { caption: "המטרה" }) : state.peek ? view(session.show, asLook(session.show.cueLook(no, seq)), { caption: tag }) : view(session.show, session.show.look(session.now()), { selected: session.show.programmer.selection, onTap }),
      tag && h("span", { class: "tag" }, bidi(tag)));
  }
  /** כל עוד קיו עובר, הבמה והמספרים זזים איתו */
  function animate() {
    cancelAnimationFrame(frame); let last = 0;
    const step = now => {
      if (!root.isConnected || root.dataset.stage !== stage.id || state.phase !== "do") return;
      const running = session.moving();
      if (!held && (now - last > 45 || !running)) {
        last = now; const live = root.querySelector(".stagebox[data-live]"), body = ["Sheet", "DMX"].includes(state.tab) && root.querySelector(".winbody");
        live?.replaceWith(stagebox(session.done || isPatch ? null : tapFixture));
        if (body) { const top = body.scrollTop; body.replaceWith(windowPane().querySelector(".winbody")); root.querySelector(".winbody").scrollTop = top; }
        if (!running) return;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  function doing() {
    // סיימת ויש על מה להסתכל, או שחזרת לביצוע: רק לראות
    if (session.done) return h("section", { class: "do" + (isPatch ? " patching" : "") },
      stagebox(null),
      h("div", { class: "task" }, currentFixture(), session.look ? h("p", null, h("b", { class: "passed" }, "✓ עבר. "), inline(session.look)) : h("p", null, state.solved ? "זה הפתרון." : "זה מה שעשית. כבר עברת את הביצוע.")), windowPane(),
      h("div", { class: "controls" }, h("button", { type: "button", class: "primary wide", onclick: forward1 }, "להמשיך")));
    return h("section", { class: "do" + (isPatch ? " patching" : "") },
      stagebox(isPatch ? null : tapFixture),
      task(), session.kit && kitPanel(session, !!state.kitOpen, () => { state.kitOpen = !state.kitOpen; draw(); }), windowPane(), controls());
  }

  function quiz() {
    const all = session.quiz.every((q, i) => state.quiz[i] === q.answer);
    return h("section", { class: "page" }, h("h2", null, "מהדף של הפנס"),
      session.quiz.map((q, i) => { const fresh = !i || session.quiz[i - 1].type !== q.type || session.quiz[i - 1].mode !== q.mode, wrong = state.quiz[i] != null && state.quiz[i] !== q.answer; return h("div", { class: "guess" }, fresh && fixtureCard(data.lib.type(q.type)), h("p", null, bidi(q.q)),
        fresh && fixturePage(q.type, q.mode),
        h("div", { class: "options", dir: "ltr" }, q.options.map((o, j) => h("button", {
          type: "button", class: state.quiz[i] === j ? (j === q.answer ? "right" : "wrong") : null, disabled: state.quiz[i] === q.answer,
          onclick: () => { if (j !== q.answer) miss({ what: "תשובה לא נכונה על הדף של הפנס", detail: `${q.q} ענית ${o}, והנכון ${q.options[q.answer]}` }); state.quiz[i] = j; draw(); }
        }, o, state.quiz[i] === j && (j === q.answer ? " ✓" : " ✗")))),
        wrong && h("p", { class: "error" }, "לא זה. פותחים את הדף, ומחפשים את הערוץ בטבלה.")); }),
      h("button", { type: "button", class: "primary wide", disabled: !all, onclick: forward1 }, "להשוואה"));
  }

  function compare() {
    const final = session.checkpoints.at(-1), show = session.show, missed = stage.guess && state.guess != null && state.guess !== stage.answer;
    return h("section", { class: "page" },
      h("h2", { class: "passed" }, "✓ עבר"),
      final && !isPatch && (state.solved ? goalView(final, "הפתרון") : h("div", { class: "pair" }, goalView(final, "המטרה"), h("figure", null, view(show, mine(final), { caption: "שלך" }), h("figcaption", null, bidi(about(final, "שלך")))))),
      final && isPatch && h("div", { class: "scroll" }, h("table", { dir: "ltr" },
        h("tr", null, ["Fixture", "Type", "Mode", "Address"].map(t => h("th", null, t))),
        show.patch.ids().map(fid => { const f = show.patch.get(fid); return h("tr", null, [fid, fullName(data.lib.type(f.type)), f.mode, addr(f.universe, f.address)].map(v => h("td", null, String(v)))); }))),
      stage.guess && h("div", { class: "guess" }, h("p", null, state.guess === stage.answer ? "ניחשת נכון: " : "התשובה: ", h("b", null, inline(stage.options[stage.answer]))),
        missed && [h("p", { class: "muted" }, "ניחשת: ", inline(stage.options[state.guess])), readMore(main)]),
      h("button", { type: "button", class: "primary wide", onclick: () => { if (state.stars == null) { state.stars = score(); save(stage.id, state.stars, state.programmer, state.guess, state.lost); } state.stuck = false; forward1(); } }, "להסבר"));
  }

  /** על מה ירדו הכוכבים. בשלב שנשמר לפני שהתחלנו לרשום את זה, אומרים שלא נשמר */
  function lostStars() {
    if (state.stars === 3) return null;
    const shown = state.lost.slice(0, 5), rest = state.lost.length - shown.length;
    return h("div", { class: "guess lost" }, h("h2", null, state.stars === 2 ? "על מה ירד כוכב" : "על מה ירדו שני כוכבים"),
      shown.length ? h("ul", null, shown.map(l => h("li", null, h("b", null, l.what), l.cmd && [": ", h("code", { dir: "ltr" }, l.cmd)], l.detail && h("span", null, bidi(l.detail)))), rest > 0 && h("li", null, `ועוד ${rest}`))
        : h("p", null, "שיחקת את השלב לפני שהאפליקציה התחילה לשמור את זה. מהפעם הבאה זה יופיע כאן."),
      h("p", { class: "muted" }, "שלושה כוכבים: בלי טעות, בלי רמז ובלי להתחיל מהתחלה. דבר אחד כזה מוריד כוכב, ושניים או יותר מורידים שניים. הניחוש לא נספר."));
  }

  function explain() {
    const ma2 = isPatch || stage.block.ma3 ? [] : lines.filter(l => l.cmd).map(l => format(parse(l.cmd, "ma3"), "ma2"));
    return h("section", { class: "page" },
      h("p", { class: "score" }, stars(state.stars), state.programmer && h("span", null, "• נקודת מתכנת: Group")), lostStars(),
      h("h2", null, "ההסבר"), md(stage.explain),
      h("h2", null, "למה"), md(stage.why),
      h("div", { class: "reads" }, stage.book.map(readMore)),
      stage.ma2 && h("p", null, "ב-MA2: ", inline(stage.ma2)),
      ma2.length > 0 && h("details", null, h("summary", null, "ב-MA2"), h("pre", { dir: "ltr" }, [...new Set(ma2)].join("\n"))),
      next ? h("a", { class: "primary wide", href: `#${next}`, onclick: () => { landing = "start"; } }, `לשלב ${next}`) : h("a", { class: "primary wide", href: "#" }, "סיימת את כל השלבים"),
      h("button", { type: "button", class: "wide", onclick: replay }, "שוב"));
  }

  function draw() {
    if (!root.isConnected || root.dataset.stage !== stage.id) return;
    // ציור מחדש לא מקפיץ את הגלילה בתוך החלון
    const scroll = root.querySelector(".winbody")?.scrollTop, tab = root.dataset.tab, dialog = root.querySelector("dialog");
    root.replaceChildren(header(), { brief, do: doing, quiz, compare, explain }[state.phase](), ...(dialog ? [dialog] : []));
    root.dataset.tab = state.tab; root.dataset.phase = state.phase;
    const body = root.querySelector(".winbody"); if (body && scroll && tab === state.tab) body.scrollTop = scroll;
    if (state.phase === "do" && session.moving()) animate();
    const now = root.querySelector(".script .now"); if (now) now.parentElement.scrollTop = now.offsetTop - now.parentElement.offsetTop - 24;
  }

  root.dataset.stage = stage.id;
  draw();
}
