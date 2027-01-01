// סאונדצ'ק: בית אחד לתופים, לביט ולאוזן (אוריה, סבב 5, 30.12). המסך עצמו = disc.js: ספרות הפרקים, שם השלב, תקליט מסתובב ומקשים.
// כאן: תרגום ההתקדמות של כל כלי לנתונים של התקליט. לפליי נקודת כניסה אחת: o.open(i, button)
// כאן גם המעבר: הכפתור שלחצו עליו גדל ונהיה המסך.
"use strict";
(function(){
  const el = (tag, cls, html) => { const e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; };

  /* החלפת גרסה בדיוק בזמן מעבר בין דפים: הדף מגרסה אחת והקבצים מאחרת, ו-names.js או disc.js חסרים (קרה ב-v26). מרעננים פעם אחת. עד הרענון הבית ריק, ולא קורס.
     גם אחרי הרענון אין שמות: ממשיכים עם השמות שבקוד */
  const HEAL="soundcheck.heal", flag=v=>{ try{ if(v===undefined) return sessionStorage.getItem(HEAL); v? sessionStorage.setItem(HEAL,v) : sessionStorage.removeItem(HEAL); }catch(e){ return "1"; } };
  if(!window.DiscNames || !window.Disc){
    if(!flag()){ flag("1"); if(flag()){ window.SCHome={render(){},title(e,u,l,more){ e.textContent=l.name+(more||""); },at(){},summary(){},name:(id,fallback)=>fallback,grow(b,go){ go(); }}; location.reload(); return; } }
    window.DiscNames=window.DiscNames||{drums:{ch:{},st:{}}, beat:{ch:{},st:{}}, ear:{ch:{},st:{}}};
  } else flag("");

  let unit=null, sel=null; // הפרק שעל המסך (זה שחזרת ממנו), והשלב שנבחר בו. בלי בחירה: השלב הבא
  let disc=null, o=null;    // התקליט (disc.js) נוצר פעם אחת, ואז רק מתעדכן: ככה הוא זוכר מאיפה להתמלא ולהסתובב
  const no = (u, l) => u.levels.indexOf(l)+1;
  const app = () => document.documentElement.dataset.app;
  const table = () => window.DiscNames[app()];
  // השם באנגלית מהטבלה (names.js). שלב שאין בה (קטע מהטלפון): השם שיש לו
  // ובקטע מהטלפון שהשמות בו בעברית: שמות התפקידים באנגלית. השם המקורי מופיע בחלון ה-ⓘ
  const EN={kick:"Kick",snare:"Snare",clap:"Clap",hat:"Hat",openhat:"Hat",bass:"Bass",low:"Low bass",high:"High bass",tom:"Tom",cym:"Cymbal",piano:"Piano",guitar:"Guitar"};
  const hebrew = s => /[\u0590-\u05FF]/.test(s);
  const name = (id, fallback, play) => { const n=table().st[id]; return n? n[0] : hebrew(fallback) && play? play.map(r=>EN[r]||r).join(" + ") : fallback; };

  // המקשים שמתחת לתקליט = הכפתורים שכבר בדף (עם המאזינים שלהם). אייקונים גדולים לאימון החופשי ולנתונים
  const ICON = {
    btnFree: '<path d="M12 6v36M24 6v36M36 6v36" opacity=".5"/><path d="M6 30h12M18 16h12M30 26h12" stroke-width="7"/>',
    btnStats: '<path d="M4 43h40" stroke-width="4"/><path d="M11 43V27M24 43V7M37 43V18" stroke-width="9"/>'
  };
  // מילה אחת באנגלית על כל מקש (אוריה, 30.12). aria-label נשאר בעברית
  const WORD = {btnLoad:"Add song", btnCal:"Fix timing", btnFree:"Free play", btnStats:"Stats"};
  function keys(home){
    const all=[...home.querySelectorAll(".htiles>button")];
    all.forEach(b=>{ b.setAttribute("aria-label",b.querySelector("b").textContent);
      if(ICON[b.id]) b.innerHTML=`<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true">${ICON[b.id]}</svg><b></b>`;
      const t=b.querySelector("b"); t.dir="ltr"; t.textContent=WORD[b.id]||t.textContent; });
    return all;
  }

  /* o = {units, levels, next, passed(level), stars(level) 0–3, unlocked(i), about(level), best(level), hint(level), open(i, button), start(level), info(unit), pick(level), tool: אלמנט, toolNote: טקסט}
     open = פליי בבית. start = פליי מתוך הסיכום, על שלב שסובבו אליו: סוגר את הסיכום ומתחיל מיד, בלי שאלות.  next = המקום של השלב הבא ברשימה, או -1.  best, hint, info ו-pick הם רשות */
  const whole = u => u.levels.every(l=>l.opt || o.passed(l)); // פרק שהושלם כולו. שלב רשות (opt) לא מעכב
  const shelf = () => o.units.map(x=>({id:x.id, name:table().ch[x.id] || x.name, done:whole(x), part:x.levels.filter(l=>o.passed(l)).length/x.levels.length})); // המדף: כמה מכל עטיפה מלא
  /* אחרי פרק שלם (1.1.2027): הבית ו-Next מובילים לשלב הבא שעוד לא עברו. לפרק גמור חוזרים רק דרך המדף, ו-picked זוכר שבחרו בו */
  let picked=null;
  const ahead = u => { const a=o.levels, k=a.indexOf(u.levels[u.levels.length-1])+1; return [...a.slice(k),...a.slice(0,k)].find(l=>!l.opt && !o.passed(l) && o.unlocked(a.indexOf(l))); };
  let shelved=null; // הפרקים שכבר על המדף. הסיום מתנגן פעם אחת, כשהפרק מושלם, ולא כשחוזרים לשלב בפרק גמור
  function render(options){
    o=options; if(!shelved) shelved=new Set(o.units.filter(whole).map(x=>x.id));
    let next=o.levels[o.next], u=o.units.find(x=>x.id===unit) || o.units.find(x=>x.levels.includes(next)) || o.units[0];
    if(whole(u) && picked!==u.id){ const l=ahead(u); if(l){ next=l; u=o.units.find(x=>x.levels.includes(l)); unit=u.id; sel=l.id; } }
    const free=l=>o.unlocked(o.levels.indexOf(l));
    const cur=u.levels.find(l=>l.id===sel) || (u.levels.includes(next)? next : u.levels.find(l=>free(l) && !o.passed(l)) || u.levels[u.levels.length-1]);
    const data={tool:app(), chapters:shelf(), chapter:u.id, info:true, again:true, more:!!o.info, ...(o.tool? {toolEl:o.tool, toolNote:o.toolNote} : {}),
      steps:u.levels.map(l=>({id:l.id, name:name(l.id,l.name,l.play), desc:(table().st[l.id]||[])[1] || (hebrew(l.name)? l.name : o.about? o.about(l) : ""), passed:!!o.passed(l), stars:o.stars? o.stars(l) : 0, locked:!free(l),
        note:[o.best && o.best(l), o.hint && o.hint(l)].filter(Boolean).join(" · ")})),
      current:cur.id, next:u.levels.includes(next)? next.id : null};
    if(disc) return disc.update(data);
    const home=document.getElementById("home"), host=el("div","dh-host");
    home.querySelector(".hscroll").hidden=true; home.append(host);
    disc=Disc.create(host, {...data, keyEls:keys(home), on:{
      select:id=>{ sel=id; const l=o.levels.find(x=>x.id===id); unit=picked=o.units.find(x=>x.levels.includes(l)).id; if(o.pick) o.pick(l); },
      chapter:id=>{ unit=picked=id; sel=null; render(o); },
      start:(id, b)=>{ picked=null; o.open(o.levels.findIndex(x=>x.id===id), b); },
      info:id=>o.info(o.units.find(x=>x.id===id))
    }});
    disc.el.querySelector(".dh-hub").id="go";
  }
  // שם של שלב בכל מקום אחר: מספר אחד והמונח
  function title(e, units, l, more){ const u=units.find(x=>x.levels.includes(l)), n=el("bdi"); n.textContent=name(l.id,l.name,l.play); e.replaceChildren(n, more||""); if(u) e.prepend(el("span","lno num",String(no(u,l))), " "); }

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
  /* ---------- הסיכום (אוריה, 30.12): אותו תקליט ----------
     s = {late, id, passed, pct, line, detail, say, parts, home, retry, sub, again, alt:{text, sub, label, go}|null, next:{id, go}|null}
     detail = אלמנט מתחת לשורת המשוב (רשות).  sub = תוספת קטנה על Again (מהירות), ו-again = מה שהוא עושה כשזה לא בדיוק retry.  retry ו-alt סוגרים את הסיכום לבד.
     למטה תמיד שלושה מקשים (אוריה, 31.12): Next · Again · בית. אין הבא: במקומו alt (Slower, Full speed), ואם אין גם הוא נשארים שניים.
     עבר ויש הבא: החריצים מתמלאים, התקליט מסתובב לשלב הבא, והפליי מתחיל אותו. אחרת: הפליי = שוב, ואין סיבוב.
     התקליט נגרר כמו בבית, ואפשר להתחיל ממנו כל שלב פתוח */
  let end=null;
  function summary(box, s){
    const u=o.units.find(x=>x.levels.some(l=>l.id===s.id)), level=u && u.levels.find(l=>l.id===s.id); picked=null;
    const fresh=!!u && s.passed && whole(u) && !shelved.has(u.id); if(fresh) shelved.add(u.id);
    // סיימו פרק: הבא הוא השלב הראשון שעוד לא עברו, גם אם הוא לא הבא ברשימה. בתוך פרק גמור ממשיכים לפי הסדר
    if(u && s.passed && whole(u) && (fresh || !s.next || !u.levels.some(l=>l.id===s.next.id))){ const l=ahead(u); if(l && !(s.next && s.next.id===l.id)) s={...s, next:{id:l.id, go:()=>o.start(l)}}; }
    const nu=s.passed && s.next && o.units.find(x=>x.levels.some(l=>l.id===s.next.id)), adv=!!nu;
    const free=l=>o.unlocked(o.levels.indexOf(l));
    const stepsOf = x => x.levels.map(l=>({id:l.id, name:name(l.id,l.name,l.play), passed:!!o.passed(l), stars:o.stars && (s.passed || l.id!==s.id)? o.stars(l) : 0, locked:l.id!==s.id && !free(l)})); // מה שרק עכשיו ניגנו תמיד אפשר שוב
    const steps = u? stepsOf(u) : [{id:s.id, name:"Free play", passed:false, locked:false}];
    const done=steps.filter(x=>x.passed).length, here=level? name(level.id,level.name,level.play) : "Free play";
    const bar=el("div","dsum-bar"), i=el("button","dsum-info",'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v.5"/></svg>');
    i.type="button"; i.setAttribute("aria-label","פירוט"); bar.append(i);
    const head=el("div"), pct=el("b","dsum-pct"), line=el("p","dsum-say"); pct.textContent=Math.round(s.pct)+"%"; line.textContent=s.line; const played=el("b","dsum-name"); played.dir="auto"; played.textContent=here; // השם של מה שניגנו. השלב הבא כתוב רק על Next
    if(s.passed){ const k=el("b","dsum-ok"); k.textContent=fresh && matchMedia("(prefers-reduced-motion:reduce)").matches? `✓ Chapter ${o.units.indexOf(u)+1} complete` : "✓ Passed"; line.prepend(k," · "); }
    head.append(bar,played,pct,line,...(s.detail? [s.detail] : []));
    // הכיול מוצע רק אחרי שניגנו, ורק כשיש סיבה: לא עברו, או שהכול יצא מוקדם או מאוחר באותה מידה (31.12). אחרי הכיול מתחיל אותו שלב
    if(s.late && Frame.lat.need){ const b=el("button","dsum-fix"); b.type="button"; b.textContent="Feels off? Fix the timing"; b.setAttribute("aria-label","מרגיש לא מדויק? כיול קצר, שמונה לחיצות"); b.onclick=()=>Frame.calibrate(s.retry); head.append(b); }
    const host=el("div","dh-host"); if(end) end.destroy();
    box.classList.add("sum","dsum"); box.replaceChildren(host);
    const key=k=>{ const b=el("button",null,k.icon? icon(k.icon) : ""); b.type="button"; if(k.text){ const t=el("b"); t.dir="ltr"; t.textContent=k.text; b.append(t); } if(k.sub){ const m=el("small"); m.dir="ltr"; m.textContent=k.sub; b.append(m); } if(k.label) b.setAttribute("aria-label",k.label); b.onclick=k.go; return b; };
    const first = adv? {text:"Next", sub:name(s.next.id,(o.levels.find(l=>l.id===s.next.id)||{}).name||"",(o.levels.find(l=>l.id===s.next.id)||{}).play), label:"הבא: "+name(s.next.id,"השלב הבא"), go:s.next.go} : s.alt;
    // הסדר בדף מימין לשמאל, ולכן על המסך: Next משמאל, Again, ובית מימין
    const keys=[key({icon:"home", label:"לבית", go:s.home}), key({text:"Again", sub:s.sub, label:s.sub? "שוב, "+s.sub : "שוב", go:s.again||s.retry}), ...(first? [key(first)] : [])];
    const about = close => { const h=el("h3"), p=el("p"); h.dir="ltr"; h.textContent=here; p.textContent=s.say;
      const rows=(s.parts&&s.parts.length>1? s.parts : []).map(x=>{ const r=el("p","dsum-part"), a=el("span"), b=el("b"); a.textContent=x.name; b.textContent=Math.round(x.pct)+"%"; r.append(a,b); return r; });
      const weak=(s.parts||[]).find(x=>x.drill); if(weak){ const b=el("button","dsum-drill"); b.type="button"; b.textContent="Drill "+weak.name; b.setAttribute("aria-label",`לתרגל רק ${weak.name}`); b.onclick=()=>{ close(); weak.drill(); }; rows.push(b); }
      return [h,p,...rows]; };
    // הבא בפרק אחר: קודם מתמלא הפרק הזה, ואז התקליט מתחלף
    let moved=false;
    const filled = () => { if(moved || !adv || nu===u) return; moved=true; end.update({chapter:nu.id, steps:stepsOf(nu), current:s.next.id, next:s.next.id}); };
    const cur = adv && nu===u? s.next.id : s.id;
    end=Disc.create(host, {tool:app(), quiet:true, chapters:u? shelf() : [{id:"free", name:"Free play", done:false, part:0}], chapter:u? u.id : "free", steps, finish:fresh,
      current:cur, next:adv? cur : null, at:s.id, from:s.passed && u? Math.max(0,done-1) : null, reach:!s.passed && u? done+Math.min(.75,s.pct/100) : null,
      headEl:head, about, keyEls:keys, on:{ filled, start:id=>{ if(adv && id===s.next.id) return s.next.go(); if(id===s.id || !u) return s.retry(); o.start(o.levels.find(x=>x.id===id)); } }});
    end.el.classList.add("dsum-d"); if(first) keys[2].classList.add("main");
    { const w=el("span","hd dsum-home"); keys[0].before(w); w.append(keys[0]); } // .hd button = הכפתור לבית בכל מסך. מחוות חזור ובודק הרצפה לוחצים עליו
    i.onclick=()=>end.openInfo();
    // בית: הפרק והשלב שהגענו אליהם, בלי לנגן שוב את אותה תנועה
    if(u){ unit=(adv? nu : u).id; sel=adv? s.next.id : s.id; if(disc){ disc.forget(u.id); if(adv) disc.forget(nu.id); } }
  }
  window.SCHome = {render, grow, title, name, summary, at(id, level){ unit=id; sel=level||null; }};
})();
