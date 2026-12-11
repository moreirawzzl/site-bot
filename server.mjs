import {maintenance} from './maintenance.mjs';
import {privacyRoutes,acknowledge} from './privacy-api.mjs';
import {apiGuard,eventFor} from './security-controls.mjs';
import {oauthDestination,afterOAuth,adminLoginPage} from './auth-destination.mjs';
import {profileRoutes} from './profile-api.mjs';
import {partnerRoutes} from './partner-api.mjs';
import {adminRoutes,isAdmin,hasClient} from './admin-api.mjs';
import {activeVelha,freeVelhaMove} from './extra-commands.mjs';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomBytes,randomInt,randomUUID,createHash,createHmac,timingSafeEqual} from 'node:crypto';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import {parse,execute,supported,chatError} from './executor.mjs';
const {DATABASE_URL,APP_SECRET,APP_ORIGIN,SMTP_HOST,SMTP_USER,SMTP_PASS,SMTP_FROM}=process.env;
if(!DATABASE_URL||!APP_SECRET||!/^[a-f0-9]{64}$/i.test(APP_SECRET)||!APP_ORIGIN)throw Error('Configure DATABASE_URL, APP_SECRET e APP_ORIGIN.');
const origin=new URL(APP_ORIGIN);if(origin.origin!==APP_ORIGIN||!['http:','https:'].includes(origin.protocol)||origin.protocol==='http:'&&!['localhost','127.0.0.1'].includes(origin.hostname))throw Error('APP_ORIGIN inválida.');
const db=new pg.Pool({connectionString:DATABASE_URL,max:8,connectionTimeoutMillis:5000,statement_timeout:5000});
const emailEnabled=Boolean(SMTP_HOST&&SMTP_USER&&SMTP_PASS&&SMTP_FROM);
const mail=emailEnabled?nodemailer.createTransport({host:SMTP_HOST,port:Number(process.env.SMTP_PORT||587),secure:Number(process.env.SMTP_PORT)===465,requireTLS:Number(process.env.SMTP_PORT)!==465,auth:{user:SMTP_USER,pass:SMTP_PASS},connectionTimeout:10000,socketTimeout:15000}):null;
const hash=x=>createHash('sha256').update(x).digest('hex'),mac=x=>createHmac('sha256',APP_SECRET).update(x).digest('hex');
const cookie=(token,max=2592000)=>'paneleiro_session='+token+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+max+(origin.protocol==='https:'?'; Secure':'');
const clientIP=req=>{const forwarded=process.env.VERCEL?req.headers['x-vercel-forwarded-for']:null;return (typeof forwarded==='string'?forwarded.split(',')[0].trim():req.socket?.remoteAddress)||'unknown';};
const fail=(status,message)=>Object.assign(Error(message),{status});
const tokenFrom=req=>req.headers.cookie?.match(/(?:^|;\s*)paneleiro_session=([a-f0-9]{64})(?:;|$)/)?.[1];
async function user(req){const t=tokenFrom(req);if(!t)return null;const {rows}=await db.query('SELECT u.id,u.username,u.full_name,u.email,u.google_sub,u.verified_at,u.quota,s.expires_at AS session_expires_at FROM web_users u JOIN web_sessions s ON s.user_id=u.id WHERE s.token_hash=$1 AND s.expires_at>now()',[hash(t)]);return rows[0]||null;}
async function rate(key,max,seconds){const {rows}=await db.query("INSERT INTO web_rate(key,hits,expires_at) VALUES($1,1,now()+$2*interval '1 second') ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN web_rate.expires_at<=now() THEN 1 ELSE web_rate.hits+1 END, expires_at=CASE WHEN web_rate.expires_at<=now() THEN excluded.expires_at ELSE web_rate.expires_at END RETURNING hits",[mac(key),seconds]);if(rows[0].hits>max)throw fail(429,'Muitas tentativas. Aguarde.');}
async function body(req){const limit=new URL(req.url,'http://localhost').pathname==='/api/client/settings'?250000:new URL(req.url,'http://localhost').pathname==='/api/bridge/poll'?128000:new URL(req.url,'http://localhost').pathname==='/api/client/members'?32000:new URL(req.url,'http://localhost').pathname==='/api/profile/avatar'?65000:8192;if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw fail(415,'Use JSON.');if(req.body!==undefined){const raw=Buffer.isBuffer(req.body)?req.body.toString():typeof req.body==='string'?req.body:JSON.stringify(req.body);if(Buffer.byteLength(raw)>limit)throw fail(413,'Mensagem muito grande.');try{const x=JSON.parse(raw);if(!x||typeof x!=='object'||Array.isArray(x))throw Error();return x;}catch{throw fail(400,'JSON inválido.');}}let size=0;const chunks=[];for await(const c of req){size+=c.length;if(size>limit)throw fail(413,'Mensagem muito grande.');chunks.push(c);}try{const x=JSON.parse(Buffer.concat(chunks).toString());if(!x||typeof x!=='object'||Array.isArray(x))throw Error();return x;}catch{throw fail(400,'JSON inválido.');}}
const emailOf=x=>typeof x==='string'?x.trim().toLowerCase():'';
const validEmail=x=>x.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);
const validPassword=x=>typeof x==='string'&&x.length>=12&&Buffer.byteLength(x)<=72&&/[a-z]/.test(x)&&/[A-Z]/.test(x)&&/\d/.test(x);
async function tx(fn){const c=await db.connect();try{await c.query('BEGIN');const x=await fn(c);await c.query('COMMIT');return x;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}}
async function sendCode(id,email){if(!emailEnabled)throw fail(503,'Envio de e-mail ainda não configurado.');const code=String(randomInt(100000,1000000));const result=await db.query("INSERT INTO web_codes(user_id,digest,expires_at) VALUES($1,$2,now()+interval '10 minutes') ON CONFLICT(user_id) DO UPDATE SET digest=excluded.digest,expires_at=excluded.expires_at,attempts=0,created_at=now() WHERE web_codes.created_at<now()-interval '60 seconds' RETURNING user_id",[id,mac(id+':'+code)]);if(!result.rowCount)return;try{await mail.sendMail({from:SMTP_FROM,to:email,subject:'BOT Paneleiro — confirme seu e-mail',text:'Seu código de confirmação: '+code+'. Válido por 10 minutos. Não compartilhe.'});}catch{await db.query('DELETE FROM web_codes WHERE user_id=$1 AND digest=$2',[id,mac(id+':'+code)]);throw fail(503,'Envio temporariamente indisponível.');}}
const googleId=process.env.GOOGLE_CLIENT_ID||process.env.AUTH_GOOGLE_ID;
const googleSecret=process.env.GOOGLE_CLIENT_SECRET||process.env.AUTH_GOOGLE_SECRET;
const googleEnabled=Boolean(googleId&&googleSecret);
const oauthCookie=(value,age)=>'paneleiro_oauth='+value+'; Path=/api/auth/google; HttpOnly; SameSite=Lax; Max-Age='+age+(origin.protocol==='https:'?'; Secure':'');
const redirect=(res,location)=>{res.writeHead(303,{Location:location,'Cache-Control':'no-store'});res.end();};
async function sessionFor(res,id){const token=randomBytes(32).toString('hex');await db.query("INSERT INTO web_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 days')",[hash(token),id]);res.setHeader('Set-Cookie',cookie(token));}
async function googleStart(req,res){if(!googleEnabled)return redirect(res,'/?authError=google-config');await rate('google-start:'+clientIP(req),15,900);const next=new URL(req.url,APP_ORIGIN).searchParams.get('next');const state=oauthDestination(next)+randomBytes(31).toString('hex'),verifier=randomBytes(48).toString('base64url');await db.query("INSERT INTO web_oauth(state_hash,verifier,expires_at) VALUES($1,$2,now()+interval '10 minutes')",[hash(state),verifier]);res.setHeader('Set-Cookie',oauthCookie(state,600));const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');url.search=new URLSearchParams({client_id:googleId,redirect_uri:APP_ORIGIN+'/api/auth/google/callback',response_type:'code',scope:'openid email profile',state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',prompt:'select_account'});return redirect(res,url.href);}
async function googleCallback(req,res,url){const state=url.searchParams.get('state')||'',code=url.searchParams.get('code')||'',stored=req.headers.cookie?.match(/(?:^|;\s*)paneleiro_oauth=([a-f0-9]{64})(?:;|$)/)?.[1];res.setHeader('Set-Cookie',oauthCookie('',0));if(!googleEnabled||!stored||state!==stored||!code||code.length>4096)return redirect(res,'/?authError=google');const {rows:[flow]}=await db.query('DELETE FROM web_oauth WHERE state_hash=$1 AND expires_at>now() RETURNING verifier',[hash(state)]);if(!flow)return redirect(res,'/?authError=google');try{const tokenResp=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({code,client_id:googleId,client_secret:googleSecret,redirect_uri:APP_ORIGIN+'/api/auth/google/callback',grant_type:'authorization_code',code_verifier:flow.verifier}),signal:AbortSignal.timeout(8000),redirect:'error'});if(!tokenResp.ok)throw Error();const token=await tokenResp.json();if(typeof token.access_token!=='string')throw Error();const profileResp=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+token.access_token},signal:AbortSignal.timeout(8000),redirect:'error'});if(!profileResp.ok)throw Error();const p=await profileResp.json(),email=emailOf(p.email);if(p.email_verified!==true||!validEmail(email)||typeof p.sub!=='string'||!p.sub||p.sub.length>255)throw Error();const id=await tx(async c=>{await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['google:'+p.sub]);const {rows:[existing]}=await c.query('SELECT id FROM web_users WHERE google_sub=$1',[p.sub]);if(existing){if(typeof p.name==='string'&&p.name.trim())await c.query('UPDATE web_users SET full_name=$1 WHERE id=$2',[p.name.trim().slice(0,100),existing.id]);return existing.id;}const {rows:[collision]}=await c.query('SELECT id FROM web_users WHERE email=$1',[email]);if(collision)return null;const id=randomUUID(),username='google_'+randomBytes(8).toString('hex');await c.query('INSERT INTO web_users(id,email,username,full_name,password_hash,verified_at,google_sub) VALUES($1,$2,$3,$4,NULL,now(),$5)',[id,email,username,String(p.name||email.split('@')[0]).slice(0,100),p.sub]);return id;});if(!id)return redirect(res,'/?authError=existing');await sessionFor(res,id);const sessionCookie=res.getHeader('Set-Cookie');res.setHeader('Set-Cookie',[sessionCookie,oauthCookie('',0)]);return redirect(res,afterOAuth(state));}catch{return redirect(res,'/?authError=google');}}

