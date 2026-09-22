// Next's route URL can use its listening hostname. Host retains the browser's
// requested authority; do not accept an arbitrary forwarded-host header instead.
export function sameOrigin(request:Request){
 const origin=request.headers.get('origin');if(!origin||origin==='null')return false;
 try{
  const expected=new URL(request.url);
  const host=request.headers.get('host');
  if(host){
   const authority=new URL(`${expected.protocol}//${host}`);
   if(authority.username||authority.password||authority.pathname!=='/'||authority.search||authority.hash)return false;
   expected.host=authority.host;
  }
  return origin===expected.origin;
 }catch{return false;}
}
