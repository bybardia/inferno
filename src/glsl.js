// Shared lighting: every solid surface in the film is lit by the same function.
export const COMMON=/*glsl*/`
precision highp float;precision highp int;precision highp sampler3D;precision highp sampler2D;
uniform sampler3D tN;uniform float uT;uniform vec3 uCam;uniform float uShadow;
uniform vec4 uAmb[9];uniform float uAmbY[9];uniform float uAmbK;
uniform vec4 uRing[7];uniform vec3 uRingC[7];
uniform vec4 uPt[8];uniform vec3 uPtC[8];
uniform vec4 uKey;uniform vec3 uKeyC;uniform mat4 uKeyM;uniform sampler2D tSh;
uniform vec4 uFill;uniform vec3 uFillC;uniform float uSky;
#define sat(x) clamp(x,0.,1.)
vec4 nz(vec3 p){return textureLod(tN,p/6.+.5/96.,0.);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float hash1(float n){return fract(sin(n*127.1)*43758.5453);}
vec4 ambAt(float y){vec4 c=uAmb[0];for(int i=1;i<9;i++)c=mix(c,uAmb[i],smoothstep(0.,1.,sat((uAmbY[i-1]-.5-y)/3.5)));return c;}
float keyShadow(vec3 P,vec3 N,float r0){
  vec4 q=uKeyM*vec4(P+N*.06,1.);if(q.w<=0.)return 0.;vec3 s=q.xyz/q.w;vec2 e=s.xy;float edge=sat((1.-max(abs(e.x),abs(e.y)))*8.);s=s*.5+.5;
  float sh=0.,z=s.z-.00035;for(int i=0;i<6;i++){float a=(float(i)+r0)*2.399963,r=sqrt((float(i)+.5)/6.)*2.6/2048.;sh+=step(z,textureLod(tSh,s.xy+vec2(cos(a),sin(a))*r,0.).r);}
  return sh/6.*edge;}
struct Surf{vec3 alb;vec3 N;float gloss;float ao;float wrap;vec3 emi;float sheen;};
vec3 shade(vec3 P,Surf s,float rnd){
  vec3 V=normalize(uCam-P),N=s.N,D=vec3(0.),S=vec3(0.);float pw=mix(6.,180.,s.gloss*s.gloss),ks=mix(.04,.9,s.gloss)*(pw+8.)/60.;
  vec3 up=ambAt(P.y+6.).rgb,dn=ambAt(P.y-11.).rgb;
  D+=mix(dn*.75,up,N.y*.5+.5)*uAmbK*(.35+.65*s.ao);
  D+=vec3(.42,.50,.56)*uSky*sat(N.y*.7+.3)*exp(min(P.y-4.,0.)/16.);
  float r=length(P.xz)+1e-3;vec3 er=vec3(P.x/r,0.,P.z/r);
  for(int i=0;i<7;i++){vec2 d=vec2(uRing[i].x-r,uRing[i].y-P.y);float d2=dot(d,d);vec3 L=(er*d.x+vec3(0.,d.y,0.))/sqrt(d2+1.);float a=1./(1.+d2/(uRing[i].z*uRing[i].z));
    D+=uRingC[i]*a*sat((dot(N,L)+s.wrap+.15)/(1.15+s.wrap));S+=uRingC[i]*a*pow(sat(dot(N,normalize(L+V))),pw)*.6;}
  for(int i=0;i<8;i++){vec3 L=uPt[i].xyz-P;float d2=dot(L,L);L*=inversesqrt(d2);float a=1./(1.+d2/(uPt[i].w*uPt[i].w));a*=a*2.;D+=uPtC[i]*a*sat((dot(N,L)+s.wrap)/(1.+s.wrap));S+=uPtC[i]*a*pow(sat(dot(N,normalize(L+V))),pw);}
  {vec3 L=uKey.xyz-P;float d2=dot(L,L);L*=inversesqrt(d2);float nl=(dot(N,L)+s.wrap*.6)/(1.+s.wrap*.6);if(nl>0.){float a=1./(1.+d2/(uKey.w*uKey.w));float sh=keyShadow(P,N,rnd);vec3 c=uKeyC*a*sh;D+=c*nl;S+=c*pow(sat(dot(N,normalize(L+V))),pw)*sat(nl*4.);}}
  {vec3 L=uFill.xyz-P;float d2=dot(L,L);L*=inversesqrt(d2);float a=1./(1.+d2/(uFill.w*uFill.w));D+=uFillC*a*sat(dot(N,L)*.75+.25);S+=uFillC*a*pow(sat(dot(N,normalize(L+V))),pw);}
  float fr=pow(1.-sat(dot(N,V)),4.);
  return s.alb*D*mix(1.,s.ao,.75)+S*ks*s.ao+s.sheen*fr*s.alb*(D*2.+up*.6)+s.emi;}
// three octaves of relief; octaves fade out when smaller than a pixel
float rockH(vec3 p,vec3 f){vec4 a=nz(p*vec3(.55,.80,.55)),b=nz(p*vec3(1.35,1.9,1.35)+3.7),c=nz(p*3.6+1.3),d=nz(p*9.);
  float rg=1.-abs(a.y*1.6);return a.x*.40+rg*rg*.16-.12+smoothstep(.0,.10,a.w)*.10-.08+f.x*(b.y*.21+(1.-abs(b.x*1.8))*.075)+f.y*(c.x*.095+c.w*.03)+f.z*d.x*.036;}
vec3 bumpRock(vec3 N,vec3 p,float amp,out float h){float px=length(fwidth(p));vec3 f=vec3(sat(1.4-px*1.5),sat(1.4-px*4.),sat(1.4-px*11.));float e=max(.018,px*.7);
  h=rockH(p,f);vec3 g=vec3(rockH(p+vec3(e,0,0),f),rockH(p+vec3(0,e,0),f),rockH(p+vec3(0,0,e),f))-h;g/=e;g-=N*dot(g,N);return normalize(N-g*amp);}
`;
export const FRAG_HEAD=COMMON+/*glsl*/`in vec3 vP;in vec3 vN;in vec4 vC;in float vAO;layout(location=0) out vec4 o0;`;
export const BASIC_VERT=/*glsl*/`
in vec4 aNrm,aCol;out vec3 vP,vN;out vec4 vC;out float vAO;
#ifdef UVS
in vec2 aUv;out vec2 vU;
#endif
#ifdef INST
in vec4 iTint;
#endif
#ifdef LOCAL
out vec3 vL;
#endif
#ifdef EXTRA
uniform float uT;
#endif
void main(){vec3 p=position,n=aNrm.xyz;vC=aCol;vAO=aNrm.w;
#ifdef LOCAL
vL=position;
#endif
#ifdef EXTRA
EXTRA
#endif
#ifdef INST
vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);n=mat3(modelMatrix)*mat3(instanceMatrix)*n;vC.rgb*=iTint.rgb;
#else
vec4 w=modelMatrix*vec4(p,1.);n=mat3(modelMatrix)*n;
#endif
vP=w.xyz;vN=n;
#ifdef UVS
vU=aUv;
#endif
gl_Position=projectionMatrix*viewMatrix*w;}`;
