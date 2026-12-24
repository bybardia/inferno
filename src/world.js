import * as THREE from 'three';
import {LV,VEST,STYX,PHLEG,ICE,DITCH,DITCHY,DEG,PERSON,place,water,floorBase,relief,drift,ns,rand,ss,cl,lerp,castPath,START} from './layout.js';
import {FRAG_HEAD,BASIC_VERT} from './glsl.js';
import {solve,mul3,euler,mv3} from './skeleton.js';
const V3=THREE.Vector3,M4=THREE.Matrix4,Q4=THREE.Quaternion;
export const SECT=[[6,46],[27,66],[49,84],[68,106],[91,130],[116,160],[148,204],[194,250],[240,360]];

export function material(U,surf,{defs={},vert=BASIC_VERT,side=THREE.FrontSide,uniforms={}}={}){
  return new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:{...U,...uniforms},defines:defs,side,vertexShader:vert,fragmentShader:FRAG_HEAD+(defs.UVS?'in vec2 vU;':'')+(defs.LOCAL?'in vec3 vL;':'')+surf+`
  void main(){if(uShadow>.5){o0=vec4(1.);return;}Surf s;s.alb=pow(vC.rgb,vec3(2.2));s.N=normalize(vN);if(!gl_FrontFacing)s.N=-s.N;s.gloss=vC.a*.8;s.ao=vAO;s.wrap=.15;s.emi=vec3(0.);s.sheen=0.;
  float rnd=ign(gl_FragCoord.xy+floor(fract(uT*7.13)*64.))*6.2832;surf(s,rnd);vec3 c=shade(vP,s,rnd);o0=vec4(min(c,vec3(60.)),1.);}`});
}
// ------------------------------------------------------------------ rock funnel
function terrain(U){
  const prof=[]; // r,y, wallness, amp, ao
  const seg=(a,b,st,f)=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(L/st));for(let i=0;i<n;i++){const k=i/n;prof.push(f(lerp(a[0],b[0],k),lerp(a[1],b[1],k),k));}};
  const dome=[[1,96],[40,93],[90,82],[130,65],[160,46],[178,30],[183,20],[181,VEST]];
  for(let i=0;i<dome.length-1;i++)seg(dome[i],dome[i+1],2.3,(r,y)=>[r,y,1,3.4,1,1]);
  seg([181,VEST],[147,VEST],1.1,(r,y,k)=>[r,floorBase(r),1-ss(0,.12,k),1,1,0]);
  seg([147,VEST],[146.2,.8],.42,(r,y,k)=>[r,y,1,1,.55+.45*ss(1,.7,k),0]);
  LV.forEach((L,i)=>{if(i===8)return;const st=i===7?.21:.45;
    seg([L.ro,L.y],[L.ri,L.y],st,(r)=>{const e=Math.max(ss(.9,0,L.ro-r),ss(1.1,0,r-L.ri)),fb=floorBase(r);let ao=1-.5*Math.exp(-(L.ro-r)/1.3);if(i===7)ao*=.45+.55*cl((fb-DITCHY(Math.floor((57-r)/2.1))+1.75)/1.75);return [r,fb,e,1,ao,0];});
    const N=LV[i+1],y0=floorBase(L.ri+.01),y1=i===7?ICE:N.y+1.1;seg([L.ri,y0],[N.ro,y1],.42,(r,y,k)=>[r,y,1,1,.5+.5*ss(1,.7,k),0]);});
  prof.push([34.4,-81,1,.4,.4,0]);prof.push([33,-82.5,1,.2,.3,0]);
  const nT=1440,nP=prof.length,n=(nT+1)*nP,pos=new Float32Array(n*3),nrm=new Int8Array(n*4);let o=0;
  const wallD=(x,y,z)=>{const c=ns(x*.17,y*.10,z*.17,3);return .60+1.9*ns(x*.085,y*.07,z*.085)+1.05*ns(x*.24,y*.20,z*.24)+.33*ns(x*.62,y*.75,z*.62)+.16*ns(x*1.3,y*1.7,z*1.3)-1.0*Math.max(0,.22-c)*3.2;};
  const AO=new Float32Array(n);
  for(let t=0;t<=nT;t++){const th=(t%nT)/nT*Math.PI*2,sn=Math.sin(th),cs=Math.cos(th);
    for(let p=0;p<nP;p++,o++){const [r,y,w,amp,ao,dm]=prof[p];let R=r+(dm?0:drift(th,y)),Y=y;const x=R*sn,z=R*cs;let d=0;
      if(dm){d=6*ns(x*.03,y*.03+5,z*.03)+3*ns(x*.09,y*.05,z*.09)+1.2*ns(x*.25,y*.12,z*.25);const k=cl(y/96);Y-=d*(.4+k*.8)+ (y>60?Math.max(0,ns(x*.22,1,z*.22)-.18)*22:0);R-=d*(1-k)*.8;}
      else{if(w>0){d=wallD(x,y,z);R-=d*w;}if(w<1)Y+=relief(x,z)*(1-w*.7);}
      AO[o]=ao*(dm?1:lerp(1,cl(.52+.44*d,.16,1),w));pos[o*3]=R*sn;pos[o*3+1]=Y;pos[o*3+2]=R*cs;}}
  for(let t=0;t<=nT;t++)for(let p=0;p<nP;p++){const i=t*nP+p,a=((t+1)%nT)*nP+p,b=((t-1+nT)%nT)*nP+p,c=p<nP-1?i+1:i,d=p>0?i-1:i;
    const ux=pos[a*3]-pos[b*3],uy=pos[a*3+1]-pos[b*3+1],uz=pos[a*3+2]-pos[b*3+2],vx=pos[c*3]-pos[d*3],vy=pos[c*3+1]-pos[d*3+1],vz=pos[c*3+2]-pos[d*3+2];
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nrm[i*4]=nx/l*127;nrm[i*4+1]=ny/l*127;nrm[i*4+2]=nz/l*127;nrm[i*4+3]=AO[i]*127;}
  const pa=new THREE.BufferAttribute(pos,3),na=new THREE.BufferAttribute(nrm,4,true),group=new THREE.Group();
  const surf=/*glsl*/`
  uniform vec3 uTint[10];
  void surf(inout Surf s,float rnd){vec3 p=vP;float r=length(p.xz),h;vec3 N0=s.N;float up=N0.y;
    float lv=p.y>7.?0.:1.;for(int i=0;i<8;i++)lv+=step(p.y,uAmbY[i]-.9-1.2*step(5.5,float(i)));int L=int(min(lv,9.));
    s.N=bumpRock(N0,p,mix(1.05,.55,sat(up)),h);
    vec4 big=nz(p*.12),mid=nz(p*.6+2.);float strata=nz(vec3(p.x*.05,p.y*.75+big.x*1.4,p.z*.05)).y;
    vec3 c=mix(vec3(.052,.036,.024),vec3(.245,.175,.105),sat(.42+.9*h+.35*big.x+.40*strata*(1.-up)));
    c=mix(c,vec3(.34,.27,.18),sat(mid.x*1.5-.35)*.5);c*=uTint[L];s.gloss=.12+.20*sat(big.y);
    s.ao*=sat(.50+1.35*h+.25);
    float flat_=smoothstep(.55,.9,up);
    if(L==3){ // mud and puddles
      float pd=smoothstep(.02,-.10,nz(vec3(p.x,2.,p.z)*.42).x+.25*h)*flat_;c=mix(c,vec3(.060,.046,.026),flat_*.7);c=mix(c,vec3(.035,.028,.018),pd);s.gloss=mix(.55,.93,pd);vec3 rn=nz(vec3(p.xz*1.8,uT*2.2)).xyx*2.;s.N=normalize(mix(s.N,normalize(vec3(rn.x*.12,1.,rn.y*.12)),pd));}
    if(L==4){ // coins trodden into the ground
      vec4 v=nz(vec3(p.x*4.6,p.y*4.6,p.z*4.6));float m=smoothstep(.30,.24,v.z)*smoothstep(-.05,.25,nz(vec3(p.x*.35,9.,p.z*.35)).x+.12)*flat_;c=mix(c,vec3(.95,.58,.13),m);s.gloss=mix(s.gloss,.72,m);s.N=normalize(s.N+m*vec3(nz(p*2.3).x,0.,nz(p*2.3+3.).y)*.9);s.ao=mix(s.ao,1.,m);}
    if(L==7){float sand=flat_*smoothstep(61.8,60.8,r);c=mix(c,vec3(.22,.125,.062)*(.7+.8*mid.x+.5*big.x),sand*.8);float hot=smoothstep(.30,.62,nz(vec3(p.x*.9,uT*.12,p.z*.9)).x+.2*mid.y);s.emi+=vec3(1.,.16,.02)*hot*sand*.28;
      float edge=smoothstep(1.1,.1,abs(p.y-(-53.15)))*smoothstep(63.8,65.,r);c=mix(c,vec3(.10,.006,.004),edge*.85);s.gloss=mix(s.gloss,.85,edge);}
    if(L==5){float wet=smoothstep(1.3,.0,p.y+35.4);c*=mix(1.,.35,wet);s.gloss=mix(s.gloss,.8,wet);}
    if(L==9||(L==8&&p.y<-73.)){float fz=smoothstep(-70.,-79.5,p.y)*(.35+.65*smoothstep(-.2,.5,mid.x+up));c=mix(c,vec3(.34,.50,.66),fz*.8);s.gloss=mix(s.gloss,.75,fz);}
    if(p.y>7.){float moss=flat_*sat(big.x+.4);c=mix(c,c*vec3(.85,.95,.6),moss);}
    s.alb=c;}`;
  const tint=[[1,.93,.82],[.98,1.0,.90],[.80,.82,1.0],[.95,.88,.62],[1.15,.92,.55],[.80,.58,.50],[1.05,.66,.45],[1.05,.60,.46],[.74,.76,.82],[.62,.80,1.05]].map(a=>new V3(...a));
  const mat=material(U,surf,{vert:BASIC_VERT.replace('in vec4 aNrm,aCol;','in vec4 aNrm;').replace('vC=aCol;','vC=vec4(.3,.25,.2,.2);'),uniforms:{uTint:{value:tint}}});
  const CH=16,cuts=[0];for(let p=1;p<nP;p++)if(p-cuts[cuts.length-1]>=58||p===nP-1)cuts.push(p);
  for(let c=0;c<CH;c++)for(let q=0;q<cuts.length-1;q++){const p0=cuts[q],p1=cuts[q+1];const t0=c*nT/CH,t1=(c+1)*nT/CH,I=new Uint32Array((t1-t0)*(p1-p0)*6);let k=0;for(let t=t0;t<t1;t++)for(let p=p0;p<p1;p++){const a=t*nP+p,b=a+nP;I[k++]=a;I[k++]=b;I[k++]=a+1;I[k++]=b;I[k++]=b+1;I[k++]=a+1;}
    const g=new THREE.BufferGeometry();g.setAttribute('position',pa);g.setAttribute('aNrm',na);g.setIndex(new THREE.BufferAttribute(I,1));g.boundingSphere=null;
    {const lo=new V3(1e9,1e9,1e9),hi=new V3(-1e9,-1e9,-1e9),e=new V3();for(let t=t0;t<=t1;t+=6)for(let p=p0;p<=p1;p+=2){const i=(t*nP+p)*3;e.set(pos[i],pos[i+1],pos[i+2]);lo.min(e);hi.max(e);}g.boundingSphere=new THREE.Sphere(lo.clone().add(hi).multiplyScalar(.5),lo.distanceTo(hi)/2+2.5);}const m=new THREE.Mesh(g,mat);group.add(m);}
  return group;
}
// ------------------------------------------------------------------ masonry builder
class Mason{
  constructor(){this.p=[];this.n=[];this.c=[];this.u=[];this.i=[];this.k=0;this.v=new V3();this.m=new THREE.Matrix3();}
  frame(th,r,y,ry=0){const R=r+drift(th,y);return new M4().makeRotationY(th+ry).setPosition(R*Math.sin(th),y,R*Math.cos(th));}
  vert(M,x,y,z,nx,ny,nz,col,u,v,ao=1){const a=this.v.set(x,y,z).applyMatrix4(M);this.p.push(a.x,a.y,a.z);const b=this.v.set(nx,ny,nz).applyMatrix3(this.m).normalize();this.n.push(b.x*127|0,b.y*127|0,b.z*127|0,ao*127|0);this.c.push(...col);this.u.push(u,v);return this.k++;}
  quad(M,a,b,c,d,n,col,uv,ao=[.7,.7,1,1]){const q=[a,b,c,d].map((e,i)=>this.vert(M,...e,...n,col,uv[i][0],uv[i][1],ao[i]));this.i.push(q[0],q[1],q[2],q[0],q[2],q[3]);}
  box(M,cx,cy,cz,sx,sy,sz,col){this.m.setFromMatrix4(M);const x0=cx-sx/2,x1=cx+sx/2,y0=cy,y1=cy+sy,z0=cz-sz/2,z1=cz+sz/2,uv=(w,h)=>[[0,0],[w,0],[w,h],[0,h]];
    this.quad(M,[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],col,uv(sx,sy));this.quad(M,[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1],col,uv(sx,sy));
    this.quad(M,[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0],col,uv(sz,sy));this.quad(M,[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0],col,uv(sz,sy));
    this.quad(M,[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0],col,uv(sx,sz),[1,1,1,1]);this.quad(M,[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,-1,0],col,uv(sx,sz),[.5,.5,.5,.5]);}
  cyl(M,cx,cy,cz,r0,r1,h,seg,col,cap=true){this.m.setFromMatrix4(M);const s=(r0-r1)/h;for(let i=0;i<seg;i++){const a=i/seg*6.28318,b=(i+1)/seg*6.28318,A=[Math.sin(a),Math.cos(a)],B=[Math.sin(b),Math.cos(b)],w=6.28*r0/seg;
      const e=[[cx+A[0]*r0,cy,cz+A[1]*r0,A],[cx+B[0]*r0,cy,cz+B[1]*r0,B],[cx+B[0]*r1,cy+h,cz+B[1]*r1,B],[cx+A[0]*r1,cy+h,cz+A[1]*r1,A]],uv=[[i*w,0],[i*w+w,0],[i*w+w,h],[i*w,h]];
      const q=e.map((k,j)=>this.vert(M,k[0],k[1],k[2],k[3][0],s,k[3][1],col,uv[j][0],uv[j][1],j<2?.7:1));this.i.push(q[0],q[1],q[2],q[0],q[2],q[3]);
      if(cap&&r1>.01){const c=[[cx,cy+h,cz],e[3],e[2]].map(k=>this.vert(M,k[0],k[1],k[2],0,1,0,col,k[0],k[2]));this.i.push(c[0],c[1],c[2]);}}}
  crown(M,cx,cy,cz,r,n,w,h,col){for(let i=0;i<n;i++){const a=i/n*6.28318,m=M.clone().multiply(new M4().makeTranslation(cx,cy,cz)).multiply(new M4().makeRotationY(a));this.box(m,0,0,r,w,h,.35,col);}}
  arch(M,w,h,spring,t,d,col,broken=1){ // pointed arch from voussoirs
    this.box(M,-w/2-t/2,0,0,t,spring,d,col);if(broken>.35)this.box(M,w/2+t/2,0,0,t,spring*(broken>.7?1:.6),d,col);this.box(M,-w/2-t/2,spring,0,t*1.35,.22,d*1.25,col);if(broken>.7)this.box(M,w/2+t/2,spring,0,t*1.35,.22,d*1.25,col);
    const R=w*1.05,N=6,top=Math.acos((R-w/2)/R);for(const s of [-1,1]){if(s===1&&broken<.7)continue;const n=s===1?Math.round(N*cl(broken)):N;for(let i=0;i<n;i++){const a=(i+.5)/N*top,cx=s*(-(R-w/2)+Math.cos(a)*(R+t*.4)),cy=spring+.2+Math.sin(a)*(R+t*.4),m=M.clone().multiply(new M4().makeTranslation(cx,cy,0)).multiply(new M4().makeRotationZ(s*(a)));this.box(m,0,-R*top/N*.56,0,t*.8,R*top/N*1.12,d,col);}}}
  build(mat){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(this.p),3));g.setAttribute('aNrm',new THREE.BufferAttribute(new Int8Array(this.n),4,true));g.setAttribute('aCol',new THREE.BufferAttribute(new Uint8Array(this.c),4,true));g.setAttribute('aUv',new THREE.BufferAttribute(new Float32Array(this.u),2));g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i),1));const m=new THREE.Mesh(g,mat);m.frustumCulled=false;return m;}
}
const STONE_SURF=/*glsl*/`void surf(inout Surf s,float rnd){
  if(vC.a>.985){float f=.75+.35*nz(vec3(vP.xz*.3,uT*1.7)).x;s.emi=pow(vC.rgb,vec3(2.2))*vec3(2.4,1.7,1.)*f*(.35+.9*smoothstep(1.3,.0,vU.y));s.alb=vec3(.02);return;}
  float h;s.N=bumpRock(s.N,vP*1.6,.55,h);vec2 b=vU/vec2(.95,.46);b.x+=.5*mod(floor(b.y),2.);vec2 f=abs(fract(b)-.5);float px=fwidth(vU.y)/.46;float m=smoothstep(.5,.44-px,max(f.x*1.02,f.y))*sat(1.-px*3.);
  float id=hash1(dot(floor(b),vec2(1.,37.)));s.alb*=mix(1.,.55+.45*m,sat(1.-px*3.))*(.72+.45*id)*(.8+.8*h);s.ao*=.55+.45*m;s.alb*=.75+.5*nz(vP*.35).x;s.gloss=.3;}`;

