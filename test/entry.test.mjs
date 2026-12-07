import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const source=await readFile(new URL('../entry.js',import.meta.url),'utf8');
function node(tag='div'){
 const classes=new Set(),n={tag,children:[],attributes:{},style:{values:{},setProperty(k,v){this.values[k]=v}},inert:false,isConnected:true,className:'',
 classList:{add(...x){x.forEach(v=>classes.add(v))},remove(...x){x.forEach(v=>classes.delete(v))},contains(v){return classes.has(v)}},
 setAttribute(k,v){this.attributes[k]=v},append(...nodes){for(const x of nodes){x.parent=this;this.children.push(x)}},
 replaceChildren(...nodes){this.children=[];this.append(...nodes)},querySelector(x){let found;const find=n=>{if(found)return;if(n.className.split(' ').includes(x.slice(1)))found=n;else n.children.forEach(find)};find(this);return found},closest(){return null},
 remove(){this.isConnected=false;if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this)},
 getBoundingClientRect(){return {left:30,top:45,right:130,bottom:85,width:100,height:40}}
 };return n
}
function run({early=false}={}){
 const body=node('body'),main=node('main'),html=node('html');body.append(main);
 const timers=new Map(),events={},window={innerWidth:900,innerHeight:700,addEventListener(){},removeEventListener(){}};
 const document={readyState:early?'loading':'complete',body,documentElement:html,createElement:node,querySelectorAll(selector){return selector.startsWith('header')?[main]:[]},addEventListener(type,fn){events[type]=fn}};
 let id=0;
 vm.runInNewContext(source,{document,window,getComputedStyle:()=>({visibility:'visible',display:'block',borderRadius:'10px'}),setTimeout:(f,ms)=>{timers.set(++id,{f,ms});return id},clearTimeout:i=>timers.delete(i),console});
 const fire=ms=>{const t=[...timers].find(([_,v])=>v.ms===ms);assert.ok(t);timers.delete(t[0]);t[1].f()};
 return {body,main,html,window,timers,fire,events};
}
test('home opens directly with the skeleton and never requests or plays a greeting',()=>{
 const x=run({early:true});assert.equal(x.html.classList.contains('entry-preparing'),true);x.events.DOMContentLoaded();
 const cover=x.body.querySelector('.entry-cover'),shell=cover.querySelector('.entry-skeleton');
 assert.ok(shell);assert.equal(shell.children.length,1);
 assert.equal(shell.children[0].style.values.left,'30px');assert.equal(shell.children[0].style.values.height,'40px');
 assert.equal(x.body.querySelector('.entry-handwriting'),undefined);assert.equal(x.window.PaneleiroEntry.welcome({displayName:'Guilherme'}),false);
 assert.equal(x.main.inert,true);assert.ok([...x.timers.values()].some(x=>x.ms===5000));
 x.fire(5000);assert.equal(cover.isConnected,false);assert.equal(x.main.inert,false);
});
test('internal pages also use real page geometry and finish after five seconds',()=>{
 const x=run();assert.ok(x.body.querySelector('.entry-skeleton'));assert.equal(x.html.classList.contains('entry-lock'),true);
 x.fire(5000);assert.equal(x.html.classList.contains('entry-lock'),false);
});
test('LED state follows the actual agent, not the requested power state',async()=>{
 const source=await readFile(new URL('../admin.js',import.meta.url),'utf8');
 const code=source.slice(source.indexOf('function renderPower('),source.indexOf('function render(){'));
 const on=node(),off=node(),panel={dataset:{},querySelector:s=>s.includes('start')?on:off},label={textContent:''};
 const context=vm.createContext({$:id=>id==='power-controls'?panel:label});
 vm.runInContext(code+';this.draw=renderPower',context);
 const cases=[[{connection:'online',worker:true},{running:true},true,'on'],[{connection:'stopped',worker:false},{running:true},true,'off'],[{connection:'connecting',worker:true},{running:true},true,'waiting'],[{connection:'online',worker:true},{running:true},false,'unknown']];
 for(const [payload,control,fresh,expected] of cases){context.draw({payload},control,{fresh});assert.equal(panel.dataset.power,expected);assert.equal(on.attributes['aria-pressed'],String(expected==='on'));assert.equal(off.attributes['aria-pressed'],String(expected==='off'))}
});
