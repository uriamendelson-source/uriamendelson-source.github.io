"use strict";
/* מסך הבית. סבב 3 (אוריה, 29.12): ריבועים בולטים כמו מקש, צבע לכל ריבוע, ציור חי (SVG + CSS, לא Hydra);
   סידור השלבים כתקליט: עיגולים מסביב, נקודות ביניהם, ספרת הפרק במרכז. הפרקים מוגדרים בכל תחום (chapters). */

// איזה פרק ואיזה מספר בתוך הפרק
function placeOf(d, L){
  let i=d.levels.findIndex(l=>l.key===L.key), c=0;
  while(i>=d.chapters[c][1]){ i-=d.chapters[c][1]; c++; }
  return {c, no:i+1};
}
const chapterStart=(d,c)=>d.chapters.slice(0,c).reduce((a,x)=>a+x[1],0);
const SIDE_MAX=8, SIDE_NAMES=["צד א","צד ב","צד ג"];

const ART={ // ציור לכל ריבוע. רק הוא זז (theme.css)
  hydra:'<g class="stripes">'+[-24,-8,8,24,40,56,72].map(x=>`<path d="M${x} 6v36"/>`).join("")+'</g>',
  audio:'<g class="eq">'+[8,20,32,44,56].map(x=>`<path d="M${x} 40V10"/>`).join("")+'</g>',
  free:'<path class="thin" d="M6 12h52M6 24h52M6 36h52"/><circle class="k1" cx="20" cy="12" r="5"/><circle class="k2" cx="44" cy="24" r="5"/><circle class="k3" cx="28" cy="36" r="5"/>',
};
const art=id=>`<svg class="art ${id}" viewBox="0 0 64 48" aria-hidden="true">${ART[id]}</svg>`;
const make=(tag,cls,html)=>{ const e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; };

let chap=null, side=0; // מה שמוצג על התקליט. null = הפרק של השלב הבא
function homeReset(){ chap=null; }

function renderHome(){
  const next=curIndex(), NL=D.levels[next]; D.prepare(NL);
  const at=placeOf(D,NL);
  if(chap===null){ chap=at.c; side=Math.floor((at.no-1)/Math.ceil(D.chapters[at.c][1]/Math.ceil(D.chapters[at.c][1]/SIDE_MAX))); }

  $("btnContinue").innerHTML=`<b><i aria-hidden="true">▶</i> <bdi>${levelName(NL)}</bdi></b><small>${D.chapters[at.c][0]} · שלב ${at.no}</small>`;
  const dom=$("domains"); dom.textContent="";
  DOMAINS.forEach(d=>{ const b=make("button","sq "+d.id, art(d.id)+`<b>${d.name}</b>`); b.type="button"; b.setAttribute("aria-pressed", d===D);
    b.onclick=()=>{ buzz(8); D=d; S.domain=d.id; homeReset(); save(); renderHome(); $("domains").querySelector("."+d.id).focus({preventScroll:true}); }; dom.appendChild(b); });
  $("btnFree").innerHTML=art("free")+"<b>מצב חופשי</b>";
  renderRecord(next);
}

function renderRecord(next){
  const box=$("record"); box.textContent="";
  const [name,n]=D.chapters[chap], start=chapterStart(D,chap), sides=Math.ceil(n/SIDE_MAX), per=Math.ceil(n/sides);
  if(side>=sides) side=0;
  const again=(sel)=>{ renderRecord(next); box.querySelector(sel)?.focus({preventScroll:true}); };

  const nums=make("div","chapters"); nums.setAttribute("role","group"); nums.setAttribute("aria-label","פרקים");
  D.chapters.forEach(([cn],i)=>{ const b=make("button","",String(i+1)); b.type="button"; b.setAttribute("aria-pressed", i===chap); b.setAttribute("aria-label",`פרק ${i+1}, ${cn}`);
    b.onclick=()=>{ buzz(6); chap=i; side=0; again('.chapters [aria-pressed="true"]'); }; nums.appendChild(b); });
  const did=D.levels.slice(start,start+n).filter(l=>S.stars[l.key]).length;
  const bar=make("div","bar",`<i></i>`); bar.setAttribute("role","img"); bar.setAttribute("aria-label",`עברת ${did} מתוך ${n}`); bar.firstChild.style.setProperty("width",did/n*100+"%");
  box.append(nums, make("h2","",name), bar);

  if(sides>1){
    const sw=make("div","sides"); sw.setAttribute("role","group"); sw.setAttribute("aria-label","צדדים");
    for(let s=0;s<sides;s++){ const b=make("button","",SIDE_NAMES[s]); b.type="button"; b.setAttribute("aria-pressed",s===side);
      b.onclick=()=>{ buzz(6); side=s; again('.sides [aria-pressed="true"]'); }; sw.appendChild(b); }
    box.appendChild(sw);
  }

  const disc=make("div","disc",'<svg viewBox="0 0 308 308" aria-hidden="true"><circle cx="154" cy="154" r="118"/></svg>'); disc.dir="ltr";
  disc.appendChild(make("span","hole",String(chap+1)));
  const from=side*per, count=Math.min(per, n-from);
  for(let k=0;k<count;k++){
    const i=start+from+k, L=D.levels[i], stars=S.stars[L.key]||0, no=from+k+1;
    const state= i===next? "next" : stars? "done" : i>next? "far" : "open"; // כל השלבים פתוחים; "far" רק נראה רחוק
    const a=-Math.PI/2+k*2*Math.PI/count, b=make("button","node "+state, state==="next"? "▶" : state==="done"? "✓" : String(no));
    b.type="button"; b.style.setProperty("left",(50+38.3*Math.cos(a))+"%"); b.style.setProperty("top",(50+38.3*Math.sin(a))+"%");
    D.prepare(L); b.setAttribute("aria-label",`שלב ${no}, ${levelName(L)}${state==="next"? ", השלב הבא" : stars? `, עברת, ${stars} כוכבים` : ""}`);
    b.onclick=()=>{ buzz(8); growInto(b,()=>startLevel(i)); }; disc.appendChild(b);
  }
  box.appendChild(disc);
}
