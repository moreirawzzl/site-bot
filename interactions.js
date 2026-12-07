/* UI feedback only. No remote scripts, session state, personal data or audio downloads. */
(()=>{
  'use strict';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const precise=matchMedia('(hover: hover) and (pointer: fine)');
  const cardSelector='.feature-card,.offer-card,.contact-card,.partner-card,.command-card,.portal-card,.hero-card,.metric,.admin-panel,.faq-item,.step-item,.command-count,.ui-demo-device,.admin-group-card,.admin-metric,.admin-hero,.admin-group-stats > div,.profile-card,.workspace-card,.legal-card,.client-card';
  const revealSelector='.living-site .section-intro,.living-site .faq-heading,.living-site .signal-strip,.living-site .feature-card,.living-site .offer-card,.living-site .step-item,.living-site .faq-item,.living-site .partner-card,.living-site .contact-card,.command-card,.portal-card,.hero-card,.admin-group-card,.admin-metric,.admin-panel,.admin-hero,.profile-card,.workspace-card,.legal-card,.client-card';
  const disclosures=[...document.querySelectorAll('.nav-disclosure[aria-controls]')].map(button=>({button,panel:document.getElementById(button.getAttribute('aria-controls'))})).filter(x=>x.panel);
  function setNav(d,open,focus=false){
    d.button.setAttribute('aria-expanded',String(open))
    d.button.setAttribute('aria-label',open?'Fechar menu':'Abrir menu')
    d.panel.classList.toggle('is-open',open)
    d.panel.inert=!open
    if(focus)d.button.focus()
  }
  for(const d of disclosures){
    setNav(d,false)
    d.button.addEventListener('click',()=>{
      const open=d.button.getAttribute('aria-expanded')!=='true'
      disclosures.filter(x=>x!==d).forEach(x=>setNav(x,false))
      setNav(d,open)
      if(open){
        const account=document.getElementById('account-dropdown')
        if(account&&!account.hidden){account.hidden=true;document.getElementById('account-trigger')?.setAttribute('aria-expanded','false')}
      }
    })
    d.panel.addEventListener('click',e=>{if(e.target.closest('a'))setNav(d,false)})
  }
  document.addEventListener('click',e=>{for(const d of disclosures)if(!d.panel.contains(e.target)&&!d.button.contains(e.target))setNav(d,false)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')for(const d of disclosures)if(d.button.getAttribute('aria-expanded')==='true')setNav(d,false,true)});
  // The old account disclosure also closes the menu; keep inert in sync.
  const accountTrigger=document.getElementById('account-trigger')
  accountTrigger?.addEventListener('click',()=>{for(const d of disclosures)setNav(d,false)})
  const header=document.querySelector('.living-site .site-header')
  const shadow=()=>header?.classList.toggle('ui-scrolled',scrollY>18)
  shadow();window.addEventListener('scroll',shadow,{passive:true});

  // A single delegated, frame-throttled pointer listener works for dynamically rendered cards.
  let lit=null,pending=null,frame=0;
  function unlight(){if(lit)lit.classList.remove('ui-lit');lit=null}
  function paint(){
    frame=0;const event=pending;pending=null;
    if(!event||!precise.matches||reduce.matches){unlight();return}
    const card=event.target instanceof Element?event.target.closest(cardSelector):null
    if(!card){unlight();return}
    if(card!==lit){unlight();lit=card;card.classList.add('ui-spotlight-host','ui-lit')}
    let glow=card.querySelector(':scope > .ui-spotlight-glow')
    if(!glow){glow=document.createElement('span');glow.className='ui-spotlight-glow';glow.setAttribute('aria-hidden','true');card.append(glow)}
    const r=card.getBoundingClientRect()
    glow.style.setProperty('--ui-x',Math.round(event.clientX-r.left)+'px')
    glow.style.setProperty('--ui-y',Math.round(event.clientY-r.top)+'px')
  }
  document.addEventListener('pointermove',e=>{if(e.pointerType==='touch'||!precise.matches||reduce.matches)return;pending=e;if(!frame)frame=requestAnimationFrame(paint)},{passive:true})
  document.addEventListener('pointerleave',()=>{pending=null;unlight()})
  window.addEventListener('blur',()=>{pending=null;unlight()})
  precise.addEventListener('change',unlight)

  // Extra microinteractions from the reference: subtle motion, desktop pointers only.
  // Native pointer and clicks remain unchanged; the halo is purely decorative.
  if(document.body.classList.contains('living-site')){
    const ring=document.createElement('span');ring.className='ui-cursor-ring';ring.setAttribute('aria-hidden','true');document.body.append(ring);
    const tiltSelector='.feature-card,.offer-card,.partner-card';
    const magneticSelector='.hero-actions .button--primary,.ui-experience .group-free-cta,.offer-card .button,.contact-card .button,.header-cta';
    let tilted=null,magnet=null,point=null,raf=0;
    function resetMotion(){
      if(tilted){tilted.classList.remove('ui-tilt');tilted=null}
      if(magnet){magnet.classList.remove('ui-magnetic');magnet=null}
      ring.classList.remove('is-visible','is-action');point=null;
    }
    function move(){
      raf=0;const e=point;
      if(!e||!precise.matches||reduce.matches||document.documentElement.classList.contains('entry-lock')){resetMotion();return}
      const target=e.target instanceof Element?e.target:null;if(!target){resetMotion();return}
      if(target.closest('dialog,input,select,textarea,[contenteditable]')){resetMotion();return}
      ring.style.setProperty('--cursor-x',e.clientX+'px');ring.style.setProperty('--cursor-y',e.clientY+'px');ring.classList.add('is-visible');ring.classList.toggle('is-action',!!target.closest('a,button,summary'));
      const nextTilt=target.closest(tiltSelector);
      if(tilted!==nextTilt){tilted?.classList.remove('ui-tilt');tilted=nextTilt}
      if(tilted){
        const r=tilted.getBoundingClientRect(),x=(e.clientX-r.left)/Math.max(1,r.width)-.5,y=(e.clientY-r.top)/Math.max(1,r.height)-.5;
        tilted.style.setProperty('--tilt-x',Math.max(-4,Math.min(4,-y*8))+'deg');
        tilted.style.setProperty('--tilt-y',Math.max(-4,Math.min(4,x*8))+'deg');tilted.classList.add('ui-tilt');
      }
      const nextMagnet=target.closest(magneticSelector);
      if(magnet!==nextMagnet){magnet?.classList.remove('ui-magnetic');magnet=nextMagnet}
      if(magnet){
        const r=magnet.getBoundingClientRect();
        magnet.style.setProperty('--magnet-x',Math.max(-12,Math.min(12,(e.clientX-r.left-r.width/2)*.22))+'px');
        magnet.style.setProperty('--magnet-y',Math.max(-9,Math.min(9,(e.clientY-r.top-r.height/2)*.3))+'px');magnet.classList.add('ui-magnetic');
      }
    }
    document.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||!precise.matches||reduce.matches){resetMotion();return}point=e;if(!raf)raf=requestAnimationFrame(move)},{passive:true});
    document.addEventListener('pointerleave',resetMotion);window.addEventListener('blur',resetMotion);window.addEventListener('scroll',resetMotion,{passive:true});reduce.addEventListener('change',resetMotion);precise.addEventListener('change',resetMotion);
    // Spotlight de página: o fundo escuro "ganha luz" onde o mouse está.
    const spot=document.createElement('div');spot.className='ui-page-spot';spot.setAttribute('aria-hidden','true');(document.querySelector('.motion-world')||document.body).append(spot);
    let spotFrame=0,spotEvent=null;
    document.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||!precise.matches||reduce.matches)return;spotEvent=e;if(!spotFrame)spotFrame=requestAnimationFrame(()=>{spotFrame=0;if(!spotEvent)return;spot.style.setProperty('--spot-x',spotEvent.clientX+'px');spot.style.setProperty('--spot-y',spotEvent.clientY+'px');spot.classList.add('is-on')})},{passive:true});
    const clearSpot=()=>{spotEvent=null;spot.classList.remove('is-on')};
    document.addEventListener('pointerleave',clearSpot);window.addEventListener('blur',clearSpot);reduce.addEventListener('change',clearSpot);precise.addEventListener('change',clearSpot);
    // Aviso de cookies: só cookies necessários existem hoje, então não há chaves falsas de "marketing".
    try{
      if(localStorage.getItem('paneleiro-cookie-notice')!=='ok'){
        const bar=document.createElement('div');bar.className='ui-cookie';bar.setAttribute('role','region');bar.setAttribute('aria-label','Aviso de cookies');
        bar.innerHTML='<p><strong>Cookies necessários.</strong> Usamos apenas o que mantém seu login e suas preferências. Sem publicidade e sem rastreamento opcional.</p><div><a href="/privacidade#cookies">Ver política</a><button type="button">Entendi</button></div>';
        bar.querySelector('button').addEventListener('click',()=>{try{localStorage.setItem('paneleiro-cookie-notice','ok')}catch{}bar.remove()});
        document.body.append(bar);
      }
    }catch{}
    const top=document.createElement('button');top.className='ui-back-top';top.type='button';top.textContent='↑';top.setAttribute('aria-label','Voltar ao topo');top.hidden=true;
    document.body.append(top);const updateTop=()=>{top.hidden=scrollY<500};updateTop();window.addEventListener('scroll',updateTop,{passive:true});
    top.addEventListener('click',()=>window.scrollTo({top:0,behavior:reduce.matches?'instant':'smooth'}));
  }

  // Only hide content when the observer is installed. Once revealed it remains visible.
  const seen=new WeakSet(),queued=new Set()
  let observer=null
  if('IntersectionObserver' in window){
    observer=new IntersectionObserver(entries=>{
      for(const e of entries)if(e.isIntersecting){
        const target=e.target;queued.delete(target);observer.unobserve(target)
        target.classList.remove('ui-reveal-pending');target.classList.add('ui-reveal-in')
      }
    },{threshold:.06,rootMargin:'0px 0px 0px 0px'})
  }
  function observe(el){
    if(!observer||reduce.matches||seen.has(el))return
    seen.add(el)
    const r=el.getBoundingClientRect()
    // Content already in view should never disappear after a dynamic render.
    if(r.top<innerHeight&&r.bottom>0)return
    el.classList.add('ui-reveal-pending');queued.add(el);observer.observe(el)
  }
  function scan(root){if(root instanceof Element&&root.matches(revealSelector))observe(root);root.querySelectorAll?.(revealSelector).forEach(observe)}
  scan(document)
  if(observer&&'MutationObserver' in window)new MutationObserver(records=>{
    for(const r of records)for(const n of r.addedNodes)if(n instanceof Element&&!n.classList.contains('ui-spotlight-glow'))scan(n)
    for(const el of queued)if(!el.isConnected){observer.unobserve(el);queued.delete(el)}
  }).observe(document.body,{childList:true,subtree:true})
  document.addEventListener('focusin',e=>{const el=e.target.closest?.('.ui-reveal-pending');if(el){observer?.unobserve(el);queued.delete(el);el.classList.remove('ui-reveal-pending')}})
  reduce.addEventListener('change',()=>{if(reduce.matches){unlight();for(const el of queued){observer?.unobserve(el);el.classList.remove('ui-reveal-pending')}queued.clear()}else scan(document)})

  // Synthesized low-volume UI clicks; AudioContext is created only upon a user gesture.
  let enabled=true,context,last=0
  const soundKey='paneleiro-ui-sound'
  try{enabled=localStorage.getItem(soundKey)!=='off'}catch{}
  const Audio=window.AudioContext||window.webkitAudioContext
  let toggle
  function setSound(on){
    enabled=on
    if(toggle){toggle.setAttribute('aria-pressed',String(on));toggle.setAttribute('aria-label',on?'Desativar sons da interface':'Ativar sons da interface');toggle.title=toggle.getAttribute('aria-label')}
    try{localStorage.setItem(soundKey,on?'on':'off')}catch{}
  }
  function play(kind='click'){
    if(!enabled||!Audio)return
    const now=performance.now()
    if(now-last<75)return
    last=now
    try{
      context ||= new Audio()
      if(context.state==='suspended')void context.resume().catch(()=>{})
      if(context.state==='closed')return
      const t=context.currentTime,osc=context.createOscillator(),gain=context.createGain()
      osc.type='sine';osc.frequency.setValueAtTime(kind==='menu'?580:760,t);osc.frequency.exponentialRampToValueAtTime(kind==='menu'?820:470,t+.085)
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.045,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+.105)
      osc.connect(gain);gain.connect(context.destination);osc.start(t);osc.stop(t+.12)
      osc.onended=()=>{osc.disconnect();gain.disconnect()}
    }catch{/* An audio failure must never interrupt navigation or forms. */}
  }
  if(Audio){
    const theme=document.querySelector('[data-theme-toggle]')||document.querySelector('main > a[href="/admin"]')
    if(theme){
      toggle=document.createElement('button');toggle.type='button';toggle.className='ui-sound-toggle'
      toggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><g class="sound-on"><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/></g><g class="sound-off"><path d="m17 9 5 6m0-6-5 6"/></g></svg>'
      theme.after(toggle);setSound(enabled)
      toggle.addEventListener('click',()=>{setSound(!enabled);if(enabled)play('menu')})
    }
    document.addEventListener('click',e=>{
      const target=e.target.closest?.('button,a,summary,[role="button"]')
      if(!e.isTrusted||!target||target===toggle||target.disabled||target.getAttribute('aria-disabled')==='true')return
      play(target.matches('.nav-disclosure,[data-theme-toggle],.account-trigger')?'menu':'click')
    },true)
    window.addEventListener('storage',e=>{if(e.key===soundKey){enabled=e.newValue!=='off';if(toggle){toggle.setAttribute('aria-pressed',String(enabled));toggle.setAttribute('aria-label',enabled?'Desativar sons da interface':'Ativar sons da interface');toggle.title=toggle.getAttribute('aria-label')}}})
  }
})();

