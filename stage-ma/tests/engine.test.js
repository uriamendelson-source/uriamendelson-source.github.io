// בדיקות המנוע. רצות בדפדפן (?test=1) וב-node (tests/run.mjs). כל בדיקה מתחילה ממופע נקי.
import { FixtureLibrary, toDmx, FEATURE_GROUPS } from "../js/fixtures.js";
import { Patch } from "../js/patch.js";
import { Show, compareLooks } from "../js/show.js";
import { parse } from "../js/parser.js";
import { format } from "../js/format.js";
import { FREE } from "../js/parser.js";
import { changed, snapshot } from "../js/changed.js";
import { spotOf } from "../js/spot.js";

const eq = (got, want, what = "") => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g !== w) throw new Error(`${what} רציתי ${w}, קיבלתי ${g}`); };
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export function runTests({ fixtures, rigs }) {
  const lib = new FixtureLibrary(fixtures), rig = id => rigs.rigs.find(r => r.id === id), results = [];
  const test = (name, fn) => { try { fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, error: e.message }); } };
  const farm = (dialect = "ma3") => { const s = new Show(lib, { dialect }); eq(s.patch.loadRig(rig("farm")), [], "ריג החווה"); return s; };
  // מריץ שורות ודורש שכולן יצליחו. [שורה, אפשרויות] כשצריך זמן או תשובה
  const run = (s, ...lines) => lines.map(l => { const [cmd, o] = Array.isArray(l) ? l : [l], r = s.exec(cmd, o); if (!r.ok) throw new Error(`${cmd}: ${r.error?.message || r.ask.message}`); return r.did; });
  const refuses = (s, cmd, code) => eq(s.exec(cmd).error?.code, code, cmd);
  const dim = (s, fid, t = 0) => s.look(t)[fid].Dimmer.v;

  /* ---------- נתונים ---------- */
  test("ספרייה: כל Mode נטען, וכל ערוץ fine יושב ליד הראשי", () => {
    for (const f of fixtures.fixtures) for (const m of f.modes) for (const a of lib.mode(f.id, m.name).attrs) if (a.fine != null) eq(a.fine, a.coarse + 1, `${f.id} ${m.name} ${a.attr}`);
  });
  test("ספרייה: לכל פנס רמת אימות, ושמונת פנסי החווה מסומנים 'לא נבדק בשטח'", () => {
    for (const f of fixtures.fixtures) if (!fixtures.levels[f.verified]) throw new Error(f.id);
    const ours = fixtures.fixtures.filter(f => f.farm); eq(ours.length, 8);
    for (const f of ours) if (f.fieldChecked !== false || !f.note.includes("לא נבדק בשטח")) throw new Error(f.id);
  });
  test("ספרייה: טווחי הערכים בתוך 0 עד 255 ולפי הסדר", () => {
    for (const f of fixtures.fixtures) for (const m of f.modes) for (const c of m.channels) {
      let last = -1;
      for (const [a, b] of c.ranges || []) { if (a <= last || b < a || b > 255) throw new Error(`${f.id} ${m.name} ${c.attr}: ${a}-${b}`); last = b; }
    }
  });
  test("ריגים: שמונה, כולם נכנסים ל-Patch בלי חפיפה", () => {
    eq(rigs.rigs.length, 8);
    for (const r of rigs.rigs) { const p = new Patch(lib); eq(p.loadRig(r), [], r.id); eq(p.check(), [], r.id); }
  });
  test("ריגים: מספר הפנסים והערוצים כמו במסמך המקורות", () => {
    const want = { "show-small": [10, 84], "show-band": [40, 684], "floor-small": [12, 172], "floor-mid": [30, 548], "decor-hall": [29, 157], "decor-stone": [30, 190] };
    for (const id in want) { const p = new Patch(lib); p.loadRig(rig(id)); eq([p.fixtures.size, p.ids().reduce((n, f) => n + p.mode(p.get(f)).footprint, 0)], want[id], id); }
  });
  test("ריגים: שניים לכל עולם, וכל קבוצה מוצעת היא פקודה תקינה", () => {
    for (const w in rigs.worlds) eq(rigs.rigs.filter(r => r.world === w).length, 2, w);
    for (const r of rigs.rigs) for (const [name, sel] of r.groups || []) { const s = new Show(lib); s.patch.loadRig(r); run(s, "Fixture " + sel, `Store Group "${name}"`); }
  });

  /* ---------- Patch ---------- */
  const par = (fid, address, extra) => ({ fid, type: "farm-cl54", mode: "8ch", universe: 1, address, ...extra });
  const patched = (...list) => { const p = new Patch(lib); for (const f of list) eq(p.add(f).ok, true, `Fixture ${f.fid}`); return p; };
  test("Patch: חפיפה נתפסת, עם הפנס והערוצים המדויקים", () => {
    const p = patched(par(1, 1)), r = p.add(par(2, 6));
    eq([r.ok, p.fixtures.size], [false, 1]); eq(r.problems.map(x => [x.code, x.fid, x.from, x.to]), [["overlap", 1, 6, 8]]);
  });
  test("Patch: כתובת צמודה היא לא חפיפה, ו-Universe אחר לא מתנגש", () => patched(par(1, 1), par(2, 9), par(3, 1, { universe: 2 })));
  test("Patch: 505 היא האחרונה ל-8 ערוצים, ו-506 יוצאת מה-Universe", () => { patched(par(1, 505)); eq(new Patch(lib).add(par(1, 506)).problems[0].code, "past-end"); });
  test("Patch: מספר Fixture כפול נדחה גם עם force", () => { const p = patched(par(1, 1)); eq(p.add(par(1, 100), { force: true }).ok, false); eq(p.get(1).address, 1); });
  test("Patch: force מכניס חפיפה, ו-check מוצא אותה פעם אחת", () => { const p = patched(par(1, 1)); p.add(par(2, 5), { force: true }); eq(p.check().map(x => [x.at, x.fid]), [[1, 2]]); });
  test("Patch: הכתובת הפנויה הראשונה מדלגת על חור קטן מדי", () => { const p = patched(par(1, 1), par(2, 13)); eq([p.firstFree(1, 8), p.firstFree(1, 4)], [21, 9]); });

  /* ---------- מפענח ---------- */
  const terms = c => parse(c).terms.map(t => [t.op, t.obj, t.from, t.to]);
  test("מפענח: Fixture, Group, Thru, + ו-מינוס", () => {
    eq(terms("Fixture 101 Thru 106"), [["+", "Fixture", 101, 106]]);
    eq(terms("Fixture 101 + 103 + 105"), [["+", "Fixture", 101, 101], ["+", "Fixture", 103, 103], ["+", "Fixture", 105, 105]]);
    eq(terms("Group 5 - Fixture 2"), [["+", "Group", 5, 5], ["-", "Fixture", 2, 2]]);
    eq(terms("Fixture Thru"), [["+", "Fixture", null, null]]); eq(terms("101"), [["+", "Fixture", 101, 101]]);
  });
  test("מפענח: At - 10 יחסי, At -10 מוחלט", () => {
    eq(parse("At - 10").value, { kind: "rel", by: -10 }); eq(parse("At -10").value, { kind: "abs", values: [-10] }); eq(parse("At + 5").value, { kind: "rel", by: 5 });
  });
  test("מפענח: קיצורים מהמדריך, ואותיות קטנות", () => { eq(parse("f 1 t 6 a 50"), parse("Fixture 1 Thru 6 At 50")); eq(parse("F 1 At Full", "ma2").value.values, ["full"]); });
  test("מפענח: זמן של קיו ו-Go נכתבים אחרת בכל שפה", () => {
    eq(parse("Store Cue 3 CueFade 7/11").fade, { in: 7, out: 11 }); eq(parse("Store Cue 3 Fade 4 Delay 1", "ma2").fade, 4);
    for (const [c, d] of [["Store Cue 3 Fade 4", "ma3"], ["Store Cue 3 CueFade 4", "ma2"], ["Go+", "ma2"]]) eq(new Show(lib, { dialect: d }).exec(c).error.code, "dialect", c);
  });
  test("מפענח: מה שנכתב חוזר לאותו עץ, בשתי השפות", () => {
    const lines = ["Fixture 101 Thru 106 - 103", "+ Fixture 5 Thru 7", "Group 1 + 3 At 70", "Fixture 1 Thru 10 Full", "Attribute \"Pan\" At -30 Thru 30", "Attribute \"Pan\" At Full", "At - 10", "At Preset 4.1", "At 50 Fade 2 Delay 1", "Fade 2", "Clear", "ClearAll",
      "Store Cue 3 \"כניסה\" /Merge /CueOnly", "Store Group 1 \"Bambi\"", "Store Preset 4.1", "Store Cue", "Store Sequence 5 Cue 2", "Go", "Go Executor 101", "Goto Cue 3 Fade 4", "Goto Cue 10 Executor 201 Fade 2", "Off Sequence 1", "Off Fixture 2 + 4",
      "Release", "Release Attribute \"Pan\"", "Release Fixture 1", "Block Cue 3", "Cue 3", "Preset 4.1", "Executor 101", "Select Sequence 2", "Fixture Thru", "Fixture 5 Thru", "Group \"Bambi\""];
    for (const d of ["ma3", "ma2"]) for (const l of lines) { const a = parse(l, d); eq(parse(format(a, d), d), a, `${d} ${l}`); }
    eq(parse(format(parse("Store Cue 3 CueFade 7/11"))).fade, { in: 7, out: 11 });
  });
  test("מפענח: אותה פקודה בשפה השנייה", () => { eq(format(parse("Store Cue 3 CueFade 4"), "ma2"), "Store Cue 3 Fade 4"); eq(format(parse("Go+ Executor 1"), "ma2"), "Go Executor 1"); eq(format(parse("Go")), "Go+"); });
  test("שגיאות: כל אחת עם קוד משלה, ושום דבר לא משתנה", () => {
    const s = farm(); run(s, "Fixture 101"); const before = JSON.stringify(s.programmer);
    const bad = { "": "empty", "Fixtur 1": "unknown-word", "Fixture": "expected", "Fixture 999": "no-fixture", "Fixture 101 At": "expected", "Store 3": "expected", "Store Preset 9.1": "preset-type", "Store Preset 4": "preset-id", "Store Preset 4.1": "no-values", "At Preset 4.9": "no-preset",
      "Fixture 101 At 50 50": "trailing", "Goto Cue 7": "no-cue", "Go+": "empty-sequence", "Group 8": "no-group", "Attribute \"Wings\" At 5": "no-attribute", "Fixture 10.5": "subfixture", "Fixture 1 ; 2": "bad-char", "Store Cue 1 /Merge /Overwrite": "options", "Fade 2": "no-values", "Store Cue 0": "bad-cue" };
    for (const c in bad) refuses(s, c, bad[c]);
    eq(JSON.stringify(s.programmer), before); eq(s.sequences.get(1).cues, []); refuses(farm(), "At 50", "no-selection");
  });

  /* ---------- בחירה ו-Programmer ---------- */
  test("בחירה: מצטברת, ואחרי ערך מתחילה מחדש", () => {
    const s = farm(); run(s, "Fixture 101", "Fixture 103"); eq(s.programmer.selection, [101, 103]);
    run(s, "At 50", "Fixture 105"); eq(s.programmer.selection, [105]); run(s, "Fixture 106"); eq(s.programmer.selection, [105, 106]);
  });
  test("בחירה: הסדר נשמר, גם הפוך. + ומינוס בתחילת שורה מוסיפים ומורידים", () => {
    const s = farm(); run(s, "Fixture 106 Thru 101"); eq(s.programmer.selection, [106, 105, 104, 103, 102, 101]);
    run(s, "- Fixture 103", "At 50", "+ Fixture 201"); eq(s.programmer.selection, [106, 105, 104, 102, 101, 201]);
  });
  test("ערכים: At 0 Thru 100 נפרס לפי סדר הבחירה", () => {
    const s = farm(); run(s, "Fixture 101 Thru 106 At 0 Thru 100"); eq([101, 102, 106].map(f => dim(s, f)), [0, 20, 100]);
    run(s, "Fixture 106 Thru 101 At 0 Thru 100"); eq([101, 106].map(f => dim(s, f)), [100, 0]);
    run(s, "Attribute \"Pan\" At -30 Thru 30"); eq([106, 101].map(f => s.look()[f].Pan.v), [-30, 30]);
  });
  test("ערכים: שינוי יחסי נעצר בגבולות", () => { const s = farm(); run(s, "Fixture 101 At 95", "At + 10"); eq(dim(s, 101), 100); run(s, "At - 30"); eq(dim(s, 101), 70); });
  test("ערכים: Dimmer מגיע לכל התאים של פנס בלי ערוץ ראשי", () => { const s = farm(); run(s, "Fixture 401 At 50"); eq(Object.values(s.look()[401]).map(x => x.v), [50, 50, 50, 50]); });
  test("Clear: שלוש רמות, והפלט משתנה רק בשלישית", () => {
    const s = farm(); run(s, "Fixture 101 At 70");
    eq([1, 2, 3].map(() => [run(s, "Clear")[0].level, dim(s, 101)]), [["ClearSelection", 70], ["ClearActive", 70], ["ClearAll", 0]]);
  });
  test("Clear: אחרי הראשון Store שומר, ואחרי השני הקיו ריק", () => {
    const s = farm(); run(s, "Fixture 101 At 70", "Clear"); eq(run(s, "Store Cue 1")[0].values, 1); run(s, "Clear"); eq(run(s, "Store Cue 2")[0].values, 0);
  });
  test("MA2: מספר בלי Fixture הוא Channel", () => { const s = farm("ma2"); refuses(s, "101 At 50", "no-fixture"); run(s, "Fixture 101 At 50"); s.patch.get(101).cid = 1; run(s, "1 At 20"); eq(dim(s, 101), 20); });

  /* ---------- Groups ---------- */
  test("Group: שומר פנסים וסדר, בלי ערכים", () => {
    const s = farm(); run(s, "Fixture 106 Thru 104 At 50", "Store Group 1 \"R\"", "ClearAll", "Group 1"); eq(s.programmer.selection, [106, 105, 104]); eq(dim(s, 106), 0);
    run(s, "At 0 Thru 100"); eq([106, 105, 104].map(f => dim(s, f)), [0, 50, 100]); run(s, "ClearAll", "Group \"R\" - Fixture 105"); eq(s.programmer.selection, [106, 104]);
  });
  test("Group: קיים שואל, Merge מוסיף, Overwrite מחליף", () => {
    const s = farm(); run(s, "Fixture 101", "Store Group 1", "ClearAll", "Fixture 102"); eq(s.exec("Store Group 1").ask.options, ["Overwrite", "Merge"]); eq(s.groups.get(1).fixtures, [101]);
    run(s, "Store Group 1 /Merge"); eq(s.groups.get(1).fixtures, [101, 102]); run(s, "Store Group 1 /Overwrite"); eq(s.groups.get(1).fixtures, [102]);
  });
  test("Group Master: מוריד את העוצמה של כל הקבוצה", () => { const s = farm(); run(s, "Fixture 101 Thru 103", "Store Group 1", "At 80", "Fixture 104 At 80"); s.groups.get(1).master = 50; eq([dim(s, 101), dim(s, 104)], [40, 80]); });

  /* ---------- Presets ---------- */
  const blue2 = (s, who) => run(s, who, "Attribute \"Color R\" At 0", "Attribute \"Color G\" At 0", "Attribute \"Color B\" At 100", "At 100"), blue = s => blue2(s, "Fixture 201 Thru 206");
  test("Preset: שומר רק את הסוג שלו", () => { const s = farm(); blue(s); run(s, "Store Preset 4.1 \"Blue\""); eq(s.presets.get("4.1").uni, { "Color R": 0, "Color G": 0, "Color B": 100 }); });
  test("Preset: הקיו שומר הפניה, ושינוי אחד מעדכן את כל הקיוז, גם בזמן ריצה", () => {
    const s = farm(); blue(s); run(s, "Store Preset 4.1", "ClearAll", "Fixture 201 Thru 206 Full", "At Preset 4.1", "Store Cue 1", "Fixture 201 At 50", "Store Cue 2", "ClearAll", "Go+");
    eq(s.sequences.get(1).cue(1).data[201]["Color B"].val, { preset: "4.1" });
    run(s, "Fixture 201 Thru 206", "Attribute \"Color G\" At 60", "Store Preset 4.1 /Merge", "ClearAll");
    eq([s.cueLook(1)[203]["Color G"], s.cueLook(2)[203]["Color G"], s.look(5)[203]["Color G"].v], [60, 60, 60]);
  });
  test("Preset: Position שונה לכל פנס", () => {
    const s = farm(); run(s, "Fixture 101 Thru 106", "Attribute \"Pan\" At -50 Thru 50", "Store Preset 2.1", "ClearAll", "Fixture 101 + 106 At Preset 2.1"); eq([101, 106, 103].map(f => s.look()[f].Pan.v), [-50, 50, 0]);
  });
  test("Preset לבדו: ב-MA3 בוחר פנסים, ב-MA2 מחיל", () => {
    for (const [d, red, picked] of [["ma3", 100, 16], ["ma2", 0, 1]]) { const s = farm(d); blue(s); run(s, "Store Preset 4.1", "ClearAll", "Fixture 201", "Preset 4.1"); eq([s.look()[201]["Color R"].v, s.programmer.selection.length], [red, picked], d); }
  });
  test("Preset: צבע הוא Universal ומתאים גם לפנס שלא נשמר בו. Position הוא Selective, ונדחה", () => {
    const s = farm(); blue(s); run(s, "Store Preset 4.1", "ClearAll", "Fixture 301 At Preset 4.1"); eq([s.look()[301]["Color R"].v, s.look()[301]["Color B"].v], [0, 100]);
    run(s, "ClearAll", "Fixture 101 Thru 106", "Attribute \"Tilt\" At 40", "Store Preset 2.1", "ClearAll"); refuses(s, "Fixture 201 At Preset 2.1", "preset-empty");
    refuses(s, "Fixture 501 At Preset 4.1", "preset-empty");
  });
  test("Preset: תאי פיקסלים מקבלים את הצבע, וטבעת נפרדת לא", () => {
    const s = new Show(lib); s.patch.loadRig(rig("show-band")); blue2(s, "Fixture 205 Thru 212"); run(s, "Store Preset 4.1", "ClearAll", "Fixture 501 + 205 At Preset 4.1");
    eq([s.look()[501]["Color R [4/4]"].v, s.look()[205]["Color R"].v, s.programmer.values[205]["Color R (Aura)"]], [0, 0, undefined]);
    run(s, "ClearAll", "Fixture 205 Thru 212 At Preset 4.1", "Attribute \"Color G\" At 55"); eq(s.exec("Store Preset 4.1 /Merge").ok, true);
  });
  test("Preset: אחרי Store הערך ב-Programmer הוא הפניה, ולא פעיל", () => {
    const s = farm(); blue(s); run(s, "Store Preset 4.1"); const row = s.programmer.values[201];
    eq([row["Color B"].val, row["Color B"].active, row.Dimmer.active], [{ preset: "4.1" }, false, true]); eq(s.look()[201]["Color B"].v, 100);
  });
  test("Preset: Universal עם ערכים שונים שואל, ולא מוחק בשקט", () => {
    const two = () => { const s = farm(); run(s, "Fixture 201 Thru 203", "Attribute \"Color R\" At 0 Thru 100"); return s; };
    let s = two(); const r = s.exec("Store Preset 4.1"); eq([r.ok, r.ask.kind, s.presets.size], [false, "preset-mode", 0]);
    run(s, ["Store Preset 4.1", { choice: "Selective" }], "ClearAll", "Fixture 201 Thru 203 At Preset 4.1"); eq([201, 202, 203].map(f => s.look()[f]["Color R"].v), [0, 50, 100]);
    s = two(); run(s, ["Store Preset 4.1", { choice: "Universal" }], "ClearAll", "Fixture 201 Thru 203 At Preset 4.1"); eq([201, 202, 203].map(f => s.look()[f]["Color R"].v), [0, 0, 0]);
  });

  /* ---------- קיוז ו-Tracking ---------- */
  const three = d => { const s = farm(d); run(s, "Fixture 101 At 100", "Store Cue 1", "ClearAll", "Fixture 102 At 50", "Store Cue 2", "ClearAll", "Fixture 103 At 30", "Store Cue 3", "ClearAll"); return s; };
  const cueDim = (s, no, fid) => s.cueLook(no)[fid].Dimmer;
  test("Tracking: נשמר רק מה שהשתנה, והשאר זולג", () => {
    const s = three(); eq(Object.keys(s.sequences.get(1).cue(2).data), ["102"]); eq([101, 102, 103].map(f => cueDim(s, 3, f)), [100, 50, 30]); eq(s.sequences.get(1).resolve(3)[101].Dimmer.cue, 1);
  });
  test("Store על קיו קיים שואל. Merge מוסיף, Overwrite מוחק", () => {
    const s = three(); run(s, "Fixture 104 At 10"); eq(s.exec("Store Cue 2").ask.kind, "cue-exists"); eq(cueDim(s, 2, 104), 0);
    run(s, ["Store Cue 2", { choice: "Merge" }]); eq([102, 104].map(f => cueDim(s, 2, f)), [50, 10]); run(s, "Store Cue 2 /Overwrite"); eq([102, 104].map(f => cueDim(s, 2, f)), [0, 10]);
  });
  test("Store בלי מספר: הראשון הוא 1, ואחריו שואל", () => {
    const s = farm(); run(s, "Fixture 101 At 100"); eq(run(s, "Store Cue")[0].cue, 1); eq(s.exec("Store Cue").ask.options.includes("Create Second Cue"), true); eq(run(s, ["Store Cue", { choice: "Create Second Cue" }])[0].cue, 2);
  });
  test("קיו 1.5 נכנס באמצע וזולג הלאה", () => { const s = three(); run(s, "Fixture 101 At 20", "Store Cue 1.5"); eq(s.sequences.get(1).cues.map(c => c.no), [1, 1.5, 2, 3]); eq(cueDim(s, 3, 101), 20); });
  test("Cue Only: הקיו הבא נשאר כמו שהיה, גם בערך שלא היה קודם", () => {
    const s = three(), before = s.cueLook(3); run(s, "Fixture 101 At 20", "Fixture 104 At 80", "Store Cue 2 /Merge /CueOnly");
    eq([cueDim(s, 2, 101), cueDim(s, 2, 104)], [20, 80]); eq(compareLooks(before, s.cueLook(3)), []); eq(s.sequences.get(1).cue(3).data[104].Dimmer.val, { release: true });
  });
  test("בלי Cue Only אותו שינוי זולג", () => { const s = three(), before = s.cueLook(3); run(s, "Fixture 101 At 20", "Store Cue 2 /Merge"); eq(compareLooks(before, s.cueLook(3)), [{ fid: 101, attr: "Dimmer", want: 100, got: 20 }]); });
  test("Release: משחרר ערך שזלג, והפנס חוזר לברירת המחדל", () => {
    const s = three(); run(s, "Fixture 101", "Release Attribute \"Dimmer\"", "Store Cue 2 /Merge", "ClearAll"); eq([1, 2, 3].map(n => cueDim(s, n, 101)), [100, 0, 0]);
    run(s, ["Go+", { t: 0 }], ["Go+", { t: 1 }]); eq([dim(s, 101, 2), dim(s, 102, 2)], [0, 50]);
  });
  test("Block: שינוי בקיו קודם לא זולג לכאן. Unblock מנקה", () => {
    const s = three(); run(s, "Block Cue 3", "Fixture 101 At 10", "Store Cue 1 /Merge"); eq([2, 3].map(n => cueDim(s, n, 101)), [10, 100]);
    const u = three(); run(u, "Block Cue 3"); eq(Object.keys(u.sequences.get(1).cue(3).data), ["101", "102", "103"]); run(u, "Unblock Cue 3"); eq(Object.keys(u.sequences.get(1).cue(3).data), ["103"]);
  });

  /* ---------- הרצה וזמנים ---------- */
  const faded = (d = "ma3") => {
    const s = farm(d), [f, w] = d === "ma3" ? ["CueFade", "CueDelay"] : ["Fade", "Delay"];
    run(s, "Fixture 101 At 100", `Store Cue 1 ${f} 4`, "ClearAll", "Fixture 102 At 100", `Store Cue 2 ${f} 2 ${w} 1`, "ClearAll"); return s;
  };
  test("Fade: באמצע הזמן, חצי הדרך", () => { const s = faded(); run(s, ["Go+", { t: 10 }]); eq([10, 12, 14, 99].map(t => dim(s, 101, t)), [0, 50, 100, 100]); });
  test("Delay: מחכה ואז מתחיל", () => { const s = faded("ma2"); run(s, ["Go", { t: 0 }], ["Go", { t: 10 }]); eq([10.9, 12, 13].map(t => dim(s, 102, t)), [0, 50, 100]); });
  test("Go באמצע Fade לא קוטע תכונה שהקיו הבא לא נוגע בה", () => { const s = faded(); run(s, ["Go+", { t: 0 }], ["Go+", { t: 2 }]); eq([dim(s, 101, 3), dim(s, 101, 4)], [75, 100]); });
  test("זמן כניסה וזמן יציאה נפרדים", () => {
    const s = farm(); run(s, "Fixture 101 At 100", "Store Cue 1", "ClearAll", "Fixture 101 At 0", "Fixture 102 At 100", "Store Cue 2 CueFade 2/8", "ClearAll", ["Go+", { t: 0 }], ["Go+", { t: 10 }]);
    eq([dim(s, 101, 14), dim(s, 102, 11), dim(s, 102, 12)], [50, 50, 100]);
  });
  test("זמן אישי של ערך גובר על זמן הקיו", () => { const s = farm(); run(s, "Fixture 101 At 100 Fade 10", "Fixture 102 At 100", "Store Cue 1 CueFade 2", "ClearAll", ["Go+", { t: 0 }]); eq([dim(s, 101, 2), dim(s, 102, 2)], [20, 100]); });
  test("צבע בפנס LED עובר בהדרגה, וגלגל צבע קופץ", () => {
    const s = farm(); run(s, "Fixture 101", "Attribute \"Color Wheel\" At 50", "Fixture 201", "Attribute \"Color G\" At 0", "Store Cue 1 CueFade 4", "ClearAll", ["Go+", { t: 0 }]);
    eq([s.look(2)[101]["Color Wheel"].v, s.look(2)[201]["Color G"].v], [50, 50]);
  });
  test("Goto עם Fade משלו, וחזרה אחורה משחררת בהדרגה", () => { const s = faded(); run(s, ["Goto Cue 2 Fade 0", { t: 0 }]); eq([dim(s, 101), dim(s, 102)], [100, 100]); run(s, ["Goto Cue 1 Fade 2", { t: 10 }]); eq([dim(s, 102, 11), dim(s, 102, 12)], [50, 0]); });
  test("אחרי הקיו האחרון חוזרים לראשון. Off מחזיר לברירת המחדל", () => {
    const s = three(); eq(range(1, 4).map(t => run(s, ["Go+", { t }])[0].cue), [1, 2, 3, 1]); eq([dim(s, 101, 9), dim(s, 102, 9)], [100, 0]); run(s, "Off Sequence 1"); eq(dim(s, 101, 9), 0);
  });
  test("Executor: הידית של אותה רשימה, והפיידר מוריד דימר", () => { const s = three(); run(s, "Go+ Executor 201"); s.players.get(1).fader = 40; eq(dim(s, 101, 1), 40); refuses(s, "Go+ Executor 999", "no-executor"); });
  test("שכחת Clear: ב-MA2 ה-Programmer גובר על Go, ב-MA3 ה-Go גובר", () => {
    for (const [d, go, want] of [["ma2", "Go", 30], ["ma3", "Go+", 100]]) { const s = three(d); run(s, ["Fixture 101 At 30", { t: 1 }], [go, { t: 2 }]); eq(dim(s, 101, 3), want, d); }
  });
  test("שתי רשימות: האחרונה שנגעה בפנס גוברת", () => {
    const s = three(); run(s, "Fixture 101 At 10", "Store Sequence 2 Cue 1", "ClearAll", ["Go+", { t: 1 }], ["Go+ Sequence 2", { t: 2 }]); eq(dim(s, 101, 3), 10); run(s, "Off Sequence 2"); eq(dim(s, 101, 3), 100);
  });

  /* ---------- DMX ---------- */
  test("DMX: 8 ו-16 ביט", () => eq([toDmx("Dimmer", 100), toDmx("Dimmer", 50), toDmx("Pan", 0, true), toDmx("Pan", 270, true)], [255, 128, 32768, 65535]));
  test("DMX: יוצא בכתובת הנכונה, ו-Shutter פתוח כברירת מחדל", () => {
    const s = farm(); run(s, "Fixture 102 Full"); const u = s.dmx().get(1), m = s.patch.mode(s.patch.get(102)).byName;
    eq([u[20 + m.Dimmer.coarse], u[m.Dimmer.coarse], u[20 + m.Shutter.coarse]], [255, 0, 104]); eq(u.length, 512);
  });
  test("DMX: Dimmer וירטואלי מכפיל את הצבע, ו-Invert הופך Pan", () => {
    const s = new Show(lib); s.patch.add({ fid: 1, type: "farm-cl54", mode: "4ch", universe: 1, address: 1 }); s.patch.add({ fid: 2, type: "farm-wash", mode: "8ch", universe: 2, address: 1, invertPan: true });
    const rgbw = () => [...s.dmx().get(1).slice(0, 4)];
    eq(rgbw(), [0, 0, 0, 0]); run(s, "Fixture 1 At 50", "Fixture 2", "Attribute \"Pan\" At 270"); eq(rgbw(), [128, 128, 128, 0]); eq(s.dmx().get(2)[0], 0);
  });
  test("Feature Groups: שבעה, לפי הסדר של MA", () => eq(Object.values(FEATURE_GROUPS), ["Dimmer", "Position", "Gobo", "Color", "Beam", "Focus", "Control"]));

  /* כלל 6: אחרי כל שורה רואים מה השתנה */
  const news = (s, line, o) => { const before = snapshot(s, 0), r = s.exec(line, o); if (!r.ok) throw new Error(`${line}: ${r.error?.message}`); return changed(s, before, snapshot(s, 0), /^Store/.test(line) && line); }, training = () => { const s = new Show(lib); eq(s.patch.loadRig(rig("training")), []); return s; };
  test("מה השתנה: בחירה, ערך, וערך שזהה למה שכבר היה", () => {
    const s = training(); let c = news(s, "Fixture 101 Thru 106"); eq([c.title, c.rows], ["נבחרו:", ["Sharpy 101–106"]]); c = news(s, "At 70"); eq([c.title, c.rows, c.marks.has("fix:103")], ["השתנה:", ["Sharpy 101–106: Dimmer 70"], true]);
    run(s, "ClearAll"); run(s, "Fixture 201"); c = news(s, "Attribute \"Color B\" At 100"); eq([c.title, c.rows, c.real], ["נכנס ל-Programmer:", ["MAC Aura 201: Color B 100"], true]); // הכחול כבר היה על 100
  });
  test("מה השתנה: Clear שני אומר שהערכים לא פעילים, ושלישי שה-Programmer ריק", () => {
    const s = training(); run(s, "Fixture 101 At 80"); eq(news(s, "Clear").title, "אין פנסים נבחרים."); eq(/לא פעילים/.test(news(s, "Clear").title), true); eq(news(s, "Clear").real, true); eq(news(s, "ClearAll").real, false);
  });
  test("מה השתנה: שינוי ב-Preset אומר איזה קיו התעדכן, ו-Block מסמן את הקיו", () => {
    const s = training(); run(s, "Fixture 201", "Attribute \"Color G\" At 0", "Store Preset 4.1", "ClearAll", "Fixture 201 At 50", "At Preset 4.1", "Store Cue 1", "ClearAll", "Fixture 101 At 20", "Store Cue 2", "ClearAll", "Fixture 201", "Attribute \"Color G\" At 50");
    let c = news(s, "Store Preset 4.1 /Merge"); eq([c.title, c.also, c.marks.has("preset:4.1"), c.marks.has("cue:1:1")], ["נשמר:", ["Cue 1, 2"], true, true]);
    c = news(s, "Block Cue 2"); eq([c.title, c.rows, [...c.marks]], ["נכתב:", ["Cue 2"], ["cue:1:2"]]);
  });
  test("מה השתנה: Master ו-Patch", () => {
    const s = training(); run(s, "Fixture 201 Thru 206", "Store Group 2", "At 80"); let before = snapshot(s, 0); s.groups.get(2).master = 50; let c = changed(s, before, snapshot(s, 0)); eq([c.rows, c.marks.has("group:2")], [["Group 2 Master 50", "MAC Aura 201–206: Dimmer 40"], true]);
    before = snapshot(s, 0); s.patch.remove(101); c = changed(s, before, snapshot(s, 0)); eq([c.title, c.rows], ["נמחקו:", ["Sharpy 101"]]);
  });
  test("כלל 7: שורה שהאפליקציה לא הבינה לא מורידה כוכב, ושורה עם הסבר כן", () => {
    const code = line => { try { parse(line); return null; } catch (e) { return e.code; } }; for (const l of ["", "Fixture 101 101 At 50", "Blabla 5", "Fixture 101 At 50 50"]) eq(FREE.has(code(l)), true, l); for (const l of ["Fixture At 50", "Store Preset 4", "Fixture 101 At"]) eq(FREE.has(code(l)), false, l);
  });
  test("כלל 3: המספר, ואיפה הפנס בשורה", () => {
    const r = rig("training"), all = range(101, 106); eq(spotOf([101], all, r), { id: "Fixture 101", side: "השמאלי" }); eq(spotOf([106], all, r).side, "הימני"); eq(spotOf([102], all, r).side, "השני משמאל"); eq(spotOf(all, all, r), { id: "Fixture 101–106", side: "" }); eq(spotOf(all, all, r, true).id, "101–106"); eq(spotOf([], all, r), null);
  });
  return results;
}
