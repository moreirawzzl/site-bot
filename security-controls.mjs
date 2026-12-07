// No URLs, request contents, credentials, raw IPs or personal identifiers in security logs.
const machine=new Set(['/api/bridge/poll','/api/bridge/welcome','/api/bridge/member-access','/api/profile/issue','/api/profile/sync','/api/profile/ops','/api/profile/controls','/api/partner/heartbeat']);
export function apiGuard(req,path,origin){
 if(!path.startsWith('/api/'))return 0;
 if(!['GET','POST','HEAD'].includes(req.method))return 405;
 if(req.method==='POST'&&!machine.has(path)){
  if(req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site')return 403;
 }
 if(req.method==='POST'&&req.headers['content-length']!==undefined){
  const length=Number(req.headers['content-length']);if(!Number.isSafeInteger(length)||length<0||length>250000)return 413;
 }
 return 0;
}
export function eventFor(path,status,method){
 if(!(status===401||status===403||status===413||status===415||status===429||status>=500))return null;
 const segment=path.split('/')[2]||'unknown';
 const known=['bridge','admin','profile','partner','client','privacy','login','register','auth','password-reset','execute','me','verify','health','maintenance'];
 return {event:'api_security',area:known.includes(segment)?segment:'other',method:method==='POST'?'POST':'GET',status};
}
