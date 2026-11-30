// Edite estes campos quando definir os preços e o canal comercial.
// WhatsApp: use DDI + DDD + número, apenas dígitos. Exemplo de formato: 5511999999999.
const SITE_CONFIG = {
  whatsapp: "5511978912732",
  email: "",
  prices: {
    rent: "A combinar",
    buy: "A combinar",
  },
};

const menuToggle = document.querySelector(".menu-toggle");
const mainNav = document.querySelector(".main-nav");

menuToggle?.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Abrir menu" : "Fechar menu");
  mainNav?.classList.toggle("is-open", !isOpen);
});

mainNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    menuToggle?.setAttribute("aria-expanded", "false");
    menuToggle?.setAttribute("aria-label", "Abrir menu");
    mainNav.classList.remove("is-open");
  });
});

document.querySelectorAll("[data-price]").forEach((price) => {
  const key = price.dataset.price;
  if (SITE_CONFIG.prices[key]) price.textContent = SITE_CONFIG.prices[key];
});

document.querySelectorAll("[data-interest]").forEach((link) => {
  link.addEventListener("click", () => {
    const select = document.querySelector("#interest");
    if (select) select.value = link.dataset.interest;
  });
});

const interestForm = document.querySelector("#interest-form");
const feedback = document.querySelector("#form-feedback");

interestForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!interestForm.reportValidity()) return;

  const formData = new FormData(interestForm);
  const name = String(formData.get("name") || "").trim();
  const interest = String(formData.get("interest") || "duvida");
  const note = String(formData.get("message") || "").trim();
  const interestLabel = interest === "duvida" ? "conhecer melhor o projeto" : interest === "socio" ? "conversar sobre uma proposta de sociedade ou parceria" : `conversar sobre ${interest}`;
  const message = [
    `Olá! Meu nome é ${name} e gostaria de ${interestLabel} do BOT Paneleiro.`,
    note ? `\n\nMensagem: ${note}` : "",
  ].join("");

  const whatsapp = SITE_CONFIG.whatsapp.replace(/\D/g, "");
  if (whatsapp) {
    window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
    feedback.textContent = "Sua mensagem está pronta no WhatsApp. É só revisar e enviar.";
    return;
  }

  if (SITE_CONFIG.email.trim()) {
    const subject = encodeURIComponent(`Interesse no BOT Paneleiro — ${interest}`);
    window.location.href = `mailto:${SITE_CONFIG.email.trim()}?subject=${subject}&body=${encodeURIComponent(message)}`;
    feedback.textContent = "Sua mensagem está pronta no aplicativo de e-mail.";
    return;
  }

  try {
    await navigator.clipboard.writeText(message);
    feedback.textContent = "Mensagem copiada. Adicione o WhatsApp ou e-mail comercial em script.js para ativar o envio direto.";
  } catch {
    feedback.textContent = "Adicione o WhatsApp ou e-mail comercial em script.js para ativar o envio direto.";
  }
});

document.querySelector("#year").textContent = new Date().getFullYear();

// Preselect the offer chosen from the chat quota notice.
const initialInterest=new URLSearchParams(window.location.search).get('interest');
if(['compra','aluguel','socio'].includes(initialInterest)){const select=document.querySelector('#interest');if(select)select.value=initialInterest;}

