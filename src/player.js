import {createFilm} from './film.js';import {START,T_END} from './layout.js';import {CIRCLES} from './captions.js';
// The live edition: the same film, drawn frame by frame on the viewer's own graphics card.
const $=s=>document.querySelector(s),bytes=id=>{const el=document.getElementById(id),s=atob(el.textContent.trim()),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);el.remove();return b;};
const cv=$('#film'),body=document.body,LV=[360,432,540,648,720,900,1080];
const STEP={sculpt:'Carving the figures',world:'Raising the nine circles',light:'Lighting the fires'},say=s=>new Promise(r=>{$('#say').textContent=(STEP[s]||s)+' …';requestAnimationFrame(()=>setTimeout(r,0));setTimeout(r,120);});
const fail=m=>{body.className='failed';$('#say').textContent=m;};
let film,ctx,buf,gain,src=null,playing=false,pos=0,base=0,level=2,auto=true,still=0,times=[],vol=1,settle=0;
const now=()=>playing?Math.min(T_END,pos+(ctx?ctx.currentTime:performance.now()/1000)-base):pos,clock=()=>ctx?ctx.currentTime:performance.now()/1000;
const setLevel=l=>{level=Math.max(0,Math.min(LV.length-1,l));const h=LV[level],o=Math.max(h,Math.min(1080,Math.round(cv.clientHeight*Math.min(2,devicePixelRatio)/2)*2||h)),w=x=>Math.round(x*16/9/2)*2;film.resize(w(h),h,w(o),o);times=[];settle=performance.now()+900;still=0;};
const sync=()=>{const gl=film.R.getContext(),b=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,b);};
function draw(t,hq){film.lite=!hq;film.crowd.lod=hq?1:1.8;film.render(t,hq?{subs:6}:{subs:1,steps:LV[level]>=900?14:18});}
function audio(on){if(src){try{src.stop();}catch{}src=null;}if(on&&ctx&&buf&&pos<T_END-.05){src=ctx.createBufferSource();src.buffer=buf;src.connect(gain);src.start(0,pos);}}
async function play(){if(playing||!film)return;if(ctx&&ctx.state!=='running')await Promise.race([ctx.resume(),new Promise(r=>setTimeout(r,400))]);if(ctx&&ctx.state!=='running')ctx=null;if(pos>=T_END-.1)pos=0;audio(true);base=clock();playing=true;times=[];settle=performance.now()+900;body.classList.remove('intro','ended');body.classList.add('playing');$('#pp').setAttribute('aria-label','Pause');wake();}
function pause(){if(!playing)return;pos=now();playing=false;audio(false);still=0;body.classList.remove('playing');$('#pp').setAttribute('aria-label','Play');}
function seek(t){pos=Math.max(0,Math.min(T_END,t));body.classList.remove('intro','ended');if(playing){audio(true);base=clock();}still=0;times=[];settle=performance.now()+600;wake();}
let hide;const wake=()=>{body.classList.add('awake');clearTimeout(hide);hide=setTimeout(()=>{if(playing&&!$('#bar').matches(':focus-within,:hover'))body.classList.remove('awake');},2600);};
let last=0;function loop(ts){requestAnimationFrame(loop);if(document.hidden)return;
  if(playing){const t=now();draw(t);if(last)times.push(ts-last);last=ts;
    if(auto&&ts>settle&&times.length>=24){const a=times.slice().sort((x,y)=>x-y),m=a[a.length>>1];times=[];if(m>46&&level>0)setLevel(level-1);else if(m<21&&level<LV.length-1&&!loop.cap){setLevel(level+1);loop.up=ts;}if(m>46&&loop.up&&ts-loop.up<9000)loop.cap=true;}
    if(t>=T_END){playing=false;pos=T_END;audio(false);body.classList.remove('playing');body.classList.add('ended','awake');}
    ui(t);}
  else{last=0;if(still===0)draw(body.classList.contains('intro')?8.2:pos,false);if(++still===14)draw(body.classList.contains('intro')?8.2:pos,true);ui(pos);}}
