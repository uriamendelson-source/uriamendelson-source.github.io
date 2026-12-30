// מבחן קבוע: נקודת הפתיחה של כל 44 השלבים. מריצים: node tests/start.test.mjs (בלי דפדפן, שנייה אחת).
// בודק את כל נקודות הפתיחה המותרות, לא דגימה, ומול אותו קוד שרץ באפליקציה. בשלבי התרגול המכוונים הפתוחים נקבעים במיון אקראי
// שתלוי בגרסת הדפדפן (node וכרום נותנים תוצאה אחרת), ולכן שם נבדק כל צירוף מכוונים שיכול לצאת.
import fs from "node:fs"; import vm from "node:vm"; import { fileURLToPath } from "node:url";
const app = vm.createContext({ document: { getElementById: () => null }, location: { search: "" }, matchMedia: () => ({}) });
for (const f of ["levels", "engine", "parser", "domain-hydra", "domain-audio", "start"]) vm.runInContext(fs.readFileSync(fileURLToPath(new URL(`../${f}.js`, import.meta.url)), "utf8"), app, { filename: f + ".js" });
const { DOMAINS, stopsOf, startsOf, pickStart, openSet, genCount, wallRelevant, GEN_KEYS } = vm.runInContext("({DOMAINS, stopsOf, startsOf, pickStart, openSet, genCount, wallRelevant, GEN_KEYS})", app);
const subsets = (a, n) => n === 0 ? [[]] : a.length < n ? [] : [...subsets(a.slice(1), n - 1).map(s => [a[0], ...s]), ...subsets(a.slice(1), n)];

const bad = [], must = (ok, L, m) => { if (!ok) bad.push(`${L.key} [${L.open}]: ${m}`); };
let levels = 0, starts = 0, variants = 0; const single = [];
for (const D of DOMAINS) for (const level of D.levels) {
  D.prepare(level); levels++;
  const w = { ...D.def, ...level.t }, cand = (D.id === "hydra" ? GEN_KEYS : D.keys).filter(k => wallRelevant(k, w));
  const opens = level.gen ? subsets(cand, Math.min(cand.length, genCount(level))).map(openSet) : [level.open];
  for (const open of opens) check(D, { ...level, open });
}
function check(D, L) {
  variants++;
  const t = { ...D.def, ...L.t }, all = startsOf(D, L), vals = k => stopsOf(D, L, k).map(o => o.v);
  // הכלל של GO באפליקציה: כל מכוון פתוח שמשפיע על המטרה שווה לה
  const wins = m => L.open.every(k => !D.relevant(k, t) || m[k] === t[k]);
  const blind = (m, step, wrap) => Object.fromEntries(L.open.map(k => { const v = vals(k), i = v.indexOf(m[k]) + step; return [k, wrap ? v[(i + v.length) % v.length] : v[Math.max(0, Math.min(v.length - 1, i))]]; }));
  must(all.length > 0, L, "אין אף נקודת פתיחה"); starts += all.length; if (all.length === 1) single.push(L.key);
  L.open.forEach(k => must(vals(k).includes(t[k]), L, `התשובה של ${k} לא בין הערכים`));
  for (const m of all) {
    const at = JSON.stringify(m);
    L.open.forEach(k => must(m[k] !== t[k], L, `${k} מתחיל על התשובה, ${at}`));
    must(D.toCode({ ...t, ...m }) !== D.toCode(t), L, `אותו קוד כמו המטרה, ${at}`);
    must(!(D.still && D.still({ ...t, ...m })), L, `שום דבר לא זז בפתיחה, ${at}`);
    for (const step of [-1, 1]) for (const wrap of [true, false]) must(!wins(blind(m, step, wrap)), L, `ערך אחד ${step < 0 ? "אחורה" : "קדימה"}${wrap ? "" : " (בלי לעבור מהקצה)"} פותר, ${at}`);
  }
  // בלופ האימון vol ו-bass נראים אותו דבר, ולכן לא ביחד במכוון שאחד מהם הוא התשובה שלו
  if (D.id === "audio") for (const k of ["cs", "bs"]) if (L.open.includes(k) && ["vol", "bass"].includes(t[k])) must(!(vals(k).includes("vol") && vals(k).includes("bass")), L, `vol ו-bass ביחד ב-${k}`);
  // "שוב" מתחיל ממקום אחר, כשיש יותר מאחד
  let last; for (let i = 0; i < 30; i++) { const s = pickStart(D, L, last); must(all.some(a => JSON.stringify(a) === JSON.stringify(s)), L, "הוגרלה פתיחה שלא ברשימה"); if (all.length > 1) must(JSON.stringify(s) !== JSON.stringify(last), L, "אותה פתיחה פעמיים ברצף"); last = s; }
}
if (levels !== 59) bad.push(`יש ${levels} שלבים ולא 59. לעדכן את המבחן`);
console.log(bad.length ? `נכשל: ${bad.length}\n` + bad.slice(0, 30).join("\n") : `עבר: ${levels} שלבים, ${variants} צירופי מכוונים, ${starts} נקודות פתיחה. שלבים עם פתיחה אחת בלבד: ${single.join(", ") || "אין"}`);
process.exit(bad.length ? 1 : 0);
