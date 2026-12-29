// node site/stage-ma/tests/run.mjs : אותן בדיקות כמו ?test=1, בלי דפדפן. רץ בארבעה תהליכים במקביל, כי ברצף זה 17 שניות.
// --part engine|0,1 : רק חלק אחד, באותו תהליך (מנוע, או יחידות)
import fs from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
const PARTS = ["engine", "0,1,6", "2", "3,4", "5"], pi = process.argv.indexOf("--part");

if (pi > 0) {
  const { runTests } = await import("./engine.test.js"), { runStageTests } = await import("./stages.test.js"), part = process.argv[pi + 1];
  const read = f => JSON.parse(fs.readFileSync(new URL(`../data/${f}.json`, import.meta.url), "utf8")), data = { fixtures: read("fixtures"), rigs: read("rigs"), units: read("units") };
  // קובץ חדש שנשכח ברשימה של sw.js נשבר רק בטלפון ובלי רשת, ולכן בודקים כאן
  const files = () => {
    const sw = fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8"), listed = name => sw.includes(`"${name}"`) || sw.includes(`data/${name}"`);
    const missing = [...fs.readdirSync(new URL("../js/", import.meta.url)).map(f => f.replace(/\.js$/, "")), ...fs.readdirSync(new URL("../data/", import.meta.url)).filter(f => f.endsWith(".json"))].filter(n => !listed(n));
    return { name: "sw.js שומר את כל הקבצים", ok: !missing.length, error: "חסרים: " + missing.join(", ") };
  };
  const all = part === "engine" ? [...runTests(data), files()] : runStageTests(data, part.split(",").map(Number));
  console.log(JSON.stringify(all));
} else {
  const run = part => new Promise(ok => {
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), "--part", part]); let out = "", err = "";
    p.stdout.setEncoding("utf8").on("data", d => out += d); p.stderr.setEncoding("utf8").on("data", d => err += d);
    p.on("close", code => { try { ok(JSON.parse(out)); } catch { ok([{ name: `החלק ${part} לא רץ`, ok: false, error: err.trim() || `קוד ${code}` }]); } }); // חלק שנפל הוא כישלון, ולא "פחות בדיקות"
  });
  const all = (await Promise.all(PARTS.map(run))).flat(), bad = all.filter(x => !x.ok);
  for (const x of bad) console.log(`✗ ${x.name}\n   ${x.error}`);
  console.log(`${all.length - bad.length} מתוך ${all.length} עברו`);
  process.exit(bad.length ? 1 : 0);
}
