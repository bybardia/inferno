// The soundtrack, synthesised from nothing: node tools/score.mjs [out.wav]
// Each stem runs in its own worker and returns a dry bus and a reverb send.
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';import fs from 'node:fs';import {fileURLToPath} from 'node:url';
const SR=48000,T=98,N=SR*T,START=[15.5,22.2,28.7,35.2,41.7,48.2,54.7,62.2,69.0,83.6],CUT=83.6;
const rng=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x);},win=(t,a,b,f=1)=>ss(a-f,a+f,t)*(1-ss(b-f,b+f,t)),mtof=m=>440*2**((m-69)/12);
const root=t=>{let k=0;for(let i=1;i<9;i++)k+=ss(START[i]-.5,START[i]+.9,t);return -k;}; // the whole music sinks one semitone per circle
class Bus{constructor(){this.d=[new Float32Array(N),new Float32Array(N)];this.s=[new Float32Array(N),new Float32Array(N)];}
  add(i,x,pan,dry,send){if(i<0||i>=N)return;const l=Math.sqrt(.5-.5*pan),r=Math.sqrt(.5+.5*pan);this.d[0][i]+=x*l*dry;this.d[1][i]+=x*r*dry;this.s[0][i]+=x*l*send;this.s[1][i]+=x*r*send;}}
class Pink{constructor(r){this.r=r;this.b=[0,0,0];}n(){const w=this.r()*2-1,b=this.b;b[0]=.99765*b[0]+w*.0990460;b[1]=.96300*b[1]+w*.2965164;b[2]=.57000*b[2]+w*1.0526913;return (b[0]+b[1]+b[2]+w*.1848)*.22;}}
class SVF{constructor(){this.a=0;this.b=0;}set(f,q){this.g=Math.tan(Math.PI*Math.min(f,20000)/SR);this.k=1/q;this.h=1/(1+this.g*(this.g+this.k));}
  run(x){const hp=(x-(this.g+this.k)*this.a-this.b)*this.h,bp=this.g*hp+this.a,lp=this.g*bp+this.b;this.a=this.g*hp+bp;this.b=this.g*bp+lp;this.hp=hp;this.bp=bp*this.k;this.lp=lp;return this;}}
const VOW={bass:{a:[[600,1040,2250,2450,2750],[0,-7,-9,-9,-20],[60,70,110,120,130]],e:[[400,1620,2400,2800,3100],[0,-12,-9,-12,-18],[50,80,100,120,120]],i:[[250,1750,2600,3050,3340],[0,-24,-16,-22,-28],[60,90,100,120,120]],o:[[400,750,2400,2600,2900],[0,-11,-21,-20,-40],[45,80,100,120,120]],u:[[350,600,2400,2675,2950],[0,-20,-32,-28,-36],[45,80,100,120,120]]},
  tenor:{a:[[650,1080,2650,2900,3250],[0,-6,-7,-8,-22],[80,90,120,130,140]],e:[[400,1700,2600,3200,3580],[0,-14,-12,-14,-20],[70,80,100,120,120]],i:[[290,1870,2800,3250,3540],[0,-15,-18,-20,-30],[50,90,100,120,120]],o:[[400,800,2600,2800,3000],[0,-10,-12,-12,-26],[60,80,100,120,120]],u:[[350,600,2700,2900,3300],[0,-20,-17,-14,-26],[50,60,100,120,120]]},
  high:{a:[[800,1150,2900,3900,4950],[0,-6,-26,-20,-50],[80,90,120,130,140]],e:[[400,2000,2800,3600,4950],[0,-20,-15,-34,-56],[70,100,120,150,200]],i:[[330,2140,2950,3900,4950],[0,-14,-24,-26,-44],[80,90,100,120,120]],o:[[450,800,2830,3800,4950],[0,-11,-22,-22,-50],[80,80,100,130,135]],u:[[380,700,2700,3800,4950],[0,-14,-32,-38,-60],[80,70,170,180,200]]}};
