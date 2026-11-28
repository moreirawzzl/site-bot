import {extra,extraNames} from './extra-commands.mjs';
import {randomInt} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
const catalog=JSON.parse(readFileSync(new URL('catalog.json',import.meta.url),'utf8'));
export const supported=[...["ping","cep","ddd","clima","cotacao","provavel","menu","info","oraculo","desculpa","caos","pergunta","pesquisar","dicionario","resumo"],...extraNames];
const aliases={shipo:'ship',maisprovavel:'quemprovavel',tradutor:'traduzir',brincar:'brincadeira',quemprovável:'quemprovavel',jogodavelha:'velha',rankingaura:'rankaura',auradodia:'rankaura',novorankingaura:'novaaura',novorankaura:'novaaura',provável:'provavel',cmdinfo:'info',comandoinfo:'info',sobre:'info',resumir:'resumo'};
const pick=a=>a[randomInt(a.length)];
const answers=[
 'Sim, mas só depois de consultar o conselho dos pombos.',
 'Não. O micro-ondas foi bem claro sobre isso.',
 'Talvez. Os dados caíram dentro de uma coxinha.',
 'Os sinais apontam para um cochilo estratégico.',
 'O universo está carregando em 2G. Pergunte de novo daqui a pouco.',
 'Com certeza, desde que ninguém mande áudio de oito minutos.',
 'Hoje não: o destino está em reunião e esqueceu de pôr no silencioso.',
 'A resposta é 42, mas o bot perdeu a pergunta no caminho.',
 'As estrelas recomendam um lanche antes de qualquer decisão.',
 'Sim. Uma capivara analisou os dados e aprovou.'
];
const excuses=[
 'Meu despertador tocou, eu respondi “já vou” e ele acreditou.',
 'Fui pegar água e acabei numa reunião com a geladeira.',
 'O chinelo saiu na frente e eu tive que esperar ele voltar.',
 'Minha internet caiu porque o roteador precisava pensar na vida.',
 'Eu estava chegando, mas o caminho virou uma missão secundária.',
 'Um pombo me pediu ajuda com uma planilha e não consegui negar.',
 'O relógio pulou um horário para testar minha atenção.',
 'Fiquei preso tentando lembrar por que entrei neste cômodo.'
];
const events=[
 'O grupo foi escolhido para testar uma geladeira que só abre depois de ouvir uma piada.',
 'Uma capivara acabou de ser nomeada síndica do universo e proibiu áudio sem contexto.',
 'Foi encontrado um portal na conversa: ele leva direto para a mensagem que ninguém respondeu.',
 'O grupo ganhou um campeonato mundial de abrir a geladeira e esquecer o que queria.',
 'Um extraterrestre entrou no grupo, leu o histórico e pediu para voltar para casa.',
 'A partir de agora, toda figurinha repetida vale como moeda oficial do grupo.',
 'O Wi-Fi foi promovido a administrador por manter a calma nos momentos difíceis.',
 'O grupo foi convocado para resolver um mistério: quem pegou o último pedaço de pizza imaginário?',
 'Uma reunião de pombos decidiu que hoje todo mundo merece um lanche.',
 'O bot tentou organizar o grupo e acabou criando uma fila para conversar com uma batata.'
];
const questions=[
 'Qual pequena coisa sempre melhora o seu dia?',
 'Se pudesse aprender uma habilidade agora, qual escolheria?',
 'Qual música você nunca pula quando toca?',
 'Prefere passar as férias na praia, na montanha ou numa cidade grande?',
 'Qual comida você escolheria para comer hoje?',
 'Que filme ou série você sempre recomenda para alguém?',
 'Qual era sua brincadeira favorita quando era criança?',
 'Que lugar você ainda sonha conhecer?',
 'Qual talento inútil você tem?',
 'Como seria um dia perfeito para você?',
 'Qual personagem de filme ou série seria uma boa companhia para viajar?',
 'Que hábito você gostaria de criar este ano?',
 'Qual foi a coisa mais engraçada que aconteceu com você recentemente?',
 'Se pudesse reviver um dia especial, qual seria?',
 'Qual sobremesa você escolheria agora?',
 'Você prefere acordar cedo ou dormir tarde?',
 'Qual jogo marcou sua infância?',
 'Que assunto faz você perder a noção do tempo conversando?',
 'Se pudesse ter um superpoder por um dia, qual seria?',
 'Qual conselho simples você sempre lembra?'
];
export function chatError(input){const text=String(input||'').trim();if(!text.startsWith('.'))return '🤖 E aí! Manda .menu pra conhecer meus comandos.';const name=text.split(/\s/)[0].slice(1).toLowerCase();const c=catalog.find(x=>x.name.toLowerCase()===name||x.aliases.includes(name));return c&&!supported.includes(c.name)?'⚠️ Esse comando ainda não está disponível aqui no navegador. Digite .menu.':!supported.includes(aliases[name]||name)?'❌ Comando não encontrado! Digite .menu para ver os comandos disponíveis.':'❌ Confira os argumentos do comando. Use .info '+name+'.';}

