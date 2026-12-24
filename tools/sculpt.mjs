// Sculpts every organic form as a signed distance field and meshes it (surface nets).
// node tools/sculpt.mjs [name ...]   -> assets/meshes/<name>.bin
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import fs from 'node:fs'; import os from 'node:os'; import {fileURLToPath} from 'node:url';
import {JOINT,CLIPS,solve,mv3,euler,norm} from '../src/skeleton.js';
import {makeNoise,sampler,mulberry} from '../src/noise.js';

const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;};
const smax=(a,b,k)=>-smin(-a,-b,k);
const clamp=(x,a,b)=>x<a?a:x>b?b:x, sstep=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x);};
const curve=(pts)=>x=>{if(x<=pts[0][0])return pts[0][1];for(let i=1;i<pts.length;i++)if(x<=pts[i][0]){const t=(x-pts[i-1][0])/(pts[i][0]-pts[i-1][0]);const s=t*t*(3-2*t);return pts[i-1][1]+(pts[i][1]-pts[i-1][1])*s;}return pts[pts.length-1][1];};
const rc=(a,b,r1,r2)=>{const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=1/(dx*dx+dy*dy+dz*dz);return (x,y,z)=>{const px=x-a[0],py=y-a[1],pz=z-a[2],t=clamp((px*dx+py*dy+pz*dz)*l,0,1),ex=px-dx*t,ey=py-dy*t,ez=pz-dz*t;return Math.sqrt(ex*ex+ey*ey+ez*ez)-(r1+(r2-r1)*t);};};
const el=(c,r,R)=>{const m=Math.min(...r);return (x,y,z)=>{let px=x-c[0],py=y-c[1],pz=z-c[2];if(R){const a=R[0]*px+R[3]*py+R[6]*pz,b=R[1]*px+R[4]*py+R[7]*pz,d=R[2]*px+R[5]*py+R[8]*pz;px=a;py=b;pz=d;}
  const k0=Math.hypot(px/r[0],py/r[1],pz/r[2]),k1=Math.hypot(px/r[0]**2,py/r[1]**2,pz/r[2]**2);return k1<1e-6?-m:k0*(k0-1)/k1;};};
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];

const C={skin:[196,160,132,40],hair:[74,54,38,30],mouth:[40,10,8,60],nail:[120,100,80,90]};

