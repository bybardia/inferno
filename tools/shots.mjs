// node tools/shots.mjs <outdir> <w> <h> <subs> t1 t2 ...
import fs from 'node:fs';import {bundle,serve,open} from './browser.mjs';
const [out,w,h,subs,...ts]=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});await bundle('src/dev.js','dist/dev/dev.js');
const s=await serve((u,b)=>fs.writeFileSync(`${out}/f_${String(Math.round(u.searchParams.get('t')*100)).padStart(5,'0')}.jpg`,b));const {b,p}=await open(`${s.url}/tools/dev.html?w=${w}&h=${h}`,+w,+h);
try{await p.waitForFunction('window.ready',{timeout:50000});const ms=[];for(const t of ts)ms.push(Math.round(await p.evaluate((t,n)=>shot(t,{subs:n}),+t,+subs)));console.log('ms',ms.join(' '));}catch(e){console.log('FAIL',e.message);}finally{await b.close();s.close();}
