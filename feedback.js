/* Shared visual feedback. All messages use textContent; no HTML from APIs. */
(()=>{
  'use strict';
  const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
  const toasts=make('section','ui-toasts');toasts.setAttribute('aria-label','Notificações');document.body.append(toasts);
  let lastText='',lastAt=0;
  function toast(message,type='info'){
    const text=String(message||'Não foi possível continuar.');
    if(text===lastText&&Date.now()-lastAt<1400)return;
    lastText=text;lastAt=Date.now();
    const item=make('div','ui-toast ui-toast--'+type);item.setAttribute('role',type==='error'?'alert':'status');
    const icon=make('span','ui-toast-icon',({success:'✓',error:'!',info:'i'})[type]||'i');icon.setAttribute('aria-hidden','true');
    const copy=make('div','ui-toast-copy');copy.append(make('strong','',({success:'Tudo certo!',error:'Algo deu errado',info:'Paneleiro'})[type]),make('span','',text));
    const close=make('button','ui-toast-close','×');close.type='button';close.setAttribute('aria-label','Fechar notificação');let timer;
    function remove(){clearTimeout(timer);item.remove()}
    close.onclick=remove;item.append(icon,copy,close);toasts.append(item);
    while(toasts.children.length>4)toasts.firstElementChild.remove();
    const arm=()=>{clearTimeout(timer);timer=setTimeout(remove,type==='error'?8500:5200)};arm();
    item.addEventListener('mouseenter',()=>clearTimeout(timer));item.addEventListener('mouseleave',arm);
    item.addEventListener('focusin',()=>clearTimeout(timer));item.addEventListener('focusout',arm);
  }
  let active=null;
  function modal({title='Confirmar ação',message='',fields=[],confirmLabel='Confirmar',danger=false}={}){
    if(active)return Promise.resolve(null);
    return new Promise(resolve=>{
      const prior=document.activeElement,d=make('dialog','ui-modal'),form=make('form','ui-modal-form');active=d;
      d.setAttribute('aria-labelledby','ui-modal-title');
      const icon=make('span','ui-modal-icon',danger?'!':'✦');icon.setAttribute('aria-hidden','true');
      const heading=make('h2','',title);heading.id='ui-modal-title';
      form.append(icon,heading,make('p','ui-modal-message',message));
      for(const f of fields){const label=make('label','ui-modal-field',f.label),input=make(f.options?'select':'input');input.name=f.name;input.required=f.required!==false;if(f.options){for(const o of f.options)input.append(new Option(o.label,o.value));}else{input.type=f.type||'text';input.maxLength=f.maxLength||254;input.autocomplete='off'}input.value=f.value||'';label.append(input);form.append(label)}
      const validation=make('p','ui-modal-validation');validation.setAttribute('role','alert');validation.hidden=true;form.append(validation);
      form.addEventListener('input',()=>{validation.hidden=true});
      const actions=make('div','ui-modal-actions'),cancel=make('button','button button--outline','Cancelar'),ok=make('button','button '+(danger?'ui-danger':'button--primary'),confirmLabel);
      cancel.type='button';ok.type='submit';actions.append(cancel,ok);form.append(actions);d.append(form);document.body.append(d);
      let settled=false;function finish(value){if(settled)return;settled=true;active=null;d.close();d.remove();if(prior?.isConnected)prior.focus();resolve(value)}
      cancel.onclick=()=>finish(null);d.addEventListener('cancel',e=>{e.preventDefault();finish(null)});
      d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)finish(null)}});
      form.addEventListener('submit',e=>{e.preventDefault();finish(fields.length?Object.fromEntries(new FormData(form)):true)});
      d.showModal();(fields.length?form.querySelector('input,select'):cancel).focus();
    });
  }
  function loading(target,count=3){
    const root=typeof target==='string'?document.getElementById(target):target;
    if(!root)return ()=>{};
    const placeholder=make('div','ui-skeleton-list');placeholder.setAttribute('role','status');placeholder.setAttribute('aria-label','Carregando conteúdo');
    for(let i=0;i<count;i++){const card=make('div','ui-skeleton-card');card.setAttribute('aria-hidden','true');for(let j=0;j<3;j++)card.append(make('span','ui-skeleton-line'));placeholder.append(card)}
    root.setAttribute('aria-busy','true');root.append(placeholder);
    return ()=>{placeholder.remove();root.removeAttribute('aria-busy')};
  }
  // Keep HTML validation and server validation intact, but replace browser bubbles.
  let invalidFrame=false;
  document.addEventListener('invalid',e=>{e.preventDefault();if(invalidFrame)return;invalidFrame=true;const field=e.target;const msg=field.validationMessage||'Confira os campos destacados.';const validation=field.closest('.ui-modal')?.querySelector('.ui-modal-validation');if(validation){validation.textContent=msg;validation.hidden=false}else toast(msg,'error');field.focus();setTimeout(()=>invalidFrame=false,100)},true);
  window.PaneleiroUI={toast,modal,confirm:(message,options={})=>modal({message,...options}).then(Boolean),loading};

  // Short first-entry logo transition; no blocking on remote requests.
  if(document.body.classList.contains('living-site')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    let shown=false;try{shown=sessionStorage.getItem('paneleiro-intro')==='1';sessionStorage.setItem('paneleiro-intro','1')}catch{}
    if(!shown){
      const intro=make('div','ui-intro');intro.setAttribute('aria-hidden','true');
      const logo=make('img','');logo.src='/assets/favicon.svg';logo.alt='';intro.append(logo,make('strong','','PANELEIRO'),make('span','','CONECTANDO A CONVERSA'),make('div','ui-intro-progress'));document.body.append(intro);
      setTimeout(()=>intro.classList.add('ui-intro-out'),850);setTimeout(()=>intro.remove(),1250);
    }
  }
})();
