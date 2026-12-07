import {timingSafeEqual} from 'node:crypto';
const equal=(a,b)=>typeof a==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export async function maintenance({req,reply,db}){
 const secret=process.env.CRON_SECRET||'';
 if(req.method!=='GET'||secret.length<32||!equal(req.headers.authorization,'Bearer '+secret))return reply(401,{error:'Não autorizado.'});
 // Only already-expired security records. Nothing deletes active accounts, groups or financial records.
 const c=await db.connect();try{await c.query('BEGIN');const {rows:[lock]}=await c.query('SELECT pg_try_advisory_xact_lock(741002) AS acquired');if(!lock.acquired){await c.query('ROLLBACK');return reply(200,{ok:true,skipped:true});}
  const deleted={};for(const table of ['web_sessions','web_codes','web_reset','web_oauth','web_rate']){const r=await c.query('DELETE FROM '+table+' WHERE expires_at<=now()');deleted[table]=r.rowCount;}
  await c.query('COMMIT');console.info(JSON.stringify({event:'security_maintenance',deleted}));return reply(200,{ok:true,deleted});
 }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
}
