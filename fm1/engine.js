// מנוע FM לפי המבנה של DX7 (32 אלגוריתמים, מעטפות ורמות). הטבלאות: msfa, Google, Apache 2.0. קירוב: בלי LFO, מעטפת גובה ואפקטים.
const ALG=[[193,17,17,20,1,20],[1,17,17,20,193,20],[193,17,20,1,17,20],[65,17,148,1,17,20],[193,20,1,20,1,20],[65,148,1,20,1,20],[193,17,5,20,1,20],[1,17,197,20,1,20],[1,17,5,20,193,20],[1,5,20,193,17,20],[193,5,20,1,17,20],[1,5,5,20,193,20],[193,5,5,20,1,20],[193,5,17,20,1,20],[1,5,17,20,193,20],[193,17,2,37,5,20],[1,17,2,37,197,20],[1,17,17,197,5,20],[193,20,20,1,17,20],[1,5,20,193,20,20],[1,20,20,193,20,20],[193,20,20,20,1,20],[193,20,20,1,20,4],[193,20,20,20,4,4],[193,20,20,4,4,4],[193,5,20,1,20,4],[1,5,20,193,20,4],[4,193,17,20,1,20],[193,20,1,20,4,4],[4,193,17,20,4,4],[193,20,4,4,4,4],[196,4,4,4,4,4]];
const LUT=[0,5,9,13,17,20,23,25,27,29,31,33,35,37,39,41,42,43,45,46],SC=v=>v>=20?28+v:LUT[v];
const XS=[0,1,2,3,4,5,6,7,8,9,11,14,16,19,23,27,33,39,47,56,66,80,94,110,126,142,158,174,190,206,222,238,250];
function voice(b,o){const ops=[];for(let i=0;i<6;i++){const p=o+i*17,g=n=>b[p+n];ops.push({r:[g(0),g(1),g(2),g(3)],l:[g(4),g(5),g(6),g(7)],bp:g(8),ld:g(9),rd:g(10),lc:g(11)&3,rc:g(11)>>2&3,rs:g(12)&7,det:(g(12)>>3)-7,vs:g(13)>>2&7,ol:g(14),fix:g(15)&1,fc:g(15)>>1,ff:g(16)})}
let name='';for(let i=118;i<128;i++)name+=String.fromCharCode(b[o+i]);return{ops,alg:b[o+110]&31,fb:b[o+111]&7,tr:b[o+117]-24,name:name.trim()||'---'}}
const curve=(g,d,c)=>{const s=c===0||c===3?(g*d*329)>>12:(XS[Math.min(g,32)]*d*329)>>15;return c<2?-s:s};
function render(v,midi,sr,sec,lab={}){const n=Math.floor(sr*sec/64)*64,out=new Float32Array(n),f=ALG[v.alg],note=midi+v.tr,A=2**24,k=44100/sr;
const O=v.ops.map((q,i)=>{const mod=(f[i]&3)!==0,x=Math.min(31,Math.max(0,Math.floor(note/3)-7)),off=note-q.bp-17;
let lv=SC(Math.min(99,Math.max(0,q.ol+(mod?lab.mod||0:0))));lv+=off>=0?curve(Math.floor((off+1)/3),q.rd,q.rc):curve(Math.floor(-(off-1)/3),q.ld,q.lc);
const ol=Math.max(0,Math.min(127,lv)<<5),tg=q.l.map(l=>Math.max(16,((SC(l)>>1)<<6)+ol-4256)*65536);
const rt=q.r.map(r=>{const z=Math.min(63,((r*41)>>6)+((q.rs*x)>>3));return(4+(z&3))*2**(8+(z>>2))*k});
let hz=q.fix?10**((q.fc&3)+q.ff/100):440*2**((note-69)/12)*(q.fc||.5)*(1+q.ff/100)*(mod?lab.ratio||1:1);hz*=2**(q.det*1.2/1200);
return{tg,rt,st:0,lv:tg[3],g:0,ph:0,inc:hz/sr,f:f[i]}});
const fb=Math.min(7,v.fb+(lab.fb||0)),fs=fb?2**(fb-9):0;let y0=0,y1=0;const bus=[null,new Float32Array(64),new Float32Array(64)];
for(let t=0;t<n;t+=64)for(const q of O){
if(q.st<3){const T=q.tg[q.st];if(q.lv<T){if(q.lv<1716*65536)q.lv=1716*65536;q.lv+=(Math.floor((17*A-q.lv)/A))*q.rt[q.st];if(q.lv>=T){q.lv=T;q.st++}}else{q.lv-=q.rt[q.st];if(q.lv<=T){q.lv=T;q.st++}}}
const g1=q.lv<=16*65536?0:2**(q.lv/A-14),dg=(g1-q.g)/64,ib=bus[q.f>>4&3],ob=bus[q.f&3],add=q.f&4,self=q.f&64;let g=q.g,ph=q.ph;
for(let i=0;i<64;i++){g+=dg;const m=self?(y0+y1)*fs:ib?ib[i]:0,y=g*Math.sin(6.283185307*(ph+m));ph+=q.inc;if(ph>=1)ph-=Math.floor(ph);if(self){y1=y0;y0=y}
if(ob)ob[i]=add?ob[i]+y:y;else out[t+i]+=y}q.g=g1;q.ph=ph}
let pk=0;for(const s of out)pk=Math.max(pk,Math.abs(s));if(pk>0){const m=.75/pk;for(let i=0;i<n;i++)out[i]*=m}
const fd=Math.min(2000,n);for(let i=0;i<fd;i++)out[n-1-i]*=i/fd;return out}
function graph(a){const f=ALG[a],src=[[],[],[]],e=[],car=[];f.forEach((x,i)=>{const n=6-i,ib=x>>4&3,ob=x&3;if(ib&&!(x&64))src[ib].forEach(s=>e.push([s,n]));if(ob)src[ob]=x&4?[...src[ob],n]:[n];else car.push(n)});return{e,car,fb:6-f.findIndex(x=>x&64)}}