export function build(U,M,crowd,fx){
  const G=new THREE.Group(),L=[];G.add(terrain(U));
  const path=[];for(let t=11;t<83;t+=.12){const c=castPath(t);path.push(c);}
  const clear=(p,d,up=1.2)=>{for(const c of path){const y=p[1]+up-c[1];if((p[0]-c[0])**2+(p[2]-c[2])**2+y*y*.7<d*d)return false;}return true;};
  const clearCol=(x,z,top,d)=>{for(const c of path)if(c[1]<top+1.2&&(x-c[0])**2+(z-c[2])**2<d*d)return false;return true;};
  const r=rand(1300),R=(a,b)=>a+(b-a)*r(),pick=a=>a[r()*a.length|0];
  const ang=(lv,near)=>r()<near?R(...SECT[lv])*DEG:r()*Math.PI*2;
  const light=(p,c,d,f=.3)=>L.push({p:new V3(...p),c,d,f,s:r()*99});
  // ---------------- masonry
  const S=new Mason(),pale=[150,142,120,60],iron=[96,70,58,70],glow=[255,120,30,255],warm=[255,190,110,255],ferr=[92,94,102,80];
  // I - ruined arcades and the noble castle with seven walls
  for(let i=0;i<92;i++){const th=(i+R(-.1,.1))/92*Math.PI*2,q=S.frame(th,144.3,place(th,144.3)[1]-.4);if(Math.abs(th/DEG-31)<5)continue;S.arch(q,4.2,8,R(3.6,5.2),.85,.9,pale,r()<.62?1:r());}
  {const th=31*DEG,cy=place(th,141)[1];for(let k=0;k<7;k++){const rad=8.2-k*1.0,h=1.9+k*.95,n=Math.round(rad*3.2);for(let i=0;i<=n;i++){const a=Math.PI/2+i/n*Math.PI,q=S.frame(th,143.6,cy-.4).multiply(new M4().makeRotationY(a));S.box(q,0,0,rad,Math.PI*rad/n*1.08,h,.38,pale);if(i%2===0)S.box(q,0,h,rad,Math.PI*rad/n*.8,.42,.38,pale);}
      for(let i=0;i<5;i++){const a=Math.PI*(.5+(i+.5)/5),q=S.frame(th,143.6,cy-.4).multiply(new M4().makeRotationY(a));if((i+k)%2){S.cyl(q,0,0,rad,.52,.46,h+1.5,9,pale);S.cyl(q,0,h+1.5,rad,.66,0,1.5,9,[118,104,88,60]);S.box(q,0,h+.5,rad+.48,.16,.5,.12,warm);}}}
    const q=S.frame(th,143.6,cy);S.cyl(q,0,0,0,1.5,1.35,12.5,12,pale);S.crown(q,0,12.5,0,1.3,9,.45,.6,pale);for(let i=0;i<8;i++)S.box(q.clone().multiply(new M4().makeRotationY(i*.8+2)),0,8.6+(i%3)*1.2,1.42,.26,.8,.1,warm);light([...water(th,140.5,cy+8)],[1.0,.72,.40],9,.1);}
  // vestibule: broken towers high on the outer ledge, one of them burning
  for(let i=0;i<34;i++){const th=(48+i*7.9+R(-2,2))*DEG,rr=R(149.5,160),q=S.frame(th,rr,VEST-.6),h=R(5,17),w=R(1.6,2.9);S.cyl(q,0,0,0,w,w*.86,h,10,[122,108,88,50]);if(r()<.6)S.crown(q,0,h,0,w*.8,8,w*.36,R(.5,1.6),[122,108,88,50]);else S.cyl(q,0,h,0,w*1.12,0,h*.42,10,[96,80,66,50]);if(r()<.5){S.box(q,0,h*.6,-w*.92,.4,1.1,.2,glow);}if(i%7===2){const p=water(th,rr,VEST+h+.4);fx.flame(p,4.5,1.0);}}
  // V/VI - Dis: parapet above the marsh, red-hot towers
  for(let i=0;i<260;i++){const th=i/260*Math.PI*2,q=S.frame(th,86.7,STYX-2.4);S.box(q,0,0,0,2.2,3.5,1.0,iron);if(i%2)S.box(q,0,3.5,0,1.1,.7,1.0,iron);}
  for(let i=0;i<74;i++){const near=i<30,th=near?R(100,164)*DEG:r()*Math.PI*2,edge=i%3!==0,rr=edge?86.6:R(75,84.5),y=edge?STYX-1:-44.2,h=(edge?R(5,10.5):R(5,12.5)),w=R(1.0,1.9),p=water(th,rr,y);
    if(!clearCol(p[0],p[2],y+h+4,w+3.4))continue;const q=S.frame(th,rr,y),sq=r()<.4;
    if(sq){S.box(q,0,0,0,w*1.8,h,w*1.8,iron);for(let k=0;k<4;k++){const m=q.clone().multiply(new M4().makeRotationY(k*Math.PI/2));for(let j=-1;j<2;j++)S.box(m,j*w*.62,h,w*.82,w*.34,.7,.34,iron);S.box(m,0,h*.55,w*.9,.24,.8,.1,glow);S.box(m,0,h*.8,w*.9,.24,.7,.1,glow);}S.cyl(q,0,h,0,w*.62,0,h*.45,8,[70,44,36,60]);}
    else{S.cyl(q,0,0,0,w,w*.84,h,12,iron);S.cyl(q,0,h,0,w*1.08,w*1.08,.6,12,iron);S.crown(q,0,h+.6,0,w*.92,8,w*.34,.55,iron);if(r()<.6){S.cyl(q,0,h+.6,0,w*.74,w*.60,.9,12,iron);S.cyl(q,0,h+1.5,0,w*.66,w*.42,w*.5,12,[150,46,26,90]);S.cyl(q,0,h+1.5+w*.5,0,w*.42,0,w*.7,12,[150,46,26,90]);}else S.cyl(q,0,h+.6,0,w*.8,0,h*.5,12,[84,48,38,60]);
      for(let k=0;k<6;k++)S.box(q.clone().multiply(new M4().makeRotationY(k*1.047+i)),0,h*(.35+.12*(k%4)),w*.90,.20,.72,.16,glow);}
    if(r()<.45)fx.flame([p[0],y+h+.8,p[2]],R(2.4,4.2),1);}
  // VI - tombs of the heresiarchs
  const tomb=[118,98,84,60];
  for(let i=0;i<150;i++){const th=ang(5,.5),rr=pick([75.4,78.2,81.2,83.8])+R(-.5,.5),p=place(th,rr);if(!clear(p,2.3,.8))continue;const ry=R(-.35,.35)+(r()<.3?1.57:0),q=S.frame(th,rr,p[1]-.15,ry),l=2.7,w=1.35,h=1.15;
    S.box(q,0,0,w/2,l,h,.2,tomb);S.box(q,0,0,-w/2,l,h,.2,tomb);S.box(q,l/2,0,0,.2,h,w,tomb);S.box(q,-l/2,0,0,.2,h,w,tomb);S.box(q,0,h,w/2,l+.2,.12,.32,tomb);S.box(q,0,h,-w/2,l+.2,.12,.32,tomb);
    const lid=q.clone().multiply(new M4().makeTranslation(R(-.4,.4),0,w*.5+.65)).multiply(new M4().makeRotationX(-1.02));S.box(lid,0,-.1,0,l+.2,1.75,.2,tomb);
    const fl=clear(p,3.2,2.0);if(fl)for(let k=0;k<3;k++)fx.flame([p[0]+R(-.55,.55),p[1]+.35,p[2]+R(-.55,.55)],R(1.3,2.4),R(.7,1.0));
    if(i%2===0)light([p[0],p[1]+2.0,p[2]],[.75,.29,.075],5.5,.4);
    if(r()<.62)crowd.add({type:'body',p:[p[0],p[1]-.45,p[2]],ry:r()*6.28,clip:pick(['tomb','tomb','wail']),tint:[1.0,.80,.66],speed:R(.14,.24)});}
  // VIII - ten pouches, bridges, torches
  const bridges=[];for(let i=0;i<13;i++)bridges.push((i*27.7+203+R(-2,2))*DEG);
  for(const th of bridges)for(let i=0;i<10;i++){const rr=57-2.1*i-1.0,y=DITCHY(i)+relief(rr*Math.sin(th),rr*Math.cos(th))*.5,q=S.frame(th,rr,y);for(let k=0;k<5;k++){const z=(k-2)*.46,b=.55*(1-((k-2)/2.6)**2);S.box(q,0,-.25+b,-z,1.9,.40,.52,ferr);S.box(q,.88,.12+b,-z,.2,.42,.52,ferr);S.box(q,-.88,.12+b,-z,.2,.42,.52,ferr);}}
  for(let i=0;i<64;i++){const th=(i<26?R(196,262):R(0,360))*DEG,k=1+(r()*9|0),rr=57-2.1*k+.02,p=place(th,rr);if(!clear(p,2.6,2))continue;const q=S.frame(th,rr,p[1]-.2);S.cyl(q,0,0,0,.07,.05,2.0,6,[60,52,48,90]);S.cyl(q,0,2.0,0,.10,.24,.32,7,[60,52,48,90]);fx.flame([p[0],p[1]+2.0,p[2]],1.25,1.0);light([p[0],p[1]+2.5,p[2]],[1.0,.52,.20],5.0,.35);}
  G.add(S.build(material(U,STONE_SURF,{defs:{UVS:1},side:THREE.DoubleSide})));
  // ---------------- liquids
  const ring=(lv,y,r0,r1,surf)=>{const nT=900,nR=18,p=[],n=[],c=[],I=[];for(let t=0;t<=nT;t++)for(let k=0;k<=nR;k++){const th=t/nT*Math.PI*2,w=water(th,lerp(r0,r1,k/nR),y);p.push(...w);n.push(0,127,0,127);c.push(60,20,16,230);}
    for(let t=0;t<nT;t++)for(let k=0;k<nR;k++){const a=t*(nR+1)+k,b=a+nR+1;I.push(a,b,a+1,b,b+1,a+1);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('aNrm',new THREE.BufferAttribute(new Int8Array(n),4,true));g.setAttribute('aCol',new THREE.BufferAttribute(new Uint8Array(c),4,true));g.setIndex(new THREE.BufferAttribute(new Uint32Array(I),1));const m=new THREE.Mesh(g,material(U,surf,{side:THREE.DoubleSide}));m.frustumCulled=false;G.add(m);};
  const WAVE=/*glsl*/`vec3 wave(vec3 p,float k,float sp){float e=.05,px=sat(1.3-length(fwidth(p))*k*1.2);vec2 q=p.xz*k;float t=uT*sp;
    #define WH(o) (nz(vec3(q+o,t)).x+.5*nz(vec3((q+o)*2.3+4.,t*1.6)).y+.22*nz(vec3((q+o)*5.1,t*2.2)).x)
    float h=WH(vec2(0.));vec2 g=vec2(WH(vec2(e,0.)),WH(vec2(0.,e)))-h;return vec3(-g/e*px,h);}`;
  ring(4,STYX,86.6,97.6,WAVE+/*glsl*/`void surf(inout Surf s,float rnd){vec3 p=vP,w=wave(p,.85,.35);s.N=normalize(vec3(w.x*.30,1.,w.y*.30));vec3 V=normalize(uCam-p),R=reflect(-V,s.N);float r=length(p.xz);vec3 in_=vec3(-p.x/r,0.,-p.z/r);
    float scum=smoothstep(.12,.5,nz(vec3(p.xz*.55,uT*.05)).x+.3*w.z);s.alb=mix(vec3(.020,.006,.006),vec3(.055,.044,.030),scum);s.gloss=mix(.95,.45,scum);
    float th=atan(p.x,p.z),col=.5+.5*nz(vec3(th*60.,3.,1.)).x;float g=pow(sat(dot(normalize(vec3(R.x,0.,R.z)),in_)),3.)*smoothstep(.62,.0,abs(R.y-.16));
    float fr=.08+.92*pow(1.-sat(dot(s.N,V)),3.);s.emi=(vec3(1.35,.20,.045)*g*(.35+1.1*col)+vec3(.40,.030,.018)*sat(R.y+.3))*fr*(1.-scum*.7)*1.25+vec3(.050,.003,.003);s.ao=1.;}`);
  ring(6,PHLEG,64.4,72.4,WAVE+/*glsl*/`void surf(inout Surf s,float rnd){vec3 p=vP,w=wave(p,1.05,.75);s.N=normalize(vec3(w.x*.42,1.,w.y*.42));vec3 V=normalize(uCam-p);float fr=pow(1.-sat(dot(s.N,V)),3.);
    vec4 c=nz(vec3(p.xz*.75,uT*.28)),b=nz(vec3(p.xz*2.1+3.,uT*.7));float foam=smoothstep(.16,.02,b.w)*smoothstep(.1,.5,c.x+w.z*.5);float hot=smoothstep(.15,.65,w.z+c.y*.5);
    s.alb=mix(vec3(.040,.0022,.0024),vec3(.13,.020,.014),foam)*(.55+.9*sat(.5+w.z));s.gloss=.93;s.emi=vec3(.060,.0016,.0022)*(.15+1.1*hot)+vec3(.60,.075,.018)*pow(hot,5.)*.22+vec3(.20,.022,.014)*fr*.5;s.ao=1.;s.wrap=.3;}`);
  // ---------------- Cocytus
  {const g=new THREE.CircleGeometry(36,180);g.rotateX(-Math.PI/2);const n=g.attributes.position.count,a=new Int8Array(n*4),c=new Uint8Array(n*4);for(let i=0;i<n;i++){a[i*4+1]=127;a[i*4+3]=127;c.set([120,160,200,200],i*4);}g.setAttribute('aNrm',new THREE.BufferAttribute(a,4,true));g.setAttribute('aCol',new THREE.BufferAttribute(c,4,true));
    const m=new THREE.Mesh(g,material(U,/*glsl*/`
    vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
    vec4 vor(vec2 x){vec2 n=floor(x),f=fract(x),mg,mr;float md=8.;vec2 id;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 g=vec2(i,j),o=h2(n+g),r=g+o-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;id=n+g;}}
      md=8.;for(int j=-2;j<3;j++)for(int i=-2;i<3;i++){vec2 g=mg+vec2(i,j),o=h2(n+g),r=g+o-f;if(dot(mr-r,mr-r)>1e-5)md=min(md,dot(.5*(mr+r),normalize(r-mr)));}return vec4(md,h2(id+3.7),0.);}
    void surf(inout Surf s,float rnd){vec2 p=vP.xz;float r=length(p);vec2 w=p+vec2(nz(vec3(p*.25,1.)).x,nz(vec3(p*.25,4.)).x)*1.6;float px=length(fwidth(p));
      vec3 V=normalize(uCam-vP);float a=atan(p.y,p.x);vec2 pol=vec2(a*3.2,log(r+3.)*3.);
      vec4 A=vor(w*.17),B=vor(w*.55+7.),R=vor(pol*1.4);vec2 par=-V.xz/max(V.y,.12)*.45;vec4 D=vor((w+par)*.55+7.);
      float ca=smoothstep(.030+px*.25,.0,A.x),cb=smoothstep(.028+px*.6,.0,B.x)*.55,cr=smoothstep(.035,0.,R.x)*smoothstep(26.,8.,r)*.6,cd=smoothstep(.10,0.,D.x);
      float crack=max(max(ca,cb),cr);float deep=.5+.5*nz(vec3((p+par*2.)*.16,2.)).x;float snow=smoothstep(.05,.55,nz(vec3(p*.22,8.)).x+.45*nz(vec3(p*1.1,3.)).y)*(1.-crack);
      vec2 tilt=(A.yz-.5)*.20+(B.yz-.5)*.10;float h;s.N=normalize(vec3(tilt.x,1.,tilt.y));s.N=normalize(s.N+vec3(nz(vec3(p*1.7,1.)).x,0.,nz(vec3(p*1.7,5.)).y)*.10*sat(1.2-px*3.));
      s.alb=mix(vec3(.014,.046,.105),vec3(.075,.19,.31),deep*.5+B.y*.45);s.alb=mix(s.alb,vec3(.30,.42,.54),snow*.6);s.alb=mix(s.alb,vec3(.50,.66,.80),crack*.7);s.gloss=mix(.94,.4,snow);
      float c0=smoothstep(30.,3.,r);s.emi=vec3(.006,.040,.125)*(.15+1.1*deep*deep)*(.35+1.3*c0)+vec3(.040,.150,.31)*(cd*.30+crack*.75)*(.3+1.3*c0);
      float fr=pow(1.-sat(dot(s.N,V)),4.);s.emi+=fr*(vec3(.10,.20,.34)+vec3(.55,.16,.05)*.22);s.ao=1.-.35*smoothstep(33.,35.5,r);}`));m.position.y=ICE;m.frustumCulled=false;G.add(m);}
  // ---------------- instanced props
  const inst=(geo,list,mat)=>{if(!list.length)return;const g=geo.clone();g.setAttribute('iTint',new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(e=>[...e.c,1])),4));const m=new THREE.InstancedMesh(g,mat,list.length);list.forEach((e,i)=>m.setMatrixAt(i,e.m));m.frustumCulled=false;G.add(m);return m;};
  const TRS=(p,q,s)=>new M4().compose(new V3(...p),q,typeof s==='number'?new V3(s,s,s):new V3(...s));
  const eul=(x,y,z)=>new Q4().setFromEuler(new THREE.Euler(x,y,z,'YXZ'));
  const rockMat=material(U,/*glsl*/`void surf(inout Surf s,float rnd){float h;s.N=bumpRock(s.N,vP*1.3+vC.r*9.,.85,h);s.alb*=.45+1.1*sat(.4+h);s.ao*=sat(.6+h);s.gloss=.16;if(vC.b>vC.r){s.gloss=.85;s.alb=mix(s.alb,vec3(.35,.60,.85),.5);s.emi=vec3(.02,.09,.20)*(.6+h);s.wrap=.5;}}`,{defs:{INST:1}});
  const rk=[[],[],[]];const tintLv=[[1,1,.9],[.8,.8,1],[.7,.62,.42],[1.05,.85,.5],[.6,.45,.4],[.95,.62,.45],[.9,.5,.4],[.7,.72,.8]];
  for(let i=0;i<1500;i++){const lv=r()*8|0,L0=LV[lv],th=ang(lv,.5),rr=r()<.6?L0.ro-R(.2,1.6):R(L0.ri+.4,L0.ro),s=.16+.95*Math.pow(r(),3.2);if((lv===4||lv===7)&&rr<L0.ro-1.2)continue;const p=place(th,rr,-s*.25);if(!clear(p,1.6+s,0))continue;rk[s>.45?(i%2):2].push({m:TRS(p,eul(r()*6,r()*6,r()*6),[s*R(.8,1.3),s*R(.6,1),s*R(.8,1.3)]),c:tintLv[lv]});}
  for(let i=0;i<90;i++){const a=r()*6.283,big=i<34,rr=big?R(4.6,8.4):R(10,34),s=big?R(.8,2.1):R(.25,.8),p=[rr*Math.sin(a),ICE-s*.35,rr*Math.cos(a)];if(!clear(p,2.2+s,s*.5))continue;rk[i%2].push({m:TRS(p,eul(R(-.6,.6),r()*6,R(-.6,.6)),[s*R(.7,1.1),s*R(.8,1.7),s*R(.7,1.1)]),c:[.5,.9,1.6]});}
  ['rock0','rock1','rock2'].forEach((n,i)=>inst(M[n],rk[i],rockMat));
  // VII - the wood of the suicides
  const tr=[[],[],[]];for(let i=0;i<210;i++){const th=i<120?R(150,212)*DEG:R(160,330)*DEG,rr=R(60.9,64.7),p=place(th,rr,-.1),s=R(.62,1.12);if(!clearCol(p[0],p[2],p[1]+5*s,2.4*s+.7))continue;tr[i%3].push({m:TRS(p,eul(R(-.1,.1),r()*6.28,R(-.1,.1)),s),c:[1,.85,.75]});
    if(r()<.26&&clear(p,4.6,3)){for(let k=0;k<4;k++)fx.flame([p[0]+R(-.9,.9)*s,p[1]+R(0,3.0)*s,p[2]+R(-.9,.9)*s],R(1.1,2.4),R(.7,1.0));light([p[0],p[1]+2.6,p[2]],[.62,.21,.05],7,.45);}}
  const barkMat=material(U,/*glsl*/`void surf(inout Surf s,float rnd){float h;s.N=bumpRock(s.N,vP*vec3(2.6,.9,2.6),.9,h);s.alb*=.5+1.2*sat(.4+h);s.gloss=.3;float e=smoothstep(.30,.62,nz(vP*vec3(1.6,.8,1.6)-vec3(0.,uT*.12,0.)).x);s.emi=vec3(1.4,.22,.03)*e*.55;}`,{defs:{INST:1}});
  ['tree0','tree1','tree2'].forEach((n,i)=>inst(M[n],tr[i],barkMat));
  // III - Cerberus
  {const th=73.5*DEG,p=place(th,113.0,-.05),m=new THREE.Mesh(M.cerberus,material(U,/*glsl*/`void surf(inout Surf s,float rnd){if(vC.a>.985){s.emi=vec3(3.4,.55,.08);return;}float f=nz(vL*vec3(9.,3.,9.)).x;float h;s.N=bumpRock(s.N,vL*vec3(3.4,1.4,3.4),.5,h);s.alb*=1.75*(.55+.9*sat(.5+f));s.gloss=.24;s.sheen=.7;s.wrap=.25;}`,{defs:{LOCAL:1,EXTRA:`{float k=smoothstep(1.3,2.4,p.y)*smoothstep(-.6,.6,p.z);float a=sin(uT*1.9+p.x*2.2)*.13*k,b=sin(uT*2.7+p.x*3.)*.10*k;p.x+=a*(p.y-1.2);p.y+=b*.7;p.z+=.12*sin(uT*1.3)*k;p.y+=.03*sin(uT*2.1)*smoothstep(.5,1.2,p.y);}`}}));
    light(place(71.1*DEG,112.2,4.6),[1.25,1.05,.68],6.5,.08);m.position.set(...p);m.rotation.y=th-Math.PI/2+.30;m.scale.setScalar(2.05);m.frustumCulled=false;G.add(m);}
  // VIII - demons
  const dl=[];for(let i=0;i<70;i++){const near=i<36,b=r()<.35,th=b?pick(bridges)+R(-.012,.012):(near?R(198,258):R(0,360))*DEG,k=1+(r()*9|0),rr=57-2.1*k+.1,p=place(th,rr,b?.55:0);if(!clear(p,2.8,1.5))continue;dl.push({m:TRS(p,eul(0,r()*6.28,0),PERSON*R(1.05,1.3)),c:pick([[1,.8,.7],[.8,.7,.75],[1.15,.62,.5]])});}
  inst(M.demon,dl,material(U,/*glsl*/`void surf(inout Surf s,float rnd){if(vC.a>.985){s.emi=vec3(2.4,.7,.1);return;}float h;s.N=bumpRock(s.N,vP*3.,.35,h);s.alb*=.7+.7*sat(.4+h);s.gloss=max(s.gloss,.55);s.wrap=.2;}`,{defs:{INST:1,EXTRA:`{float a=sin(uT*2.1+instanceMatrix[3].x*3.)*.09*smoothstep(.8,1.6,p.y);p.z+=a;p.x+=a*.6;}`}}));
  const small=wingGeo(.62,true);inst(small,dl.flatMap(d=>[1,-1].map(s=>({m:d.m.clone().multiply(new M4().makeTranslation(s*.07,1.40,-.02).multiply(new M4().makeScale(s,1,1))),c:[1,1,1]}))),wingMat(U,{INST:1},1));

  // ---------------- Lucifer
  const luc=new THREE.Group(),SC=17.5;luc.scale.setScalar(SC);luc.position.set(0,ICE-SC*1.00,0);luc.rotation.y=320*DEG;G.add(luc);
  const body=new THREE.Mesh(M.lucifer,material(U,/*glsl*/`void surf(inout Surf s,float rnd){if(vC.a>.985){s.emi=vec3(2.6,.62,.12)*(.8+.3*sin(uT*3.));return;}float h;vec3 q=vL*vec3(17.,7.,17.);s.N=bumpRock(s.N,q,.34,h);float vein=smoothstep(.10,.0,nz(vL*vec3(9.,5.,9.)).w);s.alb*=(.62+.75*sat(.4+h))*(1.-.25*vein);
     float fz=smoothstep(1.30,.98,vL.y+.10*nz(vL*12.).x);s.alb=mix(s.alb,vec3(.40,.60,.80),fz*.7);s.emi=vec3(.02,.09,.20)*fz;s.gloss=mix(.27,.5,fz);s.wrap=.22;s.sheen=.35;}`,{defs:{LOCAL:1,EXTRA:`{p.z+=.006*sin(uT*.9)*smoothstep(1.,1.5,p.y);float k=smoothstep(1.52,1.75,p.y);p.x+=.012*sin(uT*.7)*k;}`}}));body.frustumCulled=false;luc.add(body);
  const wm=wingMat(U,{LOCAL:1},0);[[1.44,-.13,1,.62,.0],[1.36,-.12,.80,.08,-.35],[1.28,-.10,.62,-.42,-.7]].forEach(([y,z,s,up,yaw],i)=>{for(const sd of [1,-1]){const w=new THREE.Mesh(wingGeo(1,false),wm);w.position.set(sd*.09,y,z);w.rotation.set(0,sd*(.16-yaw*.55),sd*(up*.62-.06));w.scale.set(sd*s,s,s);w.frustumCulled=false;w.userData.i=i;luc.add(w);}});
  // Judas, Brutus and Cassius
  const pose=solve({belly:[.06,0,0],chest:[.10,0,0],head:[.10,0,0]})[3];const wq=new Q4().setFromEuler(luc.rotation);
  for(const [a,lean] of [[0,0],[1.95,1],[-1.95,2]]){const q=1.22,l=mv3(euler(0,a,0),[0,-.072*q,.128*q]),pt=mv3(pose.R,[l[0],l[1]+1.695,l[2]]).map((v,i)=>v+pose.t[i]),w=new V3(...pt).applyEuler(luc.rotation).multiplyScalar(SC).add(luc.position);
    const Rm=new Q4().setFromEuler(new THREE.Euler(0,320*DEG+a,0)).multiply(new Q4().setFromEuler(new THREE.Euler(-.62,.3*(lean-1),0)));const off=new V3(0,-1.50*PERSON*1.6,-1.0).applyQuaternion(Rm);
    crowd.add({type:'body',p:[w.x+off.x,w.y+off.y,w.z+off.z],q:Rm,clip:'dangle',s:PERSON*1.6,tint:[.72,.40,.34],speed:.62,phase:lean*.3});}

  // ---------------- the crowd
  populate({crowd,R,r,pick,ang,clear,G,U,M,inst,rockMat,rk});
  // ---------------- the poets, again and again along the way
  const heroMat=(i)=>material(U,/*glsl*/`void surf(inout Surf s,float rnd){float cl=step(.16,vC.a)*step(vC.a,.25);vec3 q=vL*5.;float px=length(fwidth(vL))*60.;float h=nz(q*vec3(1.6,.6,1.6)).x*.5+nz(q*7.).x*.22*sat(1.3-px);float e=.02;vec3 g=vec3(nz((q+vec3(e*5.,0,0))*vec3(1.6,.6,1.6)).x,nz((q+vec3(0,e*5.,0))*vec3(1.6,.6,1.6)).x,nz((q+vec3(0,0,e*5.))*vec3(1.6,.6,1.6)).x)-nz(q*vec3(1.6,.6,1.6)).x;s.N=normalize(s.N-g*1.4*cl);
     float weave=sin(vL.y*900.)*sin(atan(vL.x,vL.z)*420.);s.alb*=(.72+.55*sat(.5+h))*(1.+.10*weave*sat(1.-px*.6)*cl);s.alb*=mix(1.,.45,smoothstep(.22,.0,vL.y)*cl);s.sheen=1.6*cl;s.wrap=.22;s.gloss=.22;}`,{defs:{LOCAL:1,...(i?{INST:1}:{}),EXTRA:`{float k=smoothstep(1.2,.05,p.y);float ph=atan(p.x,p.z);p.xz+=normalize(p.xz+1e-4)*k*(.016*sin(uT*1.5+ph*3.+p.y*4.)+.010*sin(uT*2.7+ph*5.-p.y*7.));p.z-=k*k*.030*(1.+sin(uT*.9));}`}});
  const cliff=new THREE.Group();const cm=new THREE.Mesh(M.cliff,material(U,/*glsl*/`void surf(inout Surf s,float rnd){float h;float up=s.N.y;s.N=bumpRock(s.N,vP*2.1,.55,h);vec4 b=nz(vP*.4);s.alb=mix(vec3(.050,.036,.024),vec3(.25,.185,.115),sat(.55+.6*h+.3*b.x));s.alb=mix(s.alb,vec3(.12,.115,.055),smoothstep(.6,.9,up)*sat(b.y+.3)*.7);s.ao*=sat(.75+.8*h);s.gloss=.15;}`));
  cm.rotation.y=Math.PI;cm.position.set(-5.6,14.5,143.6);cm.scale.set(.98,1.15,1.05);cliff.add(cm);
  const hs=PERSON;for(const [n,x,z,ry] of [['dante',-3.28,139.3,Math.PI+.10],['virgil',-2.16,139.55,Math.PI-.16]]){const m=new THREE.Mesh(M[n],heroMat(0));m.position.set(x,cliffY(x,z),z);m.rotation.y=ry;m.scale.setScalar(hs*(n==='dante'?1.02:.99));m.frustumCulled=false;cliff.add(m);}
  G.add(cliff);
  const at=[[28.4,133.4,150],[52,121.9,140],[61.5,110.0,120],[80.5,98.8,150],[null],[136,74.0,140],[181,58.7,200],[null],[null]],dn=[],vg=[];at.forEach(([t,rr,f])=>{if(t==null)return;const th=t*DEG;const a=place(th,rr),b=place(th+.95/rr,rr+.2);const y=th+Math.PI/2+.45;dn.push({m:TRS(a,eul(0,y+.25,0),hs),c:[1,1,1]});vg.push({m:TRS(b,eul(0,y-.2,0),hs),c:[1,1,1]});});
  {const a=place(214*DEG,57-2.1*3+.1),b=place(214.9*DEG,57-2.1*3+.15);dn.push({m:TRS(a,eul(0,214*DEG-1.9,0),hs),c:[1,1,1]});vg.push({m:TRS(b,eul(0,214*DEG-2.2,0),hs),c:[1,1,1]});}
  {const f=(x,d)=>{const th=306*DEG+x;return [d*Math.sin(th),ICE,d*Math.cos(th)];};dn.push({m:TRS(f(0,17.5),eul(0,306*DEG+Math.PI,0),hs),c:[1,1,1]});vg.push({m:TRS(f(.055,17.2),eul(0,306*DEG+Math.PI+.2,0),hs),c:[1,1,1]});}
  // reeds of grass on the first ledge
  inst(M.dante1,dn,heroMat(1));inst(M.virgil1,vg,heroMat(1));
  return {group:G,lights:L,luc,cliff};
}
let _cy;export function cliffY(x,z){return 14.62+.0*x;}