// ---- human figure: [bone, sdf, k, op('u'|'s'), colour] in bind pose --------------------
function human(o={}){if(!Object.keys(o).length)o={locks:true};
  const m=o.m||1, P=[], u=(b,f,k,c)=>P.push([b,f,k,'u',c||C.skin]), s=(b,f,k,c)=>P.push([b,f,k,'s',c]);
  u(0,el([0,.955,0],[.150*m**.3,.105,.100]),.05); u(1,el([0,1.10,.006],[.128*m**.3,.13,.090]),.07);
  u(2,el([0,1.285,-.005],[.160*m**.5,.165,.112*m**.4]),.07);
  u(2,el([0,1.395,-.012],[.165*m**.4,.085,.090]),.05); u(2,rc([-.13,1.425,-.01],[.13,1.425,-.01],.050,.050),.05);
  for(const S of [1,-1]){
    u(2,el([S*.078,1.352,.070],[.090*m**.5,.062,.031*m],euler(-.15,0,S*.18)),.032);
    u(2,el([S*.115,1.255,-.045],[.060*m,.130,.055*m],euler(0,0,S*-.15)),.045);
    u(2,rc([S*.02,1.52,-.025],[S*.165*m**.3,1.445,-.018],.043*m,.034*m),.05);
    u(2,rc([S*.02,1.432,.075],[S*.16,1.450,.035],.013,.014),.018);           // clavicle
    u(2,el([S*.085,1.36,-.095],[.070,.075,.030*m],euler(0,0,S*.35)),.03);      // scapula
    u(1,el([S*.036,1.165,.083],[.034,.030,.016*m]),.014); u(1,el([S*.034,1.10,.086],[.032,.030,.015*m]),.014); u(1,el([S*.030,1.03,.080],[.030,.036,.014*m]),.016);
    u(0,el([S*.076,.915,-.062],[.084,.084,.074]),.03);
    const up=S>0?4:7, jS=JOINT[up], jE=JOINT[up+1], jW=JOINT[up+2], d=[S*Math.SQRT1_2,-Math.SQRT1_2,0], n=[S*Math.SQRT1_2,Math.SQRT1_2,0];
    u(up,el(add(jS,d,.035),[.062*m,.078*m,.062*m],euler(0,0,S*.78)),.045);
    u(up,rc(jS,jE,.046*m,.036*m),.04);
    u(up,el(add(add(jS,d,.165),[0,0,1],.018),[.034*m,.080,.034*m],euler(0,0,S*.785)),.022);
    u(up,el(add(add(jS,d,.150),[0,0,-1],.020),[.036*m,.090,.032*m],euler(0,0,S*.785)),.022);
    u(up+1,rc(jE,jW,.037*m,.024*m),.03);
    u(up+1,el(add(add(jE,d,.075),n,.008),[.043*m,.085,.038*m],euler(0,0,S*.785)),.028);
    u(up+2,el(add(jW,d,.055),[.018*m**.5,.050,.038],euler(0,0,S*.785)),.022);
    for(let i=0;i<4;i++){const z=(i-1.5)*.0185,b=add(jW,d,.095),L=[.066,.080,.076,.058][i];
      const a=[b[0],b[1],z],k=add(a,[d[0]-n[0]*.18,d[1]-n[1]*.18,z*2.2],L*.55),e=add(k,[d[0]-n[0]*.7,d[1]-n[1]*.7,z*1.5],L*.55);
      u(up+2,rc(a,k,.0098,.0088),.007);u(up+2,rc(k,e,.0088,.0068),.005);}
    u(up+2,rc(add(add(jW,d,.03),[0,0,1],.022),add(add(jW,d,.085),[-n[0]*.02,-n[1]*.02,.062],1),.012,.009),.012);
    const h=S>0?10:13, jH=JOINT[h], jK=JOINT[h+1], jA=JOINT[h+2];
    u(h,rc(jH,jK,.080*m**.4,.050),.05);
    u(h,el([S*.108,.735,.032],[.058,.150,.046*m]),.035); u(h,el([S*.090,.70,-.032],[.054,.145,.042*m]),.035);
    u(h+1,rc(jK,jA,.047,.030),.03); u(h+1,el([S*.108,.505,.045],[.030,.036,.022]),.018);
    u(h+1,el([S*.104,.365,-.030],[.044*m**.5,.105,.040*m]),.028); u(h+1,rc([S*.104,.44,.036],[S*.10,.14,.018],.014,.010),.02);
    u(h+2,rc([S*.10,.050,-.045],[S*.108,.030,.115],.032,.022),.03); u(h+2,rc([S*.10,.075,-.01],[S*.106,.045,.085],.032,.022),.03);
    for(let i=0;i<4;i++)u(h+2,rc([S*(.092+i*.0125),.024,.115],[S*(.094+i*.0135),.017,.148-i*.007],.0105,.0085),.007);
  }
  if(o.locks||o.wrap){const w=o.cloth||[196,184,160,6];u(0,el([0,.930,.002],[.170*m**.4,.072,.138]),.012,w);for(const S of [1,-1]){u(S>0?10:13,rc([S*.088,.905,.0],[S*.112,.690,.006],.096*m**.3,.112*m**.3),.02,w);u(S>0?10:13,rc([S*.115,.80,.085],[S*.120,.735,.10],.030,.020),.03,w);}u(0,rc([.172,.955,.03],[.214,.850,.055],.030,.012),.02,w);u(0,rc([.05,.93,.125],[.03,.70,.140],.046,.040),.03,w);}
  s(2,rc([0,1.46,-.150],[0,1.12,-.128],.022,.020),.05); s(1,rc([0,1.12,-.122],[0,.98,-.128],.020,.018),.04);
  s(2,rc([0,1.42,.125],[0,1.26,.128],.012,.010),.03); s(1,rc([0,1.2,.112],[0,1.02,.106],.009,.007),.018);
  u(3,rc([0,1.47,-.012],[0,1.60,.008],.056*m**.5,.050*m**.4),.035);
  if(o.head!==false)head(P,3,0,o);
  return P;
}
function head(P,b,yaw,o={}){
  const R=euler(0,yaw,0),q=o.hs||1,H=[0,1.695,0],c3=v=>{const w=mv3(R,[v[0]*q,(v[1]-H[1])*q,v[2]*q]);return [w[0],w[1]+H[1],w[2]];},r3=v=>v.map(x=>x*q);
  const e=(c,r,k,op,col,Q)=>P.push([b,el(c3(c),r3(r),Q?mulR(R,Q):R),k*q,op,col||C.skin]), r=(a,z,r1,r2,k,op,col)=>P.push([b,rc(c3(a),c3(z),r1*q,r2*q),k*q,op,col||C.skin]);
  const mo=o.mouth===undefined?.55:o.mouth;
  e([0,1.715,-.012],[.074,.090,.092],.03,'u'); e([0,1.665,.032],[.056,.072,.056],.03,'u');
  for(const S of [1,-1]){e([S*.036,1.668,.060],[.022,.016,.022],.016,'u');r([S*.050,1.655,.022],[S*.018,1.602-.01*mo,.066],.018,.015,.02,'u');
    e([S*.078,1.680,-.004],[.010,.026,.017],.008,'u');}
  r([S0(0),1.598-.012*mo,.070],[0,1.600-.012*mo,.074],.019,.017,.018,'u');
  r([-.044,1.712,.074],[0,1.706,.086],.012,.012,.014,'u'); r([.044,1.712,.074],[0,1.706,.086],.012,.012,.014,'u');
  for(const S of [1,-1]){e([S*.029,1.690,.092],[.0185,.0135,.016],.012,'s',[60,40,34,60]);e([S*.029,1.690,.079],[.0115,.0105,.0105],.003,'u',o.eye||[150,140,125,160]);}
  r([0,1.700,.086],[0,1.662,.107],.0085,.0125,.010,'u'); e([.011,1.659,.096],[.008,.007,.009],.006,'u');e([-.011,1.659,.096],[.008,.007,.009],.006,'u');
  e([0,1.633-.008*mo,.094],[.0225,.006+.017*mo,.024],.009,'s',C.mouth);
  if(o.hair!==false){const h=o.hair||C.hair;e([0,1.738,-.024],[.081,.080,.088],.012,'u',h);if(o.locks)for(let i=0;i<15;i++){const a=.95+i/14*4.38,y=1.755-.02*(i%2),q=[Math.sin(a)*.074,y,-.022+Math.cos(a)*.078],z=[Math.sin(a+.25*Math.sin(i*2.3))*(.088+.012*(i%3)),y-.115-.035*((i*7)%4),-.034+Math.cos(a)*.092];r(q,z,.021,.008,.016,'u',h);}if(o.long){e([0,1.62,-.055],[.075,.13,.05],.03,'u',h);}}
  if(o.beard){const h=o.beard;e([0,1.590,.062],[.046,.052,.034],.016,'u',h);r([0,1.575,.07],[0,1.50,.085],.032,.012,.02,'u',h);e([0,1.633-.008*mo,.10],[.017,.005+.015*mo,.02],.006,'s',C.mouth);}
}
const S0=x=>x;
const mulR=(a,b)=>{const r=[];for(let i=0;i<3;i++)for(let j=0;j<3;j++)r[i*3+j]=a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j];return r;};

