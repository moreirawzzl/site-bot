import {activePresence} from './panel-presence.mjs';
const jidOk=s=>typeof s==='string'&&/^\d{5,25}@(s\.whatsapp\.net|lid)$/.test(s);
const groupOk=s=>typeof s==='string'&&/^\d+(?:-\d+)?@g\.us$/.test(s)&&s.length<100;
const commandAliases={fig:'sticker',s:'sticker',jogodavelha:'velha','auto-sticker':'autosticker'};
export const canonicalCommand=s=>Object.hasOwn(commandAliases,s)?commandAliases[s]:s;
const commandOk=s=>typeof s==='string'&&/^[\p{L}\p{N}_-]{1,40}$/u.test(s);
const quotaOk=n=>n===null||(Number.isInteger(n)&&n>=0&&n<=10000);
const idsOf=x=>Array.isArray(x)&&x.length>=1&&x.length<=8&&x.every(jidOk)?[...new Set(x)]:null;
export const accessSchema=
 'CREATE TABLE IF NOT EXISTS bot_member_access(jid text NOT NULL REFERENCES bot_panel_groups(jid) ON DELETE CASCADE, member text NOT NULL, aliases text[] NOT NULL, command_limit integer, sticker_limit integer, denied text[] NOT NULL DEFAULT ARRAY[]::text[], PRIMARY KEY(jid,member));'+
 'CREATE TABLE IF NOT EXISTS bot_member_usage(jid text NOT NULL, member text NOT NULL, day date NOT NULL, commands integer NOT NULL DEFAULT 0, stickers integer NOT NULL DEFAULT 0, PRIMARY KEY(jid,member,day));'+
 'CREATE TABLE IF NOT EXISTS bot_member_receipts(jid text NOT NULL, message text NOT NULL, day date NOT NULL, PRIMARY KEY(jid,message));';