const robotDialog=document.querySelector('#robot-login'),robotForm=document.querySelector('#robot-form'),robotStatus=document.querySelector('#robot-status');
async function robotApi(path,body){const res=await fetch('/api/'+path,{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const result=await res.json();if(!res.ok)throw Error(result.error||'Não foi possível continuar.');return result;}
document.querySelectorAll('[data-test-robot]').forEach(link=>link.addEventListener('click',async e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();robotStatus.textContent='Verificando sessão…';try{const j=await robotApi('me');robotDialog.querySelector('.google-auth').hidden=!j.googleEnabled;robotDialog.querySelector('.robot-register').hidden=!j.emailEnabled;document.querySelector('#robot-forgot').hidden=!j.emailEnabled;if(j.user){location.assign('/converse');return;}if(!robotDialog.open)robotDialog.showModal();robotStatus.textContent='';document.querySelector('#robot-email').focus();}catch{if(!robotDialog.open)robotDialog.showModal();robotStatus.textContent='Não foi possível verificar sua sessão. Tente novamente.';}}));
document.querySelector('#robot-close').addEventListener('click',()=>robotDialog.close());
robotForm.addEventListener('submit',async e=>{e.preventDefault();const button=robotForm.querySelector('button');if(button.disabled)return;button.disabled=true;robotStatus.textContent='Entrando…';try{await robotApi('login',Object.fromEntries(new FormData(robotForm)));robotForm.reset();location.assign('/converse?welcome=1');}catch(err){robotStatus.textContent=err.message;}finally{button.disabled=false;}});

fetch('catalog.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(c=>{if(Array.isArray(c)){const el=document.querySelector('#public-command-count strong');if(el)el.textContent=new Set(c.map(x=>x.name.toLowerCase())).size+' comandos no catálogo';}}).catch(()=>{});

const resetForm=document.querySelector('#robot-reset');function resetView(){resetForm.hidden=false;robotForm.hidden=true;document.querySelector('#robot-forgot').hidden=true;}document.querySelector('#robot-forgot').addEventListener('click',resetView);document.querySelector('#robot-send-code').addEventListener('click',async()=>{try{const j=await robotApi('password-reset/request',{email:resetForm.elements.email.value});robotStatus.textContent=j.message;}catch(e){robotStatus.textContent=e.message;}});resetForm.addEventListener('submit',async e=>{e.preventDefault();try{await robotApi('password-reset/confirm',Object.fromEntries(new FormData(resetForm)));resetForm.reset();resetForm.hidden=true;robotForm.hidden=false;document.querySelector('#robot-forgot').hidden=false;robotStatus.textContent='Senha redefinida. Entre novamente.';}catch(e){robotStatus.textContent=e.message;}});const authError=new URLSearchParams(location.search).get('authError');if(authError){robotDialog.showModal();if(authError==='reset')resetView();else robotStatus.textContent=({existing:'Já existe uma conta com esse e-mail. Entre com sua senha ou recupere o acesso.', 'google-config':'Login com Google ainda não configurado no servidor.',google:'Não foi possível autenticar com Google. Tente novamente.'})[authError]||'Não foi possível entrar.';}

document.querySelectorAll('[data-password]').forEach(b=>b.addEventListener('click',()=>{const input=document.getElementById(b.dataset.password);input.type=input.type==='password'?'text':'password';b.textContent=input.type==='password'?'Mostrar':'Ocultar';}));

/* Decorative animation only: no API calls, no personal data, no external runtime. */
(()=>{
 const canvas=document.querySelector('#particle-field');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 if(!canvas)return;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 let width=0,height=0,particles=[],frame=0,last=0,mouse={x:-1000,y:-1000};
 const resize=()=>{width=innerWidth;height=innerHeight;const dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);const n=Math.min(72,Math.max(22,Math.floor(width/23)));particles=Array.from({length:n},()=>({x:Math.random()*width,y:Math.random()*height,vx:(Math.random()-.5)*1.1,vy:(Math.random()-.5)*1.1,r:Math.random()*1.8+.6}));};
 function draw(t){frame=0;if(reduced.matches||document.hidden)return;const dt=Math.min(2,(t-last)/16.67||1);last=t;ctx.clearRect(0,0,width,height);const light=document.documentElement.dataset.theme==='light';for(let i=0;i<particles.length;i++){const p=particles[i];const mx=mouse.x-p.x,my=mouse.y-p.y,md=Math.hypot(mx,my);const pull=md>10&&md<180?.32*(1-md/180):0;p.x=(p.x+(p.vx+mx/Math.max(md,1)*pull)*dt+width)%width;p.y=(p.y+(p.vy+my/Math.max(md,1)*pull)*dt+height)%height;ctx.fillStyle=light?'rgba(101,70,187,.4)':'rgba(182,154,255,.65)';ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();for(let j=i+1;j<particles.length;j++){const q=particles[j],d=Math.hypot(p.x-q.x,p.y-q.y);if(d<112){ctx.strokeStyle=light?'rgba(101,70,187,'+(.13*(1-d/112))+')':'rgba(169,151,255,'+(.23*(1-d/112))+')';ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();}}const d=Math.hypot(p.x-mouse.x,p.y-mouse.y);if(d<150){ctx.strokeStyle='rgba(167,139,250,'+(.35*(1-d/150))+')';ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(mouse.x,mouse.y);ctx.stroke();}}frame=requestAnimationFrame(draw);}
 function sync(){if(frame)cancelAnimationFrame(frame);frame=0;if(!reduced.matches&&!document.hidden){last=performance.now();frame=requestAnimationFrame(draw);}else ctx.clearRect(0,0,width,height);}
 resize();sync();addEventListener('resize',()=>{resize();sync();},{passive:true});addEventListener('pointermove',e=>{mouse={x:e.clientX,y:e.clientY};},{passive:true});document.addEventListener('visibilitychange',sync);document.addEventListener('pointerleave',()=>{mouse={x:-1000,y:-1000};},{passive:true});reduced.addEventListener('change',sync);
 if('IntersectionObserver' in window&&!reduced.matches){const io=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.classList.add('motion-visible');io.unobserve(e.target);}},{threshold:.08});document.querySelectorAll('.section-intro,.feature-card,.offer-card,.step-item,.faq-item,.partner-card,.contact-card').forEach(el=>{el.classList.add('motion-reveal');io.observe(el);});}
})();

