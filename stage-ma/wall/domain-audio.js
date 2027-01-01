"use strict";
/* תחום: תגובה למוזיקה (יחידה 6 ותרגיל 4 בלימודי הוויז'ואל). עיגול ועמודות; כל אחד "מקשיב" לדבר אחר.
   מצויר ב-canvas 2D (בלי GPU ובלי Hydra). הקוד כאן הוא כתיבה מקוצרת של האפליקציה, לא Hydra.
   הממשק מתואר בראש domain-hydra.js. */
const SRC_OPTS=[{v:"off",n:"Off",h:"בלי"},{v:"vol",n:"vol",h:"עוצמה"},{v:"bass",n:"bass",h:"בס"},{v:"high",n:"high",h:"גבוהים"}];
const GAIN_OPTS=[{v:.5,n:"0.5"},{v:1,n:"1"},{v:2,n:"2"}], GAIN_MORE=[{v:1.5,n:"1.5"},{v:3,n:"3"}]; // more: start.js
const A_PARAMS={
  cs:{en:"circle", he:"הצליל שהעיגול מקשיב לו", choice:true, opts:SRC_OPTS},
  cg:{en:"circle gain", he:"כמה חזק העיגול מגיב", opts:GAIN_OPTS, more:GAIN_MORE},
  bs:{en:"bars", he:"הצליל שהעמודות מקשיבות לו", choice:true, opts:SRC_OPTS},
  bg:{en:"bars gain", he:"כמה חזק העמודות מגיבות", opts:GAIN_OPTS, more:GAIN_MORE},
  sm:{en:"smooth", he:"כמה התנועה מוחלקת (0 = קופצת, מספר גבוה = רגועה ומאחרת)", opts:[{v:0,n:"0"},{v:.8,n:"0.8"},{v:.95,n:"0.95"}], more:[{v:.4,n:"0.4"},{v:.98,n:"0.98"}]},
};
const A_KEYS=["sm","cs","cg","bs","bg"];
const A_DEF={cs:"off",cg:1,bs:"off",bg:1,sm:0};
const A_RANGE={cg:{min:0,max:3,step:.1}, bg:{min:0,max:3,step:.1}, sm:{min:0,max:.98,step:.01}};

// בלופ האימון vol ו-bass נראים כמעט אותו דבר (הקיק), ולכן הם לא ביחד בשלב שאחד מהם הוא התשובה
const VOLS=["off","vol","high"], BANDS=["off","bass","high"];
const A_LEVELS=[
  {open:["cs","bs"], t:{cs:"vol"}, choices:{cs:VOLS,bs:VOLS}, tip:"<b>עוצמה</b> (vol) היא כמה חזק עכשיו, בלי לדעת מה מנגן. כמו דימר שנע עם הסאונד. חבר אליה את העיגול, וכבה את העמודות."},
  {open:["cg"], t:{cs:"vol",cg:2}, tip:"<b>gain</b> הוא כפל: אותה עוצמה נותנת תגובה גדולה יותר או קטנה יותר."},
  {open:["cg"], t:{cs:"vol",cg:.5}, tip:"לפעמים פחות הוא יותר: כאן המטרה היא תגובה עדינה."},
  {open:["cs","bs"], t:{bs:"vol"}, choices:{cs:VOLS,bs:VOLS}, tip:"יש שני דברים על המסך: עיגול ועמודות. מי מהם זז במטרה?"},
  {open:["cs","cg"], t:{cs:"bass"}, more:true, choices:{cs:BANDS}, tip:"<b>פסי תדרים</b> (FFT) מפרקים את הצליל לפי גובה. <b>bass</b> הם הנמוכים, וכאן זה הקיק, על הביט."},
  {open:["bs"], t:{bs:"high"}, tip:"<b>high</b> הם הגבוהים, וכאן זה ההיי-האט, בין הביטים."},
  {open:["cs","bs"], t:{cs:"bass",bs:"high"}, choices:{cs:BANDS,bs:BANDS}, tip:"הבס מזיז דבר אחד, והגבוהים דבר אחר. זה תרגיל 4."},
  {open:["cs","cg","bs","bg"], t:{cs:"high",cg:2,bs:"bass",bg:.5}, choices:{cs:BANDS,bs:BANDS}, tip:"עכשיו גם כמה חזק כל אחד מגיב."},
  {open:["sm"], t:{sm:.95,cs:"bass"}, tip:"<b>החלקה</b> (smooth) מרגיעה קפיצות, כמו זמני Fade. ככל שמחליקים יותר, התגובה מאחרת יותר."},
  {open:["sm"], t:{sm:.8,cs:"bass",bs:"high"}, tip:"smooth של 0.8 הוא באמצע: עדיין רואים את הקצב, בלי הקפיצה."},
  {open:["sm","cg"], t:{sm:.8,cs:"bass",cg:2,bs:"high"}, tip:"כאן משנים את שניהם: ההחלקה מקטינה את השיאים, ו-gain מגדיל אותם."},
  {open:["sm","cs","cg","bs","bg"], t:{sm:.95,cs:"high",cg:1,bs:"bass",bg:2}, choices:{cs:BANDS,bs:BANDS}, tip:"מבחן מסכם: הכול פתוח."},
].map((l,i)=>({...l, key:`a${i+1}`, name:String(i+1), bpm:118, t:{...A_DEF,...l.t}}));

