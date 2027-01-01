/* סאונדצ'ק: החלקים של המסגרת (30.12, v23), והכיול האחד של תופים ושל ביט. העיצוב ב-frame.css, מסך ההגדרות ב-settings.js.
   Frame.head / tempo / fader / toggle / choice / row / link / fold   הפקדים והשורות
   Frame.summary(box, {...})                                         מסך הסיכום, אותו מסך לכולם
   Frame.lat                                                         הכיול: ms, ok, set(ms), on(fn)
   Frame.calibrate(then)                                             מסך הכיול. then נקרא כשיש ערך, או כשבחרו לנגן בלי
   Frame.back()                                                      מחוות "חזור": סוגר מסך של המסגרת ומחזיר true */
"use strict";
(function(){
  const read = k => { try{ return JSON.parse(localStorage.getItem(k)); }catch(e){ return null; } };
  const write = (k,v) => { try{ localStorage.setItem(k, JSON.stringify(v)); return true; }catch(e){ return false; } };
  const el = (tag, attrs, ...kids) => { const e=document.createElement(tag);
    for(const [k,v] of Object.entries(attrs||{})) if(k.startsWith("on")) e[k]=v; else if(k==="svg") e.innerHTML=icon(v); else if(v!==false && v!=null) e.setAttribute(k,v);
    if(tag==="button" && !e.type.startsWith("b")) e.type="button";
    e.append(...kids.filter(x=>x!=null && x!==false)); return e; };
  const pic = name => { const t=document.createElement("template"); t.innerHTML=icon(name); return t.content.firstChild; };

  const head = (title, ic, label, fn) => el("header",{class:"hd"}, el("i"), el("h2",{},title), el("button",{"aria-label":label, svg:ic, onclick:fn}));

  /* ---------- פקדים ---------- */
  /* נוב BPM ותיבה. o = {get(), set(v, done), range()→[מינימום, מקסימום], hold(), release()}. hold / release = התחילו וגמרו לכתוב בתיבה. done = הפסיקו לגרור, או שהערך נכתב */
  function tempo(o){
    const knob=el("div",{class:"knob",role:"slider",tabindex:0,"aria-label":"מהירות, BPM"}), box=el("input",{class:"val",inputmode:"numeric",maxlength:3,autocomplete:"off","aria-label":"מהירות, כתיבת ערך"});
    let drag=null;
    function draw(){ const v=o.get(), [lo,hi]=o.range(); knob.style.setProperty("--a", ((v-lo)/(hi-lo)*270-135).toFixed(1)+"deg");
      knob.setAttribute("aria-valuemin",lo); knob.setAttribute("aria-valuemax",hi); knob.setAttribute("aria-valuenow",v); if(document.activeElement!==box) box.value=v; }
    function put(v, done){ const [lo,hi]=o.range(); v=Math.round(Math.min(hi,Math.max(lo,v))); if(v!==o.get() || done) o.set(v, !!done); draw(); }
    /* סיבוב (אוריה, מהסרטון, 30.12): הערך הולך לפי הזווית של האצבע סביב המרכז, בהצטברות, ולכן קשת ימינה ולמטה ממשיכה להעלות. ליד המרכז (14px) הזווית לא יציבה, ולא סופרים אותה.
       גרירה ישרה למעלה ולמטה עובדת כמו קודם. ההחלטה נופלת ב-6 הפיקסלים הראשונים: התחילו במרכז, או זזים בעיקר לגובה = ישר. אחרת = סיבוב. ישר שנהיה רוחבי עובר לסיבוב, ולא חוזר */
    knob.onpointerdown=e=>{ e.preventDefault(); knob.focus({preventScroll:true}); try{ knob.setPointerCapture(e.pointerId); }catch(x){} const r=knob.getBoundingClientRect(), cx=r.x+r.width/2, cy=r.y+r.height/2;
      drag={cx, cy, x:e.clientX, y:e.clientY, v:o.get(), was:o.get(), mid:Math.hypot(e.clientX-cx,e.clientY-cy)<14, mode:"", a:Math.atan2(e.clientY-cy,e.clientX-cx)}; };
    knob.onpointermove=e=>{ const d=drag; if(!d) return; const dx=e.clientX-d.x, dy=d.y-e.clientY;
      if(!d.mode){ if(Math.hypot(dx,dy)<6) return; d.mode=d.mid || Math.abs(dy)>Math.abs(dx)*1.6? "line" : "turn"; }
      if(d.mode==="line"){ if(Math.abs(dx)<12 || Math.abs(dx)<Math.abs(dy)) return put(d.was+dy*.6); d.mode="turn"; d.v=o.get(); d.a=null; } // התחיל ישר ונהיה קשת: ממשיכים מהערך של עכשיו
      const px=e.clientX-d.cx, py=e.clientY-d.cy; if(Math.hypot(px,py)<14){ d.a=null; return; }
      const a=Math.atan2(py,px); if(d.a!==null){ let t=a-d.a; if(t>Math.PI) t-=2*Math.PI; if(t<-Math.PI) t+=2*Math.PI; const [lo,hi]=o.range(); d.v=Math.min(hi,Math.max(lo,d.v+t*180/Math.PI/270*(hi-lo))); put(d.v); } d.a=a; };
    knob.onpointerup=knob.onpointercancel=()=>{ if(!drag) return; const was=drag.was; drag=null; if(o.get()!==was) put(o.get(), true); };
    knob.onkeydown=e=>{ const d={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:10,PageDown:-10}[e.key]; if(d){ e.preventDefault(); put(o.get()+d, true); } };
    box.onfocus=()=>{ box.select(); if(o.hold) o.hold(); };
    box.onkeydown=e=>{ if(e.key==="Enter") box.blur(); };
    box.onblur=()=>{ const v=parseInt(box.value,10); if(Number.isFinite(v) && v!==o.get()) put(v, true); else box.value=o.get(); draw(); if(o.release) o.release(); };
    const root=el("div",{class:"tm"}, knob, box, el("small",{},"BPM")); root.draw=draw; draw(); return root;
  }
  function fader(label, [min,max,step], value, oninput, onchange){ const f=el("input",{type:"range",class:"fad",min,max,step,"aria-label":label}); f.value=value; f.oninput=()=>oninput(+f.value); if(onchange) f.onchange=()=>onchange(+f.value); return f; }
  function toggle(label, on, set){ const b=el("button",{class:"tg",role:"switch","aria-label":label,"aria-checked":String(!!on)}); b.onclick=()=>{ const v=b.getAttribute("aria-checked")!=="true"; b.setAttribute("aria-checked",String(v)); set(v); }; return b; }
  // list = [[ערך, טקסט], ...]
  function choice(label, list, value, set){ const box=el("div",{class:"sg",role:"group","aria-label":label});
    for(const [v,t] of list) box.append(el("button",{"aria-pressed":String(v===value),onclick:e=>{ for(const b of box.children) b.setAttribute("aria-pressed",String(b===e.currentTarget)); set(v); }},t));
    return box; }
  const name = (label, note) => { const s=el("span",{},label); if(note!=null) s.append(el("small",{},note)); return s; };
  const row = (label, control, note) => el("div",{class:"li"}, name(label,note), control);
  const link = (label, fn, note) => el("button",{class:"li",onclick:fn}, name(label,note), pic("chevron"));
  // שורה שנפתחת במקום. התוכן נבנה בפתיחה, ולכן תמיד מעודכן
  function fold(label, build, note){
    const box=el("div",{class:"sub",hidden:""}), b=el("button",{class:"li","aria-expanded":"false"}, name(label,note), pic("chevron"));
    b.onclick=()=>{ const open=b.getAttribute("aria-expanded")!=="true"; b.setAttribute("aria-expanded",String(open)); box.hidden=!open; if(open) box.replaceChildren(...build()); };
    const f=document.createDocumentFragment(); f.append(b, box); return f;
  }

  /* ---------- הסיכום ---------- */
  const ring = (p, unit) => { const r=el("div",{class:"rg"}, el("b",{},Math.round(p)+(unit||""))); r.style.setProperty("--p",p); return r; };
  /* o = {title, pct, say, parts:[{name, pct, weak, drill}], home, again:{text,label,go}, next:{label,go}|null}
     parts: רק נתונים שנמדדו. פחות משניים = בלי פירוט, כי הוא חוזר על הטבעת הגדולה. drill = לחיצה על הטבעת החלשה מתרגלת רק אותה */
  function summary(box, o){
    const parts=o.parts||[], some=parts.some(p=>p.weak), btn=(ic,text,label,go,main)=>{ const b=el("button",{class:"raised"+(main? " n" : ""),"aria-label":label||null,onclick:go}, text); b.prepend(pic(ic)); return b; };
    const small=p=>{ const cap=el("span",{},p.name); if(p.drill) cap.prepend(pic("play"));
      return el(p.drill? "button" : "div",{class:p.weak? "wk" : some? "dm" : null,role:p.drill? null : "img","aria-label":p.drill? `לתרגל רק ${p.name}, ${Math.round(p.pct)} אחוז` : `${p.name}: ${Math.round(p.pct)} אחוז`,onclick:p.drill||null}, ring(p.pct), cap); };
    box.classList.add("sum"); box.replaceChildren(head(o.title,"x","לבית",o.home),
      el("div",{class:"sm"}, ring(o.pct,"%"), el("div",{class:"smr"}, el("p",{class:"say"},o.say), parts.length>1? el("div",{class:"parts"+(parts.length>3? " n4" : "")}, ...parts.map(small)) : null)),
      el("div",{class:"act"}, btn("home","Home","בית",o.home), btn("again",o.again.text||"Again",o.again.label||"שוב",o.again.go,!o.next), o.next? btn("next",o.next.text||"Next",o.next.label,o.next.go,true) : null));
  }

  // מסמן את החלק החלש, רק כשהוא באמת בולט: מתחת ל-90, ונמוך בלפחות 5 מהכי טוב. אחרת אין חלש
  function weakest(parts){ const v=parts.map(p=>p.pct), lo=Math.min(...v); if(parts.length>1 && lo<90 && Math.max(...v)-lo>=5) parts[v.indexOf(lo)].weak=true; return parts; }

  /* ---------- הכיול: ערך אחד לתופים ולביט ----------
     שניהם מודדים אותו דבר: כמה הלחיצה מגיעה אחרי מה שהרמקול מנגן. נשמר ב-sc.lat = {ms, ts}, רק בטלפון (שייך לטלפון ולאוזניות, ולכן לא נכנס לגיבוי).
     אין עדיין ערך משותף: מתחילים מהכיול של התופים (drums.lat). לא מהערך הישן של ביט: אצל אוריה הוא הוזז ביד ל-245- (30.12). הערכים הישנים נשארים שמורים. */
  const MAX=400, good = o => !!o && Number.isFinite(o.ms) && Math.abs(o.ms)<=MAX;
  let cur = [read("sc.lat"), read("drums.lat")].find(good) || null; const subs=[];
  const lat = {
    get ms(){ return cur? cur.ms : 0; }, get ok(){ return !!cur; }, get ts(){ return cur && cur.ts; }, get need(){ return !cur || cur.ts===0; }, // need: עוד לא כוילו. עד אז התיקון הוא 0, כי זמן הרמקול כבר מחושב
   
    set(ms){ cur={ms:Math.round(Math.max(-MAX,Math.min(MAX,ms))), ts:Date.now()}; write("sc.lat",cur); subs.forEach(f=>f()); },
    skip(){ if(!cur) cur={ms:0, ts:0}; }, // רק עד שסוגרים. בפעם הבאה ישאל שוב
    on(f){ subs.push(f); }
  };

  // קיק כל 0.75 שניות, ולוחצים איתו. שמונה לחיצות יציבות ברצף וזה נגמר לבד
  const BEAT=.75, KICKS=32; let cal=null, box=null, onCal=null;
  function heardIn(ctx){ const ts=ctx.getOutputTimestamp && ctx.getOutputTimestamp();
    if(ts && ts.contextTime>0 && ts.performanceTime>0) return ts.contextTime+(performance.now()-ts.performanceTime)/1000;
    return ctx.currentTime-(ctx.outputLatency || ctx.baseLatency || 0); }
  function stopCal(){ if(!cal) return; clearInterval(cal.timer); cal.ctx.close().catch(()=>{}); cal=null; }
  function closeCal(){ stopCal(); if(box) box.hidden=true; }
  function calibrate(then){
    stopCal();
    if(!box) document.body.append(box=el("section",{class:"screen over",id:"cal",hidden:"","aria-label":"כיול"}));
    const say=el("p",{class:"ins",id:"calSay",role:"status"},"Tap 8 times, together with the drum. This matches the game to your phone"), dots=el("div",{class:"dots","aria-hidden":"true"}, ...Array.from({length:8},()=>el("i")));
    const key=el("button",{class:"knk w",id:"calKey","aria-label":"קיק"}), touch=el("div",{class:"tch",id:"calTch"},key); key.innerHTML=inst("kick");
    box.replaceChildren(head("Fix timing","x","סגירה",closeCal), el("div",{class:"st"}), say, el("div",{class:"pic"},dots), touch); box.hidden=false;
    const set=read("sc.set")||{}, ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:"interactive"}), out=ctx.createGain(), quiet=ctx.createGain(), osc=ctx.createOscillator();
    out.gain.value=Number.isFinite(set.vol)? set.vol : .8; out.connect(ctx.destination); quiet.gain.value=0; osc.connect(quiet).connect(ctx.destination); osc.start(); ctx.resume(); // השקט שומר את שעון האודיו רץ
    const c=cal={ctx, offs:[], next:0, t0:null};
    c.timer=setInterval(()=>{
      if(c.t0===null){ if(ctx.currentTime<=.05) return; c.t0=ctx.currentTime+.5; } // שעון קר עומד על אפס בערך חצי שנייה
      while(c.next<KICKS && c.t0+c.next*BEAT<ctx.currentTime+.15) Voices.play(ctx,out,"kick",c.t0+BEAT*c.next++);
      if(heardIn(ctx)>c.t0+KICKS*BEAT) fail();
    },25);
    function fail(){ stopCal(); if(onCal) onCal({ok:false, taps:c.offs.length});
      say.textContent="Not steady yet, so nothing changed. You can play without this";
      touch.replaceChildren(el("div",{class:"two"}, el("button",{class:"bt raised",onclick:()=>calibrate(then)},"Again"), then? el("button",{class:"bt raised",onclick:()=>{ lat.skip(); closeCal(); then(); }},"Play anyway") : null)); }
    box.fail=fail; // לבודק הרצפה
    function tap(e){
      if(e.cancelable) e.preventDefault(); key.classList.add("down"); setTimeout(()=>key.classList.remove("down"),110); if(set.hap!==false && navigator.vibrate) navigator.vibrate(8);
      if(cal!==c || c.t0===null) return;
      const t=heardIn(ctx)-(e.timeStamp>1e3? Math.max(0,(performance.now()-e.timeStamp)/1000) : 0)-c.t0, k=Math.round(t/BEAT); if(k<1) return; // הקיק הראשון הוא להקשבה
      c.offs.push(t-k*BEAT); [...dots.children].forEach((d,i)=>d.classList.toggle("on",i<c.offs.length));
      const med=Lines.steady(c.offs); if(med===null){ if(c.offs.length>=8) say.textContent="A little more. Tap exactly with the drum"; return; }
      const a=c.offs, m=a.reduce((x,y)=>x+y,0)/a.length, prev=lat.ms, sd=Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/(a.length-1));
      stopCal(); lat.set(med*1000); if(onCal) onCal({ok:true, taps:a.length, med:lat.ms, sd:Math.round(sd*1000), prev});
      key.innerHTML=icon("check"); say.textContent="Ready";
      setTimeout(()=>{ if(!box.hidden && !cal){ closeCal(); then && then(); } },900);
    }
    key.addEventListener("pointerdown", tap); key.addEventListener("click", e=>{ if(e.detail===0) tap(e); }); // מקלדת וקורא מסך
  }
  document.addEventListener("visibilitychange", ()=>{ if(document.hidden && cal) closeCal(); });

  const over = []; // מסכים נוספים של המסגרת (הגדרות): {open(), close()}
  window.Frame = {el, pic, read, write, head, tempo, fader, toggle, choice, row, link, fold, ring, summary, weakest, lat, calibrate, over,
    set onCal(f){ onCal=f; },
    get busy(){ return !!(box && !box.hidden) || over.some(o=>o.open()); },
    back(){ if(box && !box.hidden){ closeCal(); return true; } const o=over.find(x=>x.open()); if(o){ o.close(); return true; } return false; }};
})();