// Evaluate a prim list, optionally posed by the skeleton.
function field(P,pose){
  const B=pose?solve(pose):null, by=[...Array(16)].map(()=>[]); P.forEach((p,i)=>by[p[0]].push(p));
  const Q=[...Array(16)].map(()=>[0,0,0]);
  const locate=(x,y,z)=>{for(let b=0;b<16;b++){const q=Q[b];if(B){const {R,t}=B[b],a=x-t[0],c=y-t[1],d=z-t[2];q[0]=R[0]*a+R[3]*c+R[6]*d;q[1]=R[1]*a+R[4]*c+R[7]*d;q[2]=R[2]*a+R[5]*c+R[8]*d;}else{q[0]=x;q[1]=y;q[2]=z;}}};
  const f=(x,y,z)=>{locate(x,y,z);let d=9;for(let i=0;i<P.length;i++){const p=P[i],q=Q[p[0]],e=p[1](q[0],q[1],q[2]);d=p[3]==='u'?smin(d,e,p[2]):smax(d,-e,p[2]);}return d;};
  const col=(x,y,z)=>{locate(x,y,z);let best=9,c=C.skin,r=[0,0,0,0],w=0;for(const p of P){const q=Q[p[0]],e=p[1](q[0],q[1],q[2]);if(p[3]==='s'){if(p[4]&&Math.abs(e)<.006){for(let i=0;i<4;i++)r[i]+=p[4][i]*8;w+=8;}continue;}const g=Math.exp(-Math.max(e,-.005)*220);for(let i=0;i<4;i++)r[i]+=p[4][i]*g;w+=g;}return w>1e-9?r.map(v=>v/w):c;};
  return {f,col};
}
const boneSeg=JOINT.map((j,i)=>{const end={0:[0,.90,0],1:JOINT[2],2:[0,1.44,0],3:[0,1.78,0],6:add(JOINT[6],[.7071,-.7071,0],.16),9:add(JOINT[9],[-.7071,-.7071,0],.16),12:[.108,.03,.14],15:[-.108,.03,.14]}[i]||JOINT[i+1];return [j,end];});
const boneR=[.12,.11,.13,.08,.05,.04,.03,.05,.04,.03,.075,.05,.035,.075,.05,.035];
function weights(x,y,z,allow){
  const w=[];for(let i=0;i<16;i++){if(allow&&!allow.includes(i))continue;const [a,b]=boneSeg[i],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],t=clamp(((x-a[0])*dx+(y-a[1])*dy+(z-a[2])*dz)/(dx*dx+dy*dy+dz*dz+1e-9),0,1);
    const d=Math.max(0,Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t,z-a[2]-dz*t)-boneR[i]*.8);w.push([i,1/(d*d*d*4000+.0009+d*.02)]);}
  w.sort((a,b)=>b[1]-a[1]);const k=w.slice(0,4);while(k.length<4)k.push([0,0]);const m=k[0][1];let s=0;for(const e of k){e[1]=Math.pow(e[1]/m,1.6);s+=e[1];}return k.map(e=>[e[0],e[1]/s]);
}

// ---- surface nets -------------------------------------------------------------------
function mesh({f,col},lo,hi,h,opt={}){
  const nx=Math.ceil((hi[0]-lo[0])/h)+1,ny=Math.ceil((hi[1]-lo[1])/h)+1,nz=Math.ceil((hi[2]-lo[2])/h)+1,F=new Float32Array(nx*ny*nz),BS=6,ix=(i,j,k)=>i+nx*(j+ny*k);
  const lim=h*BS*.87*(opt.safe||1.5);
  for(let k=0;k<nz;k+=BS)for(let j=0;j<ny;j+=BS)for(let i=0;i<nx;i+=BS){
    const c=f(lo[0]+(i+BS/2)*h,lo[1]+(j+BS/2)*h,lo[2]+(k+BS/2)*h),skip=Math.abs(c)>lim;
    for(let c3=k;c3<Math.min(k+BS,nz);c3++)for(let b=j;b<Math.min(j+BS,ny);b++)for(let a=i;a<Math.min(i+BS,nx);a++)F[ix(a,b,c3)]=skip?c:f(lo[0]+a*h,lo[1]+b*h,lo[2]+c3*h);}
  const V=new Int32Array(nx*ny*nz).fill(-1),pos=[],idx=[];
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    let n=0,sx=0,sy=0,sz=0;const g=[];for(let c=0;c<8;c++)g[c]=F[ix(i+(c&1),j+(c>>1&1),k+(c>>2))];
    let neg=0;for(let c=0;c<8;c++)if(g[c]<0)neg++;if(neg===0||neg===8)continue;
    for(const [a,b] of EDG){if((g[a]<0)===(g[b]<0))continue;const t=g[a]/(g[a]-g[b]);sx+=(a&1)+((b&1)-(a&1))*t;sy+=(a>>1&1)+((b>>1&1)-(a>>1&1))*t;sz+=(a>>2)+((b>>2)-(a>>2))*t;n++;}
    V[ix(i,j,k)]=pos.length/3;pos.push(lo[0]+(i+sx/n)*h,lo[1]+(j+sy/n)*h,lo[2]+(k+sz/n)*h);}
  const quad=(a,b,c,d,fl)=>{if(a<0||b<0||c<0||d<0)return;fl?idx.push(a,c,b,a,d,c):idx.push(a,b,c,a,c,d);};
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const s=F[ix(i,j,k)]<0;
    if(s!==(F[ix(i+1,j,k)]<0))quad(V[ix(i,j-1,k-1)],V[ix(i,j,k-1)],V[ix(i,j,k)],V[ix(i,j-1,k)],!s);
    if(s!==(F[ix(i,j+1,k)]<0))quad(V[ix(i-1,j,k-1)],V[ix(i-1,j,k)],V[ix(i,j,k)],V[ix(i,j,k-1)],!s);
    if(s!==(F[ix(i,j,k+1)]<0))quad(V[ix(i-1,j-1,k)],V[ix(i,j-1,k)],V[ix(i,j,k)],V[ix(i-1,j,k)],!s);}
  const nv=pos.length/3,nrm=new Int8Array(nv*4),clr=new Uint8Array(nv*4),bi=new Uint8Array(nv*4),bw=new Uint8Array(nv*4),e=h*.45,aoR=opt.ao||h*14;
  for(let v=0;v<nv;v++){const x=pos[v*3],y=pos[v*3+1],z=pos[v*3+2];
    let gx=f(x+e,y,z)-f(x-e,y,z),gy=f(x,y+e,z)-f(x,y-e,z),gz=f(x,y,z+e)-f(x,y,z-e);const l=Math.hypot(gx,gy,gz)||1;gx/=l;gy/=l;gz/=l;
    let ao=0,w=.5;for(let i=1;i<=4;i++){const s=aoR*i/4;ao+=w*clamp((s-f(x+gx*s,y+gy*s,z+gz*s))/s,0,1.2);w*=.62;}
    nrm.set([gx*127,gy*127,gz*127,clamp(1-ao*1.15,0,1)*127],v*4);
    const c=col(x,y,z,gx,gy,gz);clr.set(c.map(a=>clamp(a,0,255)),v*4);
    if(opt.skin){const k=weights(x,y,z,opt.skin===true?null:opt.skin);let sum=0;for(let i=0;i<4;i++){bi[v*4+i]=k[i][0];const q=i<3?Math.round(k[i][1]*255):255-sum;bw[v*4+i]=clamp(q,0,255);sum+=q;}}}
  return {pos:new Float32Array(pos),nrm,clr,bi:opt.skin?bi:null,bw:opt.skin?bw:null,idx:new Uint32Array(idx)};
}
const EDG=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
function save(name,m){
  let lo=[9e9,9e9,9e9],hi=[-9e9,-9e9,-9e9];const n=m.pos.length/3;for(let i=0;i<n;i++)for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],m.pos[i*3+a]);hi[a]=Math.max(hi[a],m.pos[i*3+a]);}
  const q=new Uint16Array(n*4);for(let i=0;i<n;i++)for(let a=0;a<3;a++)q[i*4+a]=Math.round((m.pos[i*3+a]-lo[a])/(hi[a]-lo[a])*65535);
  const small=n<65536,I=small?new Uint16Array(m.idx):m.idx, parts=[q,m.nrm,m.clr];if(m.bi)parts.push(m.bi,m.bw);
  const H=Buffer.alloc(64);H.writeUInt32LE(n,0);H.writeUInt32LE(m.idx.length,4);H.writeUInt32LE(m.bi?1:0,8);H.writeUInt32LE(small?1:0,12);[...lo,...hi].forEach((v,i)=>H.writeFloatLE(v,16+i*4));
  const buf=Buffer.concat([H,...parts.map(p=>Buffer.from(p.buffer,p.byteOffset,p.byteLength)),Buffer.from(I.buffer)]);
  fs.mkdirSync('assets/meshes',{recursive:true});fs.writeFileSync(`assets/meshes/${name}.bin`,buf);
  return `${name}: ${n} v, ${m.idx.length/3} t, ${(buf.length/1024).toFixed(0)} KB`;
}

