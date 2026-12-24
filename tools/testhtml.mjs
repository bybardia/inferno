// opens dist/inferno.html straight from disk, clicks through it like a viewer would
import path from 'node:path';import {pathToFileURL} from 'node:url';import {open} from './browser.mjs';
const [out,w='1280',h='720']=process.argv.slice(2),t0=Date.now(),el=()=>((Date.now()-t0)/1000).toFixed(1)+'s';
const {b,p}=await open(pathToFileURL(path.resolve('dist/inferno.html')).href,+w,+h);const wait=ms=>new Promise(r=>setTimeout(r,ms)),st=()=>p.evaluate(()=>({cls:document.body.className,t:+player.now().toFixed(2),level:player.level,time:document.querySelector('#time').textContent}));
await p.waitForFunction('document.body.className.includes("ready")||document.body.className==="failed"',{timeout:50000});console.log('loaded',el(),await p.evaluate(()=>({cls:document.body.className,say:document.querySelector('#say').textContent,bench:window.bench,level:player.level,overflow:document.documentElement.scrollWidth>innerWidth})));
await wait(2600);await p.screenshot({path:`${out}/1-intro.png`});
await p.click('#go');await wait(3000);const a=await st();await wait(1000);const c=await st();console.log('play',JSON.stringify(a),JSON.stringify(c));
await p.keyboard.press('6');await wait(1800);await p.mouse.move(600,400);await wait(400);await p.screenshot({path:`${out}/2-play.png`});console.log('key 6',JSON.stringify(await st()));
await p.evaluate(()=>{window.fr=0;const f=()=>{fr++;requestAnimationFrame(f);};f();});await wait(3000);console.log('fps',(await p.evaluate('fr/3')).toFixed(1),JSON.stringify(await st()));
const wk=()=>p.mouse.move(500+Math.random()*200,300).then(()=>wait(500));await wk();await p.click('#pp');await wait(2500);const d=await st();await p.screenshot({path:`${out}/3-pause.png`});await wait(500);console.log('pause',JSON.stringify(d),JSON.stringify(await st()));
await wk();await p.click('#marks button:nth-child(9)');await wait(1500);console.log('chapter IX',JSON.stringify(await st()));await wk();await p.select('#q','2');await p.click('#mute');await wait(600);console.log('540 + mute',JSON.stringify(await st()));
await p.evaluate(()=>{player.seek(96.6);player.play();});await wait(2600);await p.screenshot({path:`${out}/4-end.png`});console.log('end',JSON.stringify(await st()));
await p.click('#again');await wait(1200);console.log('again',JSON.stringify(await st()));await b.close();console.log('total',el());
