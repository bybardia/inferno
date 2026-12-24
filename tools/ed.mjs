import fs from 'node:fs';
export const ed=(f,L)=>{let s=fs.readFileSync(f,'utf8');for(const [a,b] of L){if(!s.includes(a)){console.error(f+' MISSING: '+a.slice(0,90));process.exitCode=1;continue;}s=s.split(a).join(b);}fs.writeFileSync(f,s);};