// v9: a.fft, הדרך של Hydra לשמוע תדרים. אחרי פרק התדרים: חזרה, אז a.fft (ניחוש ולוח), אז כתיבה. מפתחות נפרדים, כדי ש-a1 עד a12 לא יזוזו
const FFT={bass:"a.fft[0]", high:"a.fft[3]"};
A_LEVELS.splice(8,0,...[
  {key:"fft-r", t:{cs:"bass"}, tip:"<b>חזרה</b>: bass הוא הקיק. מי מקשיב לו, העיגול או העמודות?"},
  {key:"fft-1", fft:true, t:{bs:"bass"}, tip:"<b>חדש: a.fft.</b> ב-Hydra לא כותבים bass אלא <b>a.fft[0]</b> (הנמוכים), ו-<b>a.fft[3]</b> (הגבוהים). המספר בסוגריים המרובעים בוחר את פס התדרים."},
  {key:"fft-w", fft:true, write:true, t:{cs:"high",bs:"bass"}, tip:"<b>כותבים</b> עם a.fft: העיגול על הגבוהים, העמודות על הנמוכים."},
].map(l=>({...l, open:["cs","bs"], choices:{cs:BANDS,bs:BANDS}, name:l.key, bpm:118, t:{...A_DEF,...l.t}})));

const aRelevant=(k,p)=> k==="cg"? p.cs!=="off" : k==="bg"? p.bs!=="off" : true;
const aShort=k=>A_PARAMS[k].en;
function aCode(p){
  const fft=typeof G!=="undefined"&&G&&G.L.fft;
  const line=(n,s,g)=> s==="off"? "" : `\n${n}(${fft&&FFT[s]||s} * ${g})`;
  return `smooth(${p.sm})`+line("circle",p.cs,p.cg)+line("bars",p.bs,p.bg);
}
function aParse(text, base){
  try{
    const q=tokens(text); let i=0;
    const eat=(t,msg)=>{ const x=q[i]; if(!x||x.t!==t) bad(msg); i++; return x; };
    const num=(name,k)=>{ const v=eat("num",`ב-${name} צריך מספר`).v, r=A_RANGE[k]; if(v<r.min||v>r.max) bad(`ב-${name}: מספר בין ${r.min} ל-${r.max}`); return v; };
    const p={...base, sm:0, cs:"off", bs:"off"}, seen=new Set();
    while(i<q.length){
      const name=eat("id","כאן צריך smooth, circle או bars").v;
      if(!["smooth","circle","bars"].includes(name)) bad(`אין פקודה בשם ${name}`);
      if(seen.has(name)) bad(`${name} מופיע פעמיים`); seen.add(name);
      eat("(",`אחרי ${name} צריך (`);
      if(name==="smooth") p.sm=num(name,"sm");
      else {
        let s=eat("id",`בתוך ${name}: vol, bass או high`).v;
        if(s==="a"){ eat(".","כותבים a.fft"); if(eat("id","כותבים a.fft").v!=="fft") bad("כותבים a.fft"); eat("[","אחרי fft צריך ["); const n=eat("num","בתוך [ ] צריך מספר").v; eat("]","חסר ]"); s=n===0? "bass" : n===3? "high" : bad("כאן יש a.fft[0] (נמוכים) ו-a.fft[3] (גבוהים)"); }
        if(!["vol","bass","high"].includes(s)) bad(`${name} יכול להקשיב ל-vol, bass או high`);
        const c=name==="circle"; p[c?"cs":"bs"]=s;
        let g=1; if(q[i]&&q[i].t==="*"){ i++; g=num(name, c?"cg":"bg"); }
        p[c?"cg":"bg"]=g;
      }
      eat(")",`חסר ) ב-${name}`);
    }
    return {p};
  }catch(e){ if(e instanceof CodeError) return {error:e.message}; throw e; }
}

