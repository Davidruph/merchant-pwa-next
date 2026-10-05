import { z } from 'zod';
import { session, membership } from '@/lib/auth';
import { sameOrigin } from '@/lib/request-origin';
import { MAX_FILE_BYTES } from '@/lib/fulfilment/import-records';
export async function POST(request:Request) {
 if(!sameOrigin(request))return Response.json({error:'Invalid origin.'},{status:403});
 const auth=await session();if(!auth)return Response.json({error:'Sign in first.'},{status:401});
 const member=await membership();if(!member||!['owner','admin'].includes(member.role))return Response.json({error:'Operations access required.'},{status:403});
 const parsed=z.object({filename:z.string().min(1).max(240).regex(/\.(csv|xlsx)$/i),size:z.number().int().positive().max(MAX_FILE_BYTES),source:z.string().trim().min(1).max(80)}).safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return Response.json({error:'Choose a CSV or XLSX file up to 5 MB and enter a source.'},{status:400});
 const {data:batch,error}=await auth.db.rpc('prepare_order_import',{bid:member.business_id,filename:parsed.data.filename,source:parsed.data.source});
 if(error)return Response.json({error:'Could not prepare upload. Check access or try later.'},{status:400});
 const upload=await auth.db.storage.from('order-imports').createSignedUploadUrl(batch.storage_path);
 if(upload.error)return Response.json({error:'Could not prepare private storage.'},{status:503});
 return Response.json({id:batch.id,path:batch.storage_path,token:upload.data.token},{status:201});
}
