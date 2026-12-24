// node tools/html.mjs -> dist/inferno.html : everything (code, sculptures, fonts, sound) in one file
import fs from 'node:fs';import esbuild from 'esbuild';
const r=await esbuild.build({entryPoints:['src/player.js'],bundle:true,format:'esm',minify:true,write:false,legalComments:'none',logLevel:'error',charset:'utf8'});
const b=f=>fs.readFileSync(f).toString('base64'),F='node_modules/@fontsource/',d=(id,f)=>`<script type="text/plain" id="${id}">${b(f)}</script>\n`;
const data=d('f1',F+'uncial-antiqua/files/uncial-antiqua-latin-400-normal.woff2')+d('f2',F+'almendra/files/almendra-latin-400-normal.woff2')+d('snd','assets/score.mp3')+d('pack','assets/meshes.pack');
// the page carries Three.js and two fonts, so it must carry their licenses too
const lic=[['Film code','LICENSE'],['Film, soundtrack and sculptures','LICENSE-MEDIA.md'],['Three.js','node_modules/three/LICENSE'],['Uncial Antiqua (font)',F+'uncial-antiqua/LICENSE'],['Almendra (font)',F+'almendra/LICENSE']].map(([n,f])=>`==== ${n} ====\n\n${fs.readFileSync(f,'utf8').trim()}\n`).join('\n');
const js=r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const out=fs.readFileSync('tools/player.html','utf8').replace('<!--DATA-->',()=>`<script type="text/plain" id="licenses">\n${lic}</script>\n`+data+`<script type="module">${js}</script>`);fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/inferno.html',out);console.log('dist/inferno.html',(out.length/1048576).toFixed(2)+' MiB, js',(js.length/1024).toFixed(0)+' KB');
