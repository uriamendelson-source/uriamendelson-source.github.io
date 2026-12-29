// סאונדצ'ק: מעבר בין ביט לאוזן. סרגל לשוניות בתחתית המסך הראשי, בסגנון חד ומונוכרומטי (אוריה, 4.12).
// קודם (2.12) היה תפריט שנפתח מתחת לשם, ובאוזן גם קובייה "ביט". הסרגל מחליף את שניהם, כדי ששני התפריטים יהיו זהים.
// Loaded before each page's own script, so its back-gesture listener runs first.
"use strict";
(function(){
  const MODES = [
    {id:"drums", name:"תופים", href:"drums.html"}, // הראשית (אוריה, 29.12)
    {id:"beat", name:"ביט", href:"beat.html"},
    {id:"ear",  name:"אוזן", href:"ear.html"}
  ];
  // Tab glyphs, 24px like the Lucide set: a pulse for beat, two octaves of keys for ear.
  const GLYPH = {
    drums: '<circle cx="7" cy="8" r="3"/><circle cx="17" cy="8" r="3"/><circle cx="7" cy="17" r="3"/><circle cx="17" cy="17" r="3"/>',
    beat: '<path d="M2 12h4l2.5-6 4 12 3-9 2 3H22"/>',
    ear:  '<rect x="3" y="5" width="18" height="14"/><path d="M7.5 13v6M12 5v14M16.5 13v6"/><path d="M6 5h3v8H6zM15 5h3v8h-3z" fill="currentColor"/>'
  };
  const glyph = id => '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="butt" stroke-linejoin="miter" aria-hidden="true" focusable="false">' + GLYPH[id] + '</svg>';
  // תופים משתמש בצבעים של ביט (data-app), ולכן המצב עצמו ב-data-mode
  const cur = document.documentElement.dataset.mode || document.documentElement.dataset.app;
  try{ localStorage.setItem("soundcheck.mode", cur); }catch(e){} // index.html opens the last mode
  let switchTo = null;

  function go(m){
    try{ localStorage.setItem("soundcheck.mode", m.id); }catch(e){}
    // Each page keeps one "guard" entry in history for the Android back gesture. Step back over it first,
    // then replace, so back from the new mode does not land in the old one.
    if(history.state && history.state.guard){ switchTo = m.href; history.back(); }
    else location.replace(m.href);
  }
  window.scGo = id => { const m = MODES.find(x=>x.id===id); if(m && m.id!==cur) go(m); };

  function init(){
    const home = document.getElementById("home");
    if(!home || home.querySelector(".ds-tabs")) return;
    const nav = document.createElement("nav"); nav.className = "ds-tabs"; nav.setAttribute("aria-label","מעבר בין תופים, ביט ואוזן");
    for(const m of MODES){
      const b = document.createElement("button"); b.className = "ds-tab" + (m.id===cur ? " is-current" : ""); b.dataset.app = m.id==="drums"? "beat" : m.id;
      if(m.id===cur) b.setAttribute("aria-current","page");
      b.innerHTML = glyph(m.id) + `<span>${m.name}</span>`;
      b.addEventListener("click", ()=>{ if(m.id!==cur) go(m); });
      nav.appendChild(b);
    }
    home.appendChild(nav);
  }
  window.addEventListener("popstate", e=>{
    if(switchTo){ const h = switchTo; switchTo = null; e.stopImmediatePropagation(); location.replace(h); }
  });
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
