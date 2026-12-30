"use strict";
/* ניחוש לפני הלוח (אוריה, 30.12): שאלה אחת, שלוש תשובות, ואז "ללוח". השאלה נבנית לבד מהמכוונים של השלב.
   הערך ששואלים עליו מוגרל מכל הערכים חוץ מזה שעל המסך, ולפעמים הוא התשובה ולפעמים לא. כך השאלה לא מגלה אותה.
   תשובות: תמונות כשאפשר לראות את ההבדל בתמונה עומדת; בתנועה ובמוזיקה, מילים. הניחוש לא משפיע על הכוכבים. */
const GUESS_WORDS={
  nspd:v=> v===0? "הכתמים עומדים" : v<.3? "הכתמים זזים לאט" : "הכתמים זזים מהר",
  sync:v=> v===0? "הפסים עומדים" : v<.3? "הפסים זזים לאט" : "הפסים זזים מהר",
  rot:v=> v===0? "לא מסתובב" : v<.3? "מסתובב לאט" : "מסתובב מהר",
  cs:v=>({off:"העיגול לא זז", vol:"העיגול גדל עם כל הסאונד", bass:"העיגול קופץ על הקיק", high:"העיגול קופץ עם ההיי-האט"})[v],
  bs:v=>({off:"אין עמודות", vol:"העמודות זזות עם כל הסאונד", bass:"העמודות קופצות על הקיק", high:"העמודות קופצות עם ההיי-האט"})[v],
};
// בעוצמה ובהחלקה: כיוון אחד נכון, הכיוון ההפוך, וטעות נפוצה (מה שהפרמטר הזה לא עושה)
const GUESS_DIR={
  cg:["העיגול קופץ יותר","העיגול קופץ פחות","העיגול קופץ בקצב אחר"],
  bg:["העמודות קופצות יותר","העמודות קופצות פחות","העמודות קופצות בקצב אחר"],
  sm:["התנועה רגועה יותר ומאחרת","התנועה חדה וקופצנית יותר","התנועה חזקה יותר"],
};
const mix=a=>{ a=[...a]; for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };

// תמונה קטנה של הקיר במצב p, ודגימה שלה כדי לא להציע שתי תמונות שנראות אותו דבר
function guessShot(p){
  const c=document.createElement("canvas"); c.width=160; c.height=90;
  wallDraw(p); if(!H) return null;
  hydra.synth.time=2; hydra.tick(16);
  const g=c.getContext("2d",{willReadFrequently:true}); g.drawImage($("wall"),0,0,160,90);
  return {c, px:g.getImageData(0,0,160,90).data};
}
// משווים רק פיקסלים שמואר בהם משהו, כדי שצורה קטנה על שחור לא תיחשב "אותו דבר"
const looksSame=(a,b)=>{ let s=0,n=0; for(let i=0;i<a.length;i+=16){ if(Math.max(a[i],a[i+1],a[i+2],b[i],b[i+1],b[i+2])<30) continue; n++; s+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]); } return !n||s/(n*3)<15; };

// {key, from, to, options:[{right, label או canvas}]} או null כשאין על מה לשאול
function makeGuess(){
  const L=G.L, t=G.target, mine=G.mine;
  for(const k of mix(L.open.filter(x=>D.relevant(x,t)&&D.relevant(x,mine)))){
    const vals=stopsOf(D,L,k).map(o=>o.v), from=mine[k], rest=vals.filter(v=>v!==from); if(!rest.length) continue;
    const dir=GUESS_DIR[k];
    if(dir){ const to=mix(rest)[0], right=to>from? 0 : 1; return {key:k, from, to, options:mix(dir.map((label,i)=>({label, right:i===right})))}; }
    const word=GUESS_WORDS[k];
    if(word){
      for(const to of mix(rest)){
        const options=[{v:to}]; for(const v of [from,...mix(rest)]){ if(options.length<3 && !options.some(o=>word(o.v)===word(v))) options.push({v}); }
        if(options.length===3) return {key:k, from, to, options:mix(options).map(o=>({label:word(o.v), right:o.v===to}))};
      }
      continue;
    }
    if(D!==HYDRA_DOMAIN) continue;
    const time=hydra&&hydra.synth.time, shots=[];
    for(const v of [...mix(rest), from]){ const s=guessShot({...mine,[k]:v}); if(s && !shots.some(o=>looksSame(o.px,s.px))) shots.push({v, ...s}); if(shots.length>=3 && shots.some(o=>o.v===from)) break; }
    if(hydra){ hydra.synth.time=time; D.draw(mine); }
    const to=shots.find(s=>s.v!==from);
    if(!to||shots.length<3) continue;
    const others=shots.filter(s=>s!==to), same=others.find(s=>s.v===from);
    const three=[to, ...(same? [same, ...others.filter(s=>s!==same)] : others)].slice(0,3);
    return {key:k, from, to:to.v, options:mix(three).map(s=>({canvas:s.c, right:s===to}))};
  }
  return null;
}
function valueName(k,v){ const o=stopsOf(D,G.L,k).find(x=>x.v===v); return G.L.fft&&D.fft&&D.fft[v] || (o? o.n : String(v)); }

function showGuess(){
  const q=G.guess=makeGuess(); if(!q) return endGuess();
  const P=D.params[q.key], box=$("guess"); box.textContent="";
  $("play").classList.add("asking"); box.hidden=false;
  $("lvSub").textContent=`${D.chapters[placeOf(D,G.L).c][0]} · Guess`;
  const ask=make("p","g-ask",`<bdi dir="ltr">${P.en}: ${valueName(q.key,q.from)} → ${valueName(q.key,q.to)}</bdi><br>מה תראה?`);
  const cards=make("div","g-cards"+(q.options[0].canvas? " pics" : "")), msg=make("p","g-msg"); msg.setAttribute("role","status");
  const go=$("btnBoard"); go.disabled=true; go.textContent="Pick one";
  q.options.forEach((o,i)=>{
    const b=make("button","g-card"); b.type="button";
    if(o.canvas){ b.setAttribute("aria-label",`תמונה ${i+1}`); b.appendChild(o.canvas); } else b.textContent=o.label;
    b.dataset.right=o.right? "1" : "";
    b.onclick=()=>{
      const right=o.right; buzz(right? 30 : [40,60,40]);
      [...cards.children].forEach(c=>{ c.disabled=true; if(c.dataset.right) c.classList.add("right"); }); if(!right) b.classList.add("wrong");
      msg.textContent=`${right? "נכון." : "לא. הנכון מסומן ב-✓."} ${P.he}.`;
      go.disabled=false; go.textContent="Board";
    };
    cards.appendChild(b);
  });
  box.append(ask,cards,msg);
}
function endGuess(){
  $("play").classList.remove("asking"); $("guess").hidden=true; $("guess").textContent="";
  if(G&&G.mode==="level"){ G.guess=null; $("lvSub").textContent=`${D.chapters[placeOf(D,G.L).c][0]} · ${levelLabel(G.L)}`; }
}
$("btnBoard").onclick=()=>{ buzz(8); endGuess(); };
