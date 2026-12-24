import * as THREE from 'three';
import {CLIPS,CLIP_NAMES,solve} from './skeleton.js';import {FRAG_HEAD} from './glsl.js';import {PERSON} from './layout.js';
const F=32;
export class Crowd{
  constructor(){this.f=[];this.hooks=[];this.lod=1;}
  add(o){const f={type:o.type||'body',p:[...o.p],q:o.q?o.q.clone():new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),o.ry||0),s:o.s||PERSON,clip:CLIP_NAMES.indexOf(o.clip),phase:o.phase||0,speed:o.speed||.2,tint:o.tint||[1,1,1],m:o.frost?2:o.wet?1:0,upd:o.upd};if(f.clip<0)throw new Error('clip '+o.clip);this.f.push(f);}
  build(U,M,group){
    const data=new Float32Array(48*F*CLIP_NAMES.length*4);
    CLIP_NAMES.forEach((n,c)=>{for(let k=0;k<F;k++){const B=solve(CLIPS[n](k/F));B.forEach(({R,t},b)=>{const o=((c*F+k)*48+b*3)*4;for(let i=0;i<3;i++){data[o+i*4]=R[i*3];data[o+i*4+1]=R[i*3+1];data[o+i*4+2]=R[i*3+2];data[o+i*4+3]=t[i];}});}});
    const tex=new THREE.DataTexture(data,48,F*CLIP_NAMES.length,THREE.RGBAFormat,THREE.FloatType);tex.needsUpdate=true;
    const vert=/*glsl*/`in vec4 aNrm,aCol,aBi,aBw,iP,iQ,iA,iC;uniform sampler2D tPose;out vec3 vP,vN,vL;out vec4 vC;out float vAO;flat out vec4 vI;
    vec4 R(int b,int k,int r0,int r1,float f){return mix(texelFetch(tPose,ivec2(b*3+k,r0),0),texelFetch(tPose,ivec2(b*3+k,r1),0),f);}
    vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
    void main(){int c=int(iA.x+.5)*32,f0=int(floor(iA.y)),r0=c+f0,r1=c+((f0+1)&31);float fr=fract(iA.y);vec4 a=vec4(0.),b=a,d=a;
      for(int i=0;i<4;i++){float w=aBw[i];if(w<.004)continue;int j=int(aBi[i]+.5);a+=w*R(j,0,r0,r1,fr);b+=w*R(j,1,r0,r1,fr);d+=w*R(j,2,r0,r1,fr);}
      vec4 p=vec4(position,1.);vec3 q=vec3(dot(a,p),dot(b,p),dot(d,p)),n=vec3(dot(a.xyz,aNrm.xyz),dot(b.xyz,aNrm.xyz),dot(d.xyz,aNrm.xyz));
      vP=rot(iQ,q*iP.w)+iP.xyz;vN=rot(iQ,n);vL=position;vC=vec4(aCol.rgb*iC.rgb,aCol.a);vAO=aNrm.w;vI=vec4(iA.z,iA.w,0.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
    const frag=FRAG_HEAD+/*glsl*/`in vec3 vL;flat in vec4 vI;
    void main(){if(uShadow>.5){o0=vec4(1.);return;}Surf s;s.alb=pow(min(vC.rgb,vec3(1.)),vec3(2.2));s.N=normalize(vN);s.gloss=vC.a*1.1;s.ao=vAO;s.wrap=.30;s.emi=vec3(0.);s.sheen=.35;float rnd=ign(gl_FragCoord.xy+floor(fract(uT*7.13)*64.))*6.2832;
      vec3 q=vL*7.+vI.y*17.;float px=length(fwidth(vL))*40.;vec4 a=nz(q),b=nz(q*3.1);s.alb*=(.74+.55*a.x+.28*b.x*sat(1.2-px));s.N=normalize(s.N-(vec3(nz(q*2.+.07).x,nz(q*2.+vec3(0,.2,0)).y,nz(q*2.+vec3(.3,0,.2)).x))*.20*sat(1.2-px));
      {float cl=smoothstep(.150,.10,vC.a)*step(.62,vL.y);{float sx=vL.x>0.?1.:-1.,an=atan(vL.x-sx*.095,vL.z);vec4 e=nz(vL*vec3(5.,3.,5.)+vI.y*9.);float w=an*5.5+(vL.y-.9)*17.*sx+e.x*5.,w2=an*12.-(vL.y-.8)*31.*sx+e.y*7.;float h=(pow(.5+.5*sin(w),1.6)*.017+(.5+.5*sin(w2))*.006*sat(1.3-px*.6));
        h*=cl;vec3 dx=dFdx(vP),dy=dFdy(vP),rx=cross(dy,s.N),ry=cross(s.N,dx);float dt=dot(dx,rx);vec3 g=sign(dt)*(dFdx(h)*rx+dFdy(h)*ry);s.N=normalize(abs(dt)*s.N-g*1.0+s.N*1e-9);
        float cr=sat(h/.021/max(cl,.05));s.alb*=mix(1.,.42+.85*cr,cl);s.alb=mix(s.alb,s.alb*vec3(.50,.42,.34),cl*smoothstep(.0,.5,e.z+(.80-vL.y)*2.2));s.sheen=mix(s.sheen,.8,cl);s.gloss*=1.-cl;}}
      if(vI.x>.5&&vI.x<1.5){float m=smoothstep(-.1,.35,a.y+.2);s.alb=mix(s.alb,s.alb*vec3(.50,.43,.34),m*.65);s.gloss=.58;}
      if(vI.x>1.5){float m=smoothstep(-.25,.45,a.y+s.N.y*.4);s.alb=mix(s.alb*.8,vec3(.55,.72,.90),m*.75);s.gloss=.6;s.emi=vec3(.010,.035,.075);}
      vec3 c=shade(vP,s,rnd);o0=vec4(min(c,vec3(60.)),1.);}`;
    const mat=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:{...U,tPose:{value:tex}},vertexShader:vert,fragmentShader:frag});
    this.sets={};for(const [type,lods,dist] of [['body',['body0','body1','body2','body3'],[14,38,95,1e9]],['sage',['sage0','sage1'],[20,1e9]],['hood',['hood0','hood1'],[20,1e9]]]){
      const n=this.f.filter(f=>f.type===type).length;this.sets[type]=lods.map((l,i)=>{const g=new THREE.InstancedBufferGeometry();const s=M[l];for(const a of Object.keys(s.attributes))g.setAttribute(a,s.attributes[a]);g.setIndex(s.index);const A={};for(const k of ['iP','iQ','iA','iC']){A[k]=new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1,n)*4),4);A[k].setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,A[k]);}
        const m=new THREE.Mesh(g,mat);m.frustumCulled=false;group.add(m);return {A,g,m,d:dist[i],n:0};});}
  }
  far(on){for(const k in this.sets)this.sets[k].forEach((s,i)=>{if(i>=2)s.m.visible=on&&s.n>0;});} // distant figures cast no shadow worth drawing
  update(t,cam,dir){
    for(const h of this.hooks)h(t);
    for(const k in this.sets)for(const s of this.sets[k])s.n=0;
    for(let i=0;i<this.f.length;i++){const f=this.f[i];if(f.upd)f.upd(f,t,cam);
      const dx=f.p[0]-cam[0],dy=f.p[1]-cam[1],dz=f.p[2]-cam[2],d=Math.sqrt(dx*dx+dy*dy+dz*dz);
      if(d>9&&(dx*dir[0]+dy*dir[1]+dz*dir[2])<-.05*d)continue; // behind the lens
      const S=this.sets[f.type];let k=0;while(d*this.lod>S[k].d)k++;const s=S[k],o=s.n++*4,A=s.A,P=A.iP.array,Q=A.iQ.array,B=A.iA.array,C=A.iC.array;
      P[o]=f.p[0];P[o+1]=f.p[1];P[o+2]=f.p[2];P[o+3]=f.s*(1+.42*Math.min(1,Math.max(0,(d-45)/110)));Q[o]=f.q.x;Q[o+1]=f.q.y;Q[o+2]=f.q.z;Q[o+3]=f.q.w;
      const u=f.phase+t*f.speed;B[o]=f.clip;B[o+1]=(u-Math.floor(u))*31.9999;B[o+2]=f.m;B[o+3]=f.phase;const br=1+.75*Math.min(1,Math.max(0,(d-50)/90));C[o]=f.tint[0]*br;C[o+1]=f.tint[1]*br;C[o+2]=f.tint[2]*br;C[o+3]=1;}
    for(const k in this.sets)for(const s of this.sets[k]){s.g.instanceCount=s.n;s.m.visible=s.n>0;for(const a in s.A){s.A[a].clearUpdateRanges();s.A[a].addUpdateRange(0,s.n*4);s.A[a].needsUpdate=true;}}
  }
}
