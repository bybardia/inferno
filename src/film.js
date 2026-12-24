import * as THREE from 'three';
import {loadMeshes} from './meshes.js';import {noiseData,cameraAt,T_END,T_BLACK,T_STARS,START,LV,DEG,ss,cl,lerp,drift} from './layout.js';import {N as NN} from './noise.js';
import {build} from './world.js';import {Crowd} from './crowd.js';import {Fx} from './fx.js';import {Post} from './post.js';import {CAPS,drawCaption} from './captions.js';
const v=x=>({value:x}),V3=THREE.Vector3;
// cinematographer's lamp: [t, theta, r, y, r,g,b, reach]
const KEY=[[0,3.2,120,25,2.6,1.75,1.05,34],[11,3.2,120,25,2.6,1.75,1.05,34],[14,16,130,12,2.4,1.9,1.4,24],
  [16.5,30,137,11,2.15,2.05,1.75,20],[21.5,38,136,9,2.1,2.0,1.75,20],[23.6,46,123,1.5,1.7,1.85,2.8,20],[27.6,58,123,0,1.6,1.7,2.6,20],[30,66,109.5,-9.8,2.1,1.9,1.25,18],[33.4,69,107.5,-10.8,2.15,1.95,1.35,18],
  [36.8,88,99,-19.5,3.3,2.1,.75,19],[40,98,99.5,-19,3.3,2.0,.70,19],[43.4,110,86,-26,2.3,.80,.30,16],[47,121,84,-27,2.3,.85,.32,16],[50,137,75,-34,2.1,1.25,.52,16],[53.4,150,74,-35,2.0,1.15,.48,16],
  [56.6,170,63,-44,1.75,.86,.44,16],[60.5,190,60,-44,1.6,.82,.38,15],[64,216,42,-52,2.1,1.45,.85,18],[68,238,38,-54,2.1,1.55,1.0,18],[71,300,20,-60,.95,1.35,2.1,32],[76,348,30,-58,1.15,1.5,2.2,32],[79.5,356,28,-57,1.45,1.65,2.1,30],[83.8,356,24,-58,1.0,1.4,2.2,30]];
const smooth=(A,t)=>{let i=0;while(i<A.length-2&&t>A[i+1][0])i++;const k=ss(A[i][0],A[i+1][0],t);return A[i].map((x,j)=>lerp(x,A[i+1][j],k));};
const win=(t,a,b,f=1.2)=>ss(a-f,a+f,t)*(1-ss(b-f,b+f,t));
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b);}return r;};

