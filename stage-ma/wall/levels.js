"use strict";
/* השלבים של קיר הווידאו. הועתקו מ-site/stage/index.html (יחידה 5 שם), עם אותם מפתחות ואותו מחולל,
   כדי שכוכבים שכבר נאספו יישארו על אותם שלבים. לא לשנות מפתחות, סדר הגרלות או אפשרויות בלי לחשוב על זה. */

const PAL = [
  {v:"red",n:"אדום",c:"var(--tint-red)"},{v:"amber",n:"ענבר",c:"var(--tint-amber)"},{v:"cyan",n:"ציאן",c:"var(--tint-cyan)"},
  {v:"congo",n:"קונגו",c:"var(--tint-congo)"},{v:"magenta",n:"מג'נטה",c:"var(--tint-magenta)"}];

// en = המונח הראשי (כמו בקוד של Hydra), he = השורה הקטנה מתחתיו
// more = ערכי ביניים, רק בשלב עם מכוון אחד (start.js). opts נשאר כמו שהיה, כי ממנו מוגרלות המטרות של התרגול
const PARAMS = {
  freq:   {en:"osc · frequency", he:"כמות הפסים (המספר הראשון של osc)", opts:[{v:3,n:"3"},{v:12,n:"12"},{v:40,n:"40"}], more:[{v:6,n:"6"},{v:24,n:"24"}]},
  sync:   {en:"osc · sync", he:"מהירות הפסים (המספר השני של osc)", opts:[{v:0,n:"0"},{v:.1,n:"0.1"},{v:.4,n:"0.4"}], more:[{v:.2,n:"0.2"},{v:.8,n:"0.8"}]},
  offset: {en:"osc · offset", he:"הפרדת הצבעים (המספר השלישי של osc)", opts:[{v:0,n:"0"},{v:.8,n:"0.8"},{v:2,n:"2"}], more:[{v:.4,n:"0.4"},{v:3,n:"3"}]},
  kal:    {en:"kaleid · nSides", he:"כמות הצלעות בקלידוסקופ", opts:[{v:0,n:"Off",h:"בלי"},{v:3,n:"3"},{v:6,n:"6"}], more:[{v:4,n:"4"},{v:8,n:"8"}]},
  src:    {en:"Source", he:"המקור: הפונקציה הראשונה בקוד", opts:[{v:"osc",n:"osc"},{v:"shape",n:"shape"},{v:"noise",n:"noise"}]},
  sides:  {en:"shape · sides", he:"כמות הצלעות של הצורה", opts:[{v:3,n:"3"},{v:4,n:"4"},{v:6,n:"6"}], more:[{v:5,n:"5"},{v:8,n:"8"}]},
  scale:  {en:"noise · scale", he:"גודל הכתמים (מספר קטן נותן כתמים גדולים)", opts:[{v:3,n:"3"},{v:6,n:"6"},{v:10,n:"10"}], more:[{v:2,n:"2"},{v:4,n:"4"}]}, // לא 1: עם kaleid, noise(1) כמעט שחור
  rot:    {en:"rotate · speed", he:"מהירות הסיבוב", opts:[{v:0,n:"Off",h:"בלי"},{v:.1,n:"0.1"},{v:.5,n:"0.5"}], more:[{v:.25,n:"0.25"},{v:1,n:"1"}]},
  tint:   {en:"color", he:"צבע התמונה", swatch:true, opts:[{v:"none",n:"בלי"},...PAL]},
  // v9: מה שחסר לפי הביקורת. לא נכנסים להגרלת התרגול (GEN_KEYS), כדי שהשלבים הקיימים לא ישתנו
  soft:   {en:"shape · smoothing", he:"רכות הקצה של הצורה (המספר השלישי של shape)", opts:[{v:.01,n:"0.01"},{v:.2,n:"0.2"},{v:.5,n:"0.5"}], more:[{v:.1,n:"0.1"},{v:.35,n:"0.35"}]},
  nspd:   {en:"noise · speed", he:"מהירות הכתמים (המספר השני של noise)", opts:[{v:0,n:"0"},{v:.1,n:"0.1"},{v:.4,n:"0.4"}], more:[{v:.2,n:"0.2"},{v:.8,n:"0.8"}]},
  ang:    {en:"rotate · angle", he:"זווית ההטיה (המספר הראשון של rotate)", opts:[{v:0,n:"0"},{v:.8,n:"0.8"},{v:1.6,n:"1.6"}], more:[{v:.4,n:"0.4"},{v:1.2,n:"1.2"}]},
  inv:    {en:"invert · amount", he:"היפוך הצבעים: בהיר נהיה כהה", opts:[{v:0,n:"Off",h:"בלי"},{v:1,n:"1"}], more:[{v:.25,n:"0.25"},{v:.75,n:"0.75"}]},
  mod:    {en:"modulate · amount", he:"עוצמת העיוות לפי noise", opts:[{v:0,n:"Off",h:"בלי"},{v:.1,n:"0.1"},{v:.5,n:"0.5"}], more:[{v:.25,n:"0.25"},{v:1,n:"1"}]},
};
const WALL_KEYS = ["src","freq","sync","offset","sides","soft","scale","nspd","ang","rot","kal","tint","inv","mod"];
const GEN_KEYS = ["src","freq","sync","offset","sides","scale","rot","kal","tint","mod"]; // ההגרלה של שלבי התרגול. לא להוסיף כאן
const WALL_DEF = {src:"osc",freq:12,sync:.1,offset:.8,sides:4,soft:.01,scale:6,nspd:.1,ang:0,rot:0,kal:0,tint:"none",inv:0,mod:0};
const TINT = {red:[1,.15,.2],amber:[1,.6,.1],cyan:[.1,.9,1],congo:[.5,.25,1],magenta:[1,.2,.9]};

