"use strict";
/* הלופ המובנה. הועתק מ-site/stage/index.html. הסגנון והצלילים נקראים ממה שנבחר בבמה הישנה (SND). */
const STYLES={ // צעדים 0-15 בתיבה של 4 ביטים. bass: [צעד, אורך בצעדים]
  garage:{kick:[0,4,8,12],snare:[4,12],hat:[2,6,10,14,15],bass:[[3,2],[6,1],[10,2],[14,1]]},
  dubstep:{kick:[0,3],snare:[8],hat:[0,2,4,6,8,10,12,14],bass:[[0,6],[8,4],[12,4]]},
  dnb:{kick:[0,10],snare:[4,12],hat:[0,2,4,6,7,8,10,12,14],bass:[[0,10],[10,6]]},
  trap:{kick:[0,7,11],snare:[8],hat:[0,2,4,6,8,10,12,13,14,15],bass:[[0,7],[7,4],[11,5]]},
};
const TRAIN={kick:[0,4,8,12],snare:[],hat:[2,6,10,14],bass:[]};
const ROOTS=[55,43.65,65.41,49]; // A1 F1 C2 G1
let SND={style:"garage",kick:"punch",snare:"clap",hat:"closed",bass:"garage",mute:{}};
let ctx=null, master=null, bus=null, analyser=null, noiseBuf=null, muted=false;
const VOL=.8;

function ensureAudio(){
  if(!ctx){
    ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:"interactive"});
    master=ctx.createGain(); master.gain.value=muted? 0 : VOL; master.connect(ctx.destination);
    bus=ctx.createGain(); bus.connect(master); // כל מה שמתנגן עובר כאן
    analyser=ctx.createAnalyser(); analyser.fftSize=1024; analyser.smoothingTimeConstant=0; analyser.minDecibels=-85; analyser.maxDecibels=-15;
    bus.connect(analyser); // לפני ההשתקה: תחום התגובה למוזיקה עובד גם בשקט
    noiseBuf=ctx.createBuffer(1, ctx.sampleRate*0.4, ctx.sampleRate);
    const d=noiseBuf.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
  }
  if(ctx.state!=="running") ctx.resume();
}
function setMuted(on){ muted=on; if(master) master.gain.setTargetAtTime(on? 0 : VOL, ctx.currentTime, .02); }
function env(g,t,a,peak,d){ g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(peak,t+a); g.gain.exponentialRampToValueAtTime(0.0001,t+a+d); }
function tone(t,type,f0,f1,glide,peak,dec){ const o=ctx.createOscillator(),g=ctx.createGain(); o.type=type; o.frequency.setValueAtTime(f0,t); if(f1) o.frequency.exponentialRampToValueAtTime(f1,t+glide); env(g,t,.003,peak,dec); o.connect(g).connect(bus); o.start(t); o.stop(t+dec+.05); }
function noiseHit(t,type,freq,peak,dec){ const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(); s.buffer=noiseBuf; f.type=type; f.frequency.value=freq; env(g,t,.002,peak,dec); s.connect(f).connect(g).connect(bus); s.start(t); s.stop(t+Math.min(dec+.05,.39)); }
const KICK={ punch:t=>tone(t,"sine",150,45,.12,.9,.28), "808":t=>tone(t,"sine",120,48,.08,.85,.9), sub:t=>tone(t,"sine",90,38,.1,.95,.45) };
const SNARE={
  clap:t=>{ [0,.012,.024].forEach(d=>noiseHit(t+d,"bandpass",1500,.32,.02)); noiseHit(t+.03,"bandpass",1400,.28,.15); },
  snare:t=>{ noiseHit(t,"bandpass",1800,.35,.18); tone(t,"triangle",190,0,0,.18,.1); },
  rim:t=>{ noiseHit(t,"bandpass",3200,.3,.04); tone(t,"square",800,0,0,.06,.02); }};
