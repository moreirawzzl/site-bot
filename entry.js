/* Handwritten Portuguese greeting. The name comes only from the authenticated same-origin session. */
(()=>{
 'use strict';
 const early=document.readyState==='loading';
 if(early)document.documentElement.classList.add('entry-preparing');
 function start(){
 const key='paneleiro-entry-v6',query=new URLSearchParams(location.search);
 let stored='',played=false,skipped=false,screen=null,timers=[],siblings=[],cleanupSkeleton=()=>{},phase=0;
 try{stored=sessionStorage.getItem(key)||''}catch{}
 let external=true;try{external=!document.referrer||new URL(document.referrer).origin!==location.origin}catch{}
 const nav=performance.getEntriesByType('navigation')[0]?.type;
 const loginReturn=query.get('welcome')==='1'||query.get('account')==='1'&&!query.has('adminLogin');
 // Referrer-Policy no-referrer intentionally hides same-site link referrals, too.
 // Mark a same-tab menu link without storing identity, and consume it once.
 let internal=false;try{const next=JSON.parse(sessionStorage.getItem(key+'-nav')||'null');sessionStorage.setItem(key+'-nav','');internal=next?.path===location.pathname&&Date.now()-next.at<15000}catch{}
 document.addEventListener?.('click',e=>{
   const a=e.target?.closest?.('a[href]');
   if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||(a.target&&a.target!=='_self')||a.hasAttribute('download'))return;
   try{const url=new URL(a.href,location.href);if(url.origin===location.origin&&url.pathname!==location.pathname&&!url.pathname.startsWith('/api/'))sessionStorage.setItem(key+'-nav',JSON.stringify({path:url.pathname,at:Date.now()}))}catch{}
 },true);
 const home=document.body.classList.contains('living-site');
 const eligible=home&&(stored!=='user'||(!internal&&external)||nav==='reload'||loginReturn);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function make(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
 function delay(fn,ms){timers.push(setTimeout(fn,ms))}
 function remember(value){try{sessionStorage.setItem(key,value)}catch{}}
 function finish(){
   phase++;cleanupSkeleton();cleanupSkeleton=()=>{};
   for(const timer of timers)clearTimeout(timer);timers=[];
   if(screen){screen.remove();screen=null;}
   for(const [e,was] of siblings)if(e.isConnected)e.inert=was;siblings=[];
   document.documentElement.classList.remove('entry-lock','entry-preparing');
 }
 function cover(){
   if(screen)return screen;
   screen=make('div','entry-cover');screen.setAttribute('role','region');screen.setAttribute('aria-label','Abertura do Paneleiro');
   const skip=make('button','entry-skip','Pular introdução');skip.type='button';skip.onclick=()=>{skipped=true;finish()};
   const inner=make('div','entry-stage');inner.setAttribute('aria-live','polite');screen.append(skip,inner);
   siblings=[...document.body.children].map(e=>[e,e.inert]);for(const [e] of siblings)e.inert=true;
   document.body.append(screen);document.documentElement.classList.add('entry-lock');document.documentElement.classList.remove('entry-preparing');
   return screen;
 }
 // The skeleton is built from the rendered page geometry, not a generic mockup.
 // Only rectangles are copied: no user text, group names or credentials.
 function skeleton(stage){
   if(!screen||screen.classList.contains('entry-loading'))return;
   phase++;screen.classList.add('entry-loading');stage.replaceChildren();
   const shell=make('div','entry-skeleton entry-skeleton-real');shell.setAttribute('aria-label','Preparando sua página');stage.append(shell);
   function draw(){
     if(!screen||!shell.isConnected||!document.querySelectorAll)return;
     const width=window.innerWidth,height=window.innerHeight;
     const shapes=[];
     const cards='header, .hero, .ui-demo-device, .ui-demo-message, .metric, .admin-group-card, .admin-panel, .admin-hero, .feature-card, .offer-card, .contact-card, .partner-card, .portal-card, .command-card, .faq-item, .step-item, .workspace-card, .profile-card, .legal-card, .chat-window, .chat-bubble, .client-card';
     const contents='h1,h2,h3,h4,p,small,strong,label,a,button,input,select,textarea,img,svg,.command-count,.chat-composer,.ui-demo-composer,.admin-group-stats > div';
     function rect(node,kind){
       if(node.closest('.entry-cover,dialog,[hidden],.motion-world,.page-glow,.ui-toasts,.ui-cookie,.ui-cursor-ring,.ui-back-top')||node.closest('[aria-hidden=true]')&&!node.matches('img,svg'))return;
       const r=node.getBoundingClientRect(),style=getComputedStyle(node);
       if(style.display==='none'||style.visibility==='hidden'||r.width<4||r.height<4||r.bottom<=0||r.top>=height||r.right<=0||r.left>=width)return;
       const item=make('span','entry-sk entry-real-shape '+kind);
       const x=Math.max(0,r.left),y=Math.max(0,r.top),w=Math.min(width,r.right)-x,h=Math.min(height,r.bottom)-y;
       for(const [k,v] of Object.entries({left:x,top:y,width:w,height:h}))item.style.setProperty(k,v+'px');
       item.style.setProperty('border-radius',kind==='entry-real-card'?'16px':(style.borderRadius==='0px'?'6px':style.borderRadius));
       shapes.push(item);
     }
     for(const e of document.querySelectorAll(cards))rect(e,'entry-real-card');
     for(const e of document.querySelectorAll(contents))if(!e.closest('button svg,a svg')||e.matches('button,a'))rect(e,'entry-real-content');
     shell.replaceChildren(...shapes);
   }
   draw();
   if(typeof ResizeObserver==='function'){
     const observer=new ResizeObserver(draw);observer.observe(document.body);
     const oldFinish=cleanupSkeleton;cleanupSkeleton=()=>{oldFinish();observer.disconnect()};
   }
   if(typeof MutationObserver==='function'){
     const observer=new MutationObserver(records=>{if(records.some(r=>!screen?.contains(r.target)))draw()});observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','class']});
     const prev=cleanupSkeleton;cleanupSkeleton=()=>{prev();observer.disconnect()};
   }
   visibleDelay(finish,5000);
 }
 // Start timing only once the cover has had a chance to paint, and count visible time.
 function visibleDelay(fn,ms){
   if(typeof requestAnimationFrame!=='function'){delay(fn,ms);return;}
   const token=phase;const start=()=>{let remaining=ms,last=performance.now();function tick(now){if(!screen||phase!==token)return;if(!document.hidden)remaining-=Math.min(100,now-last);last=now;if(remaining<=0)fn();else requestAnimationFrame(tick)}requestAnimationFrame(tick)};
   requestAnimationFrame(()=>requestAnimationFrame(start));
 }
 // Original, monoline, handwritten letterforms: each path is a real pen stroke.
 // All of the phrase uses the same baseline and stroke weight, not two unrelated fonts.
 const letters={
  O:[52,'M28 12 C13 11 4 24 4 46 C4 65 13 75 27 73 C43 72 50 56 48 38 C47 21 40 13 28 12 Z'],
  A:[48,'M3 73 L23 13 Q25 9 27 14 L45 73','M11 51 Q23 49 36 51'],
  B:[43,'M6 73 L7 13 C35 10 45 29 29 41 C46 43 47 72 6 73','M7 41 L27 41'],
  C:[44,'M40 23 C32 9 13 9 7 28 C-1 51 9 76 31 73 Q40 72 42 63'],
  D:[47,'M6 73 L7 13 C35 9 45 26 44 43 C43 64 31 74 6 73'],
  E:[40,'M36 14 L7 14 L6 73 L37 73','M7 42 L30 41'],
  F:[40,'M7 73 L7 14 L37 14','M7 42 L30 41'],
  G:[50,'M44 24 C35 9 16 9 8 27 C-1 48 9 75 29 73 C43 72 46 58 45 47 L29 47'],
  H:[47,'M7 13 L6 73','M40 13 L39 73','M7 42 Q24 40 39 42'],
  I:[19,'M10 13 L9 73'],
  J:[34,'M29 13 L28 58 Q26 81 7 70 Q3 67 3 59'],
  K:[45,'M7 13 L6 73','M41 14 L7 48 L43 73'],
  L:[38,'M7 13 L6 73 L35 72'],
  M:[59,'M6 73 L9 13 L29 52 L50 13 L54 73'],
  N:[47,'M6 73 L7 13 L40 73 L42 13'],
  P:[43,'M7 73 L7 13 C48 9 49 49 7 47'],
  Q:[52,'M28 12 C13 11 4 24 4 46 C4 65 13 75 27 73 C43 72 50 56 48 38 C47 21 40 13 28 12 Z','M30 57 L49 79'],
  R:[46,'M7 73 L7 13 C46 10 47 47 7 46','M24 46 L43 73'],
  S:[43,'M39 22 C27 6 4 14 5 31 C6 45 38 42 39 58 C42 75 14 81 4 64'],
  T:[43,'M3 14 L40 13','M22 14 L21 73'],
  U:[47,'M6 13 L5 52 C4 80 41 81 41 51 L42 13'],
  V:[46,'M3 13 L22 73 L43 13'],
  W:[67,'M3 13 L17 73 L33 30 L48 73 L64 13'],
  X:[45,'M4 13 L42 73','M42 13 L4 73'],
  Y:[45,'M3 13 L22 42 L42 13','M22 42 L21 73'],
  Z:[45,'M4 14 L40 14 L5 73 L42 73'],
  a:[35,'M28 36 C17 27 5 36 4 53 C3 68 10 76 21 72 Q28 68 29 56','M29 34 L28 65 Q29 74 33 69'],
  b:[35,'M6 13 L5 73','M6 47 C15 26 32 32 31 53 Q30 75 13 73 Q8 72 5 67'],
  c:[31,'M28 43 C20 29 5 33 4 53 Q3 74 21 73 Q28 72 30 66'],
  d:[35,'M29 37 C16 27 4 37 4 54 Q3 76 20 72 Q28 68 28 55','M30 12 L29 65 Q30 74 33 70'],
  e:[33,'M5 52 Q20 57 28 45 Q32 35 20 34 C6 33 1 51 5 63 Q13 81 30 66'],
  f:[26,'M8 74 L9 31 Q10 9 24 14','M3 37 L23 36'],
  g:[35,'M29 36 C17 28 4 37 4 54 Q3 75 20 72 Q29 67 29 51','M29 35 L28 82 Q27 99 8 90'],
  h:[35,'M6 13 L5 73','M6 54 Q13 32 25 35 Q31 36 31 48 L30 73'],
  i:[16,'M8 36 L7 64 Q7 75 13 71','M8 24 L8.2 24'],
  j:[19,'M12 36 L11 79 Q10 95 1 88','M12 24 L12.2 24'],
  k:[33,'M6 13 L5 73','M28 35 L6 54 L31 73'],
  l:[16,'M8 13 L7 63 Q7 75 13 71'],
  m:[51,'M5 35 L5 73','M5 52 Q14 28 23 37 Q27 41 25 73','M25 52 Q34 29 43 36 Q49 41 47 73'],
  n:[35,'M5 35 L5 73','M5 54 Q12 29 25 35 Q32 38 30 73'],
  o:[35,'M19 34 C8 32 3 41 4 55 C4 68 11 75 20 73 C30 71 33 60 31 49 Q30 36 19 34 Z'],
  p:[35,'M6 35 L5 93','M6 47 C16 26 32 34 31 53 Q30 75 15 73 Q9 72 6 66'],
  q:[35,'M29 36 C16 28 4 36 4 54 Q4 75 21 72 Q28 67 29 54','M29 35 L28 93'],
  r:[26,'M5 35 L5 73','M5 52 Q13 31 23 37'],
  s:[31,'M28 41 Q18 30 8 37 Q-1 44 12 52 L22 57 Q32 63 24 71 Q13 78 4 66'],
  t:[24,'M10 19 L9 61 Q9 77 21 70','M3 37 L22 36'],
  u:[35,'M5 35 L5 59 Q5 77 17 72 Q28 67 29 51','M29 35 L28 65 Q29 74 33 70'],
  v:[34,'M3 35 L16 73 L31 35'],
  w:[48,'M3 35 L12 73 L24 45 L35 73 L45 35'],
  x:[33,'M4 35 L30 73','M30 35 L3 73'],
  y:[35,'M4 35 L16 72','M31 35 L16 82 Q12 92 5 90'],
  z:[33,'M4 35 L28 35 L5 72 L30 72'],
  ',':[14,'M7 69 Q11 76 4 83'],
  '-':[23,'M4 51 L19 51'],
  "'":[12,'M7 15 L5 27'],
  ' ':[13],
 };
 const accents={'\u0301':'M-4 -1 L6 -12','\u0300':'M-6 -12 L4 -1','\u0302':'M-7 -2 L0 -11 L7 -2','\u0303':'M-10 -4 Q-5 -12 0 -5 Q5 2 10 -6','\u0308':'M-5 -5 L-4.8 -5 M5 -5 L5.2 -5','\u0327':'M1 0 Q-5 8 2 9 Q7 12 0 15'};
 function svgNode(tag,attrs={}){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n}
 function layout(text){
   let x=0;const strokes=[];
   for(const char of Array.from(text.normalize('NFC'))){
     const [base,...marks]=Array.from(char.normalize('NFD')),glyph=letters[base];
     const width=glyph?.[0]||43;
     if(glyph){for(const d of glyph.slice(1))strokes.push({d,x,y:0});for(const mark of marks)if(accents[mark])strokes.push({d:accents[mark],x:x+width/2,y:mark==='\u0327'?74:base===base.toUpperCase()?7:29})}
     else strokes.push({text:char,x,y:73});
     x+=width+2;
   }return {width:x,strokes};
 }
 function handwriting(name){
   const hello=layout('Olá'),comma=layout(','),rest=layout(' '+name),width=hello.width+comma.width+rest.width;
   const svg=svgNode('svg',{class:'entry-handwriting',viewBox:'-8 -10 '+(width+16)+' 113',role:'img','aria-label':'Olá, '+name});
   svg.style.setProperty('--entry-size',Math.min(980,(width+16)*2.05)+'px');
   const group=svgNode('g',{class:'entry-pen-group',fill:'none',stroke:'currentColor','stroke-width':4.8,'stroke-linecap':'round','stroke-linejoin':'round'});
   group.style.setProperty('--entry-shift',(width-hello.width)/2+'px');svg.append(group);
   function render(part,offset,start,end){
     const nodes=part.strokes.map(stroke=>{
       if(stroke.text){const item=svgNode('text',{x:offset+stroke.x,y:stroke.y,fill:'currentColor',stroke:'none','font-size':55,class:'entry-pen-fallback'});item.textContent=stroke.text;group.append(item);return {item,len:45}}
       const item=svgNode('path',{d:stroke.d,transform:'translate('+(offset+stroke.x)+' '+stroke.y+')',pathLength:1,class:'entry-pen-stroke'});group.append(item);
       let len=50;try{len=Math.max(8,item.getTotalLength())}catch{}return {item,len};
     });
     const length=nodes.reduce((sum,x)=>sum+x.len,0);let cursor=start;
     for(const {item,len} of nodes){const duration=(end-start)*len/length;item.style.setProperty('--pen-delay',cursor+'ms');item.style.setProperty('--pen-duration',duration+'ms');cursor+=duration}
   }
   render(hello,0,100,1650);
   render(comma,hello.width,1710,1940);
   render(rest,hello.width+comma.width,2350,4330);
   return svg;
 }
 function welcome(user,{force=false}={}){
   if(!home||!user||typeof user!=='object'||played||(skipped&&!force)||(!eligible&&!force))return false;
   const first=String(user.displayName||user.username||'').trim().split(/\s+/u)[0];if(!first)return false;
   const name=Array.from(first.toLocaleLowerCase('pt-BR')).slice(0,26).join('').replace(/^\p{L}/u,c=>c.toLocaleUpperCase('pt-BR'));
   phase++;played=true;cleanupSkeleton();cleanupSkeleton=()=>{};for(const timer of timers)clearTimeout(timer);timers=[];remember('user');
   const root=cover(),stage=root.querySelector('.entry-stage');root.classList.remove('entry-loading');root.classList.add('entry-welcome');stage.replaceChildren();
   // One SVG is centered as a whole, including the comma, with a single pen style.
   const phrase=handwriting(name);if(reduced.matches)phrase.classList.add('entry-pen-static');
   stage.append(phrase);
   visibleDelay(()=>skeleton(stage),5000);
   return true;
 }
 function guest(){
   if(!home||stored||reduced.matches){const root=cover();skeleton(root.querySelector('.entry-stage'));return;}
   remember('guest');
   const root=cover(),stage=root.querySelector('.entry-stage'),img=make('img','entry-guest-logo');img.src='/assets/favicon.svg';img.alt='';
   stage.replaceChildren(img,make('strong','entry-guest-title','PANELEIRO'),make('span','entry-caption','CONECTANDO A CONVERSA'));
   visibleDelay(()=>skeleton(stage),5000);
 }
 window.PaneleiroEntry={welcome,reset:()=>{played=false;skipped=false;remember('');finish()}};
 if(!eligible){const root=cover();skeleton(root.querySelector('.entry-stage'));return;}
 // Cover initial paint only while checking an existing session. Never block indefinitely.
 const root=cover(),stage=root.querySelector('.entry-stage');
 delay(()=>{if(!played&&screen)skeleton(stage)},12000);
 fetch('/api/me',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(11000)}).then(r=>r.ok?r.json():null).then(data=>{
   if(!screen||played)return;
   for(const timer of timers)clearTimeout(timer);timers=[];
   if(data?.user&&welcome(data.user))return;
   guest();
 }).catch(()=>{if(!played&&screen)skeleton(stage)});
 }
 if(early)document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
