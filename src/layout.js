import {makeNoise,sampler,mulberry} from './noise.js';
export const noiseData=makeNoise(); export const ns=sampler(noiseData); export const rand=mulberry;
export const DEG=Math.PI/180;
export const PERSON=1.25; // body is sculpted 1.8 tall -> 2.25 m souls
// The funnel. ro/ri = outer/inner radius of each terrace, y = floor height.
export const LV=[
  {ro:146,ri:132,y:0},{ro:131,ri:120,y:-9},{ro:119,ri:109,y:-18},{ro:108,ri:98,y:-27},{ro:97,ri:87,y:-36},
  {ro:86,ri:73,y:-44},{ro:72,ri:58,y:-53},{ro:57,ri:36,y:-62},{ro:35,ri:0,y:-80}];
export const VEST=13.5, STYX=-35.4, PHLEG=-53.15, ICE=-80;
export const DITCH=i=>57-2.1*i, DITCHY=i=>-62-.82*i; // Malebolge: ten pouches stepping down
const lerp=(a,b,t)=>a+(b-a)*t, cl=(x,a=0,b=1)=>x<a?a:x>b?b:x, ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x);};
export {lerp,cl,ss};
// base floor height at nominal radius r
export function floorBase(r){
  if(r>=147)return VEST;
  if(r<35)return ICE;
  for(let i=0;i<9;i++){const L=LV[i];if(r<=L.ro&&r>=L.ri){
    let y=L.y+1.1*Math.exp(-(L.ro-r)/1.1);
    if(i===4)y-=2.2*ss(L.ri+.2,L.ri+1.6,r)*ss(L.ro-.2,L.ro-1.8,r);
    if(i===6)y-=2.4*ss(65,66.2,r)*ss(71.9,70.8,r)-.35*ss(65.6,64.5,r);
    if(i===7){const k=cl(Math.floor((57-r)/2.1),0,9),f=(57-r)/2.1-k;y=DITCHY(k)-1.75*ss(.10,.30,f)*ss(1.0,.84,f);}
    return y;}}
  return -1e3;
}
export const levelAt=r=>{for(let i=0;i<9;i++)if(r<=LV[i].ro&&r>=LV[i].ri)return i;return -1;};
// irregularity of the rock: radial drift + floor relief. Used by the terrain mesh AND by everything standing on it.
export const drift=(th,y)=>y<-79?0:(1.9*ns(Math.sin(th)*1.7+3,y*.035,Math.cos(th)*1.7)+.7*ns(Math.sin(th)*6,y*.05+4,Math.cos(th)*6))*ss(-79,-70,y);
export const relief=(x,z)=>.42*ns(x*.16,2.5,z*.16)+.16*ns(x*.55,7.5,z*.55);
export function place(th,r,dy=0){ // -> [x,y,z] on the ground (nominal radius r)
  const yb=floorBase(r),R=r+drift(th,yb),x=R*Math.sin(th),z=R*Math.cos(th);
  return [x,yb+(yb<-79?0:relief(x,z))+dy,z];
}
export function water(th,r,y){const R=r+drift(th,y);return [R*Math.sin(th),y,R*Math.cos(th)];}

// ---- timing ---------------------------------------------------------------------------
export const T_END=98;
export const START=[15.5,22.2,28.7,35.2,41.7,48.2,54.7,62.2,69.0];
export const T_BLACK=83.6, T_STARS=85.0;
export const levelTime=t=>{ // continuous level index along the film
  if(t<START[0])return -1+cl((t-11)/4.5);let i=0;while(i<8&&t>=START[i+1])i++;const n=i<8?START[i+1]:200;return i+ss(n-1.6,n+.4,t)*(i<8?1:0);};