// ---- robes ----------------------------------------------------------------------------
const fold=t=>{const s=.5+.5*Math.sin(t*2);return s*s*(1.55-.55*s)+.18;}; // narrow ridges, wide valleys
function robe(o,ns){
  const A=curve(o.a),B=curve(o.b),Z=curve(o.z||[[0,0],[1,0]]),X=curve(o.x||[[0,0],[1,0]]);
  return (x,y,z)=>{const cx=x-X(y),cz=z-Z(y),a=A(y),b=B(y),ph=Math.atan2(cx,-cz),n1=ns(ph*.9+5,y*1.1,o.seed||0),n2=ns(ph*1.7,y*2.1+3,(o.seed||0)+2);
    const r=Math.hypot(cx/a,cz/b),low=sstep(1.45,.1,y);
    let d=(r-1)*Math.min(a,b)*(.75+.25*Math.min(r,2));
    const m1=.30+1.15*sstep(-.45,.55,ns(ph*1.1+9,y*.55,7)),m2=sstep(-.35,.5,ns(ph*1.6+3,y*.9,11)),m3=sstep(-.4,.45,ns(cx*4+7,y*2.2,cz*4));
    d-=o.f*1.25*m1*(.18+1.0*low)*(fold(ph*o.n*.42+n1*1.9+y*.55)-.62);
    d-=o.f*.55*m2*low*(fold(ph*o.n*.97+n2*2.0+1)-.62);
    const sw=(y*.80+cx*(o.sw||.6)+.10*n1)*9.5+n1*2.6;d-=o.f*.95*m3*sstep(.45,.85,y)*sstep(1.50,1.32,y)*(fold(sw)-.62);
    d-=.006*n2;
    d=smax(d,y-(o.top||1.50),.03);return smax(d,(o.hem||.02)-y+.018*Math.sin(ph*4+1),.02);};
}
function hero(kind,ns){
  const dante=kind==='dante',cl=dante?[150,22,16,55]:[196,184,158,45],cl2=dante?[120,16,12,55]:[172,158,130,45];
  const P=human({mouth:0,hs:1.10,long:dante,hair:dante?[34,24,18,30]:[150,142,130,30],beard:dante?null:[165,158,146,30]}).filter(p=>p[0]===3||(!dante&&(p[0]===8||p[0]===9)));
  const pose=dante?{head:[.12,-.38,.06],chest:[0,-.05,0]}:{head:[.20,.62,-.03],chest:[0,.06,0],uaR:[-.4,-.95,.35],faR:[.75,.62,.62],haR:[0,0,.2]};
  const H=field(P,pose);
  const body=robe(dante?{a:[[0,.40],[.25,.345],[.7,.285],[1.0,.262],[1.25,.268],[1.37,.246],[1.45,.18],[1.51,.105],[1.56,.08]],b:[[0,.40],[.25,.31],[.7,.225],[1.0,.185],[1.25,.175],[1.37,.150],[1.44,.115],[1.50,.082],[1.56,.05]],z:[[0,-.13],[.5,-.04],[1.1,0],[1.5,-.012]],x:[[0,.02],[.9,-.015],[1.5,0]],n:9,f:.040,sw:.75,seed:1}
    :{a:[[0,.31],[.3,.285],[.8,.258],[1.1,.245],[1.28,.250],[1.38,.225],[1.45,.15],[1.51,.075],[1.56,.045]],b:[[0,.29],[.3,.25],[.8,.20],[1.1,.18],[1.28,.170],[1.38,.145],[1.45,.110],[1.51,.075],[1.56,.045]],z:[[0,-.05],[.6,-.01],[1.5,-.012]],x:[[0,-.02],[.9,.01],[1.5,0]],n:10,f:.034,sw:-.85,seed:4},ns);
  // sleeves + mantle edge
  const sl=dante?[[rc([-.20,1.36,0],[-.315,1.10,.03],.090,.085),rc([-.315,1.10,.03],[-.25,.92,.17],.085,.070)],[rc([.20,1.36,0],[.30,1.10,.05],.088,.080),rc([.30,1.10,.05],[.18,1.00,.20],.080,.06)]]
    :[[rc([-.19,1.36,0],[-.29,1.12,.04],.082,.075),rc([-.29,1.12,.04],[-.14,1.24,.18],.072,.050)],[rc([.19,1.36,0],[.27,1.10,.0],.084,.080),rc([.27,1.10,0],[.22,.86,.06],.080,.075)]];
  const leaves=[];if(dante)for(let i=0;i<34;i++){const a=i/34*6.283,r=.096,up=i%2?1:-1,c=[Math.sin(a)*r,1.752+up*.010+.012*Math.cos(a),-.016+Math.cos(a)*(r+.006)];leaves.push(el(c,[.0075,.030,.014],mulR(euler(0,a,0),euler(up*.35+.25,0,.9+up*.35))));}
  const hB=euler(...pose.head),J=JOINT[3];
  const lf=(x,y,z)=>{if(!dante)return 9;const a=x-J[0],b=y-J[1],c=z-J[2],qx=hB[0]*a+hB[3]*b+hB[6]*c,qy=hB[1]*a+hB[4]*b+hB[7]*c+J[1],qz=hB[2]*a+hB[5]*b+hB[8]*c;let d=9;for(const l of leaves)d=Math.min(d,l(qx,qy,qz+.0));return d;};
  const cloth=(x,y,z)=>{let d=body(x,y,z);for(const s of sl){let e=Math.min(9,smin(s[0](x,y,z),s[1](x,y,z),.05));e-=.024*(fold((x*.8-y+z*.6)*13+ns(x*4,y*4,z*4)*2.4)-.6);d=smin(d,e,.045);}
    // rolled collar / hood lying on the back
    const n=ns(x*7,y*7,z*7+9);{const q=Math.hypot(x/.098,(z+.012)/.090),t=Math.hypot((q-1)*.094,y-1.515-.012*Math.sin(x*20)-.25*z);d=smin(d,t-.034-.008*n,.05);}if(dante)d=smin(d,el([0,1.40,-.125],[.105,.085,.042])(x,y,z)-.012*fold(x*50+y*20),.035);return d;};
  const curls=(x,y,z)=>.0075*ns(x*26,y*26,z*26,3);
  const f=(x,y,z)=>{let h=y>1.35?H.f(x,y,z)-(z<.05&&y>1.6?curls(x,y,z):0):(dante?9:H.f(x,y,z));return Math.min(cloth(x,y,z),h,y>1.6?lf(x,y,z):9);};
  const col=(x,y,z)=>{const c=cloth(x,y,z),l=y>1.6?lf(x,y,z):9;if(l<.004)return [92,96,44,70];if(c<.006){const n=ns(x*5,y*5,z*5);const k=.5+.5*n;return cl.map((v,i)=>v*k+cl2[i]*(1-k));}return H.col(x,y,z);};
  return {f,col};
}
function robed(kind,ns){ // limbo philosopher / hooded hypocrite, bind pose, trunk-weighted
  const hood=kind==='hood',P=human({mouth:.1,hair:[120,112,100,30],beard:[140,132,120,30]}).filter(p=>p[0]===3),H=field(P);
  const cl=hood?[176,128,44,170]:[178,172,156,40];
  const body=robe(hood?{a:[[0,.36],[.4,.31],[.9,.28],[1.25,.27],[1.4,.22],[1.5,.12],[1.56,.09]],b:[[0,.33],[.4,.27],[.9,.22],[1.25,.19],[1.4,.15],[1.5,.10],[1.56,.09]],n:7,f:.036,seed:6,top:1.60}
    :{a:[[0,.29],[.4,.26],[.9,.24],[1.25,.245],[1.38,.21],[1.46,.12],[1.52,.06]],b:[[0,.27],[.4,.22],[.9,.18],[1.25,.17],[1.38,.14],[1.46,.10],[1.52,.06]],n:9,f:.030,seed:8,sw:.9},ns);
  const arm=[rc([-.2,1.34,0],[-.27,1.08,.08],.075,.07),rc([-.27,1.08,.08],[-.02,1.10,.23],.068,.06),rc([.2,1.34,0],[.27,1.06,.08],.075,.07),rc([.27,1.06,.08],[.02,1.05,.23],.068,.06)];
  const cloth=(x,y,z)=>{let d=body(x,y,z);for(const a of arm)d=smin(d,a(x,y,z)-.010*(fold((x-y+z)*24)-.6),.05);
    if(hood){let h=el([0,1.68,-.015],[.125,.155,.135])(x,y,z)-.008*fold(y*30+x*10);h=smax(h,-el([0,1.655,.10],[.072,.095,.09])(x,y,z),.02);h=smax(h,-el([0,1.67,.01],[.098,.125,.105])(x,y,z),.01);d=smin(d,h,.05);}return d;};
  return {f:(x,y,z)=>Math.min(cloth(x,y,z),y>1.4?H.f(x,y,z):9),col:(x,y,z)=>cloth(x,y,z)<.006?cl:H.col(x,y,z)};
}
// ---- Lucifer: three faces, buried to the waist -------------------------------------------
function lucifer(ns){
  const P=human({m:1.42,head:false}).filter(p=>p[0]<10||p[0]===10||p[0]===13);
  const sk=[118,122,134,90],hr=[34,34,44,60];P.forEach(p=>{if(p[4])p[4]=sk;});
  P.push([3,rc([0,1.46,-.015],[0,1.62,.0],.090,.080),.05,'u',sk]);for(const S of [1,-1]){P.push([2,rc([S*.05,1.56,-.03],[S*.20,1.475,-.02],.055,.055),.07,'u',sk],[S>0?4:7,el([S*.205,1.415,0],[.088,.095,.088]),.05,'u',sk],[2,el([S*.085,1.35,.095],[.105,.075,.050],euler(-.15,0,S*.18)),.025,'u',sk]);}
  const faces=[[0,.95,[128,78,70,90]],[1.95,.55,[78,74,82,80]],[-1.95,.55,[138,130,104,80]]];
  for(const [a,mo,c] of faces){const n=P.length;head(P,3,a,{hs:1.22,mouth:mo+.35,hair:false,beard:hr,eye:[255,120,40,255]});
    for(let i=n;i<P.length;i++)if(P[i][4]===C.skin)P[i][4]=c;}
  // shift side faces outwards a little, build crest
  P.push([3,el([0,1.765,-.02],[.108,.098,.108]),.03,'u',hr]);
  for(let i=0;i<22;i++){const a=i*2.4,q=Math.sqrt((i+.5)/22),r=.085*q,b=[Math.sin(a)*r,1.80+.045*(1-q*q),-.02+Math.cos(a)*r],e=[b[0]*1.5+.01*Math.sin(i*7),b[1]+.050+.03*Math.sin(i*3.1),b[2]*1.2-.075-.03*Math.cos(i*5)];P.push([3,rc(b,e,.026,.007),.026,'u',hr]);}
  for(const S of [1,-1]){const hn=[92,84,74,150],k=[[.075,1.80,.03],[.150,1.875,.0],[.205,1.965,-.03],[.215,2.060,-.02],[.180,2.130,.03]];for(let i=0;i<4;i++){const f=v=>[S*v[0],v[1],v[2]];P.push([3,rc(f(k[i]),f(k[i+1]),.034-.0075*i,.0265-.0075*i),i?.004:.03,'u',hn]);}}
  for(let i=0;i<14;i++){const a=2.0+i/13*2.28,b=[Math.sin(a)*.09,1.72,-.01+Math.cos(a)*.09],e=[Math.sin(a)*.17,1.50-.04*(i%2),-.03+Math.cos(a)*.13];P.push([3,rc(b,e,.036,.010),.03,'u',hr]);}
  const F=field(P,{belly:[.06,0,0],chest:[.10,0,0],head:[.10,0,0],uaL:[.86,-.42,.26],faL:[.10,-1,.44],uaR:[-.86,-.42,.26],faR:[-.10,-1,.44],haL:[-.5,0,0],haR:[-.5,0,0],thL:[.3,-1,.1],thR:[-.3,-1,.1]});
  const f=(x,y,z)=>F.f(x,y,z)-.0045*ns(x*16,y*9,z*16)-.0022*ns(x*34,y*16,z*34,1);
  return {f,col:F.col};
}
function demon(ns){
  const P=human({m:1.18,wrap:true,cloth:[58,30,24,30],mouth:.9,hair:[24,16,14,40],eye:[255,150,40,255]}),sk=[74,46,38,70];P.forEach(p=>{if(p[4]===C.skin)p[4]=sk;});
  for(const S of [1,-1]){P.push([3,rc([S*.045,1.785,.02],[S*.085,1.86,-.01],.018,.013),.012,'u',[60,48,40,120]],[3,rc([S*.085,1.86,-.01],[S*.075,1.945,.03],.013,.003),.008,'u',[60,48,40,120]]);}
  P.push([0,rc([0,.92,-.10],[0,.55,-.34],.030,.018),.05,'u',sk],[0,rc([0,.55,-.34],[.10,.42,-.55],.018,.012),.02,'u',sk]);
  const pose={rot:[.18,0,0],belly:[.1,.2,0],chest:[.12,.25,0],head:[-.05,-.2,0],uaL:[.75,.1,.55],faL:[-.35,-.25,1],uaR:[-.8,.35,-.2],faR:[.15,.45,.95],thL:[.22,-1,.55],shL:[.1,-1,-.35],thR:[-.22,-1,-.25],shR:[-.1,-1,-.55],foR:[.35,0,0]};
  const F=field(P,pose),a=[.10,1.02,.72],d=norm([-.52,.62,-.20]),sh=[add(a,d,-.75),add(a,d,.85)],T=[rc(sh[0],sh[1],.019,.017)],c=sh[0];
  const n=norm([d[1],-d[0],0]);for(const s of [-1,0,1]){const b=add(c,n,s*.11);T.push(rc(b,add(b,d,-.26),.012,.004));}T.push(rc(add(c,n,-.11),add(c,n,.11),.013,.013));
  const tr=(x,y,z)=>{let e=9;for(const t of T)e=Math.min(e,t(x,y,z));return e;};
  return {f:(x,y,z)=>Math.min(F.f(x,y,z)-.004*ns(x*14,y*14,z*14),tr(x,y,z)),col:(x,y,z)=>tr(x,y,z)<.004?[70,62,56,190]:F.col(x,y,z)};
}
function cerberus(ns){
  const fur=[44,38,32,90],P=[],u=(f,k,c=fur)=>P.push([0,f,k,'u',c]),s=(f,k,c)=>P.push([0,f,k,'s',c]);
  u(el([0,1.25,-.75],[.42,.46,.70]),.2);u(el([0,1.38,.15],[.52,.60,.62]),.25);u(rc([0,1.1,-1.3],[0,1.0,-1.6],.30,.24),.2);
  for(const S of [1,-1]){ // legs
    u(rc([S*.38,1.25,.35],[S*.52,.72,.55],.22,.13),.14);u(rc([S*.52,.72,.55],[S*.50,.14,.72],.12,.085),.08);u(rc([S*.50,.10,.72],[S*.52,.07,1.00],.11,.08),.06);
    u(rc([S*.34,1.05,-1.25],[S*.48,.62,-1.05],.27,.15),.16);u(rc([S*.48,.62,-1.05],[S*.50,.34,-1.55],.12,.08),.08);u(rc([S*.50,.34,-1.55],[S*.50,.09,-1.35],.08,.07),.06);u(rc([S*.50,.08,-1.40],[S*.51,.06,-1.08],.09,.07),.05);
    for(let i=0;i<3;i++){u(rc([S*.52+(i-1)*.065,.07,1.0],[S*.52+(i-1)*.08,.02,1.14],.035,.008),.03,[90,80,66,120]);}
  }
  u(rc([0,1.15,-1.6],[.1,1.35,-2.1],.09,.06),.1);u(rc([.1,1.35,-2.1],[.05,1.75,-2.4],.06,.02),.05);
  const heads=[[0,.30,.0,1.0],[.78,.10,.25,.94],[-.82,.05,-.2,.94]];
  for(const [yaw,pit,rol,q] of heads){
    const base=[Math.sin(yaw)*.18,1.62,.35],R=mulR(euler(0,yaw,0),euler(pit-.12,0,rol)),dir=mv3(euler(-.62,yaw,0),[0,0,1]),nk=add(base,dir,.80);
    u(rc(base,nk,.34,.22),.16);const T=v=>add(nk,mv3(R,v.map(a=>a*q)));
    u(el(T([0,.04,.06]),[.215*q,.20*q,.25*q],R),.08);u(rc(T([0,.04,.20]),T([0,.00,.60]),.135*q,.085*q),.07);u(rc(T([0,-.10,.08]),T([0,-.27,.50]),.10*q,.058*q),.05);
    s(rc(T([0,-.115,.24]),T([0,-.135,.72]),.050*q,.070*q),.03,[70,14,10,140]);
    u(rc(T([0,-.14,.18]),T([0,-.20,.52]),.035*q,.03*q),.02,[110,30,24,150]);
    for(const S of [1,-1]){u(rc(T([S*.13,.17,.0]),T([S*.24,.40,-.10]),.075*q,.012),.05);u(rc(T([S*.05,.14,.20]),T([S*.12,.13,.22]),.045*q,.035*q),.04);
      s(el(T([S*.092,.085,.268]),[.040*q,.026*q,.030*q],R),.02,[20,10,8,60]);u(el(T([S*.092,.085,.250]),[.026*q,.022*q,.022*q],R),.004,[255,70,20,255]);
      for(let i=0;i<5;i++){const z=.30+i*.066;u(rc(T([S*(.072-.006*i),-.035,z]),T([S*(.068-.006*i),-.035-(i===4||i===3?.095:.05),z+.008]),.014*q,.002),.006,[190,176,140,190]);u(rc(T([S*(.052-.005*i),-.180-.03*i,z-.03]),T([S*(.052-.005*i),-.120-.03*i,z-.02]),.012*q,.002),.006,[190,176,140,190]);}}
    u(el(T([0,.045,.665]),[.052*q,.040*q,.035*q],R),.02,[18,14,14,200]);
  }
  const F=field(P);return {f:(x,y,z)=>F.f(x,y,z)-.028*Math.max(0,ns(x*5.5,y*2.4,z*5.5+y))-.014*ns(x*13,y*5,z*13,1),col:F.col};
}
function tree(seed,ns){
  const r=mulberry(seed*77+5),B=[];const go=(p,d,rad,len,lv)=>{const n=lv===0?6:4;for(let i=0;i<n;i++){const w=lv===0?.38:.62;d=norm([d[0]+(r()-.5)*w*1.5,d[1]+(r()-.5)*w*.8+(lv===0?.12:.02),d[2]+(r()-.5)*w*1.5]);const q=add(p,d,len/n),r2=Math.max(.036,rad*(lv===0?.88:.80));B.push([p,q,rad,r2]);
      if(lv<3&&(i>=(lv===0?2:1))&&(lv<2||r()<.75)){const k=lv===0?2:1;for(let j=0;j<k;j++){const a=r()*6.28,s=norm([d[0]*.5+Math.cos(a),d[1]*.35+.25+(r()-.45)*.6,d[2]*.5+Math.sin(a)]);go(q,s,Math.max(.042,r2*(.52+.12*r())),len*(.52+.2*r()),lv+1);}}p=q;rad=r2;}};
  go([0,-.3,0],[(r()-.5)*.5,1,(r()-.5)*.5],.34,3.0,0);
  for(let i=0;i<6;i++){const a=i*1.05+r(),e=[Math.cos(a)*(1+r()*.6),-.35,Math.sin(a)*(1+r()*.6)];B.push([[0,.35,0],[e[0]*.5,.05+.1*r(),e[2]*.5],.20,.12],[[e[0]*.5,.08,e[2]*.5],e,.12,.04]);}
  const G=B.map(b=>({f:rc(...b),c:[(b[0][0]+b[1][0])/2,(b[0][1]+b[1][1])/2,(b[0][2]+b[1][2])/2],R:Math.hypot(b[0][0]-b[1][0],b[0][1]-b[1][1],b[0][2]-b[1][2])/2+b[2]+.12}));
  const raw=(x,y,z)=>{let d=3;for(const g of G){const e=Math.hypot(x-g.c[0],y-g.c[1],z-g.c[2])-g.R;if(e>d)continue;d=smin(d,g.f(x,y,z),.11);}return d;};
  return {f:(x,y,z)=>{const d=raw(x,y,z);if(d>.4)return d;return d-.045*ns(x*4+Math.sin(y*3),y*1.1,z*4)*Math.min(1,.5+Math.abs(.3-y)*.2)-.012*ns(x*11,y*4,z*11,1);},col:(x,y,z)=>{const k=clamp(.55+.6*ns(x*3,y*2,z*3),0,1);return [58*k+14,44*k+10,34*k+8,50];}};
}
function rock(seed,ns){const r=mulberry(seed*31),a=[.85+r()*.4,.75+r()*.3,.85+r()*.4],cut=[...Array(9)].map(()=>[norm([r()-.5,r()-.4,r()-.5]),.72+r()*.22]);
  return {f:(x,y,z)=>{let d=Math.hypot(x/a[0],y/a[1],z/a[2])*Math.min(...a)-.92;for(const [n,c] of cut)d=smax(d,x*n[0]+y*n[1]+z*n[2]-c*Math.min(...a),.05);return d-.10*ns(x*1.6+seed,y*1.6,z*1.6)-.035*ns(x*4.3,y*4.3,z*4.3+seed)+.03*Math.max(0,.25-ns(x*2.2,y*2.2,z*2.2,3));},col:(x,y,z)=>{const k=.75+.35*ns(x*2,y*2,z*2);return [120*k,100*k,78*k,40];}};}
