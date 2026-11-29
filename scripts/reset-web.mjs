import pg from 'pg';
if(process.argv[2]!=='--confirm-reset-paneleiro')throw Error('Use --confirm-reset-paneleiro somente após backup. Apaga todas as contas e histórico do site.');
if(!process.env.DATABASE_URL)throw Error('DATABASE_URL ausente');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:10000});
const c=await pool.connect();try{await c.query('BEGIN');await c.query('TRUNCATE web_executions,web_sessions,web_codes,web_reset,web_oauth,web_rate,web_users');await c.query('COMMIT');console.log('Banco do site zerado: contas, sessões, códigos, cotas e histórico.');}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();await pool.end();}
