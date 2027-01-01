"use strict";
/* ניחוש לפני הלוח (אוריה, 30.12): שאלה אחת, שלוש תשובות, ואז "ללוח". השאלה נבנית לבד מהמכוונים של השלב.
   הערך ששואלים עליו מוגרל מכל הערכים חוץ מזה שעל המסך, ולפעמים הוא התשובה ולפעמים לא. כך השאלה לא מגלה אותה.
   תשובות: תמונות כשאפשר לראות את ההבדל בתמונה עומדת; בתנועה ובמוזיקה, מילים. הניחוש לא משפיע על הכוכבים. */
const GUESS_WORDS={
  nspd:v=> v===0? "הכתמים עומדים" : v<.3? "הכתמים זזים לאט" : "הכתמים זזים מהר",
  sync:v=> v===0? "הפסים עומדים" : v<.3? "הפסים זזים לאט" : "הפסים זזים מהר",
  rot:v=> v===0? "התמונה לא מסתובבת" : v<.3? "התמונה מסתובבת לאט" : "התמונה מסתובבת מהר",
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
    if(dir){ const to=mix(rest)[0], right=to>from? 0 : 1; return {key:k, from, to, options:mix(dir.map((he,i)=>({label:DIR_EN[k][i], he, right:i===right})))}; }
    const word=GUESS_WORDS[k];
    if(word){
      for(const to of mix(rest)){
        const options=[{v:to}]; for(const v of [from,...mix(rest)]){ if(options.length<3 && !options.some(o=>word(o.v)===word(v))) options.push({v}); }
        if(options.length===3) return {key:k, from, to, options:mix(options).map(o=>({label:WORDS_EN[k](o.v), he:word(o.v), right:o.v===to}))};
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
/* הנוסח של כל שאלה ושל ההסבר אחרי התשובה: משפטים שלמים שנכתבו ביד, ולא הדבקה של שמות פקדים (אוריה, 31.12).
   לכל פקד: now = מה יש עכשיו על המסך, next = מה הולך להשתנות, why = למה זו התשובה. from = הערך עכשיו, to = הערך ששואלים עליו. */
const askNum=v=>`<bdi dir="ltr">${v}</bdi>`;
const colorName=v=> (PAL.find(c=>c.v===v)||{}).n;
const HEARS={vol:"לעוצמה של כל הסאונד", bass:"לבס, הצלילים הנמוכים", high:"לגבוהים, הצלילים החדים"};
const SRC_HE={osc:"osc, שמצייר פסים", shape:"shape, שמצייר צורה אחת", noise:"noise, שמצייר כתמים רכים"};
const askSpeed=(v,stop,slow,fast)=> v===0? stop : v<.3? slow : fast;
const askListen=(who,fem)=>({
  now:from=> from==="off"? `${who} ${fem? "כבויות" : "כבוי"}.` : `${who} ${fem? "מקשיבות" : "מקשיב"} עכשיו ${HEARS[from]}.`,
  next:to=> to==="off"? `עכשיו ${fem? "הן יפסיקו" : "הוא יפסיק"} להקשיב לסאונד.` : `עכשיו ${fem? "הן יקשיבו" : "הוא יקשיב"} ${HEARS[to]}.`,
  why:to=>({off:`בלי להקשיב לשום צליל ${who} לא ${fem? "זזות" : "זז"}.`,
    vol:`vol הוא העוצמה של הכול יחד, ולכן ${who} ${fem? "זזות" : "גדל"} עם כל צליל.`,
    bass:`bass הם הצלילים הנמוכים, כאן הקיק, ולכן ${who} ${fem? "קופצות" : "קופץ"} על הקיק.`,
    high:`high הם הצלילים הגבוהים, כאן ההיי-האט, ולכן ${who} ${fem? "קופצות" : "קופץ"} יחד איתו.`})[to],
});
const askGain=who=>({
  now:from=>`${who} מגיבים לסאונד עם gain של ${askNum(from)}.`,
  next:to=>`עכשיו ה‑gain יהיה ${askNum(to)}.`,
  why:()=>"gain מכפיל את התגובה: מספר גדול יותר נותן קפיצה גדולה יותר, והקצב לא משתנה.",
});
const ASK_HE={
  cs:askListen("העיגול"), bs:askListen("העמודות",true),
  cg:{...askGain("העיגול"), now:from=>`העיגול מגיב לסאונד עם gain של ${askNum(from)}.`}, bg:{...askGain("העמודות"), now:from=>`העמודות מגיבות לסאונד עם gain של ${askNum(from)}.`},
  sm:{now:from=>`ה‑smooth, ההחלקה של התנועה, הוא עכשיו ${askNum(from)}.`, next:to=>`עכשיו הוא יהיה ${askNum(to)}.`,
    why:(to,from)=> to>from? "smooth שומר חלק מהערך הקודם, ולכן מספר גבוה נותן תנועה רגועה שמאחרת אחרי הסאונד." : "פחות smooth: התנועה עוקבת מיד אחרי הסאונד, ולכן היא חדה וקופצת."},
  freq:{now:from=>`על הקיר יש פסים, והמספר הראשון של osc הוא ${askNum(from)}.`, next:to=>`עכשיו הוא יהיה ${askNum(to)}.`,
    why:()=>"המספר הראשון של osc קובע כמה פסים יש: מספר גדול נותן הרבה פסים צפופים."},
  sync:{now:from=>askSpeed(from,"הפסים עומדים.","הפסים זזים לאט.","הפסים זזים מהר."), next:to=>`עכשיו המספר השני של osc יהיה ${askNum(to)}.`,
    why:()=>"המספר השני של osc הוא המהירות של הפסים, ו-0 עוצר אותם."},
  offset:{now:from=>`המספר השלישי של osc הוא עכשיו ${askNum(from)}.`, next:to=>`עכשיו הוא יהיה ${askNum(to)}.`,
    why:()=>"המספר השלישי של osc מזיז את הצבעים זה מזה: 0 נותן אפור, ומספר גדול נותן יותר צבע."},
  kal:{now:from=> from===0? "הקלידוסקופ כבוי." : `קלידוסקופ מקפל את התמונה ל-${askNum(from)} צלעות.`,
    next:to=> to===0? "עכשיו נכבה אותו." : `עכשיו הוא יקפל אותה ל-${askNum(to)} צלעות.`,
    why:()=>"kaleid מקפל את התמונה סביב המרכז, והמספר קובע לכמה צלעות."},
  src:{now:from=>`התמונה מתחילה ב-${SRC_HE[from]}.`, next:to=>`עכשיו היא תתחיל ב-${SRC_HE[to]}.`,
    why:()=>"הפונקציה הראשונה בקוד היא המקור: היא קובעת מה מצויר, וכל השאר רק משנה אותו."},
  sides:{now:from=>`לצורה יש עכשיו ${askNum(from)} צלעות.`, next:to=>`עכשיו המספר הראשון של shape יהיה ${askNum(to)}.`,
    why:()=>"המספר הראשון של shape הוא כמות הצלעות: 3 משולש, 4 ריבוע, 6 משושה."},
  scale:{now:from=>`המספר הראשון של noise, גודל הכתמים, הוא ${askNum(from)}.`, next:to=>`עכשיו הוא יהיה ${askNum(to)}.`,
    why:()=>"ב-noise מספר קטן נותן כתמים גדולים, ומספר גדול נותן כתמים קטנים."},
  rot:{now:from=>askSpeed(from,"התמונה לא מסתובבת.","התמונה מסתובבת לאט.","התמונה מסתובבת מהר."), next:to=>`עכשיו המספר השני של rotate יהיה ${askNum(to)}.`,
    why:()=>"המספר השני של rotate הוא מהירות הסיבוב, ו-0 עוצר אותו."},
  tint:{now:from=> from==="none"? "לתמונה אין כרגע צבע נוסף." : `התמונה צבועה עכשיו ב${colorName(from)}.`,
    next:to=> to==="none"? "עכשיו נוריד את הצבע." : `עכשיו color יצבע אותה ב${colorName(to)}.`,
    why:()=>"color צובע את כל התמונה: מה שבהיר מקבל את הגוון, ושחור נשאר שחור."},
  soft:{now:from=>`המספר השלישי של shape, רכות הקצה, הוא ${askNum(from)}.`, next:to=>`עכשיו הוא יהיה ${askNum(to)}.`,
    why:()=>"המספר השלישי של shape הוא רכות הקצה: מספר קטן נותן קצה חד, ומספר גדול קצה מטושטש."},
  nspd:{now:from=>askSpeed(from,"הכתמים עומדים.","הכתמים זזים לאט.","הכתמים זזים מהר."), next:to=>`עכשיו המספר השני של noise יהיה ${askNum(to)}.`,
    why:()=>"המספר השני של noise הוא המהירות של הכתמים, ו-0 עוצר אותם."},
  ang:{now:from=> from===0? "התמונה ישרה." : `התמונה מוטה, והזווית של rotate היא ${askNum(from)}.`, next:to=>`עכשיו הזווית תהיה ${askNum(to)}.`,
    why:()=>"המספר הראשון של rotate מטה את התמונה, והיא נשארת עומדת."},
  inv:{now:from=> from===0? "הצבעים רגילים." : `הצבעים הפוכים, ו-invert הוא ${askNum(from)}.`, next:to=> to===0? "עכשיו נכבה את ההיפוך." : `עכשיו invert יהיה ${askNum(to)}.`,
    why:()=>"invert הופך את הצבעים: כהה נהיה בהיר ובהיר נהיה כהה."},
  mod:{now:from=> from===0? "התמונה לא מעוותת." : `התמונה מעוותת, ועוצמת העיוות היא ${askNum(from)}.`, next:to=> to===0? "עכשיו נבטל את העיוות." : `עכשיו modulate יעוות אותה בעוצמה ${askNum(to)}.`,
    why:()=>"modulate מעוות את התמונה לפי כתמי noise, ומספר גדול מעוות יותר."},
};

// מה שעל המסך: אנגלית קצרה (אוריה, 31.12). ASK_HE ו-GUESS_WORDS למעלה הם מה שמאחורי ⓘ
const HEARS_EN={vol:"the volume", bass:"the bass", high:"the highs"};
const listenEn=(who,s)=>({ // s = הסיומת של גוף שלישי: circle hears, bars hear
  now:from=> from==="off"? `${who}: Off.` : `${who} hear${s} ${HEARS_EN[from]}.`,
  next:to=> to==="off"? "Next: Off." : `Next: ${HEARS_EN[to]}.`,
  why:to=>({off:"No sound, no motion.", vol:"vol = all the sound together.", bass:"bass = low sounds, the kick.", high:"high = sharp sounds, the hi-hat."})[to],
});
const numEn=(what,why)=>({now:from=>`${what} = ${askNum(from)}.`, next:to=>`Next: ${askNum(to)}.`, why:()=>why});
const ASK={
  cs:listenEn("Circle","s"), bs:listenEn("Bars",""),
  cg:numEn("circle gain","gain multiplies. Bigger = bigger jump."), bg:numEn("bars gain","gain multiplies. Bigger = bigger jump."),
  sm:{...numEn("smooth",""), why:(to,from)=> to>from? "More smooth = calm and late." : "Less smooth = sharp and instant."},
  freq:numEn("osc frequency","More = more stripes."), sync:numEn("osc sync","Stripe speed. 0 = still."), offset:numEn("osc offset","Splits the colors. 0 = gray."),
  kal:numEn("kaleid","Folds into that many sides."),
  src:{now:from=>`Source: ${from}.`, next:to=>`Next: ${to}.`, why:()=>"The first function draws. The rest change it."},
  sides:numEn("shape sides","3 = triangle, 4 = square, 6 = hexagon."), scale:numEn("noise scale","Small = big blobs."),
  rot:numEn("rotate speed","Spin speed. 0 = still."),
  tint:{now:from=> from==="none"? "No color." : `Color: ${from}.`, next:to=> to==="none"? "Next: no color." : `Next: ${to}.`, why:()=>"color tints the bright parts."},
  soft:numEn("shape soft","Small = sharp edge."), nspd:numEn("noise speed","Blob speed. 0 = still."), ang:numEn("rotate angle","Tilts the picture."),
  inv:numEn("invert","Flips dark and light."), mod:numEn("modulate","More = more warp."),
};
const WORDS_EN={
  nspd:v=> v===0? "Blobs still" : v<.3? "Blobs slow" : "Blobs fast", sync:v=> v===0? "Stripes still" : v<.3? "Stripes slow" : "Stripes fast",
  rot:v=> v===0? "No spin" : v<.3? "Slow spin" : "Fast spin",
  cs:v=>({off:"Circle stays", vol:"Circle: all sound", bass:"Circle: kick", high:"Circle: hi-hat"})[v],
  bs:v=>({off:"No bars", vol:"Bars: all sound", bass:"Bars: kick", high:"Bars: hi-hat"})[v],
};
const DIR_EN={cg:["Jumps more","Jumps less","Another rhythm"], bg:["Jumps more","Jumps less","Another rhythm"], sm:["Calmer, late","Sharper, jumpy","Stronger"]};

function showGuess(){
  const q=G.guess=makeGuess(); if(!q) return endGuess();
  const T=ASK[q.key], pics=!!q.options[0].canvas, box=$("guess"); box.textContent="";
  $("play").classList.add("asking"); box.hidden=false;
  $("lvSub").textContent=`${D.chapters[placeOf(D,G.L).c][0]} · Guess`;
  const H=ASK_HE[q.key];
  const ask=make("div","g-ask", en(`${T.now(q.from)} ${T.next(q.to)} <b>${pics? "Which picture?" : "What happens?"}</b>`)
    +heMore(`<p>${H.now(q.from)} ${H.next(q.to)} ${pics? "איזו תמונה תתקבל?" : "מה יקרה?"}</p>${pics? "" : `<ul>${q.options.map(o=>`<li><bdi dir="ltr">${o.label}</bdi>: ${o.he}</li>`).join("")}</ul>`}`));
  const cards=make("div","g-cards"+(pics? " pics" : "")), msg=make("div","g-msg"); msg.setAttribute("role","status");
  const go=$("btnBoard"); go.disabled=true; go.textContent="Pick one";
  q.options.forEach((o,i)=>{
    const b=make("button","g-card"); b.type="button"; b.dir="ltr";
    if(o.canvas){ b.setAttribute("aria-label",`תמונה ${i+1}`); b.appendChild(o.canvas); } else b.textContent=o.label;
    b.dataset.right=o.right? "1" : "";
    b.onclick=()=>{
      const right=o.right; buzz(right? 30 : [40,60,40]);
      [...cards.children].forEach(c=>{ c.disabled=true; if(c.dataset.right) c.classList.add("right"); }); if(!right) b.classList.add("wrong");
      msg.innerHTML=en(`${right? "✓ Correct." : "✗ Not quite. See ✓."} ${T.why(q.to,q.from)}`)+heMore(`<p>${H.why(q.to,q.from)}</p>`);
      go.disabled=false; go.textContent="Board"; msg.scrollIntoView({block:"nearest"}); // במסך קטן ההסבר מתחת לקצה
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