// הכלל מ-4.12 (קריסות ב-Pixel): noise אף פעם לא עובר modulate ב-noise. לא מצויר, לא בקוד, לא פרמטר ולא מטרה.
const NOISE_NO_MOD = true;
const useMod = p => !!p.mod && !(NOISE_NO_MOD && p.src==="noise");
// פרמטר נחשב רק כשהפונקציה שלו בשרשרת
function wallRelevant(k,p){ if(k==="freq"||k==="sync"||k==="offset") return p.src==="osc"; if(k==="sides") return p.src==="shape"; if(k==="scale"||k==="nspd") return p.src==="noise"; if(k==="soft") return p.src==="shape";
  if(k==="mod") return !(NOISE_NO_MOD && p.src==="noise");
  if(k==="kal") return p.src!=="shape"; // kaleid משאיר את התמונה בפינה, וצורה במרכז נעשית שחורה
  return true; }

const FN_INFO = {
  shape:"<b>shape</b>(צלעות, רדיוס, ריכוך) מצייר צורה אחת במרכז: 3 משולש, 4 ריבוע, 6 משושה.",
  noise:"<b>noise</b>(גודל, מהירות) מצייר רעש רך שזז כמו עשן. מספר קטן נותן כתמים גדולים.",
  invert:"<b>invert</b>(כמות) הופך צבעים: לבן נהיה שחור.",
  rotate:"<b>rotate</b>(זווית, מהירות) מסובב את כל התמונה. המספר השני קובע את מהירות הסיבוב.",
  color:"<b>color</b>(אדום, ירוק, כחול) צובע את התמונה. כל מספר בין 0 ל-1.",
  modulate:"<b>modulate</b>(תמונה, כמות) מעוות את התמונה לפי תמונה אחרת. כאן לפי noise.",
};
function wallFns(p, open=[]){ const f=[];
  if(p.src==="shape"||open.includes("sides")||open.includes("src")) f.push("shape");
  if(p.src==="noise"||open.includes("scale")||open.includes("src")) f.push("noise");
  if(p.rot||p.ang||open.includes("rot")) f.push("rotate");
  if(p.inv||open.includes("inv")) f.push("invert");
  if((p.tint&&p.tint!=="none")||open.includes("tint")) f.push("color");
  if(p.mod||open.includes("mod")) f.push("modulate");
  return f; }

