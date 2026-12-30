/* תופים (29.12, המסגרת 30.12). מקשים ביד אחת, בלי אגודל, שורה ישרה.
   בבית: ▶ וגלגל הגדרות. בתרגיל, לפי ההדגמה שאוריה אישר ב-30.12: שם השלב ו-X, נוב BPM ותיבה לכתיבת ערך, התקדמות, שורת הוראה, מסלולים, ומקשים.
   על המקש ציור של הכלי, תווים יורדים במסלול שמעליו, ופגיעה = המקש בהיר לרגע. הפירוט רק בסיכום.
   התוכן והשיפוט ב-lines.js, הצלילים ב-voices.js, מה ששמור (הגדרות, שיאים, מהירות) ב-kit.js, והכיול ב-frame.js. כאן: מסך, שעון ונגינה. */
"use strict";
(function(){
  const $ = id => document.getElementById(id), {el, read, write, lat} = Frame, {opt, now, find} = Kit;
  const FINGERS = ["אצבע","אמה","קמיצה","זרת"];
  const S = {vol:.8, hap:!Kit.legacyBuzz}; // העוצמה והרטט משותפים לכל סאונדצ'ק
  SC.apply(S,"hap");
  const LOG_MAX=300;
  function log(e){ const a=read("drums.log"), list=Array.isArray(a)? a : []; list.push({ts:Date.now(), ...e}); write("drums.log", list.slice(-LOG_MAX)); }
  Frame.onCal = r => { if(r.ok) log({k:"c", ms:r.med, n:r.taps}); };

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
  // מה שהרמקול מנגן עכשיו (כמו בביט): התווים, הטבעות והשיפוט צמודים למה ששומעים
  function heard(){
    const ts=ctx.getOutputTimestamp && ctx.getOutputTimestamp();
    if(ts && ts.contextTime>0 && ts.performanceTime>0) return ts.contextTime+(performance.now()-ts.performanceTime)/1000;
    return ctx.currentTime-(ctx.outputLatency || ctx.baseLatency || 0);
  }
  const heardAt = e => heard()-(e.timeStamp>1e3? Math.max(0,(performance.now()-e.timeStamp)/1000) : 0);
  const buzz = () => { if(S.hap && navigator.vibrate) navigator.vibrate(8); };
  const voice = (r, t, e, sec) => Voices.play(ctx, bus, r.voice, t, {n:e.n!==undefined && e.n!==null? e.n : r.n, d:(e.d||.5)*sec});

  /* ---------- מקשים ומסלולים ---------- */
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
    const keys=keysNow(), {step}=now(), box=$("keys"), lanes=$("lanes"), three=keys.length<4? " three" : "", notes=opt.guide==="notes";
    box.className="tch keys "+opt.hand+three; lanes.className="ln "+opt.hand; for(const b of [box,lanes]){ b.textContent=""; b.style.setProperty("--n",keys.length); }
    pads=keys.map((ids,i)=>{
      const live=ids.filter(r=>step.play.includes(r)), on=live.length? live : ids, text=label(on);
      const key=el("button",{class:"knk dkey"+(live.length? "" : " off"),"aria-label":on.map(r=>role(r).name).join(" ו")+", "+FINGERS[i]}, drawings(on), text? el("b",{},text) : null);
      const marks=Array.from({length:notes? NOTES : RINGS},()=>el("div",{class:notes? "note" : "ring"}));
      const lane=el("div",{class:"lane"}, ...(notes? marks : [])), slot=el("div",{class:"slot"}, ...(notes? [] : marks), key);
      key.addEventListener("pointerdown", e=>{ e.preventDefault(); press(e,i); });
      key.addEventListener("click", e=>{ if(e.detail===0) press(e,i); }); // מקלדת וקורא מסך
      lanes.append(lane); box.append(slot); return {key, marks, on, i:0};
    });
    measure();
  }
  // גובה המסלול: משם התווים יורדים, עד הקו שבתחתית
  function measure(){ const l=$("lanes").firstElementChild; fallH=Math.max(60, l? l.clientHeight : 0); }
  addEventListener("resize", measure);
  // השקיעה מיד, בכל לחיצה. ההבזק רק בפגיעה
  function sink(k){ k.classList.add("down"); clearTimeout(k._d); k._d=setTimeout(()=>k.classList.remove("down"),110); }
  function flash(k){ k.classList.add("hit"); clearTimeout(k._h); k._h=setTimeout(()=>k.classList.remove("hit"),100); }
  function press(e,i){
    const p=pads[i]; sink(p.key); buzz();
    if(!run){ audio(); const sec=60/now().piece.bpm; p.on.forEach(r=>voice(role(r), ctx.currentTime, {}, sec)); flash(p.key); return; } // לפני שמתחילים: שומעים מה יש בכל מקש
    if(opt.mode===0) return;
    const t=heardAt(e)-run.t0-lat.ms/1000;
    if(t>-Lines.WIDE && t<run.end+Lines.WIDE && Lines.tap(run,i,t)) flash(p.key);
  }

  /* ---------- סיבוב ---------- */
  let run=null, timer=0, raf=0, wake=null;
  // only = תרגול של תפקיד אחד מתוך השלב ("רק ההייהט"): לוחצים רק אותו, ושומעים את כל השלב, כי הייהט לבד נשמע כמו מטרונום
  function start(only){
    audio(); fit(); const go=()=>begin(only);
    if(opt.mode!==0 && !lat.ok) return Frame.calibrate(go);
    go();
  }
  // כמה זמן מראש רואים את המכה. תווים: לפי הגובה, כדי שהמהירות על המסך תהיה נוחה. טבעות: פעמה וחצי, ופחות כשהמכות צפופות
  const lead = (p,g) => { if(opt.guide==="notes") return Math.min(1.4, Math.max(.85, fallH/330)); const sec=Lines.secAt(run,g.b); return Math.min(1.5*sec, Math.max(.75*sec, 2.5*p.gapB*sec)); };
  function begin(only){
    if(run) return; audio();
    const {piece,step,id}=now(), bpm=Kit.tempo(), sec=60/bpm, reps=Math.max(1,Math.ceil(20/(piece.beats*sec))), play=only? [only] : step.play;
    run=Lines.makeRun(piece, play, keysNow(), sec, reps);
    run.id=id; run.bpm=bpm; run.only=only||null; run.cue=opt.mode===1 && step.cue || Infinity; run.t0=ctx.currentTime+.5+4*sec;
    run.sound=[]; for(let i=0;i<4;i++) run.sound.push({b:i-4, t:(i-4)*sec, count:true, first:i===0});
    for(let l=0;l<reps;l++) for(const e of piece.events) if(opt.backing || step.play.includes(e.r)) run.sound.push({b:l*piece.beats+e.t, t:(l*piece.beats+e.t)*sec, e, r:role(e.r)});
    run.next=0; mark();
    pads.forEach((p,k)=>{ p.i=0; p.list=run.targets.filter(g=>g.key===k); p.gapB=run.gapB[k]; }); measure();
    schedule(); timer=setInterval(schedule,25); raf=requestAnimationFrame(draw);
    navigator.wakeLock && navigator.wakeLock.request("screen").then(w=>{ if(run) wake=w; else w.release(); }).catch(()=>{});
  }
  function schedule(){
    while(run.next<run.sound.length && run.t0+run.sound[run.next].t<ctx.currentTime+.15){
      const s=run.sound[run.next++], t=Math.max(run.t0+s.t, ctx.currentTime);
      if(s.count) Voices.count(ctx,bus,t,s.first); else voice(s.r,t,s.e,Lines.secAt(run,s.b));
    }
  }
  // הנוב תוך כדי נגינה (אוריה, 30.12): המהירות מתחלפת מתחילת התיבה הבאה, בלי לעצור. 0.16 = אחרי כל מה שכבר תוזמן לרמקול
  function live(bpm){
    const b=Lines.retime(run, ctx.currentTime-run.t0+.16, 60/bpm); if(b===null) return;
    run.bpm=bpm; for(let i=run.next;i<run.sound.length;i++){ const s=run.sound[i]; if(s.b>=b) s.t=Lines.timeAt(run,s.b); }
  }
  function draw(){
    const t=heard()-run.t0;
    pads.forEach(p=>{
      while(p.i<p.list.length && p.list[p.i].t<=t){ if(opt.mode===0) flash(p.key); p.i++; }
      p.marks.forEach((m,n)=>{ const g=opt.mode!==2 && p.list[p.i+n], d=g? (g.t-t)/lead(p,g) : 2, a=g? Math.min(1,(run.cue-g.b)/4) : 0; // a: בשלבים מתקדמים הסימון דוהה, ונשארת האוזן
        if(d>=1 || a<=0 || g.off!==null){ if(m.on!==0){ m.on=0; m.style.opacity="0"; } return; }
        m.on=1; if(opt.guide==="notes"){ m.style.opacity=String(a); m.style.transform=`translateY(${(-d*fallH).toFixed(1)}px)`; }
        else { m.style.opacity=String(((1-d)*.95+.05)*a); m.style.transform=`scale(${1+d*.5})`; } });
    });
    segs(Lines.beatAt(run,t)/run.beats);
    if(t>run.end+.35) return finish(Infinity);
    raf=requestAnimationFrame(draw);
  }
  const SEGS=8; $("segs").append(...Array.from({length:SEGS},()=>el("i")));
  function segs(part){ const n=Math.max(0,Math.min(SEGS,Math.floor(part*SEGS+.001))), box=$("segs"); if(box._n===n) return; box._n=n; [...box.children].forEach((x,i)=>x.classList.toggle("on",i<n)); }
  function halt(){ const r=run; run=null; clearInterval(timer); cancelAnimationFrame(raf); hush(); if(wake){ wake.release().catch(()=>{}); wake=null; }
    pads.forEach(p=>p.marks.forEach(x=>{ x.on=0; x.style.opacity="0"; })); mark(); return r; }
  function record(r, until){
    const s=Lines.summary(r,until), acc=Math.round(s.acc*100), whole=until===Infinity; // שיא רק לסיבוב שרץ כולו במהירות אחת
    if(whole && !r.only && r.segs.length===1) Kit.record(r.id, r.bpm, acc);
    log({k:whole? "g" : "q", id:r.id, ...(r.only? {only:r.only} : {}), bpm:r.bpm, ...(r.segs.length>1? {tc:r.segs.length-1} : {}), sp:Math.round(r.bpm/find(r.id).piece.bpm*100), mode:opt.mode, acc, n:s.n, hit:s.hit, ex:s.extras, mean:Math.round(s.mean*1000), sd:Math.round(s.sd*1000), lat:lat.ms, weak:s.weak||"",
      roles:s.roles.map(x=>`${x.r}:${x.hit}/${x.n}/${x.early}/${x.late}`).join(" ")});
    Runs.save(r, {until, id:r.id, only:r.only, whole, mode:opt.mode, guide:opt.guide, backing:opt.backing, acc, bpm:r.bpm, hand:opt.hand, orient:opt.orient, lat:lat.ms}).catch(()=>{}); // אין מקום בטלפון: ממשיכים לנגן
    return [s, acc];
  }
  // X באמצע: חוזרים לבית. מה שנוגן נרשם ביומן, בלי שיא ובלי סיכום
  function quit(){ if(!run) return; const t=heard()-run.t0, r=halt(); if(opt.mode!==0 && r.targets.filter(g=>g.t<t).length>=8) record(r,t); }
  function finish(until){ const r=halt(); if(opt.mode===0) return; const [s,acc]=record(r,until); showEnd(r,s,acc); }
  const bpmKnob=Frame.tempo({get:()=>Kit.tempo(), range:()=>Kit.range(), set:(v,done)=>{ Kit.setTempo(v,done); if(run) live(v); }});
  $("bar").prepend(bpmKnob);
  function mark(){
    const {step}=now(), on=!!run; document.body.classList.toggle("ex",on);
    if(on) $("title").textContent = run.only? "רק "+(role(run.only).the||role(run.only).name) : step.name; // הסיכום משתמש באותו שם
    $("ins").textContent = !on? "" : opt.mode===0? "מנגן לבד. מקשיבים ומסתכלים" : step.desc || step.play.map(r=>role(r).name).join(", ");
    $("go").innerHTML=icon("play"); $("go").setAttribute("aria-label","לנגן: "+step.name); bpmKnob.draw(); if(on){ $("segs")._n=-1; segs(0); }
  }
  // נעילה לרוחב או לאורך עובדת רק במסך מלא ומתוך לחיצה. במחשב אין נעילה
  async function fit(){ try{ if(!document.fullscreenElement) await document.documentElement.requestFullscreen(); await screen.orientation.lock(opt.orient); }catch(e){} }

  /* ---------- הסיכום ---------- */
  const lean = x => { const e=x.early, l=x.late; return e+l<=x.hit/4? "" : e>l*2? "early" : l>e*2? "late" : "loose"; };
  // משפט אחד: הדבר הראשון שכדאי לתקן
  function advice(r, s){
    const name=x=>role(x).name, mix=s.mix[0], w=s.weak? s.roles.find(x=>x.r===s.weak) : s.roles.length===1? s.roles[0] : null, how=w && lean(w);
    if(!s.hit) return "אף לחיצה לא נקלטה. אפשר לנסות לאט יותר, או לכייל שוב בהגדרות";
    if(s.hit>=12 && Math.abs(s.mean)>.055 && s.sd<.045) return `הכול ${s.mean>0? "מאוחר" : "מוקדם"} באותה מידה. כדאי לכייל שוב בהגדרות`;
    if(mix && mix.c>2) return `${name(mix.r)}: ${mix.c} פעמים לחצת במקומו על ${r.keys[mix.key].map(name).join(" ו")}`;
    if(w && w.n-w.hit>w.n/10) return `${name(w.r)}: הוחמצו ${w.n-w.hit} מתוך ${w.n}${how==="early"? ", ורוב השאר מוקדמות" : how==="late"? ", ורוב השאר מאוחרות" : ""}`;
    if(how) return name(w.r)+": "+{early:"רוב הלחיצות מוקדמות", late:"רוב הלחיצות מאוחרות", loose:"פעם מוקדם ופעם מאוחר"}[how];
    if(s.extras>2) return `${s.extras} לחיצות מיותרות`;
    return s.hit<s.n? "כמעט הכול במקום" : "הכול במקום";
  }
  // הכפתור האמצעי: מתחת ל-70 לאט יותר, מעל 90 מהר יותר (עד המהירות המקורית של הקטע), וביניהם שוב. צעד של 10%
  function again(r, acc, go){
    const bpm=Kit.tempo(), full=now().piece.bpm, v=acc<70? Math.max(Kit.range()[0],Math.round(bpm*.9)) : acc>90 && bpm<full? Math.min(full,Math.round(bpm*1.1)) : bpm;
    if(v===bpm) return {go:go(()=>start(r.only))};
    const t=v<bpm? "לאט יותר" : "מהר יותר", f=document.createDocumentFragment(); f.append(t, el("small",{dir:"ltr"},v+" BPM"));
    return {text:f, label:t+", "+v+" BPM", go:go(()=>{ Kit.setTempo(v,true); start(r.only); })};
  }
  function showEnd(r,s,acc){
    const nx=after(r), go=fn=>()=>{ $("end").hidden=true; fn(); };
    const keys=opt.hand==="left"? s.keys : s.keys.slice().reverse(); // אותו סדר כמו המקשים על המסך
    Frame.summary($("end"), {title:$("title").textContent, pct:acc, say:advice(r,s),
      parts:keys.map(k=>{ const ids=r.keys[k.key].filter(x=>r.play.includes(x)), weak=!!s.weak && ids.includes(s.weak);
        return {name:label(ids,"he"), pct:k.acc*100, weak, drill:weak && !r.only? go(()=>start(s.weak)) : null}; }),
      home:go(()=>{}), again:again(r,acc,go), next:nx && {text:nx.text, label:nx.label, go:go(nx.go)}});
    $("end").hidden=false; $("live").textContent=`${acc} אחוז`;
  }
  // הבא: השלב הבא. אחרי תרגול של כלי אחד הוא מחזיר לשלב המלא, ובשלב האחרון אין הבא
  function after(r){ if(r.only) return {text:"הכול יחד", label:null, go:()=>start()};
    const n=Kit.after(r.id); return n && {text:"הבא", label:"הבא: "+n.step.name, go:()=>{ Kit.pick(n.id); start(); }}; }

  /* ---------- הגדרות ---------- */
  Kit.onchange=()=>{ if(run) return; build(); mark(); }; // באמצע נגינה משתנה רק המהירות, והמקשים נשארים
  Settings.init("drums", {shared:()=>S, vol(v){ S.vol=v; if(bus) bus.gain.value=v; }, hap(v){ S.hap=v; }, quiet:hush,
    test(short){ audio(); const t=ctx.currentTime+.05; ["kick","clap","hat"].slice(0,short? 1 : 3).forEach((v,i)=>Voices.play(ctx,bus,v,t+i*.35)); },
    after(k){ if(k==="orient" && document.fullscreenElement) fit(); }});

  /* ---------- יציאה ומחוות "חזור" ---------- */
  const arm = () => { try{ history.pushState({guard:1},""); }catch(e){} };
  function askExit(fail){
    const stay=()=>{ $("ask").hidden=true; arm(); };
    $("ask").replaceChildren(el("p",{},fail? "הטלפון לא נותן לסגור מכאן. החלקה אחורה עוד פעם תסגור." : "לצאת מסאונדצ'ק?"),
      el("div",{class:fail? "" : "two"}, fail? null : el("button",{class:"bt raised",onclick:()=>{ $("ask").hidden=true; scLeave(()=>askExit(true)); }},"לצאת"), el("button",{class:"bt raised",onclick:stay},"להישאר")));
    $("ask").hidden=false;
  }
  try{ history.replaceState({root:1},""); }catch(e){} arm();
  addEventListener("popstate", ()=>{ // modes.js קודם: מעבר בין לשוניות עוצר את האירוע לפני שהוא מגיע לכאן
    if(!$("ask").hidden) return;
    if(Frame.back()) return arm();
    if(!$("end").hidden){ $("end").hidden=true; return arm(); }
    if(run){ quit(); return arm(); }
    askExit();
  });
  document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) return; quit(); if(ctx) ctx.suspend(); });

  $("go").onclick=()=>start(); $("quit").onclick=quit; $("gear").onclick=()=>Settings.open();
  build(); mark();
  Kit.ready.then(()=>{ if(Kit.mine.length && !run){ build(); mark(); } });
  window.Drums={end:()=>run && finish(Infinity)}; // לבודק הרצפה: להגיע לסיכום בלי לחכות 20 שניות

  // כמו בביט ובאוזן: כשגרסה חדשה נכנסת, רענון אחד, ורק אם לא באמצע משהו
  if("serviceWorker" in navigator){
    if(navigator.serviceWorker.controller){ let once=false; navigator.serviceWorker.addEventListener("controllerchange", ()=>{ if(once || run || Frame.busy || !$("end").hidden || !$("ask").hidden) return; once=true; location.reload(); }); }
    if(location.protocol==="https:") navigator.serviceWorker.register("sw.js").catch(()=>{});
  }
})();
