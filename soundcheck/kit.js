/* סאונדצ'ק, תופים: מה ששמור (30.12, v23). הגדרות, שיאים, מהירות, וקטעים שנטענו. קובץ נפרד מ-drums.js, כי אפשר לשנות את ההגדרות של התופים גם מתוך ביט ואוזן.
   drums.v1 (הגדרות ושיאים), drums.log (סיבובים), והקטעים מקובץ ב-IndexedDB: רק בטלפון. האתר ציבורי, ולכן ליינים משירים לא נכנסים אליו.

   המהירות והשיאים. עד v22 המהירות הייתה 60, 80 או 100 אחוז, והשיא נשמר לפי האחוז ("t1.kick@60"). מ-v23 המהירות היא BPM, בנוב.
   המפתחות הישנים נשארים, ולא מומרים:
   · מהירות שקרובה עד 3 נקודות אחוז ל-60, 80 או 100 ממשיכה את השיא הישן, באותו מפתח. לכן אין שני שיאים לאותה מהירות, ומי שחוזר לגרסה קודמת מוצא הכול.
     ה-3 הן כי נוב אחד משרת את כל השלבים, והקטעים שלהם ב-138, 136 ו-134 BPM: אותו מקום בנוב הוא 60% באחד ו-62% באחר.
   · כל מהירות אחרת מקבלת מפתח לפי ה-BPM ("t1.kick@b110"). גרסאות ישנות מתעלמות ממפתח כזה.
   ברשימת השלבים מוצג השיא הגבוה ביותר והמהירות שלו, ולא רק מה שיש במהירות של עכשיו. אחרת סיבוב קטן של הנוב היה מעלים את השיאים מהמסך. */