let shown=-1;function ui(t){if(Math.abs(t-shown)<.08)return;shown=t;$('#fill').style.transform=`scaleX(${t/T_END})`;const s=Math.floor(t);$('#time').textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;$('#track').setAttribute('aria-valuenow',s);let c=-1;START.forEach((a,i)=>{if(t>=a&&t<83.6)c=i;});document.querySelectorAll('#marks button').forEach((b,i)=>b.classList.toggle('on',i===c));}
async function boot(){
  try{const t=document.createElement('canvas').getContext('webgl2');if(!t||!t.getExtension('EXT_color_buffer_float'))return fail('This browser has no WebGL 2 support. The video, inferno.mp4, plays everywhere.');t.getExtension('WEBGL_lose_context')?.loseContext();
    await say('sculpt');await Promise.all([['Uncial','f1'],['Almendra','f2']].map(async([n,id])=>{const f=new FontFace(n,bytes(id).buffer);await f.load();document.fonts.add(f);}));
    const snd=bytes('snd');try{ctx=new (window.AudioContext||window.webkitAudioContext)();gain=ctx.createGain();gain.connect(ctx.destination);buf=await Promise.race([ctx.decodeAudioData(snd.buffer),new Promise((_,no)=>setTimeout(()=>no(new Error('sound timed out')),12000))]);}catch(e){ctx=null;}
    film=await createFilm(cv,960,540,{meshes:bytes('pack'),progress:say});cv.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();fail('The graphics card dropped the connection. Reload the page to start again.');});
    // pick a resolution this machine can hold at about 30 frames a second
    for(const t of [46,46,58]){draw(t);sync();}let ms=0;for(const t of [24.5,46.2,58.2,66]){const a=performance.now();draw(t);sync();ms+=(performance.now()-a)/4;}window.bench=ms;
    let l=0;const fit=Math.max(360,Math.min(1080,innerHeight*devicePixelRatio));LV.forEach((h,i)=>{if(ms*(.3+.7*(h/540)**2)<30&&h<=fit*1.15)l=i;});setLevel(l);
    body.className='intro ready';requestAnimationFrame(loop);$('#go').focus({preventScroll:true});
  }catch(e){console.error(e);fail('The scene could not be built: '+e.message);}
}
START.forEach((s,i)=>{const b=document.createElement('button'),c=CIRCLES[i];b.style.left=s/T_END*100+'%';b.textContent=c[0];b.title=`${c[2]}: ${c[1]}`;b.setAttribute('aria-label',b.title);b.onclick=()=>seek(s+.2);$('#marks').append(b);});
$('#go').onclick=()=>{pos=0;play();};$('#again').onclick=()=>{pos=0;play();};$('#pp').onclick=()=>playing?pause():play();cv.onclick=()=>{if(!body.classList.contains('intro'))playing?pause():play();};
const tr=$('#track'),at=e=>{const r=tr.getBoundingClientRect();seek((e.clientX-r.left)/r.width*T_END);};tr.onpointerdown=e=>{tr.setPointerCapture(e.pointerId);at(e);};tr.onpointermove=e=>{if(tr.hasPointerCapture(e.pointerId))at(e);};
$('#mute').onclick=()=>{vol=vol?0:1;if(gain)gain.gain.value=vol;body.classList.toggle('muted',!vol);$('#mute').setAttribute('aria-label',vol?'Mute':'Unmute');};
$('#q').onchange=e=>{const v=e.target.value;auto=v==='auto';loop.cap=false;if(!auto)setLevel(+v);};
$('#full').onclick=()=>{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.().catch(()=>{});};if(!document.fullscreenEnabled)$('#full').hidden=true;
addEventListener('keydown',e=>{if(!film||e.ctrlKey||e.metaKey||e.altKey||e.target.tagName==='SELECT')return;const k=e.key;if(k===' '||k==='k'){if(e.target.tagName==='BUTTON'&&k===' ')return;e.preventDefault();playing?pause():play();}else if(k==='ArrowRight')seek(now()+5);else if(k==='ArrowLeft')seek(now()-5);else if(k==='f')$('#full').click();else if(k==='m')$('#mute').click();else if(k>='1'&&k<='9')seek(START[k-1]+.2);else return;wake();});
addEventListener('pointermove',wake);let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>film&&!body.classList.contains('failed')&&setLevel(level),250);});window.player={seek,play,pause,now,setLevel,get level(){return LV[level];},get film(){return film;},set auto(v){auto=v;}};
boot();
