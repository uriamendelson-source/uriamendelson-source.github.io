"use strict";
/* ============================================================================
   ממשק של תחום. המסך (app.js, board.js, editor.js) מכיר רק אותו, ולכן תחום חדש = קובץ domain-*.js אחד,
   canvas משלו ב-index.html אם צריך, והוספה ל-DOMAINS. לא משנים את המסך.

     id, name, icon (SVG path)
     params {k:{en, he, opts:[{v,n,h?,c?}], more?, choice?, swatch?, values?}}   keys (סדר)   def   range {k:{min,max,step}}
     still?(p)              תמונה שלא פותחים בה שלב, כי שום דבר לא זז בה (start.js)
     levels [{key, name, open, t, tip, bpm, choices?, more?}]
     prepare(L)             ממלא t/open/tip לשלב מחולל
     relevant(k,p)          האם לפרמטר יש השפעה במצב p (גם הבדיקה: רק פרמטרים רלוונטיים במטרה נבדקים)
     shortName(k)
     toCode(p), parse(text, base) -> {p} או {error}, codeKeys [[תווית, מה נכנס]], multiline
     sanitize(o)            מה שנקרא מהאחסון -> רק ערכים חוקיים
     start()                מכין את התמונה (canvas), show(on), draw(p) כשהמצב משתנה, frame(p, dt) בכל פריים, resize()
     explain(p, open, free) HTML של "מה יש בקוד"
     news(L, seen)          {id, html} של דבר חדש שעוד לא פגשת, או null
     music {bpm, train}
   ============================================================================ */