/* An explicitly illustrative chat; no network, credentials or real bot messages. */
(()=>{
  'use strict';
  const root=document.getElementById('demo-messages');
  if(!root)return;
  const commands=[...document.querySelectorAll('[data-demo]')],reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const examples={
    menu:{title:'Oi! O que vamos fazer hoje?',lines:['⌘ Administração','▧ Mídia e utilidades','✳ Resenha e jogos']},
    figaudio:{title:'Figurinha pronta!',lines:['Prévia ilustrativa de figurinha com áudio.'],media:true},
    fig:{title:'Figurinha pronta!',lines:['Imagem convertida em figurinha.'],media:true},
    quiz:{title:'🧠 Quiz!',lines:['Qual é o maior planeta do Sistema Solar?','A) Terra  B) Júpiter  C) Marte']},
    aura:{title:'✨ Seu saldo',lines:['Você tem 1.000 Aura (exemplo).']},
    velha:{title:'🎮 Jogo da velha',lines:['1  2  3','4  ❌  6','7  8  9','Escolha uma casa!']},
    cep:{title:'📍 Consulta de CEP',lines:['Exemplo de endereço: Diadema, SP.']},
    clima:{title:'☀️ Previsão do tempo',lines:['Exemplo: São Paulo, parcialmente nublado.']},
    traduzir:{title:'🌐 Tradução',lines:['Hello → Olá']},
    provavel:{title:'🎲 Probabilidade',lines:['Exemplo de resposta: 73% de chance.']},
    daily:{title:'🎁 Recompensa diária',lines:['Exemplo: você resgatou 500 Aura.']},
    adivinhe:{title:'🧩 Complete a palavra!',lines:['P _ N E L _ I R O','Dica: o bot que anima seu grupo.']}
  };
  let selected='menu',timer=0,bank=0;
  const banks=[['menu','figaudio','fig','adivinhe'],['quiz','aura','velha','daily'],['cep','clima','traduzir','provavel']];
  const icons={menu:'⌘',figaudio:'♫',fig:'▧',adivinhe:'✦',quiz:'🧠',aura:'✦',velha:'▦',daily:'🎁',cep:'⌖',clima:'☀',traduzir:'↔',provavel:'%'};
  function node(tag,cls,text){const e=document.createElement(tag);e.className=cls;if(text)e.textContent=text;return e}
  function play(name){
    if(!examples[name])return;
    selected=name;clearTimeout(timer);
    for(const b of commands)b.setAttribute('aria-pressed',String(b.dataset.demo===name));
    const caption=node('span','ui-demo-day','PRÉVIA DE CONVERSA'),user=node('div','ui-demo-message ui-demo-user','.'+name);
    if(name==='figaudio'||name==='fig')user.prepend(node('span','ui-demo-attachment',name==='figaudio'?'▧  vídeo.mp4':'▧  foto.png'));user.append(node('small','','agora ✓✓'));
    const typing=node('div','ui-demo-message ui-demo-typing');typing.setAttribute('aria-label','Bot digitando');for(let i=0;i<3;i++)typing.append(node('i',''));
    root.replaceChildren(caption,user,typing);
    const respond=()=>{const example=examples[name],reply=node('div','ui-demo-message ui-demo-bot');reply.append(node('strong','',example.title));if(example.media){const sticker=node('div','ui-demo-sticker'),img=node('img','');img.src='/assets/favicon.svg';img.alt='Logo Paneleiro';const waves=node('div','ui-demo-wave','▂▆▃▇▅▂▆▃▇▂');waves.setAttribute('aria-hidden','true');sticker.append(img);if(name==='figaudio')sticker.append(waves);reply.append(sticker)}for(const line of example.lines)reply.append(node('span','',line));reply.append(node('small','','agora'));typing.replaceWith(reply)};
    if(reduce.matches)respond();else timer=setTimeout(respond,900);
  }
  for(const b of commands)b.addEventListener('click',()=>play(b.dataset.demo));
  document.getElementById('demo-replay').addEventListener('click',()=>{bank=(bank+1)%banks.length;commands.forEach((b,i)=>{const name=banks[bank][i];b.dataset.demo=name;b.textContent=icons[name]+' .'+name});play(banks[bank][0])});
})();
