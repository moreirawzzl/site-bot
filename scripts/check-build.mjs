import {readdir,readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
const roots=['.','scripts','test','api'];
for(const root of roots){for(const file of await readdir(root)){if(!/\.(?:mjs|js)$/.test(file))continue;const path=root+'/'+file;const check=spawnSync(process.execPath,['--check',path],{stdio:'inherit'});if(check.status!==0)process.exit(check.status||1);}}
for(const file of ['catalog.json','game-bank.json','termo-palavras.json'])JSON.parse(await readFile(file,'utf8'));
console.log('Build checks passed: JavaScript syntax and JSON assets.');

import {mkdir,copyFile,cp,rm} from 'node:fs/promises';
await mkdir('public',{recursive:true});
for(const name of ['admin.html','partner-admin.html','cliente.html','admin.js','partner-admin.js','ops.html','ops.js'])await rm('public/'+name,{force:true});
for(const file of ['privacy.html','privacy.css','privacy.js','index.html','profile.html','profile.js','profile.css','converse.html','styles.css','converse.css','script.js','converse.js','theme.js','interactions.js','interactions.css','feedback.js','entry.js','catalog.json','admin.css','demo-cliente.html','cliente.js','cliente.css','partner.html','partner.js','partner.css'])await copyFile(file,'public/'+file);
await cp('assets','public/assets',{recursive:true});
console.log('Public output generated.');

await copyFile('paneleiro-connect.mjs','public/assets/paneleiro-connect.mjs');

/* Version local JS/CSS references from their real build bytes, not a manual release number. */
import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
const versions = new Map();
for (const file of await readdir('public')) {
  if (!/\.(?:js|css)$/.test(file)) continue;
  versions.set(file, createHash('sha256').update(await readFile('public/'+file)).digest('hex').slice(0,16));
}
for (const page of await readdir('public')) {
  if (!page.endsWith('.html')) continue;
  const path = 'public/'+page;
  const html = await readFile(path,'utf8');
  const versioned = html.replace(/\b(src|href)=(["'])(\/?)([\w.-]+\.(?:js|css))(?:\?v=[\w.-]+)?\2/g,
    (match, attr, quote, slash, file) => versions.has(file)
      ? attr+'='+quote+slash+file+'?v='+versions.get(file)+quote : match);
  await writeFile(path,versioned);
}
console.log('Public JavaScript and CSS references versioned by content.');
