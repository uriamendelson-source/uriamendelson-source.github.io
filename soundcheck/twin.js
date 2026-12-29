// סאונדצ'ק, אוזן (29.12): אותו קטע במז'ור ובמינור. הקטע מנגן ברצף, ומתג אחד מחליף סולם בלי להתחיל מחדש.
// אותו קצב, אותה עוצמה, אותו צליל ואותו צליל התחלה: רק הצלילים של הסולם משתנים. צליל ששווה בשני הסולמות מנוגן פעם אחת,
// וצליל שמשתנה מנוגן בשני ערוצים מתואמים. המתג פותח ערוץ אחד וסוגר את השני, ולכן ההחלפה מיידית גם באמצע צליל.
// נשען על ear.html: ctx, master, ensureAudio, tone, stopClip, lightKeys, noteName, rnd, pick, SCALE, G, S, buzz.
"use strict";
(function(){
  // האייקון של התשובה: קו שעולה (אוריה, סבב 2). מקום אחד בלבד
  const MOOD = '<svg class="mood" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 18c5 0 6-10 11-10h6M16 4l4 4-4 4"/></svg>';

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
    const names=maj.map(noteName), list=names.length>1? names.slice(0,-1).join(", ")+" ו"+names[names.length-1] : names[0];
    return {twin:true, ev, maj, min, side:"1", answer:happy, notes:maj, seq:[], step:STEP,
      prompt:"המתג מחליף סולם. לחץ למטה כשזה נשמע שמח.",
      options:[{key:"1",label:"הראשון"},{key:"2",label:"השני"}],
      // מה השתנה, והמונח. לפי הצד שמתנגן עכשיו, ולכן המשפט מתחלף יחד עם המתג והקלידים. הטרצה (דרגה 2) נמצאת בכל הקטעים
      get explain(){ const up=this.side===this.answer, many=names.length>1; return `${list} ${up? (many? "גבוהים" : "גבוה")+" בחצי טון." : (many? "ירדו" : "ירד")+" בחצי טון."}\n${up? "טרצה גדולה, ולכן זה מז'ור." : "טרצה קטנה, ולכן זה מינור."}`; }};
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

  /* ---------- המתג, התשובה, ומה השתנה ---------- */
  const ab = () => document.getElementById("btnAB");
  function draw(q){ const b=ab(); b.setAttribute("aria-checked", String(q.side==="2")); b.classList.toggle("told", !!q.told);
    const [x,y]=b.querySelectorAll("span"); x.textContent = q.told? (q.answer==="1"? "מז'ור" : "מינור") : ""; y.textContent = q.told? (q.answer==="2"? "מז'ור" : "מינור") : ""; }
  // הקלידים שהשתנו: מלא = מה שנשמע עכשיו, מסגרת = איפה הם בסולם השני
  function keys(q){ const now=q.side===q.answer? q.maj : q.min, was=q.side===q.answer? q.min : q.maj; lightKeys(now); document.querySelectorAll("#kb [data-m]").forEach(k=>k.classList.toggle("was", was.includes(+k.dataset.m))); }
  function flip(){
    const q=G && G.q; if(!q || !q.twin) return; q.side= q.side==="1"? "2" : "1"; buzz(8);
    if(on) for(const k of ["1","2"]) on.bus[k].gain.setTargetAtTime(k===q.side? 1 : 0, ctx.currentTime, .008);
    draw(q); if(q.told){ keys(q); document.getElementById("fb").lastElementChild.textContent=q.explain; q.stay=true; const d=document.querySelector("#after .drain"); if(d) d.remove(); } // מקשיב עוד פעם: לא ממשיכים לבד
  }
  function buttons(q, box){ const b=document.createElement("button"); b.className="ans moodbtn"; b.innerHTML=MOOD; b.setAttribute("aria-label","זה השמח"); box.style.gridTemplateColumns="1fr"; b.onclick=()=>answer(q.side,b); box.appendChild(b); draw(q); }
  function told(q){ q.told=true; document.querySelector(".moodbtn").classList.add("told"); draw(q); keys(q); }

  // מסך כבוי או אפליקציה אחרת: הקטע לא ממשיך לנגן, וכשחוזרים הוא מתחיל שוב
  document.addEventListener("visibilitychange", ()=>{ const q=G && G.q; if(!q || !q.twin) return; if(document.hidden) stopClip(); else if(!document.getElementById("play").hidden) play(q); });
  window.Twin = {make, play, stop, flip, buttons, told};
})();
