/* סאונדצ'ק, ליינים (29.12): מה מנגנים ואיך שופטים. בלי מסך ובלי סאונד, ולכן נבדק גם ב-node.

   קטע = {id, name, bpm, beats, roles, events, steps, fold}
     roles:  [{id, name, voice, n}]      תפקיד: תוף, תו או אקורד. voice = איך הוא נשמע (voices.js) ואיך הוא מצויר (icons.js). n = תו ברירת מחדל (MIDI), או מערך = אקורד
                                          the = השם עם ה"א הידיעה, לכפתור "רק ההייהט" (רשות)
     events: [{t, r, n, d}]              t = זמן בפעמות מתחילת הקטע, r = תפקיד, n = תו (רשות), d = אורך בפעמות (רשות)
     steps:  [{id, name, desc, play:[r...], hear:[r...], cue}]   רשות. תמיד אותו קטע, ורק מה שלוחצים נוסף בהדרגה. desc = הסבר קצר.
                                          cue = אחרי כמה פעמות הסימון נעלם ונשארת האוזן (בלי cue הוא נשאר). hear = מה הטלפון מנגן לבד (רשות)
     fold:   {תפקיד: תפקיד}              רשות. מי מצטרף למי כשיש יותר תפקידים ממקשים

   אותו מבנה בדיוק בקובץ שנטען לטלפון (JSON). סדר התפקידים = סדר האצבעות, מהאצבע המורה אל הזרת. */
