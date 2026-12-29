/* תופים, פרק היעד של ביט (29.12). מקשים ביד אחת, בלי אגודל, שורה ישרה.
   לפי ההחלטות של אוריה מ-29.12: במסך רק ▶ וגלגל הגדרות. על המקש ציור של הכלי, תווים יורדים אליו, ופגיעה = המקש בהיר לרגע.
   הפירוט רק בסיכום: אחוז, משפט אחד שאומר מה לתקן, וציון לכל מקש.
   התוכן והשיפוט ב-lines.js, הצלילים ב-voices.js. כאן: מסך, שעון, הגדרות, כיול ושמירה.
   נשמר בטלפון: drums.v1 (הגדרות ושיאים), drums.log (סיבובים), drums.lat (הכיול של התופים בלבד, לא זה של ביט), וקטעים שנטענו מקובץ ב-IndexedDB. */
"use strict";
(function(){
  const $ = id => document.getElementById(id);
  const FINGERS = ["אצבע","אמה","קמיצה","זרת"];
  const el = (tag, attrs, ...kids) => { const e=document.createElement(tag);
    for(const [k,v] of Object.entries(attrs||{})) if(k==="onclick") e.onclick=v; else if(k==="svg") e.innerHTML=icon(v); else if(v!==false && v!=null) e.setAttribute(k,v);
    e.append(...kids.filter(x=>x!=null && x!==false)); return e; };

  /* ---------- שמירה ---------- */
  // speed באחוזים · mode: 0 מנגן לבד, 1 עם סימון, 2 רק באוזן · guide: הסימון שלפני ההקשה (תווים יורדים או טבעת) · names: שם מתחת לציור · hat: על איזו אצבע ההייהט · backing: שומעים גם מה שלא לוחצים
  // (ברירת מחדל: לא. אוריה, 29.12: ההייהט הרציף נשמע כמו מטרונום ומבלבל)
  const opt = {hand:"left", hat:2, mode:1, guide:"notes", names:"", speed:60, backing:false, orient:"landscape", step:Lines.COURSE[0], best:{}};
  const read = k => { try{ return JSON.parse(localStorage.getItem(k)); }catch(e){ return null; } };
  const write = (k,v) => { try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} };
  const S = {vol:.8, hap:true};
  { const o=read("drums.v1")||{}, one=(k,list)=>{ if(list.includes(o[k])) opt[k]=o[k]; };
    one("hand",["left","right"]); one("hat",[1,2,3,4]); one("mode",[0,1,2]); one("guide",["notes","ring"]); one("names",["","en","he"]); one("speed",[60,80,100]); one("backing",[true,false]); one("orient",["landscape","portrait"]);
    if(typeof o.step==="string" && o.step.length<30) opt.step=o.step;
    if(o.best && typeof o.best==="object") for(const [k,v] of Object.entries(o.best)) if(/^[a-z0-9]{1,16}\.[a-z0-9]{1,8}@\d{2,3}$/.test(k) && Number.isFinite(v)) opt.best[k]=v;
    if(o.buzz===false) S.hap=false; } // אב-הטיפוס שמר רטט לבד. מעכשיו הוא משותף לכל סאונדצ'ק, כמו העוצמה
  SC.apply(S,"hap");
  const save = () => write("drums.v1", opt);
  let lat = (o => o && Number.isFinite(o.ms) && Math.abs(o.ms)<=400? o : null)(read("drums.lat"));
  const LOG_MAX=300;
  function log(e){ const a=read("drums.log"), list=Array.isArray(a)? a : []; list.push({ts:Date.now(), ...e}); write("drums.log", list.slice(-LOG_MAX)); }

  /* קטעים מקובץ: רק בטלפון. האתר ציבורי, ולכן ליינים משירים לא נכנסים אליו */
  const Store = {
    db(){ return this._p = this._p || new Promise((ok,no)=>{ const q=indexedDB.open("soundcheck-lines",1);
      q.onupgradeneeded=()=>q.result.createObjectStore("lines",{keyPath:"id"}); q.onsuccess=()=>ok(q.result); q.onerror=()=>no(q.error); }); },
    async run(mode, fn){ const t=(await this.db()).transaction("lines",mode), q=fn(t.objectStore("lines")); return new Promise((ok,no)=>{ t.oncomplete=()=>ok(q.result); t.onerror=t.onabort=()=>no(t.error); }); },
    all(){ return this.run("readonly", s=>s.getAll()); }, put(p){ return this.run("readwrite", s=>s.put(p)); }, del(id){ return this.run("readwrite", s=>s.delete(id)); }
  };
  let mine=[]; // הקטעים שנטענו

  /* ---------- מה מנגנים עכשיו ---------- */
  const pieces = () => Lines.PIECES.concat(mine);
  function find(id){ const [p,s]=String(id).split("."), piece=pieces().find(x=>x.id===p), step=piece && piece.steps.find(x=>x.id===s); return step? {piece, step, id} : null; }
  const now = () => find(opt.step) || find(Lines.COURSE[0]);
  function after(id){ const {piece}=find(id), list=Lines.COURSE.includes(id)? Lines.COURSE : piece.steps.map(s=>piece.id+"."+s.id); return find(list[list.indexOf(id)+1]); }
  const best = id => opt.best[id+"@"+opt.speed];
  const keysNow = () => Lines.keysOf(now().piece, opt.orient==="portrait"? 3 : 4, opt.hat); // לאורך שלושה מקשים (אוריה, 29.12)
  const role = r => now().piece.roles.find(x=>x.id===r);

  /* ---------- סאונד ושעון ---------- */
  let ctx=null, bus=null;
  function audio(){
    if(!ctx){ ctx=new AudioContext({latencyHint:"interactive"});
      const o=ctx.createOscillator(), g=ctx.createGain(); g.gain.value=0; o.connect(g).connect(ctx.destination); o.start(); } // שומר את שעון האודיו רץ
    if(ctx.state!=="running") ctx.resume();
    if(!bus){ bus=ctx.createGain(); bus.gain.value=S.vol; const c=ctx.createDynamicsCompressor(); c.threshold.value=-10; bus.connect(c).connect(ctx.destination); bus.end=c; }
  }
  function hush(){ if(!bus) return; const b=bus; bus=null; b.gain.setTargetAtTime(0,ctx.currentTime,.01); setTimeout(()=>b.end.disconnect(),80); } // גם מה שכבר תוזמן
  // מה שהרמקול מנגן עכשיו (כמו בביט): הטבעות והשיפוט צמודים למה ששומעים
  function heard(){
    const ts=ctx.getOutputTimestamp && ctx.getOutputTimestamp();
    if(ts && ts.contextTime>0 && ts.performanceTime>0) return ts.contextTime+(performance.now()-ts.performanceTime)/1000;
    return ctx.currentTime-(ctx.outputLatency || ctx.baseLatency || 0);
  }
  const heardAt = e => heard()-(e.timeStamp>1e3? Math.max(0,(performance.now()-e.timeStamp)/1000) : 0);
  const buzz = () => { if(S.hap && navigator.vibrate) navigator.vibrate(8); };
  const voice = (r, t, e, sec) => Voices.play(ctx, bus, r.voice, t, {n:e.n!==undefined && e.n!==null? e.n : r.n, d:(e.d||.5)*sec});

  /* ---------- מקשים ---------- */
  const EN={kick:"Kick",snare:"Snare",clap:"Clap",hat:"Hi-hat",openhat:"Hi-hat",tom:"Tom",cym:"Cymbal",bass:"Bass",piano:"Piano",guitar:"Guitar"};
  const NOTE={en:["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"], he:["דו","דו דיאז","רה","רה דיאז","מי","פה","פה דיאז","סול","סול דיאז","לה","לה דיאז","סי"]};
  // מה כתוב על המקש. בלי שמות: כלום, חוץ ממקשים עם אותו ציור (שני תווים של אותו בס), ששם התו הוא מה שמבדיל ביניהם
  function label(ids, lang=opt.names){
    if(ids.length>1) return lang==="he"? ids.map(r=>role(r).name).join(" ו") : lang? ids.map(r=>EN[role(r).voice]).join(" + ") : "";
    const r=role(ids[0]), twin=now().piece.roles.some(x=>x!==r && x.voice===r.voice), note=twin && Number.isInteger(r.n)? NOTE[lang==="he"? "he" : "en"][r.n%12] : "";
    if(lang==="he" || (twin && !note)) return r.name;
    return lang? (EN[r.voice]+" "+note).trim() : note;
  }
  const drawings = ids => { const s=el("span",{class:"insts"+(ids.length>1? " two" : "")}); s.innerHTML=[...new Set(ids.map(r=>role(r).voice))].slice(0,2).map(inst).join(""); return s; };
  const RINGS=5, NOTES=16;
  let pads=[], fallH=0;
  function build(){
    const keys=keysNow(), {step}=now(), box=$("keys");
    box.className="keys "+opt.hand+(keys.length<4? " three" : ""); box.textContent="";
    pads=keys.map((ids,i)=>{
      const live=ids.filter(r=>step.play.includes(r)), on=live.length? live : ids, text=label(on);
      const key=el("button",{class:"round dkey"+(live.length? "" : " off")+(text? " named" : ""), type:"button","aria-label":on.map(r=>role(r).name).join(" ו")+", "+FINGERS[i]}, drawings(on), text? el("b",{},text) : null);
      const notes=opt.guide==="notes", marks=Array.from({length:notes? NOTES : RINGS},()=>el("div",{class:notes? "note" : "ring"}));
      const slot=el("div",{class:"slot"}, ...(notes? [el("div",{class:"lane"},...marks)] : marks), key);
      key.addEventListener("pointerdown", e=>{ e.preventDefault(); press(e,i); });
      key.addEventListener("click", e=>{ if(e.detail===0) press(e,i); }); // מקלדת וקורא מסך
      box.appendChild(slot); return {key, marks, on, i:0, lead:1};
    });
    measure();
  }
  // כמה מקום יש מעל המקשים: משם התווים יורדים
  function measure(){ const slot=$("keys").querySelector(".slot"); if(!slot) return; fallH=Math.max(60, slot.getBoundingClientRect().top-$("fall").getBoundingClientRect().top); $("keys").style.setProperty("--fall",fallH+"px");
    if(run) pads.forEach(p=>p.lead=lead(p)); }
  addEventListener("resize", ()=>measure());
  // השקיעה מיד, בכל לחיצה. ההבזק רק בפגיעה
  function sink(k){ k.classList.add("down"); clearTimeout(k._d); k._d=setTimeout(()=>k.classList.remove("down"),110); }
  function flash(k){ k.classList.add("hit"); clearTimeout(k._h); k._h=setTimeout(()=>k.classList.remove("hit"),100); }
  function press(e,i){
    const p=pads[i]; sink(p.key); buzz();
    if(!run){ audio(); const sec=60/now().piece.bpm; p.on.forEach(r=>voice(role(r), ctx.currentTime, {}, sec)); flash(p.key); return; } // לפני שמתחילים: שומעים מה יש בכל מקש
    if(opt.mode===0) return;
    const t=heardAt(e)-run.t0-(lat? lat.ms/1000 : 0);
    if(t>-Lines.WIDE && t<run.end+Lines.WIDE && Lines.tap(run,i,t)) flash(p.key);
  }

  /* ---------- סיבוב ---------- */
  let run=null, timer=0, raf=0, wake=null;
  // only = תרגול של תפקיד אחד מתוך השלב ("רק ההייהט"): לוחצים רק אותו, ושומעים את כל השלב, כי הייהט לבד נשמע כמו מטרונום
  async function start(only){
    audio(); fit(); const go=()=>begin(only);
    if(opt.mode!==0 && !lat) return calibrate(go);
    go();
  }
  // כמה זמן מראש רואים את המכה. תווים: לפי הגובה, כדי שהמהירות על המסך תהיה נוחה. טבעות: פעמה וחצי, ופחות כשהמכות צפופות
  const lead = p => opt.guide==="notes"? Math.min(1.4, Math.max(.85, fallH/330)) : Math.min(1.5*run.sec, Math.max(.75*run.sec, 2.5*p.gap));
  function begin(only){
    if(run) return; audio();
    const {piece,step,id}=now(), sec=60/piece.bpm*100/opt.speed, reps=Math.max(1,Math.ceil(20/(piece.beats*sec))), play=only? [only] : step.play;
    run=Lines.makeRun(piece, play, keysNow(), sec, reps);
    run.id=id; run.only=only||null; run.sec=sec; run.fade=opt.mode===1 && step.cue? step.cue*sec : Infinity; run.t0=ctx.currentTime+.5+4*sec;
    run.sound=[]; for(let i=0;i<4;i++) run.sound.push({t:(i-4)*sec, count:true, first:i===0});
    for(let l=0;l<reps;l++) for(const e of piece.events) if(opt.backing || step.play.includes(e.r)) run.sound.push({t:(l*piece.beats+e.t)*sec, e, r:role(e.r)});
    run.next=0; mark();
    pads.forEach((p,k)=>{ p.i=0; p.list=run.targets.filter(g=>g.key===k); p.gap=run.gap[k]; }); measure();
    schedule(); timer=setInterval(schedule,25); raf=requestAnimationFrame(draw);
    navigator.wakeLock && navigator.wakeLock.request("screen").then(w=>{ if(run) wake=w; else w.release(); }).catch(()=>{});
  }
  function schedule(){
    while(run.next<run.sound.length && run.t0+run.sound[run.next].t<ctx.currentTime+.15){
      const s=run.sound[run.next++], t=Math.max(run.t0+s.t, ctx.currentTime);
      if(s.count) Voices.count(ctx,bus,t,s.first); else voice(s.r,t,s.e,run.sec);
    }
  }
  function draw(){
    const t=heard()-run.t0;
    pads.forEach(p=>{
      while(p.i<p.list.length && p.list[p.i].t<=t){ if(opt.mode===0) flash(p.key); p.i++; }
      p.marks.forEach((m,n)=>{ const g=opt.mode!==2 && p.list[p.i+n], d=g? (g.t-t)/p.lead : 2, a=g? Math.min(1,(run.fade-g.t)/(4*run.sec)) : 0; // a: בשלבים מתקדמים הסימון דוהה, ונשארת האוזן
        if(d>=1 || a<=0 || g.off!==null){ if(m.on!==0){ m.on=0; m.style.opacity="0"; } return; }
        m.on=1; if(opt.guide==="notes"){ m.style.opacity=String(a); m.style.transform=`translateY(${(-d*fallH).toFixed(1)}px)`; }
        else { m.style.opacity=String(((1-d)*.95+.05)*a); m.style.transform=`scale(${1+d*.5})`; } });
    });
    if(t>run.end+.35) return finish(Infinity);
    raf=requestAnimationFrame(draw);
  }
  function halt(){ const r=run; run=null; clearInterval(timer); cancelAnimationFrame(raf); hush(); if(wake){ wake.release().catch(()=>{}); wake=null; }
    pads.forEach(p=>p.marks.forEach(x=>{ x.on=0; x.style.opacity="0"; })); mark(); return r; }
  // עצירה באמצע: סיכום של מה שנוגן, בלי שיא. כמעט לא נוגן כלום: חוזרים למקשים
  function stop(quiet){ if(!run) return; const t=heard()-run.t0; if(quiet || opt.mode===0 || run.targets.filter(g=>g.t<t).length<8) halt(); else finish(t); }
  function finish(until){
    const r=halt(); if(opt.mode===0) return;
    const s=Lines.summary(r,until), acc=Math.round(s.acc*100), whole=until===Infinity, k=r.id+"@"+opt.speed;
    if(whole && !r.only && !(opt.best[k]>=acc)){ opt.best[k]=acc; save(); }
    log({k:whole? "g" : "q", id:r.id, ...(r.only? {only:r.only} : {}), sp:opt.speed, mode:opt.mode, acc, n:s.n, hit:s.hit, ex:s.extras, mean:Math.round(s.mean*1000), sd:Math.round(s.sd*1000), lat:lat? lat.ms : 0, weak:s.weak||"",
      roles:s.roles.map(x=>`${x.r}:${x.hit}/${x.n}/${x.early}/${x.late}`).join(" ")});
    showEnd(r,s,acc);
  }
  function mark(){
    document.body.classList.toggle("playing",!!run);
    $("go").innerHTML = run? STOP : icon("play"); $("go").setAttribute("aria-label", run? "לעצור" : "לנגן: "+now().step.name);
  }
  const STOP='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="6" y="6" width="12" height="12" fill="currentColor"/></svg>';
  // נעילה לרוחב או לאורך עובדת רק במסך מלא ומתוך לחיצה. במחשב אין נעילה
  async function fit(){ try{ if(!document.fullscreenElement) await document.documentElement.requestFullscreen(); await screen.orientation.lock(opt.orient); }catch(e){} }

  /* ---------- הסיכום ---------- */
  // ציון בתוך טבעת שמתמלאת (אוריה, סבב 2). אותו ציור לכל מקש ולציון הכללי
  const scoreRing = (score, cls, unit) => el("div",{class:"score"+(cls? " "+cls : ""),style:`--p:${score}`,"aria-hidden":cls==="all"? null : "true"}, el("b",{class:"num"},score+(unit||"")));
  const lean = x => { const e=x.early, l=x.late; return e+l<=x.hit/4? "" : e>l*2? "early" : l>e*2? "late" : "loose"; };
  const LEAN={early:"מוקדם", late:"מאוחר", loose:"לא יציב"};
  // משפט אחד: הדבר הראשון שכדאי לתקן
  function advice(r, s){
    const name=x=>role(x).name, mix=s.mix[0], w=s.weak? s.roles.find(x=>x.r===s.weak) : s.roles.length===1? s.roles[0] : null, how=w && lean(w);
    if(!s.hit) return "אף לחיצה לא נקלטה. אפשר לנסות לאט יותר, או לכייל שוב בהגדרות.";
    if(s.hit>=12 && Math.abs(s.mean)>.055 && s.sd<.045) return `הכול ${s.mean>0? "מאוחר" : "מוקדם"} באותה מידה. כדאי לכייל שוב בהגדרות.`;
    if(mix && mix.c>2) return `${name(mix.r)}: ${mix.c} פעמים לחצת במקומו על ${r.keys[mix.key].map(name).join(" ו")}.`;
    if(w && w.n-w.hit>w.n/10) return `${name(w.r)}: הוחמצו ${w.n-w.hit} מתוך ${w.n}${how==="early"? ", ורוב השאר מוקדמות" : how==="late"? ", ורוב השאר מאוחרות" : ""}.`;
    if(how) return name(w.r)+": "+{early:"רוב הלחיצות מוקדמות. כדאי לחכות קצת.", late:"רוב הלחיצות מאוחרות. כדאי להקדים קצת.", loose:"פעם מוקדם ופעם מאוחר."}[how];
    if(s.extras>2) return `${s.extras} לחיצות מיותרות.`;
    return s.hit<s.n? "כמעט הכול במקום." : "הכול במקום.";
  }
  function showEnd(r,s,acc){
    const nx=after(r.id), weakKey=s.weak? r.keys.findIndex(k=>k.includes(s.weak)) : -1, box=$("end");
    const act=(text,fn,main)=>el("button",{type:"button",class:main? "main" : null,onclick:()=>{ close("end"); fn(); }},text);
    const keys=el("div",{class:"keys "+opt.hand}, ...s.keys.map(k=>{
      const ids=r.keys[k.key].filter(x=>r.play.includes(x)), pct=Math.round(k.acc*100), how=lean(k), miss=k.n-k.hit;
      const note=how? LEAN[how] : miss? (miss===1? "אחת הוחמצה" : `${miss} הוחמצו`) : k.extras? (k.extras===1? "אחת מיותרת" : `${k.extras} מיותרות`) : "", name=label(ids, opt.names==="he"? "he" : "en");
      return el("div",{class:"done"+(k.key===weakKey? " weak" : ""),role:"img","aria-label":`${ids.map(x=>role(x).name).join(" ו")}: ${pct} אחוז${note? ", "+note : ""}`}, scoreRing(pct), el("p",{"aria-hidden":"true"},name)); }));
    // הראשי: לשלב הבא. אחרי תרגול של תפקיד אחד הוא מחזיר לשלב המלא, ובשלב האחרון אין הבא
    const acts=[]; if(r.only) acts.push(["הכול יחד",()=>start()]); else if(nx) acts.push(["לשלב הבא",()=>{ pick(nx.id); start(); }]);
    if(s.weak && !r.only) acts.push(["רק "+(role(s.weak).the || role(s.weak).name),()=>start(s.weak)]);
    acts.push(["שוב",()=>start(r.only)]);
    box.replaceChildren(el("button",{class:"iconbtn endx","aria-label":"למקשים",svg:"x",onclick:()=>close("end")}),
      el("div",{class:"end"}, el("div",{class:"sum"}, scoreRing(acc,"all","%"), el("p",{class:"say"},advice(r,s))), keys, el("div",{class:"acts"}, ...acts.map(([t,f],i)=>act(t,f,i===0)))));
    open("end"); $("live").textContent=`${acc} אחוז`;
  }

  /* ---------- כיול של התופים ---------- */
  // קיק כל 0.75 שניות, ולוחצים איתו. שמונה לחיצות יציבות ברצף וזה נגמר לבד
  const CAL=.75, CAL_MAX=32; let cal=null;
  function calibrate(then){
    audio(); const t0=ctx.currentTime+.5; cal={t0, offs:[], then, next:0};
    $("calSay").textContent="הקיק חוזר בקצב קבוע. לחץ על המקש יחד איתו, שמונה פעמים."; $("calFail").hidden=true; $("calKey").hidden=false; $("calKey").innerHTML=inst("kick");
    $("calDots").replaceChildren(...Array.from({length:8},()=>el("i"))); open("cal");
    cal.timer=setInterval(()=>{ const c=cal; if(!c) return;
      while(c.next<CAL_MAX && c.t0+c.next*CAL<ctx.currentTime+.15) Voices.play(ctx,bus,"kick",c.t0+CAL*c.next++);
      if(heard()>c.t0+CAL_MAX*CAL){ endCal(); $("calSay").textContent="הלחיצות לא יצאו באותו מרחק מהקיק, אז הכיול לא נשמר."; $("calKey").hidden=true; $("calFail").hidden=false; again=then; } },25);
  }
  let again=null;
  function endCal(){ if(!cal) return; clearInterval(cal.timer); cal=null; hush(); }
  function calTap(e){
    if(e.cancelable) e.preventDefault(); sink($("calKey")); buzz(); if(!cal) return;
    const t=heardAt(e)-cal.t0, k=Math.round(t/CAL); if(k<1) return; // הקיק הראשון הוא להקשבה
    cal.offs.push(t-k*CAL); [...$("calDots").children].forEach((d,i)=>d.classList.toggle("on",i<cal.offs.length));
    const med=Lines.steady(cal.offs); if(cal.offs.length>=8 && med===null) $("calSay").textContent="עוד קצת, בדיוק יחד עם הקיק.";
    if(med===null) return;
    const {then}=cal; lat={ms:Math.round(med*1000), ts:Date.now()}; write("drums.lat",lat); log({k:"c", ms:lat.ms, n:cal.offs.length}); endCal();
    $("calKey").innerHTML=icon("check"); $("calSay").textContent="מכויל."; $("live").textContent="הכיול נשמר";
    setTimeout(()=>{ if(!$("cal").hidden){ close("cal"); then && then(); } },900);
  }

  /* ---------- הגדרות ---------- */
  function change(fn){ fn(); save(); build(); mark(); }
  function pick(id){ change(()=>opt.step=id); }
  // key = שם ההגדרה, או [קריאה, כתיבה] כששורה אחת קובעת שתי הגדרות
  function seg(label, key, list, note){
    const [get,set]=Array.isArray(key)? key : [()=>opt[key], v=>opt[key]=v];
    const box=el("div",{class:"seg",role:"group","aria-label":label}), btns=list.map(([v,t])=>el("button",{type:"button","aria-pressed":String(get()===v),onclick:()=>{ change(()=>set(v)); btns.forEach((b,i)=>b.setAttribute("aria-pressed",String(list[i][0]===v))); if(key==="speed") showBest(); if(key==="orient" && document.fullscreenElement) fit(); }},t));
    box.append(...btns); return el("div",{class:"opt2"}, el("span",{},label, note? el("small",{},note) : null), box);
  }
  function showBest(){ document.querySelectorAll("#set .st").forEach(b=>{ const v=best(b.dataset.id); b.lastChild.textContent = v===undefined? "" : v+"%"; }); }
  function steps(list, title, piece){
    const g=el("div",{class:"group"}, el("h3",{}, title, piece? el("button",{class:"wipe","aria-label":`למחוק את ${piece.name}`,svg:"trash",onclick:async e=>{ const b=e.currentTarget;
      if(!b.classList.contains("sure")){ b.classList.add("sure"); b.textContent="למחוק?"; return; }
      try{ await Store.del(piece.id); mine=mine.filter(p=>p!==piece); if(!find(opt.step)) pick(Lines.COURSE[0]); openSet(); }catch(x){ $("setErr").textContent="המחיקה לא הצליחה."; } }}) : null));
    for(const [n,id] of list.entries()){ const f=find(id); g.append(el("button",{class:"st",type:"button","data-id":id,"aria-pressed":String(now().id===id),onclick:e=>{ pick(id); document.querySelectorAll("#set .st").forEach(b=>b.setAttribute("aria-pressed",String(b===e.currentTarget))); }}, el("b",{}, el("span",{class:"lno num"},String(n+1)), " "+f.step.name, f.step.desc? el("small",{},f.step.desc) : null), el("span",{class:"num",dir:"ltr"}))); }
    return g;
  }
  function openSet(){
    const box=$("set"), demo=el("input",{type:"checkbox","aria-label":"מנגן לבד"}), vol=el("input",{type:"range",min:0,max:1,step:.05,"aria-label":"עוצמה"}), hap=el("input",{type:"checkbox","aria-label":"רטט"});
    vol.value=S.vol; hap.checked=S.hap; demo.checked=opt.mode===0;
    demo.onchange=()=>change(()=>opt.mode=demo.checked? 0 : 1);
    vol.oninput=()=>{ S.vol=+vol.value; SC.set(S.vol,S.hap); if(bus) bus.gain.value=S.vol; };
    vol.onchange=()=>{ audio(); bus.gain.value=S.vol; Voices.play(ctx,bus,"kick",ctx.currentTime); };
    hap.onchange=()=>{ S.hap=hap.checked; SC.set(S.vol,S.hap); buzz(); };
    const when=lat? (d=>`נעשה ב-${d.getDate()}.${d.getMonth()+1}`)(new Date(lat.ts)) : "עוד לא נעשה";
    box.replaceChildren(el("header",{}, el("h2",{},"הגדרות"), el("button",{class:"iconbtn","aria-label":"סגירה",svg:"x",onclick:()=>close("set")})),
      el("div",{class:"cols"},
        el("div",{}, steps(Lines.COURSE,"מה מנגנים"), ...mine.map(p=>steps(p.steps.map(s=>p.id+"."+s.id), p.name, p)),
          el("div",{class:"opt2"}, el("span",{},"קטע מקובץ", el("small",{},"נשמר רק בטלפון הזה")), el("button",{class:"plain",onclick:()=>$("file").click()},"לטעון")), el("p",{class:"err",id:"setErr",role:"alert"})),
        el("div",{class:"group"},
          seg("מהירות","speed",[[60,"60%"],[80,"80%"],[100,"100%"]]),
          seg("סימון לפני ההקשה",[()=>opt.mode===2? "" : opt.guide, v=>{ if(v) opt.guide=v; if(!v) opt.mode=2; else if(opt.mode===2) opt.mode=1; demo.checked=opt.mode===0; }],[["notes","תווים"],["ring","טבעת"],["","בלי"]]),
          seg("שם על המקש","names",[["","בלי"],["en","English"],["he","עברית"]]),
          el("div",{class:"opt2"}, el("span",{},"מנגן לבד", el("small",{},"להקשיב ולראות לפני שמנגנים")), demo),
          seg("מה שומעים","backing",[[false,"מה שלוחצים"],[true,"הכול"]]),
          seg("יד","hand",[["left","שמאל"],["right","ימין"]]),
          seg("הייהט","hat",FINGERS.map((f,i)=>[i+1,f])),
          seg("הטלפון","orient",[["landscape","לרוחב"],["portrait","לאורך"]]),
          el("div",{class:"opt2"}, "עוצמה", vol), el("div",{class:"opt2"}, "רטט", hap),
          el("div",{class:"opt2"}, el("span",{},"כיול", el("small",{},when+". כדאי שוב כשמחליפים אוזניות")), el("button",{class:"plain",onclick:()=>{ close("set"); calibrate(null); }},"לכייל")))));
    showBest(); open("set");
  }
  $("file").onchange=async()=>{
    const f=$("file").files[0]; $("file").value=""; if(!f) return;
    try{ if(f.size>400000) throw new Error("הקובץ גדול מדי");
      const p={id:"u"+Date.now().toString(36), ...Lines.parse(await f.text())};
      try{ await Store.put(p); }catch(e){ throw new Error("אין מקום לשמור בטלפון"); }
      mine.push(p); pick(p.id+"."+p.steps[0].id); openSet(); $("set").querySelector(`[data-id="${opt.step}"]`).scrollIntoView({block:"center"});
    }catch(e){ $("setErr").textContent=`${e.message}. הקטע לא נטען.`; }
  };

  /* ---------- מסכים ומחוות "חזור" ---------- */
  const OVER=["ask","cal","end","set"];
  function open(id){ OVER.forEach(x=>$(x).hidden=x!==id); $(id).scrollTop=0; }
  function close(id){ if(id==="cal") endCal(); $(id).hidden=true; if(id==="ask") arm(); }
  const arm = () => { try{ history.pushState({guard:1},""); }catch(e){} };
  function askExit(fail){
    $("ask").replaceChildren(el("p",{},fail? "הטלפון לא נותן לסגור מכאן. החלקה אחורה עוד פעם תסגור." : "לצאת מסאונדצ'ק?"),
      el("div",{class:"pair"}, fail? null : el("button",{class:"plain",onclick:()=>{ $("ask").hidden=true; scLeave(()=>askExit(true)); }},"לצאת"), el("button",{class:"plain",onclick:()=>close("ask")},"להישאר")));
    open("ask");
  }
  try{ history.replaceState({root:1},""); }catch(e){} arm();
  addEventListener("popstate", ()=>{ // modes.js קודם: מעבר בין לשוניות עוצר את האירוע לפני שהוא מגיע לכאן
    if(!$("ask").hidden) return;
    const top=OVER.find(x=>!$(x).hidden);
    if(top){ close(top); arm(); } else if(run){ stop(true); arm(); } else askExit();
  });
  document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) return; stop(true); if(cal) close("cal"); if(ctx) ctx.suspend(); });

  $("go").onclick=()=>{ run? stop() : start(); };
  $("gear").onclick=openSet;
  $("calKey").addEventListener("pointerdown", calTap); $("calKey").addEventListener("click", e=>{ if(e.detail===0) calTap(e); });
  $("calX").onclick=()=>close("cal");
  $("calAgain").onclick=()=>calibrate(again); $("calSkip").onclick=()=>{ lat={ms:0, ts:Date.now()}; close("cal"); if(again) again(); }; // לא נשמר: בפעם הבאה ישאל שוב
  build(); mark();
  Store.all().then(list=>{ mine=list.flatMap(p=>{ try{ return [{id:p.id, ...Lines.check(p)}]; }catch(e){ return []; } }); if(mine.length && !run){ build(); mark(); } }).catch(()=>{});

  // כמו בביט ובאוזן: כשגרסה חדשה נכנסת, רענון אחד, ורק אם לא באמצע משהו
  if("serviceWorker" in navigator){
    if(navigator.serviceWorker.controller){ let once=false; navigator.serviceWorker.addEventListener("controllerchange", ()=>{ if(once || run || OVER.some(x=>!$(x).hidden)) return; once=true; location.reload(); }); }
    if(location.protocol==="https:") navigator.serviceWorker.register("sw.js").catch(()=>{});
  }
})();
