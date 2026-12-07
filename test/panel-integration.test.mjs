import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveDispatch} from '../api/dispatch.js';
import {oauthDestination,afterOAuth,adminLoginPage} from '../auth-destination.mjs';
process.env.ADMIN_EMAIL='owner@example.test';
process.env.BOT_BRIDGE_SECRET='a'.repeat(64);
const {adminRoutes}=await import('../admin-api.mjs');
const origin='https://example.test',jid='123456@g.us',owner={id:'owner',email:'owner@example.test',google_sub:'verified-owner',verified_at:new Date()};
const calls=[];let revision=4;
const query=async(sql,args=[])=>{
 calls.push([sql,args]);
 if(sql.startsWith('SELECT running'))return {rows:[{running:true,revision:0}]};
 if(sql.startsWith('SELECT payload'))return {rows:[{payload:{connection:'online',worker:true},seen_at:new Date()}]};
 if(sql.startsWith('SELECT g.jid'))return {rows:[{jid,present:true,settings_revision:revision,sync_acks:[{instance:'moreira',revision,seen_at:new Date()}]}]};
 if(sql.startsWith('SELECT action,target'))return {rows:[]};
 if(sql.startsWith('SELECT jid,paused'))return {rows:[{jid,paused:true,paid:true,settings_revision:revision,disabled_commands:[],client_brand:{}}]};
 if(sql.startsWith('UPDATE bot_panel_groups SET paused=true')){assert.match(sql,/settings_revision=settings_revision\+1 WHERE jid=\$1 AND present/);revision++;return {rowCount:1};}
 return {rows:[],rowCount:0};
};
const db={query,connect:async()=>({query,release(){}})};
async function request(path,{account=owner,method='GET',headers={origin},input={}}={}){
 let result;
 await adminRoutes({req:{method,headers},path,reply:(status,data)=>result={status,data},db,user:async()=>account,body:async()=>input,origin,rate:async()=>{}});
 return result;
}
test('all implemented panel/bridge routes reach the backend through Vercel',()=>{
 for(const route of ['admin/dashboard','admin/control','admin/group','client/dashboard','client/settings','client/welcome','client/members','bridge/poll','bridge/welcome','bridge/member-access']){
  assert.equal(resolveDispatch('/api/dispatch?__route='+encodeURIComponent(route)), '/api/'+route);
 }
 assert.equal(resolveDispatch('/api/dispatch?__page=admin'),'/admin');
 assert.equal(resolveDispatch('/api/dispatch?__page=admin&__route=admin/dashboard'),null);
 assert.equal(resolveDispatch('/api/dispatch?__route=admin/dashboard&__route=admin/control'),null);
 assert.equal(resolveDispatch('/api/dispatch?__route=../server.mjs'),null);
});
test('OAuth preserves admin destination without arbitrary redirects',()=>{
 assert.equal(afterOAuth(oauthDestination('admin')+'x'),'/admin');
 assert.equal(afterOAuth(oauthDestination('home')+'x'),'/?account=1');
 assert.equal(afterOAuth(oauthDestination('https://evil.test')+'x'),'/converse?welcome=1');
 assert.equal(adminLoginPage,'/?account=1&adminLogin=1');
});
test('dashboard denies anonymous and non-admin accounts; returns real integration data for owner',async()=>{
 for(const account of [null,{...owner,email:'client@example.test'},{...owner,google_sub:null},{...owner,verified_at:null}]){
  assert.equal((await request('/api/admin/dashboard',{account})).status,403);
 }
 const response=await request('/api/admin/dashboard');
 assert.equal(response.status,200);
 assert.equal(response.data.integration.configured,true);
 assert.equal(response.data.integration.fresh,true);
 assert.equal(response.data.groups[0].sync_acks[0].revision,revision);
});
test('admin group action increments revision and bridge returns policy; unauthorized requests cannot change it',async()=>{
 const before=revision;
 for(const opts of [{account:null},{account:{...owner,email:'client@example.test'}},{headers:{origin:'https://elsewhere.test'}}]){
  assert.equal((await request('/api/admin/group',{method:'POST',input:{jid,action:'pause'},...opts})).status,403);
 }
 assert.equal(revision,before);
 assert.equal((await request('/api/admin/group',{method:'POST',input:{jid,action:'pause'}})).status,200);
 assert.equal(revision,before+1);
 assert.equal((await request('/api/bridge/poll',{method:'POST',headers:{authorization:'Bearer wrong'}})).status,401);
 const poll=await request('/api/bridge/poll',{method:'POST',headers:{authorization:'Bearer '+'a'.repeat(64)},input:{instance:'moreira',connection:'online',worker:true,groups:[],policyAcks:[{jid,revision}]}});
 assert.equal(poll.status,200);
 assert.deepEqual(poll.data.blocked,[jid]);
 assert.equal(poll.data.policies[0].settingsRevision,revision);
 assert.ok(calls.some(([sql,args])=>sql.startsWith('INSERT INTO bot_panel_policy_ack')&&args[2]===revision));
});
test('dashboard selects only WhatsApp-confirmed presence, and membership delta removes a group',async()=>{
 calls.length=0;
 assert.equal((await request('/api/admin/dashboard')).status,200);
 assert.ok(calls.some(([sql])=>sql.includes('WHERE g.present AND EXISTS(SELECT 1 FROM bot_panel_presence p WHERE p.jid=g.jid AND p.present)')));
 calls.length=0;
 const headers={authorization:'Bearer '+'a'.repeat(64)};
 const bad=await request('/api/bridge/poll',{method:'POST',headers,input:{instance:'moreira',membershipUpdates:[{jid:'not-a-group',present:false}]}});
 assert.equal(bad.status,400);
 const poll=await request('/api/bridge/poll',{method:'POST',headers,input:{instance:'moreira',connection:'online',membershipUpdates:[{jid,present:false}]}});
 assert.equal(poll.status,200);
 assert.ok(calls.some(([sql,args])=>sql.startsWith('INSERT INTO bot_panel_presence')&&args[0]===jid&&args[1]==='moreira'&&args[2]===false));
 assert.ok(calls.some(([sql])=>sql.startsWith('UPDATE bot_panel_groups SET present=EXISTS')));
 assert.ok(calls.some(([sql])=>sql.startsWith("SELECT id,jid FROM bot_panel_leave l")&&sql.includes('p.instance=$1 AND p.present')));
});
