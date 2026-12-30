// סאונדצ'ק: בית אחד לתופים, לביט ולאוזן (אוריה, סבב 3, 30.12). מלמעלה: ספרות הפרקים, שם הפרק, תקליט, ומתחתיו מספר השלב והשם.
// לחיצה על מספר בתקליט בוחרת שלב, והכפתור שבמרכז מתחיל אותו: "ממשיכים" בשלב הבא, "שוב" בשלב שעבר.
// כאן גם המעבר: הכפתור שלחצו עליו גדל ונהיה המסך.
"use strict";
(function(){
  const el = (tag, cls, html) => { const e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; };

  let unit=null, sel=null; // הפרק שעל המסך (זה שחזרת ממנו), והשלב שנבחר בו. בלי בחירה: השלב הבא
  const seen={};            // כמה שלבים עברו בכל פרק בפעם הקודמת שהוצג. מזה התקליט יודע מאיפה לזוז
  const no = (u, l) => u.levels.indexOf(l)+1;
  /* o = {units, levels, next, passed(level), unlocked(i), about(level), best(level), open(i, button), info(unit), pick(level), word}
     next = המקום של השלב הבא ברשימה, או -1.  info, best, pick ו-word (מילה אחרת ל"ממשיכים") הם רשות */
  function render(o){
    const box=document.getElementById("hunits"), next=o.levels[o.next], u=o.units.find(x=>x.id===unit) || o.units.find(x=>x.levels.includes(next)) || o.units[0], did=x=>x.levels.filter(o.passed).length;
    const state=l=>!o.unlocked(o.levels.indexOf(l))? "locked" : o.passed(l)? "done" : l===next? "next" : "open";
    const cur=u.levels.find(l=>l.id===sel) || (u.levels.includes(next)? next : u.levels.find(l=>state(l)==="open") || u.levels[u.levels.length-1]), st=state(cur), again=focus=>{ render(o); const f=box.querySelector(focus); if(f) f.focus({preventScroll:true}); };
    const kids=[];
    if(o.units.length>1){ const nums=el("div","hnums"); nums.setAttribute("role","group"); nums.setAttribute("aria-label","פרקים");
      o.units.forEach((x,i)=>{ const b=el("button","hnum num",String(i+1)); b.type="button"; b.setAttribute("aria-pressed",String(x===u)); b.setAttribute("aria-label",`פרק ${i+1}, ${x.name}, עברת ${did(x)} מתוך ${x.levels.length}`);
        b.onclick=()=>{ unit=x.id; sel=null; again(`.hnum:nth-child(${i+1})`); }; nums.append(b); }); kids.push(nums); }
    const head=el("div","hhead"), h=el("h2"); h.textContent=u.name; head.append(h);
    if(o.info){ const th=el("button","theory",icon("info")); th.type="button"; th.setAttribute("aria-label",`מה זה ${u.name}? הסבר קצר`); th.onclick=()=>o.info(u); head.append(th); }
    const word=st==="done"? "שוב" : st==="locked"? "נעול" : o.word || (st==="next"? "ממשיכים" : "מתחילים"), best=o.best && o.best(cur), d=did(u);
    const items=u.levels.map((l,i)=>{ const s=state(l); return {state:s, on:l===cur, label:`שלב ${i+1}, ${l.name}${s==="locked"? ", נעול" : s==="next"? ", השלב הבא" : s==="done"? ", עברת" : ", פתוח"}`,
      go(){ unit=u.id; sel=l.id; if(o.pick) o.pick(l); again(`.node:nth-of-type(${i+1})`); }}; });
    const rec=Parts.record({items, done:d, from:seen[u.id], hub:{text:word, label:`${word}: ${u.name}, ${cur.name}`, off:st==="locked", go:b=>o.open(o.levels.indexOf(cur), b)}});
    if(seen[u.id]===undefined) seen[u.id]=d;
    else if(seen[u.id]!==d) setTimeout(()=>{ const r=rec.getBoundingClientRect(), x=document.elementFromPoint(r.x+r.width/2, r.y+r.height/2); if(x && rec.contains(x)) seen[u.id]=d; }, 300); // רק אם התקליט באמת על המסך, ולא מתחת לסיכום או רגע לפני תרגיל
    const now=el("div","hnow"), b=el("b"), s=el("span"); title(b,o.units,cur); s.textContent = st==="locked"? "נפתח אחרי השלב שלפניו" : [o.about(cur), best].filter(Boolean).join(", "); now.append(b,s);
    box.replaceChildren(...kids, head, rec, now);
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
  window.SCHome = {render, grow, title, at(id, level){ unit=id; sel=level||null; }};
})();