function cliff(ns){ // promontory under the poets; local coords, +z points to the abyss
  return {f:(x,y,z)=>{const w=5.2-.32*Math.max(z,-4)+1.1*ns(z*.22,1,3),tip=5.6+1.2*ns(x*.35,0,7);let d=smax(Math.abs(x+.3*z*.3)-w-(-y)*.28,z-tip-(-y)*.10*(1+.5*ns(x*.3,y*.3,2)),1.6);d=smax(d,y-(.10*(z<0?-z*.6:0)+.25*ns(x*.3,0,z*.3)),.35);
    d-=.75*ns(x*.32,y*.42,z*.32)*sstep(0,-1.5,y)+.34*ns(x*.9,y*1.3,z*.9)*(.35+.65*sstep(.1,-1.2,y))+.13*ns(x*2.4,y*3.1,z*2.4)+.05*ns(x*6,y*7,z*6);
    d+=.42*sstep(-.3,-2,y)*Math.max(0,.30-ns(x*.55,y*.28,z*.55,3));return d*.7;},
    col:(x,y,z,nx,ny)=>{const k=.72+.35*ns(x*1.3,y*1.3,z*1.3),g=sstep(.55,.9,ny)*.5;return [112*k+10*g,92*k+14*g,68*k-4*g,40];}};
}

