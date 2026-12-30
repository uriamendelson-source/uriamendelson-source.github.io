// סאונדצ'ק: מסך הבית של ביט ושל אוזן. סבב 3 (אוריה, 29.12): השלבים על תקליט (parts.js), ספרת הפרק במרכז. מסבב 2: שלב = מספר אחד והמונח,
// התקדמות = פס, הכול ממורכז. אף פעם לא שני מספרים עם סימן ביניהם. הגריד: 2 טורים, רווח 8, שוליים 16, ריבועים.
// כאן גם המעבר: הבלוק שלחצו עליו גדל ונהיה המסך.
"use strict";
(function(){
  const el = (tag, cls, html) => { const e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; };

  let unit=null; // הפרק שעל המסך: זה שחזרת ממנו, ובפתיחה זה של השלב הבא
  const no = (u, l) => u.levels.indexOf(l)+1;
  const bar = (n, did) => `<span class="hbar" role="img" aria-label="עברת ${did} מתוך ${n}"><i style="width:${did/n*100}%"></i></span>`;
  /* o = {units, levels, next, stars, unlocked(i), about(level), open(i), info(unit)} */
  function render(o){
    const box=document.getElementById("hunits"), did=u=>u.levels.filter(l=>(o.stars[l.id]||0)>=1).length;
    const u=o.units.find(x=>x.id===unit) || o.units.find(x=>x.levels.includes(o.levels[o.next]));
    const nums=el("div","hnums"); nums.setAttribute("role","group"); nums.setAttribute("aria-label","פרקים");
    o.units.forEach((x,i)=>{ const b=el("button","hnum num",String(i+1)); b.type="button"; b.setAttribute("aria-pressed",String(x===u)); b.setAttribute("aria-label",`פרק ${i+1}, ${x.name}, עברת ${did(x)} מתוך ${x.levels.length}`);
      b.onclick=()=>{ unit=x.id; render(o); box.querySelectorAll(".hnum")[i].focus({preventScroll:true}); }; nums.appendChild(b); });
    const head=el("div","hhead"), h=el("h2"), th=el("button","theory",icon("info")); h.textContent=u.name; th.type="button"; th.setAttribute("aria-label",`מה זה ${u.name}? הסבר קצר`); th.onclick=()=>o.info(u); head.append(h,th);
    // שם ארוך מדי לעיגול: level.short על התקליט בלבד. הכוכבים נשמרים ופותחים שלבים, ולא מוצגים (30.12)
    const items=u.levels.map(l=>{ const i=o.levels.indexOf(l), st=o.stars[l.id]||0, open=o.unlocked(i);
      return {name:l.short||l.name, state:!open? "locked" : i===o.next? "next" : st>=1? "done" : "open", go:b=>grow(b, ()=>o.open(i)),
        label:`שלב ${no(u,l)}, ${l.name}${o.about(l)}${!open? ", נעול" : i===o.next? ", השלב הבא" : st>=1? ", עברת" : ", פתוח"}`}; });
    box.replaceChildren(nums, head, el("div","hprog",bar(u.levels.length, did(u))), Parts.record({digit:o.units.indexOf(u)+1, items, at:items.findIndex(x=>x.state==="next")}));
  }
  // שם של שלב בכל מקום אחר: מספר אחד והמונח
  function title(e, units, l, more){ const u=units.find(x=>x.levels.includes(l)); e.textContent=l.name+(more||""); if(u) e.prepend(el("span","lno num",String(no(u,l))), " "); }

  /* ---------- המעבר: הבלוק גדל ונהיה המסך, ברוגע, 550ms ----------
     המסך החדש חי מתחת מהרגע הראשון, והשכבות לא תופסות לחיצות. */
  const MS=550, SCREENS=["home","stats","play","results"], $=id=>document.getElementById(id);
  const front = () => { const s=$("sheet"); return s && !s.hidden? $("sheetCard") : $(SCREENS.find(x=>!$(x).hidden)); };
  function grow(from, go){
    if(matchMedia("(prefers-reduced-motion:reduce)").matches || !from.animate) return go();
    const r=from.getBoundingClientRect(), color=getComputedStyle(from).backgroundColor, was=front(), home=$("home");
    let ghost=null; if(!home.hidden){ ghost=home.cloneNode(true); ghost.classList.add("ghost"); ghost.inert=true; if(from.id==="sheetCard") ghost.classList.add("dim"); } // מתוך חלון: הרקע נשאר כהה
    const face=from.cloneNode(true); face.classList.add("face"); face.inert=true; Object.assign(face.style,{width:r.width+"px",height:r.height+"px",minHeight:0,padding:getComputedStyle(from).padding}); // מה שכתוב על הבלוק: נשאר במרכז ודוהה
    const top=home.querySelector(".hscroll").scrollTop; go();
    const t0=performance.now(); (function wait(){ // ביט מחכה לשעון של האודיו לפני שהוא פותח את המסך
      const to=front(); if(to!==was) return morph(to); if(performance.now()-t0<1800) requestAnimationFrame(wait); })();
    function morph(to){
      const R=to.getBoundingClientRect(), sheet=to.id==="sheetCard", box=el("div","morph"), bg=getComputedStyle(sheet? to : document.body).backgroundColor, up=.68;
      if(ghost && !sheet){ document.body.appendChild(ghost); ghost.querySelector(".hscroll").scrollTop=top; }
      box.appendChild(face); document.body.appendChild(box); face.animate([{opacity:1},{opacity:1,offset:.2},{opacity:0,offset:.5},{opacity:0}], {duration:MS, fill:"forwards"}); const at=x=>({left:x.left+"px", top:x.top+"px", width:x.width+"px", height:x.height+"px"}), round=getComputedStyle(from).borderRadius==="50%"? r.width/2+"px" : "12px";
      box.animate([{...at(r), borderRadius:round, backgroundColor:color, opacity:1, easing:"cubic-bezier(.35,0,.2,1)"}, {...at(R), borderRadius:"0px", backgroundColor:color, opacity:1, offset:.6}, {...at(R), borderRadius:"0px", backgroundColor:bg, opacity:1, offset:up}, {...at(R), borderRadius:"0px", backgroundColor:bg, opacity:0}], {duration:MS, fill:"forwards"}).finished.catch(()=>{}).then(()=>{ box.remove(); if(ghost) ghost.remove(); });
      if(ghost) ghost.animate([{opacity:1},{opacity:1,offset:up},{opacity:0,offset:up+.01},{opacity:0}], {duration:MS, fill:"forwards"});
      if(sheet) to.animate([{opacity:0},{opacity:0,offset:up-.03},{opacity:1,offset:up},{opacity:1}], {duration:MS});
    }
  }
  window.SCHome = {render, grow, title, bar, at(id){ unit=id; }};
})();
