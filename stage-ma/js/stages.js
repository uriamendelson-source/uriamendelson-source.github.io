// הבמות המצוירות: הפרס של הקונסולה (אוריה, סבב 6, 1.1). קנבס בלי תמונות, כל הציורים מקוריים.
// המנוע מ-"תצוגות/סבב החלטות 6 - במות (1.1).html", ופרקים 3–6 מ-"תצוגות/במות נוספות (1.1).html". המרחב 400×310. scene(ctx,q,t): q = כמה דלוק (0 עד 1), t = שניות.
import { h } from "./dom.js";

const VW=400,VH=310,TAU=Math.PI*2,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,k)=>a+(b-a)*k,rgba=(c,a)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`,tint=(c,k)=>c.map(v=>mix(v,255,k));
const cnv=(w,h)=>{ const c=document.createElement("canvas"); c.width=w; c.height=h; return c; };
const seeded=s=>()=>{ s=(s*16807)%(2**31-1); return s/(2**31-1); };
/* אובך: רעש רך שמכרסם באלומות, ולכן הן נראות כמו אור בתוך עשן */
const HAZE=(()=>{ const n=128,c=cnv(n,n),g=c.getContext("2d"),im=g.createImageData(n,n),r=seeded(77),O=[4,8,16,32].map(k=>({k,v:Array.from({length:k*k},r)})),sm=x=>x*x*(3-2*x);
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){ let s=0,w=.5; for(const {k,v} of O){ const u=x/n*k,q=y/n*k,i=u|0,j=q|0,a=sm(u-i),b=sm(q-j),p=(m,o)=>v[(o%k)*k+m%k]; s+=w*mix(mix(p(i,j),p(i+1,j),a),mix(p(i,j+1),p(i+1,j+1),a),b); w*=.5; } im.data[(y*n+x)*4+3]=clamp((s-.3)*2.6)*255; } g.putImageData(im,0,0); return c; })();
/* ---------- פנסים ---------- */
const ART={Beam:{back:"M28 6h44v16H28z",yoke:"M22 66V30h56v36",head:"M36 46q0-9 14-9t14 9v38H36z",det:"M36 53h28M36 60h28M36 67h28",lens:"M33 84h34v7H33z",py:50,ly:91},
 Wash:{back:"M26 6h48v16H26z",yoke:"M16 66V30h68v36",head:"M32 44h36l8 32H24z",det:"M29 56h42M27 66h46",lens:"M22 76h56v8H22z",py:52,ly:84},
 Spot:{back:"M18 4h64v20H18z",yoke:"M16 72V31h68v41",head:"M31 40h38v42H31z",det:"M31 50h38M31 58h38",lens:"M39 82h22v10H39z",py:54,ly:92},
 Pin:{back:"M46 2h8v10h-8z",yoke:"M30 44V14h40v30",head:"M36 28h28v38H36z",det:"M36 37h28M36 45h28",lens:"M39 66h22v8H39z",py:42,ly:74}};
for(const a of Object.values(ART)) for(const k of ["back","yoke","head","det","lens"]) a[k]=new Path2D(a[k]);
const DISC=(x,y,r)=>{ const p=new Path2D(); p.arc(x,y,r,0,TAU); return p; };
/* מצייר פנס, ומחזיר מאיפה יוצאת האלומה. ang: 0 = ישר למטה, חיובי = ימינה. up = עומד על הרצפה */
function lamp(c,kind,x,y,size,ang,col,on,up){ const a=ART[kind],k=size/100,f=up? Math.PI : 0;
  c.save(); c.translate(x,y); c.scale(k,k); c.rotate(f); c.translate(-50,-6); c.lineWidth=2.6; c.strokeStyle="#6d868f"; c.fillStyle="#141b1f"; c.fill(a.back); c.stroke(a.back); c.lineWidth=6; c.strokeStyle="#2f3d43"; c.stroke(a.yoke); c.lineWidth=1.6; c.strokeStyle="#7f99a2"; c.stroke(a.yoke);
  c.translate(50,a.py); c.rotate(-ang); c.translate(-50,-a.py); c.fillStyle="#1d272c"; c.strokeStyle="#7f99a2"; c.lineWidth=2.4; c.fill(a.head); c.stroke(a.head); c.strokeStyle="#435459"; c.stroke(a.det); c.fillStyle=on>.02? rgba(tint(col,.35+.5*on),1) : "#33434a"; c.fill(a.lens); c.restore();
  const d=(a.ly-a.py)*k,s=up? -1 : 1; return [x+Math.sin(ang)*d*s, y+((a.py-6)*k+Math.cos(ang)*d)*s]; }
/* ---------- אור ---------- */
function beam(b,x,y,ang,len,w0,w1,col,a,up){ if(a<.01) return; const s=up? -1 : 1,dx=Math.sin(ang)*s,dy=Math.cos(ang)*s,nx=-dy,ny=dx,g=b.createLinearGradient(x,y,x+dx*len,y+dy*len),hot=tint(col,.45);
  g.addColorStop(0,rgba(hot,.34*a)); g.addColorStop(.1,rgba(col,.22*a)); g.addColorStop(.45,rgba(col,.1*a)); g.addColorStop(1,rgba(col,0)); b.fillStyle=g;
  for(let i=1;i<=6;i++){ const f=(i/6)**1.25; b.beginPath(); b.moveTo(x+nx*w0*f,y+ny*w0*f); b.lineTo(x+dx*len+nx*w1*f,y+dy*len+ny*w1*f); b.lineTo(x+dx*len-nx*w1*f,y+dy*len-ny*w1*f); b.lineTo(x-nx*w0*f,y-ny*w0*f); b.fill(); } }
function glow(b,x,y,r,col,a,ry){ if(a<.005) return; b.save(); b.translate(x,y); if(ry) b.scale(1,ry/r); const g=b.createRadialGradient(0,0,0,0,0,r); g.addColorStop(0,rgba(col,a)); g.addColorStop(.3,rgba(col,a*.45)); g.addColorStop(1,rgba(col,0)); b.fillStyle=g; b.fillRect(-r,-r,2*r,2*r); b.restore(); }
const flare=(b,x,y,r,col,a)=>{ glow(b,x,y,r,col,.7*a); glow(b,x,y,r*.35,tint(col,.8),a); };
/* קו זוהר (לד) */
function neon(b,path,col,a,w=1.4){ if(a<.01) return; b.lineCap=b.lineJoin="round"; b.strokeStyle=rgba(col,.1*a); b.lineWidth=w*8; b.stroke(path); b.strokeStyle=rgba(col,.22*a); b.lineWidth=w*3.6; b.stroke(path); b.strokeStyle=rgba(tint(col,.55),.95*a); b.lineWidth=w; b.stroke(path); }
/* ---------- מבנה ---------- */
function truss(c,pts,w,col){ // pts = קו מרכז. שני מוטות ואלכסונים
  const A=[],B=[]; pts.forEach((p,i)=>{ const q=pts[Math.max(0,i-1)],r=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(r[0]-q[0],r[1]-q[1])||1,nx=-(r[1]-q[1])/l*w/2,ny=(r[0]-q[0])/l*w/2; A.push([p[0]+nx,p[1]+ny]); B.push([p[0]-nx,p[1]-ny]); });
  c.lineJoin="round"; c.strokeStyle=rgba(col,.5); c.lineWidth=.7; c.beginPath(); A.forEach((p,i)=>{ const q=(i%2? A : B)[i]; i? c.lineTo(...q) : c.moveTo(...q); }); c.stroke(); c.beginPath(); A.forEach((p,i)=>{ const q=(i%2? B : A)[i]; i? c.lineTo(...q) : c.moveTo(...q); }); c.stroke();
  c.strokeStyle=rgba(col,.95); c.lineWidth=1.3; for(const L of [A,B]){ c.beginPath(); L.forEach((p,i)=>i? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); } }
const line=(x1,y1,x2,y2,n)=>Array.from({length:n+1},(_,i)=>[mix(x1,x2,i/n),mix(y1,y2,i/n)]);
function crowd(c,seed,y,col){ const r=seeded(seed); for(const [dy,s,k] of [[0,.8,.55],[12,1.08,1]]){ c.fillStyle=k===1? "#04070a" : col; for(let x=-8;x<410;x+=15*s+r()*5){ const h=r()*7,R=(5+r()*1.4)*s,Y=y+dy-h; c.beginPath(); c.ellipse(x,Y,R*.88,R*1.08,0,0,TAU); c.fill(); c.beginPath(); c.moveTo(x-R*2.1,VH+4); c.quadraticCurveTo(x-R*2,Y+R*1.5,x-R*.5,Y+R*1.1); c.lineTo(x+R*.5,Y+R*1.1); c.quadraticCurveTo(x+R*2,Y+R*1.5,x+R*2.1,VH+4); c.fill(); if(r()<.13){ c.strokeStyle=c.fillStyle; c.lineWidth=3.2*s; c.lineCap="round"; c.beginPath(); c.moveTo(x+R*1.5,Y+R*2); c.quadraticCurveTo(x+R*2.6,Y,x+R*(1.4+r()),Y-R*2.4); c.stroke(); } } } }
/* שכבה i מתוך n: כמה היא דלוקה, ואיזה חלק מהפנסים שלה. j = 0 במרכז, 1 בקצה */
const part=(q,i,n,j=0,m=1)=>{ const p=clamp(q*n-i); const v=clamp(p*m-j); return v? .45+.55*v : 0; }; // מה שהתחיל להידלק נראה מיד (1.1: 'כמעט לא רואים שנדלק')
/* ---------- במה 1: הופעה ---------- */
const CY=[70,190,214],AM=[240,148,52],ICE=[150,190,255],CR=[255,226,186];
function show(c,b,q,t,mv){ const L=(i,j,m)=>part(q,i,5,j,m), amb=.25+.75*q;
  let g=c.createLinearGradient(0,0,0,VH); g.addColorStop(0,"#070c10"); g.addColorStop(.6,"#0e1c22"); g.addColorStop(1,"#05090c"); c.fillStyle=g; c.fillRect(0,0,VW,VH);
  for(const s of [-1,1]) for(const [x,o] of [[212,.5],[150,.36]]){ const X=200+s*x; truss(c,line(X,170-x*.2,200+s*10,-34+o*30,16),9,[52*o*2,74*o*2,82*o*2]); }
  g=c.createLinearGradient(0,200,0,VH); g.addColorStop(0,"#0f181c"); g.addColorStop(1,"#05080a"); c.fillStyle=g; c.fillRect(0,204,VW,VH-204);
  const st=mix(.35,1,q),tc=[mix(58,110,q),mix(76,142,q),mix(84,152,q)]; truss(c,line(66,40,334,40,30),11,tc); for(const s of [-1,1]) truss(c,line(200+s*142,232,200+s*142,64,18),9,tc);
  /* במה עגולה */ c.fillStyle="#0a0f12"; c.beginPath(); c.ellipse(200,240,158,25,0,0,TAU); c.fill(); g=c.createLinearGradient(0,210,0,256); g.addColorStop(0,"#28363c"); g.addColorStop(1,"#141c20"); c.fillStyle=g; c.beginPath(); c.ellipse(200,233,156,23,0,0,TAU); c.fill();
  /* שפת הלד */ const rim=new Path2D(); rim.ellipse(200,238,158,24.5,0,.06*Math.PI,.94*Math.PI); neon(b,rim,CR,L(1,0,1)*(.8+.2*Math.sin(t*1.4)),1.6); glow(b,200,250,190,CR,.2*L(1,0,1),26);
  /* כלים: צלליות של תופים, מגברים ומיקרופון */
  const kit=()=>{ c.fillStyle="#070b0d"; c.strokeStyle=rgba([mix(70,150,q),mix(96,190,q),mix(106,205,q)],.5); c.lineWidth=.9; const R=(x,y,w,h)=>{ c.fillRect(x,y,w,h); c.strokeRect(x,y,w,h); }, E=(x,y,rx,ry)=>{ c.beginPath(); c.ellipse(x,y,rx,ry,0,0,TAU); c.fill(); c.stroke(); };
    R(160,216,80,9); for(const [x,h] of [[92,34],[116,28],[262,28],[286,34]]){ R(x,226-h,22,h); c.beginPath(); c.arc(x+11,226-h*.45,h*.24,0,TAU); c.stroke(); }
    E(200,204,14,13); E(200,204,10,9.4); E(177,206,9,10); E(224,206,9,10); E(189,188,8,5.5); E(211,188,8,5.5); c.beginPath(); for(const [x,y,x2] of [[168,176,172],[232,176,228],[156,190,162]]){ c.moveTo(x2,216); c.lineTo(x,y); } c.stroke(); for(const [x,y,r] of [[168,176,13],[232,176,13],[156,190,9]]){ c.beginPath(); c.ellipse(x,y,r,2,x<200? -.16 : .16,0,TAU); c.fillStyle="#39300f"; c.fill(); c.stroke(); }
    c.fillStyle="#070b0d"; c.lineWidth=1.4; c.beginPath(); c.moveTo(200,246); c.lineTo(200,208); c.lineTo(205,203); c.moveTo(193,247); c.lineTo(207,247); c.stroke(); c.lineWidth=.9; for(const s of [-1,1]){ c.beginPath(); c.moveTo(200+s*58-14,248); c.lineTo(200+s*58+14,248); c.lineTo(200+s*58+9,238); c.lineTo(200+s*58-9,238); c.closePath(); c.fill(); c.stroke(); } };
  /* שטיפת ענבר מהמגדלים */ for(const s of [-1,1]) for(const j of [0,1]){ const I=L(0,j,2),x=200+s*(142-(j? -20 : 20)),an=-s*(j? .02 : .2),p=lamp(c,"Wash",x,56,25,an,AM,I); beam(b,...p,an,190,6,46,AM,.95*I); flare(b,...p,11,AM,.8*I); glow(b,x-s*24,234,74,AM,.5*I,15); }
  /* אלומות אחוריות על הגשר, במניפה שנפתחת */ for(let i=0;i<6;i++){ const k=i-2.5,I=L(3,Math.floor(Math.abs(k)),3),an=k*.17+mv*Math.sin(t*.55)*.12*k+mv*.05*Math.sin(t*.9+i),x=200+k*42,p=lamp(c,"Beam",x,46,23,an,CY,I); beam(b,...p,an,250,2.6,15,CY,1.35*I); flare(b,...p,13,CY,I); glow(b,p[0]+Math.tan(an)*(234-p[1]),236,24,CY,.4*I,6); }
  /* שתי קרניים קרות שנחתכות */ for(const s of [-1,1]){ const I=L(2,0,1),an=-s*(.78+mv*.05*Math.sin(t*.7+s)),p=lamp(c,"Spot",200+s*142,50,30,an,ICE,I); beam(b,...p,an,265,4,30,ICE,1.6*I); flare(b,...p,16,ICE,I); } glow(b,200,238,66,ICE,.5*L(2,0,1),12);
  kit();
  /* ארבעה פנסים על הרצפה, כלפי מעלה, ואור שנשפך אל הקהל */ for(let i=0;i<4;i++){ const s=i<2? -1 : 1,j=i===1||i===2? 0 : 1,I=L(4,j,2),x=200+s*(j? 122 : 52),an=-s*(j? .5 : .24)+s*mv*.09*Math.sin(t*.6+j),p=lamp(c,"Beam",x,j? 233 : 227,21,an,CR,I,true); beam(b,...p,an,215,2.4,17,CR,1.5*I,true); flare(b,...p,15,CR,I); glow(b,x,236,26,CR,.4*I,6); } glow(b,200,292,210,CR,.26*L(4,0,1),24);
  return {crowd:[91,276,rgba([8+10*q,18+16*q,22+18*q],1)],floor:214}; }
/* ---------- במה 2: דיג'יי. מבנה מפוסל וסימטרי, והאור מצייר עליו ---------- */
const TQ=[64,214,196],CO=[255,104,92],VI=[156,120,255];
const MASK=(()=>{ const rings=[],plates=[],wings=[]; for(let k=0;k<7;k++){ const p=new Path2D(),R=24+k*14.5; for(let i=0;i<=140;i++){ const a=(-1+2*i/140)*Math.PI*.8,C=Math.cos(a),r=R*(1+.1*C-.13*Math.cos(3*a)*(k/7)+.05*Math.cos(8*a)*(k%2? 1 : -.6)*(k>1? 1 : 0)+.07*Math.cos(5*a)*(k/7)),x=200+Math.sin(a)*r*1.16,y=150-C*r; i? p.lineTo(x,y) : p.moveTo(x,y); } rings.push(p); }
  for(let k=0;k<5;k++) for(const s of [-1,1]){ const p=new Path2D(),X=v=>200+s*v; p.moveTo(X(98-k*3),214-k*24); p.bezierCurveTo(X(140),204-k*34,X(150+k*4),150-k*22,X(192-k*9),128-k*24); p.bezierCurveTo(X(176-k*8),158-k*23,X(168),204-k*25,X(112),226-k*22); p.closePath(); wings.push([p,k]); } return {rings,wings}; })();
function dj(c,b,q,t,mv){ const L=(i,j,m)=>part(q,i,5,j,m); let g=c.createRadialGradient(200,140,10,200,140,260); g.addColorStop(0,"#1a1430"); g.addColorStop(.55,"#0b0b18"); g.addColorStop(1,"#040509"); c.fillStyle=g; c.fillRect(0,0,VW,VH);
  /* קרניים מאחורי המבנה */ for(let i=0;i<12;i++){ const k=i-5.5,I=L(3,Math.floor(Math.abs(k)),6),an=k*(.235+mv*.035*Math.sin(t*.6)); beam(b,200,150,an,300,2,13,i%2? CO : VI,.85*I,true); }
  /* המבנה */ for(const [p,k] of [...MASK.wings].reverse()){ c.fillStyle=`rgb(${16+k*5},${15+k*4},${30+k*7})`; c.fill(p); c.strokeStyle="#3b3a5c"; c.lineWidth=1; c.stroke(p); } for(let k=6;k>=0;k--){ c.fillStyle=k%2? "#151327" : "#1e1b36"; c.fill(MASK.rings[k]); c.strokeStyle="#45436a"; c.lineWidth=1; c.stroke(MASK.rings[k]); }
  const run=(p,col,a,k)=>{ if(a<.01) return; neon(b,p,col,a*(.62+.3*Math.sin(t*1.6-k*.75)*mv),1.15); b.save(); b.setLineDash([26,90]); b.lineDashOffset=-t*46*mv-k*31; neon(b,p,tint(col,.4),a*.8,1.9); b.restore(); };
  MASK.rings.forEach((p,k)=>run(p,k%3===2? CO : TQ,L(0,k,7),k)); MASK.wings.forEach(([p,k],i)=>run(p,k%2? VI : TQ,L(4,k,5),k+4)); glow(b,200,150,120,TQ,.2*L(0,0,1)); flare(b,200,150,26*(1+.12*Math.sin(t*3.2)*mv),TQ,.85*L(0,0,1));
  g=c.createLinearGradient(0,222,0,VH); g.addColorStop(0,"#12111f"); g.addColorStop(1,"#040509"); c.fillStyle=g; c.fillRect(0,226,VW,VH);
  /* העמדה */ c.fillStyle="#0b0b15"; c.strokeStyle="#5b5985"; c.lineWidth=1; c.beginPath(); c.moveTo(146,212); c.lineTo(254,212); c.lineTo(244,250); c.lineTo(156,250); c.closePath(); c.fill(); c.stroke(); for(const x of [160,216]){ c.fillStyle="#16152a"; c.beginPath(); c.ellipse(x+12,209,15,3.6,0,0,TAU); c.fill(); c.stroke(); } c.fillRect(189,204,22,8); c.strokeRect(189,204,22,8);
  const B=L(1,0,1); for(let r=0;r<4;r++) for(let i=0;i<13;i++){ const w=.5+.5*Math.sin(i*.8-6*.8+r*1.1-t*2.4*mv),x=156+i*6.9+r*.9*(i<6? .8 : -.2),y=218+r*7.6; b.fillStyle=rgba(tint(r%2? CO : TQ,.2),B*(.3+.95*w)); b.fillRect(x,y,4.8,4.6); } glow(b,200,256,130,TQ,.38*B,20);
  /* ראשים נעים בצדדים, על מגדלים */ for(const s of [-1,1]){ truss(c,line(200+s*184,238,200+s*184,20,22),9,[80+50*q,78+50*q,112+60*q]); for(let j=0;j<3;j++){ const I=L(2,j,3),y=44+j*48,an=-s*(1.02+.1*j+mv*.2*Math.sin(t*.8+j*.9)),p=lamp(c,"Beam",200+s*176,y,22,an,VI,I); beam(b,...p,an,300,2.4,14,j===1? CO : VI,1.35*I); flare(b,...p,13,j===1? CO : VI,I); } }
  return {crowd:[1234,274,`rgb(${12+12*q},${11+10*q},${24+20*q})`],floor:228}; }
/* ---------- במה 3: חתונה ---------- */
const RO=[255,96,120],GO=[255,186,92],WH=[255,240,222];
const ARCH=(w,h,y=230)=>{ const p=new Path2D(); p.moveTo(200-w,y); p.lineTo(200-w,y-h+w); p.arc(200,y-h+w,w,Math.PI,TAU); p.lineTo(200+w,y); return p; }, ARCHES=[[104,190],[84,162],[64,134],[44,106]].map(a=>ARCH(...a));
const DOTS=(()=>{ const r=seeded(5); return Array.from({length:90},()=>[r(),r(),.5+r()*.8]); })();
function wedding(c,b,q,t,mv){ const L=(i,j,m)=>part(q,i,6,j,m); let g=c.createLinearGradient(0,0,0,VH); g.addColorStop(0,"#0e070b"); g.addColorStop(.7,"#23101a"); g.addColorStop(1,"#0c0609"); c.fillStyle=g; c.fillRect(0,0,VW,VH);
  /* בד מאחור */ for(let i=0;i<25;i++){ g=c.createLinearGradient(i*16,0,i*16+16,0); g.addColorStop(0,"#1a0c13"); g.addColorStop(.5,rgba([46+26*q,22+6*q,34+8*q],1)); g.addColorStop(1,"#1a0c13"); c.fillStyle=g; c.fillRect(i*16,0,16,232); }
  g=c.createLinearGradient(0,228,0,VH); g.addColorStop(0,"#2c1720"); g.addColorStop(1,"#0b0508"); c.fillStyle=g; c.fillRect(0,230,VW,VH);
  /* גב קשת */ const A=j=>L(0,3-j,4); ARCHES.forEach((p,j)=>{ g=c.createLinearGradient(0,40,0,230); const k=A(j); g.addColorStop(0,rgba([40+j*9+50*k,20+j*4+16*k,28+j*6+20*k],1)); g.addColorStop(1,rgba([26+j*6,13+j*3,19+j*4],1)); c.fillStyle=g; c.fill(p); c.strokeStyle="#6d4552"; c.lineWidth=1; c.stroke(p); neon(b,p,j%2? RO : GO,k*(.78+.2*Math.sin(t*1.2-j*.9)*mv),1.5); }); glow(b,200,150,130,RO,.22*L(0,0,1));
  /* עמדה */ g=c.createLinearGradient(0,206,0,240); g.addColorStop(0,rgba([60+70*q,34+34*q,44+36*q],1)); g.addColorStop(1,rgba([44+190*q,26+120*q,34+66*q],1)); c.fillStyle=g; c.globalAlpha=1; c.beginPath(); c.roundRect(158,206,84,34,4); c.fill(); c.globalAlpha=1; c.strokeStyle="#8d6a72"; c.stroke(); c.fillStyle="#150a0f"; c.fillRect(160,200,80,6); for(const x of [176,224]){ c.beginPath(); c.ellipse(x,200,12,2.6,0,0,TAU); c.fill(); c.stroke(); }
  /* סטריפים עומדים */ for(const s of [-1,1]) for(let j=0;j<3;j++){ const I=L(1,j,3),x=200+s*(124+j*25),y0=236+j*7,h=108+j*20,p=new Path2D(); p.moveTo(x,y0); p.lineTo(x,y0-h); c.strokeStyle="#52343f"; c.lineWidth=3.4; c.stroke(p); c.fillStyle="#241219"; c.fillRect(x-7,y0-1,14,3); const g2=.72+.28*Math.sin(t*2-j*1.1)*mv; neon(b,p,j%2? GO : RO,I*g2,2.6); glow(b,x,y0+3,34,j%2? GO : RO,.42*I*g2,7); }
  /* מסבך מקושת */ const T=[]; for(let i=0;i<=44;i++){ const u=i/44*2-1,au=Math.abs(u); T.push(au>.62? [200+Math.sign(u)*(188-7*Math.max(0,(.72-au)/.1)),252-(1-(au-.62)/.38)*196] : [200+u/.62*(180-0*au),56-34*Math.sqrt(1-(u/.62)**2*.98)]); } truss(c,T,9,[mix(92,214,q),mix(62,112,q),mix(72,116,q)]);
  /* כדור דיסקו ופין-ספוטים */ const bx=200,by=86,R=21,H=L(2,0,1),rot=t*.35*(mv||.0001); c.strokeStyle="#8d7a7f"; c.lineWidth=1; c.beginPath(); c.moveTo(bx,24); c.lineTo(bx,by-R); c.stroke();
  for(let r=0;r<11;r++){ const a0=-Math.PI/2+r*Math.PI/11,a1=a0+Math.PI/11*.88,n=Math.max(5,Math.round(24*Math.cos((a0+a1)/2))); for(let i=0;i<n;i++){ const l0=((i/n*TAU+rot)%TAU)-Math.PI,l1=l0+TAU/n*.88; if(Math.cos((l0+l1)/2)<.02) continue; const P=(l,a)=>[bx+R*Math.cos(a)*Math.sin(l),by+R*Math.sin(a)],nx=Math.cos(a0)*Math.sin(l0),ny=Math.sin(a0),sp=Math.max(0,Math.sin(i*12.9+r*7.7+rot*3)),v=clamp(.1+.2*(-ny)+.1*q+H*(.22*Math.abs(nx)+.95*sp**6)); c.fillStyle=rgba([70+185*v,58+186*v,66+176*v],1); c.beginPath(); c.moveTo(...P(l0,a0)); c.lineTo(...P(l1,a0)); c.lineTo(...P(l1,a1)); c.lineTo(...P(l0,a1)); c.fill(); } }
  for(const s of [-1,1]) for(let j=0;j<2;j++){ const x=200+s*(70+j*54),y=j? 43 : 30,I=L(2,j,2),an=Math.atan2(bx-x,by-y-6),p=lamp(c,"Pin",x,y,20,an,WH,I); beam(b,...p,an,Math.hypot(bx-p[0],by-p[1])*1.0,1.2,5,WH,1.1*I); flare(b,...p,8,WH,.7*I); }
  if(H>.01){ glow(b,bx,by,46,GO,.3*H); flare(b,bx-8,by-9,11,WH,.6*H); for(let i=0;i<26;i++){ const a=i/26*TAU+rot*.6,l=110+60*Math.sin(i*5.3); beam(b,bx+Math.sin(a)*R,by+Math.cos(a)*R,a,l,.5,2.6,WH,.7*H*(.5+.5*Math.sin(i*2.1+t*mv))); }
    for(const [u,v,s] of DOTS){ const x=((u+t*.012*mv)%1)*420-10,y=v*300; if(y>30){ const fl=y>232,k=fl? 2.1 : 1; glow(b,x,y,(fl? 7 : 4.4)*s,WH,.62*H*(.5+.5*Math.sin(u*40+t*1.3*mv)),(fl? 2.6 : 4.4)*s); } } }
  /* שטיפה וראשים נעים מהריג */ for(const s of [-1,1]) for(let j=0;j<2;j++){ const I=L(3,j,2),x=200+s*(34+j*62),y=j? 40 : 29,an=-s*(.04+j*.12),p=lamp(c,"Wash",x+s*14,y+1,20,an,RO,I); beam(b,...p,an,230,5,52,j? RO : GO,.62*I); glow(b,x,252,60,j? RO : GO,.36*I,13); }
  for(const s of [-1,1]) for(let j=0;j<2;j++){ const I=L(4,j,2),y=108+j*52,x=200+s*188,an=-s*(1.0+.28*j+mv*.24*Math.sin(t*.75+j*1.3)),p=lamp(c,"Beam",x-s*5,y,20,an,GO,I); beam(b,...p,an,270,2.2,13,GO,1.2*I); flare(b,...p,12,GO,I); }
  /* סטרובים על הרצפה: הבהוב רך ואיטי, אחד בכל פעם */ [-1.5,-.5,.5,1.5].forEach((k,i)=>{ const I=L(5,Math.floor(Math.abs(k)),2),x=200+k*74,y=262,fl=mv? .35+.65*Math.max(0,Math.sin(t*1.5-i*1.57))**6 : .7; c.fillStyle="#120a0e"; c.strokeStyle="#8d6a72"; c.lineWidth=1; c.fillRect(x-13,y-7,26,12); c.strokeRect(x-13,y-7,26,12); b.fillStyle=rgba(WH,I*fl); b.fillRect(x-10,y-3,20,3.4); glow(b,x,y-2,46,WH,.75*I*fl); beam(b,x,y-6,k*.16,120,9,44,WH,.75*I*fl,true); });
  return {floor:232}; }
const ease=x=>x*x*(3-2*x), mixc=(a,b,k)=>a.map((v,i)=>mix(v,b[i],k)), poly=(...P)=>{ const p=new Path2D(); P.forEach(([x,y],i)=>i? p.lineTo(x,y) : p.moveTo(x,y)); p.closePath(); return p; };
const sky=(c,S,h=VH)=>{ const g=c.createLinearGradient(0,0,0,h); S.forEach(([o,k])=>g.addColorStop(o,rgba(k,1))); c.fillStyle=g; c.fillRect(0,0,VW,VH); };
/* ---------- פרק 3 (Groups): מועדון. שערי פלדה, שני צדדים, זוגיים מול אי-זוגיים ---------- */
const GR=[74,232,112],LM=[196,255,120],TU=[255,176,92],COOL=[226,255,236];
const GATE=[[190,104,6],[136,124,52],[90,142,92]];
function club(c,b,q,t,mv){ const L=(i,j,m)=>part(q,i,5,j,m); sky(c,[[0,[7,11,9]],[.6,[12,24,18]],[1,[4,8,6]]]);
  /* קיר פח גלי בעומק */ for(let i=0;i<20;i++){ c.fillStyle=i%2? rgba([14+8*q,26+22*q,20+12*q],1) : "#0b1510"; c.fillRect(110+i*9,142,9,84); } c.fillStyle="#08100c"; c.fill(poly([110,142],[290,142],[200,90]));
  let g=c.createLinearGradient(0,222,0,VH); g.addColorStop(0,"#16211b"); g.addColorStop(1,"#050806"); c.fillStyle=g; c.fillRect(0,226,VW,VH);
  /* שלושה שערים, ואלכסוני פלדה ביניהם */ const st=k=>[mix(44,92,q)*(.62+.2*k),mix(62,136,q)*(.62+.2*k),mix(54,110,q)*(.62+.2*k)];
  for(const s of [-1,1]){ c.lineWidth=2; for(let k=0;k<2;k++){ const [w,e,a]=GATE[k],[W,E,A]=GATE[k+1]; c.strokeStyle=rgba(st(1-k),.8); for(const [x1,y1,x2,y2] of [[w,e,W,E],[0,a,0,A],[w/2,(a+e)/2,W,E],[w,e,W/2,(A+E)/2],[w,e+62,W,E+44],[w,e,W,E+44]]){ c.beginPath(); c.moveTo(200+s*x1,y1); c.lineTo(200+s*x2,y2); c.stroke(); } } }
  for(let k=2;k>=0;k--){ const [w,e,a]=GATE[k]; for(const s of [-1,1]){ truss(c,line(200+s*w,232-k*3,200+s*w,e,10-k),9-k*2,st(2-k)); truss(c,line(200+s*w,e,200,a,16-k*2),9-k*2,st(2-k)); } }
  /* במה נמוכה וכלים */ c.fillStyle="#101a15"; c.strokeStyle=rgba([mix(60,120,q),mix(90,190,q),mix(74,140,q)],.7); c.lineWidth=1; const R=(x,y,w,h)=>{ c.fillRect(x,y,w,h); c.strokeRect(x,y,w,h); }; R(96,222,208,13);
  c.fillStyle="#060a08"; for(const s of [-1,1]){ for(const [x,h] of [[86,40],[62,32]]){ R(200+s*x-11,222-h,22,h); for(const f of [.27,.73]){ c.beginPath(); c.arc(200+s*x,222-h*f,h*.17,0,TAU); c.stroke(); } } c.beginPath(); c.moveTo(200+s*34,222); c.lineTo(200+s*34,188); c.lineTo(200+s*29,184); c.stroke(); } R(176,204,48,5); c.beginPath(); c.moveTo(180,222); c.lineTo(220,209); c.moveTo(220,222); c.lineTo(180,209); c.stroke();
  /* נברשת האהילים */ const H=L(1,0,1),cx=200,cy=82; c.strokeStyle="#7d8a7c"; c.lineWidth=1; c.beginPath(); c.moveTo(cx,8); c.lineTo(cx,cy-22); for(const s of [-1,1]){ c.moveTo(cx,cy-22); c.lineTo(cx+s*46,cy); } c.stroke(); c.beginPath(); c.ellipse(cx,cy,46,8,0,0,TAU); c.stroke();
  for(let i=0;i<9;i++){ const a=(i/9)*TAU+.35,x=cx+Math.cos(a)*46,y=cy+Math.sin(a)*8+5+(i%3)*4,f=Math.sin(a)>0? 1 : .7,I=H*(.8+.2*Math.sin(t*1.1+i*2)*mv); c.fillStyle=rgba(mixc([44,36,26],[236,150,74],I*f),1); c.strokeStyle="#8a7558"; c.fill(poly([x-3.5*f,y-5],[x+3.5*f,y-5],[x+8*f,y+6],[x-8*f,y+6])); c.beginPath(); c.moveTo(x,y-5); c.lineTo(x,y-11); c.stroke(); flare(b,x,y+6,15*f,TU,.75*I); } glow(b,cx,cy+14,100,TU,.24*H,54);
  /* שטיפה ירוקה מהעמודים הפנימיים */ for(const s of [-1,1]) for(const j of [0,1]){ const I=L(0,j,2),x=200+s*(j? 136 : 90),y=j? 128 : 146,an=-s*(j? .5 : .3),p=lamp(c,"Wash",x-s*7,y,19,an,GR,I); beam(b,...p,an,150,5,44,GR,1.05*I); flare(b,...p,11,GR,.7*I); } glow(b,200,228,150,GR,.5*L(0,0,1),18);
  /* השער הגדול: זוגיים ואי-זוגיים נעים הפוך אלה מאלה */ for(const s of [-1,1]) [.2,.42,.64,.86].forEach((f,j)=>{ const I=L(2+(j%2),j>1? 1 : 0,2),x=200+s*190*f,y=6+98*f+5,o=j%2? 1 : -1,an=-s*(.2+.24*j)+s*o*mv*.16*Math.sin(t*.8),col=j%2? LM : GR,p=lamp(c,"Beam",x,y,22,an,col,I); beam(b,...p,an,285,2.3,13,col,1.5*I); flare(b,...p,13,col,I); });
  /* אור אחורי שמגיע אל הקהל */ for(let i=0;i<6;i++){ const k=i-2.5,I=L(4,Math.floor(Math.abs(k)),3),x=200+k*30,p=lamp(c,"Pin",x,152+Math.abs(k)*3.4,17,k*.3,COOL,I); beam(b,...p,k*.3+mv*.05*Math.sin(t*.7+i),175,2,22,COOL,1.15*I); flare(b,...p,17,COOL,I); } glow(b,200,284,210,GR,.36*L(4,0,1),24);
  return {crowd:[717,274,rgba([8+8*q,18+20*q,13+12*q],1)],floor:226}; }
/* ---------- פרק 4 (Presets): מסיבת יום. צבע אחד מתחלף בכל סוגי הפנסים ביחד ---------- */
const YE=[255,206,72],TQD=[58,206,200],CRL=[255,112,86];
function day(c,b,q,t,mv){ const L=(i,j,m)=>part(q,i,5,j,m),D=ease(clamp(q*1.5)),W=[YE,CRL,TQD],pt=mv? t*.16+.35 : .35,pi=Math.floor(pt)%3,PR=mixc(W[pi],W[(pi+1)%3],ease(clamp((pt%1)*3-2)));
  const E=ease(clamp((q-.5)/.4)),DK=(a,d,e)=>mixc(mixc(a,d,D),e,E); sky(c,[[0,DK([10,22,32],[24,104,136],[10,44,74])],[.45,DK([22,36,44],[86,160,164],[40,84,104])],[.64,DK([38,40,44],[238,176,104],[176,94,66])],[1,DK([16,18,20],[90,62,44],[44,28,28])]]);
  /* שמש, ים וחול */ const S=L(0,0,1),sy=mix(206,166,D)+16*E; c.save(); c.beginPath(); c.rect(0,0,VW,196); c.clip(); c.fillStyle=rgba(mixc([54,50,48],[255,232,164],D).map((v,i)=>mix(v,[255,176,96][i],E)),1); c.beginPath(); c.arc(200,sy,34,0,TAU); c.fill(); c.restore(); glow(b,200,sy,120,YE,(.5-.25*E)*S); let g=c.createLinearGradient(0,194,0,224); g.addColorStop(0,rgba(DK([18,32,38],[74,160,160],[40,76,92]),1)); g.addColorStop(1,rgba(DK([12,24,30],[24,96,110],[14,44,62]),1)); c.fillStyle=g; c.fillRect(0,196,VW,30);
  for(let i=0;i<9;i++){ const w=26-i*1.2+6*Math.sin(t*1.4*mv+i*2); c.fillStyle=rgba([255,224,150],.5*D*(1-.5*E)*(1-i/11)); c.fillRect(200-w,198+i*3,2*w,1.2); } g=c.createLinearGradient(0,222,0,VH); g.addColorStop(0,rgba(DK([30,28,26],[188,140,92],[104,68,54]),1)); g.addColorStop(1,rgba(DK([10,10,10],[60,40,30],[30,20,20]),1)); c.fillStyle=g; c.fillRect(0,224,VW,VH);
  /* דקלים */ for(const [x,h,s] of [[22,150,1],[382,168,-1],[52,104,-1],[354,96,1]]){ const sw=Math.sin(t*.7+x)*2.4*mv,X=x+s*14+sw,Y=230-h; c.strokeStyle=c.fillStyle=rgba(mixc([9,15,16],[16,46,48],D),1); c.lineCap="round"; c.lineWidth=h/26; c.beginPath(); c.moveTo(x,232); c.quadraticCurveTo(x-s*4,230-h*.5,X,Y); c.stroke(); for(let i=0;i<9;i++){ const a=-Math.PI*(.04+.92*i/8),r=h*.3,ex=X+Math.cos(a)*r*1.05,ey=Y+Math.sin(a)*r*.55+r*.34; c.beginPath(); c.moveTo(X,Y); c.quadraticCurveTo(X+Math.cos(a)*r*.6,Y+Math.sin(a)*r*.85-3,ex+sw,ey); c.quadraticCurveTo(X+Math.cos(a)*r*.5,Y+Math.sin(a)*r*.5+3,X,Y); c.fill(); } }
  /* עמודים ומפרשי צל */ const P=[[84,56],[316,56],[40,92],[360,92],[200,26]]; c.strokeStyle=rgba(mixc([70,66,60],[120,84,58],D),1); c.lineWidth=3.4; for(const [x,y] of P.slice(0,4)){ c.beginPath(); c.moveTo(x,234); c.lineTo(x,y-4); c.stroke(); }
  const sw=k=>Math.sin(t*.8+k)*3*mv; [[[84,56],[200,30],[168,92],CRL,0],[[316,56],[200,30],[232,92],TQD,1],[[40,92],[84,56],[150,112],TQD,2],[[360,92],[316,56],[250,112],CRL,3],[[104,40],[296,40],[200,84],YE,4]].forEach(([A,B,C,col,i])=>{ const I=L(1,i<4? i>>1 : 0,2),E=[C[0],C[1]+sw(i)],g=c.createLinearGradient(A[0],A[1],E[0],E[1]),k=.16+.3*D+.5*I,p=new Path2D(); p.moveTo(...A); p.quadraticCurveTo((A[0]+B[0])/2,(A[1]+B[1])/2+7,...B); p.quadraticCurveTo((B[0]+E[0])/2*.96+200*.04,(B[1]+E[1])/2,...E); p.quadraticCurveTo((A[0]+E[0])/2*.96+200*.04,(A[1]+E[1])/2,...A); g.addColorStop(0,rgba(mixc([26,30,32],col,k),1)); g.addColorStop(1,rgba(mixc([20,24,26],col,k*.66),1)); c.fillStyle=g; c.fill(p); c.strokeStyle=rgba(tint(col,.5),.25+.5*I); c.lineWidth=1; c.stroke(p); });
  /* גרילנדות */ [[40,92,200,104,26],[200,104,360,92,26],[84,56,316,56,66]].forEach(([x1,y1,x2,y2,d],r)=>{ const n=r===2? 15 : 10,pt=f=>[mix(x1,x2,f),mix(y1,y2,f)+d*4*f*(1-f)*.9]; c.strokeStyle=rgba(mixc([80,80,76],[70,52,40],D),1); c.lineWidth=1; c.beginPath(); for(let i=0;i<=24;i++) c[i? "lineTo" : "moveTo"](...pt(i/24)); c.stroke(); for(let i=1;i<n;i++){ const [x,y]=pt(i/n),I=L(2,r===2? 1 : 0,2)*(.72+.28*Math.sin(t*2-i*.7)*mv); c.fillStyle=I>.02? rgba(mixc([90,80,66],[255,238,190],I),1) : "#4b4a45"; c.beginPath(); c.arc(x,y+3.4,2.7,0,TAU); c.fill(); flare(b,x,y+3.4,11,YE,.75*I); } });
  /* עמדה מעץ ורמקולים */ c.lineWidth=1; for(const s of [-1,1]) for(let j=0;j<2;j++){ c.fillStyle="#10191b"; c.strokeStyle=rgba(mixc([60,70,70],[150,170,160],D),.8); const x=200+s*88-18,y=170+j*31; c.fillRect(x,y,36,30); c.strokeRect(x,y,36,30); c.beginPath(); c.arc(x+18,y+15,10.5,0,TAU); c.moveTo(x+22,y+15); c.arc(x+18,y+15,4,0,TAU); c.stroke(); }
  for(let i=0;i<5;i++){ c.fillStyle=rgba(mixc([38,32,28],i%2? [176,116,70] : [198,134,82],.25+.6*D),1); c.fillRect(146+i,206+i*7,108-2*i,6.4); } c.fillStyle="#12181a"; c.fillRect(150,199,100,7); for(const x of [172,228]){ c.beginPath(); c.ellipse(x,199,14,3,0,0,TAU); c.fill(); c.strokeStyle="#9fb0a8"; c.stroke(); }
  /* ה-Preset: ארבעה סוגי פנסים, אותו צבע */ for(let i=0;i<5;i++){ const k=i-2,I=L(3,Math.abs(k),3); b.fillStyle=rgba(PR,.85*I); b.fillRect(200+k*20-8,226-4,16,4); } glow(b,200,240,130,PR,.55*L(3,0,1),16);
  for(const s of [-1,1]){ let I=L(0,0,1); let an=-s*.5,p=lamp(c,"Wash",200+s*116,58,25,an,PR,I); beam(b,...p,an,185,6,42,PR,1.3*I); flare(b,...p,13,PR,.8*I); I=L(3,1,2); an=-s*.86; p=lamp(c,"Spot",200+s*160,96,26,an,PR,I); beam(b,...p,an,210,4,26,PR,1.3*I); flare(b,...p,12,PR,.8*I); }
  for(const s of [-1,1]) for(let j=0;j<2;j++){ const I=L(4,j,2),x=200+s*(126+j*32),an=-s*(.34-.5*j)+mv*s*.12*Math.sin(t*.7+j*2),p=lamp(c,"Beam",x,236,22,an,PR,I,true); beam(b,...p,an,210,2.6,17,PR,1.5*I,true); flare(b,...p,13,PR,.8*I); }
  /* קונפטי */ const Z=L(4,0,1); if(Z>.01) DOTS.forEach(([u,v,s],i)=>{ if(i>54) return; const y=(v*250+t*9*mv)%250,x=u*VW+Math.sin(t*.9+i)*6*mv; c.save(); c.translate(x,y); c.rotate(i+t*.8*mv); c.globalAlpha=Z*.9; c.fillStyle=rgba(tint(W[i%3],.2),1); c.fillRect(-2.2*s,-1.1*s,4.4*s,2.2*s); c.restore(); });
  return {crowd:[2024,272,rgba(mixc([12,16,18],[52,40,38],D),1)],floor:236}; }
/* ---------- פרק 5 (Store, Cue, Go): תיאטרון. המסך נפתח, והאור עובר לאט מקיו לקיו ---------- */
const WRM=[255,214,150],NIT=[72,120,255],DSK=[255,126,52];
function theatre(c,b,q,t,mv){ const L=(i,j,m)=>part(q,i,5,j,m),op=ease(clamp((q-.14)/.4)),F=L(0,0,1),cue=mv? .5+.5*Math.sin(t*.32*Math.min(mv,1.5)-.9) : .7,CY2=mixc(NIT,DSK,ease(cue)*.9); sky(c,[[0,[10,5,6]],[1,[6,3,4]]]);
  /* בתוך הפתח: רקע, סט ורצפה */ const IN=new Path2D(); IN.rect(52,44,296,190); c.save(); c.clip(IN); b.save(); b.clip(IN); const Y=L(1,0,1);
  let g=c.createLinearGradient(0,44,0,206); g.addColorStop(0,rgba(mixc([12,12,18],mixc([10,16,58],CY2,.3),Y),1)); g.addColorStop(1,rgba(mixc([18,16,22],mixc([30,40,110],CY2,.72),Y),1)); c.fillStyle=g; c.fillRect(52,44,296,164); glow(b,200,206,190,CY2,.62*Y,92);
  const M=L(4,0,1); c.fillStyle=rgba(mixc([20,18,26],[255,222,164],M),M>.01? 1 : 0); c.beginPath(); c.arc(250,112,17,0,TAU); c.fill(); glow(b,250,112,52,WRM,.3*M);
  /* עיר של גגות, מדרגות וחלון */ c.fillStyle="#090a12"; c.fill(poly([52,206],[52,158],[84,158],[84,142],[103,126],[122,142],[122,168],[150,168],[150,154],[166,154],[166,176],[188,160],[210,176],[210,186],[262,186],[262,170],[286,152],[310,170],[310,160],[348,160],[348,206])); for(const [x,y] of [[96,146],[106,146],[156,160],[185,172],[278,168],[290,168]]){ c.fillStyle=rgba(mixc([20,18,24],WRM,Y*.9),1); c.fillRect(x,y,5,7); }
  g=c.createLinearGradient(0,204,0,236); g.addColorStop(0,"#20151a"); g.addColorStop(1,"#3a2422"); c.fillStyle=g; c.fillRect(52,205,296,32); c.strokeStyle="rgba(0,0,0,.35)"; c.lineWidth=1; for(let i=-9;i<=9;i++){ c.beginPath(); c.moveTo(200+i*15,205); c.lineTo(200+i*22,236); c.stroke(); }
  c.fillStyle="#171016"; c.strokeStyle=rgba(mixc([66,50,54],[196,150,120],L(2,0,1)),.9); for(let i=0;i<5;i++){ c.fillRect(104+i*9,214-i*10,62-i*9,10.5); c.strokeRect(104+i*9,214-i*10,62-i*9,10.5); }
  glow(b,214,222,70,WRM,.85*L(2,0,1),11); c.strokeStyle=rgba(mixc([80,62,58],[255,226,180],L(2,0,1)),1); c.lineWidth=2; c.beginPath(); c.moveTo(206,190); c.lineTo(206,224); c.moveTo(206,208); c.lineTo(224,208); c.lineTo(224,225); c.moveTo(211,208); c.lineTo(211,220); c.moveTo(206,191); c.lineTo(210,191); c.stroke();
  /* פנס רחוב */ c.lineWidth=2; c.strokeStyle="#4c4046"; c.beginPath(); c.moveTo(286,226); c.lineTo(286,160); c.stroke(); c.fillStyle=rgba(mixc([50,42,40],[255,220,150],L(4,0,1)),1); c.fill(poly([281,160],[291,160],[294,148],[278,148])); flare(b,286,154,24,WRM,.9*L(4,0,1));
  /* שטיפות מהקורה */ for(const s of [-1,1]) for(let j=0;j<2;j++){ const I=L(j? 3 : 4,s<0? 0 : 1,2),x=200+s*(26+j*52),an=-s*(.02+.12*j),p=lamp(c,"Wash",x,64,20,an,CY2,I); beam(b,...p,an,170,5,38,CY2,.85*I); flare(b,...p,9,CY2,.6*I); } c.restore(); b.restore();
  /* המסך: קפלים שנאספים לצדדים */ const wd=150-112*op; for(const s of [-1,1]) for(let i=0;i<11;i++){ const w=wd/11,x=s<0? 50+i*w : 350-(i+1)*w,lit=.2+.7*F+.1*q,sh=.5+.1*Math.sin(t*.7+i)*mv,G=c.createLinearGradient(x,0,x+w,0); G.addColorStop(0,rgba([40*lit+12,5,12],1)); G.addColorStop(sh,rgba([206*lit+16,24*lit+6,40*lit+8],1)); G.addColorStop(1,rgba([46*lit+12,5,12],1)); c.fillStyle=G; c.fillRect(x,44,w+.4,190); c.fillStyle=rgba(mixc([60,40,24],[246,186,96],F),1); c.fillRect(x,226,w-.8*(w>6),4); }
  g=c.createLinearGradient(0,40,0,236); g.addColorStop(0,"rgba(6,2,4,.72)"); g.addColorStop(.6,"rgba(6,2,4,.28)"); g.addColorStop(1,"rgba(6,2,4,0)"); c.fillStyle=g; for(const x of [50,350-wd]) c.fillRect(x,40,wd,196);
  /* מסגרת זהב ווילון עליון */ const au=.28+.5*F+.2*q,GLD=k=>rgba([206*au*k,150*au*k,76*au*k],1); for(const x of [34,350]){ g=c.createLinearGradient(x,0,x+16,0); g.addColorStop(0,GLD(.5)); g.addColorStop(.45,GLD(1.15)); g.addColorStop(1,GLD(.42)); c.fillStyle=g; c.fillRect(x,30,16,208); c.fillStyle=GLD(.9); c.fillRect(x-3,228,22,10); c.fillRect(x-3,44,22,5); } g=c.createLinearGradient(0,18,0,36); g.addColorStop(0,GLD(1.05)); g.addColorStop(1,GLD(.45)); c.fillStyle=g; c.fillRect(28,18,344,17); c.beginPath(); c.ellipse(200,19,34,13,0,Math.PI,TAU); c.fill();
  for(let i=0;i<6;i++){ const x=50+i*50,p=new Path2D(); p.moveTo(x,34); p.lineTo(x+50,34); p.lineTo(x+50,50); p.quadraticCurveTo(x+25,76,x,50); p.closePath(); g=c.createLinearGradient(0,34,0,66); const k=.3+.5*F+.2*q; g.addColorStop(0,rgba([66*k,8,16],1)); g.addColorStop(1,rgba([196*k,26*k,42*k],1)); c.fillStyle=g; c.fill(p); c.strokeStyle=GLD(1.1); c.lineWidth=1.6; c.beginPath(); c.moveTo(x,50); c.quadraticCurveTo(x+25,76,x+50,50); c.stroke(); }
  /* קדמת במה ואורות רגליים */ c.fillStyle="#1a0d0e"; c.fillRect(28,236,344,16); c.strokeStyle=GLD(.9); c.lineWidth=1; c.strokeRect(28,236,344,16); for(let i=0;i<13;i++){ const k=i-6,x=200+k*24,I=F*(.9+.1*Math.sin(t*1.7+i)*mv); c.fillStyle=rgba(mixc([66,48,36],[255,224,160],I),1); c.beginPath(); c.arc(x,237,4.4,Math.PI,TAU); c.fill(); flare(b,x,234,13,WRM,.62*I); } glow(b,200,228,190,WRM,.3*F,40);
  /* פרופילים מהצדדים, 45 מעלות, נפגשים על הכיסא */ for(const s of [-1,1]){ c.strokeStyle="#6b5a50"; c.lineWidth=2.4; c.beginPath(); c.moveTo(200+s*184,250); c.lineTo(200+s*184,52); c.stroke(); for(let j=0;j<2;j++){ const I=L(2,j,2),x=200+s*182,y=62+j*42,p0=[x,y+14],an=Math.atan2(214-p0[0],(j? 214 : 218)-p0[1]),p=lamp(c,"Spot",x,y,27,an,WRM,I); beam(b,...p,an,Math.hypot(214-p[0],220-p[1])*1.08,3,24,WRM,(j? 1.2 : 1.7)*I); flare(b,...p,14,WRM,I); } }
  /* שורות מושבים */ for(const [y,w,k] of [[266,25,1],[284,31,.5]]){ for(let x=-10;x<VW;x+=w+3){ c.fillStyle=rgba([44*k+22*F*k,10*k+3,15*k+4],1); c.beginPath(); c.roundRect(x+(k<1? 9 : 0),y,w,50,[w*.36,w*.36,0,0]); c.fill(); c.strokeStyle=rgba([128,50,50],(.2+.4*F)*k); c.lineWidth=1; c.stroke(); } }
  return {floor:VH}; }
/* ---------- פרק 6 (Tracking): פסטיבל. גל שממשיך מעמודה לעמודה ---------- */
const BL2=[58,104,255],MG=[255,70,176],WT=[222,234,255];
const COLS=[-1,1].flatMap(s=>Array.from({length:8},(_,i)=>({s,i,x:200+s*(62+i*16.4),h:142-i*12-(i%2)*9}))), STARS=(()=>{ const r=seeded(31); return Array.from({length:70},()=>[r()*VW,r()*150,.4+r()*.8]); })();
function heads(c,seed,y,R,col){ const r=seeded(seed); c.fillStyle=col; for(let x=-4;x<VW+6;x+=R*1.9+r()*R){ const Y=y-r()*R; c.beginPath(); c.arc(x,Y,R,0,TAU); c.fill(); c.fillRect(x-R*1.5,Y+R*.9,R*3,30); if(r()<.2){ c.fillRect(x+R,Y-R*2.4,R*.7,R*4); } } }
function festival(c,b,q,t,mv){ const L=(i,j,m)=>part(q,i,5,j,m),wave=i=>.5+.5*Math.sin(t*1.5*mv-i*.62); sky(c,[[0,[5,7,20]],[.55,mixc([10,14,36],[30,26,84],q)],[.78,mixc([16,18,40],[84,36,110],q)],[1,[4,5,12]]]);
  for(const [x,y,s] of STARS){ c.fillStyle=`rgba(210,220,255,${.5*s})`; c.fillRect(x,y,s*1.3,s*1.3); } c.fillStyle="#080a17"; c.beginPath(); c.moveTo(0,214); for(let x=0;x<=VW;x+=20) c.lineTo(x,206-7*Math.sin(x*.021+1)-4*Math.sin(x*.05)); c.lineTo(VW,240); c.lineTo(0,240); c.fill(); c.fillStyle="#0a0b18"; c.fillRect(0,228,VW,VH);
  /* אלומות לשמיים, מראש כל עמודה */ for(const {s,i,x,h} of COLS) if(i%2===0||i===7){ const I=L(3,i,8),an=-s*(.1+i*.085)-s*mv*.16*Math.sin(t*.7-i*.5),col=i%4? MG : BL2,y=228-h,p=lamp(c,"Beam",x,y-1,15,an,col,I,true); beam(b,...p,an,230,2.1,15,col,1.55*I,true); flare(b,...p,11,col,I); }
  /* קו הרקיע: עמודות לד */ for(const {s,i,x,h} of COLS){ const y=228-h; c.fillStyle="#10132a"; c.strokeStyle=rgba(mixc([56,62,104],[120,130,220],q),.9); c.lineWidth=1; c.fillRect(x-6,y,12,h); c.strokeRect(x-6,y,12,h); const I=L(0,i,8),n=Math.floor(h/7); for(let k=0;k<n;k++){ const w=clamp(.18+.95*Math.pow(.5+.5*Math.sin(t*1.5*mv-i*.62-k*.34),2)); b.fillStyle=rgba(mixc(BL2,MG,clamp(k/n*1.1-.1)),I*w*.95); b.fillRect(x-4,228-6-k*7,8,4.6); } glow(b,x,y+h*.5,26,mixc(BL2,MG,.4),.3*I*wave(i),h*.62); }
  /* שער מרכזי: טרפזים זה בתוך זה */ const TZ=k=>poly([200-54+k*9,228],[200-40+k*6.6,62+k*17],[200+40-k*6.6,62+k*17],[200+54-k*9,228]); for(let k=0;k<5;k++){ c.fillStyle=rgba([14+k*5,16+k*4,36+k*10],1); const p=TZ(k); c.fill(p); c.strokeStyle="#4b538f"; c.stroke(p); neon(b,p,k%2? MG : BL2,L(1,4-k,5)*(.55+.45*Math.sin(t*1.5*mv+k*.9)**2),1.5); } flare(b,200,186,50,WT,.5*L(1,0,1)); glow(b,200,150,130,BL2,.32*L(1,0,1));
  /* גג */ truss(c,line(140,54,260,54,14),10,mixc([66,74,110],[140,150,220],q)); c.fillStyle="#0a0c1a"; c.fill(poly([128,49],[272,49],[252,38],[148,38])); c.strokeStyle="#5c66a8"; c.stroke(poly([128,49],[272,49],[252,38],[148,38]));
  for(let i=0;i<6;i++){ const k=i-2.5,I=L(2,Math.floor(Math.abs(k)),3),an=k*.27+mv*.12*Math.sin(t*.9-i*.62),p=lamp(c,"Beam",200+k*21,59,17,an,WT,I); beam(b,...p,an,235,2,15,k%1&&i%2? WT : BL2,1.35*I); flare(b,...p,11,WT,I); }
  /* עמדה */ c.fillStyle="#070914"; c.strokeStyle="#7681c8"; c.fillRect(176,212,48,14); c.strokeRect(176,212,48,14); c.fillStyle="#0c0e1d"; c.fillRect(40,227,320,9); c.strokeRect(40,227,320,9);
  /* סילוני עשן */ for(const s of [-1,1]) for(let j=0;j<3;j++){ const I=L(4,j,3),x=200+s*(66+j*42),f=.72+.28*Math.sin(t*2.3*mv+j*2+s); beam(b,x,230,-s*.05*j,104*f,1.6,11,WT,1.9*I,true); glow(b,x,229,15,WT,.45*I,6); [.45,.68,.88].forEach((u,m)=>glow(b,x+s*u*5*j+Math.sin(t*2*mv+m*2+j)*2,230-104*f*u,8+m*3,WT,.13*I,13)); } glow(b,200,244,230,mixc(BL2,MG,.5),.6*L(4,0,1),20); glow(b,200,238,210,BL2,.45*L(0,0,1),14);
  heads(c,5,246,2.6,mixc([12,14,30],[46,38,104],q).reduce((a,v,i)=>a+(v|0)+(i<2? "," : ")"),"rgb(")); heads(c,9,257,3.8,mixc([9,11,24],[30,26,72],q).reduce((a,v,i)=>a+(v|0)+(i<2? "," : ")"),"rgb("));
  return {crowd:[555,284,rgba([10+8*q,11+6*q,24+22*q],1)],floor:236}; }
const SCN={show,dj,wedding,club,day,theatre,festival};
const BL=cnv(VW*1.5,VH*1.5),BX=BL.getContext("2d"),SM=cnv(50,39),SX=SM.getContext("2d"),VG=(()=>{ const c=cnv(VW,VH),g=c.getContext("2d"),r=g.createRadialGradient(200,150,120,200,150,262); r.addColorStop(0,"rgba(0,0,0,0)"); r.addColorStop(1,"rgba(0,0,0,.62)"); g.fillStyle=r; g.fillRect(0,0,VW,VH); return c; })();
function render(cv,id,q,t,mv=1){ const c=cv.getContext("2d"),k=cv.width/VW; c.setTransform(k,0,0,k,0,0); c.globalCompositeOperation="source-over"; c.globalAlpha=1; BX.setTransform(1,0,0,1,0,0); BX.globalCompositeOperation="source-over"; BX.clearRect(0,0,BL.width,BL.height); BX.setTransform(1.5,0,0,1.5,0,0); BX.globalCompositeOperation="lighter";
  const o=SCN[id](c,BX,q,t,mv);
  if(!o.soft){ BX.globalCompositeOperation="destination-out"; BX.globalAlpha=.6; const s=(t*5*mv)%260; for(const [m,dy] of [[260,0],[260,0]]) for(let x=-s;x<VW;x+=m) BX.drawImage(HAZE,x,dy,m,VH); BX.globalAlpha=1; }
  c.globalCompositeOperation="lighter"; c.drawImage(BL,0,0,VW,VH);
  /* השתקפות על הרצפה */ c.save(); c.beginPath(); c.rect(0,o.floor,VW,VH); c.clip(); c.globalAlpha=.22; c.translate(0,o.floor*1.5); c.scale(1,-.5); c.drawImage(BL,0,0,VW,VH); c.restore();
  SX.globalCompositeOperation="copy"; SX.drawImage(BL,0,0,50,39); c.globalAlpha=.42; c.imageSmoothingQuality="high"; c.drawImage(SM,0,0,VW,VH); c.globalAlpha=1; c.globalCompositeOperation="source-over";
  if(o.crowd) crowd(c,...o.crowd); c.drawImage(VG,0,0); }

/* ---------- מה שהאפליקציה משתמשת בו ---------- */
const NAMES = ["show", "dj", "wedding", "club", "day", "theatre", "festival"]; // לפי מספר הפרק
const still = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const canvas = (cls, w) => { const cv = h("canvas", { class: cls, "aria-hidden": "true" }); cv.width = w; cv.height = Math.round(w * VH / VW); return cv; };

/** תמונה עומדת, למדף */
export function thumb(n, q) { const cv = canvas("thumb", 240); render(cv, NAMES[n], q, 4.2, 1); return cv; }

/** רק האור שהשלב הזה הוסיף: ההפרש בין שתי תמונות של אותו רגע */
function added(id, from, to, t) {
  const a = canvas("", 800), b = canvas("", 800); render(a, id, to, t, 1); render(b, id, from, t, 1);
  const c = a.getContext("2d"); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "difference"; c.drawImage(b, 0, 0); c.restore(); return a;
}
/** החלק החדש מהבהב פעמיים כשהוא נדלק, כדי שיראו מה נוסף */
const FLASH = 1600;
function flash(cv, glow, p) {
  const c = cv.getContext("2d"); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "lighter"; c.globalAlpha = Math.abs(Math.sin(p * 2 * Math.PI));
  c.drawImage(glow, 0, 0); c.drawImage(glow, 0, 0); c.restore();
}

/** במה חיה: נדלקת מ-from אל to. מציירת רק כשהיא על המסך. keep מקבל את המצב, כדי שציור מחדש של המסך לא יתחיל מההתחלה */
export function live(n, from, to, keep) {
  const cv = canvas("stagelive", 800); cv.setAttribute("role", "img"); cv.setAttribute("aria-label", `הבמה של הפרק: ${Math.round(to * 100)}% דלוקה`);
  if (still()) { render(cv, NAMES[n], to, 4.2, 0); keep?.(to); return cv; }
  let q = from, t = 4.2, last = 0, raf = 0, wait = .5, see = false, was = false, glow = null, lit = 0;
  const tick = now => {
    raf = 0; if (cv.isConnected) was = true; else if (was) { io.disconnect(); return; }
    if (!see || document.hidden) return;
    if (last && now - last < 30) { raf = requestAnimationFrame(tick); return; }
    // ההדלקה לפי שעון אמיתי, כדי שבמכשיר איטי היא לא תימשך. התנועה בצעדים קטנים, כדי שלא תקפוץ
    const real = Math.min(.25, (now - last) / 1000 || 0); last = now; t += Math.min(.05, real); wait -= real;
    if (wait <= 0 && q < to) { if (!glow) { glow = added(NAMES[n], from, to, t); lit = now; } q = Math.min(to, q + real * .24); keep?.(q); }
    render(cv, NAMES[n], q, t, 1);
    if (glow && now - lit < FLASH) flash(cv, glow, (now - lit) / FLASH);
    raf = requestAnimationFrame(tick);
  };
  const go = () => { if (!raf && see) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const io = new IntersectionObserver(e => { see = e[e.length - 1].isIntersecting; go(); }); io.observe(cv);
  document.addEventListener("visibilitychange", function wake() { if (was && !cv.isConnected) document.removeEventListener("visibilitychange", wake); else go(); });
  render(cv, NAMES[n], q, t, 1);
  return cv;
}

/** סוף פרק: הבמה המלאה לרגע, ואז קטנה ונכנסת למקום שלה במדף. 2.8 שניות, נגיעה מדלגת. slots = כמה דלוק כל פרק */
export function chapterEnd(n, slots) {
  const calm = still(), big = live(n, 1, 1), row = slots.map((q, i) => { const cv = thumb(i, q); if (i === n && !calm) cv.classList.add("waiting"); return cv; });
  const box = h("button", { type: "button", class: "chapterend", "aria-label": `פרק ${n} הושלם. לדלג`, onclick: () => close() }, h("strong", { class: "complete", dir: "ltr" }, h("i", null, "✓"), ` Chapter ${n} complete`), big, h("span", { class: "slots", dir: "ltr" }, row));
  const timers = [];
  const close = () => { timers.forEach(clearTimeout); box.remove(); removeEventListener("hashchange", close); };
  addEventListener("hashchange", close);
  document.body.append(box); box.focus({ preventScroll: true });
  if (!calm) timers.push(setTimeout(() => {
    const a = big.getBoundingClientRect(), z = row[n].getBoundingClientRect();
    big.animate([{ transform: "none" }, { transform: `translate(${z.left + z.width / 2 - a.left - a.width / 2}px,${z.top + z.height / 2 - a.top - a.height / 2}px) scale(${z.width / a.width})` }], { duration: 800, easing: "ease-in-out", fill: "forwards" })
      .onfinish = () => { row[n].classList.remove("waiting"); big.classList.add("waiting"); };
  }, 1600));
  timers.push(setTimeout(close, calm ? 2500 : 2800));
}