const JOBS={
  body0:n=>mesh(field(human()),[-.74,-.03,-.24],[.74,1.86,.24],.0125,{skin:true,ao:.12}),
  body1:n=>mesh(field(human()),[-.76,-.05,-.26],[.76,1.88,.26],.028,{skin:true,ao:.14}),
  body2:n=>mesh((F=>({f:(x,y,z)=>F.f(x,y,z)-.014,col:F.col}))(field(human())),[-.78,-.08,-.30],[.78,1.92,.30],.055,{skin:true,ao:.16}),
  body3:n=>mesh((F=>({f:(x,y,z)=>F.f(x,y,z)-.022,col:F.col}))(field(human())),[-.82,-.12,-.36],[.82,1.96,.36],.092,{skin:true,ao:.18}),
  dante:n=>mesh(hero('dante',n),[-.62,-.03,-.66],[.62,1.86,.52],.0085,{ao:.13}),
  virgil:n=>mesh(hero('virgil',n),[-.56,-.03,-.50],[.56,1.86,.50],.0085,{ao:.13}),
  dante1:n=>mesh(hero('dante',n),[-.62,-.03,-.66],[.62,1.86,.52],.026,{ao:.13}),
  virgil1:n=>mesh(hero('virgil',n),[-.56,-.03,-.50],[.56,1.86,.50],.026,{ao:.13}),
  sage0:n=>mesh(robed('sage',n),[-.46,-.03,-.46],[.46,1.86,.46],.016,{skin:[0,1,2,3],ao:.13}),
  sage1:n=>mesh(robed('sage',n),[-.46,-.05,-.46],[.46,1.88,.46],.045,{skin:[0,1,2,3],ao:.13}),
  hood0:n=>mesh(robed('hood',n),[-.52,-.03,-.52],[.52,1.92,.52],.016,{skin:[0,1,2,3],ao:.13}),
  hood1:n=>mesh(robed('hood',n),[-.52,-.05,-.52],[.52,1.94,.52],.045,{skin:[0,1,2,3],ao:.13}),
  lucifer:n=>mesh(lucifer(n),[-.80,.86,-.42],[.80,2.20,.62],.0068,{ao:.14}),
  demon:n=>mesh(demon(n),[-1.05,-.12,-.95],[1.05,2.15,1.45],.016,{ao:.14,safe:2}),
  cerberus:n=>mesh(cerberus(n),[-1.7,-.06,-2.6],[1.7,2.95,2.35],.026,{ao:.3,safe:2}),
  tree0:n=>mesh(tree(1,n),[-4,-.4,-4],[4,5.6,4],.045,{ao:.4,safe:1.6}),
  tree1:n=>mesh(tree(2,n),[-4,-.4,-4],[4,5.6,4],.045,{ao:.4,safe:1.6}),
  tree2:n=>mesh(tree(3,n),[-4,-.4,-4],[4,5.6,4],.045,{ao:.4,safe:1.6}),
  rock0:n=>mesh(rock(1,n),[-1.4,-1.4,-1.4],[1.4,1.4,1.4],.05,{ao:.3}),
  rock1:n=>mesh(rock(2,n),[-1.4,-1.4,-1.4],[1.4,1.4,1.4],.05,{ao:.3}),
  rock2:n=>mesh(rock(3,n),[-1.4,-1.4,-1.4],[1.4,1.4,1.4],.12,{ao:.3}),
  cliff:n=>mesh(cliff(n),[-9,-9,-9.5],[9,2.2,8.5],.11,{ao:1.2,safe:2.6}),
};
if(isMainThread){
  const want=process.argv.slice(2),names=Object.keys(JOBS).filter(n=>!want.length||want.some(w=>n.startsWith(w)));const t0=Date.now();
  const nz=makeNoise(),sab=new SharedArrayBuffer(nz.byteLength);new Float32Array(sab).set(nz);
  const q=[...names].sort((a,b)=>/[12]$/.test(a)-/[12]$/.test(b));let live=0;const n=Math.min(8,os.cpus().length-4,q.length);
  for(let i=0;i<n;i++){live++;const w=new Worker(fileURLToPath(import.meta.url),{workerData:{sab}});const next=()=>q.length?w.postMessage(q.shift()):w.postMessage(null);
    w.on('message',m=>{console.log(m);next();});w.on('error',e=>{console.error(e);process.exitCode=1;});w.on('exit',()=>{if(!--live)console.log('done',((Date.now()-t0)/1000).toFixed(1)+'s');});next();}
}else{const s=sampler(new Float32Array(workerData.sab));parentPort.on('message',n=>{if(!n)process.exit(0);const t=Date.now();const m=JOBS[n](s);parentPort.postMessage(save(n,m)+` ${((Date.now()-t)/1000).toFixed(1)}s`);});}
