// סאונדצ'ק: עטיפות התקליטים על המדף (1.1.2027). פרק = תקליט. כל שלב ממלא עוד חלק מהעטיפה, מלמטה למעלה, ופרק שהושלם = הציור כולו.
// הציורים מקוריים, בהשראת האווירה של חמשת אלבומי השנה של אוריה. לא העתק של העטיפות, ובלי שמות: האתר ציבורי.
// הצבעים ב-disc.css: שחור, קרם וגוון אחד לכל אלבום (סבב 5). k=כהה m=אמצע l=בהיר x=מבטא, ו---cv = הגוון.
// פרק בלי ציור משלו מקבל עטיפה פשוטה עם תקליט, בצבע של הכלי. לתת לו ציור: להוסיף ל-ART, ולרשום אותו ב-OF.
"use strict";
(function(){
  const ridge=(y,a,s)=>`M0 ${y}${Array.from({length:10},(_,i)=>`L${(i+1)*10} ${y+a*Math.sin(i*s+y)}`).join("")}V100H0z`;
  const ART=[`<rect width="100" height="100" fill="var(--k)"/><path d="M50 100C20 80 22 40 50 14c28 26 30 66 0 86z" fill="var(--m)"/><path d="M50 100C32 82 34 54 50 36c16 18 18 46 0 64z" fill="var(--x)"/><path d="M50 100c-9-12-8-26 0-38 8 12 9 26 0 38z" fill="var(--l)"/>`,
   `<rect width="100" height="100" fill="var(--l)"/><path d="${ridge(40,5,.9)}" fill="var(--x)"/><path d="${ridge(58,6,.7)}" fill="var(--m)"/><path d="${ridge(78,5,1.1)}" fill="var(--k)"/><path d="M0 50h100M0 69h100" stroke="var(--l)" stroke-width="1.6" opacity=".45"/>`,
   `<rect width="100" height="100" fill="var(--l)"/><rect x="14" y="14" width="72" height="72" fill="var(--m)"/><path d="M14 40h72v24H14z" fill="var(--x)" opacity=".55"/><path d="M14 64q36-9 72 0v22H14z" fill="var(--k)"/>${[[32,.35],[50,.65],[68,1]].map(([x,o])=>`<g opacity="${o}" fill="var(--k)"><circle cx="${x}" cy="38" r="4"/><path d="M${x-5} 44h10l1 20h-12z"/></g>`).join("")}`,
   `<rect width="100" height="100" fill="var(--x)"/><circle cx="68" cy="28" r="13" fill="var(--l)"/><path d="M0 60Q25 36 52 56T100 48V100H0z" fill="var(--m)"/><path d="M0 82Q30 58 60 78T100 72V100H0z" fill="var(--k)"/><path d="M0 65Q25 41 52 61T100 53M0 70Q25 46 52 66T100 58M0 87Q30 63 60 83T100 77M0 92Q30 68 60 88T100 82" fill="none" stroke="var(--l)" stroke-width=".8"/>`,
   `<rect width="100" height="100" fill="var(--l)"/><path d="M0 40h100v28H0z" fill="var(--m)"/><path d="M0 40q25-7 50-2t50-1v5H0z" fill="var(--k)" opacity=".5"/><path d="M0 68h100v32H0z" fill="var(--k)"/><path d="M0 56h100M0 63h100M8 52v20M28 52v20M48 52v20M68 52v20M88 52v20" stroke="var(--l)" stroke-width="1.8"/><path d="M54 80q2-12 14-12t15 11l7 2v7H50v-6z" fill="var(--x)"/><circle cx="60" cy="88" r="4.5" fill="var(--l)"/><circle cx="81" cy="88" r="4.5" fill="var(--l)"/>`];
  const HUE=[60,195,245,60,215];
  const PLAIN=`<rect width="100" height="100" fill="var(--k)"/><circle cx="50" cy="50" r="38" fill="var(--m)"/><g fill="none" stroke="var(--l)" stroke-width="1.5"><circle cx="50" cy="50" r="32"/><circle cx="50" cy="50" r="25"/></g><circle cx="50" cy="50" r="14" fill="var(--x)"/><circle cx="50" cy="50" r="3" fill="var(--k)"/>`;
  // הפרקים הראשונים בכל כלי. המפתח = מזהה הפרק
  const OF={drums:{first:4}, beat:{u1:0, u2:2}, ear:{u1:1, u2:3}};
  // p = כמה מהפרק הושלם, 0 עד 1
  function html(tool, chapter, p){
    const i=(OF[tool]||{})[chapter], art=i===undefined? PLAIN : ART[i], svg=c=>`<svg class="${c}" viewBox="0 0 100 100" aria-hidden="true">${art}</svg>`;
    return `<span class="cv${i===undefined? " plain" : ""}" style="--cvp:${Math.round(p*100)}%${i===undefined? "" : ";--cv:"+HUE[i]}">${svg("cv-line")}${svg("cv-full")}</span>`;
  }
  window.Covers={html};
})();
