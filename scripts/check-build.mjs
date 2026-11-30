import {readdir,readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
const roots=['.','scripts','test','api'];
for(const root of roots){for(const file of await readdir(root)){if(!/\.(?:mjs|js)$/.test(file))continue;const path=root+'/'+file;const check=spawnSync(process.execPath,['--check',path],{stdio:'inherit'});if(check.status!==0)process.exit(check.status||1);}}
for(const file of ['catalog.json','game-bank.json','termo-palavras.json'])JSON.parse(await readFile(file,'utf8'));
console.log('Build checks passed: JavaScript syntax and JSON assets.');

import {mkdir,copyFile,cp,rm} from 'node:fs/promises';
await mkdir('public',{recursive:true});
for(const name of ['admin.html'])await rm('public/'+name,{force:true});
for(const file of ['index.html','converse.html','styles.css','converse.css','script.js','converse.js','theme.js','catalog.json','admin.js','admin.css','cliente.html','demo-cliente.html','cliente.js','cliente.css','partner.html','partner.js','partner.css','partner-admin.html','partner-admin.js'])await copyFile(file,'public/'+file);
await cp('assets','public/assets',{recursive:true});
console.log('Public output generated.');

await copyFile('paneleiro-connect.mjs','public/assets/paneleiro-connect.mjs');