export async function createFilm(canvas,W,H,opt={}){
  const say=opt.progress||(()=>{});
  const R=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:!!opt.capture});R.setPixelRatio(1);R.setSize(W,H,false);R.autoClear=false;R.info.autoReset=false;
  const half=new Uint16Array(noiseData.length);for(let i=0;i<half.length;i++)half[i]=THREE.DataUtils.toHalfFloat(noiseData[i]);
  const nt=new THREE.Data3DTexture(half,NN,NN,NN);nt.format=THREE.RGBAFormat;nt.type=THREE.HalfFloatType;nt.wrapS=nt.wrapT=nt.wrapR=THREE.RepeatWrapping;nt.minFilter=nt.magFilter=THREE.LinearFilter;nt.unpackAlignment=1;nt.needsUpdate=true;
  const vec=(n,k)=>[...Array(n)].map(()=>k===4?new THREE.Vector4():new V3());
  const A=[[.114,.115,.110,.030],[.062,.062,.094,.017],[.062,.056,.034,.018],[.085,.054,.020,.010],[.046,.030,.040,.016],[.090,.046,.018,.010],[.052,.016,.016,.010],[.044,.036,.034,.010],[.018,.048,.100,.012]];
  const RING=[[80,-38,10,1.05,.31,.07],[68.5,-51.6,6,.62,.034,.018],[61,-48,6,.55,.15,.03],[47,-60,8,.26,.12,.055],[16,-76.5,21,.10,.30,.78],[103,-24,6,.34,.19,.048],[52,4,95,.26,.175,.10]];
  const SM=2048,sh=new THREE.WebGLRenderTarget(SM,SM,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthTexture:new THREE.DepthTexture(SM,SM,THREE.UnsignedIntType)});
  const U={tN:v(nt),uT:v(0),uCam:v(new V3()),uShadow:v(0),uAmb:v(A.map(a=>new THREE.Vector4(...a))),uAmbY:v(LV.map(l=>l.y)),uAmbK:v(1),uRing:v(RING.map(r=>new THREE.Vector4(r[0],r[1],r[2],0))),uRingC:v(vec(7,3)),uPt:v(vec(8,4)),uPtC:v(vec(8,3)),uKey:v(new THREE.Vector4()),uKeyC:v(new V3()),uKeyM:v(new THREE.Matrix4()),tSh:v(sh.depthTexture),uFill:v(new THREE.Vector4()),uFillC:v(new V3()),uSky:v(.22),uCV:v(new V3()),uSh:v(0),uPrev:v(new THREE.Matrix4())};
  say('sculpt');const M=await loadMeshes(opt.meshes);say('world');await new Promise(r=>setTimeout(r,20));
  const scene=new THREE.Scene(),glow=new THREE.Scene(),crowd=new Crowd(),fx=new Fx();scene.matrixWorldAutoUpdate=true;
  const world=build(U,M,crowd,fx);scene.add(world.group);const people=new THREE.Group();scene.add(people);crowd.build(U,M,people);
  let post=new Post(R,U,W,H);const FU={...U,tDepth:v(post.depth),uRes:v(new THREE.Vector2(W,H)),uNF:v(new THREE.Vector2(.12,460))};fx.build(FU,glow);
  const cam=new THREE.PerspectiveCamera(50,W/H,.12,460),kc=new THREE.PerspectiveCamera(96,1,.7,130);
  // captions
  const cc=document.createElement('canvas');cc.width=W;cc.height=H;const ct=new THREE.CanvasTexture(cc);ct.generateMipmaps=false;ct.minFilter=THREE.LinearFilter;ct.colorSpace=THREE.NoColorSpace;let cur=null;post.fin.cap.value=ct;
  const lights=world.lights,ev=[...world.group.children].filter(c=>c!==world.cliff);
  const tmp=new V3(),bias=new THREE.Matrix4();
  function setup(t,j){
    const stars=t>=T_STARS-.45;U.uT.value=t;const c=cameraAt(t);cam.position.set(c[0],c[1],c[2]);cam.up.set(0,1,0);cam.lookAt(c[3],c[4],c[5]);cam.rotateZ(c[7]);cam.fov=c[6];cam.updateProjectionMatrix();
    if(j){cam.projectionMatrix.elements[8]+=j[0]*2/W;cam.projectionMatrix.elements[9]+=j[1]*2/H;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();}cam.updateMatrixWorld();
    U.uCam.value.copy(cam.position);const dir=cam.getWorldDirection(tmp).toArray();
    const fl=k=>1+.16*Math.sin(t*7.3+k*2.1)*Math.sin(t*3.1+k)+.08*Math.sin(t*17+k*5);RING.forEach((r,i)=>U.uRingC.value[i].set(r[3],r[4],r[5]).multiplyScalar(stars?0:i===6?1-.72*ss(12,17,t):i===4?1:fl(i)));
    U.uAmb.value.forEach((a,i)=>stars?a.set(.020,.034,.070,.0):a.set(A[i][0]*.62,A[i][1]*.62,A[i][2]*.62,A[i][3]*.8));
    // eight nearest fires, fading in and out by distance
    const e=[cam.position.x+dir[0]*7,cam.position.y+dir[1]*4,cam.position.z+dir[2]*7],near=[];for(const l of lights){const d=(l.p.x-e[0])**2+((l.p.y-e[1])*1.3)**2+(l.p.z-e[2])**2;if(d<1600)near.push([Math.sqrt(d),l]);}near.sort((a,b)=>a[0]-b[0]);const lim=near.length>8?near[8][0]:40;
    for(let i=0;i<8;i++){const P=U.uPt.value[i],C=U.uPtC.value[i];if(i<near.length&&!stars){const [d,l]=near[i],w=ss(lim,lim*.62,d)*(1+l.f*(.6*Math.sin(t*9.1+l.s)*Math.sin(t*4.3+l.s*2)+.4*Math.sin(t*21+l.s)));P.set(l.p.x,l.p.y,l.p.z,l.d);C.set(...l.c).multiplyScalar(1.05*Math.max(0,w));}else{P.set(0,999,0,1);C.set(0,0,0);}}
    // key + shadow camera
    const k=smooth(KEY,t),th=k[1]*DEG;let kp=[k[2]*Math.sin(th),k[3],k[2]*Math.cos(th)],kcx=[k[4],k[5],k[6]],reach=k[7],aim=[lerp(c[0],c[3],.45),lerp(c[1],c[4],.45)-1.0,lerp(c[2],c[5],.45)];
    if(t<13){const w=ss(10,13,t);aim=[lerp(-2.6,aim[0],w),lerp(15.6,aim[1],w),lerp(139.5,aim[2],w)];}
    if(t>29.5&&t<37){const w=ss(29.5,31.5,t)*(1-ss(34.8,36.8,t)),q=70*DEG;aim=[lerp(aim[0],113*Math.sin(q),w),lerp(aim[1],-17.5,w),lerp(aim[2],113*Math.cos(q),w)];}
    if(t>69&&!stars){const w=ss(69,72,t);aim=[lerp(aim[0],0,w),lerp(aim[1],-73,w),lerp(aim[2],0,w)];}
    if(stars){kp=[10,20.5,112];kcx=[1.15,.95,.78];reach=30;aim=[-2.6,15.8,139.5];}
    const f2=1+.05*Math.sin(t*8.7)*Math.sin(t*3.9);U.uKey.value.set(...kp,reach);U.uKeyC.value.set(...kcx).multiplyScalar((stars?1:1.15*f2)*1);kc.position.set(...kp);kc.lookAt(...aim);kc.updateMatrixWorld();U.uKeyM.value.multiplyMatrices(kc.projectionMatrix,kc.matrixWorldInverse);
    const li=cl(t<START[0]?0:START.filter(s=>s<=t+.3).length-1,0,8),a=A[li];U.uFill.value.set(c[0]-dir[2]*-2.5,c[1]+3.2,c[2]+dir[0]*-2.5,16);const g=stars?[.05,.08,.16]:t<13?[.34,.30,.27]:[a[0]*2.2+.07,a[1]*2.2+.06,a[2]*2.2+.055];U.uFillC.value.set(...g);
    U.uSky.value=stars?.05:.20;post.stars.value=stars?cl((t-T_STARS+.4)/6.5,.001,1):0;{const q=CAPS[CAPS.length-1];post.capA.value=Math.min(ss(q.a-.8,q.a+.4,t),1-ss(q.b-.9,q.b+.3,t));}post.density.value=stars?0:.55+.45*ss(12.5,17,t);
    for(const m of ev)m.visible=!stars;people.visible=!stars;world.cliff.visible=stars||t<16;glow.visible=!stars;
    if(!stars){crowd.update(t,[c[0],c[1],c[2]],dir);
      fx.set({wind:win(t,21.8,29.6),dust:win(t,22.3,28.6),rain:win(t,28.9,35.2,.8),hail:win(t,29.2,35,.8),embers:Math.max(.25*win(t,4,15),win(t,41.5,62.5),.55*win(t,62.5,70)),flakes:win(t,55.6,63,1),ash:Math.max(win(t,3,22),.7*win(t,34,42)),snow:win(t,69.8,90)});}
    post.exp.value=1.32*(t<16?1.10:1)*(t>70&&!stars?1.05:1)*(stars?1.1:1);
    post.inv.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse);
  }
  let nth=0,shT=-9;const shM=new THREE.Matrix4();
  function sub(t,j,w,first){
    setup(t,j);
    // live playback refreshes the shadow map every other frame; the film itself always does
    if(film.lite&&(nth++&1)&&Math.abs(t-shT)<.2)U.uKeyM.value.copy(shM);
    else{U.uShadow.value=1;R.setRenderTarget(sh);R.setClearColor(0,0);R.clear();U.tSh.value=null;crowd.far(false);R.render(scene,kc);crowd.far(true);U.tSh.value=sh.depthTexture;U.uShadow.value=0;shM.copy(U.uKeyM.value);shT=t;}
    
    R.setRenderTarget(post.scene);R.clear();R.render(scene,cam);post.pass(post.mVol,post.vol);post.pass(post.mComp,post.comp);
    if(glow.visible){R.setRenderTarget(post.comp);R.render(glow,cam);}
    post.weight.value=w;post.pass(post.mAcc,post.acc,first);
  }
  // change the working resolution without rebuilding the world
  function resize(w,h,ow=w,oh=h){if(w===W&&h===H&&cc.width===ow)return;const old=post;W=w;H=h;R.setSize(ow,oh,false);post=new Post(R,U,W,H);FU.tDepth.value=post.depth;FU.uRes.value.set(W,H);cc.width=ow;cc.height=oh;ct.dispose();cur=null;post.fin.cap.value=ct;cam.aspect=W/H;film.post=post;old.dispose();}
  const film={R,U,post,world,crowd,T_END,cam,resize,size:()=>[W,H],lite:false,
    render(t,{subs=1,shutter=1/90,steps}={}){t=cl(t,0,T_END);
      if(t<T_BLACK+1.0&&t+shutter>T_STARS-.45)subs=Math.max(1,subs);
      post.steps.value=steps||(subs>=4?14:subs>1?22:30);const c0=cameraAt(cl(t-.01,0,T_END)),c1=cameraAt(cl(t+.01,0,T_END));U.uCV.value.set((c1[0]-c0[0])/.02,(c1[1]-c0[1])/.02,(c1[2]-c0[2])/.02);U.uSh.value=subs>1?shutter/subs:0;
      {const f=x=>{const c=cameraAt(cl(x,0,T_END));cam.position.set(c[0],c[1],c[2]);cam.up.set(0,1,0);cam.lookAt(c[3],c[4],c[5]);cam.rotateZ(c[7]);cam.updateMatrixWorld();return cam.matrixWorld.clone();},b=f(t),a=f(t-shutter/subs);U.uPrev.value.copy(b).multiply(a.invert());}
      for(let i=0;i<subs;i++){const j=subs>1?[halton(i+1,2)-.5,halton(i+1,3)-.5]:null;sub(Math.min(T_END,t+(subs>1?(i+.5)/subs-.5:0)*shutter),j,1/subs,i===0);}
      const cp=opt.captions===false?null:CAPS.find(c=>t>=c.a&&t<=c.b);const F=post.fin;if(cp){if(cp!==cur){drawCaption(cc,cp);ct.needsUpdate=true;cur=cp;}const q=(t-cp.a)/(cp.b-cp.a);F.ca.value=Math.min(ss(cp.a,cp.a+1.1,t),1-ss(cp.b-.9,cp.b,t));F.cs.value=q;}else F.ca.value=0;
      F.time.value=t;F.fade.value=ss(3.0,6.0,t)*(1-ss(T_BLACK-.2,T_BLACK+.75,t)+ss(T_STARS,T_STARS+2.6,t))*(1-ss(T_END-1.8,T_END-.2,t));F.vig.value=1;
      post.finish(null);R.info.reset();}
  };
  say('light');await R.compileAsync(scene,cam).catch(()=>{});return film;
}
