"use strict";
/* מסך הבית (אוריה, 30.12, 20:41): "אותו גלגל בדיוק" כמו בבמה MA, בצבעים של היום (אפור וזית). המידות מ-stage-ma/js/home.js ו-app.css.
   גלגל שלבים של הפרק, השלב הנבחר תמיד למעלה, ופליי שממלא את המרכז. רק הפליי מתחיל שלב. הפרקים מוגדרים בכל תחום (chapters). */

// איזה פרק ואיזה מספר בתוך הפרק
function placeOf(d, L){
  let i=d.levels.findIndex(l=>l.key===L.key), c=0;
  while(i>=d.chapters[c][1]){ i-=d.chapters[c][1]; c++; }
  return {c, no:i+1};
}
const chapterStart=(d,c)=>d.chapters.slice(0,c).reduce((a,x)=>a+x[1],0);
const make=(tag,cls,html)=>{ const e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; };
const svg=d=>`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

/* המדף (אוריה, 1.1): כל פרק הוא הקיר שלו, בצורה רחבה. פרק ריק = במה חשוכה, ופרק בלי ציור = מספר על קיר כבוי */
const thumbs={};
function thumb(id,q){
  const key=id+q; if(thumbs[key]) return thumbs[key];
  const big=document.createElement("canvas"); big.width=400; big.height=310; Walls.render(big,id,q,4.2,1);
  const c=document.createElement("canvas"); c.width=160; c.height=120; c.getContext("2d").drawImage(big,0,5,400,300,0,0,160,120); return thumbs[key]=c;
}
function shelfTile(i,ch,done){
  const t=make("span","tile"+(ch.wall?"":" off")+(done>=ch.len?" full":""),`<b>${i+1}</b>`);
  if(ch.wall){ const c=document.createElement("canvas"); c.width=160; c.height=120; c.setAttribute("aria-hidden","true"); c.getContext("2d").drawImage(thumb(ch.wall,Walls.lit(done,ch.len)/10),0,0); t.prepend(c); }
  return t;
}

// השורה למטה: Hydra, תגובה למוזיקה, מצב חופשי. הצורה שלה עוד לא נסגרה עם אוריה, ולכן היא רק כאן
const DOCK_ICONS={hydra:'<path d="M5 4v16M10 4v16M14 4v16M19 4v16"/>', audio:'<path d="M4 20v-6M9 20V8M14 20v-9M19 20V4"/>', free:'<path d="M3 7h18M3 17h18"/><circle cx="9" cy="7" r="2.5"/><circle cx="16" cy="17" r="2.5"/>'};
function renderDock(){
  const box=$("dock"); box.textContent="";
  const add=(id,label,pressed,run)=>{ const b=make("button","dkey "+id, svg(DOCK_ICONS[id])+`<span>${label}</span>`); b.type="button"; if(pressed!==null) b.setAttribute("aria-pressed",pressed); b.onclick=()=>{ buzz(8); run(); }; box.appendChild(b); };
  DOMAINS.forEach(d=>add(d.id, d.name, d===D, ()=>{ D=d; S.domain=d.id; homeReset(); save(); renderHome(); box.querySelector("."+d.id).focus({preventScroll:true}); }));
  add("free","Free",null,startFree);
}

const STEP=25; // מעלות בין שלב לשלב, כמו בבמה: עד 14 שלבים בפרק בלי חפיפה
let chap=null;       // הפרק שעל המסך. null = הפרק של השלב הנוכחי
let came=null;       // המפתח של השלב שממנו חזרנו
let wheelWatch=null;
function homeReset(){ chap=null; came=null; }
function cameFrom(key){ came=key; chap=null; }

function renderHome(){
  const next=curIndex(), NL=D.levels[next]; D.prepare(NL);
  // פרק שנגמר: הבית נפתח על הפרק הבא שעוד לא נגמר. לפרק גמור חוזרים דרך המדף
  if(chap===null){ const c=placeOf(D,NL).c, open=i=>D.levels.slice(chapterStart(D,i),chapterStart(D,i)+D.chapters[i][1]).some(l=>!S.stars[l.key]);
    chap=D.chapters.map((x,k)=>(c+k)%D.chapters.length).find(open) ?? c; }
  renderDock();
  const [name,n]=D.chapters[chap], start=chapterStart(D,chap), list=D.levels.slice(start,start+n);
  const passed=l=>list.filter(x=>S.stars[x.key]).length;

  const chs=$("chapters"); chs.textContent="";
  D.chapters.forEach(([cn,len],i)=>{ const a=chapterStart(D,i), done=D.levels.slice(a,a+len).filter(l=>S.stars[l.key]).length;
    const b=make("button","",`<i></i>`); b.type="button"; b.prepend(shelfTile(i,{len, wall:D.id==="hydra"? Walls.IDS[i] : undefined},done)); b.setAttribute("aria-pressed",i===chap); b.setAttribute("aria-label",`פרק ${i+1}, ${cn}, עברת ${done} מתוך ${len}`);
    b.style.setProperty("--v",Math.round(100*done/len)+"%"); b.classList.toggle("full",done===len);
    b.onclick=()=>{ buzz(6); chap=i; came=null; renderHome(); chs.querySelector('[aria-pressed="true"]').focus({preventScroll:true}); }; chs.appendChild(b); });
  $("chName").textContent=name; $("chCount").textContent=`${passed()} / ${n}`;

  // איפה הגלגל עומד: על השלב הנוכחי אם הוא בפרק, אחרת על הראשון שלא עברת
  const inChap=i=>i>=0&&i<n, open=list.findIndex(l=>!S.stars[l.key]);
  let at=inChap(next-start)? next-start : Math.max(0,open);
  const back=list.findIndex(l=>l.key===came); came=null;
  if(back>=0 && !S.stars[list[back].key]) at=back;

  const wheel=$("wheel"); wheel.textContent="";
  const rim=make("div","rim"); rim.setAttribute("aria-hidden","true");
  const spin=make("div","stages"); spin.setAttribute("role","group"); spin.setAttribute("aria-label","שלבים");
  const number=make("b"); number.dir="ltr";
  const go=make("button","block"); go.type="button";
  const inner=make("span","in"), no=make("span","no",svg('<path d="M7 4v16l13-8z"/>')); no.dir="ltr"; no.appendChild(number); inner.append(no,make("small","play",passed()===n? "Play again" : "Play")); go.appendChild(inner);
  let grab=null, dragged=false, R=300;
  const nodes=list.map((L,i)=>{
    const stars=S.stars[L.key]||0, b=make("button","nw"+(stars?" ok":""),`<span><b>${i+1}</b>${stars?`<i>${"★".repeat(stars)}</i>`:""}</span>`); b.type="button";
    D.prepare(L); b.setAttribute("aria-label",`שלב ${i+1}, ${levelName(L)}${stars?`, עברת, ${stars} כוכבים`:""}`);
    b.onclick=()=>{ if(!dragged){ buzz(6); turn(i); } }; spin.appendChild(b); return b;
  });
  const spinTo=deg=>wheel.style.setProperty("--turn",deg+"deg");
  function turn(i,focus){
    at=Math.max(0,Math.min(n-1,i)); spinTo(-at*STEP);
    nodes.forEach((b,k)=>{ b.classList.toggle("on",k===at); b.setAttribute("aria-pressed",k===at); b.tabIndex=k===at?0:-1; });
    number.textContent=at+1; go.setAttribute("aria-label",`להתחיל את שלב ${at+1}, ${levelName(list[at])}`);
    if(focus) nodes[at].focus({preventScroll:true});
  }
  go.onclick=()=>{ if(dragged) return; buzz(8); S.cur[D.id]=list[at].key; save(); growInto(go,()=>startLevel(start+at)); };
  // גרירה לרוחב מסובבת, ובהרמה הגלגל נצמד לשלב הקרוב. גרירה שמתחילה על הפליי לא מתחילה שלב
  wheel.onpointerdown=e=>{ grab={x:e.clientX,y:e.clientY,deg:-at*STEP,now:-at*STEP}; dragged=false; };
  wheel.onpointermove=e=>{
    if(!grab) return; const dx=e.clientX-grab.x;
    if(!dragged){ if(Math.hypot(dx,e.clientY-grab.y)<8) return; dragged=true; wheel.classList.add("live"); try{ wheel.setPointerCapture(e.pointerId); }catch(x){} }
    grab.now=Math.max(-(n-1)*STEP-10,Math.min(10,grab.deg+dx/R*180/Math.PI)); spinTo(grab.now);
  };
  wheel.onpointerup=wheel.onpointercancel=()=>{ if(!grab) return; const g=grab; grab=null; if(!dragged) return; wheel.classList.remove("live"); turn(Math.round(-g.now/STEP)); setTimeout(()=>{ dragged=false; },60); };
  wheel.onkeydown=e=>{ const d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key]; if(d){ e.preventDefault(); turn(at+d,true); } };
  wheel.append(rim,go,spin);

  /* הגלגל לפי המקום שנשאר: R = רדיוס השלבים, k = קוטר שלב, g = רדיוס הפליי עד קרוב לשלבים (כמו בבמה) */
  function lay(){
    const W=wheel.clientWidth, H=wheel.clientHeight; if(!W||!H) return;
    const k=Math.round(Math.max(60,Math.min(96,W*.233,H*.2))); R=Math.round(Math.min(W*.855,360));
    const cy=k/2+4+R, g=R-k/2-10, top=cy-g, px=v=>Math.round(v)+"px";
    wheel.style.setProperty("--n",px(k));
    nodes.forEach((b,i)=>{ const a=i*STEP*Math.PI/180; b.style.setProperty("left",px(R*Math.sin(a))); b.style.setProperty("top",px(-R*Math.cos(a))); });
    spin.style.setProperty("left",px(W/2)); spin.style.setProperty("top",px(cy));
    const outer=R+k/2+8;
    [["width",2*outer],["height",2*outer],["left",W/2-outer],["top",cy-outer]].forEach(([p,v])=>rim.style.setProperty(p,px(v)));
    go.style.setProperty("top",px(top)); go.style.setProperty("height",px(Math.max(120,H-top))); go.style.setProperty("clip-path",`circle(${px(g)} at 50% ${px(g)})`);
  }
  wheelWatch?.disconnect(); wheelWatch=new ResizeObserver(lay); wheelWatch.observe(wheel); lay();
  // חזרה משלב שעברת: מציירים את המקום שממנו באת, ואז הגלגל מסתובב לשלב הבא
  if(back>=0 && back!==at){ const to=at; wheel.classList.add("live"); turn(back); wheel.getBoundingClientRect(); requestAnimationFrame(()=>requestAnimationFrame(()=>{ wheel.classList.remove("live"); turn(to); })); }
  else turn(at);
}
