// סאונדצ'ק: מסך הבית עם התקליט המסתובב (30.12). לפי "תצוגות/סאונדצ'ק - תקליט מסתובב, סבב 5 (30.12).html":
// חציו למטה, פליי במרכז, מספרי פרקים והתקליט מתחלף, שם באנגלית והסבר בעברית, מקשים צמודים עם שפה.
//
// רכיב עצמאי: disc.js ו-disc.css. הצבעים מגיעים מ-frame.css (--top --dock --sf2 --tx --t2 --acc --acc-lit --on-acc), והגוון לפי data-app על הרכיב.
//
//   const d = Disc.create(מקום, נתונים);   d.update(שינוי);   d.current();   d.destroy();
//
//   נתונים = {
//     tool:    "drums" | "beat" | "ear"               צבע הכלי. או color:{h, c, lc} (כמו --h --c --lc)
//     chapters:[{id, name}]                            name באנגלית
//     chapter: id                                      הפרק שעל המסך
//     steps:   [{id, name, desc, passed, locked, note}]   1 עד 12. name באנגלית, desc בעברית, note = תוספת קצרה (שיא)
//     current: id                                      השלב שלמעלה. בלי: השלב הבא
//     next:    id                                      השלב הבא (טבעת בצבע הכלי). בלי: הראשון שלא עברו ופתוח
//     from:    מספר                                    כמה שלבים היו מלאים בפעם הקודמת, אם הדף נטען מחדש. בזמן שהדף חי הרכיב זוכר לבד
//     keys:    [{id, label, icon}]                     המקשים למטה. icon = SVG מהקוד, לא טקסט מקובץ
//     info:    true                                    כפתור "מה זה" ליד מספרי הפרקים
//     keyEls:  [button, ...]                           במקום keys: כפתורים שכבר קיימים בדף, עם המאזינים שלהם
//     -- לדף הסיכום: --
//     headEl:  אלמנט                                    במקום מספרי הפרקים: התוצאה
//     fixed:   true                                     התקליט לא נגרר ולא נלחץ. רק הפליי
//     at:      id                                       השלב שלמעלה לפני המילוי
//     reach:   מספר                                     מילוי חלקי, בלי סיבוב (שלב שלא עבר)
//     about:   () => [אלמנטים]                          תוכן אחר לחלון ה-ⓘ (openInfo)
//     on:      {filled(), start(stepId, button), select(stepId), chapter(chapterId), key(keyId, button), info(chapterId)}
//   }
// chapter רק מודיע. מי שקורא לרכיב עונה ב-update({chapter, steps, current}), ואז התקליט מתחלף.
"use strict";
(function(){
  const el=(tag,cls,html)=>{ const e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; if(tag==="button") e.type="button"; return e; };
  const SVG="http://www.w3.org/2000/svg";
  const PLAY='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>';
  const INFO='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v.5"/></svg>';
  const MAX=12, STEP=25, R=42.5, NODE=10.5, HUB=28; // מעלות בין שלבים; והשאר באחוזים מקוטר התקליט
  const STOP=[.2,.95,.45,0,.75,.3,1,.55,.1,.85,.4];  // איפה כל קבוצת חריצים עוצרת. תמיד אותו מקום
  const FILL_MS=1300;
  const LOCK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="1"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  const still=matchMedia("(prefers-reduced-motion:reduce)");
  const pt=(r,t)=>`${(50+r*Math.sin(t)).toFixed(2)} ${(50-r*Math.cos(t)).toFixed(2)}`;

  /* ---------- החריצים: קבוצות של ארבעה, כל קבוצה עוצרת במקום אחר ---------- */
  function grooves(){
    const svg=document.createElementNS(SVG,"svg"); svg.setAttribute("viewBox","0 0 100 100"); svg.setAttribute("class","dh-grv"); svg.setAttribute("aria-hidden","true");
    let out="", r=HUB/2+1.8;
    for(let i=0;r<49.3;i++){
      const q=i>>2, k=STOP[q%STOP.length];
      out+=`<circle cx="50" cy="50" r="${r.toFixed(2)}"/><path d="M${pt(r,0)}A${r.toFixed(2)} ${r.toFixed(2)} 0 1 1 ${pt(r,Math.PI*2-.0005)}" pathLength="100" data-q="${q}" stroke-dasharray="0 200" opacity="0" style="transition-duration:${(.6+.6*k).toFixed(2)}s"/>`;
      r+=(i+1)%4? .62 : 1.5;
    }
    svg.innerHTML=out; return svg;
  }
  // done שלבים מתוך n: המילוי מתחיל בשלב 1 ונגמר ליד השלב האחרון שעברו
  function fill(svg,n,done){
    const per=STEP/3.6;
    svg.querySelectorAll("path").forEach(p=>{
      const q=+p.dataset.q, wob=done>=n? 0 : (STOP[q%STOP.length]-.5)*1.15;
      const v=done<=0? 0 : done>=n? n*per : Math.max(1,Math.min(99,(done-.5+wob)*per));
      p.style.strokeDasharray=v.toFixed(2)+" 200"; p.style.opacity=v? (q%2? .62 : .95) : 0;
    });
  }

  function create(host, data){
    let D={}, on={}, sel=0, shown=null, rot=0, swap=null, timer=0, waiting=0, drag=null, dragged=false, dead=false, anim=null; // anim: התנועה שמחכה או רצה עכשיו
    const memo={}; // לכל פרק: כמה מלאים הוצגו, ואיזה שלב היה למעלה. מזה יודעים מאיפה להתמלא ולהסתובב

    const root=el("div","dh"), nums=el("div","dh-nums"), ttl=el("div","dh-ttl"), name=el("b","dh-name"), sheet=el("dialog","dh-sheet"),
          well=el("div","dh-well"), sw=el("div","dh-sw"), rec=el("div","dh-rec"), spin=el("div","dh-spin"), nodes=el("div"), hub=el("button","dh-hub",PLAY), keys=el("div","dh-keys");
    let grv=grooves();
    nums.setAttribute("role","group"); nums.setAttribute("aria-label","פרקים");
    name.dir="auto"; ttl.setAttribute("aria-live","polite"); // שם של קטע מהטלפון יכול להיות בעברית
    nodes.setAttribute("role","radiogroup"); nodes.setAttribute("aria-label","שלבים");
    ttl.append(name); spin.append(grv,nodes); rec.append(spin,el("div","dh-shine"),hub); sw.append(rec); well.append(sw);
    root.append(nums,ttl,well,keys,sheet); host.append(root);

    const steps=()=>D.steps;
    const nextIdx=()=>{ if(D.next!=null) return steps().findIndex(s=>s.id===D.next); return steps().findIndex(s=>!s.passed && !s.locked); };
    const doneCount=()=>steps().filter(s=>s.passed).length;
    const clamp=i=>Math.max(0,Math.min(steps().length-1,i));
    function wanted(){
      let i=steps().findIndex(s=>s.id===D.current);
      if(i<0) i=nextIdx();
      if(i<0) for(let k=steps().length-1;k>=0;k--) if(!steps()[k].locked){ i=k; break; }
      return clamp(i<0? 0 : i);
    }

    /* ---------- ציור ---------- */
    function drawNums(){
      if(D.headEl){ if(nums.firstChild!==D.headEl) nums.replaceChildren(D.headEl); nums.classList.add("head"); nums.removeAttribute("aria-label"); return; }
      const had=nums.contains(document.activeElement);
      nums.replaceChildren(...D.chapters.map((c,i)=>{ const b=el("button","dh-num",String(i+1)); b.setAttribute("aria-pressed",String(c.id===D.chapter)); b.setAttribute("aria-label",`פרק ${i+1}, ${c.name}`);
        b.onclick=()=>{ if(c.id!==D.chapter && on.chapter) on.chapter(c.id); }; return b; }));
      if(D.info){ const b=el("button","dh-info",INFO), c=D.chapters.find(x=>x.id===D.chapter); b.setAttribute("aria-label",`מה זה ${c? c.name : "הפרק"}? הסבר קצר`); b.onclick=about; nums.append(b); }
      if(had){ const b=nums.querySelector("[aria-pressed=true]"); if(b) b.focus({preventScroll:true}); }
    }
    /* ---------- חלון ה-ⓘ: ההסבר בעברית ירד מהבית לכאן (אוריה, 30.12: כמה שפחות טקסט) ---------- */
    function about(){
      if(D.about){ const row=el("div","dh-row"), close=el("button","dh-close"); close.textContent="Close"; close.setAttribute("aria-label","לסגור"); close.onclick=()=>sheet.close(); row.append(close);
        sheet.replaceChildren(...D.about(()=>sheet.close()),row); sheet.tabIndex=-1; sheet.showModal(); sheet.focus(); return; }
      const s=steps()[sel], c=D.chapters.find(x=>x.id===D.chapter), h=el("h3"), p=el("p"), close=el("button","dh-close");
      h.dir="ltr"; h.textContent=s.name; p.textContent=s.locked? "נפתח אחרי השלב שלפניו" : s.desc||""; close.textContent="Close"; close.setAttribute("aria-label","לסגור"); close.onclick=()=>sheet.close();
      const row=el("div","dh-row"), note=el("p","dh-note",null);
      note.textContent=s.note||"";
      if(D.more){ const m=el("button","dh-more"); m.textContent="More"; m.setAttribute("aria-label",`עוד על ${c? c.name : "הפרק"}`); m.onclick=()=>{ sheet.close(); if(on.info) on.info(D.chapter); }; row.append(m); }
      row.append(close); sheet.replaceChildren(h,p,...(s.note? [note] : []),row); sheet.setAttribute("aria-label",`הסבר: ${s.name}`); sheet.tabIndex=-1; sheet.showModal(); sheet.focus(); // בלי מסגרת מיקוד על הכפתור הראשון
    }
    sheet.addEventListener("click",e=>{ if(e.target===sheet) sheet.close(); });
    function drawKeys(){
      const list=D.keys||[]; keys.hidden=!list.length;
      keys.replaceChildren(...list.map(k=>{ const b=el("button","dh-key",(k.icon||"")+"<span></span>"); b.lastChild.textContent=k.label; b.dataset.id=k.id; b.onclick=()=>on.key && on.key(k.id,b); return b; }));
    }
    function drawNodes(){
      const n=steps().length;
      if(nodes.children.length!==n) nodes.replaceChildren(...steps().map((s,i)=>{ const b=el("button","dh-node","<i></i>"); b.setAttribute("role","radio"); const a=i*STEP*Math.PI/180;
        b.style.cssText=`left:${(50+R*Math.sin(a)).toFixed(3)}%;top:${(50-R*Math.cos(a)).toFixed(3)}%;width:${NODE}%`; b.firstChild.textContent=i+1; b.onclick=()=>{ if(!D.fixed) pick(i,true); }; return b; }));
      const nx=nextIdx();
      [...nodes.children].forEach((b,i)=>{ const s=steps()[i];
        b.classList.toggle("done",!!s.passed); b.classList.toggle("next",i===nx); b.classList.toggle("lock",!!s.locked);
        b.setAttribute("aria-label",`שלב ${i+1}, ${s.name}${s.locked? ", עוד סגור" : s.passed? ", עברת" : i===nx? ", השלב הבא" : ", פתוח"}`); });
    }
    function mark(){
      [...nodes.children].forEach((b,i)=>{ b.classList.toggle("on",i===sel); b.setAttribute("aria-checked",String(i===sel)); b.tabIndex=i===sel? 0 : -1; });
    }
    function words(animate){
      const s=steps()[sel]; if(!s) return;
      name.textContent=s.name; if(hub.dataset.lock!==String(!!s.locked)){ hub.dataset.lock=!!s.locked; hub.innerHTML=s.locked? LOCK : PLAY; }
      hub.setAttribute("aria-disabled",String(!!s.locked)); hub.setAttribute("aria-label",s.locked? `${s.name}, עוד סגור` : `להתחיל: ${s.name}`);
      fit(); if(animate && !still.matches && ttl.animate) ttl.animate([{opacity:0,transform:"translateY(-6px)"},{opacity:1,transform:"none"}],{duration:220});
    }
    function fit(){ name.style.fontSize=""; const room=ttl.clientWidth-32, w=name.scrollWidth; if(room>0 && w>room) name.style.fontSize=(parseFloat(getComputedStyle(name).fontSize)*room/w).toFixed(1)+"px"; }
    function turn(deg, live){ rot=deg; rec.classList.toggle("live",!!live); rec.style.setProperty("--rot",deg+"deg"); }

    function pick(i, tell){
      i=clamp(i); const changed=i!==sel; cancelFill(); sel=i; turn(-i*STEP); mark(); words(changed);
      memo[D.chapter]={...memo[D.chapter], at:steps()[i].id};
      if(changed && tell && on.select) on.select(steps()[i].id);
    }

    /* ---------- חזרה משלב שהושלם: החריצים מתמלאים, ואז התקליט מסתובב ---------- */
    const visible=()=>{ const r=hub.getBoundingClientRect(); if(!r.width) return false; const x=document.elementFromPoint(r.x+r.width/2, r.y+r.height/2); return !!x && root.contains(x); };
    function cancelFill(){ anim=null; clearTimeout(timer); clearTimeout(waiting); timer=waiting=0; root.classList.remove("filling");
      if(shown!==null && shown!==doneCount()){ shown=doneCount(); fill(grv,steps().length,shown); memo[D.chapter]={...memo[D.chapter], done:shown}; } }
    function celebrate(to){
      clearTimeout(waiting); waiting=0;
      if(!visible()){ waiting=setTimeout(()=>celebrate(to),200); return; } // מתחת לסיכום או מוסתר: מחכים שיראו
      // שני פריימים, כדי שהמצב הישן יצויר ורק אז יתחיל לזוז
      requestAnimationFrame(()=>requestAnimationFrame(()=>{ if(dead) return; shown=doneCount(); root.classList.add("filling"); fill(grv,steps().length,shown); memo[D.chapter]={...memo[D.chapter], done:shown};
        timer=setTimeout(()=>{ root.classList.remove("filling"); timer=0; anim=null; if(to!==sel){ sel=to; turn(-to*STEP); mark(); words(true); memo[D.chapter]={...memo[D.chapter], at:steps()[to].id}; } if(on.filled) on.filled(); }, FILL_MS); }));
    }

    // שלב שלא עבר: החריצים מתקדמים רק חלק מהדרך, והתקליט נשאר
    function partial(){
      if(still.matches){ fill(grv,steps().length,D.reach); return; }
      if(!visible()){ waiting=setTimeout(partial,200); return; }
      waiting=0; requestAnimationFrame(()=>requestAnimationFrame(()=>{ if(!dead) fill(grv,steps().length,D.reach); }));
    }
    function paint(fromMemory){
      const m=memo[D.chapter]||{}, n=steps().length, done=doneCount(), from=m.done!==undefined? m.done : D.from, to=wanted();
      drawNodes();
      const rise=from!=null && from<done && !still.matches;
      if(rise){
        let at=steps().findIndex(s=>s.id===(m.at!==undefined? m.at : D.at)); if(at<0) at=clamp(done-1);
        sel=at; shown=from; rec.classList.add("live"); grv.classList.add("jump"); fill(grv,n,from); turn(-at*STEP,true); mark(); words(false);
        void rec.offsetWidth; rec.classList.remove("live"); grv.classList.remove("jump"); memo[D.chapter]={done:from, at:steps()[at].id}; anim={done, to}; celebrate(to);
      }else{
        const changed=to!==sel; sel=to; shown=done; if(fromMemory){ rec.classList.add("live"); grv.classList.add("jump"); }
        fill(grv,n,done); turn(-to*STEP,fromMemory); mark(); words(changed && !fromMemory);
        if(fromMemory){ void rec.offsetWidth; rec.classList.remove("live"); grv.classList.remove("jump"); }
        memo[D.chapter]={done, at:steps()[to].id};
        if(D.reach>done) partial(); else if(D.from!=null && on.filled) timer=setTimeout(()=>{ timer=0; on.filled(); }, FILL_MS);
      }
    }

    /* ---------- מעבר פרק: הישן יוצא הצידה בסיבוב, והחדש נכנס ---------- */
    function change(dir){
      if(swap){ swap.dir=dir; return; } // כבר באמצע יציאה: בסוף יצויר מה שהגיע אחרון
      if(still.matches || !sw.animate){ paint(true); return; }
      const out=sw.animate([{transform:"none"},{transform:`translateX(${110*dir}%) rotate(${140*dir}deg)`}],{duration:300,easing:"cubic-bezier(.6,0,.9,.4)",fill:"forwards"});
      swap={dir,out};
      out.onfinish=()=>{ const d=swap.dir; swap=null; if(dead) return; paint(true); out.cancel();
        sw.animate([{transform:`translateX(${-110*d}%) rotate(${-140*d}deg)`},{transform:"none"}],{duration:520,easing:"cubic-bezier(.15,.7,.2,1)"}); };
    }

    function update(next){
      if(dead) return;
      const before=D.chapter, list=next.chapters||D.chapters;
      if(next.on) on=next.on;
      if(next.chapter!==undefined && before!==undefined && next.chapter!==before){ cancelTimers(); D.current=undefined; D.next=undefined; D.from=undefined; }
      D={...D,...next};
      if(!D.steps || !D.steps.length) throw new Error("Disc: חסרים שלבים");
      if(D.steps.length>MAX) throw new Error(`Disc: עד ${MAX} שלבים בפרק`);
      if(D.tool) root.dataset.app=D.tool; else root.dataset.app="";
      if(D.color) for(const k of ["h","c","lc"]) if(D.color[k]!=null) root.style.setProperty("--"+k,D.color[k]);
      drawNums(); if("keys" in next) drawKeys();
      if(next.keyEls){ keys.hidden=!next.keyEls.length; keys.replaceChildren(...next.keyEls); next.keyEls.forEach(b=>{ b.className="dh-key"; }); }
      if(before===undefined) paint(true);
      else if(before!==D.chapter) change(list.findIndex(c=>c.id===D.chapter)>list.findIndex(c=>c.id===before)? 1 : -1);
      else if(!swap){
        if(anim && anim.done===doneCount() && anim.to===wanted()){ drawNodes(); mark(); return; } // אותם נתונים שוב (סנכרון, סגירת חלון): התנועה ממשיכה
        cancelTimers(); paint(false); }
    }
    function cancelTimers(){ anim=null; clearTimeout(timer); clearTimeout(waiting); timer=waiting=0; root.classList.remove("filling"); }

    /* ---------- יד, מקלדת, פליי ---------- */
    hub.onclick=()=>{ const s=steps()[sel]; if(s && !s.locked && !swap && on.start) on.start(s.id,hub); };
    const angle=e=>{ const b=rec.getBoundingClientRect(); return Math.atan2(e.clientY-b.top-b.height/2, e.clientX-b.left-b.width/2)*180/Math.PI; };
    rec.addEventListener("pointerdown",e=>{ if(D.fixed || drag || swap || e.button>0 || e.target.closest(".dh-hub")) return; cancelFill(); dragged=false; drag={id:e.pointerId, a:angle(e), rot, x:e.clientX, y:e.clientY, move:false}; });
    function move(e){
      if(!drag || e.pointerId!==drag.id) return;
      if(!drag.move){ if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8) return; drag.move=true; try{ rec.setPointerCapture(e.pointerId); }catch(x){} }
      const a=angle(e); let d=a-drag.a; if(d>180) d-=360; if(d<-180) d+=360; drag.a=a; drag.rot+=d;
      turn(Math.max(-(steps().length-1)*STEP-12, Math.min(12,drag.rot)), true);
    }
    function up(e){
      if(!drag || e.pointerId!==drag.id) return; const d=drag; drag=null; if(!d.move) return;
      dragged=true; setTimeout(()=>{ dragged=false; },0); // הלחיצה שהדפדפן שולח אחרי גרירה לא נחשבת
      rec.classList.remove("live"); pick(Math.round(-rot/STEP), true);
    }
    addEventListener("pointermove",move); addEventListener("pointerup",up); addEventListener("pointercancel",up);
    rec.addEventListener("click",e=>{ if(dragged){ e.stopPropagation(); e.preventDefault(); } },true);
    rec.addEventListener("keydown",e=>{
      const to={ArrowRight:sel+1, ArrowDown:sel+1, ArrowLeft:sel-1, ArrowUp:sel-1, Home:0, End:steps().length-1}[e.key];
      if(to===undefined || swap || D.fixed) return; e.preventDefault(); const onNode=nodes.contains(document.activeElement); pick(to,true); if(onNode) nodes.children[sel].focus({preventScroll:true});
    });

    /* ---------- גודל: התקליט חציו למטה, והפליי תמיד כולו על המסך ---------- */
    function size(){
      if(!root.clientWidth || !root.clientHeight) return;
      root.classList.toggle("wide", root.clientWidth>root.clientHeight*1.2);
      root.classList.toggle("low", !root.classList.contains("wide") && root.clientHeight<660);
      const w=well.clientWidth, h=well.clientHeight, d=Math.round(Math.max(240, Math.min(w*2.09, (h-12)/(.5+HUB/200), 900)));
      sw.style.width=sw.style.height=d+"px"; sw.style.marginInlineStart=((w-d)/2)+"px"; fit();
    }
    const watch=new ResizeObserver(size); watch.observe(root); watch.observe(well);

    update(data); size();
    if(document.fonts) document.fonts.ready.then(()=>{ if(!dead) fit(); });

    return {
      el:root, update, current:()=>steps()[sel].id, openInfo:about,
      // מה שכבר הראה הסיכום לא מתנגן שוב בבית
      forget(chapter){ delete memo[chapter]; if(D.chapter===chapter){ cancelTimers(); D.from=undefined; D.current=undefined; } },
      destroy(){ dead=true; cancelTimers(); watch.disconnect(); removeEventListener("pointermove",move); removeEventListener("pointerup",up); removeEventListener("pointercancel",up); root.remove(); }
    };
  }
  window.Disc={create, MAX};
})();
