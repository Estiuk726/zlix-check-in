// Run "node bump.js" before every commit. It stamps the page with a new version, so phones never keep old files.
const fs=require('fs'),c=require('crypto').createHash('sha1');let h=fs.readFileSync('index.html','utf8');
const files=[...h.matchAll(/(?:src|href)="([\w-]+\.(?:js|css))(?:\?v=\w+)?"/g)].map(m=>m[1]);
files.forEach(f=>c.update(fs.readFileSync(f)));c.update(h.replace(/\?v=\w+/g,'').replace(/(name="version" content=")\w*/,'$1'));const v=c.digest('hex').slice(0,10);
h=h.replace(/((?:src|href)="[\w-]+\.(?:js|css))(?:\?v=\w+)?"/g,'$1?v='+v+'"').replace(/(name="version" content=")\w*/,'$1'+v);fs.writeFileSync('index.html',h);console.log(v);
