// node tools/final.mjs <segdir> [workers] - renders the whole film in 14 s segments (skips finished ones)
import fs from 'node:fs';import {spawn} from 'node:child_process';import {bundle} from './browser.mjs';
const [dir,n='2',subs='6']=process.argv.slice(2);fs.mkdirSync(dir,{recursive:true});await bundle('src/dev.js','dist/dev/dev.js');
const q=[];for(let a=0;a<98;a+=14)q.push([a,a+14]);const t0=Date.now();
const run=async()=>{while(q.length){const [a,b]=q.shift(),f=`${dir}/s${String(a).padStart(2,'0')}.mp4`;if(fs.existsSync(f)){console.log('skip',f);continue;}
  const c=await new Promise(r=>spawn(process.execPath,['tools/render.mjs',f.replace('.mp4','.tmp.mp4'),'1920','1080','30',subs,a,b,'13'],{stdio:['ignore','ignore','inherit'],env:{...process.env,NOBUNDLE:'1'}}).on('close',r));
  if(c===0)fs.renameSync(f.replace('.mp4','.tmp.mp4'),f);console.log(c===0?'done':'FAILED '+c,f,((Date.now()-t0)/1000).toFixed(0)+'s');}};
await Promise.all([...Array(+n)].map(run));
