import {activeVelha,freeVelhaMove} from './extra-commands.mjs';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomBytes,randomInt,randomUUID,createHash,createHmac,timingSafeEqual} from 'node:crypto';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import {parse,execute,supported,chatError} from './executor.mjs';
const {DATABASE_URL,APP_SECRET,APP_ORIGIN,SMTP_HOST,SMTP_USER,SMTP_PASS,SMTP_FROM}=process.env;
if(!DATABASE_URL||!APP_SECRET||!/^[a-f0-9]{64}$/i.test(APP_SECRET)||!APP_ORIGIN||!SMTP_HOST||!SMTP_USER||!SMTP_PASS||!SMTP_FROM)throw Error('Configure DATABASE_URL, APP_SECRET, APP_ORIGIN e SMTP no .env.');
const origin=new URL(APP_ORIGIN);if(origin.origin!==APP_ORIGIN||!['http:','https:'].includes(origin.protocol)||origin.protocol==='http:'&&!['localhost','127.0.0.1'].includes(origin.hostname))throw Error('APP_ORIGIN inválida.');
const db=new pg.Pool({connectionString:DATABASE_URL,max:8,connectionTimeoutMillis:5000,statement_timeout:5000});
const mail=nodemailer.createTransport({host:SMTP_HOST,port:Number(process.env.SMTP_PORT||587),secure:Number(process.env.SMTP_PORT)===465,requireTLS:Number(process.env.SMTP_PORT)!==465,auth:{user:SMTP_USER,pass:SMTP_PASS},connectionTimeout:10000,socketTimeout:15000});
const hash=x=>createHash('sha256').update(x).digest('hex'),mac=x=>createHmac('sha256',APP_SECRET).update(x).digest('hex');
const cookie=(token,max=2592000)=>'paneleiro_session='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+max+(origin.protocol==='https:'?'; Secure':'');
const fail=(status,message)=>Object.assign(Error(message),{status});
const tokenFrom=req=>req.headers.cookie?.match(/(?:^|;\s*)paneleiro_session=([a-f0-9]{64})(?:;|$)/)?.[1];
async function user(req){const t=tokenFrom(req);if(!t)return null;const {rows}=await db.query('SELECT u.id,u.username,u.verified_at,u.quota FROM web_users u JOIN web_sessions s ON s.user_id=u.id WHERE s.token_hash=$1 AND s.expires_at>now()',[hash(t)]);return rows[0]||null;}
async function rate(key,max,seconds){const {rows}=await db.query("INSERT INTO web_rate(key,hits,expires_at) VALUES($1,1,now()+$2*interval '1 second') ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN web_rate.expires_at<=now() THEN 1 ELSE web_rate.hits+1 END, expires_at=CASE WHEN web_rate.expires_at<=now() THEN excluded.expires_at ELSE web_rate.expires_at END RETURNING hits",[mac(key),seconds]);if(rows[0].hits>max)throw fail(429,'Muitas tentativas. Aguarde.');}
async function body(req){if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw fail(415,'Use JSON.');let size=0;const chunks=[];for await(const c of req){size+=c.length;if(size>8192)throw fail(413,'Mensagem muito grande.');chunks.push(c);}try{const x=JSON.parse(Buffer.concat(chunks).toString());if(!x||typeof x!=='object'||Array.isArray(x))throw Error();return x;}catch{throw fail(400,'JSON inválido.');}}
const emailOf=x=>typeof x==='string'?x.trim().toLowerCase():'';
const validEmail=x=>x.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);
const validPassword=x=>typeof x==='string'&&x.length>=12&&Buffer.byteLength(x)<=72&&/[a-z]/.test(x)&&/[A-Z]/.test(x)&&/\d/.test(x);
async function tx(fn){const c=await db.connect();try{await c.query('BEGIN');const x=await fn(c);await c.query('COMMIT');return x;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}}
async function sendCode(id,email){const code=String(randomInt(100000,1000000));const result=await db.query("INSERT INTO web_codes(user_id,digest,expires_at) VALUES($1,$2,now()+interval '10 minutes') ON CONFLICT(user_id) DO UPDATE SET digest=excluded.digest,expires_at=excluded.expires_at,attempts=0,created_at=now() WHERE web_codes.created_at<now()-interval '60 seconds' RETURNING user_id",[id,mac(id+':'+code)]);if(!result.rowCount)return;try{await mail.sendMail({from:SMTP_FROM,to:email,subject:'BOT Paneleiro — confirme seu e-mail',text:'Seu código de confirmação: '+code+'. Válido por 10 minutos. Não compartilhe.'});}catch{await db.query('DELETE FROM web_codes WHERE user_id=$1 AND digest=$2',[id,mac(id+':'+code)]);throw fail(503,'Envio temporariamente indisponível.');}}
const dummy=await bcrypt.hash(randomBytes(32).toString('hex'),12);
const staticFiles=new Map([['/','index.html'],['/index.html','index.html'],['/converse','converse.html'],['/converse.html','converse.html'],['/styles.css','styles.css'],['/script.js','script.js'],['/theme.js','theme.js'],['/converse.css','converse.css'],['/converse.js','converse.js'],['/catalog.json','catalog.json'],['/assets/favicon.svg','assets/favicon.svg'],['/assets/paneleiro-banner.svg','assets/paneleiro-banner.svg']]);
const mime={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',json:'application/json',svg:'image/svg+xml'};
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
 const reply=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
 try{
 const path=new URL(req.url,APP_ORIGIN).pathname;
 if(req.method==='GET'&&staticFiles.has(path)){const file=staticFiles.get(path);res.writeHead(200,{'Content-Type':mime[file.split('.').pop()]});return res.end(await readFile(new URL(file,import.meta.url)));}
 if(path==='/api/me'&&req.method==='GET'){await rate('me:'+ (req.socket.remoteAddress||'unknown'),60,60);const u=await user(req);return reply(200,{user:u?{username:u.username,verified:!!u.verified_at,remaining:u.quota,activeVelha:activeVelha(u.id)}:null,supported});}
 if(req.method!=='POST'||!path.startsWith('/api/'))return reply(404,{error:'Não encontrado.'});
 if(req.headers.origin!==APP_ORIGIN)throw fail(403,'Origem não autorizada.');
 const ip=req.socket.remoteAddress||'unknown';await rate('ip:'+ip,100,60);const x=await body(req);
 if(path==='/api/register'){
 const email=emailOf(x.email),username=typeof x.username==='string'?x.username.trim().toLowerCase():'',full=typeof x.fullName==='string'?x.fullName.trim():'';
 if(!validEmail(email)||! /^[a-z0-9_]{3,24}$/.test(username)||full.length<2||full.length>100||!validPassword(x.password)||x.password!==x.confirmPassword||x.consent!==true)throw fail(400,'Dados inválidos. Confira os campos.');
 await rate('register:'+ip,5,3600);await rate('register-email:'+email,3,3600);
 const password=await bcrypt.hash(x.password,12),id=randomUUID();
 const result=await db.query('INSERT INTO web_users(id,email,username,full_name,password_hash) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id',[id,email,username,full,password]);
 if(result.rowCount){try{await sendCode(id,email);}catch{ /* resend via login */ }}
 return reply(200,{message:'Se o cadastro foi aceito, entre com sua senha para confirmar o e-mail.'});
 }
 if(path==='/api/login'){
 const email=emailOf(x.email);await rate('login:'+email,8,900);await rate('login-ip:'+ip,20,900);
 const {rows}=await db.query('SELECT id,password_hash FROM web_users WHERE email=$1',[email]);const u=rows[0];
 const pw=typeof x.password==='string'&&Buffer.byteLength(x.password)<=72?x.password:'';
 if(!await bcrypt.compare(pw,u?.password_hash||dummy)||!u)throw fail(401,'Credenciais inválidas.');
 const token=randomBytes(32).toString('hex');await db.query("INSERT INTO web_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 days')",[hash(token),u.id]);res.setHeader('Set-Cookie',cookie(token));return reply(200,{ok:true});
 }
 const u=await user(req);if(!u)throw fail(401,'Entre na sua conta.');
 if(path==='/api/logout'){await db.query('DELETE FROM web_sessions WHERE token_hash=$1',[hash(tokenFrom(req))]);res.setHeader('Set-Cookie',cookie('',0));return reply(200,{ok:true});}
 if(path==='/api/resend'){await rate('resend:'+u.id,3,900);if(!u.verified_at){const {rows}=await db.query('SELECT email FROM web_users WHERE id=$1',[u.id]);await sendCode(u.id,rows[0].email);}return reply(200,{ok:true});}
 if(path==='/api/verify'){
 await rate('verify:'+u.id,8,900);if(typeof x.code!=='string'||!/^\d{6}$/.test(x.code))throw fail(400,'Código inválido.');
 const ok=await tx(async c=>{const {rows}=await c.query('SELECT * FROM web_codes WHERE user_id=$1 FOR UPDATE',[u.id]);const v=rows[0];if(!v||v.expires_at<=new Date()||v.attempts>=5)return false;const match=timingSafeEqual(Buffer.from(v.digest,'hex'),Buffer.from(mac(u.id+':'+x.code),'hex'));if(!match){await c.query('UPDATE web_codes SET attempts=attempts+1 WHERE user_id=$1',[u.id]);return false;}await c.query('UPDATE web_users SET verified_at=now() WHERE id=$1',[u.id]);await c.query('DELETE FROM web_codes WHERE user_id=$1',[u.id]);return true;});if(!ok)throw fail(400,'Código inválido ou expirado.');return reply(200,{ok:true});
 }
 if(path==='/api/execute'){
 if(!u.verified_at)throw fail(403,'Confirme seu e-mail.');await rate('exec:'+u.id,12,60);
 await rate('message-cooldown:'+u.id,1,3);if(typeof x.command!=='string'||x.command.length>500||!x.command.trim())throw fail(400,'Mensagem inválida.');let cmd;try{cmd=parse(x.command);}catch(e){if(u.quota<=0)throw fail(403,'Você utilizou todos os cinco testes.');return reply(200,{response:chatError(x.command),remaining:u.quota});}
 if(typeof x.requestId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(x.requestId))throw fail(400,'Identificador inválido.');
 let free=false;const result=await tx(async c=>{
 const {rows:[locked]}=await c.query('SELECT quota FROM web_users WHERE id=$1 FOR UPDATE',[u.id]);
 const {rows:[previous]}=await c.query('SELECT status,response,command FROM web_executions WHERE user_id=$1 AND request_id=$2',[u.id,x.requestId]);
 if(previous){if(previous.command!==x.command)throw fail(409,'Identificador já utilizado.');return {previous,remaining:locked.quota};}
 const pending=await c.query("SELECT 1 FROM web_executions WHERE user_id=$1 AND status='pending' LIMIT 1",[u.id]);if(pending.rowCount)throw fail(409,'Aguarde a execução anterior.');free=freeVelhaMove(cmd,u.id);if(locked.quota<=0&&!free)throw fail(403,'Você utilizou todos os testes.');
 await c.query("INSERT INTO web_executions(user_id,request_id,command,status) VALUES($1,$2,$3,'pending')",[u.id,x.requestId,x.command]);if(!free)await c.query('UPDATE web_users SET quota=quota-1 WHERE id=$1',[u.id]);return null;});
 if(result){if(result.previous.status==='pending')throw fail(409,'Execução em andamento.');return reply(result.previous.status==='success'?200:503,{response:result.previous.response,remaining:result.remaining});}
 let response,status;try{response=await execute(cmd,u.id);status='success';}catch{response='Consulta indisponível ou sem resultado. Nenhum teste consumido.';status='failed';}
 const remaining=await tx(async c=>{await c.query('SELECT id FROM web_users WHERE id=$1 FOR UPDATE',[u.id]);const changed=await c.query("UPDATE web_executions SET status=$3,response=$4 WHERE user_id=$1 AND request_id=$2 AND status='pending'",[u.id,x.requestId,status,response]);if(changed.rowCount&&status==='failed'&&!free)await c.query('UPDATE web_users SET quota=quota+1 WHERE id=$1',[u.id]);const {rows:[v]}=await c.query('SELECT quota FROM web_users WHERE id=$1',[u.id]);return v.quota;});
 return reply(status==='success'?200:503,{response,remaining,activeVelha:activeVelha(u.id)});
 }
 return reply(404,{error:'Não encontrado.'});
 }catch(e){if(!res.headersSent)reply(e.status||500,{error:e.status?e.message:'Erro interno. Tente novamente.'});else res.end();}
});
server.requestTimeout=25000;server.headersTimeout=10000;
await db.query(await readFile(new URL('db/001.sql',import.meta.url),'utf8'));
server.listen(Number(process.env.PORT||3002),origin.protocol==='http:'?'127.0.0.1':'0.0.0.0',()=>console.log('BOT Paneleiro: '+APP_ORIGIN));
