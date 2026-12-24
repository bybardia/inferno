import * as THREE from 'three';import {COMMON} from './glsl.js';import {rand,LV,STYX,DEG} from './layout.js';
// Everything that glows or drifts: drawn after the solid world, tested against its depth by hand.
const HEAD=COMMON+/*glsl*/`uniform sampler2D tDepth;uniform vec2 uRes,uNF;layout(location=0) out vec4 o0;
float lin(float d){return uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*d);}
float soft(float z,float k){return sat((lin(texture(tDepth,gl_FragCoord.xy/uRes).r)-z)/k);}`;
export class Fx{
  constructor(){this.fl=[];this.r=rand(99);}
  flame(p,s,i){this.fl.push([p[0],p[1],p[2],s,this.r()*50,i,.38+.14*this.r(),this.r()*2-1]);}
  mat(U,vert,frag,uniforms={},add=true){return new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:{...U,...uniforms},vertexShader:vert,fragmentShader:HEAD+frag,transparent:true,depthTest:false,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:add?THREE.OneFactor:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,side:THREE.DoubleSide});}
  quads(n,attrs){const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);g.instanceCount=n;for(const k in attrs)g.setAttribute(k,new THREE.InstancedBufferAttribute(attrs[k],4));return g;}
  build(U,G){
    // ---- flames
    const n=this.fl.length,a=new Float32Array(n*4),b=new Float32Array(n*4);this.fl.forEach((f,i)=>{a.set(f.slice(0,4),i*4);b.set(f.slice(4),i*4);});
    const fire=new THREE.Mesh(this.quads(n,{iP:a,iB:b}),this.mat(U,/*glsl*/`in vec4 iP,iB;uniform vec3 uCam;out vec2 u;out vec4 v;out float z;
      void main(){u=position.xy;v=iB;vec3 d=uCam-iP.xyz;vec3 s=normalize(vec3(d.z,0.,-d.x));float el=normalize(d).y;vec3 up=normalize(vec3(0.,1.,0.)-normalize(d)*el*.35);vec3 p=iP.xyz+s*position.x*iP.w*.62+up*(position.y*1.18-.10)*iP.w;vec4 q=viewMatrix*vec4(p,1.);z=-q.z;v.w=iP.w;gl_Position=projectionMatrix*q;}`,
    /*glsl*/`in vec2 u;in vec4 v;in float z;
      void main(){float y=u.y,t=uT*1.35+v.x;vec3 q=vec3(u.x*1.5,y*1.7-t*1.25,v.x);vec4 n=nz(q),m=nz(q*2.3+vec3(0.,-t*.9,3.));float x=u.x+(n.x*.75+m.x*.28)*smoothstep(.0,.9,y);
        float w=v.z*1.5*pow(sat(y*5.+.25),.5)*pow(sat(1.02-y),.85);float d=(w-abs(x))/max(w,.05);d-=sat(m.y*.8+n.w*.35)*y*1.25;float a=smoothstep(.0,.55,d)*smoothstep(0.,.07,y);
        float core=smoothstep(.25,1.05,d-y*.35);vec3 c=mix(vec3(1.10,.115,.012),vec3(2.3,.62,.085),smoothstep(.05,.6,d-y*.25));c=mix(c,vec3(3.4,1.75,.50),core*core);
        a*=soft(z,.9)*smoothstep(.6,2.6,z)*v.y*exp(-z*.0035);o0=vec4(c*a*mix(.52,.80,smoothstep(12.,60.,z)),0.);}`));
    // ---- wrapped particle fields around the lens
    const field=(N,vel,box,sz,frag,un={},extra='')=>{const s=new Float32Array(N*4);for(let i=0;i<N*4;i++)s[i]=this.r();const uniforms={uW:{value:0},uV:{value:new THREE.Vector3(...vel)},uB:{value:new THREE.Vector3(...box)},uS:{value:new THREE.Vector4(...sz)},uCtr:U.uCam,...un};
      const m=new THREE.Mesh(this.quads(N,{iS:s}),this.mat(U,/*glsl*/`precision highp sampler3D;in vec4 iS;uniform vec3 uV,uB,uCam,uCV;uniform vec4 uS;uniform float uSh;uniform mat4 uPrev;uniform float uT;uniform sampler3D tN;out vec2 u;out float z;out vec4 v;
        void main(){vec3 b=iS.xyz*uB+uV*uT*(.75+.5*iS.w);vec3 vel=uV*(.75+.5*iS.w);vec3 p=mod(b-uCam+uB*.5,uB)-uB*.5+uCam;vec3 wob=(texture(tN,p*.03+vec3(0.,uT*.02,iS.w)).xyx)*uS.z;p+=wob;vec3 d=normalize(uCam-p),rel=(uSh>0.?(p-(uPrev*vec4(p-vel*uSh,1.)).xyz)/uSh:vel-uCV+wob*.6)+1e-4,ax=normalize(rel),s=normalize(cross(ax,d));float k=.5+iS.w;p+=ax*(position.y-.5)*max(uS.y*k,length(rel)*uSh*1.7)+s*position.x*uS.x*k;vec4 q=viewMatrix*vec4(p,1.);z=-q.z;u=position.xy;v=iS;gl_Position=projectionMatrix*q;}`,`in vec2 u;in float z;in vec4 v;uniform float uW;`+frag,uniforms));m.frustumCulled=false;m.userData.w=uniforms.uW;m.userData.v=uniforms.uV;G.add(m);return m;};
    const oval='float a=smoothstep(1.,.0,length(vec2(u.x,u.y*2.-1.)));';
    this.rain=field(5200,[1.2,-17,.8],[26,16,26],[.0085,.85,0,0],`void main(){float a=smoothstep(1.,.2,abs(u.x))*smoothstep(0.,.3,u.y)*smoothstep(1.,.6,u.y);o0=vec4(vec3(.42,.40,.32)*a*.42*uW*soft(z,.3)*smoothstep(.5,2.,z)*exp(-z*.06),0.);}`);
    this.hail=field(700,[1.0,-12,.6],[20,14,20],[.022,.17,0,0],`void main(){${oval}o0=vec4(vec3(.75,.74,.66)*a*uW*soft(z,.3)*smoothstep(.8,2.,z)*.55,0.);}`);
    this.embers=field(1500,[.25,1.15,.15],[34,22,34],[.022,.085,1.6,0],`void main(){${oval}float f=.55+.45*sin(uT*9.*(.5+v.w)+v.x*40.);o0=vec4(vec3(3.4,.85,.14)*a*f*uW*soft(z,.3)*smoothstep(.4,1.6,z)*exp(-z*.03),0.);}`);
    this.flakes=field(900,[.18,-2.1,.1],[34,20,34],[.075,.34,1.1,0],`void main(){float y=u.y,x=u.x+nz(vec3(y*2.,uT*2.,v.x*20.)).x*.8;float a=smoothstep(.9*(1.-y*.8),.0,abs(x))*smoothstep(0.,.2,y)*smoothstep(1.,.5,y);o0=vec4(mix(vec3(2.6,.42,.04),vec3(4.,2.,.6),a*a)*a*uW*soft(z,.3)*smoothstep(.6,2.,z)*exp(-z*.02),0.);}`);
    this.ash=field(900,[.35,-.35,.2],[24,16,24],[.013,.026,1.4,0],`void main(){${oval}o0=vec4(vec3(.32,.30,.27)*a*uW*soft(z,.3)*smoothstep(.4,1.5,z)*exp(-z*.05),0.);}`);
    this.dust=field(2600,[7.3,.35,-5.6],[30,12,30],[.013,.75,1.2,0],`void main(){float a=smoothstep(1.,.0,abs(u.x))*sin(3.1416*u.y);o0=vec4(vec3(.46,.46,.58)*a*.55*uW*soft(z,.4)*smoothstep(.5,2.,z)*exp(-z*.05),0.);}`);
    this.snow=field(2400,[-3.1,.22,1.9],[34,16,34],[.016,.10,.8,0],`void main(){${oval}o0=vec4(vec3(.62,.80,1.05)*a*uW*soft(z,.3)*smoothstep(.4,1.6,z)*exp(-z*.028),0.);}`);
    // ---- the hurricane drawn as long brush strokes of wind
    {const seg=70,N=150,p=[],I=[];for(let i=0;i<=seg;i++){p.push(i/seg,-1,0,i/seg,1,0);if(i<seg)I.push(i*2,i*2+1,i*2+2,i*2+2,i*2+1,i*2+3);}const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(I);g.instanceCount=N;const s=new Float32Array(N*4),q=new Float32Array(N*4);
      for(let i=0;i<N;i++){s.set([i<80?this.r()*1.75:this.r()*6.283,120.4+this.r()*10.4,-8.8+this.r()*9.6,.10+.24*this.r()],i*4);q.set([this.r()*20,.25+.9*this.r()*this.r(),.10+.10*this.r(),this.r()],i*4);}g.setAttribute('iS',new THREE.InstancedBufferAttribute(s,4));g.setAttribute('iB',new THREE.InstancedBufferAttribute(q,4));
      this.wind=new THREE.Mesh(g,this.mat(U,/*glsl*/`in vec4 iS,iB;uniform float uT;out vec2 u;out float z;out vec4 v;
        void main(){float s=position.x,th=iS.x+iB.z*(uT-26.)+s*iS.w;float w=sin(th*9.+iB.x+uT*.5)*.7+sin(th*23.+iB.x*2.+uT*.9)*.22;float r=iS.y+.9*cos(th*11.+iB.x),y=iS.z+w+position.y*iB.y*sin(3.1416*s);vec4 q=viewMatrix*vec4(r*sin(th),y,r*cos(th),1.);z=-q.z;u=vec2(s,position.y);v=iB;gl_Position=projectionMatrix*q;}`,
      /*glsl*/`in vec2 u;in float z;in vec4 v;uniform float uW;void main(){float n=nz(vec3(u.x*3.-uT*.6,u.y*2.6+v.x,v.w*9.)).x,m=nz(vec3(u.x*7.-uT*.9,u.y*7.+v.x,v.w*9.)).y;float a=sat(.30+n*1.1+m*.6)*sin(3.1416*u.x)*(1.-u.y*u.y);o0=vec4(vec3(.30,.30,.42)*a*.38*uW*soft(z,1.2)*smoothstep(1.,5.,z)*exp(-z*.012),0.);}`,{uW:{value:1}}));this.wind.frustumCulled=false;this.wind.userData.w=this.wind.material.uniforms.uW;G.add(this.wind);}
    fire.frustumCulled=false;G.add(fire);this.fire=fire;
  }
  set(w){for(const k of ['rain','hail','embers','flakes','ash','dust','snow','wind']){const v=w[k]||0;this[k].visible=v>.003;this[k].userData.w.value=v;}}
}
