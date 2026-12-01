import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../jelly-scroll.js',import.meta.url),'utf8');
function setup({reduced=false,mobile=false}={}){
 const vars=new Map(),classes=new Set(),listeners={},frames=new Map();let id=0,now=0;
 const main={contains:()=>false,classList:{add:v=>classes.add(v),remove:v=>classes.delete(v)},style:{setProperty:(k,v)=>vars.set(k,v),removeProperty:k=>vars.delete(k)}};
 const doc={hidden:false,activeElement:null,querySelector:s=>s==='main'?main:null,addEventListener:(k,fn)=>listeners[k]=fn};
 const win={scrollY:0,addEventListener:(k,fn)=>listeners[k]=fn};
 vm.runInNewContext(source,{document:doc,window:win,matchMedia:s=>({matches:s.includes('reduced')?reduced:!mobile,addEventListener(){}}),requestAnimationFrame:fn=>{frames.set(++id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id)});
 return {vars,classes,frames,scroll:y=>{win.scrollY=y;listeners.scroll();},step:()=>{now+=16.67;const queued=[...frames.values()];frames.clear();queued.forEach(fn=>fn(now));},reset:()=>listeners.focusin()};
}
test('spring responds to native scroll and returns to rest',()=>{const s=setup();s.scroll(300);s.step();assert.ok(s.classes.has('jelly-scrolling'));assert.notEqual(s.vars.get('--jelly-skew'),'0.000deg');for(let i=0;i<150;i++)s.step();assert.equal(s.frames.size,0);assert.equal(s.vars.size,0);assert.equal(s.classes.size,0);});
test('reduced motion and touch devices retain native scroll without deformation',()=>{for(const opts of [{reduced:true},{mobile:true}]){const s=setup(opts);s.scroll(300);s.step();assert.equal(s.frames.size,0);assert.equal(s.vars.size,0);}});
test('focus clears pending animation',()=>{const s=setup();s.scroll(300);s.step();s.reset();assert.equal(s.frames.size,0);assert.equal(s.vars.size,0);});