const HAT={ closed:t=>noiseHit(t,"highpass",8000,.16,.05), open:t=>noiseHit(t,"highpass",7000,.14,.28), shaker:t=>noiseHit(t,"bandpass",6500,.12,.08) };
const BASS={
  wobble:(t,f,len,spb)=>{ const o=ctx.createOscillator(),fl=ctx.createBiquadFilter(),g=ctx.createGain(),l=ctx.createOscillator(),lg=ctx.createGain();
    o.type="sawtooth"; o.frequency.value=f; fl.type="lowpass"; fl.Q.value=9; fl.frequency.value=420;
    l.frequency.value=2/spb; lg.gain.value=360; l.connect(lg).connect(fl.frequency);
    env(g,t,.01,.32,len); o.connect(fl).connect(g).connect(bus); o.start(t); l.start(t); o.stop(t+len+.05); l.stop(t+len+.05); },
  reese:(t,f,len)=>{ const fl=ctx.createBiquadFilter(),g=ctx.createGain(); fl.type="lowpass"; fl.frequency.setValueAtTime(260,t); fl.frequency.linearRampToValueAtTime(700,t+len); fl.Q.value=3;
    env(g,t,.02,.22,len); fl.connect(g).connect(bus);
    [1,1.007].forEach(m=>{ const o=ctx.createOscillator(); o.type="sawtooth"; o.frequency.value=f*m; o.connect(fl); o.start(t); o.stop(t+len+.05); }); },
  "808":(t,f,len)=>tone(t,"sine",f*1.5,f,.05,.6,Math.max(len,.3)),
  garage:(t,f,len)=>{ const o=ctx.createOscillator(),fl=ctx.createBiquadFilter(),g=ctx.createGain(); o.type="square"; o.frequency.value=f*2; fl.type="lowpass"; fl.Q.value=4;
    fl.frequency.setValueAtTime(1600,t); fl.frequency.exponentialRampToValueAtTime(260,t+len); env(g,t,.005,.2,len); o.connect(fl).connect(g).connect(bus); o.start(t); o.stop(t+len+.05); }};
function voices(st,t,spb){
  // לופ אימון (תגובה למוזיקה): קיק על הביט והיי-האט בין הביטים, כדי שבס וגבוהים יהיו נפרדים
  const train=MUS.train, sty=train? TRAIN : STYLES[SND.style]||STYLES.garage, s=st%16, bar=(st>>4)%4, M=train? {} : SND.mute||{};
  if(!M.kick && sty.kick.includes(s)) (KICK[SND.kick]||KICK.punch)(t);
  if(!M.snare && sty.snare.includes(s)) (SNARE[SND.snare]||SNARE.clap)(t);
  if(!M.hat && sty.hat.includes(s)) (HAT[SND.hat]||HAT.closed)(t);
  if(!M.bass){ const bb=sty.bass.find(x=>x[0]===s); if(bb) (BASS[SND.bass]||BASS.garage)(t, ROOTS[bar], bb[1]*spb/4*.95, spb); }
}

// השעון של הביטים. נשען על performance.now ולא על שעון האודיו, כדי שהמטרה תתקדם גם אם הדפדפן לא פתח את הקול
const MUS={bpm:118, t0:0, at:0, n:0, timer:null, train:false, source:"loop", buf:null, fileName:"", node:null, stream:null, mic:null};
function pump(){
  const spb=60/MUS.bpm;
  while(MUS.at + MUS.n*spb/4 < ctx.currentTime + .15){ voices(MUS.n, MUS.at+MUS.n*spb/4, spb); MUS.n++; }
}
// מקור הסאונד: "loop" (מובנה), "file" (קובץ מהטלפון, לא עולה לשום מקום), "mic" (רק בבחירה מפורשת, ולא מושמע)
function startMusic(bpm, train){
  ensureAudio(); stopMusic(); MUS.train=!!train;
  if(train && MUS.source==="file" && MUS.buf){
    MUS.node=ctx.createBufferSource(); MUS.node.buffer=MUS.buf; MUS.node.loop=true; MUS.node.connect(bus); MUS.node.start();
    MUS.bpm=bpm; MUS.t0=performance.now()/1000; return;
  }
  if(train && MUS.source==="mic"){ MUS.bpm=bpm; MUS.t0=performance.now()/1000; openMic(); return; }
  MUS.bpm=bpm; MUS.at=ctx.currentTime+.2; MUS.t0=performance.now()/1000+.2+(ctx.outputLatency||ctx.baseLatency||0); MUS.n=0;
  MUS.timer=setInterval(pump,25); pump();
}
function stopMusic(){
  if(MUS.timer){ clearInterval(MUS.timer); MUS.timer=null; }
  if(MUS.node){ try{ MUS.node.stop(); }catch(e){} MUS.node.disconnect(); MUS.node=null; }
  closeMic();
}
let micWanted=false;
async function openMic(){
  micWanted=true;
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
    if(!micWanted){ stream.getTracks().forEach(t=>t.stop()); return; } // יצאו בינתיים
    MUS.stream=stream; MUS.mic=ctx.createMediaStreamSource(stream); MUS.mic.connect(analyser); // לא לרמקול
  }catch(e){ if(micWanted){ setMsg("אין גישה למיקרופון. חוזרים ללופ.", true); MUS.source="loop"; startMusic(MUS.bpm, true); renderTools(); } }
}
function closeMic(){ micWanted=false; if(MUS.stream){ MUS.stream.getTracks().forEach(t=>t.stop()); MUS.mic.disconnect(); MUS.stream=MUS.mic=null; } }
function beatPos(){ return (performance.now()/1000-MUS.t0)*MUS.bpm/60; }
