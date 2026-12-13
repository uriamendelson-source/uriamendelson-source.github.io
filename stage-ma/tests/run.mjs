// node site/stage-ma/tests/run.mjs : אותן בדיקות כמו ?test=1, בלי דפדפן
import fs from "node:fs";
import { runTests } from "./engine.test.js";
import { runStageTests } from "./stages.test.js";
const read = f => JSON.parse(fs.readFileSync(new URL(`../data/${f}.json`, import.meta.url), "utf8"));
const data = { fixtures: read("fixtures"), rigs: read("rigs"), units: read("units") };
const all = [...runTests(data), ...runStageTests(data)], bad = all.filter(x => !x.ok);
for (const x of bad) console.log(`✗ ${x.name}\n   ${x.error}`);
console.log(`${all.length - bad.length} מתוך ${all.length} עברו`);
process.exit(bad.length ? 1 : 0);
