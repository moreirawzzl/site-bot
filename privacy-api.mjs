// Privacy requests are tied to the authenticated account, never to a supplied email.
import {randomUUID} from 'node:crypto';
import {isAdmin} from './admin-api.mjs';
export const policyVersion='2026-12-07';
const kinds=new Set(['access','correction','deletion','portability','objection','consent_withdrawal','cancellation','refund']);
const statuses=new Set(['reviewing','completed','rejected']);
let initialized;
export const privacySchema=`
CREATE TABLE IF NOT EXISTS web_privacy_requests(
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES web_users(id) ON DELETE CASCADE,
 kind text NOT NULL, status text NOT NULL DEFAULT 'pending',
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS web_privacy_requests_user ON web_privacy_requests(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS web_policy_ack(
 user_id uuid NOT NULL REFERENCES web_users(id) ON DELETE CASCADE,
 version text NOT NULL, acknowledged_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,version)
);
CREATE TABLE IF NOT EXISTS web_privacy_audit(
 id uuid PRIMARY KEY, actor uuid NOT NULL, request_id uuid NOT NULL, action text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);`;
function init(db){return initialized||(initialized=db.query(privacySchema).catch(e=>{initialized=null;throw e}));}
export async function acknowledge(db,id,version=policyVersion){await init(db);await db.query('INSERT INTO web_policy_ack(user_id,version) VALUES($1,$2) ON CONFLICT DO NOTHING',[id,version]);}
export async function privacyRoutes({req,path,reply,db,user,body,rate}){
 const u=await user(req);
 if(!u?.verified_at)return reply(403,{error:'Entre com uma conta verificada.'});
 await rate('privacy-user:'+u.id,req.method==='GET'?30:10,60);
 if(path==='/api/privacy/admin'&&!isAdmin(u))return reply(403,{error:'Acesso restrito.'});
 await init(db);
 if(path==='/api/privacy/me'&&req.method==='GET'){
  const {rows:requests}=await db.query('SELECT id,kind,status,created_at,updated_at FROM web_privacy_requests WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100',[u.id]);
  const {rows:ack}=await db.query('SELECT version,acknowledged_at FROM web_policy_ack WHERE user_id=$1 ORDER BY acknowledged_at DESC',[u.id]);
  return reply(200,{requests,ack,version:policyVersion,admin:isAdmin(u)});
 }
 if(path==='/api/privacy/export'&&req.method==='GET'){
  await rate('privacy-export:'+u.id,3,3600);
  const {rows:executions}=await db.query('SELECT command,response,status,created_at FROM web_executions WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1000',[u.id]);
  const {rows:requests}=await db.query('SELECT id,kind,status,created_at,updated_at FROM web_privacy_requests WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100',[u.id]);
  const {rows:ack}=await db.query('SELECT version,acknowledged_at FROM web_policy_ack WHERE user_id=$1',[u.id]);
  return reply(200,{account:{username:u.username,name:u.full_name,email:u.email,verified:!!u.verified_at},executions,requests,ack,scope:'Dados da conta web. Solicite acesso para dados de outras integrações.'});
 }
 if(path==='/api/privacy/request'&&req.method==='POST'){
  const x=await body(req);
  if(Object.keys(x).length!==1||!kinds.has(x.kind))return reply(400,{error:'Escolha uma solicitação válida.'});
  await rate('privacy-request:'+u.id,5,86400);
  const c=await db.connect();try{await c.query('BEGIN');await c.query('SELECT id FROM web_users WHERE id=$1 FOR UPDATE',[u.id]);
   const {rows:[existing]}=await c.query("SELECT id FROM web_privacy_requests WHERE user_id=$1 AND kind=$2 AND status IN ('pending','reviewing') LIMIT 1",[u.id,x.kind]);
   const id=existing?.id||randomUUID();if(!existing)await c.query('INSERT INTO web_privacy_requests(id,user_id,kind) VALUES($1,$2,$3)',[id,u.id,x.kind]);
   await c.query('COMMIT');return reply(200,{id,existing:!!existing});
  }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
 }
 if(path==='/api/privacy/ack'&&req.method==='POST'){
  const x=await body(req);if(Object.keys(x).length!==1||x.version!==policyVersion)return reply(400,{error:'Atualize a página e leia a versão atual.'});
  await acknowledge(db,u.id);return reply(200,{ok:true});
 }
 if(path==='/api/privacy/admin'&&req.method==='GET'){
  const {rows:requests}=await db.query("SELECT r.id,r.kind,r.status,r.created_at,r.updated_at,u.email FROM web_privacy_requests r JOIN web_users u ON u.id=r.user_id ORDER BY CASE WHEN r.status IN ('pending','reviewing') THEN 0 ELSE 1 END,r.created_at DESC LIMIT 200");
  return reply(200,{requests});
 }
 if(path==='/api/privacy/admin'&&req.method==='POST'){
  const x=await body(req);if(Object.keys(x).length!==2||typeof x.id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x.id)||!statuses.has(x.status))return reply(400,{error:'Dados inválidos.'});
  const c=await db.connect();try{await c.query('BEGIN');
   const result=await c.query("UPDATE web_privacy_requests SET status=$2,updated_at=now() WHERE id=$1 AND status IN ('pending','reviewing') RETURNING id",[x.id,x.status]);
   if(result.rowCount)await c.query('INSERT INTO web_privacy_audit(id,actor,request_id,action) VALUES($1,$2,$3,$4)',[randomUUID(),u.id,x.id,x.status]);
   await c.query('COMMIT');return reply(result.rowCount?200:409,result.rowCount?{ok:true}:{error:'Solicitação não encontrada ou já encerrada.'});
  }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
 }
 return reply(404,{error:'Não encontrado.'});
}