// One singer: band-limited glottal saw through five gliding formants, with real consonants between syllables.
function singer(bus,o){const {t0,notes,kind='bass',gain=.1,pan=0,dry=.35,send=1,r,cents=0,late=0,vib=14,breath=.02,size=1,curve,attack=.10,rel=.35}=o;
  const V=VOW[kind],ev=[];let t=t0+late;for(const n of notes){const j=(r()-.5)*.035;ev.push({t:t+j,...n});t+=n.d;}const end=t,i0=Math.floor((t0+late-.15)*SR),i1=Math.floor((end+rel*2.5)*SR);
  let ph=r(),k=-1,f=0,ft=0,amp=0,at=0,x1=0,x2=0,vp=r()*6.28,vr=4.6+r()*1.1,dr=0,dv=0,tl=0,noiseLP=0,c=0,cons='';const F=V[notes[0].v][0].map(z=>z*size),G=[0,0,0,0,0],BW=[90,90,120,130,140],y1=[0,0,0,0,0],y2=[0,0,0,0,0],A=[0,0,0,0,0],B=[0,0,0,0,0],C=[0,0,0,0,0],TG=V[notes[0].v][1].map((d,i)=>10**(d/20)*(F[i]/F[0])**.72);for(let i=0;i<5;i++)G[i]=TG[i];
  const sh=new SVF();let shs=0,cur=ev[0];
  for(let i=i0;i<i1;i++){const t=i/SR;while(k+1<ev.length&&t>=ev[k+1].t-(ev[k+1].c?.07:.02)){k++;cur=ev[k];cons=cur.c||'';if(cons)c=1;}
    if(k<0){continue;}
    const since=t-cur.t;ft=curve?curve(t):mtof(cur.m);if(f===0)f=ft;f+=(ft-f)*(curve?.002:.0011);
    if((i&31)===0){dv+=(r()-.5)*.5-dv*.02;dr=dv*.8;const q=V[cur.v];for(let z=0;z<5;z++){F[z]+=(q[0][z]*size-F[z])*.018;G[z]+=(10**(q[1][z]/20)*(q[0][z]/q[0][0])**.72-G[z])*.018;const R=Math.exp(-Math.PI*(q[2][z]*1.15)/SR);B[z]=2*R*Math.cos(2*Math.PI*F[z]/SR);C[z]=-R*R;A[z]=(1-R*R)*.5;}
      let e=t<end?1:0;if(c){if('dtk'.includes(cons))e*=since<0?.02:1;else if(cons==='s'||cons==='f')e*=since<.02?.0:1;else if('vlrmnj'.includes(cons))e*=since<.02?.38:1;if(since>.03)c=0;}at=e;
      shs=(cons==='s'||cons==='f')&&since<.03?(cons==='s'?.10:.045):(cons==='t'||cons==='k')&&since>-.02&&since<.012?.09:0;if(shs)sh.set(cons==='s'?6200:cons==='k'?2300:3800,1.4);}
    amp+=(at-amp)*(at>amp?1/(attack*SR*.45):1/((t>=end?rel:.022)*SR));
    const vb=vib*ss(.18,.6,since)*Math.sin(vp+=6.2832*vr/SR),fr=f*2**((cents+vb+dr)/1200),dt=fr/SR;ph+=dt;if(ph>=1)ph-=1;
    let s=2*ph-1;if(ph<dt){const q=ph/dt;s-=q+q-q*q-1;}else if(ph>1-dt){const q=(ph-1)/dt;s-=q*q+q+q+1;}
    const w=r()*2-1;noiseLP+=(w-noiseLP)*.4;const x=s+noiseLP*breath*10*(.4+.6*(1-ph));
    let y=0;for(let z=0;z<5;z++){const u=A[z]*(x-x2)+B[z]*y1[z]+C[z]*y2[z];y2[z]=y1[z];y1[z]=u;y+=u*G[z];}x2=x1;x1=x;
    let out=y*amp;if(shs)out+=sh.run(w).bp*shs;
    bus.add(i,out*gain*Math.min(1,(i1-i)/6000),pan,dry*(o.near||1),send*(o.near?.70:1));}}
const choir=(bus,o)=>{const r=rng(o.seed);for(let v=0;v<o.voices;v++)singer(bus,{...o,r,gain:o.gain/Math.sqrt(o.voices)*(.8+.4*r()),pan:cl((v+.5)/o.voices*2-1,-1,1)*(o.wide||.7),cents:(r()-.5)*(o.det||22),late:(r()-.35)*.07,size:(o.size||1)*(.94+.12*r())});};
const D=50,A_=[['d','i',3],['','e',2],['','i',3],['r','e',0],['d','i',2],['','e',-2],['','i',0],['l','a',0]],B_=[['s','o',3],['','o',5],['v','e',3],['','e',2],['s','e',0],['k','u',-2],['','i',2],['f','a',3],['v','i',2],['l','a',0]];
const phrase=(P,tr,len,oct=0,hold=1.9)=>{const w=P.map((_,i)=>i===P.length-1?hold:1),s=w.reduce((a,b)=>a+b);return P.map(([c,v,n],i)=>({c,v,m:D+n+tr+oct*12,d:len*w[i]/s}));};
const bell=(bus,t0,f,g,dec,pan,r,dry=.3,send=.9)=>{const P=[[.5,1,1],[1,.8,.62],[1.183,.75,.5],[1.506,.35,.35],[2,.9,.30],[2.514,.3,.2],[2.662,.28,.17],[3.011,.3,.13],[4.166,.22,.08],[5.43,.14,.05],[6.8,.08,.035]].map(([m,a,d])=>({w:6.28318*f*m*(1+(r()-.5)*.002)/SR,a,d:Math.exp(-6.9/(dec*d*SR)),p:r()*6.28,b:.4+r()*1.2}));
  const n=Math.floor(dec*SR*1.05),i0=Math.floor(t0*SR);const e=P.map(p=>p.a);for(let i=0;i<n;i++){let x=0;for(let k=0;k<P.length;k++){const p=P[k];x+=e[k]*Math.sin(p.p+p.w*i)*(1+.18*Math.sin(p.b*i/SR*6.28));e[k]*=p.d;}const at=Math.min(1,i/90);bus.add(i0+i,x*g*at,pan,dry,send);}};
