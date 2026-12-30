/* סאונדצ'ק, תופים: כל סיבוב, הקשה אחר הקשה (30.12, v24). כדי להבין אחר כך מה קשה ביחס לליין שמתנגן, ולאיזו אצבע.
   ב-IndexedDB נפרד (soundcheck-runs), כדי שגרסה קודמת עדיין תפתח את הקטעים שנטענו. drums.log הקיים ממשיך כרגיל.
   רשומה, מבנה 1:
     v מספר המבנה · ts זמן, וגם המזהה · id שלב · only תרגול של תפקיד אחד · whole הסיבוב נגמר · mode, guide, backing איך ניגנו · acc ציון
     bpm המהירות בסוף · tempo [[פעמה, BPM]...] · hand יד · orient · keys [[תפקידים]...] לפי אצבעות, מהמורה אל הזרת · lat הכיול
     hits  [[פעמה, תפקידים עם "+", מקש, סטייה באלפיות או null כשהוחמצה, ואם לחצו באצבע השנייה של אותו צליל: המקש שלחצו]...]      סטייה חיובית = מאוחר
     extra [[פעמה, מקש]...]                                                     לחיצות מיותרות */
"use strict";
(function(){
  const V=1, MAX=1000, B64=/^[A-Za-z0-9+/=]+$/;
  let db=null;
  const open = () => db = db || new Promise((ok,no)=>{ const q=indexedDB.open("soundcheck-runs",1);
    q.onupgradeneeded=()=>q.result.createObjectStore("runs",{keyPath:"ts"}); q.onsuccess=()=>ok(q.result); q.onerror=()=>{ db=null; no(q.error); }; });
  async function tx(mode, fn){ const t=(await open()).transaction("runs",mode), out={}; fn(t.objectStore("runs"), out);
    return new Promise((ok,no)=>{ t.oncomplete=()=>ok(out.q && out.q.result); t.onerror=t.onabort=()=>no(t.error); }); }
  const all = () => tx("readonly", (s,o)=>{ o.q=s.getAll(); });
  // שומר, ומוחק את הישנים ביותר מעבר לתקרה, באותה פעולה
  const put = list => tx("readwrite", s=>{ for(const r of list) s.put(r); const k=s.getAllKeys(); k.onsuccess=()=>k.result.slice(0,-MAX).forEach(x=>s.delete(x)); });

  let last=0;
  function save(run, o){ // run מ-Lines, אחרי שנגמר. o = שאר השדות. until = עד איפה ניגנו, בשניות
    const {until, ...rest}=o, beat=x=>Math.round(x*1000)/1000; last=Math.max(Date.now(), last+1);
    const seen=run.targets.filter(g=>g.off!==null || g.t<=until-Lines.WIDE);
    return put([{v:V, ts:last, ...rest, tempo:run.segs.map(s=>[s.b, Math.round(60/s.sec)]), keys:run.keys.map(k=>k.slice()),
      hits:seen.map(g=>[beat(g.b), g.roles.join("+"), g.key, g.off===null? null : Math.round(g.off*1000), ...(g.via!==undefined? [g.via] : [])]), extra:run.extras.map(x=>[beat(Lines.beatAt(run,x.t)), x.key])}]);
  }

  /* ---------- גיבוי: gzip בתוך הקוד הרגיל ---------- */
  const pipe = (data, s) => new Response(new Blob([data]).stream().pipeThrough(s));
  async function pack(list){ const a=new Uint8Array(await pipe(JSON.stringify(list), new CompressionStream("gzip")).arrayBuffer()); let s=""; for(let i=0;i<a.length;i+=32768) s+=String.fromCharCode(...a.subarray(i,i+32768)); return btoa(s); }
  // limit = כמה תווים מותר. קוד שמעתיקים חייב להישאר קטן, ולכן נכנסים אליו הסיבובים החדשים. בקובץ נכנס הכול
  async function backup(limit=Infinity){ let list=await all(); while(list.length){ const s=await pack(list); if(s.length<=limit) return s; list=list.slice(-Math.min(list.length-1, Math.floor(list.length*limit/s.length*.9))||list.length); } return ""; }
  const word = (x,n) => typeof x==="string" && x.length<=n && !/[<>]/.test(x);
  const good = r => !!r && r.v===V && Number.isFinite(r.ts) && word(r.id,40) && Array.isArray(r.keys) && Array.isArray(r.tempo) && Array.isArray(r.hits) && r.hits.length<=8000 && r.hits.every(h=>Array.isArray(h) && Number.isFinite(h[0]) && word(h[1],160) && Number.isInteger(h[2]) && (h[3]===null || Number.isFinite(h[3])))
    && Array.isArray(r.extra) && r.extra.every(x=>Array.isArray(x) && x.every(Number.isFinite));
  // משלים ולא מחליף: סיבוב מזוהה לפי הזמן שלו, ולכן שחזור לא מוחק סיבובים שלא היו בקוד
  async function restore(s){ if(typeof s!=="string" || !B64.test(s)) throw new Error("bad runs");
    const list=await pipe(Uint8Array.from(atob(s),c=>c.charCodeAt(0)), new DecompressionStream("gzip")).json(); if(!Array.isArray(list)) throw new Error("bad runs");
    const ok=list.filter(good); if(ok.length) await put(ok); return ok.length; }

  window.Runs={V, MAX, all, put, save, backup, restore};
})();
