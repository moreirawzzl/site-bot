import pg from 'pg';
import {readFile} from 'node:fs/promises';
if(!process.env.DATABASE_URL)throw Error('DATABASE_URL ausente');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:10000});
try{await pool.query(await readFile(new URL('../db/001.sql',import.meta.url),'utf8'));const c=await pool.connect();try{await c.query('BEGIN');await c.query('CREATE TEMP TABLE paneleiro_smoke(value integer) ON COMMIT DROP');await c.query('INSERT INTO paneleiro_smoke VALUES (42)');const {rows:[r]}=await c.query('SELECT value FROM paneleiro_smoke');if(r.value!==42)throw Error('Resultado inesperado');await c.query('ROLLBACK');console.log('PostgreSQL: conexão, migração, escrita, leitura e rollback OK.');}finally{c.release();}}finally{await pool.end();}
