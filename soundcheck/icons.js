// סאונדצ'ק: אייקונים משותפים לביט ולאוזן, SVG בתוך הקוד (בלי ספרייה ובלי CDN). 3.12, סבב UI/UX.
// Most UI glyphs are path data from Lucide (https://lucide.dev), ISC License, Copyright (c) Lucide Contributors.
// The musical ones (hilo, interval, chord, arp, scale, metronome) are drawn for this app.
// Usage: icon("star") returns an <svg> string; <i data-icon="flame"></i> in HTML is filled on load.
"use strict";
(function(){
  const P = {
    // --- Lucide (ISC) ---
    flame:  '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    zap:    '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
    star:   '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
    info:   '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    lock:   '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    x:      '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    gear:   '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    mute:   '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>',
    repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    ear:    '<path d="M6 8.5a6.5 6.5 0 1 1 13 0c0 6-6 6-6 10a3.5 3.5 0 1 1-7 0"/><path d="M15 8.5a2.5 2.5 0 0 0-5 0v1a2 2 0 1 1 0 4"/>',
    sliders:'<path d="M21 4h-7"/><path d="M10 4H3"/><path d="M21 12h-9"/><path d="M8 12H3"/><path d="M21 20h-5"/><path d="M12 20H3"/><path d="M14 2v4"/><path d="M8 10v4"/><path d="M16 18v4"/>',
    chevron:'<path d="m15 18-6-6 6-6"/>',
    home:   '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    bulb:   '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
    next:   '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    again:  '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    sound:  '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    music:  '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    check:  '<path d="M20 6 9 17l-5-5"/>',
    compare:'<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    save:   '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    load:   '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    list:   '<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
    spread: '<path d="m18 8 4 4-4 4"/><path d="M2 12h20"/><path d="m6 8-4 4 4 4"/>',
    copy:   '<rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    trash:  '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    // --- drawn for סאונדצ'ק ---
    play:   '<path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.4-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" fill="currentColor" stroke="none"/>',
    // two note heads, the second higher, with the step between them
    hilo:   '<ellipse cx="7" cy="17.5" rx="3.2" ry="2.3" fill="currentColor" stroke="none"/><ellipse cx="17" cy="6.5" rx="3.2" ry="2.3" fill="currentColor" stroke="none"/><path d="M9.5 14.5l5-5" stroke-dasharray="2 2.5"/>',
    // two notes and a ruler over them: the distance
    interval:'<ellipse cx="6.5" cy="17" rx="3" ry="2.2" fill="currentColor" stroke="none"/><ellipse cx="17.5" cy="12" rx="3" ry="2.2" fill="currentColor" stroke="none"/><path d="M5 6h14"/><path d="M5 3.5v5"/><path d="M19 3.5v5"/>',
    // three heads stacked: a chord played together
    chord:  '<ellipse cx="10" cy="18" rx="3.2" ry="2.2" fill="currentColor" stroke="none"/><ellipse cx="10" cy="12.5" rx="3.2" ry="2.2" fill="currentColor" stroke="none"/><ellipse cx="10" cy="7" rx="3.2" ry="2.2" fill="currentColor" stroke="none"/><path d="M13.2 18V2.5"/>',
    // the same three heads, one after another: broken chord
    arp:    '<ellipse cx="5.5" cy="18" rx="3" ry="2.2" fill="currentColor" stroke="none"/><ellipse cx="12" cy="12.5" rx="3" ry="2.2" fill="currentColor" stroke="none"/><ellipse cx="18.5" cy="7" rx="3" ry="2.2" fill="currentColor" stroke="none"/>',
    // steps going up
    scale:  '<path d="M3 20h4.5v-4h4.5v-4h4.5V8H21"/><circle cx="21" cy="4.5" r="1.6" fill="currentColor" stroke="none"/>',
    // metronome: body and arm
    metronome:'<path d="M8.5 3h7l4 18h-15z"/><path d="M12 16 17 6.5"/><path d="M7 17h10"/>'
  };

  // 3.12 מייקאובר: אייקונים גדולים לקוביות בבית, בשרטוט טכני (קו 2, קצוות ישרים, מקווקו = עוד לא נפתח / לא נשמע).
  // ציור מהקנבס, סבב 3 לוח 1 (Home3). viewBox 48.
  const T = {
    free:   '<path d="M6 14h36M6 24h36M6 34h36"/><rect x="26" y="10" width="6" height="8" style="fill:var(--sf)"/><rect x="12" y="20" width="6" height="8" style="fill:var(--sf)"/><rect x="30" y="30" width="6" height="8" style="fill:var(--sf)"/>',
    levels: '<rect x="6" y="6" width="15" height="15"/><rect x="27" y="6" width="15" height="15"/><rect x="6" y="27" width="15" height="15"/><rect x="27" y="27" width="15" height="15" stroke-dasharray="3 3"/>',
    journal:'<path d="M6 6v36h36"/><path d="M12 34l8-10 7 6 13-17"/>',
    gear:   '<circle cx="24" cy="24" r="10"/><path d="M24 4v8M24 36v8M4 24h8M36 24h8M9.9 9.9l5.6 5.6M32.5 32.5l5.6 5.6M38.1 9.9l-5.6 5.6M15.5 32.5l-5.6 5.6"/>',
    songs:  '<circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="4"/><circle cx="24" cy="24" r="11" stroke-dasharray="3 3"/>',
    rank:   '<path d="M8 40h32"/><path d="M12 40V28h8v12M20 40V18h8v22M28 40V8h8v32" /><path d="M36 8v32" stroke-dasharray="3 3"/>',
    beat:   '<circle cx="12" cy="24" r="7" style="fill:var(--tx)"/><circle cx="36" cy="24" r="7" stroke-dasharray="3 3"/><path d="M4 40h40"/>',
    ear:    '<rect x="4" y="10" width="40" height="28"/><path d="M12 10v28M20 10v28M28 10v28M36 10v28"/><path d="M10 10v16h4V10M26 10v16h4V10M34 10v16h4V10" style="fill:var(--tx)"/>',
    again:  '<path d="M42 24a18 18 0 1 1-5.3-12.7"/><path d="M38 4v9h-9"/>'
  };
  // ציורי הכלים על המקשים של התופים (29.12, אוריה: "על המקש ציור של הכלי"). אותה שפה: קו אחיד, viewBox 48
  const I = {
    kick:  '<circle cx="24" cy="23" r="18"/><circle cx="24" cy="23" r="13.5"/><circle cx="24" cy="23" r="3.5" fill="currentColor"/><path d="M12 37l-5 7M36 37l5 7"/>',
    snare: '<ellipse cx="24" cy="15" rx="18" ry="7"/><path d="M6 15v15c0 3.9 8 7 18 7s18-3.1 18-7V15"/><path d="M9 27l5 5 5-3 5 5 5-5 5 3 5-5"/>',
    hat:   '<path d="M5 20c5-4 12-6 19-6s14 2 19 6z"/><path d="M5 26c5 4 12 6 19 6s14-2 19-6z"/><path d="M24 4v10M24 32v12M15 44h18"/>',
    clap:  '<g transform="rotate(-24 17 30)"><path d="M10 42V21a3 3 0 0 1 6 0v-5a3 3 0 0 1 6 0v26"/></g><g transform="rotate(24 31 30)"><path d="M26 42V16a3 3 0 0 1 6 0v5a3 3 0 0 1 6 0v21"/></g><path d="M24 3v7M13 5l3 6M35 5l-3 6"/>',
    tom:   '<ellipse cx="24" cy="13" rx="15" ry="6"/><path d="M9 13v20c0 3.3 6.700 6 15 6s15-2.700 15-6V13"/><path d="M12 38l-4 6M36 38l4 6"/>',
    cym:   '<path d="M4 21l40-9"/><path d="M4 21c8 3 34-3 40-9"/><path d="M23 9l1.500 7M25 19v25M16 44h18"/>',
    bass:  '<path d="M29 19L42 6"/><path d="M38 4l6 6"/><path d="M29 19c-3-3-7-3-8 1-1 3-3 3-6 3-7 0-11 6-9 13 1 5 6 8 11 7 6-1 8-5 8-9 0-3 1-4 4-5 4-2 3-7 0-10z"/><path d="M13 31l6 6"/><path d="M19 29L31 17"/>',
    guitar:'<path d="M28 20L41 7M38 4l6 6"/><path d="M28 20c-3-3-8-3-10 0-1 2-2 3-5 4-7 2-9 10-4 15s13 3 15-4c1-3 2-4 4-5 3-2 3-7 0-10z"/><circle cx="19" cy="29" r="3.500"/>',
    piano: '<rect x="5" y="9" width="38" height="30"/><path d="M17.700 27v12M30.300 27v12"/><path d="M14 9v18h7V9M27 9v18h7V9" fill="currentColor"/>'
  };
  I.openhat = I.hat;
  window.inst = function(voice){
    return '<svg class="inst" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="butt" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (I[voice] || I.piano) + "</svg>";
  };
  window.ticon = function(name){
    return '<svg class="tic" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="butt" aria-hidden="true" focusable="false">' + (T[name] || "") + "</svg>";
  };
  // "שקט" = עיגול מלא ליד עיגול מקווקו (סבב 3, בחירה א). מחליף את הרמקול עם האיקס בשלבים השקטים.
  P.mute = '<circle cx="7" cy="12" r="4.5" fill="currentColor" stroke="none"/><circle cx="17" cy="12" r="4.5" stroke-dasharray="2 2"/>';
  P.lock = '<rect x="4" y="11" width="16" height="10" stroke-dasharray="2.5 2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>';
  window.icon = function(name, cls){
    return '<svg class="ic' + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="butt" stroke-linejoin="miter" aria-hidden="true" focusable="false">' + (P[name] || "") + "</svg>";
  };
  // 3 small stars: filled ones are earned
  window.starsSvg = function(n){
    let s = '<span class="stars3" role="img" aria-label="' + n + ' מתוך 3 כוכבים">';
    for(let i = 0; i < 3; i++) s += icon("star", i < n ? "on" : "off");
    return s + "</span>";
  };
  // 4.12 ערב (אוריה: "רצף של ימים צריך לקבל סימון חזותי"): להבה ומספר הימים
  window.setStreak = function(el, n){
    if(!n){ el.innerHTML = ""; el.removeAttribute("aria-label"); return; }
    el.innerHTML = icon("flame") + '<b class="num">' + n + "</b>";
    el.setAttribute("role", "img"); el.setAttribute("aria-label", n === 1 ? "יום ראשון ברצף" : "רצף של " + n + " ימים");
  };
  // 4.12 ערב (אוריה): כותרת פרק במסך השלבים: "פרק 1" קטן, השם במילים, וכמה עברת
  window.unitHead = function(n, name, done, total){
    const hd = document.createElement("div"); hd.className = "unit-h";
    hd.innerHTML = '<div class="uh"><small>פרק ' + n + '</small><h2></h2></div><span class="ucount num" aria-label="עברת ' + done + " מתוך " + total + '">' + done + "/" + total + "</span>";
    hd.querySelector("h2").textContent = name;
    return hd;
  };
  /* 4.12 ערב (אוריה: "כפתור פיזי של לצאת ליד להישאר"). Chrome lets a page close itself only when its history has one entry,
     and the back-gesture guard adds one. So: try to close; in a tab that came from another page, go back to it;
     if still here, onFail() tells the player that one more back gesture closes the app. */
  window.scLeave = function(onFail){
    let gone = false; addEventListener("pagehide", () => { gone = true; }, {once:true});
    try{ window.close(); }catch(e){}
    setTimeout(() => { if(gone) return; try{ history.back(); }catch(e){}
      setTimeout(() => { if(!gone && document.visibilityState === "visible") onFail(); }, 500); }, 200);
  };
  window.EXIT_FAIL = '<h3>לצאת מסאונדצ\'ק?</h3><p>הטלפון לא נותן לאפליקציה לסגור את עצמה מכפתור. החלקה אחורה עוד פעם תסגור אותה.</p><div class="row"><button class="btn primary" data-act="close">להישאר</button></div>';
  function fill(){ document.querySelectorAll("[data-icon]").forEach(el => { el.innerHTML = icon(el.dataset.icon); }); }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", fill); else fill();

  /* בדיקה קבועה (3.12, הכלל של אוריה: "בדיקה קבועה לבאג שכזה עם כל תכונה חדשה במסך").
     הבאג מהסוג הזה לא זורק שגיאה: אייקון עם שם לא מוכר יוצא ריק ושקוף, ותיבה עם רדיוס שלא מהסולם של G1 נראית "כמעט בסדר".
     scCheck() עובר על כל מה שגלוי עכשיו ומחזיר רשימת בעיות. עם ?check=1 בכתובת, תג בפינה מציג את מספר הבעיות
     ומתעדכן אחרי כל לחיצה. לבדוק כל מסך חדש ככה לפני פרסום. */
  const R_OK = new Set(["0px", "2px", "4px", "3px", "6px", "12px", "14px", "20px", "50%", "999px"]); // 3.12 מייקאובר: 4px לתיבות, 20/12 לקליד
  const R_SKIP = ".lamp,.truss,.cell,.pips i,.segs i,.hb-art i,.metro *,.scale *,.ds-key-w,.ds-key-b,.meter *,.kb *"; // content shapes (lamps, keys, grid lights), not UI boxes
  window.scCheck = function(){
    const bad = [], vis = el => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden";
    document.querySelectorAll("svg.ic").forEach(svg => {
      if(!vis(svg)) return;
      let w = 0; try{ w = svg.getBBox().width; }catch(e){}
      if(!svg.childElementCount || !w) bad.push("אייקון ריק: " + (svg.parentElement.dataset.icon || svg.parentElement.className || svg.parentElement.tagName));
    });
    document.querySelectorAll("[data-icon]").forEach(el => { if(!P[el.dataset.icon]) bad.push("אין אייקון בשם " + el.dataset.icon); });
    document.querySelectorAll("body *").forEach(el => {
      if(!vis(el) || el.closest("svg") || el.matches(R_SKIP)) return;
      const cs = getComputedStyle(el), boxy = cs.backgroundColor !== "rgba(0, 0, 0, 0)" || cs.backgroundImage !== "none" || cs.boxShadow !== "none";
      if(!boxy) return;
      const corners = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomLeftRadius, cs.borderBottomRightRadius];
      const off = corners.filter(c => !R_OK.has(c.split(" ")[0]));
      if(off.length) bad.push("רדיוס מחוץ לסולם (" + corners.join(" ") + "): " + (el.id ? "#" + el.id : el.tagName.toLowerCase() + "." + String(el.className).split(" ")[0]));
    });
    return bad;
  };
  if(/[?&]check=1/.test(location.search)){
    const run = () => { const b = scCheck(); let t = document.getElementById("scCheckTag");
      if(!t){ t = document.createElement("div"); t.id = "scCheckTag"; t.style.cssText = "position:fixed;left:6px;bottom:6px;z-index:99;font:12px monospace;padding:4px 8px;border-radius:6px;color:#000;max-width:90vw;white-space:pre-wrap"; document.body.appendChild(t); }
      t.style.background = b.length ? "#ffd166" : "#2ee88a"; t.textContent = b.length ? b.length + " בעיות\n" + b.slice(0, 6).join("\n") : "בדיקה: תקין"; console.log("scCheck", b); };
    addEventListener("load", () => setTimeout(run, 300)); addEventListener("click", () => setTimeout(run, 700), true);
  }
})();
