"use strict";
/* נקודת הפתיחה של שלב. בלי מסך ובלי ציור, כדי שהמבחן הקבוע (tests/start.test.mjs) יריץ בדיוק את הקוד הזה.
   הכלל: אף מכוון לא מתחיל על התשובה, והמרחק והכיוון משתנים. "כל מכוון ערך אחד אחורה" או "אחד קדימה" לא פותר אף שלב,
   גם כשעוברים מקצה לקצה. עם מכוון אחד זה אפשרי רק מארבעה ערכים, ולכן ל-params יש ערכי ביניים (more).
   שלב עם כמה מכוונים מקבל אותם רק אם כתוב בו more:true. */

// הערכים של מכוון בשלב
function stopsOf(D,L,k){
  const P=D.params[k], c=L.choices&&L.choices[k], o=c? P.opts.filter(x=>c.includes(x.v)) : P.opts;
  return (L.open.length===1||L.more)&&P.more? [...o,...P.more].sort((a,b)=>a.v-b.v) : o;
}
// כל נקודות הפתיחה המותרות: [{מפתח:ערך}], רק למכוונים הפתוחים. אם אין כזו, לפחות לא מתחילים על התשובה
function startsOf(D,L){
  const t={...D.def,...L.t}, rows=L.open.map(k=>{ const vals=stopsOf(D,L,k).map(o=>o.v); return {k, vals, at:vals.indexOf(t[k])}; });
  let all=[[]];
  rows.forEach(r=>{ all=all.flatMap(s=>r.vals.map((v,i)=>[...s,i]).filter((x,i)=>i!==r.at)); });
  const falls=(s,step)=>rows.every((r,n)=>(s[n]+step+r.vals.length)%r.vals.length===r.at);
  const params=s=>Object.fromEntries(rows.map((r,n)=>[r.k,r.vals[s[n]]]));
  const good=all.filter(s=>!falls(s,-1)&&!falls(s,1)&&!(D.still&&D.still({...t,...params(s)})));
  return (good.length? good : all).map(params);
}
// בוחרים אחת בהגרלה, ולא את זו של הפעם הקודמת
function pickStart(D,L,last){
  const all=startsOf(D,L), same=s=>last&&L.open.every(k=>s[k]===last[k]), fresh=all.filter(s=>!same(s)), from=fresh.length? fresh : all;
  return from[Math.floor(Math.random()*from.length)];
}
