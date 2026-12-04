// סאונדצ'ק: מתג המצבים (ביט / אוזן). תפריט נפתח מתחת לשם האפליקציה, לא כפתור במסך הראשי ולא בתוך שלב (אוריה, 2.12).
// Loaded before each page's own script, so its back-gesture listener runs first.
"use strict";
(function(){
  const MODES = [
    {id:"beat", name:"ביט", sub:"חוש קצב", href:"beat.html"},
    {id:"ear",  name:"אוזן", sub:"אימון שמיעה", href:"ear.html"}
  ];
  const cur = document.documentElement.dataset.app;
  try{ localStorage.setItem("soundcheck.mode", cur); }catch(e){} // index.html opens the last mode
  let menu = null, switchTo = null;

  function close(){ if(menu){ menu.remove(); menu = null; } }
  function go(m){
    try{ localStorage.setItem("soundcheck.mode", m.id); }catch(e){}
    // Each page keeps one "guard" entry in history for the Android back gesture. Step back over it first,
    // then replace, so back from the new mode does not land in the old one.
    if(history.state && history.state.guard){ switchTo = m.href; history.back(); }
    else location.replace(m.href);
  }
  window.scGo = id => { const m = MODES.find(x=>x.id===id); if(m && m.id!==cur) go(m); }; // a home tile can switch too (3.12)
  function open(brand){
    menu = document.createElement("div"); menu.className = "ds-menu"; menu.setAttribute("role","menu");
    for(const m of MODES){
      const b = document.createElement("button"); b.className = "ds-menu-item" + (m.id===cur ? " is-current" : "");
      b.dataset.app = m.id; b.setAttribute("role","menuitem");
      const dot = document.createElement("i"); dot.className = "ds-dot";
      const t = document.createElement("b"); t.textContent = m.name;
      const s = document.createElement("span"); s.textContent = m.sub;
      b.append(dot, t, s);
      b.addEventListener("click", e=>{ e.stopPropagation(); close(); if(m.id!==cur) go(m); });
      menu.appendChild(b);
    }
    const r = brand.getBoundingClientRect();
    menu.style.top = (r.bottom + 6) + "px";
    menu.style.right = Math.max(12, innerWidth - r.right) + "px";
    document.body.appendChild(menu);
  }
  function init(){
    const brand = document.querySelector("#home .brand");
    if(!brand) return; // keep working even if a page has no brand
    brand.setAttribute("role","button"); brand.setAttribute("tabindex","0");
    brand.setAttribute("aria-haspopup","menu"); brand.setAttribute("aria-label", brand.textContent + ", החלפת מצב");
    brand.classList.add("ds-switch");
    const caret = document.createElement("span"); caret.className = "ds-caret"; caret.textContent = "▾"; caret.setAttribute("aria-hidden","true");
    brand.appendChild(caret);
    const toggle = e=>{ e.stopPropagation(); menu ? close() : open(brand); };
    brand.addEventListener("click", toggle);
    brand.addEventListener("keydown", e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); toggle(e); } });
    document.addEventListener("click", e=>{ if(menu && !menu.contains(e.target)) close(); });
  }
  window.addEventListener("popstate", e=>{
    if(switchTo){ const h = switchTo; switchTo = null; e.stopImmediatePropagation(); location.replace(h); return; }
    if(menu){ close(); e.stopImmediatePropagation(); try{ history.pushState({guard:1}, ""); }catch(err){} }
  });
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
