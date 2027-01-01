// סאונדצ'ק: מסך הבית עם התקליט המסתובב (30.12). לפי "תצוגות/סאונדצ'ק - תקליט מסתובב, סבב 5 (30.12).html":
// חציו למטה, פליי במרכז, מספרי פרקים והתקליט מתחלף, שם באנגלית והסבר בעברית, מקשים צמודים עם שפה.
//
// רכיב עצמאי: disc.js ו-disc.css. הצבעים מגיעים מ-frame.css (--top --dock --sf2 --tx --t2 --acc --acc-lit --on-acc), והגוון לפי data-app על הרכיב.
//
//   const d = Disc.create(מקום, נתונים);   d.update(שינוי);   d.current();   d.destroy();
//
//   נתונים = {
//     tool:    "drums" | "beat" | "ear"               צבע הכלי. או color:{h, c, lc} (כמו --h --c --lc)
//     chapters:[{id, name, done, part}]                name באנגלית. done = הפרק הושלם כולו: העטיפה מלאה, המספר בצבע, והתקליט לבן. part = כמה מהעטיפה מלא, 0 עד 1
//     chapter: id                                      הפרק שעל המסך
//     steps:   [{id, name, desc, passed, locked, note}]   1 עד 12. name באנגלית, desc בעברית, note = תוספת קצרה (שיא)
//     current: id                                      השלב שלמעלה. בלי: השלב הבא
//     next:    id                                      השלב הבא (טבעת בצבע הכלי). בלי: הראשון שלא עברו ופתוח
//     from:    מספר                                    כמה שלבים היו מלאים בפעם הקודמת, אם הדף נטען מחדש. בזמן שהדף חי הרכיב זוכר לבד
//     keys:    [{id, label, icon}]                     המקשים למטה. icon = SVG מהקוד, לא טקסט מקובץ
//     info:    true                                    כפתור "מה זה" ליד מספרי הפרקים
//     keyEls:  [button, ...]                           במקום keys: כפתורים שכבר קיימים בדף, עם המאזינים שלהם
//     quiet:   true                                     השם מעל התקליט מוסתר עד שמסובבים ביד (בסיכום השם של מה שניגנו כבר כתוב למעלה)
//     again:   true                                     בפרק שהושלם כתוב מתחת לשם Play again (בבית)
//     toolEl:  אלמנט                                    בצד ימין של שורת הפרקים (בחירת היד בתופים). toolNote = ההסבר שלה בחלון ה-ⓘ
//     -- לדף הסיכום: --
//     headEl:  אלמנט                                    במקום מספרי הפרקים: התוצאה
//     at:      id                                       השלב שלמעלה לפני המילוי
//     finish:  true                                     הפרק הושלם עכשיו: אחרי המילוי התקליט מלבין, מסתובב ונכנס לעטיפה שלו (ending)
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
  const MAX=12, R=42.5, NODE=10.5, HUB=28; // באחוזים מקוטר התקליט
  const FLING=170, SOFT=120, REF=25; // התנועה (אוריה, 31.12: תנופה קצרה, משיכה רכה): קבוע ההאטה ומשך המשיכה באלפיות שנייה. REF = המרחק בין שלבים שעליו נבחרה התנופה
  const STOP=[.2,.95,.45,0,.75,.3,1,.55,.1,.85,.4];  // איפה כל קבוצת חריצים עוצרת. תמיד אותו מקום
  const FILL_MS=1300, END_FILL=500, END_MS=2500, END_TURNS=2; // סיום פרק (אוריה, סבב 4): 3 שניות בסך הכול, שני סיבובים
  const LOCK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="1"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  const STAR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.800l3 6.700 7.300.8-5.400 4.900 1.500 7.200L12 17.700l-6.400 3.700 1.500-7.200L1.700 9.300 9 8.500z"/></svg>';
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
    const per=100/n; // פרק שלם = תקליט שלם
    svg.querySelectorAll("path").forEach(p=>{
      const q=+p.dataset.q, wob=done>=n? 0 : (STOP[q%STOP.length]-.5)*1.15;
      const v=done<=0? 0 : done>=n? 100 : Math.max(1,Math.min(99,(done-.5+wob)*per));
      p.style.strokeDasharray=v.toFixed(2)+" 200"; p.style.opacity=v? (q%2? .62 : .95) : 0;
    });
  }

  function create(host, data){
    let D={}, on={}, sel=0, shown=null, rot=0, swap=null, timer=0, waiting=0, drag=null, dragged=false, dead=false, raw=0, raf=0, spinning=false, told=null, anim=null, box=null; // box: רוחב החלון וקוטר התקליט. anim: התנועה שמחכה או רצה עכשיו
    const memo={}; // לכל פרק: כמה מלאים הוצגו, ואיזה שלב היה למעלה. מזה יודעים מאיפה להתמלא ולהסתובב

    const root=el("div","dh"), nums=el("div","dh-nums"), ttl=el("div","dh-ttl"), name=el("b","dh-name"), sheet=el("dialog","dh-sheet"),
          well=el("div","dh-well"), sw=el("div","dh-sw"), rec=el("div","dh-rec"), spin=el("div","dh-spin"), nodes=el("div"), hub=el("button","dh-hub",PLAY), keys=el("div","dh-keys");
    let grv=grooves(), fin=null, eat=false, touched=false; // fin: סיום הפרק שרץ עכשיו. eat: הנגיעה שדילגה עליו לא נחשבת לחיצה
    nums.setAttribute("role","group"); nums.setAttribute("aria-label","פרקים");
    name.dir="auto"; ttl.setAttribute("aria-live","polite"); // שם של קטע מהטלפון יכול להיות בעברית
    nodes.setAttribute("role","radiogroup"); nodes.setAttribute("aria-label","שלבים");
    const redo=el("small","dh-again","Play again"); redo.hidden=true; ttl.append(name,redo); spin.append(grv,el("div","dh-face"),nodes); rec.append(spin,el("div","dh-shine"),hub); sw.append(rec); well.append(sw);
    root.append(nums,ttl,well,keys,sheet); host.append(root);

    const steps=()=>D.steps, step=()=>360/steps().length; // השלבים מתחלקים שווה על כל התקליט (אוריה, 31.12)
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
    const sleeve=(c,i)=>(window.Covers? Covers.html(D.tool,c.id,c.done? 1 : Math.min(.96,c.part||0)) : "")+`<i>${i+1}</i>`; // העטיפה, ועליה מספר הפרק
    const full=()=>{ const c=D.chapters.find(x=>x.id===D.chapter); return c && c.done!==undefined? c.done : doneCount()===steps().length; }; // פרק שהושלם: התקליט לבן
    function drawNums(){
      if(D.headEl){ if(nums.firstChild!==D.headEl) nums.replaceChildren(D.headEl); nums.classList.add("head"); nums.removeAttribute("aria-label"); return; }
      const had=document.activeElement, mine=D.toolEl && D.toolEl.contains(had)? had : null, inside=nums.contains(had);
      nums.classList.add("shelf");
      nums.replaceChildren(...D.chapters.map((c,i)=>{ const b=el("button","dh-num",sleeve(c,i)); b.setAttribute("aria-pressed",String(c.id===D.chapter)); b.setAttribute("aria-label",`פרק ${i+1}, ${c.name}${c.done? ", הושלם" : ""}`); b.classList.toggle("done",!!c.done);
        b.onclick=()=>{ if(c.id!==D.chapter && on.chapter) on.chapter(c.id); }; return b; }));
      if(D.info){ const b=el("button","dh-info",INFO), c=D.chapters.find(x=>x.id===D.chapter); b.setAttribute("aria-label",`מה זה ${c? c.name : "הפרק"}? הסבר קצר`); b.onclick=about; nums.append(b); }
      if(D.toolEl){ nums.append(D.toolEl); nums.classList.add("tooled"); }
      if(inside){ const b=mine || nums.querySelector("[aria-pressed=true]"); if(b) b.focus({preventScroll:true}); }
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
      row.append(close); const art=window.Covers && c? el("div","dh-cover",Covers.html(D.tool,c.id,c.done? 1 : Math.min(.96,c.part||0))) : null, why=art && el("p","dh-note"); if(why) why.textContent=c.done? "הפרק הושלם, והעטיפה מלאה." : "כל שלב שעוברים ממלא עוד חלק מהעטיפה.";
      sheet.replaceChildren(...(art? [art] : []),h,p,...(s.note? [note] : []),...(why? [why] : []),...(D.toolNote? [el("p","dh-note",null)] : []),row); if(D.toolNote) row.previousElementSibling.textContent=D.toolNote; sheet.setAttribute("aria-label",`הסבר: ${s.name}`); sheet.tabIndex=-1; sheet.showModal(); sheet.focus(); // בלי מסגרת מיקוד על הכפתור הראשון
    }
    sheet.addEventListener("click",e=>{ if(e.target===sheet) sheet.close(); });
    function drawKeys(){
      const list=D.keys||[]; keys.hidden=!list.length;
      keys.replaceChildren(...list.map(k=>{ const b=el("button","dh-key",(k.icon||"")+"<span></span>"); b.lastChild.textContent=k.label; b.dataset.id=k.id; b.onclick=()=>on.key && on.key(k.id,b); return b; }));
    }
    function drawNodes(){
      const n=steps().length;
      if(nodes.children.length!==n) nodes.replaceChildren(...steps().map((s,i)=>{ const b=el("button","dh-node","<i></i>"); b.setAttribute("role","radio"); const a=i*step()*Math.PI/180;
        b.style.cssText=`left:${(50+R*Math.sin(a)).toFixed(3)}%;top:${(50-R*Math.cos(a)).toFixed(3)}%;width:${NODE}%`; b.firstChild.textContent=i+1; const h=el("em","dh-hold",'<em class="dh-stars"></em>'); h.style.rotate=(i*step()).toFixed(3)+"deg"; b.append(h); b.onclick=()=>pick(i,true); return b; }));
      const nx=nextIdx();
      [...nodes.children].forEach((b,i)=>{ const s=steps()[i];
        b.classList.toggle("done",!!s.passed); b.classList.toggle("next",i===nx); b.classList.toggle("lock",!!s.locked);
        const k=s.passed? Math.min(3,s.stars||0) : 0, box=b.lastChild.firstChild; if(box.children.length!==k) box.innerHTML=STAR.repeat(k);
        b.setAttribute("aria-label",`שלב ${i+1}, ${s.name}${s.locked? ", עוד סגור" : s.passed? ", עברת"+(s.stars? `, ${s.stars} מתוך 3 כוכבים` : "") : i===nx? ", השלב הבא" : ", פתוח"}`); });
      show();
    }
    function mark(){
      [...nodes.children].forEach((b,i)=>{ b.classList.toggle("on",i===sel); b.setAttribute("aria-checked",String(i===sel)); b.tabIndex=i===sel? 0 : -1; });
    }
    function words(animate){
      const s=steps()[sel]; if(!s) return;
      name.textContent=s.name; redo.hidden=!D.again || !full(); ttl.classList.toggle("hush",!!D.quiet && !touched); if(hub.dataset.lock!==String(!!s.locked)){ hub.dataset.lock=!!s.locked; hub.innerHTML=s.locked? LOCK : PLAY; }
      hub.setAttribute("aria-disabled",String(!!s.locked)); hub.setAttribute("aria-label",s.locked? `${s.name}, עוד סגור` : `להתחיל: ${s.name}`);
      fit(); if(animate && !still.matches && ttl.animate) ttl.animate([{opacity:0,transform:"translateY(-6px)"},{opacity:1,transform:"none"}],{duration:220});
    }
    function fit(){ name.style.fontSize=""; const room=ttl.clientWidth-32, w=name.scrollWidth; if(room>0 && w>room) name.style.fontSize=(parseFloat(getComputedStyle(name).fontSize)*room/w).toFixed(1)+"px"; }
    /* ---------- התנועה: raw = הזווית האמיתית. בקצוות התקליט נמתח מעט וחוזר, ולא ממשיך מהאחרון לראשון ---------- */
    const last=()=>-(steps().length-1)*step();
    function show(){
      const L=last(), G=14; let x=raw, over=0;
      if(x>0){ over=G*(1-Math.exp(-x/G)); x=0; } else if(x<L){ over=-G*(1-Math.exp((x-L)/G)); x=L; }
      rot=x+over; spin.style.rotate=rot.toFixed(3)+"deg";
      [...nodes.children].forEach((b,i)=>{ b.firstChild.style.rotate=(-rot).toFixed(3)+"deg";
        const h=b.lastChild, k=h.firstChild.children.length; if(!k || !box) return; // כוכבים שהקצה היה חותך לא מוצגים. הם חוזרים כשמסובבים אליהם
        const a=(i*step()+rot)*Math.PI/180, n=box.d*NODE/100, x=(box.d*R/100-n*.78)*Math.sin(a), half=n*((k*.2+.05)*Math.abs(Math.cos(a))+.25*Math.abs(Math.sin(a)));
        h.style.opacity=Math.abs(x)+half<=box.w/2 && Math.cos(a)>0? 1 : 0; });
    }
    function halt(){ cancelAnimationFrame(raf); raf=0; spinning=false; }
    function follow(){ const i=clamp(Math.round(-raw/step())); if(i!==sel){ sel=i; mark(); words(false); } } // השם מתחלף תוך כדי סיבוב
    function landed(){ halt(); const id=steps()[sel].id; memo[D.chapter]={...memo[D.chapter], at:id}; if(id!==told && on.select) on.select(id); }
    function run(at, to, track){ // at(t) מחזיר [זווית, נגמר]. בזנב הסיבוב (פחות משתי מעלות) לחיצה על פליי כבר עובדת
      halt(); const t0=performance.now(); spinning=true;
      (function tick(now){ const [x,done]=at(Math.max(0,now-t0)); raw=x; spinning=Math.abs(x-to)>2; show(); if(track) follow(); if(!done) raf=requestAnimationFrame(tick); else if(track) landed(); else halt(); })(t0);
    }
    // נוסחה אחת לכל עצירה: מתחילה במהירות של האצבע ונגמרת בדיוק ב-to
    function ease(x0,to,v,tau){ const A=x0-to, B=v+A/tau; return t=>{ const d=(A+B*t)*Math.exp(-t/tau); return Math.abs(d)<.08 && t>tau? [to,true] : [to+d,false]; }; }
    function turn(deg, now){ if(drag && drag.move) return; if(now || still.matches){ halt(); raw=deg; show(); } else run(ease(raw,deg,0,SOFT),deg,false); }
    function release(v){ // v במעלות לאלפית שנייה. המרחק גדל עם המרחק בין השלבים, כדי שאותה זריקה תעבור אותו מספר שלבים
      const L=last(), s=step(); v=still.matches || Math.abs(v)<.04? 0 : Math.max(-2.5,Math.min(2.5,v));
      const to=Math.round((raw+v*FLING*s/REF)/s)*s, end=Math.max(L,Math.min(0,to));
      if(still.matches){ halt(); raw=end; show(); follow(); landed(); return; }
      run(ease(raw,end,v,v? FLING : SOFT),end,true);
    }

    function pick(i, tell){
      if(tell) touched=true; i=clamp(i); const changed=i!==sel; cancelFill(); sel=i; told=steps()[i].id; turn(-i*step()); mark(); words(changed);
      memo[D.chapter]={...memo[D.chapter], at:steps()[i].id};
      if(changed && tell && on.select) on.select(steps()[i].id);
    }

    /* ---------- חזרה משלב שהושלם: החריצים מתמלאים, ואז התקליט מסתובב ---------- */
    const visible=()=>{ const r=hub.getBoundingClientRect(); if(!r.width) return false; const x=document.elementFromPoint(r.x+r.width/2, r.y+r.height/2); return !!x && root.contains(x); };
    function cancelFill(){ if(fin) fin.stop(); anim=null; clearTimeout(timer); clearTimeout(waiting); timer=waiting=0; root.classList.remove("filling");
      if(shown!==null && shown!==doneCount()){ shown=doneCount(); fill(grv,steps().length,shown); memo[D.chapter]={...memo[D.chapter], done:shown}; } }
    function celebrate(to){
      clearTimeout(waiting); waiting=0;
      if(!visible()){ waiting=setTimeout(()=>celebrate(to),200); return; } // מתחת לסיכום או מוסתר: מחכים שיראו
      // שני פריימים, כדי שהמצב הישן יצויר ורק אז יתחיל לזוז
      requestAnimationFrame(()=>requestAnimationFrame(()=>{ if(dead) return; shown=doneCount(); root.classList.add("filling"); fill(grv,steps().length,shown); memo[D.chapter]={...memo[D.chapter], done:shown};
        const next=()=>{ root.classList.remove("filling"); timer=0; anim=null; if(to!==sel){ sel=to; turn(-to*step()); mark(); words(true); memo[D.chapter]={...memo[D.chapter], at:steps()[to].id}; } if(on.filled) on.filled(); };
        timer=setTimeout(D.finish? ()=>{ timer=0; ending(next); } : next, D.finish? END_FILL : FILL_MS); }));
    }

    /* ---------- סיום פרק: התקליט מלבין מהמרכז, קטן עד שרואים את כולו, מסתובב, נוטה על הצד ונכנס לעטיפה שלו במדף ----------
       ציר זמן אחד, וכל המקומות הם חלק ממנו. נגיעה מדלגת לסוף */
    function ending(after){
      const W=root.clientWidth, H=root.clientHeight, top=58, low=keys.offsetHeight, rb=root.getBoundingClientRect(), sb=sw.getBoundingClientRect(), d=sb.width, c=D.chapters.find(x=>x.id===D.chapter), say=44; // say: מקום למילים, בין המדף לתקליט
      const fit=Math.min(W-56,H-top-say-low-40), mid=top+say+(H-top-say-low)/2, dx=W/2-(sb.left-rb.left+d/2), dy=mid-(sb.top-rb.top+d/2), s=fit/d, T=(x,y,z,r)=>`translate(${x}px,${y}px) perspective(1100px) scale(${z}) rotateY(${r}deg)`, io="cubic-bezier(.45,0,.2,1)";
      const row=el("div","dh-nums shelf dh-over"), edge=el("div","dh-edge"); row.append(...D.chapters.map((x,i)=>{ const b=el("span","dh-num",sleeve(x===c? {...x, done:false, part:(x.part||1)-1/steps().length} : x,i)); b.classList.toggle("done",!!x.done && x!==c); return b; }));
      const mine=row.children[D.chapters.indexOf(c)]; const msg=el("p","dh-msg",`<i>✓</i> Chapter ${D.chapters.indexOf(c)+1} complete`); msg.setAttribute("role","status"); msg.style.top=(top+mid-fit/2)/2+"px"; root.append(row,edge,msg); root.classList.add("ending");
      const nb=mine.getBoundingClientRect(), nx=nb.left-rb.left+nb.width/2-W/2, ny=nb.top-rb.top+nb.height/2-mid, k=nb.height/300, h=fit/300; edge.style.left=W/2-6+"px"; edge.style.top=mid-150+"px";
      const anims=[], times=[], A=(e,f)=>anims.push(e.animate(f,{duration:END_MS,fill:"both",easing:"linear"}));
      A(spin.querySelector(".dh-face"),[{opacity:1,transform:"scale(.28)",easing:"cubic-bezier(.3,0,.3,1)"},{opacity:1,transform:"none",offset:.17},{opacity:1,transform:"none"}]);
      A(sw,[{transform:T(0,0,1,0),opacity:1},{transform:T(0,0,1,0),opacity:1,offset:.15,easing:io},{transform:T(dx,dy,s,0),opacity:1,offset:.38},{transform:T(dx,dy,s,0),opacity:1,offset:.62,easing:"cubic-bezier(.5,0,.8,.6)"},{transform:T(dx,dy,s,88),opacity:1,offset:.75},{transform:T(dx,dy,s,88),opacity:0,offset:.755},{transform:T(dx,dy,s,88),opacity:0}]);
      A(spin,[{transform:"rotate(0deg)"},{transform:"rotate(0deg)",offset:.26,easing:"cubic-bezier(.4,0,.3,1)"},{transform:`rotate(${-360*END_TURNS}deg)`,offset:.7},{transform:`rotate(${-360*END_TURNS}deg)`}]);
      A(msg,[{opacity:0},{opacity:0,offset:.18},{opacity:1,offset:.32},{opacity:1}]); // נשאר עד סוף התנועה, כך שאין רגע של מסך ריק
      A(edge,[{transform:`scale(.8,${h})`,opacity:0},{transform:`scale(.8,${h})`,opacity:0,offset:.735},{transform:`scale(.8,${h})`,opacity:1,offset:.75,easing:io},{transform:`translate(${nx}px,${ny}px) scale(.6,${k})`,opacity:1,offset:.9},{transform:`translate(${nx}px,${ny}px) scale(.6,${k})`,opacity:0,offset:.97},{transform:`translate(${nx}px,${ny}px) scale(.6,${k})`,opacity:0}]);
      const white=()=>root.classList.add("white"), paint=()=>{ const v=mine.querySelector(".cv"); if(v) v.style.setProperty("--cvp","100%"); mine.classList.add("done"); };
      times.push(setTimeout(white,END_MS*.1), setTimeout(paint,END_MS*.88));
      const clear=()=>{ times.forEach(clearTimeout); anims.forEach(a=>a.cancel()); row.remove(); edge.remove(); msg.remove(); root.classList.remove("ending"); D.finish=false; fin=null; white(); };
      const over=()=>{ if(!fin) return; const was=D.chapter; clear(); sw.style.opacity="0"; after(); if(D.chapter===was){ sw.style.opacity=""; sw.animate([{opacity:.3},{opacity:1}],{duration:600}); } }; // עברנו פרק: התקליט הבא נכנס מהצד, והלבן כבר על המדף
      times.push(setTimeout(over,END_MS+450)); fin={stop:clear, skip:over};
    }

    // שלב שלא עבר: החריצים מתקדמים רק חלק מהדרך, והתקליט נשאר
    function partial(){
      if(still.matches){ fill(grv,steps().length,D.reach); return; }
      if(!visible()){ waiting=setTimeout(partial,200); return; }
      waiting=0; requestAnimationFrame(()=>requestAnimationFrame(()=>{ if(!dead) fill(grv,steps().length,D.reach); }));
    }
    function paint(fromMemory){
      const m=memo[D.chapter]||{}, n=steps().length, done=doneCount(), from=m.done!==undefined? m.done : D.from, to=wanted();
      drawNodes(); root.classList.toggle("white", full() && !(D.finish && !still.matches)); sw.style.opacity="";
      const rise=from!=null && from<done && !still.matches;
      if(rise){
        let at=steps().findIndex(s=>s.id===(m.at!==undefined? m.at : D.at)); if(at<0) at=clamp(done-1);
        sel=at; shown=from; rec.classList.add("live"); grv.classList.add("jump"); fill(grv,n,from); turn(-at*step(),true); mark(); words(false);
        void rec.offsetWidth; rec.classList.remove("live"); grv.classList.remove("jump"); memo[D.chapter]={done:from, at:steps()[at].id}; anim={done, to}; celebrate(to);
      }else{
        const changed=to!==sel; sel=to; shown=done; if(fromMemory){ rec.classList.add("live"); grv.classList.add("jump"); }
        fill(grv,n,done); turn(-to*step(),fromMemory); mark(); words(changed && !fromMemory);
        if(fromMemory){ void rec.offsetWidth; rec.classList.remove("live"); grv.classList.remove("jump"); }
        memo[D.chapter]={done, at:steps()[to].id};
        if(D.reach>done) partial(); else if(D.from!=null && on.filled) timer=setTimeout(()=>{ timer=0; on.filled(); }, FILL_MS);
      }
    }

    /* ---------- מעבר פרק: הישן יוצא הצידה בסיבוב, והחדש נכנס ---------- */
    function change(dir){
      if(swap){ swap.dir=dir; return; } // כבר באמצע יציאה: בסוף יצויר מה שהגיע אחרון
      if(still.matches || !sw.animate){ paint(true); return; }
      const enter=(d,far=110)=>sw.animate([{transform:`translateX(${-far*d}%) rotate(${-140*d}deg)`},{transform:"none"}],{duration:520,easing:"cubic-bezier(.15,.7,.2,1)"});
      if(sw.style.opacity==="0"){ sw.style.opacity=""; paint(true); enter(dir,70); return; } // אחרי סיום פרק הישן כבר במדף: החדש נכנס מיד, בלי מסך ריק
      const out=sw.animate([{transform:"none"},{transform:`translateX(${110*dir}%) rotate(${140*dir}deg)`}],{duration:300,easing:"cubic-bezier(.6,0,.9,.4)",fill:"forwards"});
      swap={dir,out};
      out.onfinish=()=>{ const d=swap.dir; swap=null; if(dead) return; sw.style.opacity=""; paint(true); out.cancel(); enter(d); };
    }

    function update(next){
      if(dead) return;
      const before=D.chapter, list=next.chapters||D.chapters;
      if(next.on) on=next.on;
      if(next.chapter!==undefined && before!==undefined && next.chapter!==before){ cancelTimers(); D.current=undefined; D.next=undefined; D.from=undefined; D.finish=false; }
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
    function cancelTimers(){ if(fin) fin.stop(); anim=null; clearTimeout(timer); clearTimeout(waiting); timer=waiting=0; root.classList.remove("filling"); }

    /* ---------- יד, מקלדת, פליי ---------- */
    root.addEventListener("pointerdown",e=>{ if(!fin || keys.contains(e.target)) return; eat=true; setTimeout(()=>{ eat=false; },500); e.stopPropagation(); e.preventDefault(); fin.skip(); },true);
    root.addEventListener("click",e=>{ if(eat && !keys.contains(e.target)){ eat=false; e.stopPropagation(); e.preventDefault(); } },true);
    hub.onclick=()=>{ const s=steps()[sel]; if(s && !s.locked && !swap && on.start) on.start(s.id,hub); };
    const angle=e=>{ const b=rec.getBoundingClientRect(); return Math.atan2(e.clientY-b.top-b.height/2, e.clientX-b.left-b.width/2)*180/Math.PI; };
    rec.addEventListener("pointerdown",e=>{ if(drag || swap || e.button>0) return; const caught=spinning; if(!caught && e.target.closest(".dh-hub")) return; // נגיעה בזמן סיבוב עוצרת אותו
      cancelFill(); if(!raf) told=steps()[sel].id; halt(); dragged=false; drag={id:e.pointerId, a:angle(e), x:e.clientX, y:e.clientY, move:false, caught, log:[[e.timeStamp,raw]]}; });
    function move(e){
      if(!drag || e.pointerId!==drag.id) return;
      if(!drag.move){ if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8) return; drag.move=true; touched=true; words(false); halt(); drag.a=angle(e); rec.classList.add("live"); try{ rec.setPointerCapture(e.pointerId); }catch(x){} }
      const a=angle(e); let d=a-drag.a; if(d>180) d-=360; if(d<-180) d+=360; drag.a=a;
      raw=Math.max(last()-60,Math.min(60,raw+d)); show(); follow();
      drag.log.push([e.timeStamp,raw]); while(drag.log.length>2 && e.timeStamp-drag.log[0][0]>90) drag.log.shift();
    }
    function up(e){
      if(!drag || e.pointerId!==drag.id) return; const d=drag; drag=null; rec.classList.remove("live"); if(!d.move && !d.caught) return;
      dragged=true; setTimeout(()=>{ dragged=false; },0); // הלחיצה שהדפדפן שולח אחרי גרירה או עצירה ביד לא נחשבת
      const a=d.log[0], b=d.log[d.log.length-1], dt=b[0]-a[0]; // אצבע שעצרה לפני שעזבה: בלי תנופה
      release(d.move && e.type==="pointerup" && dt>0 && e.timeStamp-b[0]<50? (b[1]-a[1])/dt : 0);
    }
    addEventListener("pointermove",move); addEventListener("pointerup",up); addEventListener("pointercancel",up);
    rec.addEventListener("click",e=>{ if(dragged){ e.stopPropagation(); e.preventDefault(); } },true);
    rec.addEventListener("keydown",e=>{
      const to={ArrowRight:sel+1, ArrowDown:sel+1, ArrowLeft:sel-1, ArrowUp:sel-1, Home:0, End:steps().length-1}[e.key];
      if(to===undefined || swap) return; e.preventDefault(); const onNode=nodes.contains(document.activeElement); pick(to,true); if(onNode) nodes.children[sel].focus({preventScroll:true});
    });

    /* ---------- גודל: התקליט חציו למטה, והפליי תמיד כולו על המסך ---------- */
    function size(){
      if(!root.clientWidth || !root.clientHeight) return; if(fin && (root.clientWidth!==box.W || root.clientHeight!==box.H)) fin.skip(); // סובבו את הטלפון באמצע
      root.classList.toggle("wide", root.clientWidth>root.clientHeight*1.2);
      root.classList.toggle("low", !root.classList.contains("wide") && root.clientHeight<660);
      const w=well.clientWidth, h=well.clientHeight, d=Math.round(Math.max(240, Math.min(w*2.09, (h-12)/(.5+HUB/200), 900)));
      sw.style.width=sw.style.height=d+"px"; sw.style.marginInlineStart=((w-d)/2)+"px"; box={w,d,W:root.clientWidth,H:root.clientHeight}; show(); fit();
    }
    const watch=new ResizeObserver(size); watch.observe(root); watch.observe(well);

    update(data); size();
    if(document.fonts) document.fonts.ready.then(()=>{ if(!dead) fit(); });

    return {
      el:root, update, current:()=>steps()[sel].id, openInfo:about,
      // מה שכבר הראה הסיכום לא מתנגן שוב בבית
      forget(chapter){ delete memo[chapter]; if(D.chapter===chapter){ cancelTimers(); D.from=undefined; D.current=undefined; } },
      destroy(){ dead=true; halt(); cancelTimers(); watch.disconnect(); removeEventListener("pointermove",move); removeEventListener("pointerup",up); removeEventListener("pointercancel",up); root.remove(); }
    };
  }
  window.Disc={create, MAX};
})();
