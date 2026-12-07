// A closed set of OAuth destinations, embedded in the one-time verified state.
export const oauthDestination=next=>next==='home'?'01':next==='admin'?'03':'02';
export const afterOAuth=state=>state.startsWith('01')?'/?account=1':state.startsWith('03')?'/admin':'/converse?welcome=1';
export const adminLoginPage='/?account=1&adminLogin=1';
