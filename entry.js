/* Page-specific skeleton only. No greeting, logo, session lookup or introduction. */
(()=>{
 'use strict';
 const early=document.readyState==='loading',html=document.documentElement;
 if(early)html.classList.add('entry-preparing');
 // Compatibility with the existing login/logout scripts, without replaying an intro.
 window.PaneleiroEntry={welcome:()=>false,reset:()=>{}};
 function start(){
   const element=(tag,cls)=>{const n=document.createElement(tag);n.className=cls;return n};
   const screen=element('div','entry-cover entry-loading');
   screen.setAttribute('role','status');screen.setAttribute('aria-label','Carregando a página');
   const stage=element('div','entry-stage'),shell=element('div','entry-skeleton entry-skeleton-real');
   shell.setAttribute('aria-hidden','true');stage.append(shell);screen.append(stage);
   const siblings=[...document.body.children].map(n=>[n,n.inert]);
   for(const [n] of siblings)n.inert=true;
   document.body.append(screen);html.classList.add('entry-lock');html.classList.remove('entry-preparing');
   let complete=false,frame=0,resize,mutation,timer;
   const cards='header,.ui-demo-device,.ui-demo-message,.ui-demo-header,.metric,.admin-group-card,.admin-panel,.admin-hero,.feature-card,.offer-card,.contact-card,.partner-card,.portal-card,.command-card,.faq-item,.step-item,.workspace-card,.profile-card,.legal-card,.chat-window,.chat-bubble,.client-card,.ui-demo-composer';
   const controls='button,a,input,select,textarea,img,svg,.admin-group-stats > div';
   const texts='h1,h2,h3,h4,p,small,strong,label,.eyebrow,.ui-demo-day,.ui-demo-message span,.ui-demo-composer span,.brand-copy';
   const own='.entry-cover,dialog,[hidden],.motion-world,.page-glow,.ui-toasts,.ui-cookie,.ui-cursor-ring,.ui-back-top';
   function draw(){
     frame=0;if(complete)return;
     const width=window.innerWidth,height=window.innerHeight,shapes=[];
     function add(r,kind,radius='6px'){
       if(r.width<4||r.height<4||r.bottom<=0||r.top>=height||r.right<=0||r.left>=width)return;
       const x=Math.max(0,r.left),y=Math.max(0,r.top),w=Math.min(width,r.right)-x,h=Math.min(height,r.bottom)-y;
       const n=element('span','entry-sk entry-real-shape '+kind);
       for(const [k,v] of Object.entries({left:x,top:y,width:w,height:h}))n.style.setProperty(k,v+'px');
       n.style.setProperty('border-radius',radius);shapes.push(n);
     }
     const visible=n=>!n.closest(own)&&getComputedStyle(n).visibility!=='hidden'&&getComputedStyle(n).display!=='none';
     for(const n of document.querySelectorAll(cards))if(visible(n))add(n.getBoundingClientRect(),'entry-real-card',getComputedStyle(n).borderRadius==='0px'?'8px':getComputedStyle(n).borderRadius);
     for(const n of document.querySelectorAll(controls))if(visible(n)&&!n.closest('button svg,a svg')&&!n.parentElement?.closest('button,a'))add(n.getBoundingClientRect(),'entry-real-content',getComputedStyle(n).borderRadius==='0px'?'7px':getComputedStyle(n).borderRadius);
     // Each text line uses its actual rendered bounds rather than a full-width fake bar.
     for(const n of document.querySelectorAll(texts))if(visible(n)&&!n.closest('a,button')&&!n.parentElement?.closest(texts)){
       const range=document.createRange();range.selectNodeContents(n);
       for(const r of range.getClientRects())add(r,'entry-real-content','5px');
     }
     shell.replaceChildren(...shapes);
   }
   function queue(){if(!complete&&!frame)frame=requestAnimationFrame(draw)}
   function finish(){
     if(complete)return;complete=true;clearTimeout(timer);resize?.disconnect();mutation?.disconnect();if(frame)cancelAnimationFrame(frame);
     window.removeEventListener('resize',queue);screen.remove();
     for(const [n,was] of siblings)if(n.isConnected)n.inert=was;
     html.classList.remove('entry-lock','entry-preparing');
   }
   // Paint directly into the page skeleton, independently of authentication or network speed.
   try{
     draw();
     if(typeof ResizeObserver==='function'){resize=new ResizeObserver(queue);resize.observe(document.body)}
     if(typeof MutationObserver==='function'){mutation=new MutationObserver(records=>{if(records.some(r=>!screen.contains(r.target)))queue()});mutation.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','class']})}
     window.addEventListener('resize',queue);
   }catch(error){console.warn('Skeleton:',error.message)}
   // Five seconds from its first painted frame, never wait for an arbitrary API response.
   if(typeof requestAnimationFrame==='function'){requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!complete)timer=setTimeout(finish,5000)}))}
   else timer=setTimeout(finish,5000);
   // Prevent a background tab or suspended renderer from locking the page forever.
   setTimeout(finish,8500);
 }
 if(early)document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
