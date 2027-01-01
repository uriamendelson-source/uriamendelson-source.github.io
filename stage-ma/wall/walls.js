"use strict";
/* קירות הלד של הפרקים (אוריה, 1.1; 4 ו-5 מ-"במות נוספות"): בכל פרק קיר אחר, והוא נבנה ארון אחרי ארון. פרק ריק = במה חשוכה.
   הציורים מ-תצוגות/סבב החלטות 6 - במות (1.1).html, בלי שום ייבוא מהקונסולה. קנבס בלבד, בלי תמונות. */
const Walls=(()=>{
const VW=400,VH=310,TAU=Math.PI*2,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,k)=>a+(b-a)*k,rgba=(c,a)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`,tint=(c,k)=>c.map(v=>mix(v,255,k));
const cnv=(w,h)=>{ const c=document.createElement("canvas"); c.width=w; c.height=h; return c; };
const seeded=s=>()=>{ s=(s*16807)%(2**31-1); return s/(2**31-1); };
function glow(b,x,y,r,col,a,ry){ if(a<.005) return; b.save(); b.translate(x,y); if(ry) b.scale(1,ry/r); const g=b.createRadialGradient(0,0,0,0,0,r); g.addColorStop(0,rgba(col,a)); g.addColorStop(.3,rgba(col,a*.45)); g.addColorStop(1,rgba(col,0)); b.fillStyle=g; b.fillRect(-r,-r,2*r,2*r); b.restore(); }
function truss(c,pts,w,col){ // pts = קו מרכז. שני מוטות ואלכסונים
  const A=[],B=[]; pts.forEach((p,i)=>{ const q=pts[Math.max(0,i-1)],r=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(r[0]-q[0],r[1]-q[1])||1,nx=-(r[1]-q[1])/l*w/2,ny=(r[0]-q[0])/l*w/2; A.push([p[0]+nx,p[1]+ny]); B.push([p[0]-nx,p[1]-ny]); });
  c.lineJoin="round"; c.strokeStyle=rgba(col,.5); c.lineWidth=.7; c.beginPath(); A.forEach((p,i)=>{ const q=(i%2? A : B)[i]; i? c.lineTo(...q) : c.moveTo(...q); }); c.stroke(); c.beginPath(); A.forEach((p,i)=>{ const q=(i%2? B : A)[i]; i? c.lineTo(...q) : c.moveTo(...q); }); c.stroke();
  c.strokeStyle=rgba(col,.95); c.lineWidth=1.3; for(const L of [A,B]){ c.beginPath(); L.forEach((p,i)=>i? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); } }
const line=(x1,y1,x2,y2,n)=>Array.from({length:n+1},(_,i)=>[mix(x1,x2,i/n),mix(y1,y2,i/n)]);
function crowd(c,seed,y,col){ const r=seeded(seed); for(const [dy,s,k] of [[0,.8,.55],[12,1.08,1]]){ c.fillStyle=k===1? "#04070a" : col; for(let x=-8;x<410;x+=15*s+r()*5){ const h=r()*7,R=(5+r()*1.4)*s,Y=y+dy-h; c.beginPath(); c.ellipse(x,Y,R*.88,R*1.08,0,0,TAU); c.fill(); c.beginPath(); c.moveTo(x-R*2.1,VH+4); c.quadraticCurveTo(x-R*2,Y+R*1.5,x-R*.5,Y+R*1.1); c.lineTo(x+R*.5,Y+R*1.1); c.quadraticCurveTo(x+R*2,Y+R*1.5,x+R*2.1,VH+4); c.fill(); if(r()<.13){ c.strokeStyle=c.fillStyle; c.lineWidth=3.2*s; c.lineCap="round"; c.beginPath(); c.moveTo(x+R*1.5,Y+R*2); c.quadraticCurveTo(x+R*2.6,Y,x+R*(1.4+r()),Y-R*2.4); c.stroke(); } } } }
const PW=110,PH=52,PIX=cnv(PW,PH),PXC=PIX.getContext("2d"),PIM=PXC.createImageData(PW,PH),LEDT=cnv(PW*6,PH*6),LC=LEDT.getContext("2d"),DOT=(()=>{ const c=cnv(PW*6,PH*6),g=c.getContext("2d"); for(let y=0;y<PH;y++) for(let x=0;x<PW;x++){ g.beginPath(); g.arc(x*6+3,y*6+3,2.35,0,TAU); g.fill(); } return c; })();
const ramp=(S,v)=>{ v=clamp(v)*(S.length-1); const i=Math.min(S.length-2,v|0),k=v-i; return [0,1,2].map(j=>mix(S[i][j],S[i+1][j],k)); };
const RA=[[4,18,24],[8,52,62],[22,108,108],[104,160,120],[226,206,140]],RB=[[10,6,24],[50,24,88],[150,40,100],[232,100,92],[250,196,140]];
const FIELD={ /* x: -1..1, y: -.5...5, d = כמה מהרעיון כבר נבנה */
 waves:(x,y,t,d)=>{ const w=y*7+1.7*d*Math.sin(x*2.6+t*.5)+.9*d*Math.sin(x*5.3-t*.36+y*3),v=.5+.5*Math.sin(w*2.2-t*.8),e=Math.pow(v,1.6)*(.45+.55*(.5+.5*Math.sin(x*1.7+w*.5+t*.3))); return ramp(RA,.05+e*(.5+.5*d)+.1*d*Math.sin(w*6.6-t*.5)*e); },
 kaleid:(x,y,t,d)=>{ const r=Math.hypot(x*1.03,y),a=Math.atan2(y,x*1.03)+t*.05,n=2+Math.round(d*3)*2,p=Math.cos(n*a),v=.5+.5*Math.sin(r*21-t*1.1+2.1*p*d*(.5+r)),k=.5+.5*Math.cos(2*n*a+Math.sin(r*12-t*.6)*2.4),e=.5+.5*Math.sin(r*46+t*.8-3*p); return ramp(RB,clamp(v*v*(.42+.42*k*d)+.16*e*v*d+.4*Math.exp(-r*r*60)-.1*r)); },
 sun:(x,y,t,d)=>{ const hy=.13,sy=mix(.32,-.12,d),R=.25,sd=Math.hypot(x*1.36,y-sy); if(y<hy){ let c=ramp([[10,14,44],[60,28,84],[190,70,96],[255,164,92]],clamp((y+.5)/.63)**1.5*(.4+.6*d)); if(sd<R){ c=ramp([[255,226,168],[255,176,92],[244,98,84]],(y-sy)/R*.5+.5); } else { const h=Math.exp(-(sd-R)*7)*d*.55; c=c.map((v,i)=>v+[255,140,80][i]*h); const st=Math.sin(Math.floor((x+1)*54)*91.7+Math.floor((y+.5)*50)*47.3)*43758.5; if(st-Math.floor(st)>.985&&y<-.12) c=c.map(v=>v+150*(.5+.5*Math.sin(t*1.6+st))*(1-d*.3)); } return c; }
   const z=1/(y-hy+.05),rp=Math.sin(z*5.4-t*1.3+Math.sin(x*6+z)*1.2),near=Math.exp(-(x*x)/(.035+.12*(y-hy)*3)); return ramp([[8,14,40],[44,34,86],[232,104,92],[255,214,150]],clamp(.13+.1*rp+near*d*(.35+.5*Math.max(0,rp)))); } };
const WALLS={waves:{h:x=>146,top:x=>46},kaleid:{h:x=>Math.abs(x)<.4? 172 : 172-86*(Math.abs(x)-.4),top:x=>Math.abs(x)<.4? 30 : 30+43*(Math.abs(x)-.4)},sun:{h:x=>128+62*x*x,top:x=>50-34*x*x}};
const ORD=[7,6,8,5,9,2,1,3,0,4];
function wall(id){ return (c,b,q,t,mv)=>{ const W=WALLS[id],x0=22,ww=356,n=q*10,d=1,pan=(i,j)=>clamp(n-ORD.indexOf(j*5+i)); const T=mv? t : 3; let av=[0,0,0];
  let g=c.createLinearGradient(0,0,0,VH); g.addColorStop(0,"#080b0d"); g.addColorStop(1,"#10161a"); c.fillStyle=g; c.fillRect(0,0,VW,VH); g=c.createLinearGradient(0,214,0,VH); g.addColorStop(0,"#131a1e"); g.addColorStop(1,"#05080a"); c.fillStyle=g; c.fillRect(0,216,VW,VH);
  truss(c,line(8,14,392,14,44),9,[74,92,98]); c.strokeStyle="#4a5b61"; c.lineWidth=1; for(const u of [-.8,-.3,.3,.8]){ c.beginPath(); c.moveTo(200+u*178,18); c.lineTo(200+u*178,W.top(u)); c.stroke(); }
  for(let y=0,k=0;y<PH;y++) for(let x=0;x<PW;x++,k+=4){ const u=(x+.5)/PW*2-1,v=(y+.5)/PH-.5,p=pan(Math.min(4,x/22|0),y<26? 0 : 1),f=p>0? FIELD[id](u,v,T,d) : [0,0,0]; for(let j=0;j<3;j++){ const e=x%22<1||y%26<1? 14 : 0,z=mix([17,24,28][j]+e,f[j],p); PIM.data[k+j]=z; if(p) av[j]+=z; } PIM.data[k+3]=255; } PXC.putImageData(PIM,0,0); av=av.map(v=>v/(PW*PH));
  LC.globalCompositeOperation="source-over"; LC.imageSmoothingEnabled=false; LC.fillStyle="#05080a"; LC.globalAlpha=1; LC.fillRect(0,0,PW*6,PH*6); LC.drawImage(PIX,0,0,PW*6,PH*6); LC.globalCompositeOperation="destination-in"; LC.drawImage(DOT,0,0); LC.globalCompositeOperation="destination-over"; LC.globalAlpha=.42; LC.drawImage(PIX,0,0,PW*6,PH*6); LC.globalAlpha=1; LC.fillStyle="#05080a"; LC.fillRect(0,0,PW*6,PH*6);
  const N=PW; for(let i=0;i<N;i++){ const u=(i+.5)/N*2-1,X=x0+i*ww/N,h=W.h(u),y=W.top(u); c.drawImage(LEDT,i*6,0,6,PH*6,X,y,ww/N+.3,h); b.globalAlpha=.2; b.drawImage(PIX,i,0,1,PH,X,y,ww/N+.3,h); b.globalAlpha=1; }
  /* תפרים בין הארונות */ c.strokeStyle="rgba(4,7,9,.85)"; c.lineWidth=1.2; for(let i=0;i<=5;i++){ const u=clamp(i/5*2-1,-.999,.999),X=x0+i*ww/5; c.beginPath(); c.moveTo(X,W.top(u)); c.lineTo(X,W.top(u)+W.h(u)); c.stroke(); } for(const f of [0,.5,1]){ c.beginPath(); for(let i=0;i<=40;i++){ const u=i/20-1,X=x0+(u+1)/2*ww,y=W.top(u)+W.h(u)*f; i? c.lineTo(X,y) : c.moveTo(X,y); } c.strokeStyle=f===.5? "rgba(4,7,9,.85)" : "#516269"; c.stroke(); }
  glow(b,200,120,260,av,.22); glow(b,200,238,230,av,.8,44); c.fillStyle="#080c0e"; c.strokeStyle="#46575d"; c.beginPath(); c.moveTo(36,228); c.lineTo(364,228); c.lineTo(376,240); c.lineTo(24,240); c.closePath(); c.fill(); c.stroke();
  return {crowd:[4321,280,"#0b1114"],floor:222,soft:1}; }; }
const BL=cnv(VW*1.5,VH*1.5),BX=BL.getContext("2d"),SM=cnv(50,39),SX=SM.getContext("2d"),VG=(()=>{ const c=cnv(VW,VH),g=c.getContext("2d"),r=g.createRadialGradient(200,150,120,200,150,262); r.addColorStop(0,"rgba(0,0,0,0)"); r.addColorStop(1,"rgba(0,0,0,.62)"); g.fillStyle=r; g.fillRect(0,0,VW,VH); return c; })();
// פרקים 4 ו-5: מ-תצוגות/במות נוספות (1.1).html
const ease=x=>x*x*(3-2*x);
const RL=[[8,10,44],[22,38,150],[60,96,255],[150,176,255],[255,240,250]],RT=[[6,14,8],[22,58,18],[120,190,40],[214,250,90],[252,255,224]];
FIELD.liquid=(x,y,t,d)=>{ let s=0; const X=x*1.33+.1*Math.sin(y*5+t*.5),Y=y+.06*Math.sin(x*6-t*.4); for(let i=0;i<9;i++){ const a=i*2.4,px=(i-4)*.31+.22*Math.sin(t*(.22+.02*i)+a*1.7),py=.34*Math.cos(t*(.3-.015*i)+a),r=.185+.05*Math.sin(i*3.1+1); s+=r*r/((X-px)**2+(Y-py)**2+.012); } const e=ease(clamp((s-1.12)*2.6)),k=clamp((s-1.2)*.5),band=.5+.5*Math.sin(s*7-t*.9); return ramp(RL,clamp(.04+.17*clamp(s*.8)**2+d*(.34*e+.42*e*k+.1*e*band))); };
WALLS.liquid={h:x=>134,top:x=>28+62*x*x};
FIELD.tunnel=(x,y,t,d)=>{ const X=(Math.abs(x)-.5)*1.05,a=Math.atan2(y,X),r=Math.hypot(X,y)+1e-4,tw=t*.16+.52+Math.log(r)*.16*d,n=TAU/3,p=((a+tw)%n+n)%n-n/2,R=r*Math.cos(p)/Math.cos(n/2)*.62,z=Math.log(R+.012)*3.1-t*.5,f=z-Math.floor(z),inv=Math.floor(z)&1,edge=clamp(Math.min(f,1-f)*9); const v=inv? .1+.14*(1-f) : .5+.42*f; return ramp(RT,clamp(v*edge*(.55+.45*d)+.85*Math.exp(-r*r*70))); };
WALLS.tunnel={h:x=>172-156*Math.abs(Math.abs(x)-.5),top:x=>26+78*Math.abs(Math.abs(x)-.5)};
const IDS=["waves","kaleid","sun","liquid","tunnel"], SCENE=Object.fromEntries(IDS.map(id=>[id,wall(id)]));
// q = 0..1: כמה ארונות דולקים (מתוך עשרה). t = שניות
function render(cv,id,q,t,mv=1){
  const c=cv.getContext("2d"), k=cv.width/VW; c.setTransform(k,0,0,k,0,0); c.globalCompositeOperation="source-over"; c.globalAlpha=1;
  BX.setTransform(1,0,0,1,0,0); BX.globalCompositeOperation="source-over"; BX.clearRect(0,0,BL.width,BL.height); BX.setTransform(1.5,0,0,1.5,0,0); BX.globalCompositeOperation="lighter";
  const o=SCENE[id](c,BX,q,t,mv);
  c.globalCompositeOperation="lighter"; c.drawImage(BL,0,0,VW,VH);
  c.save(); c.beginPath(); c.rect(0,o.floor,VW,VH); c.clip(); c.globalAlpha=.22; c.translate(0,o.floor*1.5); c.scale(1,-.5); c.drawImage(BL,0,0,VW,VH); c.restore(); // השתקפות על הרצפה
  SX.globalCompositeOperation="copy"; SX.drawImage(BL,0,0,50,39); c.globalAlpha=.42; c.imageSmoothingQuality="high"; c.drawImage(SM,0,0,VW,VH); c.globalAlpha=1; c.globalCompositeOperation="source-over";
  crowd(c,...o.crowd); c.drawImage(VG,0,0);
}
// כמה ארונות דולקים אחרי done שלבים מתוך len. כל שלב מוסיף: עד עשרה שלבים לפחות ארון שלם חדש, ובפרק ארוך יותר חלק מארון
const lit=(done,len)=> done>=len? 10 : len<=10? Math.round(10*done/len) : 10*done/len;
return {IDS, render, lit, VW, VH};
})();