const LEVELS = [
  {key:"12",open:["freq"],t:{freq:40,sync:.1,offset:2,kal:0},
   tip:"<b>osc</b> ב-Hydra מצייר פסים. המספר הראשון קובע כמה פסים יש. הקוד שלך מופיע ליד הקיר."},
  {key:"13",open:["freq","offset"],t:{freq:3,sync:.1,offset:0,kal:0},
   tip:"המספר השלישי מזיז את ערוצי הצבע זה מזה: 0 נותן אפור, 2 נותן קשת. כמו אפקט קשת על RGB."},
  {key:"14",open:["sync","offset"],t:{freq:12,sync:.4,offset:.8,kal:0},
   tip:"המספר השני קובע את מהירות התנועה, ו-0 מקפיא את התמונה."},
  {key:"15",open:["freq","sync","offset","kal"],t:{freq:12,sync:.1,offset:2,kal:6},
   tip:"<b>kaleid</b> מקפל את התמונה כמו קלידוסקופ, למספר צלעות שבוחרים."},
  {key:"w1",open:["sides"],t:{src:"shape",sides:3,rot:.1},
   tip:"<b>shape</b> מצייר צורה אחת במרכז. המספר הראשון קובע כמה צלעות יש: 3 משולש, 4 ריבוע, 6 משושה. כאן היא גם מסתובבת לאט."},
  {key:"w2",open:["scale"],t:{src:"noise",scale:10},
   tip:"<b>noise</b> הוא רעש רך שזז כמו עשן. המספר הראשון קובע את הגודל: מספר קטן נותן כתמים גדולים, מספר גדול נותן גרגרים קטנים."},
  {key:"w3",open:["rot"],t:{src:"osc",freq:12,sync:0,offset:.8,rot:.5},
   tip:"<b>rotate</b> מסובב את כל התמונה. המספר השני קובע את מהירות הסיבוב, ו-0 משאיר אותה עומדת. כאן הפסים קפואים, אז רואים רק את הסיבוב."},
  {key:"w4",open:["tint"],t:{src:"osc",freq:12,offset:0,tint:"cyan"},
   tip:"<b>color</b> צובע את התמונה. שלושה מספרים: אדום, ירוק, כחול. על פסים אפורים (הפרש צבע 0) הגוון נראה הכי ברור."},
  {key:"w5",open:["mod"],t:{src:"shape",sides:4,mod:.5},
   tip:"<b>modulate</b> מעוות תמונה אחת לפי תמונה אחרת. כאן ריבוע מתעוות לפי noise, והמספר קובע כמה."},
].map(l=>({...l, bpm:118}));

// v9: כל דבר חדש = חזרה על הקודם, אז החדש (ניחוש ואז לוח), ואז כתיבה בקוד (write). אחרי צורות וצבע: ריכוך נשאר בפרק, השאר ב"תנועה והיפוך"
LEVELS.push(...[
  {key:"soft-r",open:["sides"],t:{src:"shape",sides:6},tip:"<b>חזרה</b> על shape: כמה צלעות יש לצורה במטרה?"},
  {key:"soft-1",open:["soft"],t:{src:"shape",sides:4,soft:.5},tip:"<b>חדש: ריכוך.</b> המספר השלישי ב-shape קובע כמה הקצה רך, ו-0.01 נותן קצה חד."},
  {key:"soft-w",open:["soft"],write:true,t:{src:"shape",sides:3,soft:.2},tip:"עכשיו <b>כותבים</b>: משנים בקוד את המספר השלישי של shape."},
  {key:"nspd-r",open:["scale"],t:{src:"noise",scale:3},tip:"<b>חזרה</b> על noise: מתאימים את גודל הכתמים למטרה."},
  {key:"nspd-1",open:["nspd"],t:{src:"noise",scale:3,nspd:.4},tip:"<b>חדש: מהירות של noise.</b> המספר השני קובע אותה, וב-0 הכתמים עומדים."},
  {key:"nspd-w",open:["nspd"],write:true,t:{src:"noise",scale:6,nspd:0},tip:"<b>כותבים</b> את המספר השני של noise."},
  {key:"ang-r",open:["rot"],t:{src:"osc",freq:12,sync:0,rot:.1},tip:"<b>חזרה</b> על rotate: מתאימים את מהירות הסיבוב, שהיא המספר השני."},
  {key:"ang-1",open:["ang"],t:{src:"osc",freq:12,sync:0,ang:.8},tip:"<b>חדש: זווית.</b> המספר הראשון ב-rotate מטה את התמונה ומשאיר אותה עומדת. 1.6 הוא בערך רבע סיבוב."},
  {key:"ang-w",open:["ang"],write:true,t:{src:"osc",freq:12,sync:0,ang:1.6},tip:"<b>כותבים</b> את המספר הראשון של rotate."},
  {key:"inv-r",open:["tint"],t:{src:"osc",freq:12,offset:0,tint:"red"},tip:"<b>חזרה</b> על color: באיזה צבע צבועה המטרה?"},
  {key:"inv-1",open:["inv"],t:{src:"shape",sides:4,inv:1},tip:"<b>חדש: invert.</b> הופך את הצבעים: לבן לשחור ושחור ללבן. המספר קובע כמה להפוך."},
  {key:"inv-w",open:["inv"],write:true,t:{src:"osc",freq:12,offset:0,tint:"cyan",inv:1},tip:"<b>כותבים</b> את המספר בתוך invert."},
].map(l=>({...l, bpm:118})));
const MANUAL=LEVELS.length;

