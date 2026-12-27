// "שחקן": עובר כל שלב ביחידות 0–6 מההתחלה ועד הסוף דרך ה-Session, כמו שהמסך עושה.
import { FixtureLibrary } from "../js/fixtures.js";
import { Session } from "../js/session.js";

export function runStageTests({ fixtures, rigs, units }) {
  const lib = new FixtureLibrary(fixtures), results = [];
  const test = (name, fn) => { try { fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, error: e.message }); } };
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
  const find = id => new Session(lib, rigs, units.units.flatMap(u => u.stages).find(s => s.id === id));
  test("שורה אחת במקום שתיים גם עוברת (2.1)", () => { const s = find("2.1"); s.exec("Fixture 101 At 50"); must(s.done, s.diff().join()); });
  test("כחול נקי: בלי להוריד את הירוק לא עוברים (2.5)", () => {
    const s = find("2.5"); s.exec("Fixture 201 Thru 206 At 100"); s.exec('Attribute "Color R" At 0'); must(!s.done, "עבר עם ירוק על 100"); s.exec('Attribute "Color G" At 0'); must(s.done, s.diff().join());
  });
  test("שש קבוצות: שתי תחנות, ואפשר לשמור בכל סדר (3.7)", () => {
    const s = find("3.7"), sets = [["104 Thru 106", 12, "Beam R"], ["501 Thru 506", 5, "Festoon"], ["103 Thru 101", 11, "Beam L"], ["301 Thru 308", 3, "Uplight"], ["101 Thru 106", 1, "Beam"], ["201 Thru 206", 2, "Wash"]];
    must(s.checkpoints.length === 2, s.checkpoints.length + " תחנות"); must(s.goal.patch.get(s.current.fid).type === "clay-paky-sharpy", "הציור לא של הקבוצה הראשונה"); must(!s.current.say.includes("Festoon ב-40"), "ההוראה השנייה כבר בראשונה");
    for (const [f, g, name] of sets) { must(s.cp === 0, "עבר לפני קבוצה " + g); s.exec("Fixture " + f); s.exec(`Store Group ${g} "${name}"`); s.exec("ClearAll"); }
    must(s.cp === 1 && s.current.say.includes("Festoon ב-40"), "אחרי שש קבוצות לא עברנו לחלק השני: " + s.diff().join());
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
  test("הרמז של ריג שלם נותן כתובות (0.7, 1.7)", () => { for (const id of ["0.7", "1.7"]) must(find(id).hint().filter(x => /\d\.\d{3}/.test(x)).length >= 6, find(id).hint().join(" · ")); });
  test("שורה בטופס ה-Patch נכנסת כולה או בכלל לא", () => {
    const s = find("1.2"), r = s.act({ k: "add", fid: 101, count: 6, type: "clay-paky-sharpy", mode: "Vector", universe: 1, address: 440 });
    must(!r.ok && !s.show.patch.ids().length, "נשארה חצי טבלה");
  });
  return results;
}
