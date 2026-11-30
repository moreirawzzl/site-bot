// Paneleiro Connect v0.1 — Node.js 22+, Windows and Linux.
// No filesystem, shell, WhatsApp credentials, conversations or remote command execution.
const endpoint='https://site-bot-kappa.vercel.app/api/partner/heartbeat';
export function connect({token=process.env.PANELEIRO_API_KEY,metrics,onError=()=>{}}={}){
 if(!/^pnl_[a-f0-9]{64}$/.test(token||'')||typeof metrics!=='function')throw Error('Configure a chave e a função metrics.');
 let stopped=false,timer;
 const safe=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000000?n:0;
 async function tick(){if(stopped)return;try{const m=await metrics();const connection=['online','offline','connecting'].includes(m.connection)?m.connection:'offline';const response=await fetch(endpoint,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({connection,groups:safe(m.groups),commands:safe(m.commands)}),signal:AbortSignal.timeout(10000)});if(response.status===401){stopped=true;onError('Chave inválida ou revogada.');return;}if(!response.ok)throw Error('HTTP '+response.status);}catch(e){onError('Falha de sincronização: '+(e.name==='TimeoutError'?'timeout':'conexão ou resposta inválida'));}finally{if(!stopped){timer=setTimeout(tick,30000);timer.unref?.();}}}
 void tick();return ()=>{stopped=true;clearTimeout(timer);};
}
