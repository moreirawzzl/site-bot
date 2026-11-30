import {createHash,timingSafeEqual} from 'node:crypto';
import {isAdmin} from './admin-api.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const validId=s=>typeof s==='string'&&/^\d{5,24}@(lid|s\.whatsapp\.net)$/.test(s);
export function gmailKey(s){if(typeof s!=='string')return null;const m=/^([a-z0-9]+(?:\.[a-z0-9]+)*)(?:\+[a-z0-9._-]+)?@gmail\.com$/i.exec(s.trim());if(!m||m[1].length>64||s.length>254)return null;const local=m[1].replace(/\./g,'').toLowerCase();return local.length>=6&&local.length<=30?local+'@gmail.com':null;}
const emailOk=s=>!!gmailKey(s);
const num=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000000000;
let ready;
const init=db=>ready||(ready=db.query("CREATE TABLE IF NOT EXISTS player_links(user_id uuid PRIMARY KEY REFERENCES web_users(id) ON DELETE CASCADE,wa_id text UNIQUE NOT NULL,created_at timestamptz DEFAULT now(),stats jsonb NOT NULL DEFAULT '{}'); ALTER TABLE player_links ADD COLUMN IF NOT EXISTS avatar text; CREATE TABLE IF NOT EXISTS player_link_requests(code_hash text PRIMARY KEY,wa_id text NOT NULL,email text NOT NULL,expires_at timestamptz NOT NULL); CREATE INDEX IF NOT EXISTS player_requests_expiry ON player_link_requests(expires_at); CREATE TABLE IF NOT EXISTS player_controls(wa_id text PRIMARY KEY,blocked boolean NOT NULL,updated_at timestamptz DEFAULT now()); CREATE TABLE IF NOT EXISTS player_ops(id text PRIMARY KEY,command text NOT NULL,elapsed integer NOT NULL,failed boolean NOT NULL,created_at timestamptz DEFAULT now()); CREATE INDEX IF NOT EXISTS player_ops_date ON player_ops(created_at); CREATE TABLE IF NOT EXISTS player_control_audit(id bigserial PRIMARY KEY,actor uuid NOT NULL,wa_id text NOT NULL,blocked boolean NOT NULL,created_at timestamptz DEFAULT now())").catch(e=>{ready=null;throw e}));
const bridgePaths=new Set(['/api/profile/issue','/api/profile/sync','/api/profile/ops','/api/profile/controls']);
export async function profileRoutes({req,path,reply,db,user,body,origin,rate}){
 if(bridgePaths.has(path)){
  const secret=process.env.BOT_BRIDGE_SECRET||'',auth=req.headers.authorization||'';
  if(req.method!=='POST'||!/^[a-f0-9]{64}$/i.test(secret)||typeof auth!=='string'||Buffer.byteLength(auth)!==71||!timingSafeEqual(Buffer.from(auth),Buffer.from('Bearer '+secret)))return reply(401,{error:'Não autorizado.'});
  await init(db);
  if(path.endsWith('/controls')){const {rows}=await db.query('SELECT wa_id FROM player_controls WHERE blocked ORDER BY wa_id');return reply(200,{blocked:rows.map(r=>r.wa_id)});}
  const x=await body(req);
  if(path.endsWith('/ops')){
   if(!Array.isArray(x.events)||x.events.length>30||x.events.some(e=>!e||typeof e.id!=='string'||!/^[a-f0-9-]{36}$/.test(e.id)||typeof e.command!=='string'||!(/^[a-z0-9_-]{1,40}$/.test(e.command))||!Number.isInteger(e.elapsed)||e.elapsed<0||e.elapsed>3600000||typeof e.failed!=='boolean'))return reply(400,{error:'Eventos inválidos.'});
   await db.query("INSERT INTO player_ops(id,command,elapsed,failed) SELECT id,command,elapsed,failed FROM jsonb_to_recordset($1::jsonb) AS x(id text,command text,elapsed integer,failed boolean) ON CONFLICT DO NOTHING",[JSON.stringify(x.events)]);await db.query("DELETE FROM player_ops WHERE created_at<now()-interval '30 days'");return reply(200,{ok:true});
  }
  if(!validId(x.waId))return reply(400,{error:'Identidade inválida.'});await rate('player-bot:'+x.waId,12,60);
  if(path.endsWith('/issue')){
   if(!emailOk(x.email)||typeof x.code!=='string'||!/^[a-f0-9]{32}$/.test(x.code))return reply(400,{error:'Dados inválidos.'});
   const email=gmailKey(x.email);
   const {rows:accounts}=await db.query("SELECT id FROM web_users WHERE google_sub IS NOT NULL AND verified_at IS NOT NULL AND regexp_replace(split_part(lower(email),'@',1),'[.]','','g')=split_part($1,'@',1) AND split_part(lower(email),'@',2)='gmail.com' LIMIT 2",[email]);
   if(accounts.length!==1)return reply(422,{error:'Entre no site com esse Gmail pelo Google antes de solicitar o código.',code:'GOOGLE_LOGIN_REQUIRED'});
   await db.query('DELETE FROM player_link_requests WHERE expires_at<=now()');await db.query("INSERT INTO player_link_requests(code_hash,wa_id,email,expires_at) VALUES($1,$2,$3,now()+interval '10 minutes')",[hash(x.code),x.waId,email]);return reply(200,{ok:true});
  }
  const stats=x.stats;if(!stats||typeof stats!=='object'||Array.isArray(stats)||Object.keys(stats).some(k=>!['aura','groups','blackjack','detetive','truco','xp','velha'].includes(k))||Object.values(stats).some(n=>!num(n)))return reply(400,{error:'Estatísticas inválidas.'});
  await db.query('UPDATE player_links SET stats=$2 WHERE wa_id=$1',[x.waId,JSON.stringify(stats)]);return reply(200,{ok:true});
 }
 const u=await user(req);if(!u?.google_sub||!u.verified_at)return reply(403,{error:'Entre com o Google.'});if(req.method==='POST'&&req.headers.origin!==origin)return reply(403,{error:'Origem inválida.'});await rate('player-user:'+u.id,30,60);await init(db);
 if(path==='/api/profile/admin'){
  if(!isAdmin(u))return reply(404,{error:'Não encontrado.'});
  if(req.method==='GET'){const {rows:players}=await db.query('SELECT p.user_id,u.full_name,u.email,p.stats,COALESCE(c.blocked,false) AS blocked FROM player_links p JOIN web_users u ON u.id=p.user_id LEFT JOIN player_controls c ON c.wa_id=p.wa_id ORDER BY p.created_at DESC LIMIT 200');const {rows:commands}=await db.query("SELECT command,count(*)::int AS total,count(*) FILTER(WHERE failed)::int AS errors,round(avg(elapsed))::int AS avg_ms FROM player_ops WHERE created_at>now()-interval '7 days' GROUP BY command ORDER BY total DESC LIMIT 100");return reply(200,{players,commands});}
  if(req.method!=='POST')return reply(405,{error:'Método inválido.'});const x=await body(req);if(typeof x.userId!=='string'||!/^[a-f0-9-]{36}$/i.test(x.userId)||typeof x.blocked!=='boolean')return reply(400,{error:'Dados inválidos.'});if(x.userId===u.id)return reply(400,{error:'Não bloqueie sua própria conta.'});
  const c=await db.connect();try{await c.query('BEGIN');const {rows:[p]}=await c.query('SELECT wa_id FROM player_links WHERE user_id=$1',[x.userId]);if(!p){await c.query('ROLLBACK');return reply(404,{error:'Jogador não encontrado.'});}await c.query('INSERT INTO player_controls(wa_id,blocked) VALUES($1,$2) ON CONFLICT(wa_id) DO UPDATE SET blocked=excluded.blocked,updated_at=now()',[p.wa_id,x.blocked]);await c.query('INSERT INTO player_control_audit(actor,wa_id,blocked) VALUES($1,$2,$3)',[u.id,p.wa_id,x.blocked]);await c.query('COMMIT');return reply(200,{ok:true});}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 if(path==='/api/profile/me'&&req.method==='GET'){const {rows:[p]}=await db.query('SELECT stats,created_at,avatar FROM player_links WHERE user_id=$1',[u.id]);return reply(200,{name:u.full_name||u.username,linked:!!p,stats:p?.stats||{},avatar:p?.avatar||null});}
 if(path==='/api/profile/avatar'&&req.method==='POST'){
 const x=await body(req);let avatar=x.avatar;
 if(avatar!==null){if(typeof avatar!=='string'||avatar.length>60000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(avatar))return reply(400,{error:'Use uma foto JPEG de até 45 KB.'});const bytes=Buffer.from(avatar.slice(23),'base64');if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)return reply(400,{error:'Imagem inválida.'});}
 const result=await db.query('UPDATE player_links SET avatar=$2 WHERE user_id=$1',[u.id,avatar]);return reply(result.rowCount?200:403,result.rowCount?{ok:true}:{error:'Vincule seu WhatsApp primeiro.'});
 }
 if(path==='/api/profile/unlink'&&req.method==='POST'){await db.query('DELETE FROM player_links WHERE user_id=$1',[u.id]);return reply(200,{ok:true});}
 if(path!=='/api/profile/claim'||req.method!=='POST')return reply(404,{error:'Não encontrado.'});
 const x=await body(req);if(typeof x.code!=='string'||!/^[a-f0-9]{32}$/.test(x.code))return reply(400,{error:'Código inválido.'});
 const c=await db.connect();try{await c.query('BEGIN');const {rows:[p]}=await c.query('DELETE FROM player_link_requests WHERE code_hash=$1 AND email=$2 AND expires_at>now() RETURNING wa_id',[hash(x.code),gmailKey(u.email)]);if(!p){await c.query('ROLLBACK');return reply(400,{error:'Código expirado ou Gmail diferente.'});}const result=await c.query('INSERT INTO player_links(user_id,wa_id) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING user_id',[u.id,p.wa_id]);if(!result.rowCount){await c.query('ROLLBACK');return reply(409,{error:'Conta ou WhatsApp já vinculado. Desvincule primeiro.'});}await c.query('DELETE FROM player_link_requests WHERE wa_id=$1',[p.wa_id]);await c.query('COMMIT');return reply(200,{ok:true});}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
