'use server';
import {z} from 'zod';
import {revalidatePath} from 'next/cache';
import {requireMerchant} from '@/lib/auth';
import {requirePlatformAdmin} from '@/lib/admin/auth';
const text=z.string().trim();
export async function createReport(input:unknown){
 const {db,businessId}=await requireMerchant();
 const parsed=z.object({subject:text.min(3).max(120),description:text.min(10).max(4000),category:z.enum(['payment','order','account','technical','other']),oid:z.union([z.literal(''),z.string().uuid()])}).safeParse(input);
 if(!parsed.success)return {error:'Check the subject, description and optional order ID.'};
 const {data,error}=await db.rpc('create_support_ticket',{bid:businessId,...parsed.data,oid:parsed.data.oid||null});
 if(error)return {error:'Could not submit your report. Check the order belongs to this business, or wait before retrying if you submitted several reports.'};
 revalidatePath('/support');return {id:data as string};
}
export async function replyReport(input:unknown,admin:boolean){
 const auth=admin?await requirePlatformAdmin():await requireMerchant();
 const parsed=z.object({tid:z.string().uuid(),body:text.min(1).max(4000),status:z.enum(['open','in_progress','resolved']).optional()}).safeParse(input);
 if(!parsed.success)return {error:'Enter a reply of up to 4,000 characters.'};
 const {error}=await auth.db.rpc('reply_support',{tid:parsed.data.tid,body:parsed.data.body,bid:'businessId' in auth?auth.businessId:null,new_status:admin?parsed.data.status:null});
 if(error)return {error:'Could not send your reply. Refresh to check access or wait before retrying if you sent several replies.'};
 revalidatePath('/support');revalidatePath('/admin/support');return {};
}
