"use strict";
/* מפרק את הקוד שמקלידים לפרמטרים. tokens() משותף לכל התחומים; כאן גם המפרק של Hydra. הטקסט לא מגיע ל-eval, ל-Function או ל-Hydra:
   רק מספרים בטווח ושמות מהרשימה יוצאים מכאן, והמנוע בונה מהם את השרשרת בעצמו (engine.js). */

// טווחים לקיר החופשי. בשלבים מותרים רק הערכים של PARAMS[k].opts
const RANGE = {
  freq:{min:0,max:60,step:1}, sync:{min:0,max:1,step:.01}, offset:{min:0,max:4,step:.1},
  sides:{min:3,max:8,step:1,int:true}, scale:{min:1,max:12,step:.5}, rot:{min:0,max:1,step:.05},
  kal:{min:0,max:12,step:1,int:true}, soft:{min:.01,max:1,step:.01}, nspd:{min:0,max:1,step:.05}, ang:{min:0,max:3.2,step:.1}, inv:{min:0,max:1,step:.05}, mod:{min:0,max:1,step:.05}, rgb:{min:0,max:1,step:.05},
};
const inRange=(k,v)=>{ const r=RANGE[k]; return typeof v==="number" && Number.isFinite(v) && v>=r.min && v<=r.max && (!r.int || Number.isInteger(v)); };
const round3=v=>Math.round(v*1000)/1000;

// הארגומנטים של כל פונקציה: {k} = פרמטר, {fix} = מספר קבוע, order = המקום בשרשרת
const FUNCS = {
  osc:     {order:0, args:[{k:"freq"},{k:"sync"},{k:"offset"}]},
  shape:   {order:0, args:[{k:"sides"},{fix:.4},{k:"soft"}]},
  noise:   {order:0, args:[{k:"scale"},{k:"nspd"}]},
  rotate:  {order:1, args:[{k:"ang"},{k:"rot"}]},
  kaleid:  {order:2, args:[{k:"kal"}]},
  color:   {order:3, args:[{k:"rgb"},{k:"rgb"},{k:"rgb"}]},
  invert:  {order:3.5, args:[{k:"inv"}]},
  modulate:{order:4, args:[{noise3:true},{k:"mod"}]},
  out:     {order:5, args:[]},
};

class CodeError extends Error{}
const bad=m=>{ throw new CodeError(m); };

function tokens(text){
  if(text.length>200) bad("הקוד ארוך מדי");
  const re=/\s+|(\d+(?:\.\d+)?|\.\d+)|([A-Za-z]+)|([().,*\[\]])/y, out=[];
  while(re.lastIndex<text.length){
    const at=re.lastIndex, m=re.exec(text);
    if(!m) bad(text[at]==="-"? "בקיר הזה אין מספרים שליליים" : `תו לא מוכר: ${text[at]}`);
    if(m[1]!==undefined) out.push({t:"num", v:round3(Number(m[1]))});
    else if(m[2]!==undefined) out.push({t:"id", v:m[2]});
    else if(m[3]!==undefined) out.push({t:m[3]});
  }
  return out;
}

// מחזיר [{name, args:[מספר או {name,args}]}]
function chain(text){
  const q=tokens(text); let i=0;
  const eat=(t,msg)=>{ const x=q[i]; if(!x||x.t!==t) bad(msg); i++; return x; };
  const call=depth=>{
    const id=eat("id","כאן צריך שם של פונקציה").v;
    if(!Object.hasOwn(FUNCS,id)) bad(`אין פונקציה בשם ${id}`);
    eat("(",`אחרי ${id} צריך (`);
    const args=[];
    if(q[i]&&q[i].t===")"){ i++; return {name:id,args}; }
    for(;;){
      const x=q[i];
      if(x&&x.t==="num"){ args.push(x.v); i++; }
      else if(x&&x.t==="id"&&depth===0) args.push(call(1));
      else bad(`חסר מספר בתוך ${id}`);
      if(q[i]&&q[i].t===","){ i++; continue; }
      eat(")",`חסר ) או פסיק ב-${id}`);
      return {name:id,args};
    }
  };
  if(!q.length) bad("כתוב מקור: osc, shape או noise");
  const list=[call(0)];
  while(i<q.length){ eat(".","בין פונקציות צריך נקודה"); list.push(call(0)); }
  return list;
}

/* text -> {p} או {error}. base = המצב הנוכחי: פרמטרים של מקור אחר נשמרים ממנו. */
function parseWall(text, base){
  try{
    const list=chain(text), src=list[0].name;
    if(FUNCS[src].order!==0) bad("הקוד מתחיל במקור: osc, shape או noise");
    const p={...base, src, ang:0, rot:0, kal:0, tint:"none", inv:0, mod:0};
    let last=-1;
    for(const {name,args} of list){
      const F=FUNCS[name];
      if(F.order<=last) bad(F.order===0? "מקור אחד בלבד, בהתחלה" : "הסדר בקיר הזה: מקור, rotate, kaleid, color, invert, modulate, out");
      last=F.order;
      if(args.length!==F.args.length) bad(`${name} מקבלת ${F.args.length===0? "סוגריים ריקים" : F.args.length+" ערכים"}`);
      const rgb=[];
      F.args.forEach((a,n)=>{
        const v=args[n];
        if(a.noise3){ if(!(v&&v.name==="noise"&&v.args.length===1&&v.args[0]===3)) bad("modulate מקבלת כאן noise(3)"); return; }
        if(typeof v!=="number") bad(`ב-${name} צריך מספר`);
        if("fix" in a){ if(v!==a.fix) bad(`ב-${name} המספר ה-${n+1} קבוע: ${a.fix}`); return; }
        const r=RANGE[a.k];
        if(!inRange(a.k,v)) bad(`ב-${name}: ${r.int?"מספר שלם":"מספר"} בין ${r.min} ל-${r.max}`);
        if(a.k==="rgb") rgb.push(v); else p[a.k]=v;
      });
      if(name==="color") p.tint=Object.keys(TINT).find(t=>TINT[t].every((x,n)=>x===rgb[n])) || rgb;
    }
    if(last!==FUNCS.out.order) bad("חסר .out() בסוף");
    if(src==="shape"&&list.some(f=>f.name==="kaleid")) bad("kaleid לא עובד כאן על shape");
    if(src==="noise"&&list.some(f=>f.name==="modulate")) bad("modulate על noise כבוי בקיר הזה: זה תוקע טלפונים");
    return {p};
  }catch(e){ if(e instanceof CodeError) return {error:e.message}; throw e; }
}
