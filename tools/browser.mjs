// Shared: bundle src, serve the project, open a GPU browser page.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import esbuild from 'esbuild';import puppeteer from 'puppeteer-core';
export const EDGE='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const MIME={'.html':'text/html','.js':'text/javascript','.woff2':'font/woff2','.m4a':'audio/mp4','.pack':'application/octet-stream'};
export async function bundle(entry,out){await esbuild.build({entryPoints:[entry],bundle:true,format:'esm',outfile:out,logLevel:'error'});}
// only answers this machine's own address (a web page cannot reach it under another name) and only with files inside the project
export async function serve(onPost){
  const root=path.resolve('.')+path.sep;
  const s=http.createServer((q,r)=>{if(q.headers.host!==`127.0.0.1:${s.address().port}`){r.statusCode=403;return r.end();}const u=new URL(q.url,'http://x');if(q.method==='POST'){const c=[];q.on('data',d=>c.push(d));q.on('end',async()=>{await onPost(u,Buffer.concat(c));r.end('ok');});return;}
    const f=path.resolve('.'+decodeURIComponent(u.pathname));if(!f.startsWith(root)){r.statusCode=403;return r.end();}fs.readFile(f,(e,b)=>{if(e){r.statusCode=404;return r.end();}r.setHeader('content-type',MIME[path.extname(f)]||'application/octet-stream');r.end(b);});});
  await new Promise(k=>s.listen(0,'127.0.0.1',k));return {url:`http://127.0.0.1:${s.address().port}`,close:()=>s.close()};
}
export async function open(url,w,h,log=console.log){
  const b=await puppeteer.launch({executablePath:EDGE,headless:true,protocolTimeout:600000,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu','--disable-gpu-watchdog',`--window-size=${w},${h}`,'--hide-scrollbars','--autoplay-policy=no-user-gesture-required']});
  const p=await b.newPage();await p.setViewport({width:w,height:h});p.on('console',m=>{const t=m.text();if(!/favicon|404|X3595|X3577|X4000/.test(t))log('[page]',t.slice(0,2500));});p.on('pageerror',e=>log('[error]',e.message));
  await p.goto(url);return {b,p};
}