const drum=(bus,t0,g,r,f0=88,f1=34,dec=.9,send=.7)=>{let p=0,lp=0;const i0=Math.floor(t0*SR),n=Math.floor(dec*2.2*SR);for(let i=0;i<n;i++){const t=i/SR,f=f1+(f0-f1)*Math.exp(-t*16);p+=6.28318*f/SR;lp+=((r()*2-1)-lp)*.09;const x=Math.sin(p)*Math.exp(-t*4.6/dec)+lp*2.2*Math.exp(-t*30)+(t<.004?(r()-.5)*.5:0);bus.add(i0+i,x*g*Math.min(1,i/60),0,.75,send*.6);}};
const STEMS={
  chant(b){
    // title and gate: unison, far away
    choir(b,{t0:5.9,notes:phrase(A_,0,5.2),voices:9,gain:.55,seed:1,near:1.7,dry:.30,send:.8});
    choir(b,{t0:11.7,notes:phrase(B_,0,4.0,0,1.6),voices:9,gain:.60,seed:2,near:1.7,dry:.34,send:.8});
    // nine circles, each a semitone lower; organum grows, then thins to ice
    const K=[[0,A_,5.4,.52,0],[1,B_,5.6,.55,0],[2,A_,5.3,.55,.4],[3,B_,5.5,.60,.5],[4,A_,5.4,.66,.8],[5,B_,5.6,.70,.9],[6,A_,6.2,.80,1.1],[7,B_,5.9,.60,.55]];
    for(const [c,P,len,g,org] of K){const t0=START[c]+.35;choir(b,{t0,notes:phrase(P,-c,len),voices:9,gain:g,seed:10+c,near:1.7,dry:.38,send:.72});choir(b,{t0,notes:phrase(P,-c,len,-1),voices:4,gain:g*.62,seed:30+c,near:1.6,dry:.36,send:.6,det:14});if(org)choir(b,{t0,kind:'tenor',notes:phrase(P,-c+7,len),voices:6,gain:g*.52*org,seed:50+c,near:1.6,dry:.26,send:.75});}
    choir(b,{t0:69.8,notes:phrase(A_,-8,13.4,0,2.6),voices:5,gain:.40,seed:90,dry:.10,breath:.05});
  },
  frost(b){ // circle IX: a frozen cluster of high voices that swells until the cut
    const r=rng(5);[[78,0],[79,1.2],[85,2.6],[73,.5],[74,5.5],[80,8]].forEach(([m,d],i)=>{for(let v=0;v<3;v++){const t0=69.4+d,len=CUT-t0+.2;singer(b,{t0,kind:'high',notes:[{v:i%2?'u':'o',m:m-8+(i%3===2?0:0),d:len*.5},{v:i%2?'o':'a',m:m-8,d:len*.5}],gain:.040+.008*i,pan:(r()-.5)*1.5,dry:.05,r,cents:(r()-.5)*36,vib:7,breath:.07,attack:2.8,size:.95+.1*r()});}});
    for(let v=0;v<16;v++){const m=38+v*1.37+r()*.7,t0=79.4+r()*1.1;singer(b,{t0,kind:v<8?'bass':'tenor',notes:[{v:'o',m,d:(CUT-t0)*.6},{v:'a',m:m+.8,d:(CUT-t0)*.4+.2}],gain:.055,pan:(r()-.5)*1.6,dry:.25,r,cents:0,vib:20,attack:2.6,curve:t=>mtof(m+ss(80,CUT,t)*(v%2?3.2:-2.0))});}
  },
  wails(b){const r=rng(77);const amount=t=>.25*win(t,9,17,2)+.18*win(t,17,22)+.85*win(t,23,28.5)+.55*win(t,29,35)+.4*win(t,35.5,41)+1.0*win(t,42,48)+.75*win(t,48,54)+1.0*win(t,55,62)+.7*win(t,62.5,69)+.12*win(t,70,80);
    let t=8;while(t<82){t+=(.10+.42*r())/Math.max(.22,amount(t));const a=amount(t);if(a<.03)continue;const kind=r()<.55?'tenor':r()<.6?'bass':'high',m=(kind==='bass'?45:kind==='tenor'?54:64)+r()*9,d=.8+r()*1.9,up=1+r()*3.5,dn=2+r()*7,t0=t,v=['a','o','a','e','u'][Math.floor(r()*5)];if(t0+d>CUT-.3)continue;
      singer(b,{t0,kind,notes:[{v,m,d:d*.55},{v:v==='a'?'o':'u',m,d:d*.45}],gain:a*(.035+.055*r()*r()),pan:(r()-.5)*1.9,dry:.05,send:1,r,cents:0,vib:26+r()*30,breath:.05+.05*r(),attack:.16+.2*r(),rel:.3,size:.92+.2*r(),curve:x=>{const q=cl((x-t0)/d);return mtof(m+up*Math.sin(Math.min(1,q*2.2)*1.57)-dn*q*q);}});}
  },
  drone(b){ // organistrum-like fifths over a sub, following the descent
    const r=rng(9),V=[[-12,.34,0],[-11.93,.30,.2],[0,.20,-.5],[.08,.18,.5],[7,.10,-.7],[7.06,.10,.7],[12,.045,.1]].map(([m,g,p])=>({m,g,p,ph:r(),lfo:r()*6.28,lr:.07+r()*.2})),f=[new SVF(),new SVF()];let sp=0,sp2=0;
    const lev=t=>.55*ss(.2,5,t)*(1-.35*win(t,16,21))+.30*ss(41,47,t)-.25*ss(62,70,t)+.25*ss(79,83.5,t);
    for(let i=0;i<CUT*SR+3000;i++){const t=i/SR,ro=(i&63)===0?root(t):STEMS.ro;STEMS.ro=ro;let L=0,R=0;for(const v of V){v.ph+=mtof(38+v.m+ro)/SR;if(v.ph>=1)v.ph-=1;const x=(2*v.ph-1)*v.g*(.75+.25*Math.sin(v.lfo+6.28*v.lr*t));L+=x*(1-v.p*.5);R+=x*(1+v.p*.5);}
      if((i&63)===0){const c=170+260*ss(6,30,t)+420*win(t,42,62,5)+120*Math.sin(t*.5)-190*ss(66,71,t)+500*ss(79.5,CUT,t);f[0].set(c,.8);f[1].set(c*1.06,.8);}
      const e=lev(t);sp+=6.28318*mtof(26+ro)/SR;const s=Math.sin(sp)*.17+Math.sin(sp*2)*.16;const l=f[0].run(L).lp*.8+s,q=f[1].run(R).lp*.8+s;b.d[0][i]+=l*e*.42;b.d[1][i]+=q*e*.42;b.s[0][i]+=l*e*.10;b.s[1][i]+=q*e*.10;}
  },
  bells(b){const r=rng(21);bell(b,.5,mtof(50),.12,9,-.1,r);bell(b,5.6,mtof(38),.24,11,0,r);bell(b,8.5,mtof(45),.09,8,.3,r);bell(b,11.5,mtof(38),.20,10,-.2,r);
    for(let c=0;c<9;c++){bell(b,START[c],mtof(38-c),.20+.01*c,10,(c%2?.25:-.25),r);drum(b,START[c],.62+.02*c,r,92,33-c*.6,1.3);if(c>1&&c<8)drum(b,START[c]+.34,.22,r,80,40,.6);}
    drum(b,.5,.30,r,70,30,1.6);drum(b,5.6,.50,r,90,32,1.6);drum(b,11.5,.42,r,80,30,1.8);
    // naker pulse, the march through the fire
    const pat=(a,z,dt,g)=>{for(let t=a,k=0;t<z;t+=dt,k++){const q=k%4;drum(b,t+(r()-.5)*.012,g*(q===0?1:q===2?.62:.38),r,q===0?84:112,q===0?42:66,q===0?.55:.32,.55);}};
    pat(36.6,41.2,.66,.24);pat(43.0,47.7,.62,.28);pat(49.4,54.2,.60,.32);pat(55.9,61.8,.54,.38);pat(63.4,68.4,.66,.24);
    // Lucifer's heart
    for(let t=71.2;t<83;t+=1.95-.5*ss(76,83,t)){drum(b,t,.44+.25*ss(76,83,t),r,60,30,.8);drum(b,t+.32,.26,r,56,30,.6);}},
  wind(b){const r=rng(31),n=[new Pink(r),new Pink(r)],f=[...Array(8)].map(()=>new SVF()),w=[0,0,0,0].map(()=>r()*9);
    const howl=t=>.10*ss(0,3,t)*(1-ss(12,16,t))+.09*win(t,14,22,2)+1.0*win(t,22.4,28.7,1.1)+.32*win(t,29,35)+.06*win(t,36,62,2)+.70*ss(68.5,71,t);
    for(let i=0;i<CUT*SR+3000;i++){const t=i/SR;if((i&63)===0){const ice=ss(68,71,t);f.forEach((q,k)=>{const o=k>>1,s=k&1;const base=[210,430,760,1350][o]*(1+ice*.55),m=Math.sin(t*(.31+o*.17)+w[o]+s*.5)*.45+Math.sin(t*(.83+o*.11)+w[o]*2+s*.3)*.28;q.set(base*2**(m*(.7+.3*ice)),[2.2,7,11,14][o]+ice*8);});STEMS.h=howl(t)*(.72+.28*Math.sin(t*1.7)*Math.sin(t*.73+1));STEMS.ice=ice;}
      const h=STEMS.h;for(let s=0;s<2;s++){const x=n[s].n();const y=f[s].run(x).bp*.9+f[2+s].run(x).bp*.8+f[4+s].run(x).bp*(.5+.4*STEMS.ice)+f[6+s].run(x).bp*(.25+.5*STEMS.ice);b.d[s][i]+=y*h*.50;b.s[s][i]+=y*h*.30;}}},
  weather(b){const r=rng(41),p=[new Pink(r),new Pink(r)],hp=[new SVF(),new SVF()],lo=[new SVF(),new SVF()],fr=[new SVF(),new SVF()];hp.forEach(f=>f.set(1100,.6));const rl=[0,0];lo.forEach(f=>f.set(130,.7));fr.forEach(f=>f.set(520,.6));let crk=[0,0],br=0;
    // rain, fire roar, stone rumble as continuous beds
    for(let i=Math.floor(4*SR);i<CUT*SR+3000;i++){const t=i/SR;if((i&127)===0){STEMS.r=[win(t,29,35.1,.8),.26*win(t,4,14,2)+.18*win(t,41.5,48)+.85*win(t,48.8,55,1)+1.0*win(t,55.2,62,1)+.30*win(t,62.5,69,1),win(t,35.6,41.5,.8)*(.65+.35*Math.sin(t*4.1)*Math.sin(t*2.3))+.25*win(t,11,15,1)+.45*ss(79.5,CUT,t)];}
      const [ra,fi,st]=STEMS.r;if(ra+fi+st<.002)continue;for(let s=0;s<2;s++){const x=p[s].n();let y=0;if(ra>.001){rl[s]+=(hp[s].run(x).hp-rl[s])*.42;y+=rl[s]*ra*.62;}const fl=.75+.25*Math.sin(t*6.1+s)*Math.sin(t*9.7);if(fi>.001)y+=fr[s].run(x).lp*fi*.55*fl;if(st+fi>.001)y+=lo[s].run(x).lp*(st*2.2+fi*.8);b.d[s][i]+=y*.55;b.s[s][i]+=y*.10;}}
    const tick=(t,f,g,d,pan,send)=>{const n=Math.floor(d*5*SR),i0=Math.floor(t*SR),w=6.28318*f/SR,ph=r()*6;for(let i=0;i<n;i++)b.add(i0+i,Math.sin(ph+w*i)*Math.exp(-i/SR/d)*g*Math.min(1,i/12),pan,.7,send);};
    for(let t=28.6;t<35.6;t+=.0035+r()*.012)tick(t,1700+r()*5200,.020*r()*win(t,29,35,.8),.0025+r()*.006,(r()-.5)*1.8,.15);          // hail
    for(let t=36;t<41.6;t+=.03+r()*.16){const f=2300+r()*2600,g=.030*(.3+r())*win(t,36.3,41.2,.6),pn=(r()-.5)*1.7;for(const m of [1,1.52,2.31,2.93])tick(t,f*m,g/m,.035+r()*.10,pn,.45);} // coins
    for(let t=41.8;t<48.6;t+=.02+r()*.11){const g=.16*r()*win(t,42.3,48,.7),f0=90+r()*260,d=.03+r()*.09,i0=Math.floor(t*SR),pn=(r()-.5)*1.7;let ph=0;for(let i=0;i<d*4*SR;i++){const q=i/SR;ph+=6.28318*f0*(1+q/d*.45)/SR;b.add(i0+i,Math.sin(ph)*Math.exp(-q/d)*g*Math.min(1,i/80),pn,.7,.3);}} // the boiling marsh
    for(let t=4;t<69;t+=.004+r()*.05){const a=.18*win(t,5,14,2)+.25*win(t,42,48)+1*win(t,49,55,1)+1*win(t,55,62,1)+.3*win(t,62,69,1);if(r()>a)continue;const i0=Math.floor(t*SR),g=.22*r()**4+.015,d=.0008+r()*.004,pn=(r()-.5)*1.8,f=new SVF();f.set(900+r()*4200,1.3);for(let i=0;i<d*7*SR;i++)b.add(i0+i,f.run((r()*2-1)*Math.exp(-i/SR/d)).bp*g*1.6,pn,1,.35);} // crackle
  },
  beasts(b){const r=rng(61);const throat=(t0,d,f0,g,size,rough,bend,pan=0,send=.6)=>{const F=[[260,.9],[620,.7],[1150,.42],[2100,.16]].map(([f,a])=>{const s=new SVF();s.set(f*size,4);return {s,a};});let p=0,lp=0,j=0;const n=Math.floor(d*SR),i0=Math.floor(t0*SR);for(let i=0;i<n;i++){const q=i/n,t=i/SR;j+=((r()-.5)*2-j)*.02;const f=f0*(1+bend*Math.sin(q*3.14)-.25*q)*(1+j*.5*rough);p+=f/SR;if(p>=1)p-=1;const w=r()*2-1;lp+=(w-lp)*.3;let x=(2*p-1)*(1+.8*Math.sin(6.283*p*.5+t*27*6.283*.5))+lp*rough*1.6;x*=.6+.4*Math.sin(6.283*(19+6*Math.sin(t*3))*t);let y=0;for(const k of F)y+=k.s.run(x).bp*k.a;y=Math.tanh(y*1.8);b.add(i0+i,y*g*Math.sin(Math.min(1,q*6)*1.57)*Math.cos(Math.max(0,q*1.6-.6)*1.57),pan,.55,send);}};
    // Cerberus
    throat(30.6,1.7,48,.20,.95,.8,.25,.4);throat(32.3,1.3,55,.24,1.0,.9,.3,.3);for(const [t,f,p] of [[33.25,96,.2],[33.62,118,.45],[33.86,84,.05],[34.5,104,.35],[34.78,126,.5]])throat(t,.30,f,.40,1.15,1.0,.75,p,.9);throat(34.95,1.1,62,.24,1,.9,.2,.6);
    // Minos and the city gate, far
    throat(23.2,1.6,40,.12,.8,.7,.2,-.5,1);throat(43.2,2.0,37,.12,.8,.7,.15,.5,1);
    // Lucifer: breath and wings
    for(const [t,d,g] of [[71.0,2.6,.16],[74.6,2.8,.24],[77.9,2.6,.34],[80.7,2.95,.55]])throat(t,d,27+ (t>80?5:0),g,.62,1.0,.35,0,.8);
    for(let t=69.8;t<83;t+=2.35){const n=Math.floor(1.7*SR),i0=Math.floor(t*SR),f=[new SVF(),new SVF()],p=[new Pink(r),new Pink(r)];for(let i=0;i<n;i++){const q=i/n,e=Math.sin(q*3.1416)**2.2;if((i&31)===0)f.forEach(z=>z.set(90+380*e,.9));for(let s=0;s<2;s++){const y=f[s].run(p[s].n()).lp*e*.85*(.45+.55*ss(70,79,t));if(i0+i<N){b.d[s][i0+i]+=y*.7;b.s[s][i0+i]+=y*.35;}}}}
    // whips and chains in the ditches, cracking ice
    const crack=(t,g,pan)=>{const i0=Math.floor(t*SR),f=new SVF();for(let i=0;i<.34*SR;i++){const q=i/SR;if((i&15)===0)f.set(q<.22?900+q/.22*5200:3400,1.1);const e=q<.22?(q/.22)**3*.16:Math.exp(-(q-.22)*70);b.add(i0+i,f.run(r()*2-1).bp*e*g,pan,.7,.8);}};
    for(const [t,p] of [[62.9,.4],[64.3,-.3],[65.1,.6],[66.7,.1],[67.6,-.6]])crack(t,.55,p);
    for(let t=62.4;t<69;t+=.05+r()*.22){const f=1500+r()*2600,g=.028*r()*win(t,63,68.6,.6),pn=(r()-.5)*1.5,i0=Math.floor(t*SR);for(const m of [1,1.37,2.11,3.4])for(let i=0,w=6.283*f*m/SR,d=.02+r()*.05;i<d*5*SR;i++)b.add(i0+i,Math.sin(w*i)*Math.exp(-i/SR/d)*g/m,pn,.7,.5);}
    for(const [t,p] of [[69.5,.3],[72.4,-.6],[75.7,.5],[78.2,-.2],[81.2,.4]]){const i0=Math.floor(t*SR);for(let k=0;k<7;k++){const o=k===0?0:r()*.35,f0=300+r()*1500,d=.02+r()*.05,g=(k?.10:.30);let ph=0;for(let i=0;i<d*6*SR;i++){const q=i/SR;ph+=6.283*(f0+2600*Math.exp(-q*130))/SR;b.add(i0+Math.floor(o*SR)+i,(Math.sin(ph)+.5*(r()-.5))*Math.exp(-q/d)*g,p,.6,.9);}}}
  },
  stars(b){const r=rng(88),G=55; // G: the light after the dark
    // sea
    const n=[new Pink(r),new Pink(r)],f=[new SVF(),new SVF()];for(let i=Math.floor(84.8*SR);i<N;i++){const t=i/SR,e=ss(85,88,t);if((i&63)===0)f.forEach((q,s)=>q.set(420+300*Math.sin(t*.9+s),.6));for(let s=0;s<2;s++){const y=f[s].run(n[s].n()).lp*e*(.10+.07*Math.sin(t*.95+s*.8));b.d[s][i]+=y;b.s[s][i]+=y*.2;}}
    const w=[['','e',7],['k','i',9],['','i',11],['d','i',12],['','u',14],['s','i',16],['m','o',14],['','a',12],['r','i',11],['v','e',12],['d','e',14],['r','e',16],['','e',19],['l','e',16],['s','e',14],['t','e',12],['l','e',12]];
    const line=(tr,k)=>{const N0=[[  'k','i',0,.9],['d','i',2,.55],['','u',4,.75],['s','i',7,.75],['m','o',4,.95],['','a',4,.45],['r','i',7,.5],['v','e',9,.55],['d','e',11,1.0],['l','e',9,.55],['s','e',7,.55],['t','e',4,.75],['l','e',7,2.6]];return N0.map(([c,v,m,d])=>({c,v,m:G+m+tr,d:d*1.02}));};
    choir(b,{t0:86.2,kind:'high',notes:line(12),voices:7,gain:.36,seed:101,near:1.9,dry:.12,vib:10,attack:.16,rel:.9});
    choir(b,{t0:86.2,kind:'tenor',notes:line(7).map((n,i)=>({...n,m:n.m-0})),voices:6,gain:.26,seed:102,near:1.8,dry:.12,vib:9,attack:.18,rel:.9});
    choir(b,{t0:85.8,kind:'tenor',notes:[{v:'u',m:G,d:5.4},{v:'o',m:G,d:6.2}],voices:5,gain:.24,seed:103,dry:.12,vib:7,attack:1.2,rel:1.1});
    choir(b,{t0:85.6,kind:'bass',notes:[{v:'u',m:G-12,d:5.6},{v:'o',m:G-12,d:6.2}],voices:5,gain:.36,seed:104,dry:.14,vib:6,attack:1.4,rel:1.1});
    // psaltery, one string per star
    const pluck=(t,m,g,pan)=>{const L=Math.round(SR/mtof(m)),d=new Float32Array(L);let y=0;for(let i=0;i<L;i++){const x=r()*2-1;y+=(x-y)*.55;d[i]=y;}let k=0,l=0;const i0=Math.floor(t*SR);for(let i=0;i<4*SR;i++){const x=d[k],v=(x+l)*.5*.9985;l=x;d[k]=v;k=(k+1)%L;b.add(i0+i,x*g*Math.min(1,i/20,(4*SR-i)/9000),pan,.4,.75);}};
    const S=[0,2,4,7,9,12,14,16,19,21,24];let k=3;for(let t=86.0;t<96.4;t+=.24+r()*.22){k=cl(k+Math.floor(r()*5)-2+(t<90?.4:0),0,10);pluck(t,G+12+S[Math.floor(k)],.10*(.5+.6*r())*win(t,86.6,96,.8),(r()-.5)*1.4);}
    bell(b,85.35,mtof(G+12),.05,8,.1,r,.2,.9);bell(b,90.9,mtof(G+24),.028,6,-.3,r,.2,.9);bell(b,95.2,mtof(G+12),.05,8,.15,r,.2,.9);},
};
if(!isMainThread){const b=new Bus();STEMS[workerData](b);const a=[...b.d,...b.s];parentPort.postMessage(a,a.map(x=>x.buffer));}
else{
  const out=process.argv[2]||'assets/score.wav',only=(process.env.STEMS||Object.keys(STEMS).join()).split(','),t0=Date.now(),self=fileURLToPath(import.meta.url);
  const run=n=>new Promise((ok,no)=>{const w=new Worker(self,{workerData:n});w.on('message',a=>ok([n,a]));w.on('error',no);});
  const q=[...only],res={};await Promise.all([...Array(6)].map(async()=>{while(q.length){const [n,a]=await run(q.shift());let s=0,p=0;for(const x of a[0]){s+=x*x;p=Math.max(p,Math.abs(x));}let s2=0;for(const x of a[2])s2+=x*x;console.log(n.padEnd(8),'dry',Math.sqrt(s/N).toFixed(4),'peak',p.toFixed(3),'send',Math.sqrt(s2/N).toFixed(4),((Date.now()-t0)/1000).toFixed(1)+'s');res[n]=a;}}));
  // FFT convolution with a synthetic cavern
  const fft=(re,im,inv)=>{const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t;}}
    for(let L=2;L<=n;L<<=1){const h=L>>1,a=(inv?2:-2)*Math.PI/L,W=new Float64Array(h),X=new Float64Array(h);for(let k=0;k<h;k++){W[k]=Math.cos(a*k);X[k]=Math.sin(a*k);}for(let i=0;i<n;i+=L)for(let k=0;k<h;k++){const p=i+k,q=p+h,x=re[q]*W[k]-im[q]*X[k],y=re[q]*X[k]+im[q]*W[k];re[q]=re[p]-x;im[q]=im[p]-y;re[p]+=x;im[p]+=y;}}if(inv)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n;}};
  const ir=(T60,hi,seed)=>{const r=rng(seed),L=Math.floor(T60*1.15*SR),h=[new Float32Array(L),new Float32Array(L)];for(let s=0;s<2;s++){let a=0,b=0;for(let i=0;i<L;i++){const t=i/SR;if(t<.028)continue;const fc=300+(hi-300)*Math.exp(-t*2.1/T60*2),c=1-Math.exp(-6.283*fc/SR);a+=((r()*2-1)-a)*c;b+=(a-b)*c;h[s][i]=b*Math.exp(-6.9*t/T60)*Math.min(1,(t-.028)/.05+.25)/Math.sqrt(c);}for(let k=0;k<14;k++){const i=Math.floor((.018+r()*.13)*SR);h[s][i]+=(r()-.5)*1.4;}let e=0;for(const x of h[s])e+=x*x;const g=1/Math.sqrt(e);for(let i=0;i<L;i++)h[s][i]*=g;}return h;};
  const conv=(x,h)=>{const n=1<<20,L=h[0].length,B=n-L,y=[new Float32Array(N),new Float32Array(N)];const hr=new Float64Array(n),hi=new Float64Array(n);hr.set(h[0]);hi.set(h[1]);
    // left/right convolved separately but packed as one complex FFT each way
    const H=[0,1].map(s=>{const a=new Float64Array(n),b=new Float64Array(n);a.set(h[s]);fft(a,b);return [a,b];});for(let o=0;o<N;o+=B){const X=[0,1].map(s=>{const a=new Float64Array(n),b=new Float64Array(n);a.set(x[s].subarray(o,Math.min(N,o+B)));fft(a,b);return [a,b];});const R=new Float64Array(n),I=new Float64Array(n);
      for(let k=0;k<n;k++){const lr=X[0][0][k]*H[0][0][k]-X[0][1][k]*H[0][1][k],li=X[0][0][k]*H[0][1][k]+X[0][1][k]*H[0][0][k],rr=X[1][0][k]*H[1][0][k]-X[1][1][k]*H[1][1][k],ri=X[1][0][k]*H[1][1][k]+X[1][1][k]*H[1][0][k];R[k]=lr-ri;I[k]=li+rr;}fft(R,I,true);for(let i=0;i<n&&o+i<N;i++){y[0][o+i]+=R[i];y[1][o+i]+=I[i];}}return y;};
  const zero=()=>[new Float32Array(N),new Float32Array(N)],hd=zero(),hs=zero(),sd=zero(),sv=zero();
  for(const n in res){const [a,b]=n==='stars'?[sd,sv]:[hd,hs];for(let s=0;s<2;s++){const d=res[n][s],e=res[n][2+s];const k={chant:1.45,drone:.72,bells:.85,wails:1.25}[n]||1;for(let i=0;i<N;i++){a[s][i]+=d[i]*k;b[s][i]+=e[i]*k;}}}
  // everything in hell stops dead at the black
  for(let i=Math.floor((CUT-.01)*SR);i<N;i++){const g=Math.max(0,1-(i/SR-CUT+.01)/.05);for(let s=0;s<2;s++){hd[s][i]*=g;hs[s][i]*=g;}}
  const hr=conv(hs,ir(4.9,6200,3)),sr=conv(sv,ir(4.2,8500,4));console.log('reverb',((Date.now()-t0)/1000).toFixed(1)+'s');
  const buf=Buffer.alloc(44+N*8);buf.write('RIFF',0);buf.writeUInt32LE(36+N*8,4);buf.write('WAVEfmt ',8);buf.writeUInt32LE(16,16);buf.writeUInt16LE(3,20);buf.writeUInt16LE(2,22);buf.writeUInt32LE(SR,24);buf.writeUInt32LE(SR*8,28);buf.writeUInt16LE(8,32);buf.writeUInt16LE(32,34);buf.write('data',36);buf.writeUInt32LE(N*8,40);const F=new Float32Array(buf.buffer,buf.byteOffset+44,N*2);
  const LEV=[[0,.55],[4.5,.60],[6,.95],[11,.85],[15,.62],[20,.58],[22.6,.90],[28,.92],[30,.74],[34,.86],[36,.66],[41,.72],[43,.88],[48,.92],[50,.90],[54.5,1.0],[57,1.22],[61.5,1.22],[63.5,.72],[68,.62],[69.6,.62],[73,.50],[78,.72],[83.6,1.5],[98,1.5]],lev=t=>{let i=0;while(i<LEV.length-2&&t>LEV[i+1][0])i++;return LEV[i][1]+(LEV[i+1][1]-LEV[i][1])*ss(LEV[i][0],LEV[i+1][0],t);};
  let lim=1;const G=+process.env.GAIN||.74;for(let i=0;i<N;i++){const t=i/SR,q=lev(t),tail=t>CUT?Math.exp(-(t-CUT)*3.2):1,fd=1-ss(T-2.2,T-.1,t);for(let s=0;s<2;s++)F[i*2+s]=((hd[s][i]+hr[s][i]*.80*tail)*q+(sd[s][i]+sr[s][i]*.95)*.62)*fd*G;}
  // look-ahead limiter, 5 ms
  {const L=240,g=new Float32Array(N).fill(1);for(let i=0;i<N;i++){const p=Math.max(Math.abs(F[i*2]),Math.abs(F[i*2+1]));if(p>.84){const k=.84/p;for(let j=Math.max(0,i-L);j<=i;j++)if(g[j]>k)g[j]=k;}}let e=1;for(let i=0;i<N;i++){e+=(g[i]-e)*(g[i]<e?.02:.0003);F[i*2]*=Math.min(e,1);F[i*2+1]*=Math.min(e,1);}for(let i=0;i<N*2;i++)F[i]=Math.max(-.9,Math.min(.9,F[i]));}
  fs.writeFileSync(out,buf);console.log('written',out,((Date.now()-t0)/1000).toFixed(1)+'s');
}
