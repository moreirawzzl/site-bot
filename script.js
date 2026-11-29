// Edite estes campos quando definir os preços e o canal comercial.
// WhatsApp: use DDI + DDD + número, apenas dígitos. Exemplo de formato: 5511999999999.
const SITE_CONFIG = {
  whatsapp: "",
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
  const interestLabel = interest === "duvida" ? "conhecer melhor o projeto" : `conversar sobre ${interest}`;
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
if(['compra','aluguel'].includes(initialInterest)){const select=document.querySelector('#interest');if(select)select.value=initialInterest;}

const robotDialog=document.querySelector('#robot-login'),robotForm=document.querySelector('#robot-form'),robotStatus=document.querySelector('#robot-status');
async function robotApi(path,body){const res=await fetch('/api/'+path,{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const result=await res.json();if(!res.ok)throw Error(result.error||'Não foi possível continuar.');return result;}
document.querySelectorAll('[data-test-robot]').forEach(link=>link.addEventListener('click',async e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();robotStatus.textContent='Verificando sessão…';try{const j=await robotApi('me');robotDialog.querySelector('.google-auth').hidden=!j.googleEnabled;robotDialog.querySelector('.robot-register').hidden=!j.emailEnabled;document.querySelector('#robot-forgot').hidden=!j.emailEnabled;if(j.user){location.assign('converse.html');return;}if(!robotDialog.open)robotDialog.showModal();robotStatus.textContent='';document.querySelector('#robot-email').focus();}catch{if(!robotDialog.open)robotDialog.showModal();robotStatus.textContent='Não foi possível verificar sua sessão. Tente novamente.';}}));
document.querySelector('#robot-close').addEventListener('click',()=>robotDialog.close());
robotForm.addEventListener('submit',async e=>{e.preventDefault();const button=robotForm.querySelector('button');if(button.disabled)return;button.disabled=true;robotStatus.textContent='Entrando…';try{await robotApi('login',Object.fromEntries(new FormData(robotForm)));robotForm.reset();location.assign('converse.html?welcome=1');}catch(err){robotStatus.textContent=err.message;}finally{button.disabled=false;}});

fetch('catalog.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(c=>{if(Array.isArray(c)){const el=document.querySelector('#public-command-count strong');if(el)el.textContent=new Set(c.map(x=>x.name.toLowerCase())).size+' comandos no catálogo';}}).catch(()=>{});

const resetForm=document.querySelector('#robot-reset');function resetView(){resetForm.hidden=false;robotForm.hidden=true;document.querySelector('#robot-forgot').hidden=true;}document.querySelector('#robot-forgot').addEventListener('click',resetView);document.querySelector('#robot-send-code').addEventListener('click',async()=>{try{const j=await robotApi('password-reset/request',{email:resetForm.elements.email.value});robotStatus.textContent=j.message;}catch(e){robotStatus.textContent=e.message;}});resetForm.addEventListener('submit',async e=>{e.preventDefault();try{await robotApi('password-reset/confirm',Object.fromEntries(new FormData(resetForm)));resetForm.reset();resetForm.hidden=true;robotForm.hidden=false;document.querySelector('#robot-forgot').hidden=false;robotStatus.textContent='Senha redefinida. Entre novamente.';}catch(e){robotStatus.textContent=e.message;}});const authError=new URLSearchParams(location.search).get('authError');if(authError){robotDialog.showModal();if(authError==='reset')resetView();else robotStatus.textContent=({existing:'Já existe uma conta com esse e-mail. Entre com sua senha ou recupere o acesso.', 'google-config':'Login com Google ainda não configurado no servidor.',google:'Não foi possível autenticar com Google. Tente novamente.'})[authError]||'Não foi possível entrar.';}

document.querySelectorAll('[data-password]').forEach(b=>b.addEventListener('click',()=>{const input=document.getElementById(b.dataset.password);input.type=input.type==='password'?'text':'password';b.textContent=input.type==='password'?'Mostrar':'Ocultar';}));
