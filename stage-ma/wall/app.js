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
// מספר שלב = המספר בתוך הפרק (home.js)
const levelLabel=L=>String(placeOf(D,L).no);
// מה משנים: רשימה של תיאורים שלמים (he), ולא משפט שמודבק משמות הפקדים
const whatList=keys=>`<ul class="what">${keys.map(k=>`<li><bdi dir="ltr">${D.params[k].en}</bdi>: ${D.params[k].he}</li>`).join("")}</ul>`;

/* ---------- בית ---------- */
function goHome(){
  endChapterParty(); afterChapter=null; endCoach(); restoreView(); endTyping(false); endGuess(); endCelebrate(); stopMusic(); showTarget(false); const left=G&&G.mode==="level"? G.L.key : null; G=null;
  ["play","sheet","intro","codeSheet"].forEach(id=>{ $(id).hidden=true; });
  document.body.classList.remove("playing");
  $("home").hidden=false; if(left) cameFrom(left); else homeReset(); renderHome();
}

/* ---------- משחק ---------- */
// בשלב כתיבה (write) מוצג הקוד, ואחריו חוזרים לתצוגה שהייתה
function restoreView(){ if(G&&G.back){ S.view=G.back; G.back=null; save(); } }
const lastStart={}; // כדי ש"שוב" יתחיל ממקום אחר
function startLevel(i){
  endCoach(); restoreView(); const L=D.levels[i]; D.prepare(L);
  const target={...D.def,...L.t}, from=lastStart[L.key]=pickStart(D,L,lastStart[L.key]), mine={...target,...from}; // start.js
  G={mode:"level", L, i, target, mine, showing:false, tries:0, wrong:[]};
  S.cur[D.id]=L.key; save();
  // פעם ראשונה: מסבירים לפני שהמוזיקה מתחילה
  if(!S.stars[L.key] && !S.howSeen && !L.write && placeOf(D,L).no===1){ openPlay(); startCoach(); }
  else if(S.stars[L.key] || (L.gen && S.howSeen && !D.news(L,S.seenFn))) openPlay(); else showIntro(true);
}
function startFree(){ G={mode:"free", L:{open:D.keys, bpm:D.music.bpm}, mine:{...S.free[D.id]}, showing:false, wrong:[]}; openPlay(); }
// הוראות (אוריה, 31.12): על המסך רק אנגלית קצרה וסמל. העברית מאחורי ⓘ
const EYE='<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.8"/></svg>';
const heMore=html=>`<button type="button" class="he-btn" aria-expanded="false" aria-label="הסבר בעברית">ⓘ</button><div class="he" dir="rtl" hidden>${html}</div>`;
const en=(html,cls)=>`<p class="en${cls?" "+cls:""}" dir="ltr">${html}</p>`;
document.addEventListener("click",e=>{ const b=e.target.closest(".he-btn"); if(!b) return; const d=b.nextElementSibling; d.hidden=!d.hidden; b.setAttribute("aria-expanded",!d.hidden); placeCoach(); if(!d.hidden) d.scrollIntoView({block:"nearest"}); });
function showIntro(before){
  const L=G.L, parts=[], he=[];
  if(G.mode==="free"){ parts.push(en("All open. Every change shows.")); he.push("<p>כל הפרמטרים פתוחים. כל שינוי נראה מיד.</p>"); }
  else {
    if(!before || !S.howSeen){
      parts.push(en(`${EYE} Hold <b>Target</b>`), en("⇆ Match it"), en("✓ <b>GO</b>"));
      he.push(`<p>על המסך <b>התמונה שלך</b>. כדי לראות את <b>המטרה</b> מחזיקים את הכפתור <b>Target</b>, או את התמונה עצמה.</p><p>כשהתמונה שלך נראית כמו המטרה, לוחצים <b>GO</b>. הצלחה בניסיון הראשון נותנת שלושה כוכבים.</p>`);
    }
    parts.push(en(`${L.write? "⌨ Write" : "Change"}: ${L.open.map(k=>`<b>${D.params[k].en}</b>`).join(" · ")}`,"open"));
    he.push(`<p>${L.write? "בשלב הזה כותבים בקוד, ומשנים:" : "בשלב הזה משנים, בלוח המכוונים או בקוד:"}</p>${whatList(L.open)}`);
    const fresh=D.news(L,S.seenFn);
    if(fresh){ parts.push(en(`★ New: <b>${fresh.id}</b>`)); he.push(`<p><b>חדש:</b> ${fresh.html}</p>`); S.seenFn=[...new Set([...S.seenFn, fresh.id])]; save(); }
    he.push(`<p>${L.tip}</p>`);
  }
  $("inTitle").textContent= G.mode==="free"? "Free" : `Chapter ${placeOf(D,L).c+1} · Level ${levelLabel(L)}`;
  $("inBody").innerHTML=parts.join("")+heMore(he.join(""));
  $("btnStart").textContent= before? "▶ Start" : "Back";
  $("btnStart").onclick=()=>{ buzz(8); $("intro").hidden=true; if(before){ S.howSeen=true; save(); openPlay(); } };
  // אפשר להתחיל מהתחלה בכל רגע, גם באמצע שלב (כלל 8)
  $("btnRestart").hidden= before||G.mode!=="level";
  $("btnRestart").onclick=()=>{ buzz(8); $("intro").hidden=true; startLevel(G.i); };
  $("intro").hidden=false;
}

