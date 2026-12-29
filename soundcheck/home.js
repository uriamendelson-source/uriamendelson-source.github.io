// סאונדצ'ק: מסך הבית של ביט ושל אוזן (29.12). "ממשיכים" למעלה, עיגול לכל יחידה, ורק השלבים של היחידה שנבחרה (המבנה של במה MA).
// כאן גם המעבר: הבלוק שלחצו עליו גדל ונהיה המסך.
"use strict";
(function(){
  /* ---------- פתוח: מחכה לבחירה של אוריה. משנים רק כאן ---------- */
  const COLS = 2;                       // כמה קוביות בשורה
  const levelNo = (u, k) => "";         // מה כתוב על קובייה לפני השם. אוריה, 29.12: "כל ה1-4 2.3 4/3 לא נראים טוב בעין", ולכן בינתיים רק שם
  const unitMark = (u, i) => String(i+1); // מה כתוב בעיגול של יחידה

  const el = (tag, cls, html) => { const e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; };
  // טבעת סביב העיגול: מקטע לכל שלב, ומקטע מלא לכל שלב שעבר
  const ring = (n, did) => `<svg class="hring" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="28" pathLength="${n}" stroke-dasharray=".8 .2"/>${did? `<circle class="did" cx="30" cy="30" r="28" pathLength="${n}" stroke-dasharray="${"0.8 0.2 ".repeat(did)}0 ${n}"/>` : ""}</svg>`;

  let unit=null; // היחידה שעל המסך: זו שחזרת ממנה, ובפתיחה זו של השלב הבא
  /* o = {units, levels, next, stars, unlocked(i), icon(level), about(level), open(i), info(unit)} */
  function render(o){
    const box=document.getElementById("hunits"), did=u=>u.levels.filter(l=>(o.stars[l.id]||0)>=1).length;
    const u=o.units.find(x=>x.id===unit) || o.units.find(x=>x.levels.includes(o.levels[o.next]));
    const dots=el("div","hdots"); dots.setAttribute("role","group"); dots.setAttribute("aria-label","יחידות");
    o.units.forEach((x,i)=>{ const b=el("button","hdot", `<b></b>${ring(x.levels.length, did(x))}`); b.type="button"; b.firstChild.textContent=unitMark(x,i);
      b.setAttribute("aria-pressed", String(x===u)); b.setAttribute("aria-label", `יחידה ${i+1}, ${x.name}, עברת ${did(x)} מתוך ${x.levels.length}`);
      b.onclick=()=>{ unit=x.id; render(o); box.querySelectorAll(".hdot")[i].focus({preventScroll:true}); }; dots.appendChild(b); });
    const head=el("div","hhead"), h=el("h2"), th=el("button","theory",icon("info")); h.textContent=u.name; th.type="button"; th.setAttribute("aria-label",`מה זה ${u.name}? הסבר קצר`); th.onclick=()=>o.info(u); head.append(h,th);
    const grid=el("div","hcubes"); grid.style.gridTemplateColumns=`repeat(${COLS},minmax(0,1fr))`;
    u.levels.forEach((l,k)=>{ const i=o.levels.indexOf(l), st=o.stars[l.id]||0, open=o.unlocked(i), no=levelNo(u,k);
      const b=el("button","cube"+(open? "" : " locked")+(i===o.next? " next" : st>=1? " done" : ""), `${icon(o.icon(l))}<b></b>${open? starsSvg(st) : icon("lock")}`); b.type="button";
      b.querySelector("b").textContent=(no? no+" " : "")+l.name+(l.opt? " (רשות)" : ""); b.setAttribute("aria-label", `${l.name}${o.about(l)}${open? `, ${st} כוכבים` : ", נעול"}`); if(!open) b.setAttribute("aria-disabled","true");
      b.onclick=()=>{ if(open) grow(b, ()=>o.open(i)); }; grid.appendChild(b); });
    box.replaceChildren(dots, head, grid);
  }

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
      box.appendChild(face); document.body.appendChild(box); face.animate([{opacity:1},{opacity:1,offset:.2},{opacity:0,offset:.5},{opacity:0}], {duration:MS, fill:"forwards"}); const at=x=>({left:x.left+"px", top:x.top+"px", width:x.width+"px", height:x.height+"px"});
      box.animate([{...at(r), backgroundColor:color, opacity:1, easing:"cubic-bezier(.35,0,.2,1)"}, {...at(R), backgroundColor:color, opacity:1, offset:.6}, {...at(R), backgroundColor:bg, opacity:1, offset:up}, {...at(R), backgroundColor:bg, opacity:0}], {duration:MS, fill:"forwards"}).finished.catch(()=>{}).then(()=>{ box.remove(); if(ghost) ghost.remove(); });
      if(ghost) ghost.animate([{opacity:1},{opacity:1,offset:up},{opacity:0,offset:up+.01},{opacity:0}], {duration:MS, fill:"forwards"});
      if(sheet) to.animate([{opacity:0},{opacity:0,offset:up-.03},{opacity:1,offset:up},{opacity:1}], {duration:MS});
    }
  }
  window.SCHome = {render, grow, at(id){ unit=id; }};
})();
