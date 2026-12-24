import {START} from './layout.js';
// Lettering of the 1300s: Lombardic capitals in gold and minium red. Verses are Longfellow's English of 1867 (public domain).
export const CIRCLES=[['I','Limbo','First Circle'],['II','Lust','Second Circle'],['III','Gluttony','Third Circle'],['IV','Greed','Fourth Circle'],['V','Wrath','Fifth Circle'],['VI','Heresy','Sixth Circle'],['VII','Violence','Seventh Circle'],['VIII','Fraud','Eighth Circle'],['IX','Treachery','Ninth Circle']];
const GOLD='#e9bf6a',BONE='#eadcc0',RED='#d23a24';
export const CAPS=[
  {a:.4,b:4.5,k:'verse',it:['Midway upon the journey of our life','I found myself within a forest dark'],y:.5},
  {a:5.6,b:10.8,k:'title'},
  {a:11.6,b:15.6,k:'verse',it:['All hope abandon, ye who enter in!'],y:.155},
  ...START.map((s,i)=>({a:s+(i?1.0:1.2),b:s+(i===8?6.2:i===7?5.9:5.5),k:'circle',i})),
  {a:89.2,b:96.4,k:'verse',it:['Thence we came forth','to rebehold the stars'],y:.36,x:.62},
];
export function drawCaption(c,cap){
  const x=c.getContext('2d'),W=c.width,H=c.height,u=H/1080;x.clearRect(0,0,W,H);x.textBaseline='alphabetic';
  const halo=(col,b)=>{x.shadowColor=col;x.shadowBlur=b*u;};
  const text=(s,px,py,font,fill,al='center',dir='ltr',sp=0)=>{x.font=font;x.textAlign=al;x.direction=dir;x.letterSpacing=sp*u+'px';x.fillStyle=fill;halo('rgba(0,0,0,.85)',16);x.fillText(s,px,py);x.fillText(s,px,py);halo('transparent',0);x.fillText(s,px,py);};
  if(cap.k==='verse'){let y=cap.y*H;const cx=W*(cap.x||.5);for(const l of cap.it){text(l,cx,y,`${54*u}px Almendra`,BONE,'center','ltr',.6);y+=66*u;}}
  if(cap.k==='title'){text('INFERNO',W/2,H*.215,`${168*u}px Uncial`,GOLD,'center','ltr',16);text('Dante Alighieri',W/2,H*.215+66*u,`${42*u}px Almendra`,BONE,'center','ltr',3);}
  if(cap.k==='circle'){const [n,it,sub]=CIRCLES[cap.i],X=104*u,Y=H-150*u;x.font=`${150*u}px Uncial`;x.letterSpacing='0px';const w=x.measureText(n).width;text(n,X,Y+34*u,`${150*u}px Uncial`,RED,'left');
    x.fillStyle='rgba(233,191,106,.75)';x.fillRect(X+w+26*u,Y-74*u,2*u,122*u);text(it,X+w+50*u,Y-8*u,`${96*u}px Almendra`,GOLD,'left','ltr',1);text(sub,X+w+53*u,Y+46*u,`${40*u}px Almendra`,BONE,'left','ltr',1);}
}
