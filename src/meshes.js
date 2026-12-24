import * as THREE from 'three';
// All sculpted meshes travel as one gzip pack: [u32 count] then per file [u32 nameLen][name][u32 size][bytes]
export async function loadMeshes(src){
  const body = typeof src==='string' ? (await fetch(src)).body : new Blob([src]).stream();
  const raw = await new Response(body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const dv=new DataView(raw), out={}; let o=4; const n=dv.getUint32(0,true);
  for(let i=0;i<n;i++){const nl=dv.getUint32(o,true);o+=4;const name=new TextDecoder().decode(new Uint8Array(raw,o,nl));o+=nl;const sz=dv.getUint32(o,true);o+=4;out[name]=parse(raw.slice(o,o+sz));o+=sz;}
  return out;
}
function parse(b){
  const d=new DataView(b),n=d.getUint32(0,true),ni=d.getUint32(4,true),skin=d.getUint32(8,true),small=d.getUint32(12,true),f=[...Array(6)].map((_,i)=>d.getFloat32(16+i*4,true));
  let o=64;const g=new THREE.BufferGeometry(),lo=f.slice(0,3),hi=f.slice(3);
  const q=new Uint16Array(b,o,n*4),p=new Float32Array(n*3);o+=n*8;for(let i=0;i<n;i++)for(let a=0;a<3;a++)p[i*3+a]=lo[a]+q[i*4+a]/65535*(hi[a]-lo[a]);
  g.setAttribute('position',new THREE.BufferAttribute(p,3));
  g.setAttribute('aNrm',new THREE.BufferAttribute(new Int8Array(b,o,n*4),4,true));o+=n*4; // xyz normal, w = baked AO
  g.setAttribute('aCol',new THREE.BufferAttribute(new Uint8Array(b,o,n*4),4,true));o+=n*4; // rgb, a = gloss (1 = glowing)
  if(skin){g.setAttribute('aBi',new THREE.BufferAttribute(new Uint8Array(b,o,n*4),4,false));o+=n*4;g.setAttribute('aBw',new THREE.BufferAttribute(new Uint8Array(b,o,n*4),4,true));o+=n*4;}
  g.setIndex(new THREE.BufferAttribute(small?new Uint16Array(b,o,ni):new Uint32Array(b.slice(o,o+ni*4)),1));
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);
  return g;
}
