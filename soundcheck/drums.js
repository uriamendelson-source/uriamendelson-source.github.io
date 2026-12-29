// גרסה ראשונה לפרק היעד בביט (29.12): 4 מקשים ביד אחת, בלי אגודל (אוריה, 29.12), גרוב אחד, בלי ניקוד.
// ליין = רשימת אירועים (צעד, צליל), כך שבהמשך גם גיטרה או מלודיה הן תוכן ולא בנייה מחדש.
"use strict";
(function(){
  const BPM = 92, STEPS = 64;                       // 4 תיבות של 16 חלקים
  const NAMES = {kick:"קיק", snare:"סנר", hat:"הייהט", perc:"טאם ומצילה"};
  const FINGERS = ["אצבע","אמה","קמיצה","זרת"];
  // שני צלילים על מקש אחד. לאורך יש רק שלושה מקשים (אוריה, 29.12): טאם עובר לסנר ומצילה להייהט
  const three = () => opt.orient==="portrait";
  const KEY_OF = k => three() ? (k==="tom" ? "snare" : k==="cym" ? "hat" : k) : (k==="tom" || k==="cym" ? "perc" : k);
  const nameOf = k => three() && opt.stage===3 ? ({snare:"סנר וטאם", hat:"הייהט ומצילה"}[k] || NAMES[k]) : NAMES[k];
  const EVENTS = [];
  for(let bar=0; bar<4; bar++){
    const at = (s, k) => EVENTS.push({s:bar*16+s, k});
    [0,8,10].forEach(s=>at(s,"kick"));
    at(4,"snare");
    if(bar<3){ at(12,"snare"); for(let s=0;s<16;s+=2) at(s,"hat"); }
    else { for(let s=0;s<12;s+=2) at(s,"hat"); at(12,"tom"); at(13,"tom"); at(14,"tom"); at(15,"tom"); }
  }
  EVENTS.push({s:0, k:"cym"});
  EVENTS.sort((a,b)=>a.s-b.s);

  const $ = id => document.getElementById(id);
  // זרת שמאל כברירת מחדל: אוריה שמאלי. "hat" = על איזו אצבע ההייהט (2 אמה, 1 אצבע). ברירת מחדל: אצבע קיק, אמה הייהט, קמיצה סנר, זרת טאם ומצילה.
  const opt = {hand:"left", hat:2, mode:1, stage:0, speed:60, buzz:true, backing:false, orient:"landscape"};
  try{ const o = JSON.parse(localStorage.getItem("drums.v1")) || {};
    for(const k in opt) if(typeof o[k]===typeof opt[k]) opt[k]=o[k]; }catch(e){}
  if(!(opt.stage>=0 && opt.stage<4)) opt.stage=0;
  const save = () => { try{ localStorage.setItem("drums.v1", JSON.stringify(opt)); }catch(e){} };
  const order = () => (opt.hat===2 ? ["kick","hat","snare","perc"] : ["hat","kick","snare","perc"]).slice(0, three()? 3 : 4);
  // שלבים (אוריה, 29.12: ההייהט מהיר מדי): תמיד שומעים את כל הקטע, ורק מה שצריך ללחוץ נוסף בהדרגה
  const STAGES = ["קיק וסנר", "הייהט על הביט", "הייהט בשמיניות", "הכל"];
  const wanted = e => e.k==="kick" || e.k==="snare" || (e.k==="hat" ? opt.stage>=2 || (opt.stage===1 && e.s%4===0) : opt.stage===3);
  const inStage = key => EVENTS.some(e=> KEY_OF(e.k)===key && wanted(e));

  let ctx=null, noise=null, t0=0, next=0, loop=0, timer=0, raf=0, playing=false;
  const stepDur = () => 60/BPM/4 * 100/opt.speed;
  const timeOf = (i, l) => t0 + (l*STEPS + EVENTS[i].s) * stepDur();

  function audio(){
    if(!ctx){
      ctx = new AudioContext({latencyHint:"interactive"});
      noise = ctx.createBuffer(1, ctx.sampleRate*0.8, ctx.sampleRate);
      const d = noise.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
      const o=ctx.createOscillator(), g=ctx.createGain(); g.gain.value=0; o.connect(g).connect(ctx.destination); o.start(); // שומר את שעון האודיו רץ
    }
    return ctx.resume();
  }
  function env(t, peak, len){
    const g=ctx.createGain(); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(peak,t+0.003);
    g.gain.exponentialRampToValueAtTime(0.0001,t+len); g.connect(ctx.destination); return g;
  }
  function tone(t, from, to, peak, len, type){
    const o=ctx.createOscillator(); o.type=type||"sine"; o.frequency.setValueAtTime(from,t); o.frequency.exponentialRampToValueAtTime(to,t+len*0.6);
    o.connect(env(t,peak,len)); o.start(t); o.stop(t+len+0.02);
  }
  function hiss(t, kind, freq, peak, len){
    const s=ctx.createBufferSource(), f=ctx.createBiquadFilter(); s.buffer=noise; f.type=kind; f.frequency.value=freq;
    s.connect(f).connect(env(t,peak,len)); s.start(t); s.stop(t+len+0.02);
  }
  const SOUND = {
    kick:  t => tone(t,150,48,0.9,0.22),
    snare: t => { hiss(t,"bandpass",1900,0.55,0.16); tone(t,200,160,0.3,0.1,"triangle"); },
    hat:   t => hiss(t,"highpass",8000,0.22,0.05),
    tom:   t => tone(t,190,95,0.6,0.25),
    cym:   t => hiss(t,"highpass",4500,0.3,0.7)
  };
  // מה שהרמקול מנגן עכשיו (כמו בביט): הטבעות והאור צמודים למה ששומעים.
  function heard(){
    const ts = ctx.getOutputTimestamp();
    if(ts && ts.contextTime>0) return ts.contextTime + (performance.now()-ts.performanceTime)/1000;
    return ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
  }

  const keys = $("keys"), els = {};
  function build(){
    keys.className = "keys " + opt.hand + (three()? " three" : "");
    keys.textContent = "";
    order().forEach((k,i)=>{
      const slot=document.createElement("div"), key=document.createElement("button");
      // טבעת לכל הקשה שמתקרבת (אוריה, 29.12): בשתי הקשות רצופות רואים את השנייה עוד לפני שהראשונה קרתה
      const rings=Array.from({length:6},()=>{ const r=document.createElement("div"); r.className="ring"; return r; });
      slot.className="slot"; key.className="dkey" + (inStage(k)?"":" off");
      key.innerHTML = nameOf(k) + "<small>" + FINGERS[i] + "</small>";
      key.addEventListener("pointerdown", e=>{ e.preventDefault(); flash(k); if(opt.buzz && navigator.vibrate) navigator.vibrate(8); });
      slot.append(...rings,key); keys.appendChild(slot); els[k]={rings,key};
    });
  }
  function flash(k){
    const el=els[k].key; el.classList.add("hit"); clearTimeout(el._t); el._t=setTimeout(()=>el.classList.remove("hit"),90);
  }

  let shown=0, shownLoop=0; // האירוע הבא שעוד לא הגיע לאוזן
  function schedule(){
    while(timeOf(next,loop) < ctx.currentTime+0.15){
      // ליווי כבוי (ברירת מחדל, אוריה 29.12: ההייהט הרציף נשמע כמו מטרונום ומבלבל): שומעים רק מה שלוחצים
      if(opt.backing || wanted(EVENTS[next])) SOUND[EVENTS[next].k](timeOf(next,loop));
      if(++next===EVENTS.length){ next=0; loop++; }
    }
  }
  function draw(){
    const now = heard(), lead = 1.5*60/BPM*100/opt.speed; // הטבעת מתחילה פעמה וחצי מראש
    while(timeOf(shown,shownLoop) <= now){
      if(opt.mode===0 && wanted(EVENTS[shown])) flash(KEY_OF(EVENTS[shown].k));
      if(++shown===EVENTS.length){ shown=0; shownLoop++; }
    }
    const due={};
    for(let i=shown, l=shownLoop, n=0; n<24; n++){
      const k=KEY_OF(EVENTS[i].k), d=timeOf(i,l)-now; if(wanted(EVENTS[i]) && d<lead) (due[k]=due[k]||[]).push(d);
      if(++i===EVENTS.length){ i=0; l++; }
    }
    for(const k in els){
      els[k].rings.forEach((r,i)=>{
        const d=opt.mode===1 && due[k]? due[k][i] : undefined;
        if(d===undefined){ r.style.opacity="0"; return; }
        r.style.opacity=String(1-d/lead*0.6); r.style.transform="scale("+(1+d/lead*0.45)+")";
      });
    }
    raf=requestAnimationFrame(draw);
  }
  async function start(){
    await audio();
    if(playing) return;
    playing=true; next=shown=0; loop=shownLoop=0; t0=ctx.currentTime+1;
    schedule(); timer=setInterval(schedule,25); raf=requestAnimationFrame(draw); labels();
    fit();
  }
  // לרוחב כברירת מחדל, ואפשר לאורך (אוריה, 29.12). נעילה עובדת רק במסך מלא ומתוך לחיצה; במחשב אין נעילה
  async function fit(){
    try{ if(!document.fullscreenElement) await document.documentElement.requestFullscreen(); await screen.orientation.lock(opt.orient); }catch(e){}
  }
  function stop(){
    if(!playing) return;
    playing=false; clearInterval(timer); cancelAnimationFrame(raf); ctx.close(); ctx=null;
    for(const k in els) els[k].rings.forEach(r=>r.style.opacity="0");
    labels();
  }
  function labels(){
    $("go").textContent = playing? "עצור" : "נגן";
    $("mode").textContent = ["מנגן לבד","עם טבעות","באוזן בלבד"][opt.mode];
    $("level").textContent = "שלב "+(opt.stage+1)+": "+STAGES[opt.stage];
    $("speed").textContent = opt.speed+"%";
    $("hand").textContent = opt.hand==="left"? "יד שמאל" : "יד ימין";
    $("hat").textContent = "הייהט: "+FINGERS[opt.hat-1];
    $("backing").textContent = opt.backing? "שומעים הכל" : "רק מה שלוחצים";
    $("orient").textContent = opt.orient==="portrait"? "לאורך" : "לרוחב";
    $("buzz").textContent = opt.buzz? "רטט פועל" : "רטט כבוי";
  }
  // שינוי בהגדרה עוצר את הנגינה, כדי שלא יישארו צלילים מתוזמנים בקצב הישן
  function change(fn){ return ()=>{ stop(); fn(); save(); build(); labels(); }; }
  // חזרה לביט: אחורה בהיסטוריה כשבאנו משם, אחרת ניווט ישיר
  $("back").onclick = ()=> document.referrer && history.length>1 ? history.back() : location.replace("beat.html");
  $("go").onclick = ()=> playing? stop() : start();
  $("mode").onclick  = change(()=>opt.mode=(opt.mode+1)%3);
  $("level").onclick = change(()=>opt.stage=(opt.stage+1)%STAGES.length);
  $("speed").onclick = change(()=>opt.speed= opt.speed>=100? 60 : opt.speed+20);
  $("hand").onclick  = change(()=>opt.hand= opt.hand==="left"? "right" : "left");
  $("hat").onclick   = change(()=>opt.hat= 3-opt.hat);
  $("backing").onclick = change(()=>opt.backing=!opt.backing);
  $("orient").onclick = ()=>{ change(()=>opt.orient= opt.orient==="portrait"? "landscape" : "portrait")(); fit(); };
  $("buzz").onclick  = change(()=>opt.buzz=!opt.buzz);
  document.addEventListener("visibilitychange", ()=>{ if(document.hidden) stop(); });
  build(); labels();
})();
