import * as THREE from 'three';import {loadMeshes} from './meshes.js';import {CLIPS,CLIP_NAMES,solve} from './skeleton.js';
const R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(innerWidth,innerHeight);document.body.style.margin=0;document.body.append(R.domElement);
const M=await loadMeshes('/assets/meshes.pack');
const mat=sk=>new THREE.ShaderMaterial({defines:sk?{SK:1}:{},uniforms:{B:{value:null}},side:THREE.FrontSide,vertexShader:`attribute vec4 aNrm,aCol;varying vec3 n,vp;varying vec4 c;varying float ao;
#ifdef SK
attribute vec4 aBi,aBw;uniform mat4 B[16];
#endif
void main(){vec4 p=vec4(position,1.);n=aNrm.xyz;ao=aNrm.w;c=aCol;
#ifdef SK
mat4 m=B[int(aBi.x+.5)]*aBw.x+B[int(aBi.y+.5)]*aBw.y+B[int(aBi.z+.5)]*aBw.z+B[int(aBi.w+.5)]*aBw.w;p=m*p;n=mat3(m)*n;
#endif
n=mat3(modelMatrix)*n;vec4 w=viewMatrix*modelMatrix*p;vp=(modelMatrix*p).xyz;gl_Position=projectionMatrix*w;}`,
fragmentShader:`varying vec3 n,vp;varying vec4 c;varying float ao;void main(){vec3 N=normalize(n);float l=max(dot(N,normalize(vec3(.7,.6,.5))),0.)*1.1,r=max(dot(N,normalize(vec3(-.8,.1,-.3))),0.);vec3 a=pow(c.rgb,vec3(1.6));gl_FragColor=vec4(pow(a*(l*vec3(1.2,1.,.8)+r*vec3(.25,.35,.6)+.12)*ao,vec3(.4545)),1.);}`});
window.show=(items,cam)=>{const s=new THREE.Scene();s.background=new THREE.Color(0x202024);const n=items.length,cols=cam.cols||n,W=cam.w,Hh=cam.h;
  items.forEach((it,i)=>{const sk=!!it.clip,m=new THREE.Mesh(M[it.m],mat(sk));m.frustumCulled=false;m.position.set((i%cols-(cols-1)/2)*W,-Math.floor(i/cols)*Hh,0);m.rotation.y=it.ry||0;if(sk){m.material.uniforms.B.value=solve(CLIPS[it.clip](it.t||0)).map(({R:r,t})=>new THREE.Matrix4().set(r[0],r[1],r[2],t[0],r[3],r[4],r[5],t[1],r[6],r[7],r[8],t[2],0,0,0,1));}s.add(m);});
  const rows=Math.ceil(n/cols),a=innerWidth/innerHeight,vh=Math.max(rows*Hh,cols*W/a)*1.04,c=new THREE.OrthographicCamera(-vh*a/2,vh*a/2,vh/2,-vh/2,-200,200),cy=cam.y-(rows-1)*Hh/2;c.position.set(0,cy+ (cam.up||.15)*10,10);c.lookAt(0,cy,0);R.render(s,c);};
window.CLIP_NAMES=CLIP_NAMES;window.ready=true;
