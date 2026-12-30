// שני חלקים שאפשר להעתיק לכל אפליקציה (אוריה, סבב 3, 29.12). מעתיקים את parts.js ואת parts.css יחד. אין תלות בקובץ אחר.
//
// תקליט השלבים:
//   Parts.record({digit, items, at}) מחזיר אלמנט, ומכניסים אותו לדף. הגודל לפי הרוחב של ההורה.
//     digit = מה כתוב במרכז (מספר הפרק)
//     items = השלבים לפי הסדר: {name, state, label, go(button)}.  state: "done" ✓ / "next" ▶ / "open" / "locked".  label = מה שקורא מסך אומר
//     at    = השלב שממנו מתחילים (קובע איזה צד רואים כשיש יותר מ-8: "צד א" ו"צד ב")
// ריבוע חי:
//   <button class="raised sq" style="--tile:צבע"> עם Parts.live(שם) ואחריו <b>כותרת</b>.  שמות: steps, line, faders, pulse.
//   רק הציור זז, ובלחיצה הריבוע שוקע. class="raised" לבד נותן לכל בלוק את אותו מראה בולט.
"use strict";
(function(){
  const el = (tag, cls, html) => { const e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; };
  const TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" aria-hidden="true"><path d="M4 13 L10 19 L20 6"/></svg>';
  const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 3 L21 12 L7 21 Z"/></svg>';
  const MAX=8, GAP=4.5, BIG=27; // בצד אחד עד 8. הרווח והגודל באחוזים מקוטר התקליט

  function disc(digit, items, first){
    const n=items.length, step=2*Math.PI/Math.max(n,2), half=Math.sin(step/2), size=Math.min(BIG,(98*half-GAP)/(1+half)), r=49-size/2;
    const angle=i=>i*step-Math.PI/2, at=(a)=>[50+r*Math.cos(a), 50+r*Math.sin(a)], box=el("div","rec");
    // הנקודות: רק במרווח שבין שני עיגולים. בהיר = כבר עברת שם
    const edge=2*Math.asin(size/4/r), free=step-2*edge, k=Math.max(1,Math.round(free*r/4.4)); let dots="";
    for(let i=1;i<n;i++) for(let j=0;j<k;j++){ const [x,y]=at(angle(i-1)+edge+free*(j+.5)/k); dots+=`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="1.2"${items[i-1].state==="done"&&items[i].state!=="locked"? ' class="on"' : ""}/>`; }
    box.innerHTML=`<svg class="way" viewBox="0 0 100 100" aria-hidden="true">${dots}</svg>`;
    box.append(el("div","hub num",String(digit)));
    items.forEach((it,i)=>{ const [x,y]=at(angle(i)), b=el("button","node "+it.state, `<i class="num">${it.state==="done"? TICK : it.state==="next"? PLAY : first+i+1}</i><b></b>`);
      b.type="button"; b.querySelector("b").textContent=it.name; b.setAttribute("aria-label",it.label||it.name); if(it.state==="locked") b.setAttribute("aria-disabled","true"); else b.onclick=()=>it.go(b);
      b.style.cssText=`--x:${x.toFixed(2)};--y:${y.toFixed(2)};--s:${size.toFixed(2)}`; box.append(b); });
    return box;
  }
  function record(o){
    const root=el("div","rec-box"), sides=Math.max(1,Math.ceil(o.items.length/MAX)), per=Math.ceil(o.items.length/sides);
    const draw=side=>{ root.replaceChildren(disc(o.digit, o.items.slice(side*per,(side+1)*per), side*per));
      if(sides>1){ const t=el("div","rec-sides"); for(let i=0;i<sides;i++){ const b=el("button","","צד "+"אבגד"[i]); b.type="button"; b.setAttribute("aria-pressed",String(i===side)); b.onclick=()=>{ draw(i); root.querySelectorAll(".rec-sides button")[i].focus({preventScroll:true}); }; t.append(b); } root.append(t); } };
    draw(Math.floor(Math.max(0,o.at||0)/per)); return root;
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
