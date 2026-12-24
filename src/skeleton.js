// Shared by the sculptor (node) and the film (browser): joints, forward kinematics, animation clips.
export const BONES = ['pelvis','belly','chest','head','uaL','faL','haL','uaR','faR','haR','thL','shL','foL','thR','shR','foR'];
export const PARENT = [-1,0,1,2, 2,4,5, 2,7,8, 0,10,11, 0,13,14];
const s = Math.SQRT1_2;
const armL = [s,-s,0], armR = [-s,-s,0];
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const SL=[.182,1.425,0], SR=[-.182,1.425,0];
export const JOINT = [
  [0,.96,0],[0,1.06,0],[0,1.22,0],[0,1.52,-.005],
  SL, add(SL,armL,.29), add(SL,armL,.55),
  SR, add(SR,armR,.29), add(SR,armR,.55),
  [.095,.93,0],[.105,.50,.012],[.10,.085,-.015],
  [-.095,.93,0],[-.105,.50,.012],[-.10,.085,-.015],
];
export const BIND = { uaL:armL, faL:armL, uaR:armR, faR:armR,
  thL:norm(add(JOINT[11],JOINT[10],-1)), shL:norm(add(JOINT[12],JOINT[11],-1)),
  thR:norm(add(JOINT[14],JOINT[13],-1)), shR:norm(add(JOINT[15],JOINT[14],-1)) };
export function norm(v){const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l];}

// --- 3x3 helpers (row major) ---
export const I3=[1,0,0,0,1,0,0,0,1];
export function mul3(a,b){const r=new Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)r[i*3+j]=a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j];return r;}
export function mv3(m,v){return [m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]];}
export function euler(x=0,y=0,z=0){ // R = Ry*Rx*Rz
  const cx=Math.cos(x),sx=Math.sin(x),cy=Math.cos(y),sy=Math.sin(y),cz=Math.cos(z),sz=Math.sin(z);
  return mul3(mul3([cy,0,sy,0,1,0,-sy,0,cy],[1,0,0,0,cx,-sx,0,sx,cx]),[cz,-sz,0,sz,cz,0,0,0,1]);
}
export function arc(a,b){ // shortest rotation a->b
  a=norm(a);b=norm(b);const v=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const c=a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  if(c<-.9995)return euler(0,0,Math.PI);
  const k=1/(1+c),[x,y,z]=v;
  return [x*x*k+c,x*y*k-z,x*z*k+y,x*y*k+z,y*y*k+c,y*z*k-x,x*z*k-y,y*z*k+x,z*z*k+c];
}
// pose -> [{R,t}] skinning transforms: p' = R*p + t
export function solve(P){
  const R=[],T=[];
  const rootR=euler(...(P.rot||[0,0,0])), root=P.pos||[0,0,0];
  const pel=mul3(rootR,euler(...(P.pelvis||[0,0,0])));
  const belly=mul3(pel,euler(...(P.belly||[0,0,0])));
  const chest=mul3(belly,euler(...(P.chest||[0,0,0])));
  const head=mul3(chest,euler(...(P.head||[0,0,0])));
  R[0]=pel;R[1]=belly;R[2]=chest;R[3]=head;
  const L=(n,base,dflt)=>mul3(base,arc(BIND[n],P[n]||dflt));
  const dA=[.35,-1,.05],dB=[-.35,-1,.05];
  R[4]=L('uaL',chest,dA);R[5]=mul3(chest,arc(BIND.faL,P.faL||P.uaL||[.2,-1,.2]));R[6]=mul3(R[5],euler(...(P.haL||[0,0,0])));
  R[7]=L('uaR',chest,dB);R[8]=mul3(chest,arc(BIND.faR,P.faR||P.uaR||[-.2,-1,.2]));R[9]=mul3(R[8],euler(...(P.haR||[0,0,0])));
  const d=[0,-1,0];
  R[10]=L('thL',pel,d);R[11]=L('shL',pel,P.thL||d);R[12]=mul3(R[11],euler(...(P.foL||[0,0,0])));
  R[13]=L('thR',pel,d);R[14]=L('shR',pel,P.thR||d);R[15]=mul3(R[14],euler(...(P.foR||[0,0,0])));
  const W=[]; // world joint positions
  W[0]=add(JOINT[0],root);
  for(let i=1;i<16;i++){const p=PARENT[i];W[i]=add(W[p],mv3(R[p],add(JOINT[i],JOINT[p],-1)));}
  return R.map((r,i)=>({R:r,t:add(W[i],mv3(r,JOINT[i]),-1)}));
}