function populate({crowd,R,r,pick,ang,clear,G,U,M,rockMat}){
  const put=(lv,n,near,f)=>{for(let i=0;i<n;i++){const th=ang(lv,near),e=f(th,i);if(!e)continue;const p=e.at||place(th,e.r,e.dy||0);if(!e.free&&!clear(p,e.cl||2.3,e.up===undefined?1.2:e.up))continue;crowd.add({p,ry:r()*6.28,phase:r(),speed:R(.10,.2),...e});}};
  const j=(c,k)=>{const b=1-k*1.3+2*k*r();return c.map(v=>v*b*(.965+.07*r()));};
  // I  sages in the mist
  put(0,420,.45,(th)=>({r:R(133,144.5),type:r()<.72?'sage':'body',clip:r()<.75?'stand':'trudge',tint:j([1.0,.96,.88],.14),speed:R(.05,.11),...(r()<.18?{type:'body',clip:'mourn'}:{})}));
  // II  the hurricane
  for(let i=0;i<620;i++){const th0=i<270?R(5,95)*DEG:r()*6.283,rr=R(120.6,130.6),y0=-9+R(.9,9.6),v=R(.066,.105),a=R(.3,1.3),k=r()*6.28,sp=R(.25,.6),q0=new Q4().setFromEuler(new THREE.Euler(R(-.7,.7),R(-.8,.8),R(-3.1,3.1)));
    crowd.add({type:'body',p:[0,0,0],clip:pick(['fly1','fly2','fly3','fly1']),phase:r(),speed:R(.28,.5),tint:j([.88,.86,.98],.14),upd(f,t,cam){const th=th0+v*(t-26),y=y0+a*Math.sin(t*sp+k),R0=rr+.8*Math.cos(t*sp*1.3+k),x=R0*Math.sin(th),z=R0*Math.cos(th);f.p[0]=x;f.p[1]=y;f.p[2]=z;
      const dx=x-cam[0],dy=y-cam[1],dz=z-cam[2],d=Math.hypot(dx,dy,dz);if(d<4.2){const m=(4.2-d)*.95/(d+.01);f.p[0]+=dx*m;f.p[1]+=dy*m;f.p[2]+=dz*m;}
      f.q.setFromEuler(E.set(0,th+Math.PI/2,0)).multiply(q0).multiply(Q2.setFromEuler(E.set(.25*Math.sin(t*sp+k),.3*Math.sin(t*.4+k),.6*Math.sin(t*.33+k*2))));}});}
  // Paolo and Francesca, bound together
  for(const s of [0,1]){crowd.add({type:'body',p:[0,0,0],clip:'paolo',phase:s*.5,speed:.22,tint:s?[1.12,1.0,.98]:[.98,.88,.82],s:PERSON*(s?.95:1.03),upd(f,t){const u=(t-22.2)/6.5,th=(33.5+u*17.5)*DEG,y=-5.6+.55*Math.sin(t*1.1)+u*.8,R0=126.9+.5*Math.sin(t*.7);const c=new V3(R0*Math.sin(th),y,R0*Math.cos(th));f.q.setFromEuler(E.set(0,th+Math.PI/2+.25,0)).multiply(Q2.setFromEuler(E.set(.10*Math.sin(t),0,(s?1:-1)*1.42)));const o=new V3(s?.30:-.30,-1.0,0);c.add(o.applyQuaternion(f.q).add(new V3(0,0,0)));f.p[0]=c.x;f.p[1]=c.y;f.p[2]=c.z;}});}
  // III gluttons in the mud
  put(2,620,.34,(th)=>{const c=pick(['supine','crawl','crouch','mourn','supine','crawl']);return {r:R(109.8,118),type:'body',clip:c,dy:c==='supine'?-.10:-.14,tint:j([.62,.54,.40],.18),wet:1,up:.4,cl:2.0};});
  // IV the hoarders and the wasters: boulders
  const list=[];for(let i=0;i<104;i++){const near=i<30,dir=i%2?1:-1,rr=dir>0?R(99.7,100.9):R(105.9,107.1),th0=near?R(64,110)*DEG:r()*6.283,s=R(1.05,1.65),v=R(.45,.75)*dir,k=r()*6;
    {let hit=false;for(let t=34;t<44&&!hit;t+=.25){const c=castPath(t),p=place(th0+v*(t-38)/rr,rr,s*.86);hit=Math.hypot(p[0]-c[0],p[1]-c[1],p[2]-c[2])<s+3.4;}if(hit)continue;}
    const o={rr,th0,s,v,k,q:new Q4().setFromEuler(new THREE.Euler(k,k*2,k*3))};list.push(o);const n=3+(r()*4|0);
    for(let a=0;a<n;a++){const off=-(s*1.02+.55+(a>2?1.25:0))*dir,lat=((a%3)-1)*.85+R(-.15,.15);crowd.add({type:'body',p:[0,0,0],clip:'push',phase:r(),speed:Math.abs(v)*.62,tint:j([.98,.78,.55],.16),upd(f,t){const th=o.th0+(o.v*(t-38)+off)/o.rr,p=place(th,o.rr+lat);f.p[0]=p[0];f.p[1]=p[1];f.p[2]=p[2];f.q.setFromEuler(E.set(0,th+dir*Math.PI/2+lat*.12*dir,0));}});}}
  const mk=(n,L)=>{const g=M[n].clone();g.setAttribute('iTint',new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(()=>[1.15,.95,.66,1])),4));const m=new THREE.InstancedMesh(g,rockMat,L.length);m.frustumCulled=false;G.add(m);const X=new M4(),A=new V3(),q=new Q4(),P=new V3(),S=new V3();
    crowd.hooks.push(t=>{L.forEach((o,i)=>{const s=o.v*(t-38),th=o.th0+s/o.rr,p=place(th,o.rr,o.s*.86);A.set(Math.sin(th),0,Math.cos(th));q.setFromAxisAngle(A,-s/o.s).multiply(o.q);m.setMatrixAt(i,X.compose(P.set(...p),q,S.setScalar(o.s*1.08)));});m.instanceMatrix.needsUpdate=true;});};
  mk('rock0',list.filter((_,i)=>i%2));mk('rock1',list.filter((_,i)=>!(i%2)));
  put(3,90,.5,()=>({r:R(98.8,107),type:'body',clip:pick(['mourn','crawl','scourge']),tint:j([.95,.76,.52],.15),dy:-.04}));
  // V  the wrathful, at each other's throats
  put(4,190,.42,(th)=>{const rr=R(88.4,96),a=r()*6.28,dy=-1.05-R(0,.35),g=.62;for(const s of [1,-1]){const p=water(th+s*g*Math.sin(a)/rr,rr+s*g*Math.cos(a),STYX+dy);if(!clear(p,2.2,1.4))continue;crowd.add({type:'body',p,ry:th+a+(s>0?Math.PI:0),clip:pick(['strike','grapple','strike']),phase:r(),speed:R(.45,.75),tint:j([.74,.60,.50],.18),wet:1});}return null;});
  put(4,230,.30,(th)=>({at:water(th,R(87.8,96.4),STYX-R(1.0,1.65)),type:'body',clip:pick(['wail','wade','strike','wail']),speed:R(.2,.45),tint:j([.72,.58,.48],.18),wet:1,up:1.4}));
  put(5,130,.3,()=>({r:R(73.8,85),type:'body',clip:pick(['mourn','wail','trudge']),tint:j([1,.76,.6],.15),up:1.2}));
  // VII river of blood, burning sand
  put(6,360,.38,(th)=>({at:water(th,R(65.4,71.3),PHLEG-R(.75,1.75)),type:'body',clip:pick(['wail','wade','wail','strike','frozenReach']),speed:R(.18,.4),tint:j([.86,.60,.50],.15),wet:1,up:1.4}));
  put(6,200,.34,(th)=>({r:R(58.5,60.8),type:'body',clip:pick(['run','run','supine','crouch','scourge']),ry:th+(r()<.5?1:-1)*Math.PI/2+R(-.3,.3),speed:R(.6,.95),tint:j([1,.66,.48],.15)}));
  // VIII files of the fraudulent
  for(let i=0;i<10;i++){const dir=i%2?1:-1,hood=i===4||i===5,n=Math.round((57-2.1*i)*1.05),rr=57-2.1*i-1.12,v=(hood?.32:.62)*dir;for(let a=0;a<n;a++){const th0=a/n*6.283+R(-.012,.012),lat=R(-.28,.28),c=hood?'trudge':pick(['trudge','scourge','trudge','wail','run']);if(r()<.12)continue;
    crowd.add({type:hood?'hood':'body',p:[0,0,0],clip:c,phase:r(),speed:hood?.34:.62,tint:hood?[1.25,1.05,.8]:j([.86,.72,.62],.18),upd(f,t){const th=th0+v*(t-65)/rr,p=place(th,rr+lat);f.p[0]=p[0];f.p[1]=p[1]-.03;f.p[2]=p[2];f.q.setFromEuler(E.set(0,th+dir*Math.PI/2,0));}});}}
  // IX traitors locked in the ice
  put(8,230,0,(th,i)=>{const rr=Math.sqrt(R(9.5*9.5,33.5*33.5)),c=pick(['frozen','frozen','frozenReach','frozen','wail']),d=c==='frozen'?R(1.35,1.62):R(1.0,1.6);const p=[rr*Math.sin(th),ICE-d,rr*Math.cos(th)];return {at:p,type:'body',clip:c,speed:c==='wail'?.012:.10,tint:j([.62,.80,1.0],.12),frost:1,up:2.0,cl:1.9};});
}
const E=new THREE.Euler(0,0,0,'YXZ'),Q2=new Q4();

