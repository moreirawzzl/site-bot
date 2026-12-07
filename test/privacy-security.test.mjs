import test from 'node:test';
import assert from 'node:assert/strict';
import {apiGuard,eventFor} from '../security-controls.mjs';
import {privacyRoutes,policyVersion} from '../privacy-api.mjs';
import {resolveDispatch} from '../api/dispatch.js';
const origin='https://example.test', user={id:'user-a',verified_at:new Date(),email:'a@example.test',full_name:'A',username:'a'};
test('CSRF and payload limits on browser mutations; bot bearer routes remain compatible',()=>{
 const req={method:'POST',headers:{origin,'sec-fetch-site':'same-origin','content-length':'100'}};
 assert.equal(apiGuard(req,'/api/privacy/request',origin),0);
 assert.equal(apiGuard({...req,headers:{origin:'https://evil.test'}},'/api/privacy/request',origin),403);
 assert.equal(apiGuard({...req,headers:{origin,'sec-fetch-site':'cross-site'}},'/api/login',origin),403);
 assert.equal(apiGuard({...req,headers:{'content-length':'250001'}},'/api/bridge/poll',origin),413);
 assert.equal(apiGuard({...req,headers:{}},'/api/bridge/poll',origin),0);
 assert.equal(apiGuard({...req,method:'DELETE'},'/api/privacy/request',origin),405);
});
test('privacy and administrative routes are delegated by gateway',()=>{
 for(const p of ['privacy/me','privacy/export','privacy/request','privacy/ack','privacy/admin','logout-all','maintenance'])assert.equal(resolveDispatch('/api/dispatch?__route='+p),'/api/'+p);
});
test('security telemetry excludes arbitrary URLs, identifiers and request content',()=>{
 assert.deepEqual(eventFor('/api/unknown-secret/a',403,'POST'),{event:'api_security',area:'other',method:'POST',status:403});
 assert.equal(eventFor('/api/me',200,'GET'),null);
});
let queries=[];const db={query:async(sql,args)=>{queries.push({sql,args});return {rows:[],rowCount:0}}};
async function call(path,account=user,method='GET',data={}){let result;await privacyRoutes({req:{method},path,reply:(status,data)=>result={status,data},db,user:async()=>account,body:async()=>data,rate:async()=>{}});return result}
test('privacy data only from verified session and exports scoped to owner',async()=>{
 assert.equal((await call('/api/privacy/me',null)).status,403);
 assert.equal((await call('/api/privacy/admin')).status,403);
 const r=await call('/api/privacy/export');assert.equal(r.status,200);assert.equal(r.data.account.email,user.email);
 for(const q of queries.filter(q=>q.sql.startsWith('SELECT'))){assert.match(q.sql,/WHERE user_id=\$1/);assert.deepEqual(q.args,[user.id]);}
});
test('request injection and arbitrary consent versions are rejected',async()=>{
 assert.equal((await call('/api/privacy/request',user,'POST',{kind:'deletion',user_id:'victim'})).status,400);
 assert.equal((await call('/api/privacy/request',user,'POST',{kind:"' OR 1=1"})).status,400);
 assert.equal((await call('/api/privacy/ack',user,'POST',{version:'unknown'})).status,400);
 assert.equal((await call('/api/privacy/ack',user,'POST',{version:policyVersion})).status,200);
});
