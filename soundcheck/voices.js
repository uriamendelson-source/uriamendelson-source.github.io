// סאונדצ'ק: הצלילים של הליינים (29.12). הכול מסונתז כאן, בלי דגימות.
// Voices.play(ctx, out, voice, t, {n, d}): n = תו MIDI או מערך (אקורד), d = אורך בשניות. תופים מתעלמים משניהם.
// רמקול של טלפון כמעט לא מנגן מתחת ל-150Hz, ולכן לקיק ולבס יש גם צלילים עליונים.
"use strict";
(function(){
  const noises=new WeakMap();
  function noise(ctx){
    if(!noises.has(ctx)){ const b=ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d=b.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; noises.set(ctx,b); }
    return noises.get(ctx);
  }
  const hz = m => 440*Math.pow(2,(m-69)/12);
  // מעטפת: עלייה של 3ms, החזקה (hold), ודעיכה (len)
  function env(ctx, out, t, peak, len, hold=0){
    const g=ctx.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(peak,t+.003);
    if(hold) g.gain.setValueAtTime(peak,t+.003+hold);
    g.gain.exponentialRampToValueAtTime(.0001,t+.003+hold+len); g.connect(out); return g;
  }
  function osc(ctx, to, t, type, from, end, len){
    const o=ctx.createOscillator(); o.type=type; o.frequency.setValueAtTime(from,t); if(end!==from) o.frequency.exponentialRampToValueAtTime(end,t+len*.55);
    o.connect(to); o.start(t); o.stop(t+len+.05);
  }
  function hiss(ctx, out, t, kind, freq, peak, len, q=.7){
    const s=ctx.createBufferSource(), f=ctx.createBiquadFilter(); s.buffer=noise(ctx); f.type=kind; f.frequency.value=freq; f.Q.value=q;
    s.connect(f).connect(env(ctx,out,t,peak,len)); s.start(t, Math.random()*.3); s.stop(t+len+.05);
  }
  const V = {
    kick(ctx,out,t){ osc(ctx, env(ctx,out,t,.85,.24), t, "sine", 165, 48, .24); osc(ctx, env(ctx,out,t,.3,.07), t, "triangle", 420, 110, .07); hiss(ctx,out,t,"highpass",2500,.12,.012); },
    snare(ctx,out,t){ hiss(ctx,out,t,"bandpass",1900,.6,.16); osc(ctx, env(ctx,out,t,.3,.1), t, "triangle", 210, 165, .1); },
    clap(ctx,out,t){ for(const [d,p,l] of [[0,.4,.012],[.011,.45,.012],[.023,.6,.15]]) hiss(ctx,out,t+d,"bandpass",1350,p,l,1.1); },
    hat(ctx,out,t){ hiss(ctx,out,t,"highpass",8000,.22,.045); },
    openhat(ctx,out,t){ hiss(ctx,out,t,"highpass",7200,.24,.13); },
    tom(ctx,out,t){ osc(ctx, env(ctx,out,t,.65,.28), t, "sine", 190, 95, .28); osc(ctx, env(ctx,out,t,.15,.08), t, "triangle", 380, 190, .08); },
    cym(ctx,out,t){ hiss(ctx,out,t,"highpass",4500,.28,.8); },
    bass(ctx,out,t,m,d){
      const f=ctx.createBiquadFilter(); f.type="lowpass"; f.Q.value=3; f.frequency.setValueAtTime(1900,t); f.frequency.exponentialRampToValueAtTime(420,t+.13);
      f.connect(env(ctx,out,t,.34,.05,Math.max(.03,d-.05))); osc(ctx,f,t,"sawtooth",hz(m),hz(m),d+.05); osc(ctx,f,t,"square",hz(m+12),hz(m+12),d+.05);
    },
    piano(ctx,out,t,m,d){ [1,.45,.2,.1].forEach((a,i)=>osc(ctx, env(ctx,out,t,.24*a,Math.max(.25,d)*(1-i*.15)), t, "sine", hz(m)*(i+1), hz(m)*(i+1), Math.max(.25,d))); },
    guitar(ctx,out,t,m,d){
      const f=ctx.createBiquadFilter(), len=Math.max(.3,d); f.type="lowpass"; f.frequency.setValueAtTime(3800,t); f.frequency.exponentialRampToValueAtTime(700,t+.25);
      f.connect(env(ctx,out,t,.2,len)); osc(ctx,f,t,"sawtooth",hz(m),hz(m),len); osc(ctx,f,t,"triangle",hz(m)*2,hz(m)*2,len);
    }
  };
  // ספירה לפני שמתחילים: בלוק עץ, צליל שלא דומה לשום תפקיד
  function count(ctx,out,t,first){ osc(ctx, env(ctx,out,t,.3,.05), t, "sine", first? 1500 : 1050, first? 1500 : 1050, .05); }
  function play(ctx, out, voice, t, {n=45, d=.3}={}){
    const notes=Array.isArray(n)? n : [n]; let to=out;
    if(notes.length>1){ to=ctx.createGain(); to.gain.value=1/Math.sqrt(notes.length); to.connect(out); } // אקורד באותה עוצמה כמו תו אחד
    if(V[voice].length<4) V[voice](ctx,to,t); else notes.forEach(m=>V[voice](ctx,to,t,m,d));
  }
  window.Voices = {play, count};
})();
