export function welcomePatch(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||!Object.keys(value).length)throw Error('Configuração de boas-vindas inválida.');
 const out={};
 for(const [key,v] of Object.entries(value)){
 if(['welcome','goodbye'].includes(key)&&typeof v==='boolean')out[key]=v;
 else if(['welcomeText','goodbyeText'].includes(key)&&typeof v==='string'&&v.length<=400&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v))out[key]=v.trim();
 else throw Error('Campo de boas-vindas inválido: '+key);
 }
 return out;
}
