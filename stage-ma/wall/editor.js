"use strict";
/* מצב הקוד: שורת קוד שאפשר לכתוב בה, ומקלדת משלנו (כדי שמקלדת הטלפון לא תכסה את המסך). אפשר להדליק גם אותה.
   זה הקובץ האחרון: בסופו הדף מתחיל. */
let codeError="", phoneKeys=false;

// בשלב: רק הפרמטרים הפתוחים יכולים להיות שונים מהמטרה, ורק לערכים של השלב
function levelCheck(p){
  const t=G.target;
  for(const k of D.keys){
    const v=p[k];
    if(G.L.open.includes(k)){
      if(D.relevant(k,p) && !optionsOf(k).some(o=>o.v===v)) return `${D.shortName(k)}: בשלב הזה אפשר לכתוב רק ${optionsOf(k).map(o=> D.params[k].swatch&&o.v!=="none"? o.v : o.n).join(", ")}.`;
    } else if(D.relevant(k,t) && D.relevant(k,p) && v!==t[k]) return `${D.shortName(k)}: את זה לא משנים בשלב הזה.`;
  }
  return "";
}
function setCodeError(m){ codeError=m; const e=$("codeErr"); e.textContent=m; e.hidden=!m; }
function onCode(){
  if(!G) return;
  const r=D.parse($("codeIn").value, G.mine);
  const err= r.error || (G.mode==="level"? levelCheck(r.p) : "");
  setCodeError(err);
  if(err) return; // התמונה נשארת על הקוד התקין האחרון
  const changed=D.keys.filter(k=>String(G.mine[k])!==String(r.p[k]));
  if(!changed.length) return;
  G.mine=r.p; G.wrong=G.wrong.filter(k=>!changed.includes(k)); setMsg("");
  if(G.mode==="free"){ S.free[D.id]={...G.mine}; save(); }
  scheduleDraw(); guideCode();
}
function resetCode(){ $("codeIn").value=D.toCode(G.mine); setCodeError(""); }

function insert(text){
  const el=$("codeIn"), a=el.selectionStart, b=el.selectionEnd;
  if(el.value.length-(b-a)+text.length>200) return;
  el.setRangeText(text,a,b,"end"); onCode();
}
function erase(){
  const el=$("codeIn"), a=el.selectionStart, b=el.selectionEnd;
  if(a===b && !a) return;
  el.setRangeText("", a===b? a-1 : a, b, "end"); onCode();
}
function move(d){ const el=$("codeIn"), at=Math.max(0,Math.min(el.value.length,(d<0? el.selectionStart : el.selectionEnd)+d)); el.focus({preventScroll:true}); el.setSelectionRange(at,at); }
// נגיעה במספר מסמנת את כולו, כדי שההקלדה תחליף אותו
function pickNumber(){
  const el=$("codeIn"); if(el.selectionStart!==el.selectionEnd) return;
  const re=/\d*\.?\d+/g; let m;
  while((m=re.exec(el.value))) if(el.selectionStart>=m.index && el.selectionStart<=m.index+m[0].length){ el.setSelectionRange(m.index, m.index+m[0].length); return; }
}

const KEYBOARD_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 6h20v12H2zM6 10h1M10 10h1M14 10h1M18 10h1M7 14h10"/></svg>';
function buildKeys(){
  const box=$("keys"); box.textContent="";
  const key=(...a)=>box.appendChild(keyBtn(...a)); // valuebox.js
  (D.keysFor? D.keysFor(G) : D.codeKeys).forEach(([n,t])=>key(`<b>${n}</b>`,"fn",()=>insert(t), t==="\n"? "שורה חדשה" : ""));
  [["7"],["8"],["9"],["(","sym"],["⌫","sym"],["4"],["5"],["6"],[")","sym"],["◀","sym"],["1"],["2"],["3"],[",","sym"],["▶","sym"],["0"],["."]].forEach(([c,sym])=>{
    const run= c==="⌫"? erase : c==="◀"? ()=>move(-1) : c==="▶"? ()=>move(1) : ()=>insert(c===","? ", " : c);
    key(`<b>${c}</b>`, sym? "sym" : "n", run, c==="⌫"? "מחק" : c==="◀"? "סמן שמאלה" : c==="▶"? "סמן ימינה" : "");
  });
  key(KEYBOARD_ICON,"sym phone",()=>setPhoneKeys(!phoneKeys),"מקלדת הטלפון");
}
function setPhoneKeys(on){
  phoneKeys=on; const el=$("codeIn");
  el.blur(); el.inputMode= on? "text" : "none";
  const b=$("keys").querySelector(".phone"); if(b) b.setAttribute("aria-pressed",on);
  if(on) el.focus();
}
function setView(view){
  endTyping(true); S.view=view; save();
  const code=view==="code";
  $("play").classList.toggle("codemode",code); $("play").classList.toggle("multiline",D.multiline);
  $("viewCode").setAttribute("aria-pressed",code); $("viewBoard").setAttribute("aria-pressed",!code);
  $("codeIn").hidden=!code; $("codeTxt").hidden=code; $("keys").hidden=!code; $("ctl").hidden=code;
  if(!code){ setPhoneKeys(false); setCodeError(""); }
  if(!code&&G&&G.mode==="level") $("tip").innerHTML=playTip();
  renderControls();
}
// בלוח: מציירים מחדש את המכוונים. בקוד: כותבים את הקוד של המצב הנוכחי
function renderControls(){ if(S.view==="code") resetCode(); else renderBoard(); showCode(); guideCode(); }
// במצב קוד בשלב: שורה אחת שאומרת מה עושים עכשיו. כשצריך לשנות רק מספרים, שאר המקשים מעומעמים (עדיין לחיצים)
function guideCode(){
  const code=!!G&&G.mode==="level"&&S.view==="code", bare=p=>D.toCode(p).replace(/\d*\.?\d+/g,"#");
  const numbers=code&&bare(G.mine)===bare(G.target);
  $("keys").classList.toggle("numbers",numbers);
  if(!code) return;
  const el=$("codeIn"), picked=document.activeElement===el&&el.selectionStart!==el.selectionEnd;
  $("tip").innerHTML=`<bdi>${!numbers? "✎ Edit the code → <b>GO</b>" : picked? "✎ Type the new number" : "✎ Tap a number in the code"}</bdi>`;
}

$("codeIn").oninput=onCode;
$("codeIn").onclick=()=>{ pickNumber(); guideCode(); };
$("codeIn").onkeydown=e=>{ if(e.key==="Enter"&&!D.multiline) e.preventDefault(); };
$("viewCode").onclick=()=>{ buzz(8); setView("code"); };
$("viewBoard").onclick=()=>{ buzz(8); setView("board"); };

boot();
if(/[?&]test=1/.test(location.search)) selfTest(); else renderHome();
requestAnimationFrame(frame);

// עבודה בלי רשת (sw.js). כשנכנסת גרסה חדשה מרעננים פעם אחת, ורק אם נמצאים בבית
if("serviceWorker" in navigator){
  const had=!!navigator.serviceWorker.controller; let reloaded=false;
  navigator.serviceWorker.register("sw.js").catch(()=>{});
  navigator.serviceWorker.addEventListener("controllerchange",()=>{ if(had&&!reloaded&&!G&&$("play").hidden){ reloaded=true; location.reload(); } });
}
