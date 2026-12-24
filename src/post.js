import * as THREE from 'three';import {COMMON} from './glsl.js';import {floorBase} from './layout.js';
const VS=`out vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
export class Post{
  constructor(R,U,W,H){this.R=R;this.U=U;this.W=W;this.H=H;
    const rt=(w,h,type=THREE.HalfFloatType,o={})=>new THREE.WebGLRenderTarget(w,h,{type,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,generateMipmaps:false,...o});
    this.depth=new THREE.DepthTexture(W,H,THREE.UnsignedIntType);this.depth.minFilter=this.depth.magFilter=THREE.NearestFilter;
    this.scene=rt(W,H,THREE.HalfFloatType,{depthBuffer:true,depthTexture:this.depth});
    this.vw=Math.round(W/2);this.vh=Math.round(H/2);this.vol=rt(this.vw,this.vh);this.comp=rt(W,H);this.acc=rt(W,H);this.ldr=rt(W,H);this.ten=rt(W,H);this.ten2=rt(W,H);this.paint=rt(W,H,THREE.UnsignedByteType);
    this.bloom=[];let w=W,h=H;for(let i=0;i<6;i++){w=Math.max(2,w>>1);h=Math.max(2,h>>1);this.bloom.push(rt(w,h));}
    const fl=new Float32Array(512);for(let i=0;i<512;i++){const r=i/511*190;let y=floorBase(r);if(y<-900){y=Math.min(floorBase(r-1.2),floorBase(r+1.2));if(y<-900)y=-80;}fl[i]=y;}
    this.floor=new THREE.DataTexture(fl,512,1,THREE.RedFormat,THREE.FloatType);this.floor.needsUpdate=true;
    this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));this.q=new THREE.Mesh(g);this.q.frustumCulled=false;this.s=new THREE.Scene();this.s.add(this.q);
    const M=(f,un,o={})=>new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:un,vertexShader:VS,fragmentShader:`precision highp float;in vec2 u;layout(location=0) out vec4 o0;\n`+f,depthTest:false,depthWrite:false,...o});
    const v=x=>({value:x});this.inv=v(new THREE.Matrix4());this.stars=v(0);this.capA=v(0);this.density=v(1);this.steps=v(32);
    const common=COMMON.replace(/precision[^;]+;/g,'');
    this.mVol=M(`precision highp sampler3D;precision highp int;`+common+/*glsl*/`uniform sampler2D tDepth,tFloor;uniform mat4 uInv;uniform float uDen,uSteps;uniform vec2 uRes;
      void main(){float d=texelFetch(tDepth,ivec2(gl_FragCoord.xy*2.),0).r;vec4 q=uInv*vec4(u*2.-1.,d*2.-1.,1.);vec3 P=q.xyz/q.w,D=P-uCam;float L=min(length(D),340.);D=normalize(D);
        float j=fract(ign(gl_FragCoord.xy)+fract(uT*61.803));vec3 S=vec3(0.);float T=1.,N=uSteps,pz=0.;
        for(float i=0.;i<N;i++){float k=(i+j)/N,z=L*k*k*(.35+.65*k),dz=max(z-pz,1e-3);pz=z;vec3 p=uCam+D*z;float r=length(p.xz);vec4 A=ambAt(p.y);float fy=texture(tFloor,vec2(r/190.,.5)).r,h=max(p.y-fy,0.);
          vec3 w=vec3(-p.z,0.,p.x)/max(r,1.)*uT*.5;float n=nz(p*.085+w*.1).x*.75+nz(p*.23+w*.2+uT*.03).y*.35;float m=A.w*exp(-h/3.)*smoothstep(-.35,.55,n)*2.+.0013+.0009*n;
          m*=uDen*smoothstep(0.,3.,z);vec3 c=A.rgb*1.05;for(int a=0;a<6;a++){vec2 e=vec2(uRing[a].x-r,uRing[a].y-p.y);c+=uRingC[a]*.20/(1.+dot(e,e)/(uRing[a].z*uRing[a].z));}
          for(int a=0;a<8;a++){vec3 e=uPt[a].xyz-p;float f=1./(1.+dot(e,e)/(uPt[a].w*uPt[a].w));c+=uPtC[a]*f*f*.40;}
          {vec3 e=uKey.xyz-p;float d2=dot(e,e);c+=uKeyC*.17/(1.+d2/(uKey.w*uKey.w))*(d2<3600.?keyShadow(p,vec3(0.),0.):1.);}
          c+=vec3(.42,.50,.56)*uSky*.42*exp(min(p.y-4.,0.)/14.);
          float a=exp(-m*dz);S+=T*(1.-a)*c;T*=a;}
        o0=vec4(S,T);}`,{...U,tDepth:v(this.depth),tFloor:v(this.floor),uInv:this.inv,uDen:this.density,uSteps:this.steps,uRes:v(new THREE.Vector2(W,H))});
    this.mComp=M(`precision highp sampler3D;precision highp int;`+common+/*glsl*/`uniform sampler2D tScene,tDepth,tVol;uniform mat4 uInv,uVP;uniform vec2 uRes,uNF;uniform float uStars,uCapA;
      float lin(float d){return uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*d);}
      vec3 wp(vec2 c){float d=texture(tDepth,c).r;vec4 q=uInv*vec4(c*2.-1.,d*2.-1.,1.);return q.xyz/q.w;}
      vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
      // Giotto's vault: gold eight-rayed stars on ultramarine (Scrovegni Chapel, 1305)
      vec3 heaven(vec3 d){float el=asin(clamp(d.y,-1.,1.)),az=atan(d.x,-d.z);float t=uStars;
        float hz=exp(-max(el,0.)*5.2);vec3 c=mix(vec3(.004,.008,.046),vec3(.012,.036,.145),exp(-max(el,0.)*1.9));c=mix(c,vec3(.30,.36,.46),hz*.50);c+=vec3(.95,.55,.24)*exp(-max(el,0.)*13.)*exp(-az*az*2.2)*.55;
        vec3 q=d*3.;float mw=nz(q+vec3(1.,uT*.004,0.)).x*.25+nz(q*2.6).y*.25+nz(q*6.).x*.20+nz(q*13.).y*.12;float band=exp(-pow((d.x*.75+d.y*.55-.30),2.)*9.);c*=.90+.55*mw;c+=vec3(.030,.050,.105)*band*sat(.45+mw*1.6)*sat(el*4.);
        {vec2 g=vec2(az,el)*72.;vec2 id=floor(g),h=h2(id);float s=length(fract(g)-.2-.6*h);c+=vec3(.75,.82,1.)*smoothstep(.10,.0,s)*step(.80,h.x)*(.5+.5*sin(uT*2.+h.y*50.))*sat(el*6.)*t*1.1;}
        vec2 g=vec2(az*cos(el*.55),el)*9.2;g.x+=.5*mod(floor(g.y),2.);vec2 id=floor(g),f=fract(g)-.5,h=h2(id+3.);f-=(h-.5)*.36;float r=length(f),a=atan(f.y,f.x)+(h.x-.5)*.5;
        float ray=pow(abs(cos(a*4.)),3.);float alt=.5+.5*cos(a*4.);float R=(.105+.055*h.y)*mix(.30,1.,ray*(.72+.28*alt));float on=smoothstep(h.x*.75,h.x*.75+.25,t*1.05)*smoothstep(.10,.24,el)*(1.-uCapA*smoothstep(1.,.86,pow(dot(pow(abs((u-vec2(.62,.612))/vec2(.235,.105)),vec2(4.)),vec2(1.)),.25)));
        float px=fwidth(g.y)*.8;float star=smoothstep(R+px,R-px,r)*on;float leaf=.75+.5*nz(vec3(f*9.,h.x*20.)).x;float tw=.82+.30*sin(uT*1.7+h.y*40.);
        c=mix(c,vec3(1.75,1.08,.34)*leaf*tw,star);c+=vec3(1.,.62,.20)*exp(-r*r*70.)*on*.16*tw;return c;}
      vec3 sky(vec3 d){if(d.y>0.)return heaven(d);float k=-d.y+1e-3;vec2 p=d.xz/k;float fo=exp(-k*26.);vec2 w=vec2(nz(vec3(p*vec2(.35,.9),uT*.25)).x,nz(vec3(p*vec2(.8,2.1)+5.,uT*.4)).y);vec3 r=normalize(vec3(d.x+w.x*.05*(1.-fo),k*.9+.02+abs(w.y)*.10*(1.-fo),d.z));return heaven(r)*mix(.55,.95,fo)+vec3(.02,.05,.09)*(1.-fo)*.3;}
      void main(){vec3 c=texture(tScene,u).rgb;float d=texture(tDepth,u).r;
        if(d>=.99999){vec4 a=uInv*vec4(u*2.-1.,-1.,1.),b=uInv*vec4(u*2.-1.,1.,1.);vec3 D=normalize(b.xyz/b.w-a.xyz/a.w);o0=vec4(uStars>0.?sky(D):vec3(0.),1.);if(uStars>0.)return;}
        float z=lin(d);vec2 t=1./uRes;vec3 P=wp(u),X1=wp(u+vec2(t.x,0.))-P,X2=P-wp(u-vec2(t.x,0.)),Y1=wp(u+vec2(0.,t.y))-P,Y2=P-wp(u-vec2(0.,t.y));
        vec3 N=normalize(cross(dot(X1,X1)<dot(X2,X2)?X1:X2,dot(Y1,Y1)<dot(Y2,Y2)?Y1:Y2));
        float R=mix(.55,1.6,sat(z/40.)),j=ign(gl_FragCoord.xy)*6.283+uT*37.,ao=0.;vec2 sc=vec2(uRes.y/uRes.x,1.)*min(R/z*1.05,.16);
        for(int i=0;i<10;i++){float a=float(i)*2.399963+j,r=sqrt((float(i)+.6)/10.);vec3 S=wp(u+vec2(cos(a),sin(a))*r*sc)-P;float l=length(S);ao+=sat(dot(S,N)/(l+1e-3)-.12)*sat(1.-l/(R*1.8));}
        c*=pow(sat(1.-ao/10.*1.75),1.35);
        // depth-aware upsample of the fog
        vec4 V=vec4(0.);float W=0.;vec2 ht=2./uRes;vec2 b=(floor(u/ht-.5)+.5)*ht,fr=fract(u/ht-.5);for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1);vec2 s=b+o*ht;float zs=lin(texture(tDepth,s).r);vec2 bw=mix(1.-fr,fr,o);float w=(bw.x*bw.y+.02)/(.02+abs(zs-z)/z);V+=texture(tVol,s)*w;W+=w;}V/=W;
        o0=vec4(c*V.a+V.rgb,1.);}`,{...U,tScene:v(this.scene.texture),tDepth:v(this.depth),tVol:v(this.vol.texture),uInv:this.inv,uVP:v(new THREE.Matrix4()),uRes:v(new THREE.Vector2(W,H)),uNF:v(new THREE.Vector2(.12,460)),uStars:this.stars,uCapA:this.capA});
    this.weight=v(1);this.mAcc=M(`uniform sampler2D t;uniform float w;void main(){vec3 c=texture(t,u).rgb;if(any(isnan(c))||any(isinf(c)))c=vec3(0.);o0=vec4(c*w,1.);}`,{t:v(this.comp.texture),w:this.weight},{blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,transparent:true});
    this.mDown=M(`uniform sampler2D t;uniform vec2 p;uniform float k;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)*2.-1.;c+=texture(t,u+o*p).rgb;}c*=.25;if(k>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.55,2.2,l);c=min(c,vec3(12.));}o0=vec4(c,1.);}`,{t:v(null),p:v(new THREE.Vector2()),k:v(0)});
    this.mUp=M(`uniform sampler2D t;uniform vec2 p;void main(){vec3 c=vec3(0.);float W=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture(t,u+vec2(x,y)*p).rgb*w;W+=w;}o0=vec4(c/W*.86,1.);}`,{t:v(null),p:v(new THREE.Vector2())},{blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,transparent:true});
    this.exp=v(1);this.mTone=M(/*glsl*/`uniform sampler2D t,b;uniform float e;vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec3 c=texture(t,u).rgb+texture(b,u).rgb*.085;c*=e;float l=dot(c,vec3(.3,.55,.15));c=mix(vec3(l),c,1.06);c=film(c*.92);c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.42);
        float y=dot(c,vec3(.3,.59,.11));c+=(vec3(.020,.009,-.004))*(1.-y)*smoothstep(0.,.12,y);c*=mix(vec3(1.),vec3(1.03,.985,.91),smoothstep(.0,.7,y)*(1.-smoothstep(0.,.18,c.b-c.r)));o0=vec4(clamp(c,0.,1.),1.);}`,{t:v(this.acc.texture),b:v(this.bloom[0].texture),e:this.exp});
    const px=v(new THREE.Vector2(1/W,1/H));
    this.mTen=M(/*glsl*/`uniform sampler2D t;uniform vec2 p;void main(){
      #define T(x,y) texture(t,u+vec2(x,y)*p).rgb
      vec3 a=T(-1.,-1.),b=T(0.,-1.),c=T(1.,-1.),d=T(-1.,0.),f=T(1.,0.),g=T(-1.,1.),h=T(0.,1.),i=T(1.,1.);vec3 X=(c+2.*f+i-a-2.*d-g)*.25,Y=(g+2.*h+i-a-2.*b-c)*.25;o0=vec4(dot(X,X),dot(Y,Y),dot(X,Y),1.);}`,{t:v(this.ldr.texture),p:px});
    this.dir=v(new THREE.Vector2());this.mBlur=M(`uniform sampler2D t;uniform vec2 p,d;void main(){vec4 c=vec4(0.);float W=0.;for(float i=-6.;i<=6.;i++){float w=exp(-i*i/16.);c+=texture(t,u+d*p*i)*w;W+=w;}o0=c/W;}`,{t:v(null),p:px,d:this.dir});
    this.rad=v(4.8*H/1080);this.mKuw=M(/*glsl*/`uniform sampler2D t,g;uniform vec2 p;uniform float rad;
      void main(){vec3 s=texture(g,u).xyz;float D=sqrt(max((s.x-s.y)*(s.x-s.y)+4.*s.z*s.z,0.)),l1=.5*(s.x+s.y+D),l2=.5*(s.x+s.y-D);vec2 v=vec2(l1-s.x,-s.z);v=length(v)>1e-7?normalize(v):vec2(0.,1.);float A=(l1+l2>1e-7)?(l1-l2)/(l1+l2):0.;
        float a=rad*clamp(1.+A,.1,2.),b=rad*clamp(1./(1.+A),.5,2.);mat2 Rm=mat2(v.x,-v.y,v.y,v.x),SR=mat2(.5/a,0.,0.,.5/b)*Rm;int mx=int(sqrt(a*a*v.x*v.x+b*b*v.y*v.y)),my=int(sqrt(a*a*v.y*v.y+b*b*v.x*v.x));
        vec4 m[8];vec3 q[8];for(int k=0;k<8;k++){m[k]=vec4(0.);q[k]=vec3(0.);}
        const float zeta=.33,eta=3.77;
        for(int y=-my;y<=my;y++)for(int x=-mx;x<=mx;x++){vec2 w=SR*vec2(x,y);float dd=dot(w,w);if(dd>.25)continue;vec3 c=texture(t,u+vec2(x,y)*p).rgb;float sum=0.,W[8];w*=2.;float z,vx=zeta-eta*w.x*w.x,vy=zeta-eta*w.y*w.y;
          z=max(0.,w.y+vx);W[0]=z*z;z=max(0.,-w.x+vy);W[2]=z*z;z=max(0.,-w.y+vx);W[4]=z*z;z=max(0.,w.x+vy);W[6]=z*z;w=sqrt(2.)/2.*vec2(w.x-w.y,w.x+w.y);vx=zeta-eta*w.x*w.x;vy=zeta-eta*w.y*w.y;
          z=max(0.,w.y+vx);W[1]=z*z;z=max(0.,-w.x+vy);W[3]=z*z;z=max(0.,-w.y+vx);W[5]=z*z;z=max(0.,w.x+vy);W[7]=z*z;for(int k=0;k<8;k++)sum+=W[k];float G=exp(-3.125*dd*4.)/max(sum,1e-6);
          for(int k=0;k<8;k++){float wk=W[k]*G;m[k]+=vec4(c*wk,wk);q[k]+=c*c*wk;}}
        vec4 o=vec4(0.);for(int k=0;k<8;k++){float wk=max(m[k].w,1e-6);vec3 e=m[k].rgb/wk;vec3 sg=abs(q[k]/wk-e*e);float s2=sg.r+sg.g+sg.b;float w=1./(1.+pow(255.*s2*8.,4.));w=max(w,1e-7);o+=vec4(e*w,w);}
        o0=vec4(o.rgb/o.w,1.);}`,{t:v(this.ldr.texture),g:v(this.ten.texture),p:px,rad:this.rad});
    this.fin={t:v(this.paint.texture),s:v(this.ldr.texture),p:px,cap:v(null),ca:v(0),cs:v(0),fade:v(1),time:v(0),tN:U.tN,asp:v(W/H),vig:v(1)};
    this.mFin=M(/*glsl*/`precision highp sampler3D;uniform sampler2D t,s,cap;uniform sampler3D tN;uniform vec2 p;uniform float ca,cs,fade,time,asp,vig;
      float Y(vec2 q){return dot(texture(t,q).rgb,vec3(.3,.59,.11));}
      void main(){vec3 c=mix(texture(t,u).rgb,texture(s,u).rgb,.24);
        // raking light over impasto and canvas
        vec2 g=vec2(Y(u+vec2(p.x*1.5,0.))-Y(u-vec2(p.x*1.5,0.)),Y(u+vec2(0.,p.y*1.5))-Y(u-vec2(0.,p.y*1.5)));float l=dot(c,vec3(.3,.59,.11));c+=dot(g,vec2(-.7,.7))*.16*smoothstep(.03,.4,l);
        vec2 w=u*vec2(asp,1.)*330.;float cv=sin(w.x*6.283)*sin(w.y*6.283)*.5+.5*sin((w.x+w.y)*3.1416);c*=1.+cv*.012*smoothstep(1.,.2,l);
        vec2 q=(u-.5)*vec2(1.,.92);float v=1.-smoothstep(.30,.86,length(q)*1.12);c*=mix(1.,.22+.78*v,vig)*fade;
        if(ca>0.){vec4 k=texture(cap,u);float n=texture(tN,vec3(u*vec2(asp,1.)*1.7,.3)).x*.5+.5+(texture(tN,vec3(u*vec2(asp,1.)*6.,.7)).x)*.22;float r=smoothstep(0.,.22,ca*1.25-n*.55-(1.-cs)*u.x*.0);float sh=exp(-pow((u.x-u.y*.12-cs*1.5+.15)*7.,2.))*.35;vec3 kc=k.rgb/max(k.a,.001);kc*=.90+.18*texture(tN,vec3(u*vec2(asp,1.)*9.,.1)).x;kc+=kc*sh;c=mix(c,kc,k.a*r);}
        float gr=fract(sin(dot(floor(u/p)+fract(time)*vec2(91.7,53.3),vec2(12.9898,78.233)))*43758.5453)-.5;c+=gr*.016*(.4+l)*fade;o0=vec4(clamp(c,0.,1.),1.);}`,this.fin);
  }
  dispose(){for(const k in this){const x=this[k];if(x&&(x.isWebGLRenderTarget||x.isMaterial||x.isTexture))x.dispose();}this.bloom.forEach(b=>b.dispose());}
  pass(m,target,clear=false){this.q.material=m;this.R.setRenderTarget(target);if(clear){this.R.setClearColor(0,0);this.R.clear(true,false,false);}this.R.render(this.s,this.cam);}
  finish(target=null){
    let src=this.acc,k=1;for(const b of this.bloom){this.mDown.uniforms.t.value=src.texture;this.mDown.uniforms.p.value.set(.5/b.width,.5/b.height);this.mDown.uniforms.k.value=k;this.pass(this.mDown,b);src=b;k=0;}
    for(let i=this.bloom.length-1;i>0;i--){const b=this.bloom[i];this.mUp.uniforms.t.value=b.texture;this.mUp.uniforms.p.value.set(1/b.width,1/b.height);this.pass(this.mUp,this.bloom[i-1]);}
    this.pass(this.mTone,this.ldr);this.pass(this.mTen,this.ten);
    this.mBlur.uniforms.t.value=this.ten.texture;this.dir.value.set(1,0);this.pass(this.mBlur,this.ten2);this.mBlur.uniforms.t.value=this.ten2.texture;this.dir.value.set(0,1);this.pass(this.mBlur,this.ten);
    this.pass(this.mKuw,this.paint);this.pass(this.mFin,target);
  }
}