const stickerCommands=new Set(['sticker','figaudio','figfrase','take','autosticker']);
const today="(now() AT TIME ZONE 'America/Sao_Paulo')::date";
export async function memberAccess({db,x,reply,admin=false,email='',bridge=false,clientActive}){
 if(!x||typeof x!=='object'||!groupOk(x.jid)||!['list','set','remove','check'].includes(x.action)||(!bridge&&x.action==='check'))return reply(400,{error:'Operação inválida.'});
 const ids=x.action==='list'?[]:idsOf(x.ids);
 if(!ids)return reply(400,{error:'Identificador do membro inválido.'});
 if(x.action==='check'&&(!commandOk(x.command)||typeof x.message!=='string'||!/^[A-Za-z0-9_-]{1,160}$/.test(x.message)))return reply(400,{error:'Comando inválido.'});
 if(x.action==='set'&&(!['commands','stickers','block','allow','replace'].includes(x.operation)||
 (['commands','stickers'].includes(x.operation)&&!quotaOk(x.value))||
 (['block','allow'].includes(x.operation)&&!commandOk(x.command))||
 (x.operation==='replace'&&(!quotaOk(x.commands)||!quotaOk(x.stickers)||!Array.isArray(x.denied)||x.denied.length>250||!x.denied.every(commandOk)))))return reply(400,{error:'Limites ou permissões inválidos.'});
 const c=await db.connect();let result;
 try{
 await c.query('BEGIN');
 const group=await c.query('SELECT jid FROM bot_panel_groups WHERE jid=$1 AND '+(bridge?'true':'present AND ($2::boolean OR (client_email=$3 AND '+clientActive+')) AND '+activePresence())+' FOR UPDATE',bridge?[x.jid]:[x.jid,admin,email]);
 if(!group.rowCount){await c.query('ROLLBACK');return x.action==='check'?reply(200,{allowed:true}):reply(403,{error:'Grupo não vinculado ou sem acesso ativo.'});}
 if(x.action==='list'){
 const {rows}=await c.query('SELECT a.*,coalesce(u.commands,0) AS used_commands,coalesce(u.stickers,0) AS used_stickers FROM bot_member_access a LEFT JOIN bot_member_usage u ON u.jid=a.jid AND u.member=a.member AND u.day='+today+' WHERE a.jid=$1 ORDER BY a.member',[x.jid]);result={members:rows};
 }else{
 const {rows}=await c.query('SELECT * FROM bot_member_access WHERE jid=$1 AND (member=ANY($2::text[]) OR aliases && $2::text[])',[x.jid,ids]);
 if(x.action==='check'){
 const cmd=canonicalCommand(x.command),isSticker=stickerCommands.has(cmd),isCommand=cmd!=='autosticker';
 result={allowed:true};
 if(rows.length){
 const duplicate=await c.query('SELECT 1 FROM bot_member_receipts WHERE jid=$1 AND message=$2',[x.jid,x.message]);
 if(duplicate.rowCount)result={allowed:false,duplicate:true};
 for(const row of rows){
 if(!result.allowed)break;
 if(row.denied.includes(cmd)||(cmd==='autosticker'&&row.denied.includes('sticker'))){result={allowed:false,reason:'Comando bloqueado para você neste grupo.'};break;}
 const {rows:[u]}=await c.query('SELECT commands,stickers FROM bot_member_usage WHERE jid=$1 AND member=$2 AND day='+today,[x.jid,row.member]);
 if(isCommand&&row.command_limit!==null&&(u?.commands||0)>=row.command_limit){result={allowed:false,reason:'Seu limite diário de comandos acabou.'};break;}
 if(isSticker&&row.sticker_limit!==null&&(u?.stickers||0)>=row.sticker_limit){result={allowed:false,reason:'Seu limite diário de figurinhas acabou.'};break;}
 }
 if(result.allowed){
 await c.query('INSERT INTO bot_member_receipts(jid,message,day) VALUES($1,$2,'+today+')',[x.jid,x.message]);
 for(const row of rows){
 await c.query('UPDATE bot_member_access SET aliases=$3 WHERE jid=$1 AND member=$2',[x.jid,row.member,[...new Set([...row.aliases,...ids])].slice(0,16)]);
 await c.query('INSERT INTO bot_member_usage(jid,member,day,commands,stickers) VALUES($1,$2,'+today+',$3,$4) ON CONFLICT(jid,member,day) DO UPDATE SET commands=bot_member_usage.commands+excluded.commands,stickers=bot_member_usage.stickers+excluded.stickers',[x.jid,row.member,Number(isCommand),Number(isSticker)]);
 }
 }
 }
 }else if(x.action==='remove'){
 await c.query('DELETE FROM bot_member_access WHERE jid=$1 AND (member=ANY($2::text[]) OR aliases && $2::text[])',[x.jid,ids]);result={ok:true};
 }else{
 if(rows.length>1){await c.query('ROLLBACK');return reply(409,{error:'Há regras duplicadas para este membro. Remova as regras antigas antes de editar.'});}
 const old=rows[0],member=old?.member||ids.find(i=>i.endsWith('@s.whatsapp.net'))||ids[0];
 const aliases=[...new Set([...(old?.aliases||[]),...ids])].slice(0,16);
 let commands=old?.command_limit??null,stickers=old?.sticker_limit??null,denied=new Set(old?.denied||[]);
 if(x.operation==='commands')commands=x.value;
 if(x.operation==='stickers')stickers=x.value;
 if(x.operation==='block')denied.add(canonicalCommand(x.command));
 if(x.operation==='allow')denied.delete(canonicalCommand(x.command));
 if(x.operation==='replace'){commands=x.commands;stickers=x.stickers;denied=new Set(x.denied.map(canonicalCommand));}
 if(denied.size>250){await c.query('ROLLBACK');return reply(400,{error:'Limite de bloqueios atingido.'});}
 await c.query('INSERT INTO bot_member_access(jid,member,aliases,command_limit,sticker_limit,denied) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(jid,member) DO UPDATE SET aliases=excluded.aliases,command_limit=excluded.command_limit,sticker_limit=excluded.sticker_limit,denied=excluded.denied',[x.jid,member,aliases,commands,stickers,[...denied]]);
 result={ok:true,member,commands,stickers,denied:[...denied]};
 }
 }
 await c.query('COMMIT');return reply(200,result);
 }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e;}finally{c.release();}
}