// --- Clips: t in [0,1), all periodic -------------------------------------------------
const TAU=Math.PI*2, S=(t,p=0,f=1)=>Math.sin(TAU*(t*f+p)), C=(t,p=0,f=1)=>Math.cos(TAU*(t*f+p));
const mix=(a,b,k)=>a+(b-a)*k;
const walkLegs=(t,amp,lift)=>({
  thL:[0,-1,amp*S(t)], shL:[0,-1,amp*S(t)-Math.max(0,C(t))*lift],
  thR:[0,-1,-amp*S(t)], shR:[0,-1,-amp*S(t)-Math.max(0,-C(t))*lift] });
export const CLIPS = {
  fly1:t=>({rot:[1.35+.15*S(t),0,.25*S(t,.2)],belly:[-.15,0,.1*S(t)],chest:[-.2+.1*S(t,.3),.15*S(t),0],head:[-.35,.3*S(t,.1),0],
    uaL:[.8,.5+.4*S(t),-.5],faL:[.5,.9+.4*S(t,.1),-.4],uaR:[-.7,-.4+.5*S(t,.4),-.6],faR:[-.4,-.9+.4*S(t,.5),-.7],
    thL:[.12,-1,-.15+.3*S(t)],shL:[.1,-1,-.6+.35*S(t,.1)],thR:[-.15,-1,.3+.3*S(t,.5)],shR:[-.1,-1,-.45+.35*S(t,.6)],foL:[.7,0,0],foR:[.7,0,0]}),
  fly2:t=>({rot:[-1.2+.2*S(t),.3,.3*S(t,.3)],belly:[-.3,0,0],chest:[-.35+.12*S(t),0,.1*S(t,.2)],head:[-.55,.2*S(t),0],
    uaL:[1,.5+.35*S(t,.2),-.35],faL:[.7,1,-.6+.3*S(t)],uaR:[-1,.6+.35*S(t,.6),-.3],faR:[-.5,1,-.5+.3*S(t,.5)],
    thL:[.2,-1,.5+.25*S(t)],shL:[.15,-1,-.5],thR:[-.25,-1,.05+.25*S(t,.5)],shR:[-.2,-1,-.7],foL:[.6,0,0],foR:[.6,0,0]}),
  fly3:t=>({rot:[1.1+.1*S(t),.2*S(t),.5],belly:[.25,.2,0],chest:[.2,.25*S(t,.1),0],head:[-.6,.3,0],
    uaL:[.25,.35+.3*S(t),1],faL:[-.1,.7,1],uaR:[-.45,.7+.3*S(t,.4),.6],faR:[-.1,1,.5],
    thL:[.2,-1,.9+.2*S(t)],shL:[.1,-.8,-.8],thR:[-.1,-1,.2+.3*S(t,.4)],shR:[-.05,-1,-.4],foL:[.5,0,0],foR:[.7,0,0]}),
  supine:t=>({pos:[0,-.83,0],rot:[-1.5,0,.08*S(t)],belly:[.05,0,0],chest:[.08*S(t),0,.12],head:[.2,.5+.2*S(t,.2),0],
    uaL:[.9,.35,.35],faL:[-.5,.8,.6+.1*S(t)],uaR:[-1,-.3,-.05],faR:[-.8,-.9,.15+.1*S(t,.4)],
    thL:[.25,-.75,.8+.12*S(t)],shL:[.15,-1,-.75],thR:[-.35,-1,.08],shR:[-.25,-1,-.05],foL:[.3,0,0],foR:[.5,0,0]}),
  crawl:t=>({pos:[0,-.70+.02*S(t),0],rot:[1.35,0,.08*S(t)],belly:[-.12,0,.12*S(t)],chest:[-.3,.12*S(t),0],head:[-.7,.25*S(t,.2),0],
    uaL:[.45,.65+.3*S(t),.75],faL:[.2,.75+.3*S(t),.75],uaR:[-.45,.65-.3*S(t),.75],faR:[-.2,.75-.3*S(t),.75],
    thL:[.35,-.8,.45-.3*S(t)],shL:[.1,-1,-.25],thR:[-.35,-.8,.45+.3*S(t)],shR:[-.1,-1,-.25],foL:[.8,0,0],foR:[.8,0,0]}),
  crouch:t=>({pos:[0,-.52,0],rot:[.55,0,.04*S(t)],belly:[.45,0,0],chest:[.45+.05*S(t),0,0],head:[.5,.1*S(t,.3),0],
    uaL:[.55,.25,.9],faL:[-.6,1,-.1],uaR:[-.55,.25,.9],faR:[.6,1,-.1],
    thL:[.25,-.35,1],shL:[.05,-.55,-1],thR:[-.25,-.35,1],shR:[-.05,-.55,-1],foL:[.8,0,0],foR:[.8,0,0]}),
  push:t=>({pos:[0,-.10+.02*S(t,0,2),0],rot:[.62,0,.05*S(t)],belly:[.1,.1*S(t),0],chest:[-.05,-.1*S(t),0],head:[-.35,.15*S(t),0],
    uaL:[.18,.05,1],faL:[-.05,.35,1],uaR:[-.18,.05,1],faR:[.05,.35,1],haL:[-.8,0,0],haR:[-.8,0,0],
    thL:[.08,-1,.35+.65*S(t)],shL:[.05,-1,-.3+.45*S(t)-.4*Math.max(0,C(t))],thR:[-.08,-1,.35-.65*S(t)],shR:[-.05,-1,-.3-.45*S(t)-.4*Math.max(0,-C(t))],foL:[.35,0,0],foR:[.35,0,0]}),
  strike:t=>({pos:[0,-.02,0],rot:[.1+.15*S(t),.25*S(t),0],belly:[.12*S(t,.05),.2*S(t),0],chest:[.15*S(t,.1),.4*S(t),0],head:[-.1,-.3*S(t),0],
    uaL:[.7,.45+.6*S(t),.35],faL:[.1,1+.3*S(t),.3-.8*S(t,.1)],uaR:[-.5,.1-.6*S(t),.8],faR:[.25,.3-.6*S(t),1],
    thL:[.25,-1,.25],shL:[.15,-1,-.1],thR:[-.25,-1,-.2],shR:[-.15,-1,-.45]}),
  wail:t=>({rot:[-.1+.06*S(t),.1*S(t,.2),.05*S(t)],belly:[-.12,0,.06*S(t)],chest:[-.22+.08*S(t),0,0],head:[-.45+.1*S(t,.2),.2*S(t,.4),0],
    uaL:[.55,.85+.15*S(t),.35],faL:[.12+.2*S(t),1,.25+.15*S(t,.2)],uaR:[-.55,.75+.2*S(t,.3),.4],faR:[-.05+.2*S(t,.4),1,.2],
    haL:[-.4,0,0],haR:[-.4,0,0],thL:[.12,-1,.12],shL:[.05,-1,-.1],thR:[-.12,-1,-.08],shR:[-.05,-1,-.2]}),
  grapple:t=>({pos:[0,-.08,0],rot:[.45+.08*S(t),.12*S(t,.3),.1*S(t)],belly:[.15,.12*S(t),0],chest:[.05,.2*S(t),0],head:[-.2,.4,.2],
    uaL:[.45,.15+.2*S(t),1],faL:[-.45,.35,1],uaR:[-.55,.35-.2*S(t),.9],faR:[.45,.1,1],
    thL:[.25,-1,.55],shL:[.1,-1,-.4],thR:[-.2,-1,-.35],shR:[-.15,-1,-.75],foR:[.4,0,0]}),
  tomb:t=>({rot:[.05+.06*S(t),.12*S(t,.3),0],belly:[.1,.1*S(t),0],chest:[-.1+.08*S(t),.1*S(t,.2),0],head:[-.3,.45*S(t,.1),0],
    uaL:[.75,-.55,.35],faL:[.35,-1,.35],uaR:[-.45,.8+.15*S(t),.45],faR:[.05+.2*S(t),1,.35],haR:[-.3,0,0],thL:[.05,-1,0],thR:[-.05,-1,0]}),
  wade:t=>({rot:[.12,.15*S(t),.05*S(t)],belly:[0,.12*S(t),0],chest:[-.05,-.2*S(t),0],head:[-.2,.2*S(t),0],
    uaL:[.85,.2+.12*S(t),.45],faL:[.35,.75,.65],uaR:[-.85,.2-.12*S(t),.45],faR:[-.35,.75,.65],...walkLegs(t,.4,.5)}),
  run:t=>({pos:[0,-.04+.05*S(t,0,2),0],rot:[.32,0,.05*S(t)],belly:[.12,.15*S(t),0],chest:[.12,-.25*S(t),0],head:[.1,.1,0],
    uaL:[.55,.75,.5],faL:[-.75,.75,-.1],uaR:[-.55,.45+.3*S(t),.7],faR:[.5,1,0],
    thL:[.03,-1,.95*S(t)+.2],shL:[.03,-1,.7*S(t)-.55-.6*Math.max(0,C(t))],thR:[-.03,-1,-.95*S(t)+.2],shR:[-.03,-1,-.7*S(t)-.55-.6*Math.max(0,-C(t))],foL:[.3,0,0],foR:[.3,0,0]}),
  trudge:t=>({pos:[0,-.02+.015*S(t,0,2),0],rot:[.16,0,.03*S(t)],belly:[.16,.06*S(t),0],chest:[.2,-.08*S(t),0],head:[.42,.08*S(t),0],
    uaL:[.3,-1,.3],faL:[-.45,-.15,1],uaR:[-.3,-1,.3],faR:[.45,-.05,1],...walkLegs(t,.38,.45)}),
  scourge:t=>({pos:[0,-.03,0],rot:[-.05,.1*S(t),.06*S(t)],belly:[-.25,.1*S(t),0],chest:[-.32+.12*S(t,0,2),.2*S(t),0],head:[-.5,.2,0],
    uaL:[.85,.4+.2*S(t,.2),-.45],faL:[.6,1,-.3],uaR:[-.85,.1+.3*S(t,.6),-.5],faR:[-.55,.8,-.65],...walkLegs(t,.55,.6)}),
  frozen:t=>({rot:[.18,0,.02*S(t)],belly:[.2,0,0],chest:[.28,.02*S(t),0],head:[.48+.015*S(t,0,3),.3,.1],
    uaL:[.6,-.9,.35],faL:[-.75,-.2,.6],uaR:[-.6,-.9,.3],faR:[.75,-.05,.6],thL:[.05,-1,0],thR:[-.05,-1,0]}),
  frozenReach:t=>({rot:[-.25,.3,.12],belly:[-.2,0,0],chest:[-.3,.1,.1],head:[-.6,.2+.02*S(t,0,3),0],
    uaL:[.35,.95,.4],faL:[.05,1,.35+.02*S(t,0,3)],haL:[-.5,0,0],uaR:[-.75,-.25,.6],faR:[-.2,-.3,1],thL:[.05,-1,.2],thR:[-.1,-1,-.1]}),
  mourn:t=>({pos:[0,-.80,0],rot:[.1,0,.02*S(t)],belly:[.4,0,0],chest:[.4+.03*S(t),0,0],head:[.55,.12*S(t,.2),0],
    uaL:[.35,-.35,.9],faL:[-.9,-.15,.5],uaR:[-.35,-.35,.9],faR:[.9,-.1,.5],
    thL:[.15,.55,1],shL:[.02,-1,-.05],thR:[-.15,.55,1],shR:[-.02,-1,-.05]}),
  paolo:t=>({rot:[1.05+.05*S(t),0,.15+.05*S(t,.2)],belly:[-.1,0,0],chest:[-.12,.06*S(t),0],head:[-.1,.45,.35],
    uaL:[.45,-.1,.95],faL:[-.75,.05,.75],uaR:[-.45,-.25,.9],faR:[.85,-.25,.55],
    thL:[.1,-1,-.02+.1*S(t)],shL:[.05,-1,-.35+.15*S(t,.1)],thR:[-.1,-1,.12+.1*S(t,.4)],shR:[-.05,-1,-.2+.15*S(t,.5)],foL:[.8,0,0],foR:[.8,0,0]}),
  dangle:t=>({rot:[0,0,.12*S(t)],belly:[.12*S(t),0,.1*S(t,.2)],chest:[.1*S(t,.1),0,0],head:[0,0,0],
    uaL:[.8,-.4+.6*S(t,.1),.4],faL:[.6,-.5+.7*S(t,.2),.6],uaR:[-.8,-.3+.6*S(t,.55),.4],faR:[-.6,-.5+.7*S(t,.7),.6],
    thL:[.1,-1,.35+.55*S(t)],shL:[.05,-1,-.4+.6*S(t,.12)],thR:[-.1,-1,.3-.55*S(t)],shR:[-.05,-1,-.4-.6*S(t,.12)],foL:[.6,0,0],foR:[.6,0,0]}),
  stand:t=>({rot:[.02,0,.01*S(t)],belly:[.02,.03*S(t),0],chest:[.04,.02*S(t,.2),0],head:[.12,.15*S(t,.1),0],
    uaL:[.3,-1,.25],faL:[-.55,.05,.85],uaR:[-.35,-1,.0],faR:[-.1,-1,.35]}),
};
export const CLIP_NAMES=Object.keys(CLIPS);
