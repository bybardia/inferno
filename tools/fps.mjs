// real playback speed of the page at several moments, automatic quality on
import path from 'node:path';import {pathToFileURL} from 'node:url';import {open} from './browser.mjs';
const {b,p}=await open(pathToFileURL(path.resolve('dist/inferno.html')).href,1920,1080);const wait=ms=>new Promise(r=>setTimeout(r,ms));
await p.waitForFunction('document.body.className.includes("ready")||document.body.className==="failed"',{timeout:50000});console.log(await p.evaluate(()=>({bench:Math.round(window.bench),level:player.level})));
await p.click('#go');await p.evaluate(()=>{window.fr=0;const f=()=>{fr++;requestAnimationFrame(f);};f();});
for(const t of [7,24,40,46,52,58,65,78,90]){await p.evaluate(t=>player.seek(t),t);await wait(1300);const a=await p.evaluate('[fr,performance.now()]');await wait(2200);const c=await p.evaluate('[fr,performance.now(),player.level]');console.log(`t=${t} ${((c[0]-a[0])/(c[1]-a[1])*1000).toFixed(1)} fps at ${c[2]}p`);}await b.close();