const HYDRA_DOMAIN = {
  id:"hydra", name:"Hydra", icon:'<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/>',
  chapters:[["osc",4],["Shape & Color",8],["Motion & Invert",9],["Practice A",12],["Practice B",11]], // [שם, כמה שלבים]
  params:PARAMS, keys:WALL_KEYS, def:WALL_DEF, range:RANGE, levels:LEVELS, music:{bpm:128, train:false},
  prepare(L){ if(L.gen) genTarget(L); },
  keysFor(G){ return this.codeKeys.filter(k=>k[0]!=="invert" || G.mode==="free" || G.L.open.includes("inv") || !!G.target.inv); }, // מקש invert רק כשצריך, כדי לא להוסיף שורה
  relevant:wallRelevant, shortName,
  toCode:wallCode, parse:parseWall, multiline:false,
  codeKeys:[["osc","osc("],["shape","shape("],["noise","noise("],["out",".out()"],["rotate",".rotate("],["kaleid",".kaleid("],["color",".color("],["invert",".invert("],["modulate",".modulate(noise(3), "]],
  sanitize(o){
    const p={...WALL_DEF};
    WALL_KEYS.forEach(k=>{ const v=o[k];
      if(PARAMS[k].opts.some(x=>x.v===v) || (RANGE[k]&&inRange(k,v)) || (k==="tint"&&Array.isArray(v)&&v.length===3&&v.every(x=>inRange("rgb",x)))) p[k]=v; });
    return p;
  },
  start(){ initHydra(); fitWall(); },
  show(on){ $("wall").hidden=!on; if(!on) wallDown(false); },
  draw:wallDraw,
  frame(p,dt){ if(hydra){ try{ hydra.tick(dt); }catch(e){} } },
  resize:fitWall,
  news(L, seen){
    if(!L.gen) return null; // השלבים הידניים מסבירים בטיפ
    const known=new Set(seen);
    LEVELS.forEach(l=>{ if(l.t && S.stars[l.key]) wallFns({...WALL_DEF,...l.t}, l.open).forEach(f=>known.add(f)); });
    const fn=wallFns({...WALL_DEF,...L.t}, L.open).find(f=>!known.has(f));
    return fn? {id:fn, html:FN_INFO[fn]} : null;
  },
  explain(p, open, free){
    const F=[]; // [קוד, מה הוא עושה, [[ערך, משמעות, מפתח או null]], מפתח הפונקציה]
    if(p.src==="shape") F.push([`shape(${p.sides}, 0.4, ${p.soft})`,"<b>מקור</b>: מצייר צורה אחת במרכז.",[[p.sides,"כמה צלעות: 3 משולש, 4 ריבוע, 6 משושה","sides"],["0.4","רדיוס: גודל הצורה",null],[p.soft,"ריכוך: כמה הקצה רך","soft"]],"src"]);
    else if(p.src==="noise") F.push([`noise(${p.scale}, ${p.nspd})`,"<b>מקור</b>: רעש רך שזז כמו עשן.",[[p.scale,"גודל: מספר קטן = כתמים גדולים","scale"],[p.nspd,"מהירות התנועה","nspd"]],"src"]);
    else F.push([`osc(${p.freq}, ${p.sync}, ${p.offset})`,"<b>מקור</b>: מצייר פסים שזזים.",[[p.freq,"כמה פסים","freq"],[p.sync,"מהירות: 0 = קפוא","sync"],[p.offset,"הפרש צבע בין הערוצים: 0 = אפור","offset"]],"src"]);
    if(p.rot||p.ang) F.push([`.rotate(${p.ang}, ${p.rot})`,"מסובב את כל התמונה.",[[p.ang,"זווית","ang"],[p.rot,"מהירות סיבוב","rot"]],"rot"]);
    if(p.kal&&p.src!=="shape") F.push([`.kaleid(${p.kal})`,"מקפל את התמונה כמו קלידוסקופ.",[[p.kal,"כמה צלעות","kal"]],"kal"]);
    const rgb=tintRGB(p);
    if(rgb) F.push([`.color(${rgb.join(", ")})`,"צובע את התמונה.",[[rgb.join(", "),"אדום, ירוק, כחול. כל אחד בין 0 ל-1","tint"]],"tint"]);
    if(p.inv) F.push([`.invert(${p.inv})`,"הופך את הצבעים.",[[p.inv,"כמה להפוך","inv"]],"inv"]);
    if(useMod(p)) F.push([`.modulate(noise(3), ${p.mod})`,"מעוות את התמונה לפי תמונה אחרת.",[["noise(3)","התמונה שלפיה מעוותים: רעש",null],[p.mod,"כמה עיוות","mod"]],"mod"]);
    F.push([".out()","מציג את התמונה על הקיר. מופיע בסוף כל קוד.",[],null]);
    const mine=k=>k&&open.includes(k);
    let h='<p class="muted">קוראים משמאל לימין: מקור, ואחריו כל פונקציה משנה את התמונה.</p>';
    F.forEach(([code,what,args,fk])=>{
      h+=`<div class="cx-fn${mine(fk)||args.some(a=>mine(a[2]))?" play":""}"><code>${code}</code><p>${what}</p>`;
      args.forEach(([v,t,k])=>{ h+=`<div class="cx-arg${mine(k)?" play":""}"><span class="v">${v}</span><span class="t">${t}</span><span class="k">${mine(k)? "אתה משנה" : k? "קבוע בשלב" : "קבוע תמיד"}</span></div>`; });
      h+="</div>";
    });
    if(!free){
      const off=["rot","kal","tint","mod"].filter(k=>open.includes(k) && !F.some(f=>f[3]===k));
      if(off.length) h+=`<p class="muted">אפשר לשנות גם את אלה. כרגע הם כבויים ולכן לא בקוד, וכשבוחרים ערך הם מופיעים:</p>`+off.map(k=>`<p class="muted">${PARAMS[k].he}</p>`).join("");
      if(open.includes("src")) h+=`<p class="muted">גם <b>המקור</b> פתוח: osc, shape או noise.</p>`;
    }
    return h;
  },
};
// הגוון: אפשר לראות כצבע (Preset) או כמספרים (Values)
PARAMS.tint.values=TINT;
PARAMS.src.choice=true;
