import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const source=await readFile(new URL('../entry.js',import.meta.url),'utf8');
function fakeNode(tag='div'){
 const classes=new Set(),node={tag,children:[],attributes:{},style:{values:{},setProperty(k,v){this.values[k]=v}},inert:false,isConnected:true,textContent:'',
 classList:{add(...x){x.forEach(v=>classes.add(v))},remove(...x){x.forEach(v=>classes.delete(v))},contains(v){return classes.has(v)}},
 setAttribute(k,v){this.attributes[k]=v;if(k==='class')this.className=v},append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n)}},replaceChildren(...nodes){this.children=[];this.append(...nodes)},
 querySelector(x){let result;const find=n=>{if(result)return;if(n.className?.split(' ').includes(x.slice(1)))result=n;else n.children.forEach(find)};find(this);return result},
 remove(){this.isConnected=false;if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this)}
 };return node;
}
async function run(user){
 const body=fakeNode('body'),main=fakeNode('main'),html=fakeNode('html');body.classList.add('living-site');body.append(main);
 const store=new Map(),timers=new Map();let id=0;
 const document={body,documentElement:html,referrer:'',createElement:fakeNode,createElementNS:(_ns,tag)=>fakeNode(tag)};
 const window={};
 vm.runInNewContext(source,{document,window,location:{search:'',origin:'https://example.test'},URL,URLSearchParams,performance:{getEntriesByType:()=>[{type:'navigate'}]},sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},matchMedia:()=>({matches:false}),AbortSignal,setTimeout:(f,ms)=>{timers.set(++id,{f,ms});return id},clearTimeout:i=>timers.delete(i),fetch:async()=>({ok:true,json:async()=>({user})})});
 await new Promise(resolve=>setImmediate(resolve));
 function runTimer(ms){const found=[...timers.entries()].find(([_,v])=>v.ms===ms);assert.ok(found,'timer '+ms);timers.delete(found[0]);found[1].f()}
 return {body,main,html,runTimer,window,timers};
}
test('verified session writes the entire phrase in one SVG, in order, then reveals the ready page without a second fixed delay',async()=>{
 const x=await run({displayName:'guilherme moreira'});
 const cover=x.body.querySelector('.entry-cover'),stage=cover.querySelector('.entry-stage'),svg=stage.querySelector('.entry-handwriting');
 assert.equal(svg.attributes['aria-label'],'Olá, Guilherme');assert.equal(stage.children.length,1);
 const pen=svg.children[0];assert.ok(Number.parseFloat(pen.style.values['--entry-shift'])>0);
 const strokes=pen.children.map(n=>({delay:parseFloat(n.style.values['--pen-delay']),duration:parseFloat(n.style.values['--pen-duration'])}));
 assert.equal(strokes[0].delay,100);assert.ok(strokes.some(s=>s.delay===1710));assert.ok(strokes.some(s=>s.delay===2350));
 assert.ok(Math.abs(strokes.at(-1).delay+strokes.at(-1).duration-4330)<.01);
 assert.equal(x.main.inert,true);x.runTimer(4450);
 assert.equal(cover.isConnected,false);assert.equal(x.main.inert,false);
});
test('name uses safe generated paths and no raw markup',async()=>{
 const x=await run({displayName:'<script> Other'});const svg=x.body.querySelector('.entry-handwriting');
 assert.equal(svg.attributes['aria-label'],'Olá, <script>');assert.ok(svg.children[0].children.some(n=>n.tag==='text'&&n.textContent==='<'));
});
test('guest does not receive personalized welcome',async()=>{
 const x=await run(null);assert.equal(x.body.querySelector('.entry-user-name'),undefined);assert.equal(x.body.querySelector('.entry-cover'),undefined);assert.equal(x.main.inert,false);
});

 test('homepage has an early skeleton and the free group link in the hero',async()=>{const html=await readFile(new URL('../index.html',import.meta.url),'utf8');assert.match(html,/<script src="\/entry\.js"><\/script>/);assert.match(html,/<body class="living-site">\s*<div class="entry-cover entry-loading entry-initial"/);assert.match(html,/<section class="hero section-wrap"[\s\S]*?hero-free-cta[\s\S]*?Entrar no grupo grátis/);assert.doesNotMatch(source,/make\('div','entry-pending-dot'\)/);});