// ---- הציור ----
const react={g:null, c:{}, val:{vol:0,bass:0,high:0}, peak:{vol:.2,bass:.2,high:.2}, freq:null, wave:null, sm:{c:0,b:0}};
function listen(){ // שלושה מספרים בין 0 ל-1. מנרמלים לפי השיא האחרון, כדי שכל שיר יעבוד
  const v=react.val;
  if(!analyser){ v.vol=v.bass=v.high=0; return v; }
  if(!react.freq){ react.freq=new Uint8Array(analyser.frequencyBinCount); react.wave=new Uint8Array(analyser.fftSize); }
  analyser.getByteFrequencyData(react.freq); analyser.getByteTimeDomainData(react.wave);
  const hz=ctx.sampleRate/analyser.fftSize, band=(a,b)=>{ let s=0,n=0; for(let i=Math.max(1,Math.floor(a/hz)); i<=Math.ceil(b/hz)&&i<react.freq.length; i++){ s+=react.freq[i]; n++; } return s/n/255; };
  let sq=0; for(const x of react.wave){ const d=(x-128)/128; sq+=d*d; }
  const raw={vol:Math.sqrt(sq/react.wave.length), bass:band(30,150), high:band(6000,14000)};
  for(const k in raw){ react.peak[k]=Math.max(raw[k], react.peak[k]*.998, .08); v[k]=raw[k]<.02? 0 : Math.pow(raw[k]/react.peak[k], 2); }
  return v;
}
function reactColors(){
  const s=getComputedStyle(document.documentElement), c=n=>s.getPropertyValue(n).trim();
  react.c={bg:c("--beam-bg"), circle:c("--pic-1"), bars:c("--pic-2"), line:c("--line")};
}
function reactSize(){
  const cv=$("react"); if(cv.hidden||!cv.clientWidth) return;
  cv.width=cv.clientWidth; cv.height=cv.clientHeight;
}
function reactPaint(p){
  const cv=$("react"), g=react.g, w=cv.width, h=cv.height, c=react.c;
  g.fillStyle=c.bg; g.fillRect(0,0,w,h);
  const cx=w*.3, max=h*.44, base=h*.1;
  g.strokeStyle=c.line; g.lineWidth=1; g.beginPath(); g.arc(cx,h/2,base,0,7); g.stroke();
  g.fillStyle=c.circle; g.beginPath(); g.arc(cx,h/2,Math.min(max, base+react.sm.c*p.cg*h*.2),0,7); g.fill();
  g.fillStyle=c.bars;
  const n=7, x0=w*.56, step=w*.4/n;
  for(let i=0;i<n;i++){ const k=1-Math.abs(i-3)*.12, bh=Math.min(h*.88, 3+react.sm.b*p.bg*h*.42*k); g.fillRect(x0+i*step, h*.94-bh, step*.62, bh); }
}
let reactLast={...A_DEF};

