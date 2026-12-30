"use strict";
/* מנוע הקיר: Hydra על canvas#wall, וההגנות מקריסת GPU שנלמדו ב-Pixel (PowerVR). הועתק מ-site/stage/index.html.
   (1) regl לא מוחק shader שהוידר, ולכן בונים את Hydra מחדש כשיש יותר מ-WALL_CAP.
   (2) מציירים ב-1 פיקסל לכל פיקסל CSS, ועד WALL_PIXELS בסך הכול: פריסה עם קיר גדול לא תעמיס על ה-GPU יותר ממה שנבדק.
   (3) context שאבד: בונים מחדש כשהדפדפן מחזיר אותו, ובינתיים אומרים את זה על הקיר.
   (4) כלל noise (levels.js). (5) precision highp. */
const WALL_CAP = 40;
const WALL_PIXELS = 160000; // בבמה הישנה: בערך 412x340
let hydra=null, H=null, wallOK=true, wallLast=null, wallResets=0;
const $ = id => document.getElementById(id);

function wallSize(cv){
  const w=cv.clientWidth||360, h=cv.clientHeight||220, r=Math.min(1, Math.sqrt(WALL_PIXELS/(w*h)));
  return [Math.round(w*r), Math.round(h*r)];
}
function wallDown(on){ $("wallDown").hidden=!on; }
function watchWall(cv){
  if(cv._watched) return; cv._watched=true;
  cv.addEventListener("webglcontextlost", ()=>wallDown(true));
  cv.addEventListener("webglcontextrestored", ()=>{ wallDown(false); resetHydra(); if(wallLast) wallLast(); });
}
function initHydra(){
  if(hydra||!wallOK) return;
  const cv=$("wall"); watchWall(cv);
  const [w,h]=wallSize(cv); cv.width=w; cv.height=h;
  const realEval=globalThis.eval;
  globalThis.eval=code=>{ if(String(code).trim()) throw new Error("blocked"); }; // Hydra מריץ eval של "" בעלייה. שום דבר אחר לא עובר
  try{
    // highp: בלי זה Hydra משתמש ב-mediump באנדרואיד (16 ביט), ו-noise ו-modulate נשברים בטלפון ולא במחשב
    hydra=new Hydra({canvas:cv, width:w, height:h, detectAudio:false, makeGlobal:false, enableStreamCapture:false, autoLoop:false, precision:"highp"});
    H=hydra.synth;
  }catch(e){ wallOK=false; hydra=null; wallDown(true); } // אין WebGL (כרום חוסם אחרי קריסות GPU)
  finally{ globalThis.eval=realEval; }
}
function resetHydra(){ wallResets++; if(hydra){ try{ hydra.regl.destroy(); }catch(e){} } hydra=null; H=null; initHydra(); }
function wallRoom(){ if(hydra && hydra.regl.stats.shaderCount>WALL_CAP) resetHydra(); }
function fitWall(){ // כשהפריסה או כיוון המסך משתנים
  if(!hydra) return; const cv=$("wall"); if(!cv.clientWidth) return;
  const [w,h]=wallSize(cv); if(w!==cv.width || h!==cv.height) hydra.setResolution(w,h);
}

// תחליף קל ל-noise (value noise). כבוי כברירת מחדל: ?safenoise=1 מדליק, והבדיקה העצמית מנסה אותו על קיר שתקע
let SAFE_NOISE = /[?&]safenoise=1/.test(location.search);
const SAFE_GLSL=`vec3 p=vec3(_st*scale, offset*time); vec3 i=mod(floor(p),289.0); vec3 f=fract(p); f=f*f*(3.0-2.0*f);
  vec3 k=vec3(12.9898,78.233,37.719);
  float a=fract(sin(dot(i,k))*43758.5453), b=fract(sin(dot(i+vec3(1.,0.,0.),k))*43758.5453);
  float c=fract(sin(dot(i+vec3(0.,1.,0.),k))*43758.5453), d=fract(sin(dot(i+vec3(1.,1.,0.),k))*43758.5453);
  float e=fract(sin(dot(i+vec3(0.,0.,1.),k))*43758.5453), g=fract(sin(dot(i+vec3(1.,0.,1.),k))*43758.5453);
  float h=fract(sin(dot(i+vec3(0.,1.,1.),k))*43758.5453), j=fract(sin(dot(i+vec3(1.,1.,1.),k))*43758.5453);
  float n=mix(mix(mix(a,b,f.x),mix(c,d,f.x),f.y), mix(mix(e,g,f.x),mix(h,j,f.x),f.y), f.z);
  return vec4(vec3(n*2.0-1.0), 1.0);`;
function noiseFn(){ if(!SAFE_NOISE) return H.noise;
  if(!H.safenoise) H.setFunction({name:"safenoise", type:"src", inputs:[{type:"float",name:"scale",default:10},{type:"float",name:"offset",default:.1}], glsl:SAFE_GLSL});
  return H.safenoise; }

// הגוון: שם מהרשימה, או שלושה מספרים (מהקיר החופשי)
const tintRGB = p => Array.isArray(p.tint)? p.tint : p.tint&&Object.hasOwn(TINT,p.tint)? TINT[p.tint] : null;
const wallSrc = p => p.src==="shape"? `shape(${p.sides}, 0.4, ${p.soft})` : p.src==="noise"? `noise(${p.scale}, ${p.nspd})` : `osc(${p.freq}, ${p.sync}, ${p.offset})`;
const wallCode = p => wallSrc(p) + (p.rot||p.ang?`.rotate(${p.ang}, ${p.rot})`:"") + (p.kal&&p.src!=="shape"?`.kaleid(${p.kal})`:"")
  + (tintRGB(p)?`.color(${tintRGB(p).join(", ")})`:"") + (p.inv?`.invert(${p.inv})`:"") + (useMod(p)?`.modulate(noise(3), ${p.mod})`:"") + ".out()";

function wallDraw(p){
  wallRoom(); if(!H) return; wallLast=()=>wallDraw(p);
  const N=noiseFn();
  let c= p.src==="shape"? H.shape(p.sides,.4,p.soft) : p.src==="noise"? N(p.scale,p.nspd) : H.osc(p.freq,p.sync,p.offset);
  if(p.rot||p.ang) c=c.rotate(p.ang,p.rot);
  if(p.kal && p.src!=="shape") c=c.kaleid(p.kal);
  if(tintRGB(p)) c=c.color(...tintRGB(p));
  if(p.inv) c=c.invert(p.inv);
  if(useMod(p)) c=c.modulate(N(3),p.mod);
  c.out();
}
