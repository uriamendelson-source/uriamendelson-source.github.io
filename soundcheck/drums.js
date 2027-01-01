/* תופים (29.12, המסגרת 30.12). מקשים ביד אחת, בלי אגודל, שורה ישרה.
   הבית: home.js, אותו בית כמו בביט ובאוזן. בתרגיל, לפי ההדגמה שאוריה אישר ב-30.12: שם השלב ו-X, נוב BPM ותיבה לכתיבת ערך, התקדמות, שורת הוראה, מסלולים, ומקשים.
   על המקש ציור של הכלי, תווים יורדים במסלול שמעליו, ופגיעה = המקש בהיר לרגע. הפירוט רק בסיכום.
   התוכן והשיפוט ב-lines.js, הצלילים ב-voices.js, מה ששמור (הגדרות, שיאים, מהירות) ב-kit.js, והכיול ב-frame.js. כאן: מסך, שעון ונגינה. */
"use strict";
(function(){
  const $ = id => document.getElementById(id), {el, read, write, lat} = Frame, {opt, now, find} = Kit;
  const FINGERS = () => Kit.hand()==="both"? ["אצבע שמאל","אצבע ימין","אמה ימין","אמה שמאל"] : ["אצבע","אמה","קמיצה","זרת"];
  const S = {vol:.8, hap:!Kit.legacyBuzz}; // העוצמה והרטט משותפים לכל סאונדצ'ק
  SC.apply(S,"hap");
  const LOG_MAX=300;
  function log(e){ const a=read("drums.log"), list=Array.isArray(a)? a : []; list.push({ts:Date.now(), ...e}); write("drums.log", list.slice(-LOG_MAX)); }
  Frame.onCal = r => { if(r.ok) log({k:"c", ms:r.med, n:r.taps}); };

  const keysNow = Kit.keys, role = Kit.role, label = Kit.label;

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
  const drawings = ids => { const s=el("span",{class:"insts"+(ids.length>1? " two" : "")}); s.innerHTML=[...new Set(ids.map(r=>role(r).voice))].slice(0,2).map(inst).join(""); return s; };
  const RINGS=5, NOTES=16;
  let pads=[], fallH=0;
  function build(){
    const keys=keysNow(), {step}=now(), box=$("keys"), lanes=$("lanes"), three=keys.length<4? keys.length===2? " three duo" : " three" : " four", notes=opt.guide==="notes";
    box.className="tch keys "+Kit.hand()+three; lanes.className="ln "+Kit.hand()+three; for(const b of [box,lanes]){ b.textContent=""; b.style.setProperty("--n",keys.length); }
    pads=keys.map((ids,i)=>{
      const live=ids.filter(r=>step.play.includes(r)), on=live.length? live : ids, text=label(on);
      const key=el("button",{class:"knk dkey"+(live.length? "" : " off"),"aria-label":on.map(r=>role(r).name).join(" ו")+", "+FINGERS()[i]}, drawings(on), text? el("b",{},text) : null);
      const marks=Array.from({length:notes? NOTES : RINGS},()=>el("div",{class:notes? "note" : "ring"}));
      const lane=el("div",{class:"lane","data-f":(Kit.hand()==="both"? ["Index","Index","Middle","Middle"] : ["Index","Middle","Ring","Pinky"])[i]+" finger"}, ...(notes? marks : [])), slot=el("div",{class:"slot"}, ...(notes? [] : marks), key);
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
  function echo(k){ k.classList.add("echo"); clearTimeout(k._e); k._e=setTimeout(()=>k.classList.remove("echo"),160); }
  function press(e,i){
    const p=pads[i]; sink(p.key); buzz();
    if(!run){ audio(); const sec=60/now().piece.bpm; p.on.forEach(r=>voice(role(r), ctx.currentTime, {}, sec)); flash(p.key); return; } // לפני שמתחילים: שומעים מה יש בכל מקש
    if(run.frozen){ if(run.frozen==="type") bpmKnob.querySelector(".val").blur(); return; }
    if(opt.mode===0) return;
    const t=heardAt(e)-run.t0-lat.ms/1000; if(t<=run.from-Lines.WIDE) run.soon=(run.soon||0)+1; // לחצו בזמן הספירה: לא נספר, ומוסבר בסיכום אם שום לחיצה לא נקלטה
    if(t>run.from-Lines.WIDE && t<run.end+Lines.WIDE && Lines.tap(run,i,t)) flash(p.key);
  }

  /* ---------- סיבוב ---------- */
  let run=null, timer=0, raf=0, wake=null;
  // only = תרגול של תפקיד אחד מתוך השלב ("רק ההייהט"): לוחצים רק אותו, ושומעים את כל השלב, כי הייהט לבד נשמע כמו מטרונום
  function start(only){
    audio(); fit(); begin(only); // בלי כיול לפני המשחק (31.12): הוא מוצע בסיכום, ונמצא בבית ובהגדרות
  }
  // כמה זמן מראש רואים את המכה. תווים: לפי הגובה, כדי שהמהירות על המסך תהיה נוחה. טבעות: פעמה וחצי, ופחות כשהמכות צפופות
  const lead = (p,g) => { if(opt.guide==="notes") return Math.min(1.4, Math.max(.85, fallH/330)); const sec=Lines.secAt(run,g.b); return Math.min(1.5*sec, Math.max(.75*sec, 2.5*p.gapB*sec)); };
  // במהירות איטית סיבוב של 32 פעמות נמשך כמעט דקה. בשלבי הקורס מעל 50 שניות = חצי קטע, וההרמוניה חוזרת על עצמה כל 16 פעמות
  const cut = ({piece,id},sec) => Lines.COURSE.includes(id) && piece.beats===32 && piece.beats*sec>50? {...piece, beats:16, events:piece.events.filter(e=>e.t<16)} : piece;
  function begin(only){
    if(run) return; audio();
    const {step,id}=now(), bpm=Kit.tempo(), sec=60/bpm, piece=cut(now(),sec), reps=Math.max(1,Math.ceil(20/(piece.beats*sec))), play=only? [only] : step.play;
    run=Lines.makeRun(piece, play, keysNow(), sec, reps);
    run.id=id; run.piece=piece; run.bpm=bpm; run.only=only||null; run.cue=cueOf(); run.mode=opt.mode; run.t0=ctx.currentTime+.5+4*sec;
    run.news=!only && opt.mode===1 && step.news && lastNews!==id? step.news : null; lastNews=id; if(run.news) run.t0+=NEWS; run.reps=reps; run.hand=Kit.hand(); run.from=0; run.first=0; run.frozen=null; score(0); mark(); wire(0);
    roll();
    navigator.wakeLock && navigator.wakeLock.request("screen").then(w=>{ if(run) wake=w; else w.release(); }).catch(()=>{});
  }
  /* מה חדש בשלב (1.1.2027): שורה אחת ויד שהאצבעות שמנגנות מסומנות בה. מופיעה לבד לפני הספירה, נעלמת כשהיא מתחילה, ולא חוזרת ב-Again */
  const NEWS=2.2; let lastNews=null;
  function news(){ const box=$("new"), on=!!(run && run.news && !run.frozen), was=!box.hidden; if(on===was) return; box.hidden=!on; document.body.classList.toggle("newy",on); if(!on) return;
    const s=el("span"); s.innerHTML=HANDS[run.hand][1]; for(const [c,r] of [["f2","hat"],["f3","kick"]]) if(!run.play.includes(r)) s.querySelectorAll("."+c).forEach(x=>x.setAttribute("opacity",".45")); box.replaceChildren(s, el("b",{},"New: "+run.news)); }
  const roll = () => { schedule(); timer=setInterval(schedule,25); raf=requestAnimationFrame(draw); };
  // מה שהמשחק מנגן, מפעמה b והלאה: ספירה של תיבה, ואחריה הקטע
  function score(b){
    const {step}=now(), piece=run.piece, at=Lines.timeAt(run,b), sec=Lines.secAt(run,b); run.sound=[]; run.next=run.echo=0;
    for(let i=0;i<4;i++) run.sound.push({b:b+i-4, t:at+(i-4)*sec, count:true, first:i===0});
    for(let l=0;l<run.reps;l++) for(const e of piece.events){ const x=l*piece.beats+e.t; if(x>=b-1e-9 && (opt.backing || step.play.includes(e.r) || (step.hear||[]).includes(e.r))) run.sound.push({b:x, t:Lines.timeAt(run,x), e, r:role(e.r)}); }
  }
  function wire(b){ pads.forEach((p,k)=>{ p.list=run.targets.filter(g=>g.key===k); p.i=p.list.findIndex(g=>g.b>=b-1e-9); if(p.i<0) p.i=p.list.length; p.gapB=run.gapB[k]; }); measure(); }

  /* ---------- הקפאה (אוריה, 30.12) ----------
     "menu" = כפתור העצירה, מחוות חזור, או יציאה מהאפליקציה. "type" = כותבים מהירות בתיבה. הכול עומד: שמע, תווים ושיפוט.
     ממשיכים אחרי ספירה של תיבה, מתחילת התיבה שבה עצרו: מי שעצר באמצע תיבה מנגן אותה שוב */
  function freeze(why){
    if(!run) return;
    if(!run.frozen){ run.at=heard()-run.t0; clearInterval(timer); cancelAnimationFrame(raf); hush(); }
    run.frozen=why; $("pause").hidden=why!=="menu"; $("ins").textContent = why==="type"? "Paused while you type" : $("ins").textContent;
    if(why==="menu") $("pause").querySelector("button").focus({preventScroll:true});
  }
  function resume(){
    if(!run || !run.frozen) return; $("pause").hidden=true;
    if(run.stale){ if(run.mode!==opt.mode || JSON.stringify(run.keys)!==JSON.stringify(keysNow())) return again0(); build(); } // הוחלפו המקשים: אי אפשר להמשיך את אותו סיבוב
    audio(); const b=Lines.rewind(run, run.at, run.first); Lines.retimeAt(run, b, 60/Kit.tempo()); run.bpm=Kit.tempo(); run.cue=Math.max(cueOf(), b+8); run.first=b; run.from=Lines.timeAt(run,b); run.frozen=null; run.stale=false; run.news=null; news();
    run.t0=ctx.currentTime+.5+4*Lines.secAt(run,b)-run.from; score(b); mark(); wire(b); roll();
  }
  const cueOf = () => opt.mode===1 && now().step.cue || Infinity;
  function again0(){ const only=run.only; halt(); build(); start(only); } // מההתחלה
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
    const t=heard()-run.t0; if(run.news && t>=run.from-4*Lines.secAt(run,0)) run.news=null; news();
    { const n=Math.ceil((run.from-t)/Lines.secAt(run,run.first)), c=$("cnt"), w=n>=1 && n<=4? String(n) : ""; if(c.textContent!==w) c.textContent=w; } // ספירה לאחור גדולה, כדי שיהיה ברור שזה עומד להתחיל
    if(t>(run.look||0)){ run.look=t+Lines.secAt(run,Lines.beatAt(run,t))/2; Lines.recue(run,t); } // פעמיים בפעמה: אם הלכנו לאיבוד, הסימון חוזר
    // הטלפון מנגן לבד תפקיד שהמקש שלו כבוי (הקיק בשלב 3): הציור על המקש נדלק בעדינות כששומעים אותו
    while(run.echo<run.sound.length && run.sound[run.echo].t<=t){ const s=run.sound[run.echo++]; if(!s.count && (now().step.hear||[]).includes(s.e.r)) pads.forEach(p=>{ if(p.key.classList.contains("off") && p.on.includes(s.e.r)) echo(p.key); }); }
    pads.forEach(p=>{
      while(p.i<p.list.length && p.list[p.i].t<=t){ if(opt.mode===0) flash(p.key); p.i++; }
      p.marks.forEach((m,n)=>{ const g=opt.mode!==2 && p.list[p.i+n], d=g? (g.t-t)/lead(p,g) : 2, a=g? Math.min(1,(run.cue-g.b)/4) : 0; // a: בשלבים מתקדמים הסימון דוהה, ונשארת האוזן
        if(d>=1 || a<=0 || g.off!==null){ if(m.on!==0){ m.on=0; m.style.opacity="0"; } return; }
        m.on=1; if(opt.guide==="notes"){ m.style.opacity=String(a); m.style.transform=`translateY(${(-d*fallH).toFixed(1)}px)`; }
        else { m.style.opacity=String(((1-d)*.95+.05)*a); m.style.transform=`scale(${1+d*.5})`; } });
    });
    $("lanes").classList.toggle("who", t<run.from-.15); // בזמן הספירה רואים איזו אצבע על איזה מקש
    segs(Lines.beatAt(run,t)/run.beats);
    if(t>run.end+.35) return finish(Infinity);
    raf=requestAnimationFrame(draw);
  }
  const SEGS=8; $("segs").append(...Array.from({length:SEGS},()=>el("i")));
  function segs(part){ const n=Math.max(0,Math.min(SEGS,Math.floor(part*SEGS+.001))), box=$("segs"); if(box._n===n) return; box._n=n; [...box.children].forEach((x,i)=>x.classList.toggle("on",i<n)); }
  function halt(){ const r=run; run=null; news(); $("pause").hidden=true; clearInterval(timer); cancelAnimationFrame(raf); hush(); if(wake){ wake.release().catch(()=>{}); wake=null; }
    pads.forEach(p=>p.marks.forEach(x=>{ x.on=0; x.style.opacity="0"; })); mark(); return r; }
  function record(r, until){
    const s=Lines.summary(r,until), acc=Math.round(s.acc*100), whole=until===Infinity; // שיא רק לסיבוב שרץ כולו במהירות אחת
    if(whole && !r.only && r.segs.length===1) Kit.record(r.id, r.bpm, acc);
    log({k:whole? "g" : "q", id:r.id, ...(r.recued? {cue:r.recued} : {}), ...(r.only? {only:r.only} : {}), bpm:r.bpm, ...(r.segs.length>1? {tc:r.segs.length-1} : {}), sp:Math.round(r.bpm/find(r.id).piece.bpm*100), mode:opt.mode, acc, n:s.n, hit:s.hit, ex:s.extras, mean:Math.round(s.mean*1000), sd:Math.round(s.sd*1000), lat:lat.ms, weak:s.weak||"",
      roles:s.roles.map(x=>`${x.r}:${x.hit}/${x.n}/${x.early}/${x.late}`).join(" ")});
    Runs.save(r, {until, id:r.id, only:r.only, whole, mode:opt.mode, guide:opt.guide, backing:opt.backing, ...(r.recued? {cue:r.recued} : {}), acc, bpm:r.bpm, hand:Kit.hand(), orient:opt.orient, lat:lat.ms}).catch(()=>{}); // אין מקום בטלפון: ממשיכים לנגן
    return [s, acc];
  }
  // X באמצע: חוזרים לבית. מה שנוגן נרשם ביומן, בלי שיא ובלי סיכום
  function quit(){ if(!run) return; const t=run.frozen? run.at : heard()-run.t0, r=halt(); if(opt.mode!==0 && r.targets.filter(g=>g.t<t).length>=8) record(r,t); build(); showStep(); home(); }
  function finish(until){ const r=halt(); if(opt.mode===0) return home(); const [s,acc]=record(r,until); showEnd(r,s,acc); }
  const bpmKnob=Frame.tempo({get:()=>Kit.tempo(), range:()=>Kit.range(), set:(v,done)=>{ Kit.setTempo(v,done); if(run && !run.frozen) live(v); },
    hold:()=>{ if(run && !run.frozen) freeze("type"); }, release:()=>{ if(run && run.frozen==="type") resume(); }});
  // המקלדת נסגרה בלי "סיום" (מחוות חזור): גם זה סוף הכתיבה
  { let h=innerHeight; addEventListener("resize",()=>{ const box=bpmKnob.querySelector(".val"); if(innerHeight>h+100 && document.activeElement===box) box.blur(); h=innerHeight; }); }
  $("bar").prepend(bpmKnob);
  function mark(){
    const {step}=now(), on=!!run; document.body.classList.toggle("ex",on);
    if(on) $("title").textContent = run.only? label([run.only],"en")+" only" : SCHome.name(now().id, step.name); // הסיכום משתמש באותו שם
    $("ins").textContent = !on? "" : todo(run.play);
    bpmKnob.draw(); if(on && !run.first){ $("segs")._n=-1; segs(0); }
  }
  // מה עושים, במשפט אחד. ההסבר על השלב עצמו בעברית מאחורי ⓘ בבית
  function todo(play){
    if(opt.mode===0) return "Just watch and listen"; if(opt.mode===2) return "Play it by ear";
    const one=new Set(pads.filter(p=>p.on.some(r=>play.includes(r))).map(p=>p.on.join())).size===1, bar=opt.guide==="notes";
    return one? `${label([play[0]],"en")}: tap when the ${bar? "bar lands on the key" : "ring closes"}` : `Tap each key when its ${bar? "bar lands" : "ring closes"}`;
  }
  /* באיזו יד (אוריה, 31.12): שלושה סמלים בבית, לפני שמתחילים. אותה הגדרה כמו ב-settings.js. האצבעות שמנגנות בפרק הראשון מלאות, השאר קווי מתאר.
     שתי ידיים מצוירות מעל טלפון שוכב, כי לאורך אין להן מקום */
  const HAND = '<path d="M9 31V19M17 30V13M34 37l8-8" stroke-width="6" opacity=".45"/><path class="f3" d="M25 30V11" stroke-width="6"/><path class="f2" d="M33 31V16" stroke-width="6"/><rect x="6" y="28" width="30" height="15" rx="6" fill="currentColor" stroke="none" opacity=".45"/>';
  const HANDS = {left:["ביד שמאל",`<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">${HAND}</svg>`], right:["ביד ימין",`<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><g transform="matrix(-1 0 0 1 48 0)">${HAND}</g></svg>`],
    both:["בשתי ידיים, כשהטלפון שוכב",`<svg viewBox="0 0 92 48" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><rect x="2" y="3" width="88" height="42" rx="6" stroke-width="2.5"/><g transform="translate(9 10) scale(.72)">${HAND}</g><g transform="matrix(-.72 0 0 .72 83 10)">${HAND}</g></svg>`]};
  const hands=el("div",{class:"hands",role:"radiogroup","aria-label":"באיזו יד מנגנים"}, ...Object.entries(HANDS).map(([k,[t,svg]])=>{ const b=el("button",{type:"button",role:"radio","data-hand":k,"aria-label":t,onclick:()=>Kit.change(()=>{ opt.hand=k; })}); b.innerHTML=svg; return b; }));
  const drawHands = () => [...hands.children].forEach(b=>b.setAttribute("aria-checked",String(b.dataset.hand===opt.hand)));
  // הבית: פרק לכל רשימה ב-Lines.CHAPTERS, ואחריו פרק לכל קטע מהטלפון. השלב הנבחר הוא זה ששמור
  function home(){
    const units=[...Lines.CHAPTERS.map(c=>({id:c.id, name:c.name, levels:c.list.map(id=>({...find(id).step, id}))})), ...Kit.mine.map(p=>({id:p.id, name:p.name, levels:p.steps.map(s=>({...s, id:p.id+"."+s.id}))}))], levels=units.flatMap(u=>u.levels);
    const id=now().id, u=units.find(x=>x.levels.some(l=>l.id===id)), next=u.levels.find(l=>!Kit.passed(l.id));
    drawHands(); SCHome.render({tool:hands, toolNote:"סמלי היד: באיזו יד מנגנים, שמאל, ימין או שתיהן. בשתי ידיים שתי אצבעות מכל יד, והטלפון שוכב. כשהוא עומד מנגנים ביד אחת.", units, levels, next:next? levels.indexOf(next) : -1, passed:l=>Kit.passed(l.id), stars:l=>{ const t=Kit.top(l.id), p=t? t.pct : 0; return p>=92? 3 : p>=80? 2 : p>=60? 1 : 0; }, unlocked:()=>true, about:l=>l.desc||l.play.map(r=>find(l.id).piece.roles.find(x=>x.id===r).name).join(", "),
      best:l=>{ const t=Kit.top(l.id); return t? `שיא ${t.pct}% ב-${t.bpm} BPM` : ""; }, pick:l=>{ opt.step=l.id; Kit.save(); build(); }, open:i=>{ if(levels[i].id!==opt.step) Kit.pick(levels[i].id); turn(); },
      start:l=>{ $("end").hidden=true; Kit.pick(l.id); start(); }}); // מהסיכום: אותו כיוון, בלי לשאול
  }
  const showStep = () => { const id=now().id; const c=Kit.chapter(id); SCHome.at(c? c.id : id.split(".")[0], id); };
  // ▶ בבית שואל איך מחזיקים את הטלפון (אוריה, 30.12). הבחירה הקודמת מודגשת. "שוב" ו"הבא" לא שואלים
  // בציור מספר המקשים שבאמת יהיו, לפי השלב והיד
  const phone = (o,n) => { const wide=o==="landscape", at=i=>wide? 60+(i-(n-1)/2)*23 : 60+(i-(n-1)/2)*17, line=at=>wide? `M${at} 40v22` : `M${at} 20v52`, xs=Array.from({length:n},(_,i)=>at(i)+(Kit.hand(o)==="both"? (i<2? -7 : 7) : 0));
    return `<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><rect ${wide? 'x="4" y="30" width="112" height="60"' : 'x="30" y="8" width="60" height="104"'} rx="8"/><path d="${xs.map(line).join("")}" opacity=".5"/><g fill="currentColor" stroke="none">${xs.map(x=>`<circle cx="${x}" cy="${wide? 74 : 88}" r="${wide? 8 : 7}"/>`).join("")}</g></svg>`; };
  function turn(){
    const one=(o,t)=>{ const n=Kit.keys(o).length, solo=opt.hand==="both" && o==="portrait", b=el("button",{class:"raised big way2","aria-label":t+(solo? ", רק ביד שמאל" : ""),"aria-pressed":String(opt.orient===o),onclick:()=>{ $("turn").hidden=true; if(opt.orient!==o) Kit.change(()=>{ opt.orient=o; }); start(); }}); b.innerHTML=phone(o,n)+"<span></span>"; b.lastChild.textContent=`${o==="portrait"? "Upright" : "Sideways"} · ${solo? "left hand only" : n+" keys"}`; return b; };
    $("turn").replaceChildren(Frame.head(el("span",{dir:"ltr",lang:"en"},"Hold it like this"),"x","לבית",()=>{ $("turn").hidden=true; }), el("div",{class:"ways"}, one("landscape","לרוחב"), one("portrait","לאורך"))); $("turn").hidden=false;
  }
  Frame.over.push({open:()=>!$("turn").hidden, close(){ $("turn").hidden=true; }});
  // נעילה לרוחב או לאורך עובדת רק במסך מלא ומתוך לחיצה. במחשב אין נעילה
  async function fit(){ try{ if(!document.fullscreenElement) await document.documentElement.requestFullscreen(); await screen.orientation.lock(opt.orient); }catch(e){} }

  /* ---------- הסיכום ---------- */
  const lean = x => { const e=x.early, l=x.late; return e+l<=x.hit/4? "" : e>l*2? "early" : l>e*2? "late" : "loose"; };
  // משפט אחד: הדבר הראשון שכדאי לתקן
  function advice(r, s){
    const name=x=>role(x).name, mix=s.mix[0], w=s.weak? s.roles.find(x=>x.r===s.weak) : s.roles.length===1? s.roles[0] : null, how=w && lean(w);
    if(!s.hit && r.soon) return "לחצת בזמן הספירה. קודם 4, 3, 2, 1, ורק אז מתחילים ללחוץ";
    if(!s.hit) return "אף לחיצה לא נקלטה. אפשר לנסות לאט יותר, או לכייל שוב בהגדרות";
    if(s.hit>=12 && Math.abs(s.mean)>.055 && s.sd<.045) return `הכול ${s.mean>0? "מאוחר" : "מוקדם"} באותה מידה. כדאי לכייל שוב בהגדרות`;
    if(mix && mix.c>2 && (!w || mix.c>=(w.n-w.hit)/2)) return `${name(mix.r)}: ${mix.c} פעמים לחצת במקומו על ${r.keys[mix.key].map(name).join(" ו")}`;
    if(w && w.n-w.hit>w.n/10) return `${name(w.r)}: הוחמצו ${w.n-w.hit} מתוך ${w.n}${how==="early"? ", ורוב השאר מוקדמות" : how==="late"? ", ורוב השאר מאוחרות" : ""}`;
    if(how) return name(w.r)+": "+{early:"רוב הלחיצות מוקדמות", late:"רוב הלחיצות מאוחרות", loose:"פעם מוקדם ופעם מאוחר"}[how];
    if(s.swap>2) return `ב-${s.swap} לחיצות התחלפו שתי האצבעות. זה נחשב פגיעה`; // לא טעות, ומציינים רק כאן
    if(s.extras>2) return `${s.extras} לחיצות מיותרות`;
    return s.hit<s.n? "כמעט הכול במקום" : "הכול במקום";
  }
  // שורת המשוב על מסך הסיכום: אנגלית קצרה. המשפט המלא (advice) בחלון ה-ⓘ
  function short(r, s){
    const who=x=>label([x],"en"), mix=s.mix[0], w=s.weak? s.roles.find(x=>x.r===s.weak) : s.roles.length===1? s.roles[0] : null, how=w && lean(w);
    if(!s.hit) return r.soon? "Too soon: wait for 4-3-2-1" : "Nothing registered";
    if(s.hit>=12 && Math.abs(s.mean)>.055 && s.sd<.045) return `All ${s.mean>0? "late" : "early"} by ${Math.round(Math.abs(s.mean)*1000)} ms`;
    if(mix && mix.c>2 && (!w || mix.c>=(w.n-w.hit)/2)) return `${who(mix.r)}: ${mix.c} wrong keys`;
    if(w && w.n-w.hit>w.n/10) return `${who(w.r)}: missed ${w.n-w.hit} of ${w.n}`;
    if(how) return who(w.r)+": "+{early:"mostly early", late:"mostly late", loose:"uneven"}[how];
    if(s.extras>2) return `${s.extras} extra hits`;
    return s.hit<s.n? "Almost all in" : "All in";
  }
  // המהירות של הסיבוב הבא: מתחת ל-70 לאט יותר, מעל 90 מהר יותר (עד המהירות המקורית של הקטע), וביניהם שוב. צעד של 10%
  function again(r, acc, go){
    const bpm=Kit.tempo(), full=now().piece.bpm, v=acc<70? Math.max(Kit.range()[0],Math.round(bpm*.9)) : acc>90 && bpm<full? Math.min(full,Math.round(bpm*1.1)) : bpm;
    if(v===bpm) return {go:go(()=>start(r.only))};
    const t=v<bpm? "Slower" : "Faster", f=document.createDocumentFragment(); f.append(t, el("small",{dir:"ltr"},v+" BPM"));
    return {text:f, label:(v<bpm? "לאט יותר, " : "מהר יותר, ")+v+" BPM", go:go(()=>{ Kit.setTempo(v,true); start(r.only); })};
  }
  // יוצאים לבית: מי שעבר את השלב מוצא שם את הבא
  function leave(r){ if(!r.only && Kit.passed(r.id)){ const n=Kit.list(r.id).find(x=>!Kit.passed(x)) || (Kit.after(r.id)||{}).id; if(n) opt.step=n; Kit.save(); } showStep(); build(); home(); }
  // שורה קטנה לכל אצבע, בסדר של היד על המסך (אוריה, 31.12). אצבע אחת: השורה שלמעלה כבר אומרת הכול
  function fingers(r, s){
    if(s.keys.length<2) return null;
    const both=r.hand==="both", bad=k=>k.n-k.hit+k.extras, top=Math.max(...s.keys.map(bad)); // מסומנת האצבע עם הכי הרבה טעויות, אותה אחת שבשורה למעלה
    const word=k=>k.n-k.hit>k.n/10? `missed ${k.n-k.hit}` : k.extras>2? `${k.extras} extra` : {early:"early",late:"late",loose:"uneven","":"on time"}[lean(k)];
    const cell=k=>{ const w=word(k); return el("div",{class:"fg"+(bad(k)===top && top>k.n/10? " wk" : "")}, el("span",{},(both? ["L index","R index","R middle","L middle"] : ["Index","Middle","Ring","Pinky"])[k.key]), drawings(r.keys[k.key].filter(x=>r.play.includes(x))), el("b",{},Math.round(k.acc*100)+"%"), el("em",{},w)); };
    return el("div",{class:"fgs",role:"group","aria-label":"לפי אצבעות"}, ...Kit.side(r.keys.map((_,i)=>s.keys.find(k=>k.key===i))).filter(Boolean).map(cell));
  }
  function showEnd(r,s,acc){
    const nx=after(r), go=fn=>()=>{ $("end").hidden=true; fn(); };
    const by=new Map(s.keys.map(k=>[k.key,k])), keys=Kit.side(r.keys.map((ids,i)=>{ const k=by.get(i), j=r.keys.findIndex(x=>x.join()===ids.join()); if(!k || j<i) return null; const two=r.keys.map((x,n)=>x.join()===ids.join() && by.get(n)).filter(Boolean), s=f=>two.reduce((a,x)=>a+x[f],0); return two.length>1? {...k, acc:s("hit")/(s("n")+s("extras"))} : k; })).filter(Boolean); // שתי אצבעות על אותו צליל = טבעת אחת. // אותו סדר כמו המקשים על המסך
    const step=!r.only && Kit.after(r.id), adv=!r.only && acc>=60 && step, tempo=!r.only && again(r,acc,go), [word,bpm]=tempo&&tempo.text? [tempo.text.firstChild.textContent, tempo.text.querySelector("small").textContent] : [];
    SCHome.summary($("end"), {late:r.mode!==0 && (acc<60 || Math.abs(s.mean)>.04 && s.sd<.06), id:r.id, pct:acc, passed:!r.only && acc>=60, line:short(r,s)+(!r.only && acc<60? " · 60% to pass" : ""), say:advice(r,s),
      parts:keys.map(k=>{ const ids=r.keys[k.key].filter(x=>r.play.includes(x)), weak=!!s.weak && ids.includes(s.weak);
        return {name:label(ids,"en"), pct:k.acc*100, weak, drill:weak && !r.only? go(()=>start(s.weak)) : null}; }),
      detail:fingers(r,s), home:go(()=>leave(r)), retry:go(()=>start(r.only)),
      ...(adv && word? {sub:bpm, again:tempo.go} : {}), // יש Next: השינוי במהירות עובר ל-Again
      alt:r.only? {text:nx.text, label:nx.label, go:go(nx.go)} : word? {text:word, sub:bpm, label:tempo.label, go:tempo.go} : null,
      next:step? {id:step.id, go:go(nx.go)} : null});
    $("end").hidden=false; $("live").textContent=`${acc} אחוז`;
  }
  // הבא: השלב הבא. אחרי תרגול של כלי אחד הוא מחזיר לשלב המלא, ובשלב האחרון אין הבא
  function after(r){ if(r.only) return {text:"All", label:"הכול יחד", go:()=>start()};
    const n=Kit.after(r.id); return n && {text:"Next", label:"הבא: "+n.step.name, go:()=>{ Kit.pick(n.id); start(); }}; }

  /* ---------- הגדרות ---------- */
  Kit.onchange=()=>{ if(run){ if(run.frozen) run.stale=true; return; } showStep(); build(); mark(); home(); }; // באמצע נגינה משתנה רק המהירות, והמקשים נשארים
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
    if(!$("end").hidden){ $("end").querySelector(".hd button").click(); return arm(); }
    if(run){ if(run.frozen==="menu") quit(); else freeze("menu"); return arm(); } // חזור פעם אחת עוצר, ופעם שנייה יוצא
    askExit();
  });
  document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) return; if(run) freeze("menu"); if(ctx) ctx.suspend(); });

  $("quit").onclick=()=>freeze("menu");
  // התפריט של העצירה (אוריה, 30.12): אייקון ומילה באנגלית. Tempo פותח את הנוב במקום, ו-Rotate הופך את הכיוון. כיוון אחר = מקשים אחרים, ולכן אחריו Resume מתחיל את הסיבוב מחדש
  { const tm=Frame.tempo({get:()=>Kit.tempo(), range:()=>Kit.range(), set:(v,done)=>Kit.setTempo(v,done)}); tm.id="ptm"; tm.hidden=true;
    const list=[["play","Resume","להמשיך",resume],["again","Restart","מההתחלה",()=>again0()],["tempo","Tempo","קצב",()=>{ tm.hidden=!tm.hidden; tm.draw(); }],["rotate","Rotate","כיוון המסך",()=>{ Kit.change(()=>{ opt.orient=opt.orient==="portrait"? "landscape" : "portrait"; }); fit(); }],["home","Exit","יציאה",quit]];
    $("pause").append(el("div",{class:"pmenu"}, ...list.map(([ic,t,label,fn],i)=>{ const b=el("button",{class:"raised big"+(i? "" : " n"),"aria-label":label,"data-do":t,onclick:fn},t); b.prepend(Frame.pic(ic)); return b; }), tm)); }
  $("btnCal").onclick=()=>Frame.calibrate(null); $("btnLoad").onclick=()=>$("file").click();
  $("file").onchange=async()=>{ const f=$("file").files[0]; $("file").value=""; if(!f) return; try{ await Kit.add(f); }catch(e){ $("ask").replaceChildren(el("p",{},`${e.message}. הקטע לא נטען.`), el("button",{class:"bt raised",onclick:()=>{ $("ask").hidden=true; }},"הבנתי")); $("ask").hidden=false; } }; $("gear").onclick=()=>Settings.open();
  showStep(); build(); mark(); home(); // הבית מצויר רק כשרואים אותו, כדי שהחריצים יזוזו מול העיניים
  Kit.ready.then(()=>{ if(Kit.mine.length && !run){ showStep(); build(); mark(); home(); } });
  window.Drums={end:()=>run && finish(Infinity)}; // לבודק הרצפה: להגיע לסיכום בלי לחכות 20 שניות

  // כמו בביט ובאוזן: כשגרסה חדשה נכנסת, רענון אחד, ורק אם לא באמצע משהו
  if("serviceWorker" in navigator){
    if(navigator.serviceWorker.controller){ let once=false; navigator.serviceWorker.addEventListener("controllerchange", ()=>{ if(once || run || Frame.busy || !$("end").hidden || !$("ask").hidden) return; once=true; location.reload(); }); }
    if(location.protocol==="https:") navigator.serviceWorker.register("sw.js").catch(()=>{});
  }
})();