export function parse(input){
 if(typeof input!=='string'||input.length>500)throw Error('Comando inválido.');
 const m=input.trim().match(/^\.([^\s]+)(?:\s+(.*))?$/u);
 if(!m)throw Error('Use um comando iniciado por ponto.');
 const name=aliases[m[1].toLowerCase()]||m[1].toLowerCase(),q=(m[2]||'').trim();
 if(!supported.includes(name))throw Error('Comando não autorizado no navegador.');
 if(name==='ping'&&q||name==='cep'&&!/^\d{8}$/.test(q.replace(/[-\s]/g,''))||name==='ddd'&&!/^[1-9]\d$/.test(q)||name==='clima'&&(!q||q.length>100)||name==='cotacao'&&q&&(!/^[a-z]{3}$/i.test(q)||q.toUpperCase()==='BRL')||name==='provavel'&&!q||['info','pesquisar','dicionario','resumo'].includes(name)&&!q||name==='pesquisar'&&q.length>200||name==='dicionario'&&q.length>80)throw Error('Argumentos inválidos. Consulte o catálogo.');
 return {name,q};
}
async function json(url){const r=await fetch(url,{signal:AbortSignal.timeout(7000),redirect:'error',headers:{Accept:'application/json'}});if(!r.ok)throw Error('Consulta indisponível.');return r.json();}
export async function execute({name,q},userId){
 if(extraNames.includes(name))return extra(name,q,userId);
 switch(name){
 case 'menu': {const groups=new Map();for(const c of catalog){if(!groups.has(c.category))groups.set(c.category,[]);groups.get(c.category).push(c);}const sections=[...groups].filter(([k])=>!q||k.toLowerCase().includes(q.toLowerCase())).map(([k,v])=>'╭─ '+k.toUpperCase()+'\n'+v.map(c=>'│ '+(supported.includes(c.name)?'🟢':c.availability==='RESTRICTED'?'🔒':'⚪')+' .'+c.name+(c.verified===false?' (nome de arquivo; a confirmar)':' — '+c.description)+(c.aliases.length?' | aliases: '+c.aliases.map(a=>'.'+a).join(', '):'')).join('\n')+'\n╰────────────');return '🔴⚪⚫ BOT PANELEIRO\n🟢 Executor web • Prefixo: .\n🟢 Disponível | ⚪ Indisponível | 🔒 Restrito\n\n'+(sections.join('\n\n')||'Categoria não encontrada. Use .menu.')+'\n\n.info comando • Base Hiyuki / MisheruModz';}
 case 'info': {const n=q.replace(/^\./,'').toLowerCase();const c=catalog.find(c=>c.name.toLowerCase()===n||c.aliases.includes(n));return c?'ℹ️ INFO COMANDO\n\n.'+c.name+'\nCategoria: '+c.category+'\n'+c.description+'\nExemplo: '+c.example+'\n'+(supported.includes(c.name)?'Disponível na web':'Indisponível na web'):'❌ Comando "'+n+'" não encontrado!';}
 case 'oraculo':return '🔮 ORÁCULO DO CAOS\n\n'+(q?'Pergunta: '+q.slice(0,220)+'\n\n':'')+'Resposta: '+pick(answers)+'\n\n(brincadeira: não consulte o oráculo para decisões importantes)';
 case 'desculpa':return '📝 DESCULPA DO CAOS\n\n'+pick(excuses)+'\n\n(inventada pelo bot; use com responsabilidade 😅)';
 case 'caos':return '🌀 EVENTO ALEATÓRIO\n\n'+pick(events)+'\n\n(ficção oficial do caos)';
 case 'pergunta':return '💬 PERGUNTA PARA CONVERSAR\n\n'+(q||pick(questions));
 case 'pesquisar':{const u=new URL('https://pt.wikipedia.org/w/api.php');u.search=new URLSearchParams({action:'query',list:'search',srsearch:q,srlimit:'5',format:'json'});const d=await json(u);const items=d.query?.search||[];return '🔎 PESQUISA — '+q+'\n\n'+(items.length?items.map((x,i)=>(i+1)+'. '+x.title+'\n'+x.snippet.replace(/<[^>]+>/g,'')+'\nhttps://pt.wikipedia.org/?curid='+x.pageid).join('\n\n'):'Sem resultados na Wikipédia.');}
 case 'dicionario':{const d=await json('https://pt.wiktionary.org/api/rest_v1/page/definition/'+encodeURIComponent(q));const defs=(d.pt||[]).flatMap(x=>(x.definitions||[]).map(y=>String(y.definition||'').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' '))).filter(Boolean).slice(0,5);if(!defs.length)throw Error('Sem definição');return '📖 '+q+'\n\n'+defs.map((x,i)=>(i+1)+'. '+x).join('\n')+'\nFonte: Wikcionário (CC BY-SA)';}
 case 'resumo':{const sentences=q.match(/[^.!?\n]+[.!?]?/g)||[q];const words=s=>s.toLowerCase().match(/[\p{L}]{4,}/gu)||[];const freq=new Map();for(const w of words(q))freq.set(w,(freq.get(w)||0)+1);const ranked=sentences.map((s,i)=>({s:s.trim(),i,score:words(s).reduce((n,w)=>n+(freq.get(w)||0),0)/Math.sqrt(words(s).length||1)})).filter(x=>x.s);return '📝 RESUMO EXTRATIVO\n\n'+ranked.sort((a,b)=>b.score-a.score).slice(0,Math.min(5,Math.max(1,Math.ceil(ranked.length/3)))).sort((a,b)=>a.i-b.i).map(x=>x.s).join('\n\n');}

 case 'ping': {const t=performance.now();await Promise.resolve();return '🏓 Pong! Executor web ativo. Tempo interno: '+Math.max(0,performance.now()-t).toFixed(2)+' ms (não mede WhatsApp).';}
 case 'cep':{const d=await json('https://viacep.com.br/ws/'+q.replace(/[-\s]/g,'')+'/json/');if(d.erro)throw Error('CEP não encontrado.');return [d.logradouro,d.bairro,d.localidade+' - '+d.uf,d.cep].filter(Boolean).join('\n');}
 case 'ddd':{const d=await json('https://brasilapi.com.br/api/ddd/v1/'+q);return '📞 DDD '+q+'\nEstado: '+d.state+'\nCidades: '+d.cities.slice(0,35).join(', ')+(d.cities.length>35?'\n… e outras '+(d.cities.length-35):'');}
 case 'clima':{const g=await json('https://geocoding-api.open-meteo.com/v1/search?'+new URLSearchParams({name:q,count:'5',language:'pt'}));const a=g.results?.find(x=>x.country_code==='BR')||g.results?.[0];if(!a)throw Error('Cidade não encontrada.');const d=await json('https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({latitude:String(a.latitude),longitude:String(a.longitude),current:'temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m',timezone:'auto'}));const w=d.current;return [a.name,a.admin1,a.country].filter(Boolean).join(' - ')+'\nTemperatura: '+w.temperature_2m+' °C\nSensação: '+w.apparent_temperature+' °C\nUmidade: '+w.relative_humidity_2m+'%\nVento: '+w.wind_speed_10m+' km/h\nFonte: Open-Meteo';}
 case 'cotacao':{const c=(q||'USD').toUpperCase();const d=await json('https://economia.awesomeapi.com.br/json/last/'+c+'-BRL');const v=d[c+'BRL'];if(!v||!Number.isFinite(Number(v.bid)))throw Error('Cotação indisponível.');return '1 '+c+' = R$ '+Number(v.bid).toLocaleString('pt-BR',{maximumFractionDigits:4})+'\nFonte: AwesomeAPI';}
 case 'provavel':{const n=randomInt(1,101),f=Math.round(n/10);return '🔮 CENTRAL DE PROBABILIDADES\n\n'+q+'\n\n'+'▰'.repeat(f)+'▱'.repeat(10-f)+'  '+n+'%\nAleatório, só por diversão.';}
 default:throw Error('Comando bloqueado.');
 }
}