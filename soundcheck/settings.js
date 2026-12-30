/* סאונדצ'ק: מסך ההגדרות, אחד לכולם (30.12, v23). קודם מה שמשותף, אחר כך הכלי שממנו נכנסו (פתוח), ומתחתיו שתי שורות שנפתחות במקום: שני הכלים האחרים.
   הכלי שממנו נכנסו מוסר גישה למצב החי שלו (Settings.init). לשני האחרים כותבים ישר לשמירה שלהם, רק את השדה ששונה, והם קוראים אותו כשנכנסים אליהם.
   התופים תמיד דרך Kit, מכל מקום. */
"use strict";
(function(){
  const {el, read, write, head, tempo, fader, toggle, choice, row, link, fold, pic, lat} = Frame;
  const isObj = x => !!x && typeof x==="object" && !Array.isArray(x);
  const NAMES = {drums:"תופים", beat:"ביט", ear:"אוזן"};
  let here="", host=null, box=null;

  /* ---------- גישה לכלי שלא פתוח עכשיו ---------- */
  function away(app){
    const key=app+".v1", state=()=>{ const o=read(key); return isObj(o)? o : {}; };
    return {get:k=>state()[k], set:(k,v)=>write(key,{...state(),[k]:v}), after(){},
      log(k,val){ if(app==="beat") append({k:"s", key:k, val}); },
      reset(){ const o=state(); // אותו דבר כמו האיפוס מתוך הכלי: ביט לגמרי (חוץ מהכיול הישן), אוזן בלי ההגדרות שלה. היומנים נשארים
        if(app==="beat"){ write(key,{...(Number.isFinite(o.latency)? {latency:o.latency} : {}), ...(typeof o.calibrated==="boolean"? {calibrated:o.calibrated} : {})}); append({k:"r"}); }
        else write(key,Object.fromEntries(["vol","hap","adv","names"].filter(k=>k in o).map(k=>[k,o[k]]))); }};
    function append(e){ const a=read("beat.log"), list=Array.isArray(a)? a : [], last=list[list.length-1]; list.push({ts:Math.max(Date.now(), last && last.ts? last.ts+1 : 0), ...e}); write("beat.log",list.slice(-300)); } // זמן עולה וייחודי: כך sync.js שולח
  }
  const api = app => app===here? host : away(app);
  const oneOf = (v, list) => list.some(x=>x[0]===v)? v : list[0][0];
  /* ---------- תצוגות: חתיכה מהמשחק, מאותם חלקים (play.css). show() מצייר לפי ההגדרות של עכשיו ---------- */
  const live = (draw, rows) => { const pv=el("div",{class:"pv","aria-hidden":"true"}), show=()=>pv.replaceChildren(draw()); show(); return el("div",{}, pv, ...rows(show)); };
  function drumsView(){
    const o=Kit.opt, ks=Kit.keys(), port=o.orient==="portrait", four=ks.length>3? " four" : "", dir=" "+Kit.hand(), notes=o.mode!==2 && o.guide==="notes", ring=o.mode!==2 && o.guide==="ring";
    const w=(c,kids)=>{ const e=el("div",{class:c+four+dir},...kids); e.style.setProperty("--n",ks.length); return e; };
    return el("div",{class:"scr "+(port? "port" : "land")},
      w("lns", ks.map((_,i)=>{ const n=el("div",{class:"note"}); n.style.animationDelay=(-i*.7)+"s"; return el("div",{class:"lane"}, notes? n : null); })),
      w("kys", ks.map((ids,i)=>{ const t=Kit.label(ids), d=el("span",{class:"insts"+(ids.length>1? " two" : "")}), r=el("div",{class:"ring"}); r.style.animationDelay=(-i*.4)+"s"; d.innerHTML=[...new Set(ids.map(x=>Kit.role(x).voice))].slice(0,2).map(inst).join("");
        return el("div",{class:"slot"}, ring? r : null, el("div",{class:"knk dkey"+(t? " named" : "")}, d, t && !(port && ids.length>1)? el("b",{},t) : null)); })));
  }
  const beatView = on => el("div",{class:"raised pad"}, on? el("div",{class:"cue"}) : null, el("i"));
  function earView(on){ const kb=el("div",{class:"kb"+(on? "" : " bare")}, ...["C","D","E","F","G","A","B"].map(t=>el("div",{class:"ds-key-w w"}, el("span",{class:"lbl"},t))));
    [1,2,4,5,6].forEach(i=>{ const b=el("div",{class:"ds-key-b"}); b.style.cssText=`left:calc(${i*100/7}% - 4.6%);width:9.2%`; kb.append(b); }); return kb; }
  // כפתור שמוחק או מחליף: לחיצה שנייה מאשרת
  function twice(text, ic, ask, go){ const b=el("button",{class:"bt raised"}, pic(ic), el("span",{},text)); let armed=false;
    b.onclick=()=>{ if(!armed){ armed=true; b.classList.add("sure"); b.lastChild.textContent=ask; return; } go(b); };
    b.reset=()=>{ armed=false; b.classList.remove("sure"); b.lastChild.textContent=text; }; return b; }
  // על הכפתור כתוב מה נמחק ומה נשאר (אוריה, 30.12)
  const resetRow = (a, what, stays, note) => row("ההתקדמות שלי", (b=>{ b.lastChild.append(el("small",{},stays)); return b; })(twice("למחוק "+what,"trash","בטוח? שוב",b=>{ a.reset(); b.lastChild.textContent="נמחק"; b.disabled=true; })), note);

  /* ---------- משותף ---------- */
  const calNote = () => !lat.ok? "מתאים את המשחק להשהיה של האוזניות. עוד לא נעשה" : !lat.ts? "מנגנים בלי כיול" : (d=>`נעשה ב-${d.getDate()}.${d.getMonth()+1}. כדאי שוב כשמחליפים אוזניות`)(new Date(lat.ts));
  function shared(){
    const g=host.shared();
    return [el("p",{class:"gr"},"בכל סאונדצ'ק"),
      row("עוצמה", fader("עוצמה",[0,1,.05],g.vol, v=>{ g.vol=v; host.vol(v); SC.set(v,g.hap); }, ()=>host.test(true))),
      row("רטט", toggle("רטט",g.hap, v=>{ g.hap=v; host.hap(v); SC.set(g.vol,v); if(v && navigator.vibrate) navigator.vibrate(15); }), "הטלפון רוטט בכל לחיצה"),
      link("כיול", ()=>{ host.quiet(); Frame.calibrate(null); }, calNote()),
      fold("תיקון הכיול ביד", manual, lat.ms+" אלפיות שנייה"),
      row("בדיקת צליל", (b=>{ b.prepend(pic("sound")); return b; })(el("button",{class:"bt raised",onclick:()=>host.test(false)},"להשמיע")), "לא שומעים? להגביר את עוצמת המדיה בטלפון"),
      fold("גיבוי ושחזור", backup)];
  }
  // ההזזה הידנית של התיקון. סגורה מאחורי שורה, כי הזזה בטעות שלה קלקלה את הכיול של ביט
  function manual(){
    const v=el("input",{class:"val",inputmode:"text",maxlength:4,autocomplete:"off","aria-label":"תיקון באלפיות שנייה"}); v.value=lat.ms;
    const put=n=>{ if(Number.isFinite(n) && n!==lat.ms) lat.set(n); v.value=lat.ms; };
    v.onkeydown=e=>{ if(e.key==="Enter") v.blur(); }; v.onfocus=()=>v.select(); v.onblur=()=>put(parseInt(v.value,10));
    const tm=el("div",{class:"tm"}, el("button",{class:"bt raised","aria-label":"פחות 5",onclick:()=>put(lat.ms-5)},"−"), v, el("button",{class:"bt raised","aria-label":"עוד 5",onclick:()=>put(lat.ms+5)},"+"));
    return [el("p",{},"כמה הלחיצה שלך מגיעה אחרי הצליל. הכיול קובע את זה לבד, ובדרך כלל לא צריך לגעת."), row("אלפיות שנייה", tm)];
  }
  function backup(){
    const text=el("textarea",{id:"backup",spellcheck:"false",placeholder:"כאן מדביקים קוד לשחזור","aria-label":"קוד לשחזור"});
    const copy=el("button",{class:"bt raised",id:"bkCopy"}, pic("copy"), el("span",{},"להעתיק קוד"));
    copy.onclick=async()=>{ const c=await SC.code(); try{ await navigator.clipboard.writeText(c); copy.lastChild.textContent="הועתק"; }catch(e){ text.value=c; text.select(); copy.lastChild.textContent="לסמן ולהעתיק"; } };
    const load=twice("לשחזר","load","יחליף הכול. שוב?",async()=>{ try{ await SC.restore(text.value); location.reload(); }catch(e){ load.reset(); load.lastChild.textContent="קוד לא תקין"; } });
    const go=load.onclick; load.onclick=()=>{ if(!text.value.trim()){ load.lastChild.textContent="קודם להדביק"; return; } go(); };
    const save=el("button",{class:"bt raised",id:"bkSave"}, el("span",{},"לשמור קובץ")), file=el("input",{type:"file",accept:".txt,text/plain",hidden:"",id:"bkFile","aria-label":"קובץ גיבוי"}), pick=el("button",{class:"bt raised",onclick:()=>file.click()}, el("span",{},"לפתוח קובץ"));
    save.onclick=async()=>{ try{ const u=URL.createObjectURL(new Blob([await SC.code(true)],{type:"text/plain"})), a=el("a",{href:u,download:"soundcheck-"+new Date().toISOString().slice(0,10)+".txt"}); a.click(); setTimeout(()=>URL.revokeObjectURL(u),9000); save.lastChild.textContent="הקובץ נוצר"; }catch(e){ save.lastChild.textContent="לא הצליח"; } };
    file.onchange=async()=>{ const f=file.files[0]; if(!f) return; text.value=(await f.text()).trim(); load.reset(); go(); }; // נשארה לחיצה אחת, "יחליף הכול"
    text.oninput=()=>load.reset(); load.id="bkLoad";
    return [el("p",{},"קוד אחד לתופים, לביט ולאוזן. ההתקדמות נשמרת רק בטלפון הזה, אז כדאי לשמור אותו בצד. בקובץ נכנסות גם כל ההקשות בתופים, ובקוד רק האחרונות. הכיול לא נכנס לקוד: הוא שייך לטלפון ולאוזניות."), text, el("div",{class:"two"}, copy, load, save, pick), file];
  }

  /* ---------- כל כלי ---------- */
  const BUILD = {
    drums(){
      const o=Kit.opt, bpm=tempo({get:Kit.tempo, set:Kit.setTempo, range:Kit.range}), list=el("div"); drawPieces(list, bpm);
      return [live(drumsView, show=>{ const set=k=>v=>{ Kit.change(()=>{ o[k]=v; }); show(); };
        const demo=toggle("המשחק מנגן לבד", o.mode===0, v=>{ Kit.change(()=>{ o.mode=v? 0 : 1; }); show(); });
        const guide=choice("איך רואים מה מגיע",[["notes","תווים יורדים"],["ring","טבעת"],["","בלי"]], o.mode===2? "" : o.guide,
          v=>{ Kit.change(()=>{ if(v) o.guide=v; if(!v) o.mode=2; else if(o.mode===2) o.mode=1; }); demo.setAttribute("aria-checked",String(o.mode===0)); show(); });
        const hat=row("ההייהט על איזו אצבע", choice("ההייהט על איזו אצבע",["אצבע","אמה","קמיצה","זרת"].map((f,i)=>[i+1,f]), o.hat, set("hat")), "כשמנגנים ביד אחת"); hat.hidden=o.fing==="auto";
        return [row("איך רואים מה מגיע", guide),
          row("שם הכלי על המקש", choice("שם הכלי על המקש",[["","בלי"],["he","עברית"],["en","English"]], o.names, set("names"))),
          row("באיזו יד מנגנים", choice("באיזו יד מנגנים",[["left","שמאל"],["right","ימין"],["both","שתיים"]], o.hand, set("hand")), "שתי ידיים: שתי אצבעות מכל יד, רק לרוחב"),
          row("איזו אצבע מנגנת מה", choice("איזו אצבע מנגנת מה",[["auto","לפי הקטע"],["hat","בחירה שלי"]], o.fing, v=>{ set("fing")(v); hat.hidden=v==="auto"; }), "לפי הקטע: הצליל הכי צפוף על האצבע המורה"), hat,
          row("איך מחזיקים את הטלפון", choice("איך מחזיקים את הטלפון",[["landscape","לרוחב"],["portrait","לאורך"]], o.orient, v=>{ set("orient")(v); if(here==="drums") host.after("orient"); }), "אפשר לבחור גם בכל לחיצה על ▶"),
          row("המשחק מנגן לבד", demo, "הדגמה: מקשיבים ורואים לפני שמנגנים")]; }),
        row("מהירות", bpm, "פעימות בדקה"),
        row("מה שומעים בזמן התרגיל", choice("מה שומעים בזמן התרגיל",[[false,"רק מה שלוחצים"],[true,"את כל הקטע"]], o.backing, v=>Kit.change(()=>{ o.backing=v; }))), list];
    },
    beat(){
      const a=api("beat"), put=(k,v,logKey,val)=>{ a.set(k,v); if(logKey) a.log(logKey, val===undefined? v : val); a.after(k); };
      const TAP=[["off","כבוי"],["soft","רך"],["beat","כמו הביט"]], SND=[["click","קליק"],["wood","עץ"],["kick","קיק"],["hat","הייהט"]];
      return [row("צליל כשלוחצים", choice("צליל כשלוחצים",TAP, a.get("tapSnd")===true? ((a.get("tapStyle")||"soft")==="soft"? "soft" : "beat") : "off",
          v=>{ if(v!=="off") a.set("tapStyle",v); put("tapSnd", v!=="off", "tap", v); }), "נשמע קצת אחרי האצבע"),
        row("הצליל שנותן את הקצב", choice("הצליל שנותן את הקצב",SND, oneOf(a.get("sound"),SND), v=>put("sound",v,"snd"))),
        live(()=>beatView(a.get("cue")!==false), show=>[row("טבעת שמראה מתי ללחוץ", toggle("טבעת שמראה מתי ללחוץ", a.get("cue")!==false, v=>{ put("cue",v,"cue"); show(); }), "נסגרת על העיגול בדיוק ברגע הלחיצה")]),
        row("שיפוט קפדני", toggle("שיפוט קפדני", a.get("strict")===true, v=>put("strict",v,"strict")), "לחיצה נחשבת מושלמת רק עד 35 אלפיות שנייה מהקצב"),
        row("הקראת ההוראות בקול", toggle("הקראת ההוראות בקול", a.get("voiceOn")===true, v=>put("voiceOn",v,"voice")), a.voiceNote? a.voiceNote() || null : null),
        resetRow(a, "שלבים ושיאים", "היסטוריית המשחקים נשארת", "גם ההגדרות של ביט חוזרות להתחלה")];
    },
    ear(){
      const a=api("ear"), put=(k,v)=>{ a.set(k,v); a.after(k); }, ADV=[["auto","לבד"],["tap","בלחיצה"]];
      return [row("מעבר לשאלה הבאה", choice("מעבר לשאלה הבאה",ADV, oneOf(a.get("adv"),ADV), v=>put("adv",v)), "אחרי תשובה נכונה. אחרי טעות תמיד בלחיצה"),
        live(()=>earView(a.get("names")!==false), show=>[row("שמות הצלילים על הקלידים", toggle("שמות הצלילים על הקלידים", a.get("names")!==false, v=>{ put("names",v); show(); }), "C, D, E")]),
        resetRow(a, "שלבים ונקודות", "היסטוריית התשובות נשארת")];
    }
  };

  // קטעים מקובץ. השלבים עצמם בבית של התופים
  function drawPieces(box, bpm){
    const err=el("p",{class:"err",role:"alert"}), file=el("input",{type:"file",accept:".json,application/json",hidden:"","aria-label":"קובץ של קטע"}), again=()=>{ drawPieces(box,bpm); bpm.draw(); };
    file.onchange=async()=>{ const f=file.files[0]; if(!f) return; try{ await Kit.add(f); again(); }catch(e){ err.textContent=`${e.message}. הקטע לא נטען.`; } };
    box.replaceChildren(...Kit.mine.map(p=>row(p.name, twice("למחוק","trash","בטוח? שוב",async()=>{ try{ await Kit.remove(p); again(); }catch(e){ err.textContent="המחיקה לא הצליחה."; } }), "קטע מהטלפון")),
      row("קטע מהטלפון", el("button",{class:"bt raised",onclick:()=>file.click()},"לטעון"), "נשמר רק כאן"), err, file);
  }

  /* ---------- המסך ---------- */
  function draw(){
    const rest=Object.keys(NAMES).filter(a=>a!==here);
    box.replaceChildren(head("הגדרות","x","סגירה",close), el("div",{class:"bd"}, ...shared(), el("p",{class:"gr"},"ב"+NAMES[here]), ...BUILD[here](),
      el("p",{class:"gr"},"בכלים האחרים"), ...rest.map(a=>fold("הגדרות "+NAMES[a], BUILD[a]))));
  }
  async function open(){
    if(!box) document.body.append(box=el("section",{class:"screen over",id:"set",hidden:"","aria-label":"הגדרות"}));
    draw(); box.hidden=false; box.querySelector(".bd").scrollTop=0;
  }
  function close(){ if(!box || box.hidden) return; if(box.contains(document.activeElement)) document.activeElement.blur(); box.hidden=true; host.closed(); }
  Frame.over.push({open:()=>!!box && !box.hidden, close});
  lat.on(()=>{ if(!box || box.hidden) return; const n=[...box.querySelectorAll(".li")]; // אחרי כיול: רק שתי השורות שלו מתעדכנות, והמסך לא קופץ
    const put=(label,t)=>{ const s=n.map(x=>x.firstElementChild).find(x=>x && x.firstChild.textContent===label); if(s) s.lastElementChild.textContent=t; };
    put("כיול",calNote()); put("תיקון הכיול ביד",lat.ms+" אלפיות שנייה"); });
  /* host = {shared()→{vol,hap}, vol(v), hap(v), test(short), quiet(), closed(), after(k), ובביט ובאוזן גם get, set, log, reset} */
  window.Settings = {init(app, h){ here=app; host={vol(){},hap(){},test(){},quiet(){},closed(){},after(){},log(){},...h}; }, open, close};
})();