(function(root){
  "use strict";
  const LIMIT = {roles:8, events:4000, beats:1024, name:40, text:400000};
  const VOICES = ["kick","snare","clap","hat","openhat","tom","cym","bass","piano","guitar"];
  const isObj = x => !!x && typeof x==="object" && !Array.isArray(x);
  const num = (x,lo,hi) => typeof x==="number" && Number.isFinite(x) && x>=lo && x<=hi;

  /* ---------- הקטעים המוכנים: טראנס ---------- */
  // כל תו במחרוזת = חלק 16. x = מכה. מחרוזת אחת לכל התיבות, או רשימה של תיבות
  function write(bars, parts){
    const events=[];
    for(const [r,pat,notes,d] of parts) for(let b=0;b<bars;b++){
      const p=Array.isArray(pat)? pat[b%pat.length] : pat, n=notes && notes[b%notes.length];
      for(let i=0;i<16;i++) if(p[i]==="x") events.push({t:b*4+i/4, r, ...(n? {n:Array.isArray(n)? n[i>>2] : n} : {}), ...(d? {d} : {})});
    }
    return events.sort((a,b)=>a.t-b.t);
  }
  const KICK={id:"kick",name:"קיק",the:"הקיק",voice:"kick"}, HAT={id:"hat",name:"הייהט",the:"ההייהט",voice:"openhat"}, CLAP={id:"clap",name:"קלאפ",the:"הקלאפ",voice:"clap"}, BASS={id:"bass",name:"בס",the:"הבס",voice:"bass",n:45};
  const FLOOR="x...x...x...x...", OFF="..x...x...x...x.", BACK="....x.......x...", ROLL=".xxx.xxx.xxx.xxx";
  const A=45, F=41, G=43, E=52;
  // הבס בקמיצה והקלאפ בזרת: הבס הוא הצליל הצפוף, והזרת חלשה. לאורך יש שלושה מקשים, והקלאפ מצטרף לקיק כי הוא תמיד נופל עליו
  const PIECES = [
    {id:"t1", name:"טראנס", bpm:138, beats:32, roles:[KICK,HAT,BASS,CLAP], fold:{clap:"kick"},
      events:write(8,[["kick",FLOOR],["hat",OFF],["clap",BACK],["bass",ROLL,[A,A,F,G],.2]]),
      steps:[{id:"kick",name:"פור און דה פלור",desc:"קיק על כל פעמה",play:["kick"]}, {id:"hat1",name:"הייהט לבד",desc:"רק ההייהט. הקיק מנגן לבד",play:["hat"],hear:["kick"]}, {id:"hat",name:"אוף-ביט",desc:"הייהט בין הקיקים",play:["kick","hat"]},
             {id:"clap",name:"בקביט",desc:"קלאפ על 2 ו-4",play:["kick","hat","clap"]}, {id:"roll1",name:"רולינג בס לבד",desc:"רק הבס, בשתי אצבעות לסירוגין. הקיק מנגן לבד",play:["bass"],hear:["kick"]}, {id:"roll",name:"רולינג בס",desc:"שלושה תווי בס אחרי כל קיק",play:["kick","bass"],cue:8},
             {id:"all",name:"גרוב מלא",desc:"קיק, הייהט, בס וקלאפ יחד",play:["kick","hat","bass","clap"],cue:8}]},
    {id:"t2", name:"טראנס, בס בין הקיקים", bpm:136, beats:32, roles:[KICK,HAT,BASS,CLAP], fold:{clap:"kick"},
      events:write(8,[["kick",FLOOR],["hat","..x...x...x...xx"],["clap",BACK],["bass",OFF,[A,A,F,G],.4]]),
      steps:[{id:"bass1",name:"בס לבד",desc:"רק הבס. הקיק מנגן לבד",play:["bass"],hear:["kick"]}, {id:"off",name:"בס אוף-ביט",desc:"תו בס אחד בין הקיקים",play:["kick","bass"]}]},
    // כאן מקש הוא תו ולא תוף: שני מקשים, שני תווים של אותו בס
    {id:"t3", name:"טראנס, שני תווי בס", bpm:134, beats:32, roles:[KICK,{id:"low",name:"בס נמוך, A",the:"הבס הנמוך",voice:"bass",n:A},{id:"high",name:"בס גבוה, E",the:"הבס הגבוה",voice:"bass",n:E},CLAP], fold:{clap:"kick"},
      events:write(8,[["kick",FLOOR],["clap",BACK],["low",["..x...x.......x.","..x...x...x.....","..x.......x.....","..x...x...x.....",],null,.4],["high",["..........x.....","..............x.","......x.......x.","..............x."],null,.4]]),
      steps:[{id:"low1",name:"בס נמוך לבד",desc:"רק הבס הנמוך. הקיק מנגן לבד",play:["low"],hear:["kick"]}, {id:"high1",name:"בס גבוה לבד",desc:"רק הבס הגבוה. הקיק והבס הנמוך מנגנים לבד",play:["high"],hear:["kick","low"]}, {id:"two",name:"בסליין",desc:"כל מקש הוא תו: בס נמוך ובס גבוה",play:["kick","low","high"],cue:16}]}
  ];
  /* פרק 1 (אוריה, 31.12): רק אצבע ואמה, הייהט על האצבע וקיק על האמה, ודבר חדש אחד בכל שלב. לכל שלב תבנית משלו, ולכן כל שלב הוא קטע קטן.
     pair = הקטע לשתי אצבעות: ביד אחת שני מקשים, ובשתי ידיים אותו זוג בכל יד, והידיים מתחלפות בכל תיבה */
  const ONE="x.......x.......", EIGHT="x.x.x.x.x.x.x.x.";
  const two=(id,name,desc,play,hat,kick,more={})=>({id, name:"שתי אצבעות", bpm:100, beats:8, pair:true, roles:[HAT,KICK], fold:{}, events:write(more.beats? more.beats/4 : 2,[...(hat? [["hat",hat]] : []),...(kick? [["kick",kick]] : [])]), ...more, steps:[{id:"a",name,desc,play,...(kick && !play.includes("kick")? {hear:["kick"]} : {})}]});
  const FILL_H="x.x...x.x...x...", FILL_K="....x.....x...x.", T=x=>[x,x,x];
  PIECES.push(
    two("f1","הייהט לאט","הייהט על 1 ו-3, באצבע המורה",["hat"],ONE),
    two("f2","הייהט על כל פעמה","אותה אצבע, פי שניים לחיצות",["hat"],FLOOR),
    two("f3","הייהט בין הפעמות","הייהט בין הקיקים. הקיק מנגן לבד",["hat"],OFF,FLOOR),
    two("f4","קיק","קיק על כל פעמה, באמה",["kick"],null,FLOOR),
    two("f5","לסירוגין, לאט","קיק על 1 ו-3, הייהט על 2 ו-4",["hat","kick"],BACK,ONE),
    two("f6","לסירוגין, מהר יותר","קיק על הפעמה, הייהט ביניהן",["hat","kick"],OFF,FLOOR),
    two("f7","יחד","שתי האצבעות יחד, על כל פעמה",["hat","kick"],FLOOR,FLOOR),
    two("f8","הייהט רץ","הייהט כל חצי פעמה, והקיק מצטרף על 1 ו-3",["hat","kick"],EIGHT,ONE),
    two("f9","מילוי","תיבה אחת: הייהט הייהט קיק, הייהט הייהט קיק, הייהט קיק",["hat","kick"],FILL_H,FILL_K),
    two("f10","גרוב ומילוי","שלוש תיבות של הייהט וקיק, ואז המילוי",["hat","kick"],[...T(EIGHT),FILL_H],[...T(ONE),FILL_K],{beats:16}));
  // לחיצות בתיבה: 2, 4, 4, 4, 4, 8, 8, 10, 8, ובסוף 10 ו-8. עד 1.1 היה בין 7 ל-8 פי שלושה (הקלולס), ולכן ב-7 לוחצים על כל פעמה וב-8 הקיק רק על 1 ו-3
  // news = מה חדש בשלב, עד 6 מילים. מופיע לפני הספירה (drums.js)
  ["hat with the index finger","twice as many taps","tap between the kicks","kick with the middle finger","one finger, then the other","turns, twice as fast","both fingers together","hat twice as fast","hat, hat, kick","a fill at the end"].forEach((t,i)=>{ PIECES.find(p=>p.id==="f"+(i+1)).steps[0].news=t; });
  const FIRST=["f1.a","f2.a","f3.a","f4.a","f5.a","f6.a","f7.a","f8.a","f9.a","f10.a"];
  // הסדר של השלבים, מהקל לקשה. כל אצבע חדשה מתחילה לבד, ואז מצטרפת (אוריה, 31.12). עד 12: יותר מזה לא נכנס לתקליט
  const COURSE = ["t1.kick","t1.hat1","t1.hat","t1.clap","t2.bass1","t2.off","t1.roll1","t1.roll","t1.all","t3.low1","t3.high1","t3.two"];
  // הפרקים של התופים, לפי הסדר. "course" הוא הפרק שהיה כאן תמיד: המזהים שלו והשיאים לא השתנו
  const CHAPTERS = [{id:"first", name:"שתי אצבעות", list:FIRST}, {id:"course", name:"טראנס", list:COURSE}];

  /* ---------- קטע מקובץ ---------- */
  // מחזיר קטע נקי, או זורק שגיאה בעברית. שום טקסט מהקובץ לא נכנס למסך כ-HTML, ושדות לא מוכרים נזרקים
  function parse(text){
    if(typeof text!=="string" || text.length>LIMIT.text) throw new Error("הקובץ גדול מדי");
    let o; try{ o=JSON.parse(text.replace(/^\uFEFF/,"")); }catch(e){ throw new Error("זה לא קובץ של קטע"); }
    return check(o);
  }
  function check(o){
    if(!isObj(o) || !Array.isArray(o.roles) || !Array.isArray(o.events)) throw new Error("זה לא קובץ של קטע");
    const str = (s,def) => typeof s==="string" && s.trim()? s.trim().slice(0,LIMIT.name) : def;
    const note = n => num(n,12,108)? n : Array.isArray(n) && n.length && n.length<=8 && n.every(x=>num(x,12,108))? n.slice() : undefined;
    if(!num(o.bpm,30,300)) throw new Error("חסר קצב (bpm) בין 30 ל-300");
    if(!o.roles.length || o.roles.length>LIMIT.roles) throw new Error(`צריך בין תפקיד אחד ל-${LIMIT.roles}`);
    const ids=new Set(), roles=o.roles.map((r,i)=>{
      if(!isObj(r) || typeof r.id!=="string" || !/^[a-z0-9_-]{1,16}$/i.test(r.id) || ids.has(r.id)) throw new Error(`תפקיד ${i+1}: שם פנימי חסר או כפול`);
      ids.add(r.id); const n=note(r.n);
      return {id:r.id, name:str(r.name,r.id), voice:VOICES.includes(r.voice)? r.voice : VOICES.includes(r.id)? r.id : "piano", ...(n!==undefined? {n} : {})};
    });
    if(!o.events.length || o.events.length>LIMIT.events) throw new Error(`צריך בין מכה אחת ל-${LIMIT.events}`);
    const events=o.events.map((e,i)=>{
      const [t,r,n,d] = Array.isArray(e)? e : isObj(e)? [e.t,e.r,e.n,e.d] : [];
      if(!num(t,0,LIMIT.beats) || !ids.has(r)) throw new Error(`מכה ${i+1}: זמן או תפקיד לא תקינים`);
      const nn=note(n); return {t, r, ...(nn!==undefined? {n:nn} : {}), ...(num(d,.02,64)? {d} : {})};
    }).sort((a,b)=>a.t-b.t);
    const last=events[events.length-1].t, beats=num(o.beats,1,LIMIT.beats) && o.beats>last? o.beats : Math.ceil((last+.01)/4)*4;
    const fold={}; if(isObj(o.fold)) for(const [k,v] of Object.entries(o.fold)) if(ids.has(k) && ids.has(v) && k!==v) fold[k]=v;
    const steps=[]; if(Array.isArray(o.steps)) for(const s of o.steps.slice(0,12)){
      const play=isObj(s) && Array.isArray(s.play)? [...new Set(s.play.filter(r=>ids.has(r)))] : [];
      if(play.length) steps.push({id:"s"+(steps.length+1), name:str(s.name, play.map(r=>roles.find(x=>x.id===r).name).join(", ")), desc:str(s.desc,""), play, ...(num(s.cue,1,LIMIT.beats)? {cue:s.cue} : {})});
    }
    return {name:str(o.name,"קטע בלי שם"), bpm:o.bpm, beats, roles, events, fold, steps:steps.length? steps : autoSteps(roles)};
  }
  // בלי steps בקובץ: כל שלב מוסיף תפקיד אחד
  function autoSteps(roles){
    return roles.map((r,i)=>({id:"s"+(i+1), name:i && i===roles.length-1? "הכול יחד" : roles.slice(0,i+1).map(x=>x.name).join(", "), play:roles.slice(0,i+1).map(x=>x.id)}));
  }

  /* ---------- מקשים ---------- */
  // כל מקש = תפקיד אחד או יותר. hat = על איזו אצבע ההייהט (1 עד 4)
  const PAIR = piece => piece.roles.map(r=>[r.id]);
  function keysOf(piece, max, hat){
    if(piece.pair) return PAIR(piece);
    let ids=piece.roles.map(r=>r.id);
    if(hat && ids.includes("hat")){ ids=ids.filter(x=>x!=="hat"); ids.splice(Math.min(hat-1,ids.length),0,"hat"); }
    const keys=ids.map(id=>[id]);
    for(const [from,to] of Object.entries(piece.fold||{})){
      if(keys.length<=max) break;
      const i=keys.findIndex(k=>k.includes(from)), j=keys.findIndex(k=>k.includes(to));
      if(i>=0 && j>=0 && i!==j){ keys[j].push(...keys[i]); keys.splice(i,1); }
    }
    while(keys.length>max){ const k=keys.pop(); keys[keys.length-1].push(...k); }
    return keys;
  }

  // כמה פעמים לוחצים על המקש בכל הקטע. מכות שנופלות יחד = לחיצה אחת
  const presses = (piece, ids) => new Set(piece.events.filter(e=>ids.includes(e.r)).map(e=>Math.round(e.t*100))).size;
  /* חלוקת אצבעות לפי הליין (אוריה, 30.12). נקבעת לקטע שלם ולא לשלב, כדי שהיד לא תלמד מחדש בכל שלב.
     1. התפקיד הצפוף ביותר על האצבע המורה.
     2. מעל FAST לחיצות בשנייה (בתוך פעמה אחת, במהירות המקורית) הוא מקבל שתי אצבעות לסירוגין. פסנתרנים מגיעים ל-6 עד 7.8 בשנייה באצבע אחת (Scientific Reports 2015, srep15750), ורולינג בס ב-138 הוא 6.9 בפעמה ו-9.2 בין מכה למכה.
        רק אם יש מקש פנוי: בלי זה, או אחרי שמחברים תפקידים לפי fold של הקטע.
     3. הקמיצה והזרת לא לוחצות יחד. ואם אפשר לבחור, הנדיר ביותר על הזרת.
     מחזיר מקשים מהאצבע המורה אל הזרת. תפקיד שמופיע בשני מקשים = לסירוגין (ראה alternate) */
  const FAST=5;
  function peak(piece, ids){ const ts=[...new Set(piece.events.filter(e=>ids.includes(e.r)).map(e=>Math.round(e.t*100)/100))].sort((a,b)=>a-b); let m=0; for(let i=0,j=0;i<ts.length;i++){ while(ts[i]-ts[j]>=1-1e-6) j++; m=Math.max(m,i-j+1); } return m*piece.bpm/60; }
  function together(piece, a, b){ const A=new Set(piece.events.filter(e=>a.includes(e.r)).map(e=>Math.round(e.t*100))); return new Set(piece.events.filter(e=>b.includes(e.r)).map(e=>Math.round(e.t*100)).filter(t=>A.has(t))).size; }
  const perms = a => a.length<2? [a] : a.flatMap((x,i)=>perms([...a.slice(0,i),...a.slice(i+1)]).map(p=>[x,...p]));
  function split(piece, max){ // המקשים לפי צפיפות, והצפוף פעמיים אם הוא מהיר מדי ויש מקום
    const dense=keys=>keys.map((k,i)=>[k,presses(piece,k),i]).sort((a,b)=>b[1]-a[1] || a[2]-b[2]).map(x=>x[0]), full=dense(keysOf(piece,max));
    if(peak(piece,full[0])<=FAST) return full;
    const tight=dense(keysOf(piece,max-1)), roomy=piece.roles.length<max || Object.keys(piece.fold||{}).length>=piece.roles.length-(max-1); // לא מחברים תפקידים שהקטע לא אמר שמתחברים
    return roomy && tight[0].length===1? [tight[0], ...tight] : full;
  }
  function fingersOf(piece, max){
    if(piece.pair) return PAIR(piece);
    const all=split(piece,max), n=all[1]===all[0]? 2 : 1, rest=all.slice(n); let best=rest, low=Infinity;
    for(const p of perms(rest)){ const k=[...all.slice(0,n),...p]; let c=k.length>3? together(piece,k[2],k[3])*1000 : 0; k.forEach((x,i)=>c+=presses(piece,x)*i*.01); if(c<low-1e-9){ low=c; best=p; } }
    return [...all.slice(0,n),...best];
  }
  // שתי ידיים: שתי אצבעות מכל יד. הסדר: אצבע שמאל, אצבע ימין, אמה ימין, אמה שמאל. הצפוף לאצבע של יד אחת והשני לאצבע של היד השנייה, או הצפוף לשתי האצבעות המורות לסירוגין כשהוא מהיר מדי.
  // השלישי ליד של השני, והרביעי ליד של הצפוף, כדי שהעומס יתחלק בין הידיים
  const handsOf = piece => piece.pair? PAIR(piece).flatMap(k=>[k,k]) : split(piece,4);
  // לאיזה מקש הולכת כל מכה. תפקיד בשני מקשים: לסירוגין, ואחרי הפסקה מתחילים שוב מהראשון
  function alternate(piece, keys){
    const own=new Map(); if(piece.pair && keys.length===4){ for(const e of piece.events){ const side=Math.floor(e.t/4+1e-9)%2? [1,2] : [0,3]; own.set(e, side.find(i=>keys[i].includes(e.r))); } return own; }
    for(const role of piece.roles){ const at=keys.flatMap((k,i)=>k.includes(role.id)? [i] : []), ev=piece.events.filter(e=>e.r===role.id); let gap=Infinity; for(let i=1;i<ev.length;i++) if(ev[i].t>ev[i-1].t) gap=Math.min(gap,ev[i].t-ev[i-1].t);
      let n=0; ev.forEach((e,i)=>{ if(i && e.t-ev[i-1].t>gap*1.5) n=0; own.set(e, at[n%at.length]); if(!ev[i+1] || ev[i+1].t>e.t) n++; }); }
    return own;
  }

  /* ---------- סיבוב ---------- */
  const OK=.045, WIDE=.14; // עד 45ms = בזמן. חלון הפגיעה: 140ms, וצר יותר כשהמכות באותו מקש צפופות
  // מכות שנופלות יחד על אותו מקש הן לחיצה אחת. sec = שניות לפעמה, reps = כמה פעמים הקטע חוזר
  // המקום של כל מכה נשמר בפעמות (b), והזמן שלה (t) מחושב ממפת המהירויות segs = [{b, t, sec}]. לכן גם אחרי הרבה שינויי מהירות אין סחיפה
  function makeRun(piece, play, keys, sec, reps){
    const targets=[], by=new Map(), own=alternate(piece,keys);
    for(let l=0;l<reps;l++) for(const e of piece.events){
      if(!play.includes(e.r)) continue;
      const key=own.get(e), b=l*piece.beats+e.t, t=b*sec, id=key+"|"+Math.round(b*100);
      const same=by.get(id); if(same){ if(!same.roles.includes(e.r)) same.roles.push(e.r); continue; }
      const g={b, t, key, roles:[e.r], off:null}; by.set(id,g); targets.push(g);
    }
    targets.sort((a,b)=>a.t-b.t);
    // gapB: המרווח הקטן ביותר בין מכות על אותו מקש, בפעמות. ממנו חלון הפגיעה של כל מכה, לפי המהירות שלה
    const gapB=keys.map((_,k)=>{ const bs=targets.filter(x=>x.key===k).map(x=>x.b); let m=Infinity; for(let i=1;i<bs.length;i++) m=Math.min(m,bs[i]-bs[i-1]); return m; });
    const pairB={}; for(const k of keys){ const ids=k.join(), bs=targets.filter(x=>keys[x.key].join()===ids).map(x=>x.b); let m=Infinity; for(let i=1;i<bs.length;i++) m=Math.min(m,bs[i]-bs[i-1]); pairB[ids]=m; } // אותו דבר, לשתי האצבעות של אותו צליל יחד
    const run={targets, extras:[], gapB, pairB, beats:reps*piece.beats, end:reps*piece.beats*sec, segs:[{b:0,t:0,sec}], play, keys};
    targets.forEach(g=>{ g.win=Math.min(WIDE,gapB[g.key]*sec/2); }); return run;
  }
  const segOf = (run, ok) => { let s=run.segs[0]; for(const x of run.segs) if(ok(x)) s=x; return s; };
  const timeAt = (run, b) => { const s=segOf(run, x=>x.b<=b+1e-9); return s.t+(b-s.b)*s.sec; };
  const secAt = (run, b) => segOf(run, x=>x.b<=b+1e-9).sec;
  const beatAt = (run, t) => { const s=segOf(run, x=>x.t<=t+1e-9); return s.b+(t-s.t)/s.sec; };
  // מהירות חדשה מתחילת התיבה הראשונה שאחרי הזמן after. מחזיר את הפעמה שבה היא מתחילה, או null אם הסיבוב נגמר קודם
  const BAR=4;
  function retime(run, after, sec){
    const last=run.segs[run.segs.length-1], k=Math.max(0,Math.ceil((after-last.t)/(BAR*last.sec)-1e-9)), b=last.b+k*BAR;
    if(b>=run.beats) return null;
    return retimeAt(run, b, sec);
  }
  // מהירות חדשה מפעמה מסוימת. מה שנקבע ממנה והלאה מתבטל
  function retimeAt(run, b, sec){
    const t=timeAt(run,b); while(run.segs.length && run.segs[run.segs.length-1].b>=b-1e-9) run.segs.pop();
    const prev=run.segs[run.segs.length-1]; if(!prev || prev.sec!==sec) run.segs.push({b,t,sec});
    for(const g of run.targets) if(g.b>=b-1e-9){ g.t=timeAt(run,g.b); g.win=Math.min(WIDE,run.gapB[g.key]*sec/2); }
    run.end=timeAt(run,run.beats); return b;
  }
  // חזרה אחרי הקפאה: מתחילת התיבה שבה עצרו (ולא לפני floor). מה שנוגן מאותה תיבה נמחק ומנגנים אותו שוב, ולכן הקפאה לא נספרת כהחמצות. מחזיר את הפעמה
  function rewind(run, t, floor){
    const b=Math.min(run.beats-BAR, Math.max(floor||0, Math.floor(beatAt(run,t)/BAR+1e-6)*BAR)), at=timeAt(run,b);
    for(const g of run.targets) if(g.b>=b-1e-9){ g.off=null; delete g.via; }
    run.extras=run.extras.filter(x=>x.t<at-1e-6); return b;
  }
  /* לחיצה: מחזיר את המכה שנפגעה, או null. ההשוואה לפי המכה הקרובה, ורק אם עוד לא נלחצה.
     צליל על שתי אצבעות לסירוגין: גם האצבע השנייה מתקבלת (אוריה, 30.12), עד חצי מהמרחק בין מכות של הצליל, ונרשם באיזה מקש לחצו (via). רחוק מזה: רק המכות של המקש עצמו */
  function nearest(run, t, ok){ let best=null, bd=Infinity; for(const g of run.targets){ const w=ok(g); if(w && g.off===null){ const d=Math.abs(t-g.t); if(d<=w && d<=bd){ bd=d; best=g; } } if(g.t>t+WIDE) break; } return best; }
  function tap(run, key, t){
    const ids=run.keys[key].join(), two=run.keys.some((k,i)=>i!==key && k.join()===ids);
    const best=(two && nearest(run,t,g=>run.keys[g.key].join()===ids && Math.min(g.win, run.pairB[ids]*secAt(run,g.b)/2))) || nearest(run,t,g=>g.key===key && g.win);
    if(best){ best.off=t-best.t; if(best.key!==key) best.via=key; return best; }
    run.extras.push({key, t}); return null;
  }
  /* הסימון חוזר כשמאבדים את הקצב (אוריה, 31.12). רק אחרי שהתחיל לדהות (4 פעמות לפני run.cue).
     בתיבה האחרונה יותר מ-30% החמצות ולחיצות מיותרות, ולפחות 3 מכות: הסימון חוזר מלא לשתי תיבות, ודוהה שוב. מחזיר true כשחזר */
  const LOST=.3;
  function recue(run, t){
    if(!Number.isFinite(run.cue)) return false;
    const b=beatAt(run,t); if(b<run.cue-BAR || b>=run.beats) return false;
    const to=t-WIDE, from=to-BAR*secAt(run,b), mine=run.targets.filter(g=>g.t>from && g.t<=to); if(mine.length<3) return false;
    const bad=mine.filter(g=>g.off===null).length+run.extras.filter(x=>x.t>from && x.t<=to).length;
    if(bad/mine.length<=LOST) return false;
    run.cue=Math.floor(b/BAR+1e-6)*BAR+3*BAR; run.recued=(run.recued||0)+1; return true;
  }
  const mean = a => a.reduce((x,y)=>x+y,0)/a.length;
  // הסיכום. until = עד איפה שיחקו (אם עצרו באמצע)
  function summary(run, until=Infinity){
    const seen=run.targets.filter(g=>g.t<=until-WIDE || g.off!==null), hits=seen.filter(g=>g.off!==null), offs=hits.map(g=>g.off);
    const roles=run.play.map(r=>{ const mine=seen.filter(g=>g.roles.includes(r)), h=mine.filter(g=>g.off!==null).map(g=>g.off);
      return {r, n:mine.length, hit:h.length, early:h.filter(x=>x<-OK).length, late:h.filter(x=>x>OK).length, mean:h.length? mean(h) : 0, offs:h}; }).filter(x=>x.n);
    // ציון לכל מקש: פגיעות מתוך המכות שלו ועוד הלחיצות המיותרות עליו, כמו הציון הכללי
    const keys=run.keys.map((_,k)=>{ const mine=seen.filter(g=>g.key===k), h=mine.filter(g=>g.off!==null).map(g=>g.off), ex=run.extras.filter(x=>x.key===k).length;
      return {key:k, n:mine.length, hit:h.length, early:h.filter(x=>x<-OK).length, late:h.filter(x=>x>OK).length, extras:ex, acc:mine.length? h.length/(mine.length+ex) : 0}; }).filter(x=>x.n);
    // לחיצה על מקש אחד ברגע של מכה שהוחמצה במקש אחר = בלבול בין צלילים
    const mix={}, free=run.extras.slice();
    for(const g of seen){ if(g.off!==null) continue; const i=free.findIndex(x=>x.key!==g.key && !g.roles.some(r=>run.keys[x.key].includes(r)) && Math.abs(x.t-g.t)<=WIDE); if(i<0) continue;
      const k=g.roles[0]+">"+free[i].key; mix[k]=(mix[k]||0)+1; free.splice(i,1); }
    const m=offs.length? mean(offs) : 0, sd=offs.length>1? Math.sqrt(offs.reduce((a,x)=>a+(x-m)**2,0)/(offs.length-1)) : 0;
    const weak=roles.length>1? roles.slice().sort((a,b)=>(b.n-b.hit)-(a.n-a.hit) || (b.early+b.late)/b.n-(a.early+a.late)/a.n)[0] : null;
    return {n:seen.length, hit:hits.length, extras:run.extras.length, swap:hits.filter(g=>g.via!==undefined).length, acc:seen.length? hits.length/(seen.length+run.extras.length) : 0, mean:m, sd, roles, keys,
      weak:weak && (weak.hit<weak.n || weak.early+weak.late>weak.n/4)? weak.r : null, mix:Object.entries(mix).map(([k,c])=>({r:k.split(">")[0], key:+k.split(">")[1], c})).sort((a,b)=>b.c-a.c)};
  }

  /* ---------- כיול ---------- */
  // הפרש קבוע בין הצליל ללחיצה. לוקחים 8 לחיצות אחרונות, ורק אם הן יציבות. מחזיר שניות, או null
  function steady(offs, need=8, spread=.055){
    if(offs.length<need) return null;
    const a=offs.slice(-need).sort((x,y)=>x-y), med=(a[need/2-1]+a[need/2])/2, mad=a.map(x=>Math.abs(x-med)).sort((x,y)=>x-y)[Math.floor(need*.75)-1];
    return mad<=spread? med : null;
  }

  root.Lines = {PIECES, COURSE, CHAPTERS, VOICES, OK, WIDE, parse, check, keysOf, handsOf, fingersOf, peak, together, presses, makeRun, retime, retimeAt, rewind, timeAt, secAt, beatAt, tap, recue, summary, steady};
})(typeof window==="undefined"? globalThis : window);
