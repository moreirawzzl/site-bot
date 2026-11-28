import {randomInt} from 'node:crypto';
import {performance} from 'node:perf_hooks';
export const supported=['ping','cep','ddd','clima','cotacao','provavel'];
export function parse(input){
 if(typeof input!=='string'||input.length>500)throw Error('Comando inválido.');
 const m=input.trim().match(/^\.([^\s]+)(?:\s+(.*))?$/u);
 if(!m)throw Error('Use um comando iniciado por ponto.');
 const name=m[1].toLowerCase()==='provável'?'provavel':m[1].toLowerCase(),q=(m[2]||'').trim();
 if(!supported.includes(name))throw Error('Comando não autorizado no navegador.');
 if(name==='ping'&&q||name==='cep'&&!/^\d{8}$/.test(q.replace(/[-\s]/g,''))||name==='ddd'&&!/^[1-9]\d$/.test(q)||name==='clima'&&(!q||q.length>100)||name==='cotacao'&&q&&(!/^[a-z]{3}$/i.test(q)||q.toUpperCase()==='BRL')||name==='provavel'&&!q)throw Error('Argumentos inválidos. Consulte o catálogo.');
 return {name,q};
}
async function json(url){const r=await fetch(url,{signal:AbortSignal.timeout(7000),redirect:'error',headers:{Accept:'application/json'}});if(!r.ok)throw Error('Consulta indisponível.');return r.json();}
export async function execute({name,q}){
 switch(name){
 case 'ping': {const t=performance.now();await Promise.resolve();return '🏓 Pong! Executor web ativo. Tempo interno: '+Math.max(0,performance.now()-t).toFixed(2)+' ms (não mede WhatsApp).';}
 case 'cep':{const d=await json('https://viacep.com.br/ws/'+q.replace(/[-\s]/g,'')+'/json/');if(d.erro)throw Error('CEP não encontrado.');return [d.logradouro,d.bairro,d.localidade+' - '+d.uf,d.cep].filter(Boolean).join('\n');}
 case 'ddd':{const d=await json('https://brasilapi.com.br/api/ddd/v1/'+q);return '📞 DDD '+q+'\nEstado: '+d.state+'\nCidades: '+d.cities.slice(0,35).join(', ')+(d.cities.length>35?'\n… e outras '+(d.cities.length-35):'');}
 case 'clima':{const g=await json('https://geocoding-api.open-meteo.com/v1/search?'+new URLSearchParams({name:q,count:'5',language:'pt'}));const a=g.results?.find(x=>x.country_code==='BR')||g.results?.[0];if(!a)throw Error('Cidade não encontrada.');const d=await json('https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({latitude:String(a.latitude),longitude:String(a.longitude),current:'temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m',timezone:'auto'}));const w=d.current;return [a.name,a.admin1,a.country].filter(Boolean).join(' - ')+'\nTemperatura: '+w.temperature_2m+' °C\nSensação: '+w.apparent_temperature+' °C\nUmidade: '+w.relative_humidity_2m+'%\nVento: '+w.wind_speed_10m+' km/h\nFonte: Open-Meteo';}
 case 'cotacao':{const c=(q||'USD').toUpperCase();const d=await json('https://economia.awesomeapi.com.br/json/last/'+c+'-BRL');const v=d[c+'BRL'];if(!v||!Number.isFinite(Number(v.bid)))throw Error('Cotação indisponível.');return '1 '+c+' = R$ '+Number(v.bid).toLocaleString('pt-BR',{maximumFractionDigits:4})+'\nFonte: AwesomeAPI';}
 case 'provavel':{const n=randomInt(1,101),f=Math.round(n/10);return '🔮 CENTRAL DE PROBABILIDADES\n\n'+q+'\n\n'+'▰'.repeat(f)+'▱'.repeat(10-f)+'  '+n+'%\nAleatório, só por diversão.';}
 default:throw Error('Comando bloqueado.');
 }
}