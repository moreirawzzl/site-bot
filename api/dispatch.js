// Keep the public gateway in step with the server routes. Each handler still
// verifies the session, administrator role, origin, or bridge bearer token.
const pages=new Set(['admin/operacoes','ops.html','ops.js','admin','admin/socios','cliente','admin.html','partner-admin.html','cliente.html','admin.js','partner-admin.js']);
const allowed=new Set([
 'profile/avatar','profile/issue','profile/sync','profile/ops','profile/controls','profile/me','profile/claim','profile/unlink','profile/admin',
 'partner/dashboard','partner/apply','partner/bot','partner/admin','partner/heartbeat',
 'client/dashboard','client/settings','client/welcome','client/members',
 'admin/dashboard','admin/control','admin/group',
 'bridge/poll','bridge/welcome','bridge/member-access',
 'privacy/me','privacy/export','privacy/request','privacy/ack','privacy/admin','logout-all','maintenance','health','me','login','register','logout','resend','verify','execute','password-reset/request','password-reset/confirm','auth/google','auth/google/callback'
]);
export function resolveDispatch(raw){
 const url=new URL(raw,'http://localhost');
 if(url.pathname==='/api/dispatch'){
  const routes=url.searchParams.getAll('__route'),pageValues=url.searchParams.getAll('__page');
  if(pageValues.length===1&&routes.length===0&&pages.has(pageValues[0]))url.pathname='/'+pageValues[0];
  else if(routes.length===1&&pageValues.length===0&&allowed.has(routes[0]))url.pathname='/api/'+routes[0];
  else return null;
 }
 url.searchParams.delete('__route');url.searchParams.delete('__page');
 return url.pathname+url.search;
}
export default async function(req,res){
 try{
  const route=resolveDispatch(req.url);
  if(route===null){res.statusCode=404;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');return res.end(JSON.stringify({error:'Rota não encontrada.'}));}
  req.url=route;const {handle}=await import('../server.mjs');return await handle(req,res);
 }catch(e){console.error('Backend initialization failed:',e?.code||e?.name);res.statusCode=503;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify({error:'Backend indisponível. Confira as variáveis de ambiente.'}));}
}