/* Account disclosure: same-origin APIs, no credentials or linking codes in browser storage. */
(()=>{
const $=id=>document.getElementById(id),root=$('home-account'),trigger=$('account-trigger'),panel=$('account-dropdown'),feedback=$('account-feedback');if(!root)return;
let generation=0;
const setOpen=open=>{panel.hidden=!open;trigger.setAttribute('aria-expanded',String(open));if(open&&mainNav?.classList.contains('is-open')){mainNav.classList.remove('is-open');menuToggle?.setAttribute('aria-expanded','false');menuToggle?.setAttribute('aria-label','Abrir menu');}};
trigger.addEventListener('click',()=>{const open=panel.hidden;setOpen(open);if(open)refresh();});
document.addEventListener('click',e=>{if(!root.contains(e.target))setOpen(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){setOpen(false);trigger.focus()}});
function photo(value){const img=$('account-photo');if(typeof value==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)){img.src=value;img.hidden=false;}else{img.removeAttribute('src');img.hidden=true;}}
async function refresh(){const current=++generation;try{const d=await robotApi('me');if(current!==generation)return;const u=d.user;const business=$('my-paneleiro-nav');business.hidden=!(u?.admin||u?.client);business.href=u?.admin?'/admin':'/cliente';$('account-member').hidden=!u;$('account-guest').hidden=!!u;$('account-guest').querySelector('a').hidden=!d.googleEnabled;if(!u){$('account-greeting').textContent='Minha conta';$('account-initial').textContent='P';$('account-name').textContent='Bem-vindo';$('account-description').textContent='Entre para acessar seu perfil.';photo(null);return;}const name=u.displayName||u.username||'Jogador';$('account-greeting').textContent='Olá, '+name.trim().split(/\s+/)[0];$('account-name').textContent=name;$('account-initial').textContent=name.trim()[0]?.toUpperCase()||'P';$('account-description').textContent='Sua conta Paneleiro';$('account-client').hidden=!u.client;$('account-admin').hidden=!u.admin;$('account-link-block').hidden=true;$('account-player-summary').hidden=true;$('account-link-status').textContent='Consultando vínculo...';try{const p=await robotApi('profile/me');if(current!==generation)return;photo(p.avatar);$('account-link-status').textContent=p.linked?'✓ WhatsApp vinculado':'WhatsApp ainda não vinculado';$('account-link-block').hidden=p.linked;$('account-player-summary').hidden=!p.linked;if(p.linked){const xp=Number(p.stats?.xp)||0;$('account-level').textContent='Nível '+(1+Math.floor(xp/1000));$('account-xp').textContent=xp.toLocaleString('pt-BR')+' XP';}}catch(e){if(current===generation)$('account-link-status').textContent=e.message||'Não foi possível consultar o vínculo.';}}catch(e){if(current===generation){$('my-paneleiro-nav').hidden=true;feedback.textContent='Não foi possível consultar sua sessão. Tente novamente.';}}}
$('account-claim').addEventListener('submit',async e=>{e.preventDefault();const button=e.currentTarget.querySelector('button'),code=$('account-code').value.trim().toLowerCase().replace(/\s+/g,'');if(!/^[a-f0-9]{32}$/.test(code)){feedback.textContent='Confira o código de 32 caracteres recebido no WhatsApp.';return;}button.disabled=true;feedback.textContent='Validando…';try{await robotApi('profile/claim',{code});$('account-code').value='';feedback.textContent='WhatsApp vinculado!';await refresh()}catch(e){feedback.textContent=e.message}finally{button.disabled=false}});
$('account-logout').addEventListener('click',async()=>{const b=$('account-logout');b.disabled=true;try{await robotApi('logout',{});generation++;location.assign('/');}catch(e){feedback.textContent=e.message;b.disabled=false}});
refresh();if(new URLSearchParams(location.search).get('account')==='1')setOpen(true);
})();