/* ---------- הקדמה בצעדים (אוריה, 31.12): בפעם הראשונה, בשלב הראשון של פרק, על מסך השלב עצמו. Skip בכל צעד ----------
   התמונה גלויה בכל הצעדים, כי עליה רואים מה קרה. חוץ ממנה מואר ולחיץ רק מה שהצעד מדבר עליו (mark). */
const COACH=[
  {mark:[], text:"▣ Your wall", he:()=>"<p>זה קיר וידאו. כל שינוי בפקדים נראה עליו מיד.</p>"},
  {mark:["#btnPeek"], text:`${EYE} Press and hold <b>Target</b>`, after:"That's the goal.", need:"peek", he:()=>"<p>הכפתור <b>Target</b> מראה איך הקיר צריך להיראות. לוחצים עליו ומשאירים את האצבע, ומסתכלים על הקיר.</p>"},
  {mark:["#ctl","#btnPeek"], text:`⇆ Match it. ${EYE} Hold to check`, after:"✓ Same as Target.", need:"match", he:()=>`<p>משנים עד שהתמונה נראית כמו המטרה. אפשר להציץ שוב ב-<b>Target</b> כמה שרוצים. <b>Next</b> נדלק כשזה תואם.</p>${whatList(G.L.open)}<p>${G.L.tip}</p>`},
  {mark:["#btnGo"], text:"Now press <b>GO</b>", last:true, he:()=>"<p>לוחצים <b>GO</b> כדי לבדוק. הצלחה בניסיון הראשון נותנת שלושה כוכבים.</p>"},
];
const COACH_LOCK=["#btnHelp",".a-code","#ctl","#tools","#btnPeek","#btnGo"];
let coach=null; // {i, done, veil, card}
function startCoach(){
  endCoach();
  const veil=make("div","coach-veil"), card=make("div","coach"); card.setAttribute("role","dialog"); card.setAttribute("aria-label","הקדמה בצעדים");
  $("play").append(veil,card); coach={i:0,done:false,veil,card}; $("play").querySelector(".a-panel").scrollTop=0; paintCoach();
}
function endCoach(){
  if(!coach) return; coach.veil.remove(); coach.card.remove(); coach=null;
  COACH_LOCK.forEach(s=>{ $("play").querySelector(s).inert=false; });
  S.howSeen=true; save();
}
function paintCoach(){
  const s=COACH[coach.i];
  // בצעד האחרון אפשר עוד לתקן ולהציץ, לא רק ללחוץ GO
  COACH_LOCK.forEach(q=>{ $("play").querySelector(q).inert= !(s.last? ["#ctl","#btnPeek","#btnGo"] : s.mark).includes(q); });
  coach.card.innerHTML=`<p class="en" dir="ltr">${coach.done&&s.after||s.text}</p>${heMore(s.he())}<div class="coach-foot" dir="ltr"><button type="button" class="coach-skip">Skip</button><span class="dots" aria-hidden="true">${COACH.map((_,k)=>`<i${k===coach.i?' class="on"':""}></i>`).join("")}</span>${s.last? '<span class="coach-gap"></span>' : `<button type="button" class="coach-next"${s.need&&!coach.done?" disabled":""}>Next</button>`}</div>`;
  coach.card.querySelector(".coach-skip").onclick=()=>{ buzz(6); endCoach(); };
  const next=coach.card.querySelector(".coach-next");
  if(next) next.onclick=()=>{ buzz(8); coach.i++; coach.done=COACH[coach.i].need==="match"&&!wrongKeys().length; paintCoach(); };
  placeCoach();
}
function coachDid(what){
  if(!coach) return; const need=COACH[coach.i].need;
  if(need==="match"&&what!=="peek"){ const ok=!wrongKeys().length; if(ok!==coach.done){ coach.done=ok; paintCoach(); } }
  else if(!coach.done && need===what){ coach.done=true; paintCoach(); }
}
function placeCoach(){
  if(!coach) return;
  const s=COACH[coach.i], W=innerWidth, H=innerHeight, box=(q,p)=>{ const r=$("play").querySelector(q).getBoundingClientRect(); return {l:Math.max(0,r.left-p), t:Math.max(0,r.top-p), r:Math.min(W,r.right+p), b:Math.min(H,r.bottom+p)}; };
  const pic=box("#stage",0), marks=s.mark.map(q=>box(q,6)), at=marks[0], path=x=>`M${x.l} ${x.t}H${x.r}V${x.b}H${x.l}Z`;
  coach.veil.style.setProperty("clip-path",`path(evenodd,"M0 0H${W}V${H}H0Z${path(pic)}${marks.map(path).join("")}")`);
  // הכרטיס מתחת למה שמסומן, אם יש מקום; אחרת מעליו; ואם גם שם אין, בתחתית המסך
  const c=coach.card.offsetHeight, a=at||pic, under=a.b+10, over=a.t-10-c;
  coach.card.style.setProperty("top",Math.round(under+c<=H-6? under : over>=pic.b? over : H-c-6)+"px");
}
addEventListener("resize",placeCoach);
// בזמן המשחק מוצגים רק הכוכבים של הריצה הזאת: כניסה לשלב שכבר עברת מתחילה נקייה
function renderLvStars(){ $("lvStars").textContent= G.mode==="free"? "" : starStr(G.won||0); }
function renderTools(){ const box=$("tools"); box.textContent=""; box.hidden=!D.tools; if(D.tools) D.tools(box); }
// שורה אחת מעל הלוח. ההסבר בעברית ב-?
const playTip=()=> G.L.write? "<bdi>⌨ Write the Target → <b>GO</b></bdi>" : `<bdi>${EYE} Hold Target → match → <b>GO</b></bdi>`;
function openPlay(){
  const free=G.mode==="free";
  $("home").hidden=true; $("sheet").hidden=true; $("play").hidden=false;
  document.body.classList.add("playing");
  $("play").classList.toggle("free", free);
  $("lvTitle").textContent= free? "Free · "+D.name : levelName(G.L);
  $("lvSub").textContent= free? "" : `${D.chapters[placeOf(D,G.L).c][0]} · ${levelLabel(G.L)}`;
  $("tip").innerHTML= free? "" : playTip();
  $("hint").textContent="";
  $("actions").hidden=free; $("beats").hidden=false; setMsg("");
  renderLvStars(); setPhoneKeys(false);
  DOMAINS.forEach(d=>{ if(d!==D) d.show(false); });
  D.show(true); D.start();
  startMusic(G.L.bpm, D.music.train); renderTools();
  buildKeys(); $("play").classList.toggle("writing", !!G.L.write); if(G.L.write){ G.back=G.back||S.view; setView("code"); } else setView(S.view);
  applyWall();
  const panel=$("play").querySelector(".a-panel"); panel.style.removeProperty("--under"); panel.scrollTop=0;
  // שלב מתחיל בניחוש (guess.js), ואז הלוח. בשלב הראשון של פרק אין שאלה (אוריה, 31.12)
  if(free||G.L.write||placeOf(D,G.L).no===1) endGuess(); else showGuess();
}
const shown=()=> G.showing? G.target : G.mine;
function applyWall(){ D.draw(shown()); showCode(); }
// המטרה מוצגת רק כל עוד מחזיקים, עם מסגרת וכיתוב שלא משאירים ספק
function showTarget(on){
  if(!G||G.mode!=="level"||endParty||G.guess) on=false;
  $("targetFrame").hidden=!on; $("stage").classList.toggle("show-target",on); $("btnPeek").setAttribute("aria-pressed",on);
  if(G && G.showing!==on){ G.showing=on; applyWall(); if(!on) coachDid("peek"); }
}
// שורת הקוד: כשמוצגת המטרה הקוד שלה מוסתר
function showCode(){
  const hidden=G.showing, t= hidden? "Target" : D.toCode(G.mine);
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
function setMsg(text, bad){ const m=$("msg"); m.dir="auto"; m.textContent=text; m.className="msg"+(bad?" bad":""); }

/* ---------- שינוי מהלוח (board.js). מצב הקוד ב-editor.js, ושניהם עורכים את G.mine ---------- */
function choose(k,v){
  G.mine[k]=v; G.wrong=G.wrong.filter(x=>x!==k); setMsg("");
  const row=document.querySelector(`#ctl [data-row="${k}"]`); if(row) row.classList.remove("wrong");
  if(G.mode==="free"){ S.free[D.id]={...G.mine}; save(); }
  scheduleDraw(); coachDid("change");
}

function showCodeInfo(){
  if(!G) return;
  const free=G.mode==="free";
  $("cxBody").innerHTML=(free? "<p>במצב החופשי הכול פתוח לשינוי.</p>" : `<p>בשלב הזה משנים:</p>${whatList(G.L.open)}<p>כל השאר קבוע, כדי שרואים רק מה זה עושה.</p>`)+D.explain(G.mine, G.L.open, free)
    +(free? whatList(D.keys) : "");
  $("codeSheet").hidden=false;
}

/* ---------- GO ---------- */
const wrongKeys=()=> G.L.open.filter(k=>D.relevant(k,G.target) && G.mine[k]!==G.target[k]);
function go(){
  if(!G||G.mode!=="level"||endParty||G.guess) return;
  if(S.view==="code"&&codeError){ setMsg("✗ Code error. Fix it, then GO.", true); return; }
  endCoach(); G.tries++; const wrong=wrongKeys();
  if(!wrong.length){ buzz(30); return finish(); }
  buzz([40,60,40]);
  const total=G.L.open.length, ok=total-wrong.length;
  const score=total>1? `✗ ${ok}/${total}` : "✗ Not yet";
  if(G.tries>=2){ G.wrong=wrong; if(S.view==="board") renderBoard(); setMsg(`${score} · ${S.view==="board"? "fix the red ones" : "fix: "+wrong.map(k=>D.params[k].en).join(", ")}`, true); }
  else setMsg(`${score} · compare Target`, true);
}
function finish(){
  const stars=Math.max(1, 4-G.tries), ch=chapterOf(G.L), before=passedIn(ch);
  S.stars[G.L.key]=Math.max(S.stars[G.L.key]||0, stars);
  G.won=stars; renderLvStars();
  $("resTitle").textContent= stars===3? "Perfect!" : stars===2? "Nice" : "Done";
  $("resStars").textContent=starStr(stars);
  $("resText").textContent= stars<3? "★★★ = first try" : "";
  $("resCode").textContent=D.toCode(G.target);
  $("resTitle").dir=$("resText").dir="ltr";
  // סוף שלב (אוריה, 31.12): Next · Again · בית. Next מוביל לדבר הבא שעוד לא נעשה: קודם בפרק הזה, ואז הלאה
  const next=nextUndone(G.i), c=next<0? ch.c : placeOf(D,D.levels[next]).c;
  S.cur[D.id]=(D.levels[next]||G.L).key; save(); G.next=next;
  $("btnNext").hidden=next<0; $("btnNext").className="primary"; $("btnToHome").className=next<0? "primary" : "";
  $("btnNext").textContent= c===ch.c? "Next" : `Next: Chapter ${c+1}`;
  const now=passedIn(ch);
  // פרק שנגמר: קודם הסיכום עם הכוכבים, והסרט אחריו, כשעוזבים את הסיכום
  afterChapter= before<ch.len && now>=ch.len? then=>chapterParty(ch,before,then) : null;
  celebrate(()=>{ $("sheet").hidden=false; showResWall(ch,before,now); });
}
// השלב הבא שעוד לא עבר: קדימה בפרק, אחר כך שאר הפרק, אחר כך הפרקים הבאים. ‎-1 כשהכול עבר
function nextUndone(i){
  const c=placeOf(D,D.levels[i]).c, a=chapterStart(D,c), len=D.chapters[c][1], all=D.levels.length;
  for(let k=1;k<len;k++){ const j=a+(i-a+k)%len; if(!S.stars[D.levels[j].key]) return j; }
  for(let k=1;k<all;k++){ const j=(i+k)%all; if(!S.stars[D.levels[j].key]) return j; }
  return -1;
}
let afterChapter=null;
function leaveSheet(then){ $("sheet").hidden=true; const movie=afterChapter; afterChapter=null; if(movie) movie(then); else then(); }

/* ---------- הפרס: קיר הלד של הפרק (אוריה, 1.1). walls.js מצייר ---------- */
// wall = איזה קיר, או undefined בפרק שעוד אין לו ציור (ואז: מספר על קיר כבוי)
function chapterOf(L){ const c=placeOf(D,L).c, a=chapterStart(D,c), len=D.chapters[c][1]; return {c, len, keys:D.levels.slice(a,a+len).map(l=>l.key), wall:D.id==="hydra"? Walls.IDS[c] : undefined}; }
const passedIn=ch=>ch.keys.filter(k=>S.stars[k]).length;
// מדליק את הקיר מ-from ל-to, וממשיך לזוז כל עוד alive. בהפחתת תנועה: תמונה אחת עומדת
function playWall(cv,id,from,to,alive){
  if(still()) return Walls.render(cv,id,to,3,0);
  let t0=0, last=0;
  const tick=now=>{ if(!alive()) return; requestAnimationFrame(tick); if(now-last<32) return; last=now; t0=t0||now; const s=(now-t0)/1000, k=Math.min(1,Math.max(0,(s-.25)/.9)); Walls.render(cv,id,from+(to-from)*k,s+3); };
  Walls.render(cv,id,from,3); requestAnimationFrame(tick);
}
let resRun=0;
function showResWall(ch,before,now){
  const cv=$("resWall"), run=++resRun; cv.parentElement.hidden=!ch.wall; cv.hidden=!ch.wall; if(!ch.wall) return;
  $("resCount").textContent=`${now}/${ch.len}`;
  const a=Walls.lit(before,ch.len), b=Walls.lit(now,ch.len);
  cv.setAttribute("aria-label",`קיר הלד של הפרק: ${Math.round(b)} מתוך 10 ארונות דולקים`);
  playWall(cv,ch.wall,a/10,b/10,()=>run===resRun&&!$("sheet").hidden);
}
// סוף פרק: הקיר המלא, ואז הוא מתכווץ ונכנס למקום שלו במדף. פחות מ-3 שניות, ונגיעה מדלגת
let chParty=null;
function endChapterParty(){ if(!chParty) return; chParty.timers.forEach(clearTimeout); chParty.el.remove(); chParty=null; }
function chapterParty(ch,before,then){
  endChapterParty();
  const el=make("button","chparty"); el.type="button"; el.setAttribute("aria-label",`פרק ${ch.c+1} הושלם. נגיעה ממשיכה`);
  const head=make("p","chdone",`✓ Chapter ${ch.c+1} complete`);
  const big=make("canvas","big"); big.width=800; big.height=620;
  const row=make("div","shelfrow"); row.dir="ltr";
  D.chapters.forEach((x,i)=>{ const a=chapterStart(D,i), c={len:x[1], wall:D.id==="hydra"? Walls.IDS[i] : undefined, keys:D.levels.slice(a,a+x[1]).map(l=>l.key)}; row.appendChild(shelfTile(i,c,i===ch.c? 0 : passedIn(c))); });
  el.append(head); if(ch.wall) el.append(big); el.append(row); document.body.appendChild(el);
  const alive=()=>!!chParty&&chParty.el===el, done=()=>{ endChapterParty(); then(); };
  chParty={el, timers:[]}; el.onclick=done; el.focus({preventScroll:true});
  if(ch.wall) playWall(big,ch.wall,Walls.lit(before,ch.len)/10,1,alive);
  if(still()||!ch.wall){ row.replaceChild(shelfTile(ch.c,ch,ch.len),row.children[ch.c]); chParty.timers.push(setTimeout(done,2000)); return; }
  chParty.timers.push(setTimeout(()=>{
    const slot=row.children[ch.c], a=big.getBoundingClientRect(), b=slot.getBoundingClientRect();
    big.animate([{transform:"none"},{transform:`translate(${b.left+b.width/2-a.left-a.width/2}px,${b.top+b.height/2-a.top-a.height/2}px) scale(${b.width/a.width})`}],{duration:800,easing:"cubic-bezier(.5,0,.3,1)",fill:"forwards"}).onfinish=()=>{ if(!alive()) return; const full=shelfTile(ch.c,ch,ch.len); full.classList.add("landed"); row.replaceChild(full,slot); big.hidden=true; };
  },1600), setTimeout(done,2900));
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
  d.style.setProperty("background",/^rgba.*, 0\)$/.test(cs.backgroundColor)? getComputedStyle(document.documentElement).getPropertyValue("--sf") : cs.backgroundColor);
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
  const win=make("div","win",`<b aria-hidden="true">✓</b><button type="button" class="primary win-next">Next</button>`); st.appendChild(win);
  let timer=0, leaving=false;
  const finishNow=()=>{ clearTimeout(timer); win.remove(); st.classList.remove("celebrate"); st.removeEventListener("pointerdown",skip); endParty=null; };
  const skip=()=>{ finishNow(); then(); };
  // הבמה תופסת את המצביע (holdToShow), ולכן הלחיצה על הכפתור לא מגיעה אליה
  const nextBtn=win.querySelector("button"); nextBtn.onpointerdown=e=>e.stopPropagation(); nextBtn.onclick=skip;
  const back=()=>{ if(leaving) return; leaving=true; move(fullRect(),from,()=>skip()); if(still()||!st.animate) return; };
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
// כשיש פקדים מתחת לקצה של הלוח, מופיע חץ (קלולס, 111)
const panelEl=$("play").querySelector(".a-panel");
function moreBelow(){ panelEl.classList.toggle("more", panelEl.scrollHeight-panelEl.clientHeight-panelEl.scrollTop>40); }
panelEl.addEventListener("scroll",moreBelow,{passive:true});
new ResizeObserver(moreBelow).observe(panelEl); new MutationObserver(moreBelow).observe(panelEl,{childList:true,subtree:true});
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
$("btnBack").onclick=goHome;
$("btnToHome").onclick=()=>leaveSheet(goHome);
$("btnHelp").onclick=()=>{ if(G) showIntro(false); };
$("btnGo").onclick=go;
$("btnNext").onclick=()=>{ const next=G.next; leaveSheet(()=>startLevel(next)); };
$("btnAgain").onclick=()=>{ const i=G.i; leaveSheet(()=>startLevel(i)); };
$("codeInfo").onclick=()=>{ buzz(6); showCodeInfo(); };
$("cxClose").onclick=()=>{ $("codeSheet").hidden=true; };
$("codeSheet").onclick=ev=>{ if(ev.target.id==="codeSheet") $("codeSheet").hidden=true; };
$("fileIn").onchange=async ev=>{
  const file=ev.target.files&&ev.target.files[0]; ev.target.value=""; if(!file||!G) return;
  ensureAudio(); setMsg("Loading…");
  try{
    MUS.buf=await ctx.decodeAudioData(await file.arrayBuffer()); MUS.source="file"; MUS.fileName=file.name.replace(/\.[^.]+$/,"").slice(0,24);
    setMsg(""); if(G){ startMusic(D.music.bpm, true); renderTools(); }
  }catch(e){ setMsg("✗ Can't read this file", true); }
};
// יוצאים מהאפליקציה: עוצרים את הסאונד (וגם את המיקרופון), וכשחוזרים ממשיכים
document.addEventListener("visibilitychange",()=>{ if(!G||$("play").hidden) return; if(document.hidden){ showTarget(false); stopMusic(); } else startMusic(G.L.bpm, D.music.train); });
let fitTimer=0;
new ResizeObserver(()=>{ clearTimeout(fitTimer); fitTimer=setTimeout(()=>{ if(G&&!$("play").hidden) D.resize(); },150); }).observe($("stage"));
// הלשונית "קונסולה": בתוך stage-ma/wall/ חוזרים תיקייה אחת, ולפני ההעברה עוברים לתיקייה השכנה
$("tabConsole").href= /\/stage-ma\/wall\//.test(location.pathname)? "../" : "../stage-ma/";
// המעבר לקונסולה: הקיר דוהה ואז עוברים, ובכניסה לקיר הוא עולה בהדרגה (theme.css)
$("tabConsole").onclick=e=>{ if(still()) return; e.preventDefault(); const to=e.currentTarget.href; document.body.classList.add("leave"); setTimeout(()=>{ location.href=to; },160); };
addEventListener("pageshow",()=>document.body.classList.remove("leave")); // חזרה אחורה מהמטמון של הדפדפן
document.body.classList.add("arrive"); setTimeout(()=>document.body.classList.remove("arrive"),400);
