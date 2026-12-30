"use strict";
/* בדיקה עצמית (?test=1): מציירת את כל צירופי הקיר במכשיר הזה ומסמנת קיר שחור או אחיד. מה שרץ תקין במחשב
   יכול להישבר ב-GPU של טלפון, ולכן מריצים בפיקסל לפני כל פרסום שמשנה משהו בקיר. התוצאות גם ב-window.__selfTest.
   ?test=1&reset=1 שוכח צירופים שתקעו בעבר. הועתק מ-site/stage/index.html. */
async function selfTest(){
  const out=document.createElement("div"); out.className="selftest"; document.body.appendChild(out);
  const put=h=>out.insertAdjacentHTML("beforeend",h);
  $("home").hidden=true; $("play").hidden=false; $("wall").hidden=false; // הקיר צריך את הגודל האמיתי שלו
  put(`<h2>בדיקת הקיר במכשיר הזה</h2>`);
  initHydra(); if(!H){ put("Hydra לא עלה במכשיר הזה."); return; }
  const gl=hydra.regl._gl, dbg=gl.getExtension("WEBGL_debug_renderer_info");
  const pf=t=>{ const f=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,t); return `${f.precision} bit (2^${f.rangeMax})`; };
  const info={gpu: dbg? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), highp:pf(gl.HIGH_FLOAT), mediump:pf(gl.MEDIUM_FLOAT), hydra:hydra.precision, size:`${$("wall").width}x${$("wall").height}`};
  put(`<div>GPU: <bdi id="stGpu"></bdi><br>fragment highp: ${info.highp} · mediump: ${info.mediump}<br>Hydra precision: ${info.hydra} · wall ${info.size}</div><div id="stProg"></div>`);
  $("stGpu").textContent=info.gpu;
  const measure=()=>{ const px=hydra.regl.read(), n=px.length/4, step=Math.max(1,Math.floor(n/4000)); let s=0,s2=0,lit=0,k=0;
    for(let i=0;i<n;i+=step){ const y=.2126*px[i*4]+.7152*px[i*4+1]+.0722*px[i*4+2]; s+=y; s2+=y*y; if(y>20) lit++; k++; }
    const mean=s/k; return {mean:Math.round(mean), sd:Math.round(Math.sqrt(Math.max(0,s2/k-mean*mean))), lit:Math.round(100*lit/k)}; };
  const verdict=m=> m.lit<3? "שחור" : m.sd<3? (m.mean>200? "לבן אחיד" : "אחיד") : "";
  const tick=(n,dt)=>{ for(let i=0;i<n;i++) hydra.tick(dt); };
  const lostNow=()=>hydra.regl._gl.isContextLost();
  const lostLog=[];
  const rebuild=async()=>{ const old=$("wall"), cv=old.cloneNode(false); old.replaceWith(cv);
    hydra=null; H=null; wallOK=true; await new Promise(r=>setTimeout(r,300)); initHydra(); return !!H; };

  put(`<h3>א · השעון (noise בזמן ארוך)</h3>`);
  const tcase=[{...WALL_DEF,src:"noise",scale:6},{...WALL_DEF,mod:.1}];
  const timeRes=[];
  for(const T of [0,60,200,270,300,600,1800]){ const row=[];
    for(const p of tcase){ wallDraw(p); hydra.synth.time=T; tick(1,16); const m=measure(); row.push({...m,v:verdict(m),lost:lostNow()}); }
    timeRes.push({T,row});
    put(`<div class="${row.some(r=>r.v)?"bad":""}">t=${T}s · noise(6): ${row[0].v||"ok"} (${row[0].mean}/${row[0].sd}) · osc.modulate(noise): ${row[1].v||"ok"} (${row[1].mean}/${row[1].sd})${row.some(r=>r.lost)?" · context lost":""}</div>`);
    if(lostNow()){ lostLog.push({where:"שעון t="+T, shaders:hydra.regl.stats.shaderCount}); if(!await rebuild()) break; }
  }

  put(`<h3>ב · כל הצירופים (השעון מתאפס בכל צירוף)</h3>`);
  const SRC=[{src:"osc",freq:12,sync:.1,offset:.8},{src:"osc",freq:3,sync:0,offset:0},{src:"osc",freq:40,sync:.4,offset:2},
    {src:"shape",sides:3},{src:"shape",sides:4},{src:"shape",sides:6},{src:"noise",scale:3},{src:"noise",scale:6},{src:"noise",scale:10}];
  const cases=[]; let ruledOut=0; // לפי כלל noise, קיר כזה לא מצויר במשחק, ולכן גם לא כאן
  SRC.forEach(s=>[0,.1,.5].forEach(mod=>(s.src==="shape"?[0]:[0,3,6]).forEach(kal=>[0,.5].forEach(rot=>["none","red"].forEach(tint=>{
    const c={...WALL_DEF,...s,mod,kal,rot,tint}; if(mod && !useMod(c)) ruledOut++; else cases.push(c); })))));
  // ערכי הביניים של שלבים עם מכוון אחד (start.js)
  LEVELS.forEach(l=>{ genTarget(l); if(l.open.length===1) stopsOf(HYDRA_DOMAIN,l,l.open[0]).forEach(o=>{ const c={...WALL_DEF,...l.t,[l.open[0]]:o.v}; if(!cases.some(x=>wallCode(x)===wallCode(c))) cases.push(c); }); });
  const res=[];
  // קיר שתוקע את הטלפון עוצר את כל הדף, ולכן זוכרים את הצירוף לפני שמציירים. בפתיחה הבאה הוא מדולג ונבדק עם noise קל
  const RK="wall-selftest";
  if(/[?&]reset=1/.test(location.search)) localStorage.removeItem(RK);
  const run=JSON.parse(localStorage.getItem(RK)||'{"started":null,"froze":[]}');
  if(run.started){ run.froze.push(run.started); run.started=null; }
  const keep=()=>localStorage.setItem(RK, JSON.stringify(run));
  const mark=k=>{ run.started=k; keep(); }, done=()=>{ run.started=null; keep(); };
  const Z={mean:0,sd:0,lit:0};
  const both=()=>{ hydra.synth.time=0; tick(3,100); const a=measure(); tick(4,400); return [a, measure()]; }; // בערך 0.3 ו-2 שניות
  for(let i=0;i<cases.length;i++){
    const p=cases[i], key=wallCode(p);
    if(run.froze.includes(key)){ res.push({code:key, a:Z, b:Z, v:"תקע את המכשיר"}); continue; }
    $("stProg").textContent=`${i+1}/${cases.length} · ${key}`;
    mark(key); wallDraw(p); const [a,b]=both();
    let v=verdict(a)&&verdict(b)? verdict(b) : ""; // תקלה רק אם רע בשני הרגעים
    if(lostNow()){ v="context lost"; lostLog.push({where:"צירוף "+(i+1)+": "+key, shaders:hydra.regl.stats.shaderCount}); res.push({code:key, a, b, v}); done(); if(!await rebuild()) break; continue; }
    done(); res.push({code:key, a, b, v});
    await new Promise(r=>setTimeout(r,0));
  }
  const safeRes=[];
  for(const key of run.froze.filter(k=>!k.startsWith("safe:"))){
    const p=cases.find(c=>wallCode(c)===key); if(!p) continue;
    if(run.froze.includes("safe:"+key)){ safeRes.push({code:key, v:"תקע גם בקל"}); continue; }
    $("stProg").textContent=`ג · ${key}`; mark("safe:"+key);
    const was=SAFE_NOISE; SAFE_NOISE=true; wallDraw(p); const [a,b]=both(); SAFE_NOISE=was;
    done(); safeRes.push({code:key, v:(verdict(a)&&verdict(b))? verdict(b) : "ok", a, b});
    await new Promise(r=>setTimeout(r,0));
  }
  const bad=res.filter(r=>r.v), timeBad=timeRes.filter(t=>t.row.some(r=>r.v)).map(t=>t.T);
  const froze=run.froze.filter(k=>!k.startsWith("safe:"));
  $("stProg").innerHTML=`<b class="${bad.length||timeBad.length||lostLog.length?"bad":"good"}">${res.length} צירופים · ${bad.length? bad.length+" בעייתיים" : "הכול מצויר"}</b>`
    +`<br>לפי הכלל (noise בלי modulate) לא מצוירים: ${ruledOut}<br>שעון: ${timeBad.length? "נשבר ב-t="+timeBad.join(", ") : "תקין בכל הזמנים"} · context lost: ${lostLog.length? lostLog.length+" פעמים" : "אף פעם"} · shaders בסוף: ${hydra? hydra.regl.stats.shaderCount : "?"} · ניקוי shaders: ${wallResets} פעמים (כל ${WALL_CAP})`
    +(froze.length? `<div class="bad">תקעו את המכשיר: ${froze.length} · עם noise קל: ${safeRes.filter(r=>r.v==="ok").length} עברו, ${safeRes.filter(r=>r.v!=="ok").length} לא</div>` : "")
    +lostLog.map(l=>`<div class="bad">נפל ב${l.where} · ${l.shaders} shaders חיים</div>`).join("");
  const row=r=>`<div class="st-row${r.v?" bad":""}">${r.v?"✗ "+r.v+" · ":""}${r.code}<br><span class="muted">bright ${r.a.mean}/${r.b.mean} · spread ${r.a.sd}/${r.b.sd} · lit ${r.a.lit}%/${r.b.lit}%</span></div>`;
  if(bad.length) put(`<h3>בעייתיים</h3>`+bad.map(row).join(""));
  put(`<details><summary>כל הצירופים</summary>${res.map(row).join("")}</details>`);
  window.__selfTest={info, total:res.length, bad, timeRes, lostLog, froze:run.froze, safeRes};
}
