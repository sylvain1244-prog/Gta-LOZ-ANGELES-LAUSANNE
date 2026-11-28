import {readdirSync,readFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
const files=readdirSync('js').filter(x=>x.endsWith('.js')); let errors=0;
for(const file of files){const p='js/'+file;const r=spawnSync(process.execPath,['--check',p],{encoding:'utf8'});if(r.status!==0){console.error(r.stderr);errors++;}for(const m of readFileSync(p,'utf8').matchAll(/from\s+['"](\.\/[^'"]+)['"]/g)){if(!existsSync(resolve(dirname(p),m[1]))){console.error('Missing import',p,m[1]);errors++;}}}
console.log(`${files.length} modules vérifiés, ${errors} erreurs statiques`);process.exitCode=errors?1:0;
