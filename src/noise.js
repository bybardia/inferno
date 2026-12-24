// Tiling 3D noise volume. Same array feeds the GPU texture and CPU placement so both agree.
export const N=96; const P=6;
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}
export {mulberry};
export function makeNoise(){
  const rnd=mulberry(1321), G=new Float32Array(P*P*P*3), G2=new Float32Array(P*P*P*3), W=new Float32Array(P*P*P*3);
  for(let i=0;i<P*P*P;i++){for(const g of [G,G2]){const z=rnd()*2-1,a=rnd()*6.28318,r=Math.sqrt(1-z*z);g[i*3]=r*Math.cos(a);g[i*3+1]=r*Math.sin(a);g[i*3+2]=z;}
    W[i*3]=rnd();W[i*3+1]=rnd();W[i*3+2]=rnd();}
  const out=new Float32Array(N*N*N*4), id=(x,y,z)=>(((z%P+P)%P)*P+((y%P+P)%P))*P+((x%P+P)%P);
  const fade=t=>t*t*t*(t*(t*6-15)+10), L=(a,b,t)=>a+(b-a)*t;
  let o=0;
  for(let k=0;k<N;k++)for(let j=0;j<N;j++)for(let i=0;i<N;i++,o+=4){
    const x=i/N*P,y=j/N*P,z=k/N*P,X=x|0,Y=y|0,Z=z|0,fx=x-X,fy=y-Y,fz=z-Z,u=fade(fx),v=fade(fy),w=fade(fz);
    for(let q=0;q<2;q++){const g=q?G2:G,d=(a,b,c)=>{const n=id(X+a,Y+b,Z+c)*3;return g[n]*(fx-a)+g[n+1]*(fy-b)+g[n+2]*(fz-c);};
      out[o+q]=1.5*L(L(L(d(0,0,0),d(1,0,0),u),L(d(0,1,0),d(1,1,0),u),v),L(L(d(0,0,1),d(1,0,1),u),L(d(0,1,1),d(1,1,1),u),v),w);}
    let f1=9,f2=9;for(let c=-1;c<2;c++)for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const n=id(X+a,Y+b,Z+c)*3;
      const e=a+W[n]-fx,f=b+W[n+1]-fy,h=c+W[n+2]-fz,s=e*e+f*f+h*h;if(s<f1){f2=f1;f1=s;}else if(s<f2)f2=s;}
    out[o+2]=Math.sqrt(f1);out[o+3]=Math.sqrt(f2)-Math.sqrt(f1);
  }
  return out;
}
export function sampler(data){ // p in "noise cells"; channel c
  return (x,y,z,c=0)=>{x=x*N/P;y=y*N/P;z=z*N/P;const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),fx=x-X,fy=y-Y,fz=z-Z;
    const m=v=>((v%N)+N)%N,x0=m(X),x1=m(X+1),y0=m(Y)*N,y1=m(Y+1)*N,z0=m(Z)*N*N,z1=m(Z+1)*N*N,g=(a,b,e)=>data[(a+b+e)*4+c];
    const l=(a,b,t)=>a+(b-a)*t;
    return l(l(l(g(x0,y0,z0),g(x1,y0,z0),fx),l(g(x0,y1,z0),g(x1,y1,z0),fx),fy),l(l(g(x0,y0,z1),g(x1,y0,z1),fx),l(g(x0,y1,z1),g(x1,y1,z1),fx),fy),fz);};
}
