// נקודת הכניסה: טוען את הנתונים ומנתב לפי ה-hash. ?test=1 מריץ את הבדיקות במקום המסכים.
import { FixtureLibrary } from "./fixtures.js";
import { homeScreen, showUnit } from "./home.js";
import "./align.js";
import { playScreen, enter } from "./play.js";
import { initBook } from "./book.js";
import { fromHome } from "./nav.js";

const root = document.getElementById("app");
// נפתחים על הלשונית שבה היית, Console או Wall (אוריה, 31.12). רק בפתיחת האפליקציה, ולא כשחוזרים מהקיר
const TAB = "stage-ma:tab";
try {
  const first = !sessionStorage.getItem(TAB); sessionStorage.setItem(TAB, "1");
  if (first && !location.hash && !location.search && localStorage.getItem(TAB) === "wall") location.replace("wall/"); else localStorage.setItem(TAB, "console");
} catch { /* מצב פרטי: נפתחים בקונסולה */ }
addEventListener("pageshow", e => { if (!e.persisted) return; root.classList.remove("leave"); try { localStorage.setItem(TAB, "console"); } catch { /* כנ"ל */ } }); // חזרה מהקיר בלי טעינה מחדש
const load = async name => { const r = await fetch(`data/${name}.json`); if (!r.ok) throw new Error(`data/${name}.json: ${r.status}`); return r.json(); };
const loadAll = async () => { const [fixtures, rigs, units, book] = await Promise.all(["fixtures", "rigs", "units", "book"].map(load)); return { fixtures, rigs, units, book }; };

async function runTestPage() {
  const status = document.createElement("p"), list = document.createElement("ul");
  status.id = "status"; status.textContent = "בודק..."; root.className = "tests"; root.replaceChildren(status, list);
  try {
    const [{ runTests }, { runStageTests }, data] = await Promise.all([import("../tests/engine.test.js"), import("../tests/stages.test.js"), loadAll()]);
    const all = [...runTests(data), ...runStageTests(data)], bad = all.filter(r => !r.ok);
    list.replaceChildren(...[...bad, ...all.filter(r => r.ok)].map(r => { const li = document.createElement("li"); li.textContent = r.ok ? r.name : `${r.name}: ${r.error}`; li.classList.toggle("bad", !r.ok); return li; }));
    status.textContent = `${all.length - bad.length} מתוך ${all.length} עברו`;
    document.documentElement.dataset.test = bad.length ? "fail" : "pass"; // הסימן שהבדיקה ב-headless מחפשת
  } catch (e) {
    status.textContent = `הבדיקות לא רצו: ${e.message}`;
    document.documentElement.dataset.test = "error";
  }
}

async function start() {
  const raw = await loadAll(), data = { ...raw, lib: new FixtureLibrary(raw.fixtures) };
  initBook(data);
  const stages = data.units.units.flatMap(u => u.stages);
  const route = () => {
    const i = stages.findIndex(s => s.id === location.hash.slice(1));
    document.querySelectorAll("dialog").forEach(d => d.remove());
    document.querySelector(".toast")?.remove();
    delete root.dataset.stage;
    window.scrollTo(0, 0);
    if (i < 0) { root.className = "home"; homeScreen({ root, data }); }
    else { if (root.className === "home") fromHome(); root.className = "play"; const unit = data.units.units.find(u => u.stages.includes(stages[i])); showUnit(unit.n, stages[i].id); enter(stages[i].id); playScreen({ root, data, stage: stages[i], next: stages[i + 1]?.id, unit }); }
  };
  addEventListener("hashchange", route);
  route();
}

if (new URLSearchParams(location.search).get("test") === "1") runTestPage();
else {
  // גרסה חדשה השתלטה: מרעננים פעם אחת, ורק מהבית ובלי חלון פתוח. באמצע שלב הגרסה החדשה תופיע בפתיחה הבאה.
  if (navigator.serviceWorker?.controller) {
    let done = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (done || root.className !== "home" || document.querySelector("dialog[open]")) return;
      done = true; location.reload();
    });
  }
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { /* בלי התקנה ובלי עבודה ללא רשת, אבל האפליקציה עובדת */ });
  // הקיר יושב ב-wall/ עם service worker משלו. נרשם גם מכאן, כדי שיעבוד בלי רשת לפני הביקור הראשון בו
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("wall/sw.js").catch(() => {});
  start().catch(e => { root.textContent = `האפליקציה לא נטענה: ${e.message}. נסה לרענן.`; });
}
