"use strict";
/* לוח המכוונים: פיידר (נקודה שזזה על סקאלה עם סימונים) ולידו תיבת ערך (valuebox.js) לכל פרמטר מספרי, כפתורים לבחירות. עורך את G.mine דרך choose().
   בשלב הנקודה זזה בין הערכים של השלב. במצב חופשי היא רציפה, בטווחים של התחום. */
const term=(en,he)=>`<span class="term"><bdi>${en}</bdi></span>`;
const optionsOf=k=> G.mode==="level"? stopsOf(D,G.L,k) : D.params[k].opts;

function fader(min,max,step,value,marks,label,onInput){
  const s=document.createElement("input"); s.type="range"; s.className="fader"; s.dir="ltr"; s.min=min; s.max=max; s.step=step; s.value=value;
  s.style.setProperty("--marks",marks); s.setAttribute("aria-label",label); s.oninput=()=>onInput(Number(s.value)); return s;
}
// מה מותר לכתוב במצב חופשי: כל הטווח
const rangeRule=r=>({ok:v=>v>=r.min&&v<=r.max&&(!r.int||Number.isInteger(v)), text:`${r.min} – ${r.max}`, whole:r.int});
function faderRow(row,k,free){
  const P=D.params[k], show=v=> v===0&&["rot","kal","mod","inv"].includes(k)? "Off" : String(v), get=()=>G.mine[k];
  const addBox=(put,rule)=>{ const b=valueBox(P.en,get,put,show,rule); row.querySelector(".lbl").appendChild(b); return b; };
  if(free){
    const r=D.range[k], f=fader(r.min,r.max,r.step,get(),10,P.en,v=>{ choose(k,round3(v)); box.refresh(); });
    const box=addBox(v=>{ choose(k,v); f.value=v; },rangeRule(r));
    row.appendChild(f); return;
  }
  const opts=optionsOf(k), at=()=>Math.max(0,opts.findIndex(o=>o.v===get()));
  const f=fader(0,opts.length-1,1,at(),opts.length-1||1,P.en,i=>{ buzz(6); choose(k,opts[i].v); box.refresh(); });
  const box=addBox(v=>{ choose(k,v); f.value=at(); },{ok:v=>opts.some(o=>o.v===v), text:opts.map(o=>o.v).join(", ")});
  row.appendChild(f);
  const ticks=document.createElement("div"); ticks.className="ticks"; ticks.dir="ltr";
  opts.forEach(o=>{ const b=document.createElement("button"); b.textContent=o.n; b.dataset.k=k; b.dataset.v=o.v;
    b.onclick=()=>{ buzz(8); choose(k,o.v); renderBoard(); }; ticks.appendChild(b); });
  row.appendChild(ticks);
}
function choiceRow(row,k){
  const P=D.params[k], val=P.swatch&&S.colorView==="val";
  const chips=document.createElement("div"); chips.className="chips";
  optionsOf(k).forEach(o=>{
    const b=document.createElement("button"), sw=P.swatch&&!val;
    b.setAttribute("aria-pressed", G.mine[k]===o.v); b.dataset.k=k; b.dataset.v=o.v;
    if(sw){ b.className="key sw"+(o.v==="none"?" none":""); if(o.c) b.style.setProperty("--c",o.c); b.setAttribute("aria-label",o.n); b.title=o.n; }
    else if(val){ b.className="key"; b.innerHTML=`<b><bdi dir="ltr">${o.v==="none"?"Off":P.values[o.v].join(", ")}</bdi></b>`; b.setAttribute("aria-label",o.n); }
    else { b.className="key"; b.innerHTML=`<b><bdi>${G.L.fft&&D.fft&&D.fft[o.v]||o.n}</bdi></b>`; }
    b.onclick=()=>{ buzz(8); choose(k,o.v); renderBoard(); };
    chips.appendChild(b);
  });
  row.appendChild(chips);
}
function rgbRows(row,k){ // במצב חופשי: color(r, g, b) מדויק
  ["R","G","B"].forEach((name,n)=>{
    const line=document.createElement("div"); line.className="rgb"; line.dir="ltr";
    const cur=()=>tintRGB(G.mine)||[1,1,1];
    const lbl=document.createElement("b"); lbl.textContent=name;
    const put=v=>{ const c=[...cur()]; c[n]=round3(v); choose(k,c); row.querySelectorAll(".chips .key").forEach(b=>b.setAttribute("aria-pressed", b.dataset.v===String(G.mine[k]))); };
    const f=fader(0,1,.05,cur()[n],10,"color "+name,v=>{ put(v); box.refresh(); });
    const box=valueBox("color "+name,()=>cur()[n],v=>{ put(v); f.value=v; },String,rangeRule({min:0,max:1}));
    line.append(lbl,f,box);
    row.appendChild(line);
  });
}
function renderBoard(){
  endTyping(false);
  const box=$("ctl"), free=G.mode==="free"; box.textContent="";
  const keys= free? D.keys.filter(k=>D.relevant(k,G.mine)) : G.L.open;
  keys.forEach(k=>{
    const P=D.params[k], row=document.createElement("div"), pick=P.choice||P.swatch;
    row.className="prow"+(G.wrong.includes(k)?" wrong":""); row.dataset.row=k;
    const extra= !P.swatch? "" : `<span class="vt"><button data-cv="pal" aria-pressed="${S.colorView!=="val"}">Preset</button><button data-cv="val" aria-pressed="${S.colorView==="val"}">Values</button></span>`;
    row.innerHTML=`<div class="lbl">${term(P.en,P.he)}${extra}</div>`;
    row.querySelectorAll(".vt button").forEach(b=>{ b.onclick=()=>{ buzz(6); S.colorView=b.dataset.cv; save(); renderBoard(); }; });
    if(pick) choiceRow(row,k); else faderRow(row,k,free);
    if(free&&P.swatch) rgbRows(row,k);
    box.appendChild(row);
  });
  if(!free) fixedLine(box);
}
function fixedLine(box){
  const t=G.target, skip=k=> !D.relevant(k,t) || (D.id==="hydra" && ((["ang","inv","nspd","soft"].includes(k)&&t[k]===D.def[k]) || (["rot","kal","mod"].includes(k)&&!t[k]) || (k==="tint"&&t.tint==="none")));
  const fixed=D.keys.filter(k=>!G.L.open.includes(k)&&!skip(k)).map(k=>{ const P=D.params[k], o=P.opts.find(x=>x.v===t[k]);
    return `<bdi>${D.shortName(k)} = ${P.swatch&&S.colorView==="val"&&o? P.values[t[k]].join(", ") : o? o.n : t[k]}</bdi>`; });
  // כל ערך בתיבה משלו: בשורה רצופה "circle · gain: 1" נקרא כאילו העיגול עצמו קבוע
  if(fixed.length){ const d=document.createElement("div"); d.className="fixed"; d.dir="ltr"; d.innerHTML="<b>Fixed values</b>"+fixed.join(""); box.appendChild(d); }
}
