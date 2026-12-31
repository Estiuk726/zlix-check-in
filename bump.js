// Run "node bump.js" before every commit. It stamps both pages with a new version, so phones never keep old files.
const fs=require('fs'),c=require('crypto').createHash('sha1'),P=['index.html','guide.html'],H=P.map(p=>fs.readFileSync(p,'utf8'));
const files=new Set(H.flatMap(h=>[...h.matchAll(/(?:src|href)="([\w-]+\.(?:js|css))(?:\?v=\w+)?"/g)].map(m=>m[1])));
files.forEach(f=>c.update(fs.readFileSync(f)));H.forEach(h=>c.update(h.replace(/\?v=\w+/g,'').replace(/(name="version" content=")\w*/,'$1')));const v=c.digest('hex').slice(0,10);
P.forEach((p,i)=>fs.writeFileSync(p,H[i].replace(/((?:src|href)="[\w-]+\.(?:js|css))(?:\?v=\w+)?"/g,'$1?v='+v+'"').replace(/(name="version" content=")\w*/,'$1'+v)));console.log(v);
