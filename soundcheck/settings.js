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
  // כפתור שמוחק או מחליף: לחיצה שנייה מאשרת
  function twice(text, ic, ask, go){ const b=el("button",{class:"bt raised"}, pic(ic), el("span",{},text)); let armed=false;
    b.onclick=()=>{ if(!armed){ armed=true; b.classList.add("sure"); b.lastChild.textContent=ask; return; } go(b); };
    b.reset=()=>{ armed=false; b.classList.remove("sure"); b.lastChild.textContent=text; }; return b; }
  const resetRow = (app, a) => row("איפוס ההתקדמות", twice("לאפס","trash","בטוח? שוב",b=>{ a.reset(); b.lastChild.textContent="אופס"; b.disabled=true; }));

  /* ---------- משותף ---------- */
  const calNote = () => !lat.ok? "עוד לא נעשה" : !lat.ts? "מנגנים בלי כיול" : (d=>`נעשה ב-${d.getDate()}.${d.getMonth()+1}. כדאי שוב כשמחליפים אוזניות`)(new Date(lat.ts));
  function shared(){
    const g=host.shared();
    return [el("p",{class:"gr"},"בכל סאונדצ'ק"),
      row("עוצמה", fader("עוצמה",[0,1,.05],g.vol, v=>{ g.vol=v; host.vol(v); SC.set(v,g.hap); }, ()=>host.test(true))),
      row("רטט", toggle("רטט",g.hap, v=>{ g.hap=v; host.hap(v); SC.set(g.vol,v); if(v && navigator.vibrate) navigator.vibrate(15); })),
      link("כיול", ()=>{ host.quiet(); Frame.calibrate(null); }, calNote()),
      fold("תיקון ידני", manual, lat.ms+" אלפיות שנייה"),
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
      const o=Kit.opt, set=k=>v=>Kit.change(()=>{ o[k]=v; }), bpm=tempo({get:Kit.tempo, set:Kit.setTempo, range:Kit.range});
      const demo=toggle("מנגן לבד", o.mode===0, v=>Kit.change(()=>{ o.mode=v? 0 : 1; }));
      const guide=choice("סימון לפני הלחיצה",[["notes","תווים"],["ring","טבעת"],["","בלי"]], o.mode===2? "" : o.guide,
        v=>{ Kit.change(()=>{ if(v) o.guide=v; if(!v) o.mode=2; else if(o.mode===2) o.mode=1; }); demo.setAttribute("aria-checked",String(o.mode===0)); });
      const list=el("div",{id:"steps"}); drawSteps(list, bpm);
      return [list, row("מהירות", bpm), row("סימון", guide, "מה רואים לפני הלחיצה"),
        row("מה שומעים", choice("מה שומעים",[[false,"רק שלי"],[true,"הכול"]], o.backing, set("backing"))),
        row("מנגן לבד", demo, "להקשיב ולראות לפני שמנגנים"),
        row("שם על המקש", choice("שם על המקש",[["","בלי"],["en","English"],["he","עברית"]], o.names, set("names"))),
        row("יד", choice("יד",[["left","שמאל"],["right","ימין"]], o.hand, set("hand"))),
        row("הייהט", choice("הייהט, על איזו אצבע",["אצבע","אמה","קמיצה","זרת"].map((f,i)=>[i+1,f]), o.hat, set("hat"))),
        row("הטלפון", choice("הטלפון",[["landscape","לרוחב"],["portrait","לאורך"]], o.orient, v=>{ set("orient")(v); if(here==="drums") host.after("orient"); }))];
    },
    beat(){
      const a=api("beat"), put=(k,v,logKey,val)=>{ a.set(k,v); if(logKey) a.log(logKey, val===undefined? v : val); a.after(k); };
      const TAP=[["off","כבוי"],["soft","רך"],["beat","כמו הביט"]], SND=[["click","קליק"],["wood","עץ"],["kick","קיק"],["hat","הייהט"]];
      return [row("צליל בלחיצה", choice("צליל בלחיצה",TAP, a.get("tapSnd")===true? ((a.get("tapStyle")||"soft")==="soft"? "soft" : "beat") : "off",
          v=>{ if(v!=="off") a.set("tapStyle",v); put("tapSnd", v!=="off", "tap", v); }), "נשמע קצת אחרי האצבע"),
        row("צליל הביט", choice("צליל הביט",SND, oneOf(a.get("sound"),SND), v=>put("sound",v,"snd"))),
        row("טבעת מקדימה", toggle("טבעת מקדימה", a.get("cue")!==false, v=>put("cue",v,"cue")), "נסגרת על המשטח ברגע הלחיצה"),
        row("מצב מדויק", toggle("מצב מדויק", a.get("strict")===true, v=>put("strict",v,"strict")), "מושלם רק עד 35 אלפיות שנייה"),
        row("הוראות קוליות", toggle("הוראות קוליות", a.get("voiceOn")===true, v=>put("voiceOn",v,"voice")), a.voiceNote? a.voiceNote() || null : null),
        resetRow("beat",a)];
    },
    ear(){
      const a=api("ear"), put=(k,v)=>{ a.set(k,v); a.after(k); }, ADV=[["auto","ממשיך"],["slow","לאט"],["tap","מחכה"]];
      return [row("אחרי תשובה", choice("אחרי תשובה נכונה",ADV, oneOf(a.get("adv"),ADV), v=>put("adv",v)), "הבא זמין תמיד"),
        row("שמות על הקלידים", toggle("שמות על הקלידים", a.get("names")!==false, v=>put("names",v))),
        resetRow("ear",a)];
    }
  };

  // רשימת השלבים של התופים: זמנית כאן, עד שיהיה להם מסך בית
  function drawSteps(box, bpm){
    const err=el("p",{class:"err",role:"alert"}), file=el("input",{type:"file",accept:".json,application/json",hidden:"","aria-label":"קובץ של קטע"}), again=()=>drawSteps(box,bpm);
    const step=(id,n)=>{ const f=Kit.find(id), t=Kit.top(id); return el("button",{class:"li lv","data-id":id,"aria-pressed":String(Kit.now().id===id),
      onclick:()=>{ Kit.pick(id); box.querySelectorAll(".lv").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.id===id))); bpm.draw(); }},
      el("span",{},`${n+1} ${f.step.name}`, f.step.desc? el("small",{},f.step.desc) : null), t? el("span",{}, t.pct+"%", el("small",{dir:"ltr"},t.bpm+" BPM")) : null); };
    file.onchange=async()=>{ const f=file.files[0]; if(!f) return;
      try{ await Kit.add(f); again(); bpm.draw(); box.querySelector('.lv[aria-pressed="true"]').scrollIntoView({block:"center"}); }catch(e){ err.textContent=`${e.message}. הקטע לא נטען.`; } };
    box.replaceChildren(el("p",{class:"gr"},"מה מנגנים, והשיא"), ...Lines.COURSE.map(step),
      ...Kit.mine.flatMap(p=>[row(p.name, twice("למחוק","trash","בטוח? שוב",async()=>{ try{ await Kit.remove(p); again(); bpm.draw(); }catch(e){ err.textContent="המחיקה לא הצליחה."; } })), ...p.steps.map((s,i)=>step(p.id+"."+s.id,i))]),
      row("קטע מקובץ", el("button",{class:"bt raised",onclick:()=>file.click()},"לטעון"), "נשמר רק בטלפון הזה"), err, file);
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
    put("כיול",calNote()); put("תיקון ידני",lat.ms+" אלפיות שנייה"); });
  /* host = {shared()→{vol,hap}, vol(v), hap(v), test(short), quiet(), closed(), after(k), ובביט ובאוזן גם get, set, log, reset} */
  window.Settings = {init(app, h){ here=app; host={vol(){},hap(){},test(){},quiet(){},closed(){},after(){},log(){},...h}; }, open, close};
})();
