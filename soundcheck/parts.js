// שני חלקים שאפשר להעתיק לכל אפליקציה. מעתיקים את parts.js ואת parts.css יחד. אין תלות בקובץ אחר.
//
// תקליט השלבים (אוריה, סבב 3, 30.12): על התקליט רק מספרים, הכפתור במרכז, והחריצים מתמלאים לפי השלבים שעברו.
//   Parts.record({items, hub, done, from}) מחזיר אלמנט, ומכניסים אותו לדף. הגודל לפי הרוחב של ההורה. עד 12 שלבים.
//     items = השלבים לפי הסדר: {state, label, on, go()}.  state: "done" / "next" / "open" / "locked".  on = הנבחר.  label = מה שקורא מסך אומר
//     hub   = {text, label, off, go(button)}, הכפתור שבמרכז
//     done  = כמה שלבים עברו.  from = כמה עברו בפעם הקודמת שהתקליט הוצג: החריצים זזים משם. בלי from אין תנועה
// ציור חי לריבוע: Parts.live(שם). שמות: steps, line, faders, pulse. רק הציור זז.
"use strict";
(function(){
  const el = (tag, cls, html) => { const e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; };
  const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>';
  const HUB=37, NODE=15.5, R=39; // באחוזים מקוטר התקליט

  /* החריצים: קבוצות של ארבעה באותו אורך, ורווח בין הקבוצות כמו בין שירים. כל קבוצה עוצרת במקום קצת אחר, תמיד אותו מקום */
  const STOP=[.2,.95,.45,0,.75,.3,1,.55,.1,.85,.4], pt=(r,t)=>`${(50+r*Math.sin(t)).toFixed(2)} ${(50-r*Math.cos(t)).toFixed(2)}`;
  function grooves(n, done, from){
    let out="", r=HUB/2+2.6;
    for(let i=0;r<48.7;i++){
      const q=i>>2, k=STOP[q%STOP.length], wob=done>=n? 0 : (k-.5)*(100/n)*1.15, at=x=>x<=0? 0 : x>=n? 100 : Math.max(1.5,Math.min(99,x/n*100-50/n+wob)), v=at(done), v0=from==null? v : at(from);
      out+=`<circle cx="50" cy="50" r="${r.toFixed(2)}"/>`+(v||v0? `<path d="M${pt(r,0)}A${r.toFixed(2)} ${r.toFixed(2)} 0 1 1 ${pt(r,Math.PI*2-.0005)}" pathLength="100" data-v="${v.toFixed(2)}" stroke-dasharray="${v0.toFixed(2)} 200" opacity="${q%2? .62 : .95}" style="transition-duration:${(.7+k).toFixed(2)}s"/>` : "");
      r+=(i+1)%4? 1.12 : 2.25;
    }
    return `<svg class="grv" viewBox="0 0 100 100" aria-hidden="true">${out}</svg>`;
  }
  function record(o){
    const n=o.items.length, box=el("div","rec",grooves(n,o.done,o.from)+'<div class="shine"></div>');
    o.items.forEach((it,i)=>{ const a=i*2*Math.PI/n-Math.PI/2, b=el("button","node num "+it.state+(it.on? " on" : ""),String(i+1)); b.type="button"; b.setAttribute("aria-label",it.label); b.setAttribute("aria-pressed",String(!!it.on)); b.onclick=()=>it.go();
      b.style.cssText=`left:${(50+R*Math.cos(a)).toFixed(2)}%;top:${(50+R*Math.sin(a)).toFixed(2)}%;width:${NODE}%`; box.append(b); });
    const h=el("button","hub",PLAY+"<b></b>"); h.type="button"; h.id="go"; h.lastChild.textContent=o.hub.text; h.setAttribute("aria-label",o.hub.label); if(o.hub.off) h.setAttribute("aria-disabled","true"); else h.onclick=()=>o.hub.go(h);
    box.append(h);
    if(o.from!=null && o.from!==o.done) requestAnimationFrame(()=>requestAnimationFrame(()=>box.querySelectorAll("path[data-v]").forEach(x=>x.style.strokeDasharray=x.dataset.v+" 200")));
    return box;
  }

  // כל חלק שזז הוא svg שלם בשכבה משלו, ורק הוא מקבל תנועה: ככה הכרטיס הגרפי מזיז, והדף לא מצויר מחדש בכל פריים (נמדד: פי 2 עד 4 פחות עבודה)
  const layer = (d, cls) => `<svg${cls? ` class="${cls}"` : ""} viewBox="0 0 64 48" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const LIVE = {
    steps: layer('<path d="M8 40h8M20 34h8M32 28h8M44 22h8" stroke-width="7"/>') + layer('<path d="M56 16h4" stroke-width="7"/>',"p-blink"),
    line: `<span class="p-wipe">${layer('<path d="M4 38 L16 28 L26 34 L38 14 L48 22 L60 8" stroke-width="4"/>',"p-stay")}</span>`,
    faders: layer('<path d="M14 6v36M32 6v36M50 6v36" stroke-width="3" opacity=".5"/>') + layer('<path d="M7 30h14" stroke-width="8"/>',"p-up") + layer('<path d="M25 16h14" stroke-width="8"/>',"p-up b") + layer('<path d="M43 26h14" stroke-width="8"/>',"p-up c"),
    pulse: layer('<circle cx="32" cy="24" r="7" fill="currentColor"/>') + layer('<circle cx="32" cy="24" r="15" stroke-width="3"/>',"p-pulse")
  };
  const live = name => `<span class="p-live" aria-hidden="true">${LIVE[name]}</span>`;
  window.Parts = {record, live};
})();
