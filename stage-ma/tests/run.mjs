// node site/stage-ma/tests/run.mjs : אותן בדיקות כמו ?test=1, בלי דפדפן
import fs from "node:fs";
import { runTests } from "./engine.test.js";
import { runStageTests } from "./stages.test.js";
const read = f => JSON.parse(fs.readFileSync(new URL(`../data/${f}.json`, import.meta.url), "utf8"));
const data = { fixtures: read("fixtures"), rigs: read("rigs"), units: read("units") };
// קובץ חדש שנשכח ברשימה של sw.js נשבר רק בטלפון ובלי רשת, ולכן בודקים כאן
const sw = fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8"), listed = name => sw.includes(`"${name}"`) || sw.includes(`data/${name}"`);
const missing = [...fs.readdirSync(new URL("../js/", import.meta.url)).map(f => f.replace(/\.js$/, "")), ...fs.readdirSync(new URL("../data/", import.meta.url)).filter(f => f.endsWith(".json"))].filter(n => !listed(n));
const all = [...runTests(data), ...runStageTests(data), { name: "sw.js שומר את כל הקבצים", ok: !missing.length, error: "חסרים: " + missing.join(", ") }], bad = all.filter(x => !x.ok);
for (const x of bad) console.log(`✗ ${x.name}\n   ${x.error}`);
console.log(`${all.length - bad.length} מתוך ${all.length} עברו`);
process.exit(bad.length ? 1 : 0);