"use strict";
(function(){
  const {read, write} = Frame, STEPS=[60,80,100], NEAR=3;
  // mode: 0 מנגן לבד, 1 עם סימון, 2 רק באוזן · guide: הסימון שלפני ההקשה (תווים יורדים או טבעת) · names: שם מתחת לציור · hat: על איזו אצבע ההייהט · backing: שומעים גם מה שלא לוחצים
  // (ברירת מחדל: לא. אוריה, 29.12: ההייהט הרציף נשמע כמו מטרונום ומבלבל) · speed: האחוז שממנו מתחילים קטע שעוד לא כיוונו לו מהירות · bpm: המהירות שנבחרה, לכל שלב ("ct1kick") ולכל קטע שנטען. "course" = המהירות האחת שהייתה עד v27
  const opt={hand:"left", hat:2, mode:1, guide:"notes", names:"", speed:60, bpm:{}, backing:false, orient:"landscape", step:Lines.CHAPTERS[0].list[0], best:{}, fing:"auto"}; // fing: "auto" חלוקת האצבעות לפי הליין, "hat" לפי הבחירה הידנית של ההייהט
  const saved=read("drums.v1")||{};
  { const o=saved, one=(k,list)=>{ if(list.includes(o[k])) opt[k]=o[k]; };
    one("hand",["left","right","both"]); one("hat",[1,2,3,4]); one("mode",[0,1,2]); one("fing",["auto","hat"]); one("guide",["notes","ring"]); one("names",["","en","he"]); one("speed",STEPS); one("backing",[true,false]); one("orient",["landscape","portrait"]);
    if(typeof o.step==="string" && o.step.length<30) opt.step=o.step;
    if(o.best && typeof o.best==="object") for(const [k,v] of Object.entries(o.best)) if(/^[a-z0-9]{1,16}\.[a-z0-9]{1,8}@b?\d{2,3}$/.test(k) && Number.isFinite(v)) opt.best[k]=v;
    if(o.bpm && typeof o.bpm==="object") for(const [k,v] of Object.entries(o.bpm)) if(/^[a-z0-9]{1,16}$/.test(k) && Number.isInteger(v) && v>=10 && v<=400) opt.bpm[k]=v; }

  const Store = {
    db(){ return this._p = this._p || new Promise((ok,no)=>{ const q=indexedDB.open("soundcheck-lines",1);
      q.onupgradeneeded=()=>q.result.createObjectStore("lines",{keyPath:"id"}); q.onsuccess=()=>ok(q.result); q.onerror=()=>no(q.error); }); },
    async run(mode, fn){ const t=(await this.db()).transaction("lines",mode), q=fn(t.objectStore("lines")); return new Promise((ok,no)=>{ t.oncomplete=()=>ok(q.result); t.onerror=t.onabort=()=>no(t.error); }); },
    all(){ return this.run("readonly", s=>s.getAll()); }, put(p){ return this.run("readwrite", s=>s.put(p)); }, del(id){ return this.run("readwrite", s=>s.delete(id)); }
  };
  let mine=[];

  const pieces = () => Lines.PIECES.concat(mine);
  function find(id){ const [p,s]=String(id).split("."), piece=pieces().find(x=>x.id===p), step=piece && piece.steps.find(x=>x.id===s); return step? {piece, step, id} : null; }
  const now = () => find(opt.step) || find(Lines.COURSE[0]);
  const chapter = id => Lines.CHAPTERS.find(c=>c.list.includes(id)) || null; // null = קטע מהטלפון
  const list = id => { const c=chapter(id), p=find(id).piece; return c? c.list : p.steps.map(s=>p.id+"."+s.id); };
  // השלב הבא. אחרי האחרון בפרק מוכן: הראשון בפרק המוכן הבא
  function after(id){ const l=list(id), c=chapter(id), nx=c && Lines.CHAPTERS[Lines.CHAPTERS.indexOf(c)+1]; return find(l[l.indexOf(id)+1] || (nx? nx.list[0] : "")); }

  /* ---------- מה כתוב על המקש ---------- */
  const EN={kick:"Kick",snare:"Snare",clap:"Clap",hat:"Hat",openhat:"Hat",tom:"Tom",cym:"Cymbal",bass:"Bass",piano:"Piano",guitar:"Guitar"};
  const NOTE=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
  const role = r => now().piece.roles.find(x=>x.id===r);
  // בלי שמות: כלום, חוץ ממקשים עם אותו ציור (שני תווים של אותו בס), ששם התו הוא מה שמבדיל ביניהם
  function label(ids, lang=opt.names){
    if(ids.length>1) return lang==="he"? ids.map(r=>role(r).name).join(" ו") : lang? ids.map(r=>EN[role(r).voice]).join(" + ") : "";
    const r=role(ids[0]), twin=now().piece.roles.some(x=>x!==r && x.voice===r.voice), note=twin && Number.isInteger(r.n)? NOTE[r.n%12] : "";
    if(lang==="he" || (twin && !note)) return r.name;
    return lang? (EN[r.voice]+" "+note).trim() : note;
  }
  const hand = (orient=opt.orient) => opt.hand==="both" && orient==="portrait"? "left" : opt.hand; // לאורך תמיד יד אחת
  const keys = (orient=opt.orient) => hand(orient)==="both"? Lines.handsOf(now().piece) : opt.fing==="auto"? Lines.fingersOf(now().piece, orient==="portrait"? 3 : 4) : Lines.keysOf(now().piece, orient==="portrait"? 3 : 4, opt.hat); // לאורך שלושה מקשים (אוריה, 29.12)
  const side = list => hand()==="left"? list : hand()==="right"? list.slice().reverse() : [2,1,0,3].filter(i=>i<list.length).map(i=>list[i]); // מימין לשמאל, כמו על המסך

  /* ---------- מהירות ---------- */
  /* מ-v28 (אוריה, 31.12: המהירות עולה רק כשמצליחים) לכל שלב בקורס מהירות משלו, "ct1hat1". ההתחלה: 60 BPM, ופחות ככל שיש יותר אצבעות.
     מי שכבר הצליח בשלב (מעל 90) ממשיך מהמהירות הגבוהה שבה הצליח. עולה ויורדת רק ב-again() של drums.js או בנוב. קטע מהטלפון: כמו קודם */
  const START=60, EASE=[1,.85,.7,.6];
  const course = p => Lines.PIECES.includes(p), slot = p => course(p)? "c"+now().id.replace(".","") : p.id;
  function first(p){ if(!course(p)) return Math.round(p.bpm*opt.speed/100);
    const {id,step}=now(), done=scores(id).filter(x=>x.pct>90).map(x=>x.bpm); if(done.length) return Math.max(...done);
    const n=keys().filter(ids=>ids.some(r=>step.play.includes(r))).length/(p.pair && hand()==="both"? 2 : 1); // שתי ידיים באותה תבנית: הידיים מתחלפות, וזה לא יותר אצבעות בבת אחת
    return Math.max(range(p)[0], Math.round(Math.min(START, opt.bpm.course||START)*EASE[Math.min(n,4)-1])); }
  const tempo = (p=now().piece) => opt.bpm[slot(p)] || first(p);
  const range = (p=now().piece) => [Math.min(20, Math.round(p.bpm*.6)), Math.max(200, p.bpm)];
  /* ---------- שיאים ---------- */
  function keyOf(id, bpm){ const pct=bpm/find(id).piece.bpm*100, old=STEPS.find(s=>Math.abs(pct-s)<=NEAR); return id+"@"+(old || "b"+bpm); }
  const scores = id => Object.entries(opt.best).filter(([k])=>k.startsWith(id+"@")).map(([k,pct])=>{ const s=k.slice(id.length+1); return {pct, bpm:s[0]==="b"? +s.slice(1) : Math.round(find(id).piece.bpm*s/100)}; });
  const top = id => scores(id).reduce((t,x)=>!t || x.pct>t.pct || (x.pct===t.pct && x.bpm>t.bpm)? x : t, null);

  // שלב נחשב שעבר: סיבוב שלם ב-60% ומעלה, בכל מהירות. אותו סף כמו בביט ובאוזן. בתופים אין נעילה, וזה רק ממלא את התקליט ובוחר את השלב הבא
  const PASS=60, passed = id => { const t=top(id); return !!t && t.pct>=PASS; };
  const save = () => write("drums.v1", opt);
  const change = fn => { fn(opt); save(); if(Kit.onchange) Kit.onchange(); };
  const Kit = window.Kit = {opt, pieces, find, now, role, label, keys, hand, side, after, chapter, list, tempo, range, keyOf, top, passed, save, change,
    legacyBuzz: saved.buzz===false, // אב-הטיפוס שמר רטט לבד
    get mine(){ return mine; },
    pick: id => change(()=>{ opt.step=id; }),
    setTempo(v, done){ opt.bpm[slot(now().piece)]=v; if(done) change(()=>{}); }, // בזמן גרירה רק הערך. שומרים כשעוזבים
    record(id, bpm, acc){ const k=keyOf(id,bpm); if(!(opt.best[k]>=acc)){ opt.best[k]=acc; save(); } },
    async add(file){ if(file.size>400000) throw new Error("הקובץ גדול מדי");
      const p={id:"u"+Date.now().toString(36), ...Lines.parse(await file.text())};
      try{ await Store.put(p); }catch(e){ throw new Error("אין מקום לשמור בטלפון"); }
      mine.push(p); Kit.pick(p.id+"."+p.steps[0].id); return p; },
    async remove(p){ await Store.del(p.id); mine=mine.filter(x=>x!==p); if(!find(opt.step)) Kit.pick(Lines.CHAPTERS[0].list[0]); },
    onchange:null
  };
  Kit.ready = Store.all().then(list=>{ mine=list.flatMap(p=>{ try{ return [{id:p.id, ...Lines.check(p)}]; }catch(e){ return []; } }); }).catch(()=>{});
})();
