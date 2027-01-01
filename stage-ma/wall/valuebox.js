"use strict";
/* תיבת ערך: המספר שליד כל פיידר (הכלל של אוריה, 30.12: ליד פקד יש תיבה לכתוב בה ערך). נוגעים, כותבים, ו-✓ או Enter מחיל.
   המקשים הם מקשי המספרים של מצב הקוד, והמקלדת של הטלפון לא נפתחת. ערך לא חוקי לא מוחל אף פעם:
   ✓ משאיר את התיבה פתוחה עם הסבר, ונגיעה במקום אחר מחזירה את הערך הקודם. */
let openBox=null;

// מקש אחד. משותף גם למקלדת הקוד (editor.js)
function keyBtn(label,cls,run,aria){
  const b=document.createElement("button"); b.type="button"; b.className="key "+cls; b.dir="ltr"; b.innerHTML=label;
  if(aria) b.setAttribute("aria-label",aria);
  b.onpointerdown=e=>e.preventDefault(); // הסמן נשאר איפה שכותבים
  b.onclick=()=>{ buzz(6); run(); };
  return b;
}

/* name לקורא מסך · get() הערך עכשיו · put(v) מחיל · show(v) מה כתוב בתיבה · rule {ok(v), text, whole?} מה מותר */
function valueBox(name,get,put,show,rule){
  const b=document.createElement("input"); b.type="text"; b.className="val"; b.dir="ltr"; b.inputMode="none"; b.autocomplete="off"; b.maxLength=6; b.spellcheck=false;
  b.setAttribute("aria-label",`${name}, לכתוב ערך`);
  Object.assign(b,{get,put,rule,refresh(){ b.value=show(get()); }});
  b.onfocus=()=>startTyping(b); b.onclick=()=>b.select(); b.onblur=()=>{ if(openBox===b) endTyping(true); };
  b.onkeydown=e=>{ if(e.key==="Enter"){ e.preventDefault(); confirmBox(); } else if(e.key==="Escape"){ e.preventDefault(); endTyping(false); b.blur(); } };
  b.refresh(); return b;
}
// מה שכתוב -> {v} או {error}
function readBox(b){
  const t=b.value.trim().replace(",",".");
  if(!/^(\d+\.?\d*|\.\d+)$/.test(t)) return {error:"✗ Number only."};
  const v=round3(Number(t)); return b.rule.ok(v)? {v} : {error:`✗ ${v} not here.`};
}
function padText(error){ const p=$("padMsg"); p.dir="ltr"; p.innerHTML=`${error? `<b>${error}</b> ` : ""}Allowed: <bdi dir="ltr">${openBox.rule.text}</bdi>${openBox.rule.whole? " (whole)" : ""}`; p.classList.toggle("bad",!!error); }
function startTyping(b){
  if(openBox===b) return;
  openBox=b; b.value=String(b.get()); buildPad(); padText(""); $("pad").hidden=false; $("play").classList.add("typing");
  const panel=$("play").querySelector(".a-panel"), row=b.closest(".rgb")||b.closest(".prow"), over=panel.getBoundingClientRect().bottom-$("pad").getBoundingClientRect().top;
  panel.style.setProperty("--under",Math.max(0,over)+"px"); // כמה מהלוח המקשים מכסים. נשאר עד סוף השלב, כדי שהלוח לא יזוז מתחת לאצבע
  row.scrollIntoView({block:"nearest"}); b.select();
}
function endTyping(apply){
  const b=openBox; if(!b) return; openBox=null; $("pad").hidden=true; $("play").classList.remove("typing");
  if(apply&&G){ const r=readBox(b); if(!r.error&&r.v!==b.get()) b.put(r.v); }
  b.refresh();
}
function confirmBox(){
  const b=openBox; if(!b) return; const r=readBox(b);
  if(r.error){ buzz([40,60,40]); padText(r.error); b.select(); return; }
  endTyping(true); b.blur();
}
function typeInBox(c){
  const b=openBox; if(!b) return; let from=b.selectionStart; const to=b.selectionEnd;
  if(c===null){ if(from===to&&from) from--; } else if(b.value.length-(to-from)+1>b.maxLength) return;
  b.setRangeText(c||"",from,to,"end"); padText("");
}
function buildPad(){
  const box=$("padKeys"); if(box.firstChild) return;
  const n=c=>box.appendChild(keyBtn(`<b>${c}</b>`,"n",()=>typeInBox(c)));
  ["7","8","9"].forEach(n); box.appendChild(keyBtn("<b>⌫</b>","sym two",()=>typeInBox(null),"מחק"));
  ["4","5","6","0","."].forEach(n);
  ["1","2","3"].forEach(n); box.appendChild(keyBtn("<b>✓</b>","sym two next",confirmBox,"להחיל את הערך"));
}
