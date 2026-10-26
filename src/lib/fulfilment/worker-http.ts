import {createHash,timingSafeEqual} from 'node:crypto';
const json=(body:unknown,status:number)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function handleWorkerRequest<T extends {failed:number}>(request:Request,secret:string|undefined,run:()=>Promise<T>):Promise<Response> {
 if(!secret||secret.length<32)return json({error:'Worker is not configured.'},503);
 const supplied=request.headers.get('authorization')??'';
 const digest=(value:string)=>createHash('sha256').update(value).digest();
 if(!timingSafeEqual(digest(supplied),digest(`Bearer ${secret}`)))return json({error:'Unauthorized.'},401);
 try {
  const result=await run();
  return json({ok:result.failed===0,...result},result.failed?503:200);
 } catch {return json({error:'Worker run failed. Check configuration and job status.'},503);}
}