// שלבי תרגול: מחוללים, עד 32. כל שלב נזרע לפי המפתח שלו, ולכן הוא תמיד אותו שלב.
{ const count = 23; // כמו קודם: המפתחות g4.1 עד g4.23
  for(let n=0;n<count;n++){ const tier=n/(count-1); LEVELS.push({key:`g4.${n+1}`, gen:true, tier, open:[], bpm:118+2*Math.round(tier*5)}); } }
LEVELS.forEach((l,i)=>{ l.name=String(i+1); });

function rng(str){ let h=2166136261; for(let i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619); }
  return ()=>{ h=(h+0x6D2B79F5)|0; let t=Math.imul(h^h>>>15,1|h); t=(t+Math.imul(t^t>>>7,61|t))^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const SHORT = {soft:"shape smoothing",nspd:"noise speed",ang:"rotate angle",inv:"invert",freq:"osc frequency",sync:"osc sync",offset:"osc offset",kal:"kaleid",sides:"shape sides",scale:"noise scale",rot:"rotate",tint:"color",mod:"modulate"};
const shortName = k => SHORT[k]||PARAMS[k].en;
// כמה מכוונים פתוחים בשלב תרגול, ואילו. יש רק שלושה מקורות, ולבד "אחד הצידה" תמיד פוגע (start.js), ולכן נוסף הגוון, שנראה בכל מקור
const genCount = L => 1+Math.round(L.tier*3);
function openSet(keys){ const o=[...keys].sort((a,b)=>WALL_KEYS.indexOf(a)-WALL_KEYS.indexOf(b)); return o.join()==="src"? ["src","tint"] : o; }
// המטרה של שלב תרגול, נבנית בפעם הראשונה שמשחקים בו
// שים לב: המיון האקראי (sort למטה) תלוי בגרסת הדפדפן, ולכן המכוונים הפתוחים יכולים להשתנות איתה. המבחן בודק את כל הצירופים
function genTarget(L){
  if(L.t) return L.t;
  const r=rng(L.key+"/t"), pick=a=>a[Math.floor(r()*a.length)];
  const w={...WALL_DEF, src:pick(["osc","osc","shape","noise"])};
  ["freq","sync","offset","sides","scale","kal"].forEach(k=>{ w[k]=pick(PARAMS[k].opts).v; });
  w.rot= r()<.4? pick([.1,.5]) : 0; w.tint= r()<.4? pick(Object.keys(TINT)) : "none"; w.mod= r()<.35? pick([.1,.5]) : 0;
  if(NOISE_NO_MOD && w.src==="noise") w.mod=0; // אחרי כל ההגרלות, כדי ששאר השלבים לא ישתנו
  if(w.src==="shape") w.kal=0;
  const cand=GEN_KEYS.filter(k=> wallRelevant(k,w) && !(k==="kal"&&w.src==="shape")).sort(()=>r()-.5);
  L.open=openSet(cand.slice(0, genCount(L)));
  L.t=w; L.tip="<b>תרגול:</b> משנים את מה שמופיע בלוח, עד שהתמונה נראית כמו המטרה.";
  return w;
}
