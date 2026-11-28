import {readdir,readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
const roots=['.','scripts','test'];
for(const root of roots){for(const file of await readdir(root)){if(!/\.(?:mjs|js)$/.test(file))continue;const path=root+'/'+file;const check=spawnSync(process.execPath,['--check',path],{stdio:'inherit'});if(check.status!==0)process.exit(check.status||1);}}
for(const file of ['catalog.json','game-bank.json','termo-palavras.json'])JSON.parse(await readFile(file,'utf8'));
console.log('Build checks passed: JavaScript syntax and JSON assets.');
