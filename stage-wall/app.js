"use strict";
/* המסכים והמשחק. לא מכיר שום מנוע ציור: הכול דרך D, התחום הנוכחי (הממשק בראש domain-hydra.js).
   הפריסה ב-layout.css, הצבעים ב-theme.css. */

/* ---------- אחסון ----------
   כותבים רק ל-"wall-v1". את "stage-v1" (הבמה הישנה, אותו origin) רק קוראים, וממזגים: בכוכבים לוקחים את הגבוה.
   הכול מסונן, כך ששום ערך מהאחסון לא מגיע למנוע כמו שהוא. */
const KEY="wall-v1", OLD_KEY="stage-v1";
function readJSON(k){ try{ const o=JSON.parse(localStorage.getItem(k)); return o&&typeof o==="object"? o : {}; }catch(e){ return {}; } }
const domainById=id=>DOMAINS.find(d=>d.id===id)||DOMAINS[0];
function loadState(){
  const mine=readJSON(KEY), old=readJSON(OLD_KEY), S={stars:{}, free:{}, cur:{}};
  DOMAINS.forEach(d=>d.levels.forEach(l=>{ const n=Math.max(...[mine,old].map(o=>{ const v=o.stars&&o.stars[l.key]; return Number.isInteger(v)&&v>0? Math.min(v,3) : 0; })); if(n) S.stars[l.key]=n; }));
  DOMAINS.forEach(d=>{
    const f=(mine.free&&(mine.free[d.id] || (d.id==="hydra"&&mine.free))) || (d.id==="hydra"&&old.free) || {};
    S.free[d.id]=d.sanitize(f);
    const cur=[mine.cur&&mine.cur[d.id], mine.curKey, old.curKey].find(k=>d.levels.some(l=>l.key===k)); if(cur) S.cur[d.id]=cur;
  });
  const first=(a,b,ok)=> ok(a)? a : ok(b)? b : undefined;
  const isBool=v=>typeof v==="boolean", isView=v=>v==="pal"||v==="val";
  S.domain=domainById(mine.domain).id;
  S.view=mine.view==="code"? "code" : "board";
  S.muted=!!first(mine.muted, old.muted, isBool);
  S.colorView=first(mine.colorView, old.colorView, isView)||"pal";
  S.howSeen=!!mine.howSeen;
  S.seenFn=Array.isArray(mine.seenFn)? mine.seenFn.filter(f=>typeof f==="string").slice(0,20) : [];
  if(old.snd&&typeof old.snd==="object") SND={...SND, ...old.snd};
  return S;
}
let S=null, D=null, G=null; // נטענים ב-boot()
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){} }
function buzz(ms){ if(navigator.vibrate && navigator.userActivation?.hasBeenActive!==false){ try{ navigator.vibrate(ms); }catch(e){} } }
function boot(){ S=loadState(); D=domainById(S.domain); applyMute(); }

const byKey=k=>D.levels.findIndex(l=>l.key===k);
function firstUnfinished(){ const i=D.levels.findIndex(l=>!S.stars[l.key]); return i<0? D.levels.length-1 : i; }
function curIndex(){ const i=byKey(S.cur[D.id]); return i>=0? i : firstUnfinished(); }
const starStr=n=>"★".repeat(n)+"☆".repeat(3-n);
// שם שלב: המונח המקצועי בלבד. כשיש יותר משני פרמטרים, שמות הפונקציות
function levelName(L){ const t=L.open.map(D.shortName); return (t.length<=2? t : [...new Set(t.map(x=>x.split(" ")[0]))]).join(" + "); }
// איך מציגים מספר שלב (עוד לא הוחלט): רק כאן
const levelLabel=L=>L.name;

