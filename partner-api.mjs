import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {isAdmin} from './admin-api.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const nameOk=s=>typeof s==='string'&&s.trim().length>=2&&s.length<=60&&!/[\x00-\x1f\x7f]/.test(s);
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000000;
let ready;
function init(db){return ready||(ready=db.query(`
CREATE TABLE IF NOT EXISTS partner_accounts(user_id uuid PRIMARY KEY REFERENCES web_users(id) ON DELETE CASCADE,status text NOT NULL CHECK(status IN ('pending','approved','suspended')),created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS partner_bots(id uuid PRIMARY KEY,owner_id uuid NOT NULL REFERENCES partner_accounts(user_id) ON DELETE CASCADE,name text NOT NULL,token_hash text UNIQUE,seen_at timestamptz,connection text NOT NULL DEFAULT 'offline',group_count integer NOT NULL DEFAULT 0,command_count bigint NOT NULL DEFAULT 0,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS partner_bots_owner ON partner_bots(owner_id);
CREATE TABLE IF NOT EXISTS partner_audit(id bigserial PRIMARY KEY,actor uuid NOT NULL,action text NOT NULL,target uuid,created_at timestamptz NOT NULL DEFAULT now());
`).catch(e=>{ready=null;throw e;}));}
export async function partnerRoutes({req,path,reply,db,user,body,origin,rate}){
 if(path==='/api/partner/heartbeat'){
  const token=req.headers.authorization;
  if(req.method!=='POST'||typeof token!=='string'||!/^Bearer pnl_[a-f0-9]{64}$/.test(token))return reply(401,{error:'Não autorizado.'});
  await init(db);const digest=hash(token.slice(7));
  const {rows:[bot]}=await db.query("SELECT b.id FROM partner_bots b JOIN partner_accounts a ON a.user_id=b.owner_id WHERE b.token_hash=$1 AND a.status='approved'",[digest]);
  if(!bot)return reply(401,{error:'Integração inválida ou revogada.'});
  await rate('partner-bot:'+bot.id,12,60);
  const x=await body(req);
  if(Object.keys(x).some(k=>!['connection','groups','commands'].includes(k))||!['online','offline','connecting'].includes(x.connection)||!count(x.groups)||!count(x.commands))return reply(400,{error:'Estatísticas inválidas.'});
  const result=await db.query("UPDATE partner_bots b SET seen_at=now(),connection=$2,group_count=$3,command_count=$4 WHERE b.token_hash=$1 AND EXISTS (SELECT 1 FROM partner_accounts a WHERE a.user_id=b.owner_id AND a.status='approved') RETURNING id",[digest,x.connection,x.groups,x.commands]);
  return result.rowCount?reply(200,{ok:true}):reply(401,{error:'Integração revogada.'});
 }
 const u=await user(req);if(!u?.google_sub||!u.verified_at)return reply(403,{error:'Entre com uma conta Google verificada.'});
 if(req.method==='POST'&&req.headers.origin!==origin)return reply(403,{error:'Origem não autorizada.'});
 await rate('partner-user:'+u.id,req.method==='POST'?15:60,60);await init(db);
 if(path==='/api/partner/admin'){
  if(!isAdmin(u))return reply(403,{error:'Acesso restrito.'});
  if(req.method==='GET'){const {rows}=await db.query("SELECT a.user_id,a.status,a.created_at,u.email,u.full_name,(SELECT count(*) FROM partner_bots b WHERE b.owner_id=a.user_id) AS bots,(SELECT count(*) FROM partner_bots b WHERE b.owner_id=a.user_id AND b.seen_at>now()-interval '90 seconds' AND b.connection='online' AND b.token_hash IS NOT NULL) AS online FROM partner_accounts a JOIN web_users u ON u.id=a.user_id ORDER BY a.created_at DESC LIMIT 200");return reply(200,{partners:rows});}
  if(req.method!=='POST')return reply(405,{error:'Método inválido.'});const x=await body(req);if(!uuid(x.userId)||!['approved','suspended'].includes(x.status))return reply(400,{error:'Dados inválidos.'});
  const c=await db.connect();try{await c.query('BEGIN');const result=await c.query('UPDATE partner_accounts SET status=$2 WHERE user_id=$1 RETURNING user_id',[x.userId,x.status]);if(!result.rowCount){await c.query('ROLLBACK');return reply(404,{error:'Sócio não encontrado.'});}if(x.status==='suspended')await c.query("UPDATE partner_bots SET token_hash=NULL,connection='offline' WHERE owner_id=$1",[x.userId]);await c.query('INSERT INTO partner_audit(actor,action,target) VALUES($1,$2,$3)',[u.id,x.status,x.userId]);await c.query('COMMIT');return reply(200,{ok:true});}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 if(path==='/api/partner/dashboard'&&req.method==='GET'){const {rows:[account]}=await db.query('SELECT status FROM partner_accounts WHERE user_id=$1',[u.id]);const bots=account?.status==='approved'?(await db.query('SELECT id,name,seen_at,connection,group_count,command_count,token_hash IS NOT NULL AS keyed FROM partner_bots WHERE owner_id=$1 ORDER BY created_at',[u.id])).rows:[];return reply(200,{status:account?.status||'none',bots});}
 if(req.method!=='POST')return reply(405,{error:'Método inválido.'});
 if(path==='/api/partner/apply'){await db.query("INSERT INTO partner_accounts(user_id,status) VALUES($1,'pending') ON CONFLICT DO NOTHING",[u.id]);return reply(200,{ok:true});}
 if(path!=='/api/partner/bot')return reply(404,{error:'Não encontrado.'});
 const x=await body(req);if(!['create','rotate','revoke'].includes(x.action)||x.action==='create'&&!nameOk(x.name)||x.action!=='create'&&!uuid(x.id))return reply(400,{error:'Dados inválidos.'});
 const c=await db.connect();try{await c.query('BEGIN');const {rows:[account]}=await c.query('SELECT status FROM partner_accounts WHERE user_id=$1 FOR UPDATE',[u.id]);if(account?.status!=='approved'){await c.query('ROLLBACK');return reply(403,{error:'Acesso de sócio não aprovado.'});}
 const token=x.action==='revoke'?null:'pnl_'+randomBytes(32).toString('hex');let id=x.id;
 if(x.action==='create'){const {rows:[n]}=await c.query('SELECT count(*)::int AS total FROM partner_bots WHERE owner_id=$1',[u.id]);if(n.total>=5){await c.query('ROLLBACK');return reply(409,{error:'Limite piloto de cinco bots.'});}id=randomUUID();await c.query('INSERT INTO partner_bots(id,owner_id,name,token_hash) VALUES($1,$2,$3,$4)',[id,u.id,x.name.trim(),hash(token)]);}
 else{const result=await c.query("UPDATE partner_bots SET token_hash=$3,connection='offline',seen_at=NULL WHERE id=$1 AND owner_id=$2 RETURNING id",[id,u.id,token?hash(token):null]);if(!result.rowCount){await c.query('ROLLBACK');return reply(404,{error:'Bot não encontrado.'});}}
 await c.query('INSERT INTO partner_audit(actor,action,target) VALUES($1,$2,$3)',[u.id,x.action,id]);await c.query('COMMIT');return reply(200,{ok:true,id,...(token?{token}:{})});
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
