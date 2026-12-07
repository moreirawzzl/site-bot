/* Welcome animation uses the original Hello path from Noé M (LottieFiles).
   The authenticated name comes only from the current same-origin session. */
(()=>{
 'use strict';
 const key='paneleiro-entry-v4',query=new URLSearchParams(location.search);
 let stored='',played=false,skipped=false,screen=null,timers=[],siblings=[];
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
 const eligible=stored!=='user'||(!internal&&external)||nav==='reload'||loginReturn;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function make(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
 function delay(fn,ms){timers.push(setTimeout(fn,ms))}
 function remember(value){try{sessionStorage.setItem(key,value)}catch{}}
 function finish(){
   for(const timer of timers)clearTimeout(timer);timers=[];
   if(screen){screen.remove();screen=null;}
   for(const [e,was] of siblings)if(e.isConnected)e.inert=was;siblings=[];
   document.documentElement.classList.remove('entry-lock');
 }
 function cover(){
   if(screen)return screen;
   screen=make('div','entry-cover');screen.setAttribute('role','region');screen.setAttribute('aria-label','Abertura do Paneleiro');
   const skip=make('button','entry-skip','Pular introdução');skip.type='button';skip.onclick=()=>{skipped=true;finish()};
   const inner=make('div','entry-stage');inner.setAttribute('aria-live','polite');screen.append(skip,inner);
   siblings=[...document.body.children].map(e=>[e,e.inert]);for(const [e] of siblings)e.inert=true;
   document.body.append(screen);document.documentElement.classList.add('entry-lock');
   return screen;
 }
 function skeleton(stage){
   if(!screen)return;
   screen.classList.add('entry-loading');stage.replaceChildren();
   const shell=make('div','entry-skeleton');shell.setAttribute('aria-label','Preparando sua página');
   const head=make('div','entry-skeleton-header');head.append(make('span','entry-sk entry-sk-logo'),make('span','entry-sk entry-sk-short'),make('span','entry-sk entry-sk-short'));shell.append(head);
   const hero=make('div','entry-skeleton-hero'),copy=make('div','entry-skeleton-copy');for(const cls of ['entry-sk entry-sk-short','entry-sk entry-sk-title','entry-sk entry-sk-title entry-sk-mid','entry-sk entry-sk-line','entry-sk entry-sk-line entry-sk-mid','entry-sk entry-sk-button'])copy.append(make('span',cls));
   hero.append(copy,make('div','entry-sk entry-sk-visual'));shell.append(hero);
   const cards=make('div','entry-skeleton-cards');for(let i=0;i<3;i++){const card=make('div','entry-skeleton-card');card.append(make('span','entry-sk entry-sk-logo'),make('span','entry-sk entry-sk-line'),make('span','entry-sk entry-sk-line entry-sk-mid'));cards.append(card)}shell.append(cards);
   stage.append(shell);delay(finish,5000);
 }
 function welcome(user,{force=false}={}){
   if(!user||typeof user!=='object'||played||(skipped&&!force)||(!eligible&&!force))return false;
   const name=String(user.displayName||user.username||'').trim().slice(0,80);if(!name)return false;
   played=true;for(const timer of timers)clearTimeout(timer);timers=[];remember('user');
   const root=cover(),stage=root.querySelector('.entry-stage');root.classList.add('entry-welcome');stage.replaceChildren();
   const row=make('div','entry-hello-row'),logo=make('div','entry-hello-mark'),image=make('img','entry-hello-image');image.src='/assets/hello.svg?v=4';image.alt='Hello';
   const fallback=make('span','entry-static-hello','Hello');
   if(reduced.matches){logo.append(fallback)}else {logo.append(image);image.onerror=()=>logo.replaceChildren(fallback);}

   const username=make('div','entry-user-name',', '+name);username.setAttribute('aria-label','Bem-vindo, '+name);row.append(logo,username);
   stage.append(row,make('span','entry-caption','BEM-VINDO AO PANELEIRO'));
   delay(()=>{if(screen)root.classList.add('entry-name-visible')},reduced.matches?0:2800);
   delay(()=>skeleton(stage),5000);
   return true;
 }
 function guest(){
   if(!document.body.classList.contains('living-site')||stored||reduced.matches){finish();return;}
   remember('guest');
   const root=cover(),stage=root.querySelector('.entry-stage'),img=make('img','entry-guest-logo');img.src='/assets/favicon.svg';img.alt='';
   stage.replaceChildren(img,make('strong','entry-guest-title','PANELEIRO'),make('span','entry-caption','CONECTANDO A CONVERSA'));
   delay(finish,850);
 }
 window.PaneleiroEntry={welcome,reset:()=>{played=false;skipped=false;remember('');finish()}};
 if(!eligible)return;
 // Cover initial paint only while checking an existing session. Never block indefinitely.
 const root=cover(),stage=root.querySelector('.entry-stage');
 stage.append(make('div','entry-pending-dot'));delay(()=>{if(!played)finish()},12000);
 fetch('/api/me',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(11000)}).then(r=>r.ok?r.json():null).then(data=>{
   if(!screen||played)return;
   for(const timer of timers)clearTimeout(timer);timers=[];
   if(data?.user&&welcome(data.user))return;
   guest();
 }).catch(()=>{if(!played)finish()});
})();