// ---- camera: [t, theta°, r, y,  lookTheta°, lookR, lookY, fov, roll°]
const K=[
  [0.0,   .25,154.5,19.6,  180, 40,-28.0, 47,0],
  [2.5,   .20,152.8,19.3,  180, 40,-28.0, 47,0],
  [7.0,   .05,149.0,18.7,  180, 40,-29.0, 48,0],
  [10.8,  -.3,145.6,18.3,  180, 38,-32.0, 50,0],
  [13.0,  0.2,140.5,19.2,  150, 60,-40.0, 54,2],
  [14.8,  3.4,135.2,15.0,   40,108,-14.0, 57,8],
  [16.6,  8.4,136.6,7.6,    22,135, 1.8, 54,5],
  [18.8, 14.6,138.6,4.4,    29,140, 2.8, 50,0],
  [20.8, 20.4,137.0,3.6,    36,138, 2.4, 50,-1],
  [22.2, 24.8,131.8,3.4,    38,125,-6.0, 54,4],
  [23.8, 30.2,126.4,-3.4,   42,125,-5.2, 56,6],
  [26.0, 38.0,125.4,-5.0,   50,126,-4.6, 54,-4],
  [28.2, 45.6,122.6,-4.4,   57,116,-13., 53,3],
  [29.7, 50.6,116.6,-10.4,  61,114,-15.6, 54,5],
  [32.0, 57.6,113.6,-14.4,  71,113.0,-15.0, 47,0],
  [34.2, 63.6,110.6,-13.6,  75.5,110.8,-16.4, 50,1],
  [36.2, 70.6,105.8,-19.6,  83,103,-24.2, 54,6],
  [38.4, 78.2,103.4,-23.3,  90,103.4,-24.6, 50,-1],
  [40.7, 86.0,100.6,-23.0,  98,95,-31.5, 51,2],
  [41.7, 89.6, 96.2,-24.6, 102,93,-32.8, 52.6,4.2],
  [42.6, 93.0, 94.6,-28.6, 106,91,-34.0, 54,6],
  [44.9,101.4, 92.6,-33.0, 114,88.5,-32.4, 50,0],
  [47.0,109.6, 90.2,-32.0, 122,82,-36.5, 51,1],
  [49.0,118.4, 83.2,-33.6, 131,79,-41.6, 54,5],
  [51.4,129.0, 79.6,-40.2, 142,79.6,-41.2, 49,-1],
  [53.6,138.8, 77.0,-40.0, 153,69,-49.0, 51,2],
  [54.6,144.4, 71.2,-41.4, 158.4,68.5,-50.6, 52.6,4],
  [55.7,150.2, 69.6,-46.4, 164.5,67.6,-52.0, 54,6],
  [57.8,161.5, 68.6,-50.4, 176,66.0,-51.6, 50,0],
  [60.0,173.0, 65.8,-47.6, 188,60.5,-52.2, 51,-2],
  [61.8,183.0, 60.4,-46.8, 199,51,-60.5, 53,3],
  [62.6,188.8, 56.4,-49.6, 206,50,-62.0, 54,4.4],
  [63.6,196.0, 54.4,-56.0, 214,49,-64.0, 55,6],
  [65.8,212.0, 51.0,-60.0, 232,46.5,-65.4, 51,-1],
  [67.9,227.0, 46.2,-61.8, 250,37,-70.5, 52,1],
  [69.8,242.0, 38.4,-64.6, 300,10,-76.0, 56,5],
  [71.8,257.0, 32.0,-73.6, 318,6,-75.0, 54,2],
  [74.2,276.0, 29.6,-78.0, 340,2,-71.8, 50,0],
  [76.8,297.0, 29.0,-78.1, 0,0,-69.6, 49,-1],
  [79.2,313.0, 25.0,-75.6, 0,0,-68.0, 48,0],
  [81.4,319.4, 18.2,-69.0, 0,0,-66.2, 47,0],
  [82.7,320.0, 14.6,-68.4, 0,0,-67.6, 48,0],
  [83.8,320.0, 10.6,-74.0, 320,3,-82., 52,0],
  [84.8,320.0,  8.0,-79.0, 320,3,-92., 54,0],
];
// The crowd was cast around the first draft of this path; casting keeps using it so nobody moves when the camera is refined.
const DRAFT={42.6:[42.6,93.0,95.0,-29.4,106,91,-34.0,54,6],55.7:[55.6,149.6,71.0,-46.6,164,68,-52.0,54,6],63.6:[63.6,196.0,55.2,-56.8,214,49,-64.0,55,6]};
const K0=K.filter(k=>![41.7,54.6,62.6].includes(k[0])).map(k=>DRAFT[k[0]]||k);
const toPath=K=>K.map(k=>{const c=k[1]*DEG,l=k[4]*DEG,dr=k[0]<14||k[0]>69?0:drift(c,k[3]),dl=k[0]<14||k[0]>69?0:drift(l,k[6]);
  return [k[0],(k[2]+dr)*Math.sin(c),k[3],(k[2]+dr)*Math.cos(c),(k[5]+dl)*Math.sin(l),k[6],(k[5]+dl)*Math.cos(l),k[7],k[8]*DEG];});
const P=toPath(K),P0=toPath(K0);
// closing shot: the same ledge, but now the poets look up
const Q=[[84.4,.3,16.9,148.6,-.9,18.4,120,46,0],[86.5,.3,16.9,148.2,-.9,18.8,120,46,0],[91,.1,16.7,147.2,-.8,22.6,120,47,0],[95,0,16.5,146.4,-.6,25.6,120,48,0],[99,0,16.4,146.0,-.5,26.6,120,48,0]];
function spline(A,t){let i=0;while(i<A.length-2&&t>A[i+1][0])i++;const a=A[Math.max(0,i-1)],b=A[i],c=A[i+1],d=A[Math.min(A.length-1,i+2)],h=c[0]-b[0],u=cl((t-b[0])/h),o=[];
  for(let k=1;k<b.length;k++){const m0=(c[k]-a[k])/(c[0]-a[0]||1),m1=(d[k]-b[k])/(d[0]-b[0]||1),u2=u*u,u3=u2*u;o.push((2*u3-3*u2+1)*b[k]+(u3-2*u2+u)*h*m0+(-2*u3+3*u2)*c[k]+(u3-u2)*h*m1);}return o;}
export const castPath=t=>cameraAt(t,P0);
export function cameraAt(t,path=P){const A=t>=T_STARS-.5?Q:path,o=new Array(8).fill(0);let W=0;for(let i=-4;i<=4;i++){const w=Math.exp(-i*i/7),s=spline(A,cl(t+i*.13,A[0][0],A[A.length-1][0]));W+=w;for(let k=0;k<8;k++)o[k]+=s[k]*w;}for(let k=0;k<8;k++)o[k]/=W;
  // breath of a hand-held viewpoint
  const b=.035;o[0]+=b*Math.sin(t*.9);o[1]+=b*Math.sin(t*1.27+1);o[7]+=.0035*Math.sin(t*.63);return o;}
