import fs from 'node:fs';import zlib from 'node:zlib';
const d='assets/meshes',fs_=fs.readdirSync(d).filter(f=>f.endsWith('.bin'));const u=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b;};
const parts=[u(fs_.length)];for(const f of fs_){const n=Buffer.from(f.slice(0,-4)),b=fs.readFileSync(`${d}/${f}`);parts.push(u(n.length),n,u(b.length),b);}
const z=zlib.gzipSync(Buffer.concat(parts),{level:6});fs.writeFileSync('assets/meshes.pack',z);console.log('pack',(z.length/1e6).toFixed(2)+' MB');
