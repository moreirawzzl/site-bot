// The single currently connected WhatsApp account owns the displayed inventory.
// Historical presence and statistics remain in the database, but never authorize a current group.
export const freshSeconds=90;
export const activeSession=(alias='s')=>`${alias}.id=1 AND ${alias}.seen_at>now()-interval '90 seconds' AND ${alias}.payload->>'connection'='online' AND (${alias}.payload->>'inventoryReady'='true' OR ${alias}.payload->>'session' IS NOT NULL) AND ${alias}.payload->>'instance' IN ('moreira','andrade')`;
export const activePresence=(jid='bot_panel_groups.jid')=>`EXISTS(SELECT 1 FROM bot_panel_presence p JOIN bot_panel_status s ON s.payload->>'instance'=p.instance AND ${activeSession('s')} WHERE p.jid=${jid} AND p.present)`;
export function nextInventoryStatus(previous,{instance,session,connection,worker,uptime,hasInventory},now=Date.now()){
 const online=!!instance&&connection==='online'&&worker;
 const p=previous?.payload;
 const fresh=previous?.seen_at&&now-new Date(previous.seen_at).getTime()<freshSeconds*1000;
 const same=Boolean(online&&fresh&&p?.connection==='online'&&p.worker&&p.instance===instance&&(p.session||null)===(session||null)&&(!session?uptime>=Number(p.uptime||0):true));
 return {same,inventoryReady:Boolean(online&&(hasInventory||same&&p.inventoryReady===true)),online};
}
