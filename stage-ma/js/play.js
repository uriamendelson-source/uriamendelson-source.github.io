// מסך של שלב: תדריך → ניחוש → ביצוע → השוואה → הסבר.
import { h, md, inline, toast, bidi } from "./dom.js";
import { Session } from "./session.js";
import { stageView } from "./stageview.js";
import { sheetWindow, groupsWindow, dmxWindow } from "./windows.js";
import { patchWindow } from "./patchwin.js";
import { keypad, encoder, gapPanel, partsPanel, partsOf, lineKeys, push, lineOf, tap } from "./keypad.js";
import { parse } from "./parser.js";
import { format } from "./format.js";
import { addr } from "./patch.js";
import { save } from "./store.js";

const stars = n => h("span", { class: "stars", role: "img", "aria-label": `${n} מתוך 3 כוכבים` }, [1, 2, 3].map(i => h("i", { class: i <= n ? "on" : null }, "★")));

export function playScreen({ root, data, stage, next }) {
  const session = new Session(data.lib, data.rigs, stage), rig = data.rigs.rigs[0];
  const isPatch = session.isPatch;
  const lines = session.checkpoints.flatMap(c => c.acts).map(a => ({ ...a, text: a.cmd || `Group ${a.id} Master ${a.value}%` }));
  const mode = stage.gap ? "gap" : stage.how ? "parts" : "keys";
  const unit = +stage.id.split(".")[0];
  const state = {
    phase: "brief", guess: null, tab: isPatch ? "Patch" : unit === 0 ? "DMX" : unit === 3 ? "Groups" : "Sheet",
    tokens: [], attr: "Dimmer", last: null, target: false, misses: 0, hints: 0, line: 0, quiz: {}, hint: null, programmer: false, draft: {}
  };

  /* ---------- פעולות ---------- */
  function after(r) {
    if (r.advanced > 0) {
      state.hint = null; state.target = false;
      if (session.done) return finishDoing();
      toast("✓ עבר. יש עוד שלב.", "good");
    }
    syncLines();
  }
  function syncLines() { // שורות "ביד" (פיידר) מסומנות לבד כשהמצב מתאים
    while (lines[state.line]?.k === "master" && session.show.groups.get(lines[state.line].id)?.master === lines[state.line].value) state.line++;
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
    const r = session.exec(cmd, choice);
    if (r.ask) return ask(cmd, r.ask);
    if (!r.ok) { state.misses++; toast(r.message, "bad"); draw(); return false; }
    state.tokens = [];
    state.last = { ma3: r.command, ma2: format(r.ast, "ma2") };
    if (/Group|Preset/.test(cmd) && !/^Store/.test(cmd)) state.programmer = true;
    after(r); draw();
    return true;
  }
  function ask(cmd, question) {
    const dialog = h("dialog", { class: "ask" }, h("p", null, question.message),
      question.options.map(o => h("button", { type: "button", onclick: () => { dialog.remove(); run(cmd, o); } }, o)),
      h("button", { type: "button", onclick: () => dialog.remove() }, "ביטול"));
    root.append(dialog); dialog.showModal();
    return false;
  }
  const submit = () => { if (state.tokens.length) run(lineOf(state.tokens)); };
  const press = k => { state.tokens = push([...state.tokens], k); draw(); };
  const erase = () => { state.tokens = state.tokens.slice(0, -1); draw(); };
  function tapObject(word, id) {
    if (mode === "parts") return toast("במבחן הזה לא נוגעים בפנסים: מרכיבים שורה מהחלקים.");
    const tokens = [...state.tokens], r = tap(tokens, word, id, word === "Fixture" && session.show.programmer.selection.includes(id));
    if (r.run) run(r.run); else { state.tokens = tokens; draw(); }
  }
  const tapFixture = id => tapObject("Fixture", id);

  function check() {
    const diff = session.diff();
    if (!diff.length) { after({ advanced: session.advance() }); return draw(); }
    state.misses++;
    state.hint = state.misses < 2 ? { title: `עוד לא. ${diff.length === 1 ? "דבר אחד לא תואם" : `${diff.length} דברים לא תואמים`}.`, rows: [] } : { title: "מה עוד לא תואם:", rows: diff.slice(0, 6) };
    draw();
  }
  function showHint() { state.hints++; state.hint = { title: "הפתרון לנקודה הזו:", rows: session.hint(), code: true }; draw(); }
  function restart() {
    session.restart(); session.resets++;
    Object.assign(state, { tokens: [], last: null, line: 0, hint: null, draft: {}, target: false });
    draw();
  }
  function finishDoing() { document.querySelector(".toast")?.remove(); state.phase = session.quiz.length ? "quiz" : "compare"; }
  function score() { const n = state.misses + state.hints + session.resets; return n === 0 ? 3 : n === 1 ? 2 : 1; }
  const go = phase => { document.querySelector(".toast")?.remove(); state.phase = phase; draw(); window.scrollTo(0, 0); };

  /* ---------- ציור ---------- */
  const header = () => h("header", { class: "top" },
    h("a", { href: "#", class: "back", "aria-label": "לכל השלבים" }, "‹ שלבים"),
    h("div", null, h("small", null, `${stage.id} · ${stage.type}`), h("h1", null, inline(stage.title))),
    h("ol", { class: "phases", "aria-label": "התקדמות בשלב" }, ["brief", "do", "compare", "explain"].map((p, i, all) => {
      const at = all.indexOf(state.phase === "quiz" ? "compare" : state.phase);
      return h("li", { class: i < at ? "past" : i === at ? "now" : null });
    })));

  const view = (show, look, extra) => stageView({ show, rig, look, ...extra });
  const goalView = (cp, caption) => h("figure", null, view(session.goal, cp.look, { caption }), h("figcaption", null, caption));

  function brief() {
    const final = session.checkpoints.at(-1), needsGuess = !!stage.guess && state.guess == null;
    return h("section", { class: "page" },
      h("div", { class: "brief" }, h("h2", null, "תדריך"), md(stage.brief), stage.how && [h("h3", null, "איך"), md(stage.how)]),
      !isPatch && final && goalView(final, "המטרה"),
      stage.guess && h("div", { class: "guess" }, h("h2", null, "נחש קודם"), md(stage.guess),
        h("div", { class: "options", role: "group" }, stage.options.map((o, i) => h("button", { type: "button", "aria-pressed": String(state.guess === i), onclick: () => { state.guess = i; draw(); } }, inline(o))))),
      h("button", { type: "button", class: "primary wide", disabled: needsGuess, onclick: () => go(final ? "do" : "quiz") }, needsGuess ? "קודם ניחוש" : "לביצוע"));
  }

  function task() {
    const cp = session.current, total = session.checkpoints.length;
    return h("div", { class: "task" },
      h("p", null, total > 1 && h("b", { dir: "ltr", class: "count" }, `${session.cp + 1}/${total}`), inline(cp?.say || stage.brief.split("\n")[0])),
      h("div", { class: "tools" },
        h("button", { type: "button", onclick: check }, "בדוק"),
        h("button", { type: "button", onclick: showHint }, "רמז"),
        h("button", { type: "button", onclick: restart }, "מהתחלה"),
        h("button", { type: "button", onclick: () => go("brief") }, "תדריך"),
        !isPatch && h("button", { type: "button", "aria-pressed": String(state.target), onclick: () => { state.target = !state.target; draw(); } }, "מטרה")),
      state.hint && h("button", { type: "button", class: "hint", "aria-label": "לסגור את הרמז", onclick: () => { state.hint = null; draw(); } },
        h("b", null, state.hint.title), state.hint.rows.map(r => state.hint.code ? h("code", { dir: "ltr" }, r) : h("span", null, bidi(r)))));
  }

  function windowPane() {
    const tabs = isPatch ? ["Patch", "DMX", "Sheet"] : ["Sheet", "Groups", "Patch", "DMX"];
    const show = session.show;
    const body = {
      Sheet: () => sheetWindow({ show, onTap: tapFixture }),
      Groups: () => groupsWindow({ show, onTap: id => tapObject("Group", id), onMaster: (id, value) => { act({ k: "master", id, value }); draw(); } }),
      DMX: () => dmxWindow({ show }),
      Patch: () => patchWindow({ session, editable: isPatch, draft: state.draft, redraw: draw, act, edit })
    }[state.tab]();
    return h("div", { class: "window" },
      h("div", { class: "tabs", role: "tablist", dir: "ltr" }, tabs.map(t => h("button", { type: "button", role: "tab", "aria-selected": String(t === state.tab), onclick: () => { state.tab = t; draw(); } }, t))),
      h("div", { class: "winbody" }, body));
  }

  function controls() {
    if (isPatch) return null;
    const cmd = h("div", { class: "cmdrow", dir: "ltr" },
      h("div", { class: "cmd", "aria-live": "polite" },
        h("output", null, state.tokens.length ? lineOf(state.tokens) : state.last ? h("span", { class: "done" }, state.last.ma3) : h("span", { class: "done" }, "Command line")),
        state.last && h("small", null, `MA2: ${state.last.ma2}`)),
      lineKeys({ erase, submit }));
    if (mode === "parts") return h("div", { class: "controls" }, cmd, partsPanel({ parts: partsOf(lines.filter(l => l.cmd).map(l => l.cmd)), press }));
    if (mode === "gap") return h("div", { class: "controls" }, cmd, gapPanel({
      lines, at: state.line, gap: stage.gap,
      pick: w => { if (w !== stage.gap) { state.misses++; return toast("לא זו. מה השורה הזו צריכה לעשות?", "bad"); } runLine(); },
      runLine
    }));
    return h("div", { class: "controls" }, cmd,
      encoder({ show: session.show, attr: state.attr, run, choose: a => { state.attr = a; if (a !== "Dimmer" && !state.tokens.length) state.tokens = [`Attribute "${a}"`]; else if (a === "Dimmer" && state.tokens[0]?.startsWith("Attribute")) state.tokens = []; draw(); } }),
      keypad({ press, run }));
  }
  function runLine() {
    const l = lines[state.line]; if (!l?.cmd) return;
    state.line++;
    if (!run(l.cmd, l.choice)) state.line--;
    draw();
  }

  function doing() {
    const cp = session.current;
    const showingTarget = state.target && cp && !isPatch;
    return h("section", { class: "do" + (isPatch ? " patching" : "") },
      h("div", { class: "stagebox" + (showingTarget ? " target" : "") },
        showingTarget ? view(session.goal, cp.look, { caption: "המטרה" }) : view(session.show, session.show.look(0), { selected: session.show.programmer.selection, onTap: isPatch ? null : tapFixture }),
        showingTarget && h("span", { class: "tag" }, "המטרה")),
      task(), windowPane(), controls());
  }

  function quiz() {
    const all = session.quiz.every((q, i) => state.quiz[i] === q.answer);
    return h("section", { class: "page" }, h("h2", null, "מהספר"),
      session.quiz.map((q, i) => h("div", { class: "guess" }, h("p", null, q.q),
        h("div", { class: "options", dir: "ltr" }, q.options.map((o, j) => h("button", {
          type: "button", class: state.quiz[i] === j ? (j === q.answer ? "right" : "wrong") : null, disabled: state.quiz[i] === q.answer,
          onclick: () => { if (j !== q.answer) state.misses++; state.quiz[i] = j; draw(); }
        }, o, state.quiz[i] === j && (j === q.answer ? " ✓" : " ✗")))))),
      h("button", { type: "button", class: "primary wide", disabled: !all, onclick: () => go("compare") }, "להשוואה"));
  }

  function compare() {
    const final = session.checkpoints.at(-1), show = session.show;
    return h("section", { class: "page" },
      h("h2", { class: "passed" }, "✓ עבר"),
      final && !isPatch && h("div", { class: "pair" }, goalView(final, "המטרה"), h("figure", null, view(show, show.look(0), { caption: "שלך" }), h("figcaption", null, "שלך"))),
      final && isPatch && h("div", { class: "scroll" }, h("table", { dir: "ltr" },
        h("tr", null, ["Fixture", "Type", "Mode", "Address"].map(t => h("th", null, t))),
        show.patch.ids().map(fid => { const f = show.patch.get(fid); return h("tr", null, [fid, data.lib.type(f.type).model, f.mode, addr(f.universe, f.address)].map(v => h("td", null, String(v)))); }))),
      stage.guess && h("div", { class: "guess" }, h("p", null, state.guess === stage.answer ? "ניחשת נכון: " : "התשובה: ", h("b", null, inline(stage.options[stage.answer]))),
        state.guess !== stage.answer && state.guess != null && h("p", { class: "muted" }, "ניחשת: ", inline(stage.options[state.guess]))),
      h("button", { type: "button", class: "primary wide", onclick: () => { save(stage.id, score(), state.programmer); go("explain"); } }, "להסבר"));
  }

  function explain() {
    const ma2 = isPatch ? [] : lines.filter(l => l.cmd).map(l => format(parse(l.cmd, "ma3"), "ma2"));
    return h("section", { class: "page" },
      h("p", { class: "score" }, stars(score()), state.programmer && h("span", null, "• נקודת מתכנת: Group")),
      h("h2", null, "ההסבר"), md(stage.explain),
      h("h2", null, "למה"), md(stage.why),
      ma2.length > 0 && h("details", null, h("summary", null, "ב-MA2"), h("pre", { dir: "ltr" }, [...new Set(ma2)].join("\n"))),
      next ? h("a", { class: "primary wide", href: `#${next}` }, `לשלב ${next}`) : h("a", { class: "primary wide", href: "#" }, "סיימת את יחידות 0–3"),
      h("button", { type: "button", class: "wide", onclick: () => { restart(); Object.assign(state, { guess: null, misses: 0, hints: 0, quiz: {}, programmer: false }); session.resets = 0; go("brief"); } }, "שוב"));
  }

  function draw() {
    if (!root.isConnected || root.dataset.stage !== stage.id) return;
    // ציור מחדש לא מקפיץ את הגלילה בתוך החלון
    const scroll = root.querySelector(".winbody")?.scrollTop, tab = root.dataset.tab, dialog = root.querySelector("dialog");
    root.replaceChildren(header(), { brief, do: doing, quiz, compare, explain }[state.phase](), ...(dialog ? [dialog] : []));
    root.dataset.tab = state.tab; root.dataset.phase = state.phase;
    const body = root.querySelector(".winbody"); if (body && scroll && tab === state.tab) body.scrollTop = scroll;
    const now = root.querySelector(".script .now"); if (now) now.parentElement.scrollTop = now.offsetTop - now.parentElement.offsetTop - 24;
  }

  root.dataset.stage = stage.id;
  draw();
}
