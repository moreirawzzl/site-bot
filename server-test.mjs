import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomBytes,timingSafeEqual,createHash} from 'node:crypto';
import {parse,execute,supported} from './executor.mjs';
const port=3002,origin='http://localhost:'+port;
const email='teste@paneleiro.local',password=randomBytes(12).toString('hex');
const digest=x=>createHash('sha256').update(x).digest();
let remaining=5,session=null,attempts=0,windowStart=Date.now(),pending=false;
const history=new Map();
const assets=new Map([['/','index.html'],['/index.html','index.html'],['/converse','converse.html'],['/converse.html','converse.html'],['/styles.css','styles.css'],['/script.js','script.js'],['/converse.css','converse.css'],['/converse.js','converse.js'],['/catalog.json','catalog.json'],['/assets/favicon.svg','assets/favicon.svg'],['/assets/paneleiro-banner.svg','assets/paneleiro-banner.svg']]);
const mime={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',json:'application/json',svg:'image/svg+xml'};
const cookie=(value,age)=>'paneleiro_test='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age;
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
 const reply=(s,j)=>{res.writeHead(s,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(j));};
 try{
 if(!['localhost:'+port,'127.0.0.1:'+port].includes(req.headers.host))return reply(403,{error:'Host não autorizado.'});
 const path=new URL(req.url,origin).pathname;
 if(req.method==='GET'&&assets.has(path)){const file=assets.get(path),data=await readFile(new URL(file,import.meta.url));res.writeHead(200,{'Content-Type':mime[file.split('.').pop()]});return res.end(data);}
 const token=req.headers.cookie?.match(/(?:^|;\s*)paneleiro_test=([a-f0-9]{64})(?:;|$)/)?.[1];
 const logged=!!session&&session.expires>Date.now()&&token===session.token;
 if(req.method==='GET'&&path==='/api/me')return reply(200,{testMode:true,supported,user:logged?{username:'teste',verified:true,remaining}:null});
 if(req.method!=='POST'||!path.startsWith('/api/'))return reply(404,{error:'Não encontrado.'});
 if(![origin,'http://127.0.0.1:'+port].includes(req.headers.origin))return reply(403,{error:'Origem inválida.'});
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return reply(415,{error:'Use JSON.'});
 let size=0;const parts=[];for await(const part of req){size+=part.length;if(size>8192)return reply(413,{error:'Mensagem muito grande.'});parts.push(part);}
 let x;try{x=JSON.parse(Buffer.concat(parts).toString());if(!x||typeof x!=='object'||Array.isArray(x))throw Error();}catch{return reply(400,{error:'JSON inválido.'});}
 if(path==='/api/register'||path==='/api/verify'||path==='/api/resend')return reply(403,{error:'Modo local: cadastro e verificação desabilitados.'});
 if(path==='/api/login'){
 if(Date.now()-windowStart>60000){attempts=0;windowStart=Date.now();}
 if(++attempts>10)return reply(429,{error:'Aguarde um minuto.'});
 if(x.email!==email||typeof x.password!=='string'||!timingSafeEqual(digest(x.password),digest(password)))return reply(401,{error:'Credenciais inválidas.'});
 session={token:randomBytes(32).toString('hex'),expires:Date.now()+86400000};res.setHeader('Set-Cookie',cookie(session.token,86400));return reply(200,{ok:true});
 }
 if(!logged)return reply(401,{error:'Entre na conta de teste.'});
 if(path==='/api/logout'){session=null;res.setHeader('Set-Cookie',cookie('',0));return reply(200,{ok:true});}
 if(path!='/api/execute')return reply(404,{error:'Não encontrado.'});
 let cmd;try{cmd=parse(x.command);}catch(e){return reply(400,{error:e.message});}
 if(typeof x.requestId!=='string'||!/^[a-f0-9-]{36}$/i.test(x.requestId))return reply(400,{error:'Identificador inválido.'});
 const prior=history.get(x.requestId);if(prior){if(prior.command!==x.command)return reply(409,{error:'Identificador já usado.'});return reply(200,{response:prior.response,remaining});}
 if(pending)return reply(409,{error:'Aguarde a execução anterior.'});
 if(remaining<=0)return reply(403,{error:'Você utilizou os cinco testes.'});
 pending=true;remaining--;try{const response=await execute(cmd);history.set(x.requestId,{command:x.command,response});return reply(200,{response,remaining});}catch{remaining++;return reply(503,{response:'Consulta indisponível. Nenhum teste consumido.',remaining});}finally{pending=false;}
 }catch{if(!res.headersSent)reply(500,{error:'Erro interno.'});else res.end();}
});
server.requestTimeout=25000;server.headersTimeout=10000;
server.listen(port,'127.0.0.1',()=>{console.log('MODO LOCAL EXPERIMENTAL — não publicar.');console.log(origin+'/converse');console.log('E-mail: '+email);console.log('Senha: '+password);console.log('Cota e senha reiniciam ao reiniciar o servidor.');});