const AUDIO_DOMAIN={
  id:"audio", name:"Audio", icon:'<path d="M3 10v4M7 6v12M11 3v18M15 8v8M19 11v2"/>',
  chapters:[["Volume",4],["Bands",7],["Smooth",4]],
  fft:FFT, keysFor(G){ return G.L.fft? this.codeKeys.map(k=>k[0]==="bass"? ["a.fft[0]","a.fft[0]"] : k[0]==="high"? ["a.fft[3]","a.fft[3]"] : k) : this.codeKeys; },
  params:A_PARAMS, keys:A_KEYS, def:A_DEF, range:A_RANGE, levels:A_LEVELS, music:{bpm:118, train:true},
  prepare(){}, relevant:aRelevant, shortName:aShort,
  still:p=>p.cs==="off"&&p.bs==="off", // המוזיקה מנגנת ושום דבר לא זז: נראה כמו תקלה
  toCode:aCode, parse:aParse, multiline:true,
  codeKeys:[["smooth","smooth("],["circle","circle("],["bars","bars("],["*"," * "],["vol","vol"],["bass","bass"],["high","high"],["↵","\n"]],
  sanitize(o){
    const p={...A_DEF};
    A_KEYS.forEach(k=>{ const v=o[k], r=A_RANGE[k]; if(A_PARAMS[k].opts.some(x=>x.v===v) || (r&&typeof v==="number"&&v>=r.min&&v<=r.max)) p[k]=v; });
    return p;
  },
  start(){ react.g=$("react").getContext("2d"); reactColors(); reactSize(); react.sm={c:0,b:0}; },
  show(on){ $("react").hidden=!on; },
  draw(p){ reactLast=p; reactPaint(p); },
  frame(p,dt){
    const v=listen(), a=Math.pow(p.sm, dt/16.7), pick=s=> s==="off"? 0 : v[s];
    react.sm.c=react.sm.c*a+pick(p.cs)*(1-a); react.sm.b=react.sm.b*a+pick(p.bs)*(1-a);
    reactPaint(reactLast=p);
  },
  resize(){ reactSize(); if(react.g && !$("react").hidden) reactPaint(reactLast); },
  news(){ return null; },
  explain(p, open, free){
    const row=(code,what,keys)=>`<div class="cx-fn${keys.some(k=>open.includes(k))?" play":""}"><code>${code}</code><p>${what}</p></div>`;
    // מסבירים רק צלילים שיש להם כפתור או שורה בשלב הזה
    const heard=new Set(free? ["vol","bass","high"] : ["cs","bs"].flatMap(k=> open.includes(k)? (G.L.choices&&G.L.choices[k])||["vol","bass","high"] : [p[k]]));
    const WORDS={vol:"<b>vol</b> הוא העוצמה של כל הסאונד יחד.", bass:"<b>bass</b> הם הצלילים הנמוכים.", high:"<b>high</b> הם הצלילים הגבוהים."};
    return row(`smooth(${p.sm})`,"<b>החלקה</b>: כמה מהערך הקודם נשאר. 0 = קופץ עם הסאונד, 0.95 = נע לאט ומאחר.",["sm"])
      +(p.cs!=="off"? row(`circle(${p.cs} * ${p.cg})`,"גודל <b>העיגול</b> לפי מה שהוא מקשיב לו, כפול gain.",["cs","cg"]) : "")
      +(p.bs!=="off"? row(`bars(${p.bs} * ${p.bg})`,"גובה <b>העמודות</b> לפי מה שהן מקשיבות לו, כפול gain.",["bs","bg"]) : "")
      +Object.keys(WORDS).filter(s=>heard.has(s)).map(s=>`<p class="muted">${WORDS[s]}</p>`).join("")
      +(free||G.L.fft? '<p class="muted">זו כתיבה מקוצרת של האפליקציה. ב-Hydra אותו רעיון נכתב עם a.fft.</p>' : "");
  },
  // מקור הסאונד: מופיע מעל הפקדים
  tools(box){
    const src=(id,label,icon,run)=>{ const b=document.createElement("button"); b.className="key src"; b.setAttribute("aria-label",label); b.title=label; b.setAttribute("aria-pressed",MUS.source===id);
      b.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg><small>${{loop:"Loop",file:"File",mic:"Mic"}[id]}</small>`; b.onclick=()=>{ buzz(8); run(); }; box.appendChild(b); };
    const use=id=>{ MUS.source=id; startMusic(AUDIO_DOMAIN.music.bpm, true); renderTools(); };
    src("loop","לופ מובנה",'<path d="M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4"/>',()=>use("loop"));
    src("file","קובץ מהטלפון (נשאר בטלפון)",'<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',()=>$("fileIn").click());
    src("mic","מיקרופון",'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',()=>use("mic"));
    if(MUS.source==="file"){ const s=document.createElement("small"); s.textContent=MUS.fileName; box.appendChild(s); }
  },
};
const DOMAINS=[HYDRA_DOMAIN, AUDIO_DOMAIN];
