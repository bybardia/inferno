// node tools/render.mjs <out.mp4> <w> <h> <fps> <subs> <from> <to> [crf]
import {spawn} from 'node:child_process';import {bundle,serve,open} from './browser.mjs';
const [out,w,h,fps,subs,from,to,crf='16']=process.argv.slice(2);if(!process.env.NOBUNDLE)await bundle('src/dev.js','dist/dev/dev.js');
const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate',fps,'-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','medium','-crf',crf,'-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',out],{stdio:['pipe','inherit','inherit']});
const s=await serve((u,b)=>new Promise(r=>ff.stdin.write(b,r)));const {b,p}=await open(`${s.url}/tools/dev.html?w=${w}&h=${h}`,+w,+h);const t0=Date.now();
await p.waitForFunction('window.ready',{timeout:60000});const a=Math.round(from*fps),z=Math.round(to*fps);
for(let i=a;i<z;i+=20){await p.evaluate(async(i,n,f,s)=>{for(let k=i;k<n;k++){const t=k/f;await shot(t,{subs:t>35.1&&t<36.3?s*2:t>84.6?Math.min(s,4):s});}},i,Math.min(z,i+20),+fps,+subs);if((i-a)%200===0)console.log(`${i-a}/${z-a} ${((Date.now()-t0)/1000).toFixed(0)}s`);}
await b.close();s.close();ff.stdin.end();await new Promise(r=>ff.on('close',r));console.log('written',out,((Date.now()-t0)/1000).toFixed(0)+'s');
