import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canonicalCommand,memberAccess} from '../member-access.mjs';
const jid='1234567890@g.us',id='5511999999999@s.whatsapp.net';
const rule={member:id,aliases:[id],command_limit:2,sticker_limit:1,denied:[]};
async function invoke({x={},row=rule,usage={commands:0,stickers:0},duplicate=false,group=true,bridge=true}={}){
 const queries=[];let result;
 const db={connect:async()=>({release(){},async query(sql,args){queries.push([sql,args]);
 if(sql.startsWith('SELECT jid FROM'))return {rowCount:Number(group)};
 if(sql.startsWith('SELECT * FROM bot_member_access'))return {rows:row?[row]:[]};
 if(sql.startsWith('SELECT 1 FROM bot_member_receipts'))return {rowCount:Number(duplicate)};
 if(sql.startsWith('SELECT commands,stickers'))return {rows:[usage]};
 return {rows:[],rowCount:1};
 }})};
 await memberAccess({db,x:{jid,action:'check',ids:[id],command:'fig',message:'TEST123',...x},reply:(status,data)=>{result={status,...data}},bridge,clientActive:'true'});
 return {...result,queries};
}
test('aliases canonicalized',()=>{assert.equal(canonicalCommand('fig'),'sticker');assert.equal(canonicalCommand('constructor'),'constructor');});
test('limits checked atomically before increment',async()=>{const r=await invoke({usage:{commands:1,stickers:1}});assert.equal(r.allowed,false);assert.ok(!r.queries.some(([q])=>q.startsWith('INSERT INTO bot_member_usage')));});
test('allowed sticker consumes one of each quota',async()=>{const r=await invoke();assert.equal(r.allowed,true);assert.deepEqual(r.queries.find(([q])=>q.startsWith('INSERT INTO bot_member_usage'))[1].slice(-2),[1,1]);});
test('automatic sticker uses only sticker allowance',async()=>{const r=await invoke({x:{command:'autosticker'},usage:{commands:2,stickers:0}});assert.equal(r.allowed,true);assert.deepEqual(r.queries.find(([q])=>q.startsWith('INSERT INTO bot_member_usage'))[1].slice(-2),[0,1]);});
test('blocked command cannot bypass via fig alias',async()=>{const r=await invoke({row:{...rule,denied:['sticker']}});assert.equal(r.allowed,false);});
test('duplicate from second session not charged twice',async()=>{const r=await invoke({duplicate:true});assert.equal(r.duplicate,true);assert.ok(!r.queries.some(([q])=>q.startsWith('INSERT INTO bot_member_usage')));});
test('client outside linked group rejected',async()=>{const r=await invoke({bridge:false,group:false,x:{action:'remove'}});assert.equal(r.status,403);});
test('invalid quota rejected before SQL',async()=>{const r=await invoke({x:{action:'set',operation:'commands',value:-1}});assert.equal(r.status,400);assert.equal(r.queries.length,0);});
