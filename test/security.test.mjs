import test from 'node:test';import assert from 'node:assert/strict';import {adminRoutes} from '../admin-api.mjs';
const origin='https://example.test';const jid='123456@g.us';const u={id:'client-a',email:'a@example.test',google_sub:'ga',verified_at:new Date()};let writes=0;
const db={query:async(sql,args)=>{if(sql.startsWith('UPDATE')){writes++;assert.match(sql,/WHERE jid=\$1 AND present AND \(\$[45]::boolean OR \(client_email=\$2 AND/);assert.equal(args[1],u.email);assert.equal(args.at(-1),false);const rowCount=args[0]===jid?1:0;return {rowCount,rows:rowCount?[{jid,settings_revision:1}]:[]};}return {rows:[],rowCount:0};}};
async function call({path='/api/client/settings',method='POST',account=u,headers={origin},input={jid,paused:false,disabled:[]}}={}){let result;await adminRoutes({req:{method,headers},path,reply:(status,data)=>{result={status,data}},db,user:async()=>account,body:async()=>input,origin,rate:async()=>{}});return result;}
test('authorization, origin and isolation',async()=>{for(const account of [null,{...u,verified_at:null},{...u,google_sub:null}])assert.equal((await call({account})).status,403);assert.equal((await call({headers:{origin:'https://other.test'}})).status,403);assert.equal((await call({path:'/api/admin/control'})).status,403);assert.equal((await call({path:'/api/bridge/poll',headers:{}})).status,401);assert.equal((await call({input:{jid:'999@g.us',paused:false,disabled:[]}})).status,403);assert.equal((await call()).status,200);});
test('100,000 deterministic invalid payload variations, offline',async()=>{const before=writes;for(let i=0;i<100000;i++){const input=i%4===0?{jid:'invalid-'+i,paused:false,disabled:[]}:i%4===1?{jid,paused:i,disabled:[]}:i%4===2?{jid,paused:false,disabled:['not-a-command-'+i]}:{jid,paused:false,disabled:Array(1000).fill('ping')};assert.equal((await call({input})).status,400);}assert.equal(writes,before);});

test('reject unexpected fields and mixed update types before database write',async()=>{
 const before=writes;
 const base={jid,paused:false,disabled:[]};
 for(const x of [{...base,paid:true},{...base,client_email:'b@example.test'},{...base,brand:{}},{...base,constructor:{}},JSON.parse('{"jid":"123456@g.us","paused":false,"disabled":[],"__proto__":{}}'),null,[],{...base,disabled:[{}]}]){
 assert.equal((await call({input:x})).status,400);
 }
 assert.equal(writes,before);
});
test('brand validation and reserved commands',async()=>{
 const brand={name:'Demo',description:'',welcomeText:'',goodbyeText:'',currency:'aura',prefix:'.',welcome:false,goodbye:false,antilink:false,antiflood:false,resenha:false,image:''};
 const before=writes;
 for(const x of [{...brand,paid:true},{...brand,image:'data:text/html;base64,AAAA'},{...brand,prefix:'..'},{...brand,customization:{initialAura:-1}},{...brand,customization:{permissions:{push:'all'}}},{...brand,customization:{aliases:[{name:'push',target:'ping'}]}},{...brand,customization:{custom:[{name:'reiniciar',reply:'demo'}]}},{...brand,customization:{unexpected:true}}]){
 assert.equal((await call({input:{jid,brand:x}})).status,400);
 }
 assert.equal(writes,before);
 assert.equal((await call({input:{jid,brand}})).status,200);
});
