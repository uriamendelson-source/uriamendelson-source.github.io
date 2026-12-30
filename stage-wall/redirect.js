"use strict";
/* הקיר עבר ל-stage-ma/wall/ (v8). הכוכבים והמקום השמור ב-localStorage, שמשותף לכל האתר, ולכן הם עוברים לבד.
   לפני המעבר רושמים את ה-sw של הקיר בכתובת החדשה, כדי ש-sw של במה MA לא יגיש שם את הדף שלה. */
const to="../stage-ma/wall/"+location.search+location.hash;
let gone=false; const go=()=>{ if(!gone){ gone=true; location.replace(to); } };
if("serviceWorker" in navigator){
  navigator.serviceWorker.register("../stage-ma/wall/sw.js").then(r=>{
    const w=r.installing||r.waiting||r.active; if(!w||w.state==="activated") return go();
    w.addEventListener("statechange",()=>{ if(w.state==="activated"||w.state==="redundant") go(); });
  }).catch(go);
  setTimeout(go,8000); // רשת איטית: עוברים בכל מקרה
} else go();
