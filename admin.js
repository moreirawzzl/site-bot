const $=id=>document.getElementById(id);
let snapshot=null,busy=false,refreshing=false,apiAvailable=false,groupSignature='',metricsSignature='',auditSignature='',pendingLeave=new Map(),pendingPolicy=new Map();
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const fmt=n=>Number(n||0).toLocaleString('pt-BR'),date=v=>v?new Date(v).toLocaleString('pt-BR'):'—';
const access={trial:'Em teste',paid:'Pago',paused:'Pausado',expired:'Expirado',unassigned:'Sem plano'};
const statuses={online:'WhatsApp conectado',offline:'WhatsApp desconectado',connecting:'Conectando',stopped:'Bot parado',qr:'Aguardando QR'};
async function api(path,data){
 const r=await fetch('/api/admin/'+path,{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000),...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
 let j;try{j=await r.json()}catch{j={}}if(!r.ok)throw Object.assign(Error(j.error||'Falha na API (HTTP '+r.status+').'),{status:r.status});return j;
}
function metric(label,value,description,icon,live=null){
 const box=el('div',undefined,'metric admin-metric'),top=el('div',undefined,'admin-metric-top');const symbol=el('span',live===null?icon:'','admin-metric-icon');if(live!==null){symbol.classList.add('admin-metric-live');symbol.dataset.live=String(live);symbol.append(el('i'))}top.append(symbol,el('small',label));box.append(top,el('strong',value),el('span',description,'admin-metric-sub'));return box
}
function button(label,fn,cls='',disabled=false){const b=el('button',label,cls);b.type='button';b.disabled=disabled;b.onclick=fn;return b}
function syncState(g,connected){
 const acks=Array.isArray(g.sync_acks)?g.sync_acks:[];
 if(!connected)return 'offline';
 if(acks.length&&acks.every(a=>a.revision!==null&&Number(a.revision)>=Number(g.settings_revision)&&Date.now()-new Date(a.seen_at).getTime()<180000))return 'synced';
 return 'pending';
}
async function action(path,data,question){
 if(busy||!apiAvailable)return;busy=true;
 try{
  if(question&&!(await PaneleiroUI.confirm(question,{danger:['leave','unlink','pause','stop'].includes(data.action)})))return;
  if(!apiAvailable)throw Error('A API ficou indisponível. Atualize e tente novamente.');
  await api(path,data);
  if(data.action==='leave'){pendingLeave.set(data.jid,{at:Date.now(),instance:snapshot?.integration?.instance,session:snapshot?.status?.payload?.session});PaneleiroUI.toast('Ordem enviada. Aguardando confirmação do WhatsApp.','info')}
  else if(path==='group'){pendingPolicy.set(data.jid,Number(snapshot?.groups.find(g=>g.jid===data.jid)?.settings_revision||0)+1);PaneleiroUI.toast('Configuração gravada. Aguardando aplicação no bot.','info')}
  else PaneleiroUI.toast('Comando enviado ao agente.','info');
  $('notice').textContent='Pedido registrado — o status abaixo representa a confirmação real.';
  groupSignature='';await refresh(true);
 }catch(e){$('notice').textContent=e.message;PaneleiroUI.toast(e.message,'error')}finally{busy=false}
}
async function linkClient(g){
 const result=await PaneleiroUI.modal({title:g.client_email?'Alterar cliente':'Vincular cliente',message:'Defina o acesso de '+(g.name||g.jid)+'.',confirmLabel:'Salvar vínculo',fields:[{name:'email',label:'E-mail Google do cliente',type:'email',value:g.client_email||''},{name:'plan',label:'Plano',value:g.client_plan||'trial',options:[{label:'Teste • 5 dias',value:'trial'},{label:'Aluguel • 30 dias',value:'rent'},{label:'Compra',value:'buy'}]}]});
 if(result)await action('group',{jid:g.jid,action:'link',email:result.email.trim(),plan:result.plan},null)
}
function groupCard(g,connected,open){
 const name=g.name||g.jid,leaving=g.leave_status==='pending'||pendingLeave.has(g.jid),state=syncState(g,connected),card=el('article',undefined,'admin-group-card');card.dataset.jid=g.jid;
 const heading=el('div',undefined,'admin-group-heading'),icon=el('div',(name.trim().slice(0,2)||'GP').toUpperCase(),'admin-group-avatar'),titles=el('div',undefined,'admin-group-titles');
 const title=el('h3',name),presence=el('span',undefined,'admin-presence');presence.append(el('i'),el('span',connected?'Bot presente':'Presença registrada'));if(!connected)presence.dataset.offline='true';titles.append(title,presence);
 const badge=el('span',access[g.access]||'Sem plano','admin-access');badge.dataset.state=g.access;heading.append(icon,titles,badge);card.append(heading);
 const stats=el('div',undefined,'admin-group-stats');for(const [label,value] of [['Comandos',fmt(g.commands)],['Execução',fmt(Math.round(Number(g.elapsed_ms||0)/1000))+' s'],['Pesados',fmt(g.heavy)]]){const b=el('div');b.append(el('small',label),el('strong',value));stats.append(b)}card.append(stats);
 const info=el('div',undefined,'admin-group-info');const sync=el('span',leaving?'Saída solicitada…':state==='synced'?'✓ Aplicado no bot':state==='offline'?'Aguardando conexão':'⟳ Sincronizando','admin-group-sync');sync.dataset.state=leaving?'pending':state;info.append(sync,el('small','Último comando: '+date(g.last_command)));card.append(info);
 if(g.client_email){const client=el('div',undefined,'admin-group-client');client.append(el('span','CLIENTE'),el('strong',g.client_email),el('small',g.client_plan==='rent'?'Aluguel • até '+date(g.client_until):g.client_plan==='trial'?'Teste • até '+date(g.trial_end):'Compra'));card.append(client)}
 const primary=el('div',undefined,'admin-group-actions');
 primary.append(button('Gerenciar comandos',()=>location.assign('/cliente?grupo='+encodeURIComponent(g.jid)+'&aba=commands'),'admin-action-primary',leaving),button(g.client_email?'Alterar cliente':'Vincular cliente',()=>linkClient(g),'',leaving));
 card.append(primary);
 const detail=el('details',undefined,'admin-group-options');detail.open=open;const summary=el('summary','Mais ações');detail.append(summary);
 const options=el('div',undefined,'admin-group-more');for(const [a,l] of [['trial','Teste de 5 dias'],['paid','Marcar pago'],[g.paused?'resume':'pause',g.paused?'Retomar acesso':'Pausar acesso']])options.append(button(l,()=>action('group',{jid:g.jid,action:a},l+' para '+name+'?'),'',leaving));
 if(g.client_email)options.append(button('Remover cliente',()=>action('group',{jid:g.jid,action:'unlink'},'Remover acesso do cliente?'),'',leaving));
 options.append(button(leaving?'Saída pendente':'Retirar bot do grupo',()=>action('group',{jid:g.jid,action:'leave'},'Retirar o bot de '+name+'? Para voltar, será necessário adicioná-lo novamente.'),'leave-group',leaving));
 detail.append(options);card.append(detail);
 if(g.leave_status==='failed'||g.leave_status==='expired')card.append(el('p','A última solicitação de saída não foi confirmada. Tente novamente.','admin-group-warning'));
 return card;
}
function renderPower(status,control,integration){
 const fresh=integration?.fresh===true,p=status?.payload;
 const state=!fresh?'unknown':p?.connection==='online'&&p.worker?'on':p?.connection==='stopped'&&!p.worker?'off':'waiting';
 const panel=$('power-controls');panel.dataset.power=state;
 panel.querySelector('[data-control=start]').setAttribute('aria-pressed',String(state==='on'));
 panel.querySelector('[data-control=stop]').setAttribute('aria-pressed',String(state==='off'));
 const requested=control?.running===true?'ON':control?.running===false?'OFF':null;
 $('power-label').textContent=state==='on'?(requested==='OFF'?'Ligado · desligando…':'Ligado'):state==='off'?(requested==='ON'?'Desligado · ligando…':'Desligado'):state==='waiting'?'Aguardando conexão':'Sem sinal do agente';
}
function render(){
 if(!snapshot)return;
 const {status,control,groups,audit,integration}=snapshot,fresh=!!integration?.fresh,connected=fresh&&status?.payload?.connection==='online';
 renderPower(status,control,integration);
 const ready=connected&&integration?.inventoryReady===true;const present=connected?groups.filter(g=>g.present===true):[];
 for(const [jid,job] of pendingLeave){if(!connected)continue;const g=present.find(g=>g.jid===jid);if(job.instance!==integration.instance||job.session!==status?.payload?.session){pendingLeave.delete(jid);PaneleiroUI.toast('Sessão do WhatsApp mudou. Confira o grupo novamente.','info')}else if(!g){pendingLeave.delete(jid);PaneleiroUI.toast('Grupo removido do inventário atual.','success')}else if(['failed','expired'].includes(g.leave_status)){pendingLeave.delete(jid);PaneleiroUI.toast('O WhatsApp não confirmou a saída.','error')}}
 for(const [jid,revision] of pendingPolicy){const g=present.find(g=>g.jid===jid);if(!g)pendingPolicy.delete(jid);else if(Number(g.settings_revision)>=revision&&syncState(g,connected)==='synced'){pendingPolicy.delete(jid);PaneleiroUI.toast('Alteração aplicada no bot.','success')}}
 $('connection').textContent=(fresh?(statuses[status?.payload?.connection]||'Estado desconhecido'):'Sem sinal recente do agente')+' • Desejado: '+(control.running?'ligado':'desligado');
 $('integration-state').textContent=!integration?.configured?'Integração não configurada no servidor.':!fresh?'API ativa • agente sem sinal recente.':connected?(ready?'API ativa • WhatsApp conectado • inventário atual confirmado.':'WhatsApp conectado • sincronizando a lista de grupos.'):'API ativa • agente conectado, WhatsApp '+(status?.payload?.connection||'indisponível')+'.';
 $('integration-state').dataset.state=ready?'online':fresh?'waiting':'offline';
 $('dashboard-sync').textContent='Último sinal: '+date(integration?.lastSeen)+' • painel atualizado em '+date(integration?.serverTime);
 const metrics=[['Grupos presentes',ready?fmt(present.length):present.length?fmt(present.length)+'+':'—',ready?'Presença confirmada':present.length?'Confirmados até agora':'Aguardando sincronização','●',connected],['Comandos',ready?fmt(present.reduce((n,g)=>n+Number(g.commands||0),0)):'—','Nos grupos atuais','⌘'],['Testes ativos',ready?fmt(present.filter(g=>g.access==='trial').length):'—','Acesso temporário','◷'],['Planos pagos',ready?fmt(present.filter(g=>g.access==='paid').length):'—','Grupos ativos pagos','✓'],['Memória RAM',fresh?fmt(Math.round(Number(status?.payload?.rss||0)/1048576))+' MB':'—','Processo do bot','▥']];
 const mSig=JSON.stringify(metrics);if(mSig!==metricsSignature){metricsSignature=mSig;$('metrics').replaceChildren(...metrics.map(v=>metric(...v)))}
 const q=$('search-groups').value.toLowerCase(),filtered=present.filter(g=>(g.name+' '+g.jid).toLowerCase().includes(q));$('group-count').textContent=ready?filtered.length+' de '+present.length+' grupos':present.length?filtered.length+' grupos confirmados • buscando os demais':'Sincronizando grupos…';
 const gs=JSON.stringify([connected,q,filtered.map(g=>[g.jid,g.name,g.commands,g.elapsed_ms,g.heavy,g.last_command,g.access,g.client_email,g.client_plan,g.client_until,g.trial_end,g.leave_status,g.paused,syncState(g,connected),pendingLeave.has(g.jid)])]);
 if(gs!==groupSignature){groupSignature=gs;const open=new Set([...$('groups').querySelectorAll('details[open]')].map(d=>d.closest('[data-jid]').dataset.jid));$('groups').replaceChildren(...filtered.map(g=>groupCard(g,connected,open.has(g.jid))));if(!filtered.length){const empty=el('div',undefined,'admin-group-empty');empty.append(el('strong',q?'Nenhum grupo encontrado':ready?'Nenhum grupo presente':'Sincronizando grupos'),el('p',q?'Tente outro nome.':ready?'A sessão atual não participa de nenhum grupo.':'Aguardando a confirmação dos grupos na sessão atual do WhatsApp.'));$('groups').append(empty)}}
 const as=JSON.stringify(audit);if(as!==auditSignature){auditSignature=as;$('audit').replaceChildren(...audit.map(a=>el('p',date(a.created_at)+' • '+a.action+(a.target?' • '+a.target:''))))}
}
function disableActions(){apiAvailable=false;renderPower(null,null,null);document.querySelectorAll('[data-control],#groups button').forEach(b=>b.disabled=true)}
async function refresh(force=false){
 if(refreshing){if(!force)return;while(refreshing)await new Promise(r=>setTimeout(r,80));}
 refreshing=true;const done=snapshot?()=>{}:PaneleiroUI.loading('gate',2);
 $('admin-retry').hidden=true;$('admin-relogin').hidden=true;
 try{
  const data=await api('dashboard');if(!data.control||!Array.isArray(data.groups)||!Array.isArray(data.audit)||!data.integration)throw Error('Resposta incompleta da API administrativa.');
  if(!apiAvailable)groupSignature='';apiAvailable=true;snapshot=data;$('gate').hidden=true;$('dashboard').hidden=false;render();document.querySelectorAll('[data-control]').forEach(b=>b.disabled=false);
 }catch(e){disableActions();if(e.status===401||e.status===403){snapshot=null;groupSignature=metricsSignature=auditSignature='';$('dashboard').hidden=true;$('metrics').replaceChildren();$('groups').replaceChildren();$('audit').replaceChildren();$('gate').hidden=false;$('message').textContent='Sessão encerrada ou conta sem autorização administrativa.';$('admin-relogin').hidden=false;}
  else if(snapshot){$('groups').replaceChildren();$('metrics').replaceChildren();$('group-count').textContent='Aguardando sincronização';groupSignature=metricsSignature='';$('integration-state').textContent='API indisponível • aguardando confirmação da sessão. Dados anteriores ocultos.';$('integration-state').dataset.state='offline';$('dashboard-sync').textContent='Última atualização: '+date(snapshot.integration?.serverTime);}
  else{$('gate').hidden=false;$('dashboard').hidden=true;$('message').textContent=e.message;$('admin-retry').hidden=false;}
 }finally{done();refreshing=false}
}
document.querySelectorAll('[data-control]').forEach(b=>b.onclick=()=>action('control',{action:b.dataset.control},'Confirmar '+b.getAttribute('aria-label')+'?'));
$('reload').onclick=()=>refresh(true);$('admin-retry').onclick=()=>refresh(true);$('search-groups').oninput=()=>{if(apiAvailable)render()};
window.addEventListener('online',()=>refresh());document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh()});refresh();setInterval(()=>{if(document.visibilityState==='visible')refresh()},2500);
