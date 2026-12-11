import {activeSession,activePresence,nextInventoryStatus} from './panel-presence.mjs';
import {welcomePatch} from './welcome-settings.mjs';
import {accessSchema,memberAccess} from './member-access.mjs';
import {timingSafeEqual,randomUUID} from 'node:crypto';
const email=(process.env.ADMIN_EMAIL||'').trim().toLowerCase();
export const isAdmin=u=>Boolean(email&&u?.verified_at&&u?.google_sub&&u?.email?.toLowerCase()===email);
const schema=`
CREATE TABLE IF NOT EXISTS bot_panel_control(id integer PRIMARY KEY CHECK(id=1),running boolean NOT NULL DEFAULT true,revision integer NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now());
INSERT INTO bot_panel_control(id) VALUES(1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS bot_panel_status(id integer PRIMARY KEY CHECK(id=1),payload jsonb NOT NULL,seen_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS bot_panel_groups(jid text PRIMARY KEY,name text NOT NULL,commands bigint NOT NULL DEFAULT 0,elapsed_ms bigint NOT NULL DEFAULT 0,heavy bigint NOT NULL DEFAULT 0,last_command timestamptz,seen_at timestamptz NOT NULL DEFAULT now(),present boolean NOT NULL DEFAULT true,trial_start timestamptz,trial_end timestamptz,paid boolean NOT NULL DEFAULT false,paused boolean NOT NULL DEFAULT false);
ALTER TABLE bot_panel_groups ADD COLUMN IF NOT EXISTS client_brand jsonb NOT NULL DEFAULT '{}';
ALTER TABLE bot_panel_groups ADD COLUMN IF NOT EXISTS client_email text;
ALTER TABLE bot_panel_groups ADD COLUMN IF NOT EXISTS client_plan text;
ALTER TABLE bot_panel_groups ADD COLUMN IF NOT EXISTS client_until timestamptz;
ALTER TABLE bot_panel_groups ADD COLUMN IF NOT EXISTS client_paused boolean NOT NULL DEFAULT false;
ALTER TABLE bot_panel_groups ADD COLUMN IF NOT EXISTS disabled_commands text[] NOT NULL DEFAULT '{}';
ALTER TABLE bot_panel_groups ADD COLUMN IF NOT EXISTS settings_revision bigint NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS bot_panel_presence(jid text NOT NULL REFERENCES bot_panel_groups(jid) ON DELETE CASCADE,instance text NOT NULL,present boolean NOT NULL,seen_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(jid,instance));
CREATE TABLE IF NOT EXISTS bot_panel_policy_ack(jid text NOT NULL REFERENCES bot_panel_groups(jid) ON DELETE CASCADE,instance text NOT NULL,revision bigint NOT NULL,seen_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(jid,instance));
CREATE TABLE IF NOT EXISTS bot_panel_leave(id uuid PRIMARY KEY,jid text NOT NULL, status text NOT NULL DEFAULT 'pending',created_at timestamptz NOT NULL DEFAULT now(),finished_at timestamptz);
ALTER TABLE bot_panel_leave ADD COLUMN IF NOT EXISTS instance text;
ALTER TABLE bot_panel_leave ADD COLUMN IF NOT EXISTS session_key text;
DROP INDEX IF EXISTS bot_panel_leave_pending;
CREATE INDEX IF NOT EXISTS bot_panel_leave_lookup ON bot_panel_leave(jid,status,created_at);
CREATE TABLE IF NOT EXISTS bot_panel_audit(id bigserial PRIMARY KEY,actor uuid,action text NOT NULL,target text,created_at timestamptz NOT NULL DEFAULT now());
`;
let initialized;function init(db){return initialized||(initialized=db.query(schema+accessSchema).catch(e=>{initialized=null;throw e;}));}
const validJid=s=>typeof s==='string'&&/^\d+(?:-\d+)?@g\.us$/.test(s)&&s.length<100;
const num=x=>Number.isSafeInteger(x)&&x>=0?Math.min(x,1e12):0;
const clean=(x,n=100)=>String(x??'').replace(/[\u0000-\u001f\u007f]/g,' ').slice(0,n);
function bridgeAuth(req){const secret=process.env.BOT_BRIDGE_SECRET||'';const supplied=req.headers.authorization||'';const expected='Bearer '+secret;return /^[a-f0-9]{64}$/i.test(secret)&&typeof supplied==='string'&&Buffer.byteLength(supplied)===Buffer.byteLength(expected)&&timingSafeEqual(Buffer.from(supplied),Buffer.from(expected));}
export async function adminRoutes({req,path,reply,db,user,body,origin,rate}){
 if(path==='/api/bridge/welcome'){
  if(req.method!=='POST'||!bridgeAuth(req))return reply(401,{error:'Não autorizado.'});
  await init(db);const x=await body(req);
  if(!validJid(x.jid)||Object.keys(x).some(k=>!['jid','patch'].includes(k)))return reply(400,{error:'Grupo inválido.'});
  await rate?.('bridge:welcome:'+x.jid,120,60);
  const allowed="present AND NOT paused AND NOT client_paused AND (paid OR trial_end IS NULL OR trial_end>now()) AND (client_email IS NULL OR client_plan IS DISTINCT FROM 'rent' OR client_until>now())";
  let r;
  if(x.patch===undefined)r=await db.query('SELECT client_brand,settings_revision FROM bot_panel_groups WHERE jid=$1 AND '+allowed,[x.jid]);
  else{let patch;try{patch=welcomePatch(x.patch);}catch(e){return reply(400,{error:e.message});}
   r=await db.query('UPDATE bot_panel_groups SET client_brand=client_brand || $2::jsonb,settings_revision=settings_revision+1 WHERE jid=$1 AND '+allowed+' RETURNING client_brand,settings_revision',[x.jid,JSON.stringify(patch)]);
  }
  if(!r.rows.length)return reply(403,{error:'Grupo indisponível ou acesso pausado. Confira o painel.'});
  return reply(200,{settings:r.rows[0]});
 }
 if(path==='/api/bridge/member-access'){
  if(req.method!=='POST'||!bridgeAuth(req))return reply(401,{error:'Não autorizado.'});
  await init(db);const x=await body(req);await rate?.('bridge:member:'+String(x.jid||'').slice(0,100),600,60);
  return memberAccess({db,x,reply,bridge:true});
 }
 if(path==='/api/bridge/poll'){
  if(req.method!=='POST'||!bridgeAuth(req))return reply(401,{error:'Não autorizado.'});
  await rate?.('bridge:poll',120,60);
  await init(db);
  const x=await body(req);
  const status={connection:['online','offline','connecting','stopped','qr'].includes(x.connection)?x.connection:'offline',rss:num(x.rss),uptime:num(x.uptime),worker:Boolean(x.worker),version:clean(x.version,40)};
  const groups=Array.isArray(x.groups)?x.groups.slice(0,50):[];
  const instance=['moreira','andrade'].includes(x.instance)?x.instance:null;
  const membership=x.membership;
  const session=x.session===undefined?null:x.session;
  if(session!==null&&(typeof session!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(session)))return reply(400,{error:'Sessão inválida.'});
  if(session!==null&&!instance)return reply(400,{error:'Instância inválida.'});
  const changes=x.membershipUpdates;
  if(changes!==undefined&&(!instance||!Array.isArray(changes)||changes.length>100||changes.some(g=>!validJid(g?.jid)||typeof g.present!=='boolean')))return reply(400,{error:'Alteração de presença inválida.'});
  if(membership!==undefined&&(!instance||x.inventory!==true||!Array.isArray(membership)||membership.length>2000||!membership.every(validJid)))return reply(400,{error:'Lista de grupos inválida.'});
  const c=await db.connect();try{
  await c.query('BEGIN');
  // Serialize bridge updates; never combine the account that last reported with another account's inventory.
  await c.query('SELECT pg_advisory_xact_lock(741003)');
  const {rows:[previous]}=await c.query('SELECT payload,seen_at FROM bot_panel_status WHERE id=1 FOR UPDATE');
  const state=nextInventoryStatus(previous,{...status,instance,session,hasInventory:membership!==undefined});
  Object.assign(status,{instance,session,inventoryReady:state.inventoryReady});
  const verifiedSession=state.online&&(state.inventoryReady||session!==null);
  // Preserve historical rows and paid plans. A stats batch is not proof of current presence.
  for(const g of groups){
   if(!validJid(g?.jid))continue;
   const last=Number.isFinite(g.last)&&g.last>0&&g.last<=Date.now()+60000?new Date(g.last):null;
   await c.query(`INSERT INTO bot_panel_groups(jid,name,commands,elapsed_ms,heavy,last_command,present) VALUES($1,$2,$3,$4,$5,$6,false) ON CONFLICT(jid) DO UPDATE SET name=CASE WHEN excluded.name='' THEN bot_panel_groups.name ELSE excluded.name END,commands=GREATEST(bot_panel_groups.commands,excluded.commands),elapsed_ms=GREATEST(bot_panel_groups.elapsed_ms,excluded.elapsed_ms),heavy=GREATEST(bot_panel_groups.heavy,excluded.heavy),last_command=GREATEST(bot_panel_groups.last_command,excluded.last_command),seen_at=now()`,[g.jid,clean(g.name),num(g.commands),num(g.elapsed),num(g.heavy),last]);
  }
  if(state.online&&!state.same){
   // Invalidate old presence and acknowledgements on account switch, reconnect or agent restart.
   await c.query("UPDATE bot_panel_presence SET present=false,seen_at=now() WHERE instance=$1 AND present",[instance]);
   await c.query("DELETE FROM bot_panel_policy_ack WHERE instance=$1",[instance]);
  }
  if(state.online&&membership!==undefined){
   await c.query("INSERT INTO bot_panel_groups(jid,name,present) SELECT DISTINCT jid,'',false FROM unnest($1::text[]) AS ids(jid) ON CONFLICT DO NOTHING",[membership]);
   await c.query("INSERT INTO bot_panel_presence(jid,instance,present) SELECT DISTINCT jid,$2,true FROM unnest($1::text[]) AS ids(jid) ON CONFLICT(jid,instance) DO UPDATE SET present=true,seen_at=now()",[membership,instance]);
   await c.query("UPDATE bot_panel_presence SET present=false,seen_at=now() WHERE instance=$2 AND present AND NOT(jid=ANY($1::text[]))",[membership,instance]);
  }
  if(verifiedSession&&Array.isArray(changes))for(const change of changes){
   await c.query("INSERT INTO bot_panel_groups(jid,name,present) VALUES($1,$2,false) ON CONFLICT(jid) DO UPDATE SET name=CASE WHEN excluded.name='' THEN bot_panel_groups.name ELSE excluded.name END",[change.jid,clean(change.name)]);
   await c.query("INSERT INTO bot_panel_presence(jid,instance,present) VALUES($1,$2,$3) ON CONFLICT(jid,instance) DO UPDATE SET present=excluded.present,seen_at=now()",[change.jid,instance,change.present]);
  }
  if(verifiedSession)for(const ack of (Array.isArray(x.policyAcks)?x.policyAcks.slice(0,100):[])){if(!validJid(ack?.jid)||!Number.isSafeInteger(ack.revision)||ack.revision<0)continue;await c.query('INSERT INTO bot_panel_policy_ack(jid,instance,revision) SELECT jid,$2,$3 FROM bot_panel_groups WHERE jid=$1 AND settings_revision>=$3 AND EXISTS(SELECT 1 FROM bot_panel_presence p WHERE p.jid=$1 AND p.instance=$2 AND p.present) ON CONFLICT(jid,instance) DO UPDATE SET revision=GREATEST(bot_panel_policy_ack.revision,excluded.revision),seen_at=now()',[ack.jid,instance,ack.revision]);}
  const sessionKey=session||'legacy';
  if(verifiedSession)for(const ack of (Array.isArray(x.leaveResults)?x.leaveResults.slice(0,20):[])){
    if(!/^[a-f0-9-]{36}$/i.test(ack?.id||'')||!['success','failed'].includes(ack.status))continue;
    const {rows:[job]}=await c.query("SELECT jid FROM bot_panel_leave WHERE id=$1 AND instance=$2 AND session_key=$3 AND status='pending' FOR UPDATE",[ack.id,instance,sessionKey]);if(!job)continue;
    if(ack.status==='success')await c.query("UPDATE bot_panel_presence SET present=false,seen_at=now() WHERE jid=$1 AND instance=$2",[job.jid,instance]);
    await c.query("UPDATE bot_panel_leave SET status=$2,finished_at=now() WHERE id=$1",[ack.id,ack.status]);
    await c.query('INSERT INTO bot_panel_audit(action,target) VALUES($1,$2)',['leave_'+ack.status,job.jid]);
  }
  await c.query("INSERT INTO bot_panel_status(id,payload,seen_at) VALUES(1,$1,now()) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,seen_at=now()",[JSON.stringify(status)]);
  // This flag is only the current inventory, never the union of past paired phones.
  await c.query(`UPDATE bot_panel_groups g SET present=${activePresence('g.jid')} WHERE present IS DISTINCT FROM ${activePresence('g.jid')}`);
  if(verifiedSession)await c.query("UPDATE bot_panel_leave l SET status='success',finished_at=now() WHERE status='pending' AND instance=$1 AND session_key=$2 AND EXISTS(SELECT 1 FROM bot_panel_presence p WHERE p.jid=l.jid AND p.instance=$1 AND NOT p.present)",[instance,sessionKey]);
  await c.query("UPDATE bot_panel_leave SET status='expired',finished_at=now() WHERE status='pending' AND (created_at<now()-interval '10 minutes' OR instance IS NULL OR session_key IS NULL OR ($1::boolean AND (instance IS DISTINCT FROM $2 OR session_key IS DISTINCT FROM $3)))",[verifiedSession,instance,sessionKey]);
  const {rows:leaveJobs}=verifiedSession?await c.query("SELECT id,jid FROM bot_panel_leave l WHERE status='pending' AND instance=$1 AND session_key=$2 AND EXISTS(SELECT 1 FROM bot_panel_presence p WHERE p.jid=l.jid AND p.instance=$1 AND p.present) ORDER BY created_at LIMIT 10",[instance,sessionKey]):{rows:[]};
  const {rows:[control]}=await c.query('SELECT running,revision FROM bot_panel_control WHERE id=1');
  const {rows:policies}=await c.query('SELECT jid,paused,paid,trial_end,client_email,client_plan,client_until,client_paused,disabled_commands,client_brand,settings_revision FROM bot_panel_groups');
  const blocked=policies.filter(g=>g.paused||g.client_paused||(g.client_email&&g.client_plan==='rent'&&(!g.client_until||new Date(g.client_until)<=new Date()))||(!g.paid&&g.trial_end&&new Date(g.trial_end)<=new Date()));
  await c.query('COMMIT');return reply(200,{control,leaveJobs,blocked:blocked.map(g=>g.jid),policies:policies.map(g=>({jid:g.jid,paused:g.paused||g.client_paused,paid:g.paid,trialEnd:g.trial_end?new Date(g.trial_end).getTime():null,clientUntil:g.client_email&&g.client_plan==='rent'?(g.client_until?new Date(g.client_until).getTime():1):null,disabledCommands:g.disabled_commands,brand:g.client_brand,settingsRevision:Number(g.settings_revision)}))});
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 const u=await user(req);
 if(u)await rate?.('panel-user:'+u.id,req.method==='POST'?45:120,60);
 if(path.startsWith('/api/client/'))return clientRoutes({req,path,reply,db,u,body,origin});
 if(!isAdmin(u))return reply(403,{error:'Acesso exclusivo do administrador.'});
 await init(db);
 if(path==='/api/admin/dashboard'&&req.method==='GET'){
  const {rows:[control]}=await db.query('SELECT running,revision,updated_at FROM bot_panel_control WHERE id=1');
  const {rows:[status]}=await db.query('SELECT payload,seen_at FROM bot_panel_status WHERE id=1');
  const {rows:groups}=await db.query("SELECT g.jid,g.name,g.commands,g.elapsed_ms,g.heavy,g.last_command,g.seen_at,g.present,g.trial_start,g.trial_end,g.paid,g.paused,g.client_email,g.client_plan,g.client_until,g.client_paused,g.settings_revision, (SELECT status FROM bot_panel_leave l WHERE l.jid=g.jid AND l.instance=(SELECT payload->>'instance' FROM bot_panel_status WHERE id=1) AND l.session_key=(SELECT COALESCE(payload->>'session','legacy') FROM bot_panel_status WHERE id=1) ORDER BY created_at DESC LIMIT 1) AS leave_status, (SELECT coalesce(jsonb_agg(jsonb_build_object('instance',p.instance,'revision',a.revision,'seen_at',a.seen_at)), '[]'::jsonb) FROM bot_panel_presence p LEFT JOIN bot_panel_policy_ack a ON a.jid=p.jid AND a.instance=p.instance WHERE p.jid=g.jid AND p.present AND p.instance=(SELECT payload->>'instance' FROM bot_panel_status WHERE id=1)) AS sync_acks,CASE WHEN paused OR client_paused THEN 'paused' WHEN client_plan='rent' AND (client_until IS NULL OR client_until<=now()) THEN 'expired' WHEN paid THEN 'paid' WHEN trial_end IS NULL THEN 'unassigned' WHEN trial_end>now() THEN 'trial' ELSE 'expired' END AS access FROM bot_panel_groups g WHERE g.present AND "+activePresence('g.jid')+" ORDER BY commands DESC");
  const {rows:audit}=await db.query('SELECT action,target,created_at FROM bot_panel_audit ORDER BY id DESC LIMIT 30');
  const serverTime=new Date().toISOString(),lastSeen=status?.seen_at?new Date(status.seen_at).getTime():0;const fresh=lastSeen>0&&Date.now()-lastSeen<90000;
  return reply(200,{control,status:status||null,groups,audit,integration:{configured:/^[a-f0-9]{64}$/i.test(process.env.BOT_BRIDGE_SECRET||''),fresh,serverTime,lastSeen:status?.seen_at||null,inventoryReady:Boolean(fresh&&status?.payload?.connection==='online'&&status?.payload?.inventoryReady),instance:status?.payload?.instance||null}});
 }
 if(req.method!=='POST'||req.headers.origin!==origin)return reply(403,{error:'Origem não autorizada.'});
 const x=await body(req);
 if(path==='/api/admin/control'&&['start','stop','restart'].includes(x.action)){
  const c=await db.connect();try{await c.query('BEGIN');await c.query("UPDATE bot_panel_control SET running=$1,revision=revision+CASE WHEN $2 THEN 1 ELSE 0 END,updated_at=now() WHERE id=1",[x.action!=='stop',x.action==='restart']);await c.query('INSERT INTO bot_panel_audit(actor,action) VALUES($1,$2)',[u.id,x.action]);await c.query('COMMIT');}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}return reply(200,{ok:true});
 }
 if(path==='/api/admin/group'&&validJid(x.jid)&&['link','unlink'].includes(x.action)){
 const address=typeof x.email==='string'?x.email.trim().toLowerCase():'';
 if(x.action==='link'&&(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)||address.length>254||!['trial','rent','buy'].includes(x.plan)))return reply(400,{error:'E-mail ou plano inválido.'});
 const c=await db.connect();try{await c.query('BEGIN');const {rows:[g]}=await c.query('SELECT jid,client_email FROM bot_panel_groups WHERE jid=$1 AND present AND '+activePresence()+' FOR UPDATE',[x.jid]);if(!g){await c.query('ROLLBACK');return reply(404,{error:'Grupo não encontrado.'});}
 if(x.action==='link'){const {rows:[account]}=await c.query('SELECT id FROM web_users WHERE lower(email)=$1 AND google_sub IS NOT NULL AND verified_at IS NOT NULL',[address]);if(!account){await c.query('ROLLBACK');return reply(400,{error:'O cliente deve primeiro entrar no site pelo Google.'});}
 await c.query("UPDATE bot_panel_groups SET client_email=$2,client_plan=$3,client_until=CASE WHEN $3='rent' THEN now()+interval '30 days' ELSE NULL END,client_paused=CASE WHEN client_email=$2 THEN client_paused ELSE false END,disabled_commands=CASE WHEN client_email=$2 THEN disabled_commands ELSE '{}' END,client_brand=CASE WHEN client_email=$2 THEN client_brand ELSE '{}' END,paid=$3<>'trial',paused=false,trial_start=CASE WHEN $3='trial' THEN now() ELSE NULL END,trial_end=CASE WHEN $3='trial' THEN now()+interval '5 days' ELSE NULL END WHERE jid=$1",[x.jid,address,x.plan]);}
 else await c.query("UPDATE bot_panel_groups SET client_email=NULL,client_plan=NULL,client_until=NULL,client_paused=false,disabled_commands='{}',client_brand='{}' WHERE jid=$1",[x.jid]);
 if(x.action==='unlink'||g.client_email!==address)await c.query('DELETE FROM bot_member_access WHERE jid=$1',[x.jid]);
 await c.query('UPDATE bot_panel_groups SET settings_revision=settings_revision+1 WHERE jid=$1',[x.jid]);
 await c.query('INSERT INTO bot_panel_audit(actor,action,target) VALUES($1,$2,$3)',[u.id,'client_'+x.action,x.jid]);await c.query('COMMIT');return reply(200,{ok:true});
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 if(path==='/api/admin/group'&&validJid(x.jid)&&x.action==='leave'){
 const c=await db.connect();try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(741003)');const {rows:[g]}=await c.query('SELECT present FROM bot_panel_groups WHERE jid=$1 AND '+activePresence()+' FOR UPDATE',[x.jid]);if(!g?.present){await c.query('ROLLBACK');return reply(409,{error:'Grupo não está detectado.'});}const job=await c.query("INSERT INTO bot_panel_leave(id,jid,instance,session_key) SELECT $1,$2,payload->>'instance',COALESCE(payload->>'session','legacy') FROM bot_panel_status s WHERE "+activeSession('s')+" AND NOT EXISTS(SELECT 1 FROM bot_panel_leave l WHERE l.jid=$2 AND l.status='pending') ON CONFLICT DO NOTHING RETURNING id",[randomUUID(),x.jid]);if(job.rowCount)await c.query("INSERT INTO bot_panel_audit(actor,action,target) VALUES($1,'leave_requested',$2)",[u.id,x.jid]);await c.query('COMMIT');return reply(200,{ok:true});}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 if(path==='/api/admin/group'&&validJid(x.jid)&&['trial','paid','pause','resume'].includes(x.action)){
  const updates={trial:"trial_start=now(),trial_end=now()+interval '5 days',paid=false,paused=false",paid:'paid=true,paused=false',pause:'paused=true',resume:'paused=false'};
  const c=await db.connect();try{await c.query('BEGIN');const result=await c.query('UPDATE bot_panel_groups SET '+updates[x.action]+',settings_revision=settings_revision+1 WHERE jid=$1 AND present AND '+activePresence()+'',[x.jid]);if(!result.rowCount){await c.query('ROLLBACK');return reply(404,{error:'Grupo não encontrado.'});}await c.query('INSERT INTO bot_panel_audit(actor,action,target) VALUES($1,$2,$3)',[u.id,x.action,x.jid]);await c.query('COMMIT');}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}return reply(200,{ok:true});
 }
 return reply(404,{error:'Não encontrado.'});
}

const clientCommands=["ping","menu","play","figaudio","figfrase","velha","quiz","aura","provavel","clima","cep","tomp3","ocr","removerfundo","fig","sticker","frase","quote","togif","toimg","spotify","mp4","qrcode","lerqrcode","traduzir","pdf","zip","extrairpdf","traduziraudio","resumiraudio","pesquisar","cotacao","ranking","pontos","rankaura","roubaraura","perfil","enquete","regras","pergunta","desculpa","oraculo","tribunal","caos","ddd","dicionario","noticias","resumo","transcrever","lembrete","agendar","gerarlink","blackjack","truco","detetive","link","termo","stop","memoria","cacapalavras","bandeira","adivinhe","charada","contrarelogio","enigma","quiz_animais","batalha","duelojjk","campeonato","feedback","sugestao","autosticker","take"];
export async function hasClient(db,u){if(!u?.google_sub||!u.verified_at)return false;await init(db);const r=await db.query('SELECT 1 FROM bot_panel_groups WHERE client_email=$1 LIMIT 1',[u.email.toLowerCase()]);return !!r.rowCount;}
const clientActive="(NOT paused AND ((client_plan='buy' AND paid) OR (client_plan='rent' AND paid AND client_until>now()) OR (client_plan='trial' AND NOT paid AND trial_end>now())))";
async function clientRoutes({req,path,reply,db,u,body,origin}){
 if(!u?.google_sub||!u.verified_at||typeof u.email!=='string'||!u.email)return reply(403,{error:'Entre com sua conta Google.'});
 await init(db);const email=u.email.toLowerCase(),admin=isAdmin(u);
 if(path==='/api/client/welcome'&&req.method==='POST'&&req.headers.origin===origin){
  const x=await body(req);if(!validJid(x.jid)||Object.keys(x).some(k=>!['jid','patch'].includes(k)))return reply(400,{error:'Grupo inválido.'});
  let patch;try{patch=welcomePatch(x.patch);}catch(e){return reply(400,{error:e.message});}
  const r=await db.query('UPDATE bot_panel_groups SET client_brand=client_brand || $3::jsonb,settings_revision=settings_revision+1 WHERE jid=$1 AND present AND ($4::boolean OR (client_email=$2 AND '+clientActive+')) AND '+activePresence()+' RETURNING jid,client_brand,settings_revision',[x.jid,email,JSON.stringify(patch),admin]);
  if(!r.rows.length)return reply(403,{error:'Grupo indisponível ou plano inativo.'});return reply(200,{settings:r.rows[0]});
 }
 if(path==='/api/client/members'&&req.method==='POST'&&req.headers.origin===origin)return memberAccess({db,x:await body(req),reply,admin,email,clientActive});
 if(path==='/api/client/dashboard'&&req.method==='GET'){const {rows:groups}=await db.query('SELECT jid,name,commands,elapsed_ms,heavy,last_command,present,client_plan,client_until,trial_end,client_paused,disabled_commands,client_brand,settings_revision,(SELECT coalesce(jsonb_agg(jsonb_build_object(\'instance\',a.instance,\'revision\',a.revision,\'seen_at\',a.seen_at)),\'[]\'::jsonb) FROM bot_panel_policy_ack a WHERE a.jid=bot_panel_groups.jid AND a.instance=(SELECT payload->>\'instance\' FROM bot_panel_status WHERE id=1)) AS sync_acks,'+(admin?'present':clientActive)+' AS active FROM bot_panel_groups WHERE present AND '+activePresence()+' AND ($2::boolean OR client_email=$1) ORDER BY name',[email,admin]);return reply(200,{name:u.full_name||u.username,admin,groups,commands:clientCommands});}
 if(path!='/api/client/settings'||req.method!=='POST'||req.headers.origin!==origin)return reply(403,{error:'Operação não autorizada.'});
 const x=await body(req);
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!['jid','brand','paused','disabled'].includes(k))||(Object.hasOwn(x,'brand')&&(Object.hasOwn(x,'paused')||Object.hasOwn(x,'disabled'))))return reply(400,{error:'Configuração inválida.'});
 if(x.brand!==undefined){
 const v=x.brand;if(!v||typeof v!=='object'||Array.isArray(v)||!validJid(x.jid)||Object.keys(v).some(k=>!['name','description','welcomeText','goodbyeText','currency','prefix','welcome','goodbye','antilink','antiflood','resenha','image','customization'].includes(k)))return reply(400,{error:'Configuração inválida.'});
 const brand={};for(const [key,max] of Object.entries({name:40,description:160,welcomeText:400,goodbyeText:400,currency:24})){if(typeof v[key]!=='string'||v[key].length>max||(/^(welcomeText|goodbyeText)$/.test(key)?/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/:/[\u0000-\u001f\u007f]/).test(v[key]))return reply(400,{error:'Texto inválido: '+key});brand[key]=v[key].trim();}
 if(brand.currency&&!/^[\p{L}\p{N}][\p{L}\p{N} -]{1,23}$/u.test(brand.currency))return reply(400,{error:'Moeda: use de 2 a 24 letras, números ou espaços.'});
 if(typeof v.prefix!=='string'||!['.','!','/','#','?','+','-',''].includes(v.prefix))return reply(400,{error:'Prefixo inválido.'});brand.prefix=v.prefix;
 for(const k of ['welcome','goodbye','antilink','antiflood','resenha']){if(typeof v[k]!=='boolean')return reply(400,{error:'Opção inválida.'});brand[k]=v[k];}
 if(typeof v.image!=='string'||v.image.length>240000||v.image&&!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v.image))return reply(400,{error:'Imagem inválida. Envie uma foto JPEG de até 175 KB.'});
 if(v.image){const bytes=Buffer.from(v.image.split(',')[1],'base64');if(bytes.length>175000||bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217)return reply(400,{error:'JPEG inválido.'});}brand.image=v.image;
 const extra=v.customization??{};if(!extra||typeof extra!=='object'||Array.isArray(extra)||Object.keys(extra).some(k=>!['menuTitle','menuFooter','signature','unknownReply','disabledReply','linkWarning','floodWarning','rules','aliases','custom','permissions','initialAura','dailyAura','facil','dificil','impossivel','master'].includes(k)))return reply(400,{error:'Personalização inválida.'});
 const clean=(val,max)=>typeof val==='string'&&val.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(val);
 const customization={};for(const key of ['menuTitle','menuFooter','signature','unknownReply','disabledReply','linkWarning','floodWarning','rules']){const val=extra[key]??'';if(!clean(val,key==='rules'?1000:300))return reply(400,{error:'Texto inválido: '+key});customization[key]=val;}
 const aliases=extra.aliases??[],custom=extra.custom??[],permissions=extra.permissions??{};
 const validName=n=>typeof n==='string'&&/^[a-z][a-z0-9_-]{1,24}$/.test(n);
 const reserved=new Set([...clientCommands,'iniciar','inciar','contratar','teste','voltar','cancelar','push','reiniciar','dono','premium','setprefix','setprefixgp','botligar','botdesligar','sair','moreira','andrade','ambos']);
 if(!Array.isArray(aliases)||aliases.length>20||!Array.isArray(custom)||custom.length>20||!permissions||typeof permissions!=='object'||Array.isArray(permissions))return reply(400,{error:'Limite de personalizações atingido.'});
 for(const x of aliases){if(!x||typeof x!=='object'||Array.isArray(x)||!validName(x.name)||reserved.has(x.name)||!clientCommands.includes(x.target)||['figaudio','agendar'].includes(x.target))return reply(400,{error:'Atalho inválido ou nome reservado.'});reserved.add(x.name);}
 for(const x of custom){if(!x||!validName(x.name)||reserved.has(x.name)||!clean(x.reply,1000)||!x.reply.trim())return reply(400,{error:'Comando personalizado inválido ou reservado.'});reserved.add(x.name);}
 if(Object.keys(permissions).length>clientCommands.length||Object.entries(permissions).some(([k,v])=>!clientCommands.includes(k)||!['all','admins'].includes(v)))return reply(400,{error:'Permissão inválida.'});
 customization.aliases=aliases.map(x=>({name:x.name,target:x.target}));customization.custom=custom.map(x=>({name:x.name,reply:x.reply}));customization.permissions=permissions;
 for(const [k,d] of Object.entries({initialAura:1000,dailyAura:500,facil:100,dificil:500,impossivel:1500,master:6000})){const n=extra[k]??d;if(!Number.isInteger(n)||n<0||n>1000000)return reply(400,{error:'Valor inválido: '+k});customization[k]=n;}
 brand.customization=customization;
 const r=await db.query('UPDATE bot_panel_groups SET client_brand=$3,settings_revision=settings_revision+1 WHERE jid=$1 AND present AND ($4::boolean OR (client_email=$2 AND '+clientActive+')) AND '+activePresence()+' RETURNING jid,settings_revision,client_brand',[x.jid,email,JSON.stringify(brand),admin]);
 if(!r.rowCount)return reply(403,{error:'Grupo sem acesso ativo ou não vinculado.'});return reply(200,{ok:true,settings:r.rows[0]});
 }
 if(!validJid(x.jid)||typeof x.paused!=='boolean'||!Array.isArray(x.disabled)||x.disabled.length>clientCommands.length||x.disabled.some(v=>!clientCommands.includes(v)))return reply(400,{error:'Configuração inválida.'});
 const r=await db.query('UPDATE bot_panel_groups SET client_paused=$3,disabled_commands=$4,settings_revision=settings_revision+1 WHERE jid=$1 AND present AND ($5::boolean OR (client_email=$2 AND '+clientActive+')) AND '+activePresence()+' RETURNING jid,settings_revision,client_paused,disabled_commands',[x.jid,email,x.paused,[...new Set(x.disabled)],admin]);
 if(!r.rowCount)return reply(403,{error:'Grupo sem acesso ativo ou não vinculado à sua conta.'});return reply(200,{ok:true,settings:r.rows[0]});
}