// ------------------------------------------------------------------ bat wing ("non avean penne, ma di vispistrello")
function wingGeo(k,low){
  const p=[],n=[],c=[],I=[];let v=0;const J={s:[0,0,0],e:[.42,.30,-.10],w:[.86,.62,-.04]},tips=[[1.05,1.02,.02],[1.78,.78,-.06],[1.86,.18,-.10],[1.52,-.34,-.10],[.98,-.62,-.08],[.36,-.50,-.02]];
  const bone=[70,64,70,120],mem=[46,38,46,90];const add=(P,N,C,ao=1)=>{p.push(P[0]*k,P[1]*k,P[2]*k);n.push(N[0]*127|0,N[1]*127|0,N[2]*127|0,ao*127|0);c.push(...C);return v++;};
  const bz=(a,b,h,t)=>{const m=[(a[0]+b[0])/2,(a[1]+b[1])/2+h,(a[2]+b[2])/2-.05];return [0,1,2].map(i=>(1-t)*(1-t)*a[i]+2*t*(1-t)*m[i]+t*t*b[i]);};
  const finger=(i,t)=>bz(i<5?J.w:J.s,tips[i],i===0?.02:i<5?.10-.02*i:.0,t);
  const tube=(f,r0,r1,N)=>{const m=low?5:8;let prev=null;for(let a=0;a<=N;a++){const t=a/N,P=f(t),Q=f(Math.min(1,t+.02)),O=f(Math.max(0,t-.02)),d=new V3(Q[0]-O[0],Q[1]-O[1],Q[2]-O[2]).normalize(),s=new V3(0,0,1).cross(d).normalize(),u=d.clone().cross(s),r=lerp(r0,r1,t),ring=[];for(let b=0;b<m;b++){const g=b/m*6.283,x=Math.cos(g),y=Math.sin(g),N0=[s.x*x+u.x*y,s.y*x+u.y*y,s.z*x+u.z*y];ring.push(add([P[0]+N0[0]*r,P[1]+N0[1]*r,P[2]+N0[2]*r],N0,bone));}if(prev)for(let b=0;b<m;b++){const e=(b+1)%m;I.push(prev[b],prev[e],ring[b],ring[b],prev[e],ring[e]);}prev=ring;}};
  const N=low?6:18;tube(t=>bz(J.s,J.e,.05,t),.050,.036,N>>1);tube(t=>bz(J.e,J.w,-.03,t),.038,.026,N>>1);for(let i=0;i<5;i++)tube(t=>finger(i,t),.022,.004,N);
  tube(t=>[J.w[0]+.02*t,J.w[1]+.16*t,J.w[2]+.05*t],.020,.002,3);
  const sheet=(f,nu,nv)=>{const g=[];for(let a=0;a<=nu;a++)for(let b=0;b<=nv;b++){const e=.004,q=f(a/nu,b/nv),A=f(Math.min(1,a/nu+e),b/nv),B=f(a/nu,Math.min(1,b/nv+e)),A0=f(Math.max(0,a/nu-e),b/nv),B0=f(a/nu,Math.max(0,b/nv-e));const m=new V3(A[0]-A0[0],A[1]-A0[1],A[2]-A0[2]).cross(new V3(B[0]-B0[0],B[1]-B0[1],B[2]-B0[2])).normalize();g.push(add(q,[m.x,m.y,m.z],mem,.55+.45*Math.abs(2*b/nv-1)));}
    for(let a=0;a<nu;a++)for(let b=0;b<nv;b++){const i=a*(nv+1)+b;I.push(g[i],g[i+1],g[i+nv+1],g[i+1],g[i+nv+2],g[i+nv+1]);}};
  const sc=(v,d)=>1-d*Math.pow(Math.sin(Math.PI*v),.8);
  for(let i=0;i<4;i++)sheet((u,w)=>{const t=u*sc(w,.30),a=finger(i,t),b=finger(i+1,t),s=Math.sin(Math.PI*w)*u*.07;return [lerp(a[0],b[0],w),lerp(a[1],b[1],w),lerp(a[2],b[2],w)-s];},low?6:22,low?4:12);
  // inner panel: arm - 5th finger - flank
  sheet((u,w)=>{const top=w<.5?bz(J.s,J.e,.05,w*2):bz(J.e,J.w,-.03,w*2-1),q=w*w*(3-2*w),end=[lerp(tips[5][0],tips[4][0],q),lerp(tips[5][1],tips[4][1],q),lerp(tips[5][2],tips[4][2],q)],t=u*sc(w,.26);return [lerp(top[0],end[0],t),lerp(top[1],end[1],t),lerp(top[2],end[2],t)-.08*Math.sin(Math.PI*t)*Math.sin(Math.PI*w)];},low?6:22,low?6:18);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('aNrm',new THREE.BufferAttribute(new Int8Array(n),4,true));g.setAttribute('aCol',new THREE.BufferAttribute(new Uint8Array(c),4,true));g.setIndex(I);return g;
}
function wingMat(U,defs,small){
  const flap=small?`float a=.28*sin(uT*3.2+instanceMatrix[3].x*5.-p.x*2.);`:`float a=.17*sin(uT*1.35-p.x*1.35-modelMatrix[3].y*.02)+.03*sin(uT*3.1-p.x*4.+p.y*3.);`;
  return material(U,/*glsl*/`void surf(inout Surf s,float rnd){vec3 q=vP*${small?'3.':'.42'};float h;s.N=bumpRock(s.N,q*1.6,.35,h);float mem=step(vC.a,.4);float vein=smoothstep(.09,.0,nz(q*vec3(.9,.9,.9)).w)*mem;s.alb*=.55+.9*sat(.4+h);s.alb*=1.-.35*vein;if(mem>.5&&nz(q*.8+5.).z<.085)discard;
    vec3 V=normalize(uCam-vP);s.gloss=.45;s.wrap=.55*mem;s.sheen=.8;s.emi=mem*vec3(.05,.016,.012)*sat(.5-h);}`,{side:THREE.DoubleSide,defs:{...defs,EXTRA:`{${flap}float ca=cos(a),sa=sin(a);p=vec3(p.x*ca-p.z*sa*.75,p.y+p.x*a*.45,p.z*ca+p.x*sa*.75);n=vec3(n.x*ca-n.z*sa,n.y,n.z*ca+n.x*sa);}`}});
}
