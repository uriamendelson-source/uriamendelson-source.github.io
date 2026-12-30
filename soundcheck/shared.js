/* סאונדצ'ק: מה שמשותף לתופים, לביט ולאוזן (13.12, אוריה: "לאחד הכל").
   עוצמה ורטט נקבעים פעם אחת לכולם. קוד גיבוי אחד לכולם. נטען לפני הסקריפט של כל דף. מסך ההגדרות עצמו: settings.js. */
(function(){
  "use strict";
  const SET = "sc.set";
  const KEYS = {beat:["beat.v1","beat.log"], ear:["ear.v1","ear.log"], drums:["drums.v1","drums.log"]}; // הכיול של התופים (drums.lat) שייך לטלפון ולאוזניות, ולא נכנס לגיבוי
  const isObj = x => !!x && typeof x==="object" && !Array.isArray(x);
  const parse = k => { try{ return JSON.parse(localStorage.getItem(k)||"null"); }catch(e){ return null; } };
  const put = (k,v) => localStorage.setItem(k, JSON.stringify(v));
  const goodSet = o => isObj(o) && Number.isFinite(o.vol) && typeof o.hap==="boolean";

  function read(){ const o = parse(SET); return goodSet(o)? {vol:Math.min(1,Math.max(0,o.vol)), hap:o.hap} : null; }
  /* the shared values win over the ones saved inside each game. hapKey: the name the game uses for vibration */
  function apply(S, hapKey){ const g = read(); if(g){ S.vol = g.vol; S[hapKey] = g.hap; } return S; }
  function set(vol, hap){ try{ put(SET, {vol, hap}); }catch(e){} }

  function code(){
    const o = {sc:2};
    for(const [app,[sk,lk]] of Object.entries(KEYS)){ const state = parse(sk), log = parse(lk); if(state||log) o[app] = {state, log}; }
    const g = read(); if(g) o.set = g;
    return btoa(unescape(encodeURIComponent(JSON.stringify(o))));
  }
  // a backup is pasted text: no string in it may carry markup into a page. Each game filters keys and types again when it loads
  const clean = v => typeof v==="string"? v.replace(/[<>]/g,"") : Array.isArray(v)? v.map(clean) : isObj(v)? Object.fromEntries(Object.entries(v).map(([k,x])=>[k,clean(x)])) : v;
  function restore(text){ // returns the games that were restored, throws on anything that is not a backup
    const o = clean(JSON.parse(decodeURIComponent(escape(atob(String(text).trim())))));
    let parts;
    if(isObj(o) && o.sc===2) parts = o;
    else if(isObj(o) && Number.isFinite(o.xp) && isObj(o.stars)){ const {log, ...state} = o; parts = {beat:{state, log}}; } // a code from before 13.12: beat only
    else throw new Error("not a backup");
    const done = [];
    for(const [app,[sk,lk]] of Object.entries(KEYS)){
      const p = parts[app]; if(!isObj(p)) continue;
      const hasState = isObj(p.state), hasLog = Array.isArray(p.log);
      if(hasState) put(sk, p.state);
      if(hasLog) put(lk, p.log);
      if(hasState||hasLog) done.push(app);
    }
    if(!done.length) throw new Error("empty backup");
    if(goodSet(parts.set)) put(SET, parts.set);
    return done;
  }

  window.SC = {apply, set, code, restore};
})();