const dummy=await bcrypt.hash(randomBytes(32).toString('hex'),12);
const staticFiles=new Map([['/privacidade','privacy.html'],['/privacy.html','privacy.html'],['/privacy.js','privacy.js'],['/privacy.css','privacy.css'],['/perfil','profile.html'],['/profile.html','profile.html'],['/profile.js','profile.js'],['/profile.css','profile.css'],['/admin/operacoes','ops.html'],['/ops.html','ops.html'],['/ops.js','ops.js'],['/socio','partner.html'],['/partner.html','partner.html'],['/admin/socios','partner-admin.html'],['/partner-admin.html','partner-admin.html'],['/partner.js','partner.js'],['/partner-admin.js','partner-admin.js'],['/partner.css','partner.css'],['/assets/paneleiro-connect.mjs','paneleiro-connect.mjs'],['/','index.html'],['/index.html','index.html'],['/converse','converse.html'],['/converse.html','converse.html'],['/styles.css','styles.css'],['/script.js','script.js'],['/theme.js','theme.js'],['/entry.js','entry.js'],['/assets/hello.svg','assets/hello.svg'],['/feedback.js','feedback.js'],['/interactions.js','interactions.js'],['/interactions.css','interactions.css'],['/converse.css','converse.css'],['/converse.js','converse.js'],['/demo-cliente','demo-cliente.html'],['/demo-cliente.html','demo-cliente.html'],['/cliente','cliente.html'],['/cliente.html','cliente.html'],['/cliente.js','cliente.js'],['/cliente.css','cliente.css'],['/admin','admin.html'],['/admin.html','admin.html'],['/admin.js','admin.js'],['/admin.css','admin.css'],['/catalog.json','catalog.json'],['/assets/favicon.svg','assets/favicon.svg'],['/assets/paneleiro-banner.svg','assets/paneleiro-banner.svg']]);
const mime={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',json:'application/json',svg:'image/svg+xml'};
export async function handle(req,res){
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'");
 let routePath='';
 const reply=(status,data)=>{const event=eventFor(routePath,status,req.method);if(routePath.startsWith('/api/')&&event)console.warn(JSON.stringify(event));if(status===429)res.setHeader('Retry-After','60');res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
 try{
 const requestUrl=new URL(req.url,APP_ORIGIN),path=requestUrl.pathname;routePath=path;
 if(path.startsWith('/api/'))res.setHeader('Cache-Control','no-store');
 res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=()');
 if(origin.protocol==='https:')res.setHeader('Strict-Transport-Security','max-age=31536000');
 const blocked=apiGuard(req,path,APP_ORIGIN);if(blocked)return reply(blocked,{error:blocked===403?'Origem não autorizada.':blocked===413?'Mensagem muito grande.':'Método inválido.'});
 if(path==='/api/maintenance')return await maintenance({req,reply,db});
 if(path.startsWith('/api/privacy/')){await rate('privacy-ip:'+clientIP(req),90,60);return await privacyRoutes({req,path,reply,db,user,body,rate});}
 if(path.startsWith('/api/bridge/'))await rate('bridge-ip:'+clientIP(req),600,60);
 if(path.startsWith('/api/profile/')){await rate('profile-ip:'+clientIP(req),180,60);return await profileRoutes({req,path,reply,db,user,body,origin:APP_ORIGIN,rate});}
 if(path.startsWith('/api/partner/')){if(path!=='/api/partner/heartbeat'){if(!tokenFrom(req))return reply(403,{error:'Entre na sua conta.'});if(req.method==='POST'&&req.headers.origin!==APP_ORIGIN)return reply(403,{error:'Origem não autorizada.'});}await rate('partner-ip:'+clientIP(req),120,60);return await partnerRoutes({req,path,reply,db,user,body,origin:APP_ORIGIN,rate});}
 if(path.startsWith('/api/client/')||path.startsWith('/api/admin/')||path==='/api/bridge/poll'||path==='/api/bridge/member-access'||path==='/api/bridge/welcome'){
 if(!path.startsWith('/api/bridge/')){
 if(req.method==='POST'&&req.headers.origin!==APP_ORIGIN)return reply(403,{error:'Origem não autorizada.'});
 if(!tokenFrom(req))return reply(403,{error:'Entre na sua conta.'});
 await rate('panel-ip:'+clientIP(req),120,60);
 }
 return await adminRoutes({req,res,path,reply,db,user,body,origin:APP_ORIGIN,rate});
 }
 if(req.method==='GET'&&path==='/api/health'){await rate('health:'+clientIP(req),60,60);await db.query('SELECT 1 FROM web_users LIMIT 1');return reply(200,{database:true,google:googleEnabled,email:emailEnabled});}
 if(req.method==='GET'&&path==='/api/auth/google')return await googleStart(req,res);
 if(req.method==='GET'&&path==='/api/auth/google/callback'){await rate('google-callback:'+clientIP(req),30,900);return await googleCallback(req,res,requestUrl);}
 if(req.method==='GET'&&staticFiles.has(path)){
 const file=staticFiles.get(path);
 if(['admin.html','partner-admin.html','cliente.html','admin.js','partner-admin.js','ops.html','ops.js'].includes(file)){
  res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
  if(!tokenFrom(req)){if(file==='admin.html')return redirect(res,adminLoginPage);return reply(404,{error:'Não encontrado.'});}
  await rate('private-page:'+clientIP(req),60,60);const u=await user(req);
  if(!u&&file==='admin.html')return redirect(res,adminLoginPage);
  if(file==='cliente.html'?(!u||(!isAdmin(u)&&!(await hasClient(db,u)))):!isAdmin(u))return reply(404,{error:'Não encontrado.'});
 }
 const canonical={'/index.html':'/','/converse.html':'/converse','/demo-cliente.html':'/demo-cliente','/partner.html':'/socio','/admin.html':'/admin','/partner-admin.html':'/admin/socios','/cliente.html':'/cliente'}[path];
 if(canonical)return redirect(res,canonical+requestUrl.search);
 res.writeHead(200,{'Content-Type':mime[file.split('.').pop()]||'application/octet-stream'});return res.end(await readFile(new URL(file,import.meta.url)));
 }
 if(path==='/api/me'&&req.method==='GET'){await rate('me:'+ clientIP(req),60,60);const u=await user(req);if(u&&new Date(u.session_expires_at).getTime()-Date.now()<23*86400000){const renewed=await db.query("UPDATE web_sessions SET expires_at=now()+interval '30 days' WHERE token_hash=$1 AND expires_at>now() RETURNING token_hash",[hash(tokenFrom(req))]);if(renewed.rowCount)res.setHeader('Set-Cookie',cookie(tokenFrom(req)));}return reply(200,{user:u?{username:u.username,displayName:u.full_name||u.username,admin:isAdmin(u),client:isAdmin(u)||await hasClient(db,u),verified:!!u.verified_at,remaining:u.quota,activeVelha:activeVelha(u.id)}:null,supported,googleEnabled,emailEnabled});}
 if(req.method!=='POST'||!path.startsWith('/api/'))return reply(404,{error:'Não encontrado.'});
 if(req.headers.origin!==APP_ORIGIN)throw fail(403,'Origem não autorizada.');
 const ip=clientIP(req);await rate('ip:'+ip,100,60);const x=await body(req);
 if(path==='/api/register'){
 if(!emailEnabled)throw fail(503,'Cadastro por e-mail temporariamente indisponível.');
 const email=emailOf(x.email),username=typeof x.username==='string'?x.username.trim().toLowerCase():'',full=typeof x.fullName==='string'?x.fullName.trim():'';
 if(!validEmail(email)||! /^[a-z0-9_]{3,24}$/.test(username)||full.length<2||full.length>100||!validPassword(x.password)||x.password!==x.confirmPassword||x.consent!==true)throw fail(400,'Dados inválidos. Confira os campos.');
 await rate('register:'+ip,5,3600);await rate('register-email:'+email,3,3600);
 const password=await bcrypt.hash(x.password,12),id=randomUUID();
 const result=await db.query('INSERT INTO web_users(id,email,username,full_name,password_hash) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id',[id,email,username,full,password]);
 if(result.rowCount){await acknowledge(db,id);try{await sendCode(id,email);}catch{return reply(200,{message:'Cadastro recebido. Entre com sua senha e solicite o reenvio do código.'});}}
 return reply(200,{message:'Se o cadastro foi aceito, entre com sua senha para confirmar o e-mail.'});
 }
 if(path==='/api/login'){
 const email=emailOf(x.email);if(email.length>254||!email)throw fail(400,'Credenciais inválidas.');await rate('login:'+email,8,900);await rate('login-ip:'+ip,20,900);
 const {rows}=await db.query('SELECT id,password_hash FROM web_users WHERE email=$1 OR username=$1',[email]);const u=rows[0];
 const pw=typeof x.password==='string'&&Buffer.byteLength(x.password)<=72?x.password:'';
 if(!await bcrypt.compare(pw,u?.password_hash||dummy)||!u?.password_hash)throw fail(401,'Credenciais inválidas.');
 const previous=tokenFrom(req);if(previous)await db.query('DELETE FROM web_sessions WHERE token_hash=$1',[hash(previous)]);await sessionFor(res,u.id);return reply(200,{ok:true});
 }
 if(path==='/api/password-reset/request'){
 if(!emailEnabled)throw fail(503,'Recuperação por e-mail temporariamente indisponível.');
 const email=emailOf(x.email);if(!validEmail(email))throw fail(400,'E-mail inválido.');await rate('reset-ip:'+ip,10,900);await rate('reset:'+email,3,900);
 const {rows:[account]}=await db.query('SELECT id FROM web_users WHERE email=$1 AND verified_at IS NOT NULL AND password_hash IS NOT NULL',[email]);
 if(account){const code=String(randomInt(100000,1000000)),digest=mac('reset:'+account.id+':'+code);await db.query("INSERT INTO web_reset(user_id,digest,expires_at) VALUES($1,$2,now()+interval '10 minutes') ON CONFLICT(user_id) DO UPDATE SET digest=excluded.digest,expires_at=excluded.expires_at,attempts=0",[account.id,digest]);try{await mail.sendMail({from:SMTP_FROM,to:email,subject:'BOT Paneleiro — redefinição de senha',text:'Seu código é '+code+'. Válido por 10 minutos.'});}catch{await db.query('DELETE FROM web_reset WHERE user_id=$1 AND digest=$2',[account.id,digest]);}}
 return reply(200,{message:'Se a conta existir, você receberá um código.'});
 }
 if(path==='/api/password-reset/confirm'){
 const email=emailOf(x.email);await rate('reset-confirm-ip:'+ip,20,900);await rate('reset-confirm:'+email,8,900);if(!validEmail(email)||typeof x.code!=='string'||!/^\d{6}$/.test(x.code)||!validPassword(x.newPassword))throw fail(400,'Confira o código e a nova senha.');
 const pw=await bcrypt.hash(x.newPassword,12);const ok=await tx(async c=>{const {rows:[account]}=await c.query('SELECT id FROM web_users WHERE email=$1 AND verified_at IS NOT NULL AND password_hash IS NOT NULL FOR UPDATE',[email]);if(!account)return false;const {rows:[v]}=await c.query('SELECT * FROM web_reset WHERE user_id=$1 FOR UPDATE',[account.id]);if(!v||v.expires_at<=new Date()||v.attempts>=5)return false;if(!timingSafeEqual(Buffer.from(v.digest,'hex'),Buffer.from(mac('reset:'+account.id+':'+x.code),'hex'))){await c.query('UPDATE web_reset SET attempts=attempts+1 WHERE user_id=$1',[account.id]);return false;}await c.query('UPDATE web_users SET password_hash=$1 WHERE id=$2',[pw,account.id]);await c.query('DELETE FROM web_reset WHERE user_id=$1',[account.id]);await c.query('DELETE FROM web_sessions WHERE user_id=$1',[account.id]);return true;});if(!ok)throw fail(400,'Código inválido ou expirado.');return reply(200,{ok:true});
 }
 const u=await user(req);if(!u)throw fail(401,'Entre na sua conta.');
 if(path==='/api/logout-all'){await db.query('DELETE FROM web_sessions WHERE user_id=$1',[u.id]);res.setHeader('Set-Cookie',cookie('',0));return reply(200,{ok:true});}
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
 }catch(e){console.error('[API]',JSON.stringify({path:routePath,method:req.method,name:e?.name||'Error',code:e?.code||null,message:String(e?.message||'Erro interno').slice(0,240)}));if(!res.headersSent)reply(e.status||500,{error:e.status?e.message:'Erro interno. Tente novamente.'});else res.end();}
}
if(!process.env.VERCEL){
 const server=http.createServer(handle);
 server.requestTimeout=25000;server.headersTimeout=10000;
 await db.query(await readFile(new URL('db/001.sql',import.meta.url),'utf8'));
 server.listen(Number(process.env.PORT||3002),origin.protocol==='http:'?'127.0.0.1':'0.0.0.0',()=>console.log('BOT Paneleiro: '+APP_ORIGIN));
}

