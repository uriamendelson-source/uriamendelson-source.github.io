// סאונדצ'ק, אוזן: אותו קטע במז'ור ובמינור. מ-31.12 (סבב 5, אוריה): שני קלידים ארוכים, 1 ו-2. נוגעים כדי להקשיב, והמעבר ביניהם לא מתחיל את הקטע מחדש.
// בוחרים בכפתור ✓, או בלחיצה שנייה על הקליד שמתנגן. עד הנגיעה הראשונה שקט.
// אותו קצב, אותה עוצמה, אותו צליל ואותו צליל התחלה: רק הצלילים של הסולם משתנים. צליל ששווה בשני הסולמות מנוגן פעם אחת,
// וצליל שמשתנה מנוגן בשני ערוצים מתואמים. הקליד פותח ערוץ אחד וסוגר את השני, ולכן ההחלפה מיידית גם באמצע צליל.
// נשען על ear.html: ctx, master, ensureAudio, tone, stopClip, lightKeys, told, again, rnd, pick, SCALE, G, S, buzz.
"use strict";
(function(){
  // דרגות בסולם (0 = צליל הבית), תו לכל שמינית, _ = שקט. שתי תיבות. האקורדים: [שמינית, דרגות, אורך].
  // רק דרגות 1, 4, 5: במז'ור שלושתן מז'ור, ובמינור שלושתן מינור, כך ששום אקורד לא מטעה
  const _=null, I=[0,2,4], IV=[3,5,7], V=[4,6,8];
  const PHRASES = [
    {mel:[0,_,1,2,_,_,4,_, 5,_,4,_,2,_,_,_], ch:[[0,I,8],[8,IV,4],[12,I,4]]},
    {mel:[4,_,2,_,0,_,2,_, 3,_,5,_,4,_,_,_], ch:[[0,I,8],[8,IV,4],[12,I,4]]},
    {mel:[0,2,4,2,5,4,2,_, 4,6,4,_,2,_,0,_], ch:[[0,I,4],[4,IV,2],[6,I,2],[8,V,4],[12,I,4]]}
  ];
  const STEP=60/104/2, LEN=16; // שמינית ב-104 BPM
  const semi = (q,d) => SCALE[q][d%7]+12*Math.floor(d/7);

  function make(){
    const ph=pick(PHRASES), root=rnd(57,64), happy=pick(["1","2"]);
    const ev=[]; ph.mel.forEach((d,i)=>{ if(d===_) return; let n=1; while(i+n<LEN && ph.mel[i+n]===_ && n<4) n++; ev.push({i, d, at:root, dur:n*STEP*1.5, g:.2}); });
    for(const [i,ds,n] of ph.ch) for(const d of ds) ev.push({i, d, at:root-12, dur:n*STEP*1.25, g:.085});
    ev.sort((a,b)=>a.i-b.i);
    const moved=[...new Set(ph.mel.filter(d=>d!==_ && semi("maj",d)!==semi("min",d)))].sort((a,b)=>a-b), maj=moved.map(d=>root+semi("maj",d)), min=moved.map(d=>root+semi("min",d));
    return {twin:true, ev, maj, min, side:"", at:0, answer:happy, notes:maj, seq:[], step:STEP, prompt:"Which one is major (happy)?", hint:"Tap 1 or 2 to listen",
      options:[{key:"1",label:"1"},{key:"2",label:"2"}], explain:`${happy} is major (happy)`};
  }

  /* ---------- הנגינה ---------- */
  let on=null; // {q, bus, t0, next, timer}
  function play(q){
    ensureAudio(); stopClip(); // stopClip עוצר גם קטע קודם
    const bus={}; for(const k of ["1","2"]){ bus[k]=ctx.createGain(); bus[k].gain.value= k===q.side? 1 : 0; bus[k].connect(master); }
    on={q, bus, t0:ctx.currentTime+.1, next:0}; fill(); on.timer=setInterval(fill,40);
  }
  function fill(){
    const {q,bus,t0}=on, n=q.ev.length; // המינור בצד השני
    for(;;){ const e=q.ev[on.next%n], t=t0+(Math.floor(on.next/n)*LEN+e.i)*STEP; if(t>ctx.currentTime+.25) return; on.next++;
      const a=e.at+semi("maj",e.d), b=e.at+semi("min",e.d), at=Math.max(t,ctx.currentTime);
      if(a===b) tone(a,at,e.dur,e.g,master); else { tone(a,at,e.dur,e.g,bus[q.answer]); tone(b,at,e.dur,e.g,bus[q.answer==="1"? "2" : "1"]); } }
  }
  function stop(){ if(!on) return; clearInterval(on.timer); const b=on.bus; on=null; setTimeout(()=>{ b[1].disconnect(); b[2].disconnect(); },200); }

  /* ---------- הקלידים, הבחירה, ומה היה מה ---------- */
  const $=id=>document.getElementById(id), keys=()=>document.querySelectorAll("#answers .tk"), cur=()=>{ const q=G && G.q; return q && q.twin? q : null; };
  function draw(q){
    keys().forEach(b=>{ const k=b.dataset.key, now=k===q.side; b.classList.toggle("on",now); b.setAttribute("aria-pressed",String(now));
      b.setAttribute("aria-label", q.told? `${k}, ${k===q.answer? "major, happy" : "minor, sad"}` : now? `${k}, playing. Tap again to choose` : `Listen to ${k}`); });
    const c=$("btnThis"); c.hidden=!!q.told; c.classList.toggle("idle",!q.side); c.lastElementChild.textContent=q.side; c.setAttribute("aria-label", q.side? `Choose ${q.side}` : "Listen first, then choose");
  }
  function tap(k){
    const q=cur(); if(!q) return; const t=performance.now();
    if(!q.told && q.side===k){ if(t-q.at>350) choose(); return; } // הקשה כפולה מהירה בטעות לא בוחרת
    q.side=k; q.at=t; buzz(8);
    if(on) for(const s of ["1","2"]) on.bus[s].gain.setTargetAtTime(s===k? 1 : 0, ctx.currentTime, .008); else play(q);
    draw(q); if(!q.told) setFb("",`Playing ${k}. Tap ✓ to choose it`);
  }
  function choose(){ const q=cur(); if(!q || q.told) return; if(!q.side) return setFb("",q.hint); answer(q.side,document.querySelector(`#answers .tk[data-key="${q.side}"]`)); }
  function buttons(q, box){
    for(const k of ["1","2"]){ const b=document.createElement("button"); b.className="tk"; b.dataset.key=k; b.innerHTML=`<span class="tk-s" aria-hidden="true">${icon("sound")}</span><small></small><b>${k}</b>`; b.onclick=()=>tap(k); box.append(b); }
    draw(q);
  }
  function reveal(q){ q.told=true; keys().forEach(b=>{ b.querySelector("small").innerHTML= b.dataset.key===q.answer? "Major<br>happy" : "Minor<br>sad"; }); draw(q); }

  // מסך כבוי או אפליקציה אחרת: הקטע לא ממשיך לנגן, וכשחוזרים הוא מתחיל שוב
  document.addEventListener("visibilitychange", ()=>{ const q=cur(); if(!q || !q.side) return; if(document.hidden) stopClip(); else if(!$("play").hidden) play(q); });
  window.Twin = {make, play, stop, choose, buttons, told:reveal};
})();
