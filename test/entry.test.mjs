import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const source=await readFile(new URL('../entry.js',import.meta.url),'utf8');
function fakeNode(tag='div'){
 const classes=new Set(),node={tag,children:[],inert:false,isConnected:true,textContent:'',
 classList:{add(...x){x.forEach(v=>classes.add(v))},remove(...x){x.forEach(v=>classes.delete(v))},contains(v){return classes.has(v)}},
 setAttribute(){},append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n)}},replaceChildren(...nodes){this.children=[];this.append(...nodes)},
 querySelector(x){let result;const find=n=>{if(result)return;if(n.className?.split(' ').includes(x.slice(1)))result=n;else n.children.forEach(find)};find(this);return result},
 remove(){this.isConnected=false;if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this)}
 };return node;
}
async function run(user){
 const body=fakeNode('body'),main=fakeNode('main'),html=fakeNode('html');body.classList.add('living-site');body.append(main);
 const store=new Map(),timers=new Map();let id=0;
 const document={body,documentElement:html,referrer:'',createElement:fakeNode};
 const window={};
 vm.runInNewContext(source,{document,window,location:{search:'',origin:'https://example.test'},URL,URLSearchParams,performance:{getEntriesByType:()=>[{type:'navigate'}]},sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},matchMedia:()=>({matches:false}),AbortSignal,setTimeout:(f,ms)=>{timers.set(++id,{f,ms});return id},clearTimeout:i=>timers.delete(i),fetch:async()=>({ok:true,json:async()=>({user})})});
 await new Promise(resolve=>setImmediate(resolve));
 function runTimer(ms){const found=[...timers.entries()].find(([_,v])=>v.ms===ms);assert.ok(found,'timer '+ms);timers.delete(found[0]);found[1].f()}
 return {body,main,html,runTimer,window,timers};
}
test('verified session displays original Hello then name, then skeleton for exactly five seconds',async()=>{
 const x=await run({displayName:'Guilherme <texto>'});
 const cover=x.body.querySelector('.entry-cover'),stage=cover.querySelector('.entry-stage');
 assert.equal(stage.querySelector('.entry-hello-image').src,'/assets/hello.svg?v=4');
 assert.equal(stage.querySelector('.entry-user-name').textContent,', Guilherme <texto>');
 assert.equal(x.main.inert,true);x.runTimer(2800);assert.equal(cover.classList.contains('entry-name-visible'),true);
 x.runTimer(5000);assert.ok(stage.querySelector('.entry-skeleton'));x.runTimer(5000);
 assert.equal(cover.isConnected,false);assert.equal(x.main.inert,false);
});
test('guest does not receive personalized welcome',async()=>{
 const x=await run(null);assert.equal(x.body.querySelector('.entry-user-name'),undefined);assert.ok(x.body.querySelector('.entry-guest-logo'));x.runTimer(850);assert.equal(x.main.inert,false);
});
