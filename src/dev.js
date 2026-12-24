import {createFilm} from './film.js';
const q=new URLSearchParams(location.search),W=+q.get('w')||1280,H=+q.get('h')||720,c=document.createElement('canvas');document.body.style.margin=0;document.body.append(c);
const F=(n,u,d)=>{const f=new FontFace(n,`url(${u})`,d);document.fonts.add(f);return f.load();},fs='/node_modules/@fontsource/';
await Promise.all([F('Uncial',fs+'uncial-antiqua/files/uncial-antiqua-latin-400-normal.woff2'),F('Almendra',fs+'almendra/files/almendra-latin-400-normal.woff2')]);
const t0=performance.now();window.film=await createFilm(c,W,H,{meshes:'/assets/meshes.pack',capture:true});
const gl=film.R.getContext(),x=gl.getExtension('WEBGL_debug_renderer_info');console.log('ready',Math.round(performance.now()-t0)+'ms',x&&gl.getParameter(x.UNMASKED_RENDERER_WEBGL),'figures',film.crowd.f.length);
window.shot=async(t,o)=>{const a=performance.now();film.render(t,o);const b=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,b);const ms=performance.now()-a;const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.95));await fetch('/shot?t='+t,{method:'POST',body:blob});return ms;};window.ready=true;
