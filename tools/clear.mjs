// checks that the camera never enters the rock: prints every stretch with less than 0.5 of headroom over the terrace below
import {cameraAt,floorBase,drift,relief,LV} from '../src/layout.js';
const head=t=>{const c=cameraAt(t),R=Math.hypot(c[0],c[2]),th=Math.atan2(c[0],c[2]);let m=1e9;
  for(const dr of [-.35,0,.35]){let r=R+dr;for(let k=0;k<4;k++)r=R+dr-drift(th,c[1]);let y=floorBase(r);if(y<-900)y=floorBase(r+1.1);m=Math.min(m,c[1]-y-(y<-79?0:relief(c[0],c[2])));}return [m,R,c[1]];};
let run=null;const out=[];for(let t=14;t<83.5;t+=.02){const [h,r,y]=head(t);if(h<.5){if(!run)run={a:t,m:h};run.b=t;if(h<run.m){run.m=h;run.r=r;run.y=y;run.at=t;}}else if(run){out.push(run);run=null;}}if(run)out.push(run);
for(const o of out)console.log(`t ${o.a.toFixed(2)}-${o.b.toFixed(2)}  headroom ${o.m.toFixed(2)} at t=${(o.at||o.a).toFixed(2)} r=${(o.r||0).toFixed(1)} y=${(o.y||0).toFixed(1)}`);console.log(out.length?'':'clear');
