// "שחקן": עובר כל שלב ביחידות 0–6 מההתחלה ועד הסוף דרך ה-Session, כמו שהמסך עושה.
import { FixtureLibrary } from "../js/fixtures.js";
import { Session, layerOf } from "../js/session.js";
import { layersOf } from "../js/briefsheet.js";
import { push, hundred, fullLine, fieldsOf, lineOf } from "../js/keypad.js";
import { parse } from "../js/parser.js";

/** only: יחידות. כל בדיקה שייכת ליחידה של השלב הראשון שבשם שלה, ובדיקה בלי שלב בשם ליחידה 0. כך החלקים ביחד הם בדיוק כל הבדיקות */
export function runStageTests({ fixtures, rigs, units }, only = null) {
  const lib = new FixtureLibrary(fixtures), results = [];
  const test = (name, fn) => {
    if (only && !only.includes(+(name.match(/(\d)\.\d/)?.[1] ?? 0))) return;
    try { fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, error: e.message }); }
  };
  const must = (ok, message) => { if (!ok) throw new Error(message); };
  // כל הפעולות של הפתרון, כולל ניסיונות שאמורים להידחות, לפי הסדר
  const solution = st => st.block.steps.filter(x => !["say", "look", "check", "ask", "reject"].includes(x.k) && !x.expect);

  for (const unit of units.units) for (const stage of unit.stages) {
    test(`שלב ${stage.id}: הפתרון מסיים את השלב`, () => {
      const s = new Session(lib, rigs, stage);
      must(s.checkpoints.length || s.quiz.length, "אין מה לעשות בשלב");
      if (s.checkpoints.length) must(!s.done, "השלב גמור עוד לפני שעשינו משהו");
      for (const it of solution(stage)) { const r = s.act({ ...it }); must(r.ok, `${it.cmd || it.k}: ${r.message}`); }
      must(s.done, `נתקע בנקודה ${s.cp + 1} מ-${s.checkpoints.length}: ${s.diff().join(" · ")}`);
      for (const q of s.quiz) must(q.answer >= 0 && q.options.length > 1, `שאלה בלי אפשרויות: ${q.q}`);
    });
    test(`שלב ${stage.id}: לכל תחנה יש הוראה`, () => {
      const s = new Session(lib, rigs, stage);
      s.checkpoints.forEach((c, i) => must(c.say.trim(), `אין הוראה בתחנה ${i + 1} מ-${s.checkpoints.length}`));
    });
    test(`שלב ${stage.id}: בלי לעשות כלום לא עוברים`, () => {
      const s = new Session(lib, rigs, stage);
      s.advance(); must(s.cp === 0, "חלק מהשלב עבר בלי פעולה (לחיצה על \"בדוק\")");
    });
    test(`שלב ${stage.id}: אי אפשר לדלג על שמירה או הרצה`, () => { // 5.8 עבר לפני שנשמר קיו אחד
      const s = new Session(lib, rigs, stage);
      s.checkpoints.forEach((c, i) => c.acts.forEach((a, k) => { s.act({ ...a }); const left = c.acts.slice(k + 1).find(x => /^(Store Cue|Go|Block|Off)/.test(x.cmd)); if (s.cp > i && left) must(false, `תחנה ${i + 1} עברה לפני ${left.cmd}`); }));
    });
  }
  // עצירה באמצע שלב (30.12): שומרים כטקסט, מריצים מחדש, והמופע זהה בכל שדה. גם אחרי כל פעולה וגם כשממשיכים משם
  const whole = s => JSON.stringify([[...s.show.patch.fixtures], s.show.programmer, [...s.show.groups], [...s.show.presets], [...s.show.sequences], [...s.show.players].map(([id, p]) => [id, p.current, p.fader, p.tracks]), [...s.show.executors], s.show.selectedSequence, s.cp, s.solo, s.last, s.lastGo, s.diff()]);
  const through = s => JSON.parse(JSON.stringify(s.save()));
  for (const stage of units.units.flatMap(u => u.stages)) test(`שלב ${stage.id}: חוזרים לכל נקודה באמצע, ומסיימים`, () => {
    const s = new Session(lib, rigs, stage), x = new Session(lib, rigs, stage), list = solution(stage), mid = Math.floor(list.length / 2); if (stage.sheet && stage.id !== "5.8") s.setSolo(true);
    list.forEach((it, i) => { if (i === mid) { const y = new Session(lib, rigs, stage); y.resume(through(s)); for (const rest of list.slice(mid)) must(y.act({ ...rest }).ok, rest.cmd || rest.k); must(!s.checkpoints.length || y.done, "אחרי החזרה אי אפשר לסיים: " + y.diff()); } s.act({ ...it }); x.resume(through(s)); must(whole(x) === whole(s), `אחרי ${it.cmd || it.k} חזר מופע אחר`); });
  });
  test("חוזרים גם אחרי שינוי ב-Patch ואחרי נגיעה ביד בשורות מוכנות (1.6, 4.1)", () => {
    const a = new Session(lib, rigs, units.units[1].stages.find(s => s.id === "1.6")), f = a.show.patch.get(a.show.patch.ids()[0]), b = new Session(lib, rigs, a.stage); must(a.act({ k: "edit", rows: [{ ...f, universe: 4, address: 100, invertPan: true }] }).ok, "השינוי לא נכנס"); const before = whole(a);
    must(!a.act({ k: "edit", rows: [{ ...a.show.patch.get(f.fid), address: 600 }] }).ok && whole(a) === before, "שינוי שנדחה השאיר סימן"); b.resume(through(a)); must(whole(b) === whole(a) && b.show.patch.get(f.fid).address === 100, "ה-Patch");
    const c = new Session(lib, rigs, units.units[4].stages[0]), d = new Session(lib, rigs, c.stage); c.exec("Group 1 At 50"); const desk = structuredClone({ selection: c.show.programmer.selection, values: c.show.programmer.values }); c.exec("ClearAll"); c.putBack(desk); c.exec("At 60"); d.resume(through(c)); must(whole(d) === whole(c) && d.show.programmer.selection.length && d.show.programmer.selection.every(f => d.show.programmer.values[f].Dimmer.val.v === 60), "ה-Programmer");
  });
  // דף תדריך: כל שורה נבדקת, כל בדיקה מופיעה בשורה, ולבד אי אפשר לדלג על אף תחנה
  for (const stage of units.units.flatMap(u => u.stages).filter(s => s.sheet)) test(`שלב ${stage.id}: דף התדריך והמצב "לבד"`, () => {
    const layers = layersOf(stage.sheet), s = new Session(lib, rigs, stage), last = s.checkpoints.at(-1); s.setSolo(true);
    must(!layers.some(l => s.ready(l)), "שורה מסומנת עוד לפני שעשו משהו");
    for (const k of last.checks) must(/^active /.test(k.text) || layers.some(l => layerOf(k.text, l)), `אין בדף התדריך: ${k.text}`);
    for (const [id] of last.groups) must(layers.some(l => l.kind === "group" && l.from === id), `אין בדף התדריך: Group ${id}`);
    s.checkpoints.forEach((c, i) => c.acts.forEach(a => { must(!s.done, `עבר לפני סוף תחנה ${i + 1}`); s.act({ ...a }); })); must(s.done && layers.every(l => s.ready(l)), "הפתרון לא מסמן את כל השורות: " + s.diff(s.checkpoints.length - 1));
    s.checkpoints.forEach((_, skip) => { const x = new Session(lib, rigs, stage); x.setSolo(true); x.checkpoints.forEach((c, i) => { if (i !== skip) c.acts.forEach(a => x.act({ ...a })); }); must(!x.done, `עבר בלי תחנה ${skip + 1}`); });
    // מעבר לשלבים אחרי כל תחנה: תמיד ממשיכים מהתחנה הבאה, והפתרון מסיים
    s.checkpoints.forEach((_, stop) => { const x = new Session(lib, rigs, stage); x.setSolo(true); x.checkpoints.forEach((c, i) => { if (i === stop) { x.setSolo(false); must(x.cp === i, `מעבר לשלבים אחרי ${i} תחנות הגיע לתחנה ${x.cp + 1}`); } c.acts.forEach(a => x.act({ ...a })); }); must(x.done, "נתקע אחרי מעבר לשלבים"); });
  });
  test("המקש 100 מקליד 1, 0, 0, ולא מוסיף At", () => {
    must(lineOf(hundred(["Fixture", "101", "At"])) === "Fixture 101 At 100", "אחרי At"); must(lineOf(hundred(["Fixture", "2"])) === "Fixture 2100", "בלי At הוא נדבק"); must(lineOf(hundred(["At", "-"])) === "At -100", "שלילי");
    for (const s of units.units.flatMap(u => u.stages)) for (const { cmd } of new Session(lib, rigs, s).checkpoints.flatMap(c => c.acts)) { if (!/\b100\b/.test(cmd || "") || /"/.test(cmd)) continue; const line = cmd.split(" ").reduce((t, w) => w === "100" ? hundred(t) : /^\d/.test(w) ? [...w].reduce(push, t) : push(t, w), []); must(JSON.stringify(parse(lineOf(line))) === JSON.stringify(parse(cmd)), `${s.id}: ${cmd} → ${lineOf(line)}`); }
  });
  test("Full: על העוצמה בלבד, גם כשנבחר צבע ב-Encoder", () => {
    must(lineOf(fullLine(["Fixture", "201", 'Attribute "Color G"'])) === "Fixture 201 Full" && lineOf(fullLine(["Fixture", "501", "At"])) === "Fixture 501 At Full", "השורה"); must(parse("Full").attribute === null, "תכונה");
  });
  test("מסך הפקודה: מילה בתווית ומספר אחריה", () => {
    const f = t => fieldsOf(t).map(x => `${x.l}=${x.v}`).join(" | ");
    must(f(["Fixture", "204", "Thru", "206", "At", "40"]) === "Fixture=204 Thru 206 | At=40", f(["Fixture", "204", "Thru", "206", "At", "40"])); must(f(["Store", "Cue", "3", "/Merge"]) === "Store Cue=3 | /Merge=", "Store"); must(f(['Attribute "Color G"', "At", "0"]) === "G At=0", "צבע");
  });
  const find = id => new Session(lib, rigs, units.units.flatMap(u => u.stages).find(s => s.id === id));
  test("שורה אחת במקום שתיים גם עוברת (2.1)", () => { const s = find("2.1"); s.exec("Fixture 101 At 50"); must(s.done, s.diff().join()); });
  test("כחול נקי: בלי להוריד את הירוק לא עוברים (2.5)", () => {
    const s = find("2.5"); s.exec("Fixture 201 Thru 206 At 100"); s.exec('Attribute "Color R" At 0'); must(!s.done, "עבר עם ירוק על 100"); s.exec('Attribute "Color G" At 0'); must(s.done, s.diff().join());
  });
  test("מבחן 2.8: נפתח באור עבודה, וכל תחנה מחכה לכל מה שביקשה", () => {
    const s = find("2.8"), dim = f => s.show.look(s.now())[f].Dimmer.v; must([101, 201, 301, 501].every(f => dim(f) === 20), "לא דולק בהתחלה"); must(s.checkpoints.length === 4, s.checkpoints.length + " תחנות");
    s.exec("Fixture 101 Thru 106 At 0"); must(s.cp === 1, "תחנה 1"); s.exec("Fixture 301 Thru 308 At 40"); s.exec('Attribute "Color R" At 0'); must(s.cp === 1, "עבר עם ירוק על 100"); s.exec('Attribute "Color G" At 0'); must(s.cp === 2, s.diff().join());
    s.exec("Fixture 201 Thru 206 At 70"); s.exec('Attribute "Color G" At 75'); s.exec('Attribute "Color B" At 35'); must(s.cp === 3, s.diff().join());
    s.exec("Fixture 301 At 100"); s.exec("Fixture 501 Thru 506 At 50"); must(!s.done, "עבר עם רקע מקולקל"); s.exec("Fixture 301 At 40"); must(s.done, s.diff().join());
  });
  test("2.8 לבד: בכל סדר, ועובר רק כשהכול במקום", () => {
    const s = find("2.8"); s.setSolo(true); s.exec("Fixture 501 Thru 506 At 50"); const at = (from, to) => ({ kind: "fix", from, to }); must(s.ready(at(501, 506)) && !s.ready(at(101, 106)) && s.cp === 0, "הסימון בדף התדריך"); must(s.hint()[0].includes("101"), "הרמז לא על מה שחסר: " + s.hint());
    s.exec("Fixture 201 Thru 206 At 70"); s.exec('Attribute "Color G" At 75'); s.exec('Attribute "Color B" At 35'); s.exec("Fixture 301 Thru 308 At 40"); s.exec('Attribute "Color R" At 0'); s.exec('Attribute "Color G" At 0'); must(!s.done, "עבר כשה-Sharpy דולקים");
    s.exec("Fixture 101 Thru 106 At 0"); must(s.done, s.diff().join());
  });
  test("2.8: מעבר מלבד לשלבים ממשיך ממה שכבר במקום, ובחזרה לא מאבד כלום", () => {
    const s = find("2.8"), beams = { kind: "fix", from: 101, to: 106 }; s.setSolo(true); s.exec("Fixture 101 Thru 106 At 0"); s.exec("Fixture 501 Thru 506 At 50"); must(s.cp === 0, "לבד מתקדם בתחנות");
    s.setSolo(false); must(s.cp === 1 && s.current.say.includes("Lightdrop"), "לא הגיע לתחנה 2"); s.setSolo(true); must(!s.done && s.ready(beams), "חזרה ללבד"); s.restart(); must(s.solo && !s.ready(beams), "התחלה מחדש");
  });
  test("שתי פקודות בשורה אחת: הודעה שמסבירה, ולא שגיאה סתומה (2.5)", () => { const r = find("2.5").exec('Attribute "Color R" At 0 + At 0'); must(!r.ok && r.error.code === "one-command" && r.message.includes("Please"), r.message); });
  test("שש קבוצות: ארבע תחנות, ואפשר לשמור בכל סדר (3.7)", () => {
    const s = find("3.7"), sets = [["104 Thru 106", 12, "Beam R"], ["501 Thru 506", 5, "Festoon"], ["103 Thru 101", 11, "Beam L"], ["301 Thru 308", 3, "Uplight"], ["201 Thru 206", 2, "Wash"], ["101 Thru 106", 1, "Beam"]];
    must(s.checkpoints.length === 4, s.checkpoints.length + " תחנות"); must(s.goal.patch.get(s.current.fid).type === "clay-paky-sharpy", "הציור לא של הקבוצה הראשונה");
    for (const [f, g, name] of sets) { must(s.cp === 0, "עבר לפני קבוצה " + g); s.exec("Fixture " + f); s.exec(`Store Group ${g} "${name}"`); s.exec("ClearAll"); }
    must(s.cp === 3 && s.current.say.includes("התמונה"), "אחרי שש קבוצות לא עברנו לתמונה: " + s.diff().join());
  });
  test("4.7: מי שמתקן את הקיו במספרים ולא דרך ה-Preset לא עובר", () => {
    const s = find("4.7"); for (const c of ["Group 3 At Preset 4.1", 'Attribute "Color G" At 55', "Store Preset 4.1 /Merge", "ClearAll", 'Group 8', 'Attribute "Color G" At 55', "Store Cue 3 /Merge", "ClearAll"]) must(s.exec(c).ok, c);
    must(!s.done && s.diff().join().includes("לא מחובר ל-Preset 4.1"), s.diff().join() || "עבר");
  });
  test("5.8: אור העבודה דולק בבנייה ונכבה ב-Go הראשון, וקיו בלי מעבר לא עובר", () => {
    const s = find("5.8"), dim = f => s.show.look(s.now())[f].Dimmer.v; must(dim(101) === 20 && dim(601) === 20, "לא דולק"); s.checkpoints[0].acts.forEach(a => s.act({ ...a }));
    for (const c of ["Group 1 At 20", "Group 3 At 90", "Store Cue 2", "ClearAll"]) s.exec(c); must(s.cp === 1 && s.diff().join().includes("מעבר"), s.diff().join() || "עבר בלי מעבר"); s.exec("Go+"); must(dim(101) === 0, "אור העבודה נשאר");
  });
  test("Group בלי Store לא עובר (3.1)", () => { const s = find("3.1"); s.exec("Fixture 101 Thru 106"); s.exec("At 70"); must(!s.done, "עבר בלי קבוצה"); });
  test("פנס מיותר שדולק עוצר את השלב (2.2)", () => { const s = find("2.2"); s.exec("Fixture 201 At 30"); s.exec("Fixture 101 Thru 106 At 70"); must(!s.done, "עבר"); });
  test("ההוראה נשארת אחרי החלק הראשון (0.6)", () => {
    const s = find("0.6"), before = s.current.say, r = s.act({ k: "remove", fid: 201 });
    must(r.ok && !s.done, "השלב נגמר אחרי המחיקה"); must(s.current.say === before && before.includes("MAC Aura"), `אחרי המחיקה כתוב: "${s.current.say}"`);
  });
  test("שלב שמבקש להסתכל מחזיק את הטקסט, ואומר באיזו לשונית (0.1, 0.4)", () => { for (const id of ["0.1", "0.4"]) must(/בלשונית `DMX`/.test(find(id).look), id); must(!find("0.2").look, "0.2"); });
  test("גם מי שמתקן רק את הכתובת, בלי למחוק, עובר (0.6)", () => {
    const s = find("0.6"), f = s.show.patch.get(201); s.show.patch.remove(201); must(s.show.patch.add({ ...f, address: 121 }).ok, "לא נכנס"); s.advance(); must(s.done, s.diff().join(" · "));
  });
  test("Fade: המספרים באמצע המעבר, והזמן מתקדם עם השעון (5.3)", () => {
    let clock = 0; const s = new Session(lib, rigs, units.units[5].stages.find(x => x.id === "5.3"), () => clock);
    for (const it of solution(s.stage)) { must(s.act({ ...it }).ok, it.cmd); clock += it.t ? 0 : 1; }
    must(s.done && s.moving(), "השלב לא נגמר באמצע המעבר"); clock += 2; const v = s.show.look(s.now())[101].Dimmer.v; must(Math.abs(v - 60) < 1, `אחרי 2 שניות ${v}, ורצינו 60`);
    clock += 3; must(!s.moving() && s.show.look(s.now())[101].Dimmer.v === 40, "המעבר לא נגמר");
  });
  test("כל שלב יודע על איזה פנס הוא, ומה הסוג שלו", () => { for (const st of units.units.flatMap(u => u.stages)) { const s = new Session(lib, rigs, st); must(s.types.length && s.types.every(t => lib.type(t).class), st.id); if (!s.isPatch) for (const c of s.checkpoints) must(c.fid && s.goal.patch.get(c.fid), `${st.id}: תחנה בלי פנס`); } });
  test("שלב על קיו בלי להריץ אותו מראה את הקיו, ולא במה חשוכה (6.2)", () => { const c = find("6.2").checkpoints.at(-1); must(c.cue === 3 && c.view[101].Dimmer.v === 70, JSON.stringify(c.cue)); });
  test("דף הציוד: מה צריך בסוף, ומה כבר נכנס תקין (0.7, 1.6)", () => {
    const a = find("0.7").kit, b = find("1.6").kit, line = r => `${r.type} ${r.count} ${r.channels} ${r.from}-${r.to} ${r.ready}`;
    must(a.length === 6 && a.reduce((n, r) => n + r.count * r.channels, 0) === 286, a.map(line).join(" · ")); must(a.find(r => r.from === 401).ready === 0, "פנסים חופפים נספרו כתקינים");
    must(b.length === 7 && b.reduce((n, r) => n + r.ready, 0) === 30, b.map(line).join(" · ")); must(b.find(r => r.from === 211).count === 8, "השמונה החדשים לא בשורה משלהם");
    for (const st of units.units.flatMap(u => u.stages)) if (!["0.7", "1.6"].includes(st.id)) must(!find(st.id).kit, `${st.id}: דף ציוד בשלב שהכתובת בו היא התשובה`);
  });
  test("גם מי שמוחק הכול ובונה מחדש לפי דף הציוד עובר (1.6)", () => {
    const s = find("1.6"), rows = s.kit; for (const f of s.show.patch.ids()) must(s.act({ k: "remove", fid: f }).ok, f); must(!s.done && s.kit.every(r => !r.ready), "נשאר משהו");
    let u = 1, at = 1; for (const r of rows) { if (at + r.count * r.channels - 1 > 512) { u++; at = 1; } const x = s.act({ k: "add", fid: r.from, count: r.count, type: r.type, mode: r.mode, universe: u, address: at }); must(x.ok, x.message); at += r.count * r.channels; }
    must(s.done, s.diff().join(" · "));
  });
  test("הציור הוא של הפנס שהשאלה עליו (0.6, 0.7, 1.3, 1.6)", () => { for (const [id, type] of [["0.6", "martin-mac-aura"], ["0.7", "chauvet-dj-colorband-pix"], ["1.3", "martin-mac-aura"], ["1.6", "martin-mac-aura"]]) must(find(id).types[0] === type, `${id}: ${find(id).types[0]}`); });
  test("2.9: ברירת המחדל. מספר לבד הוא Fixture, ו-Channel ואז Please משנה", () => {
    const s = find("2.9"); must(s.show.defaultObject === "Fixture", "לא Fixture בהתחלה"); s.exec("101 At 50"); must(s.cp === 1, s.diff().join()); s.exec("Channel"); must(s.show.defaultObject === "Channel" && s.cp === 2, "לא עבר ל-Channel");
    const r = s.exec("101 At 20"); must(!r.ok && /\[Channel\]/.test(r.message), "אין הסבר: " + r.message); s.exec("Fixture"); must(s.done, s.diff().join());
  });
  test("1.7: כתובת שונה מדף הציוד לא נכנסת, ואומרת למה. כתובת שהיא \"?\" לא מתגלה", () => {
    const s = find("1.7"), add = (fid, count, type, mode, address, step) => s.act({ k: "add", fid, count, type, mode, universe: 1, address, ...(step && { step }) });
    let r = add(101, 6, "farm-bambi-300", "20ch", 2); must(!r.ok && r.message.includes("Bambi 300 101 עצמו מכוון ל-1.001") && !s.show.patch.ids().length, r.message);
    must(add(101, 6, "farm-bambi-300", "20ch", 1).ok, "כתובת נכונה נדחתה");
    r = add(201, 6, "farm-wash", "16ch", 121); must(!r.ok && r.message.includes("202 עצמו מכוון ל-1.141") && r.message.includes("Address step 20"), r.message);
    r = add(301, 8, "farm-cl54", "8ch", 217); must(!r.ok && !r.message.includes("1.241"), "התשובה התגלתה: " + r.message);
  });
  test("הרמז של ריג שלם נותן כתובות (0.7, 1.7)", () => { for (const id of ["0.7", "1.7"]) must(find(id).hint().filter(x => /\d\.\d{3}/.test(x)).length >= 6, find(id).hint().join(" · ")); });
  test("שורה בטופס ה-Patch נכנסת כולה או בכלל לא", () => {
    const s = find("1.2"), r = s.act({ k: "add", fid: 101, count: 6, type: "clay-paky-sharpy", mode: "Vector", universe: 1, address: 440 });
    must(!r.ok && !s.show.patch.ids().length, "נשארה חצי טבלה");
  });
  return results;
}