/* ---------- בית ---------- */
function renderHome(){
  const dom=$("domains"); dom.textContent="";
  DOMAINS.forEach(d=>{ const b=document.createElement("button"); b.setAttribute("aria-pressed", d===D);
    b.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${d.icon}</svg><span>${d.name}</span>`;
    b.onclick=()=>{ buzz(8); D=d; S.domain=d.id; save(); renderHome(); }; dom.appendChild(b); });
  const ci=curIndex(), L=D.levels[ci]; D.prepare(L);
  const done=D.levels.filter(l=>S.stars[l.key]).length, stars=D.levels.reduce((a,l)=>a+(S.stars[l.key]||0),0);
  $("hbDomain").textContent=D.name; $("hbNum").textContent=levelLabel(L); $("hbName").textContent=levelName(L); $("hbMeta").textContent=`${done} מתוך ${D.levels.length} שלבים · ${stars} כוכבים`;
  const box=$("lvls"); box.textContent="";
  D.levels.forEach((l,i)=>{ const b=document.createElement("button"), n=S.stars[l.key]||0;
    b.className="key n"+(i===ci?" next":""); b.setAttribute("aria-label",`שלב ${levelLabel(l)}, ${n} כוכבים`);
    b.innerHTML=`<b>${levelLabel(l)}</b><small>${"★".repeat(n)}</small>`;
    b.onclick=()=>{ buzz(8); growInto(b,()=>startLevel(i)); }; box.appendChild(b); });
}
function goHome(){
  endCelebrate(); stopMusic(); showTarget(false); G=null;
  ["play","sheet","intro","codeSheet"].forEach(id=>{ $(id).hidden=true; });
  document.body.classList.remove("playing");
  $("home").hidden=false; renderHome();
}

/* ---------- משחק ---------- */
function startLevel(i){
  const L=D.levels[i]; D.prepare(L);
  const target={...D.def,...L.t}, mine={...target};
  L.open.forEach(k=>{ const c=L.choices&&L.choices[k], o=D.params[k].opts.filter(x=>!c||c.includes(x.v)), ti=o.findIndex(x=>x.v===target[k]); mine[k]=o[(ti+1)%o.length].v; }); // מתחילים במקום אחר
  G={mode:"level", L, i, target, mine, showing:false, tries:0, wrong:[]};
  S.cur[D.id]=L.key; save();
  // פעם ראשונה: מסבירים לפני שהמוזיקה מתחילה
  if(S.stars[L.key] || (L.gen && S.howSeen && !D.news(L,S.seenFn))) openPlay(); else showIntro(true);
}
function startFree(){ G={mode:"free", L:{open:D.keys, bpm:D.music.bpm}, mine:{...S.free[D.id]}, showing:false, wrong:[]}; openPlay(); }
function showIntro(before){
  const L=G.L, parts=[];
  if(G.mode==="free") parts.push("<p>כל הפרמטרים פתוחים. כל שינוי נראה מיד.</p>");
  else {
    if(!before || !S.howSeen) parts.push(`<p>על המסך <b>התמונה שלך</b>. כדי לראות את <b>המטרה</b> מחזיקים את התמונה, או את כפתור העין.</p><p>משנים את <b>${L.open.map(D.shortName).join(", ")}</b>, בלוח המכוונים או בקוד, עד שזה אותו דבר. ואז <b>GO</b>. בניסיון הראשון = שלושה כוכבים.</p>`);
    const fresh=D.news(L,S.seenFn);
    if(fresh){ parts.push(`<p><b>חדש:</b> ${fresh.html}</p>`); S.seenFn=[...new Set([...S.seenFn, fresh.id])]; save(); }
    parts.push(`<p>${L.tip}</p>`);
  }
  $("inTitle").textContent= G.mode==="free"? "מצב חופשי" : `שלב ${levelLabel(L)}`;
  $("inBody").innerHTML=parts.join("");
  $("btnStart").textContent= before? "▶ לשלב" : "חזרה";
  $("btnStart").onclick=()=>{ buzz(8); $("intro").hidden=true; if(before){ S.howSeen=true; save(); openPlay(); } };
  $("intro").hidden=false;
}
function renderLvStars(){ $("lvStars").textContent= G.mode==="free"? "" : starStr(S.stars[G.L.key]||0); }
function renderTools(){ const box=$("tools"); box.textContent=""; box.hidden=!D.tools; if(D.tools) D.tools(box); }
function openPlay(){
  const free=G.mode==="free";
  $("home").hidden=true; $("sheet").hidden=true; $("play").hidden=false;
  document.body.classList.add("playing");
  $("play").classList.toggle("free", free);
  $("lvTitle").textContent= free? "חופשי · "+D.name : levelName(G.L);
  $("lvSub").textContent= free? "" : `שלב ${levelLabel(G.L)} מתוך ${D.levels.length}`;
  $("tip").innerHTML= free? "" : G.L.tip;
  $("hint").textContent= free? "כל שינוי נראה מיד." : "מחזיקים את התמונה או את העין כדי לראות את המטרה.";
  $("actions").hidden=free; $("beats").hidden=false; setMsg("");
  renderLvStars(); setPhoneKeys(false);
  DOMAINS.forEach(d=>{ if(d!==D) d.show(false); });
  D.show(true); D.start();
  startMusic(G.L.bpm, D.music.train); renderTools();
  buildKeys(); setView(S.view);
  applyWall();
  $("play").querySelector(".a-panel").scrollTop=0;
}
const shown=()=> G.showing? G.target : G.mine;
function applyWall(){ D.draw(shown()); showCode(); }
// המטרה מוצגת רק כל עוד מחזיקים, עם מסגרת וכיתוב שלא משאירים ספק
function showTarget(on){
  if(!G||G.mode!=="level"||endParty) on=false;
  $("targetFrame").hidden=!on; $("stage").classList.toggle("show-target",on); $("btnPeek").setAttribute("aria-pressed",on);
  if(G && G.showing!==on){ G.showing=on; applyWall(); }
}
// שורת הקוד: כשמוצגת המטרה הקוד שלה מוסתר
function showCode(){
  const hidden=G.showing, t= hidden? "קוד המטרה מוסתר" : D.toCode(G.mine);
  $("codeTxt").textContent=t; $("codeTxt").classList.toggle("hidden-code", hidden);
  $("codeIn").classList.toggle("target-on", hidden);
  $("codeInfo").hidden=hidden;
}
// ציור פעם אחת בפריים, כדי שגרירה של פיידר לא תבנה שרשרת על כל אירוע
let drawQueued=false;
function scheduleDraw(){
  showCode(); if(drawQueued) return; drawQueued=true;
  requestAnimationFrame(()=>{ drawQueued=false; if(G) applyWall(); });
}
function setMsg(text, bad){ const m=$("msg"); m.textContent=text; m.className="msg"+(bad?" bad":""); }

/* ---------- שינוי מהלוח (board.js). מצב הקוד ב-editor.js, ושניהם עורכים את G.mine ---------- */
function choose(k,v){
  G.mine[k]=v; G.wrong=G.wrong.filter(x=>x!==k); setMsg("");
  const row=document.querySelector(`#ctl [data-row="${k}"]`); if(row) row.classList.remove("wrong");
  if(G.mode==="free"){ S.free[D.id]={...G.mine}; save(); }
  scheduleDraw();
}

function showCodeInfo(){
  if(!G) return;
  const free=G.mode==="free";
  $("cxBody").innerHTML=`<p>${free? "במצב החופשי הכול פתוח לשינוי." : `בשלב הזה משנים: <b>${G.L.open.map(D.shortName).join(", ")}</b>. כל השאר קבוע, כדי שתראה רק מה זה עושה.`}</p>`+D.explain(G.mine, G.L.open, free);
  $("codeSheet").hidden=false;
}

/* ---------- GO ---------- */
const wrongKeys=()=> G.L.open.filter(k=>D.relevant(k,G.target) && G.mine[k]!==G.target[k]);
function go(){
  if(!G||G.mode!=="level"||endParty) return;
  if(S.view==="code"&&codeError){ setMsg("יש טעות בקוד. תקן אותה ואז GO.", true); return; }
  G.tries++; const wrong=wrongKeys();
  if(!wrong.length){ buzz(30); return finish(); }
  buzz([40,60,40]);
  const total=G.L.open.length, ok=total-wrong.length;
  if(G.tries>=2){ G.wrong=wrong; if(S.view==="board") renderBoard(); setMsg(`${ok} מתוך ${total} נכונים. ${S.view==="board"? "סימנתי מה לא תואם." : "לא תואם: "+wrong.map(D.shortName).join(", ")}`, true); }
  else setMsg(total>1? `${ok} מתוך ${total} נכונים. הסתכל שוב.` : "עוד לא. הסתכל שוב.", true);
}
function finish(){
  const stars=Math.max(1, 4-G.tries);
  S.stars[G.L.key]=Math.max(S.stars[G.L.key]||0, stars);
  S.cur[D.id]=(D.levels[G.i+1]||G.L).key; save(); renderLvStars();
  $("resTitle").textContent= stars===3? "בול!" : stars===2? "יפה" : "עברת";
  $("resStars").textContent=starStr(stars);
  $("resText").textContent= stars<3? "שלושה כוכבים = נכון בניסיון הראשון." : "";
  $("resCode").textContent=D.toCode(G.target);
  $("btnNext").hidden=G.i>=D.levels.length-1;
  celebrate(()=>{ $("sheet").hidden=false; });
}

/* ---------- תנועה ---------- */
const still=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const fullRect=()=>({left:"0px",top:"0px",width:innerWidth+"px",height:innerHeight+"px"});
const rectOf=el=>{ const r=el.getBoundingClientRect(); return {left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px"}; };
// הבלוק שלחצו עליו גדל ונהיה המסך, ואז השלב מופיע מתחתיו
let growing=false;
function growInto(el, run){
  if(growing) return;
  if(still()||!el.animate){ run(); return; }
  growing=true;
  const d=document.createElement("div"), cs=getComputedStyle(el); d.className="grow";
  d.style.setProperty("background",cs.backgroundColor==="rgba(0, 0, 0, 0)"? getComputedStyle(document.documentElement).getPropertyValue("--sf") : cs.backgroundColor);
  const from=rectOf(el); Object.entries(from).forEach(([k,v])=>d.style.setProperty(k,v)); document.body.appendChild(d);
  d.animate([{...from,borderRadius:cs.borderRadius},{...fullRect(),borderRadius:"0px"}],{duration:550,easing:"cubic-bezier(.4,0,.2,1)",fill:"forwards"}).onfinish=()=>{
    run();
    d.animate([{opacity:1},{opacity:0}],{duration:220,fill:"forwards"}).onfinish=()=>{ d.remove(); growing=false; };
  };
}
// הצלחה: התמונה ממלאת את המסך לכמה שניות וחוזרת. נגיעה מדלגת
let endParty=null;
function celebrate(then){
  const st=$("stage"), from=rectOf(st), move=(a,b,done)=>{ if(still()||!st.animate) return done&&done(); st.animate([a,b],{duration:500,easing:"ease-in-out"}).onfinish=done||null; };
  showTarget(false); st.classList.add("celebrate"); move(from,fullRect());
  let timer=0, leaving=false;
  const finishNow=()=>{ clearTimeout(timer); st.classList.remove("celebrate"); st.removeEventListener("pointerdown",skip); endParty=null; };
  const skip=()=>{ finishNow(); then(); };
  const back=()=>{ if(leaving) return; leaving=true; move(fullRect(),from,skip); if(still()||!st.animate) return; };
  timer=setTimeout(back,3000);
  // הנגיעה שמדלגת לא מפעילה את "להחזיק כדי לראות": המאזין רץ אחריו, ו-showTarget חסום בזמן החגיגה
  setTimeout(()=>{ if(endParty) st.addEventListener("pointerdown",skip); },0);
  endParty=finishNow;
}
function endCelebrate(){ if(endParty) endParty(); }

/* ---------- לולאת הציור ---------- */
let lastT=0;
function frame(now){
  requestAnimationFrame(frame);
  const dt=lastT? Math.min(100, now-lastT) : 16; lastT=now;
  if(!G||$("play").hidden||document.hidden) return;
  D.frame(shown(), dt);
  const bp=beatPos(), beat=((Math.floor(bp)%4)+4)%4, lit=bp>=0 && bp-Math.floor(bp)<.3 && !(D.music.train&&MUS.source!=="loop");
  [...$("beats").children].forEach((d,k)=>d.classList.toggle("on", lit&&beat===k));
}

/* ---------- חיבורים ---------- */
function applyMute(){ const b=$("muteBtn"); setMuted(S.muted); b.setAttribute("aria-pressed", S.muted); b.setAttribute("aria-label", S.muted? "הפעל סאונד" : "השתק סאונד"); }
// "מחזיקים כדי לראות": על התמונה אחרי לחיצה ארוכה, ועל כפתור העין מיד
function holdToShow(el, delay){
  let timer=0;
  const off=()=>{ clearTimeout(timer); showTarget(false); };
  el.addEventListener("pointerdown",e=>{ if(e.button) return; try{ el.setPointerCapture(e.pointerId); }catch(x){} clearTimeout(timer); timer=setTimeout(()=>{ buzz(8); showTarget(true); },delay); });
  ["pointerup","pointercancel","lostpointercapture"].forEach(t=>el.addEventListener(t,off));
  el.addEventListener("contextmenu",e=>e.preventDefault());
  el.addEventListener("keydown",e=>{ if(e.key===" "||e.key==="Enter"){ e.preventDefault(); showTarget(true); } });
  el.addEventListener("keyup",off); el.addEventListener("blur",off);
}
holdToShow($("stage"),300); holdToShow($("btnPeek"),0);
$("muteBtn").onclick=()=>{ S.muted=!S.muted; save(); buzz(6); applyMute(); };
$("btnContinue").onclick=()=>{ buzz(8); growInto($("btnContinue"),()=>startLevel(curIndex())); };
$("btnFree").onclick=()=>{ buzz(8); startFree(); };
$("btnBack").onclick=goHome;
$("btnToHome").onclick=goHome;
$("btnHelp").onclick=()=>{ if(G) showIntro(false); };
$("btnGo").onclick=go;
$("btnNext").onclick=()=>{ $("sheet").hidden=true; startLevel(G.i+1); };
$("btnAgain").onclick=()=>{ $("sheet").hidden=true; startLevel(G.i); };
$("codeInfo").onclick=()=>{ buzz(6); showCodeInfo(); };
$("cxClose").onclick=()=>{ $("codeSheet").hidden=true; };
$("codeSheet").onclick=ev=>{ if(ev.target.id==="codeSheet") $("codeSheet").hidden=true; };
$("fileIn").onchange=async ev=>{
  const file=ev.target.files&&ev.target.files[0]; ev.target.value=""; if(!file||!G) return;
  ensureAudio(); setMsg("טוען…");
  try{
    MUS.buf=await ctx.decodeAudioData(await file.arrayBuffer()); MUS.source="file"; MUS.fileName=file.name.replace(/\.[^.]+$/,"").slice(0,24);
    setMsg(""); if(G){ startMusic(D.music.bpm, true); renderTools(); }
  }catch(e){ setMsg("לא הצלחתי לקרוא את הקובץ הזה", true); }
};
// יוצאים מהאפליקציה: עוצרים את הסאונד (וגם את המיקרופון), וכשחוזרים ממשיכים
document.addEventListener("visibilitychange",()=>{ if(!G||$("play").hidden) return; if(document.hidden){ showTarget(false); stopMusic(); } else startMusic(G.L.bpm, D.music.train); });
let fitTimer=0;
new ResizeObserver(()=>{ clearTimeout(fitTimer); fitTimer=setTimeout(()=>{ if(G&&!$("play").hidden) D.resize(); },150); }).observe($("stage"));
// הלשונית "קונסולה": בתוך stage-ma/wall/ חוזרים תיקייה אחת, ולפני ההעברה עוברים לתיקייה השכנה
$("tabConsole").href= /\/stage-ma\/wall\//.test(location.pathname)? "../" : "../stage-ma/";
