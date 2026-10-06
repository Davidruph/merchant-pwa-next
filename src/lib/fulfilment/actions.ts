'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { deliveryError } from './delivery-errors';
import { requireMerchant } from '@/lib/auth';
import { IMPORT_FIELDS, STATES, normalizeImportRows } from './import-records';
const uuid=z.string().uuid();
const schemas={
 import:z.object({iid:uuid,operation:z.enum(['queue','revalidate','approve','retry']),column_mapping:z.partialRecord(z.enum(IMPORT_FIELDS),z.string().max(120)).default({})}),
 configure:z.object({uid:uuid,active:z.boolean().default(true),phone:z.string().max(25),states:z.array(z.enum(STATES as [string,...string[]])).max(37)}),
 assign:z.object({uid:uuid,selections:z.array(z.object({id:uuid,revision:z.number().int().positive(),version:z.number().int().positive().nullable()})).min(1).max(100),override_area:z.boolean()}),
 report:z.object({fid:uuid,expected_version:z.number().int().positive(),target:z.enum(['out_for_delivery','delivered','failed','rescheduled','returned','cancelled']),note:z.string().max(500),collected:z.number().int().min(0).max(2000000000).nullable()}),
 collection:z.object({aid:uuid,accept:z.boolean(),reason:z.string().trim().min(3).max(500)}),
 remittance:z.object({request_id:uuid,rider_id:uuid,amount_kobo:z.number().int().positive().max(2000000000),method:z.enum(['cash','bank_transfer']),reference:z.string().trim().max(120)}),
 verify:z.object({rid:uuid}),
 adjustment:z.object({request_id:uuid,rider_id:uuid,amount_kobo:z.number().int().min(-2000000000).max(2000000000).refine(v=>v!==0),reason:z.string().trim().min(3).max(500)}),
};
const names={import:'review_order_import',configure:'configure_rider',assign:'assign_deliveries',report:'report_delivery',collection:'review_collection',remittance:'record_remittance',verify:'verify_remittance',adjustment:'adjust_rider_balance'};
export async function fulfilmentAction(kind:keyof typeof schemas,input:unknown):Promise<{ok:boolean;error?:string}> {
 const {db,businessId,member}=await requireMerchant();
 if(!Object.hasOwn(schemas,kind))return {ok:false,error:'Unknown action.'};
 if(!['owner','admin'].includes(member.role)&&!(kind==='report'&&member.role==='rider'))return {ok:false,error:'You do not have permission.'};
 const parsed=schemas[kind].safeParse(input);if(!parsed.success)return {ok:false,error:parsed.error.issues[0].message};
 const args=kind==='remittance'||kind==='adjustment'?{payload:parsed.data}:parsed.data;
 const {error}=await db.rpc(names[kind],{bid:businessId,...args});
 if(error&&kind==='report')return {ok:false,error:deliveryError(error)};
 if(error)return {ok:false,error:'Could not save. Refresh and check permissions, current status, coverage, payment approval and duplicate references.'};
 revalidatePath('/fulfilment');revalidatePath('/rider');revalidatePath('/','layout');return {ok:true};
}

export async function correctImportRow(input:unknown):Promise<{ok:boolean;error?:string}> {
 const {db,businessId,member}=await requireMerchant();
 if(!['owner','admin'].includes(member.role))return {ok:false,error:'Operations access required.'};
 const shape=z.object({rid:uuid,previous_raw:z.array(z.record(z.string(),z.string())).max(100),raw:z.array(z.record(z.string().max(120),z.string().max(10000))).min(1).max(100),mapping:z.partialRecord(z.enum(IMPORT_FIELDS),z.string().max(120)).default({})});
 const parsed=shape.safeParse(input);if(!parsed.success)return {ok:false,error:'Invalid correction.'};
 try {
  const records=normalizeImportRows(parsed.data.raw,parsed.data.mapping);
  if(records.length!==1)return {ok:false,error:'Keep all items grouped as one order.'};
  const {error}=await db.rpc('correct_import_row',{bid:businessId,rid:parsed.data.rid,previous_raw:parsed.data.previous_raw,record:records[0]});
  if(error)return {ok:false,error:'Row changed or batch is processing. Refresh before editing.'};
  revalidatePath('/fulfilment');return {ok:true};
 } catch {return {ok:false,error:'Check the corrected values.'};}
}

export async function refreshImportProgress(ids:unknown):Promise<{ok:boolean;batches?:import('./types').Batch[];error?:string}> {
 const {db,businessId,member}=await requireMerchant();
 if(!['owner','admin'].includes(member.role))return {ok:false,error:'Operations access required.'};
 const parsed=z.array(uuid).max(30).safeParse(ids);if(!parsed.success)return {ok:false,error:'Invalid imports.'};
 const {data,error}=await db.rpc('import_batch_progress',{bid:businessId,ids:parsed.data});
 return error?{ok:false,error:'Could not check import progress. Try again.'}:{ok:true,batches:data??[]};
}
export async function refreshRiderAssignments(historyPage=1):Promise<{ok:boolean;deliveries?:import('./types').RiderDelivery[];history?:import('./types').RiderHistory;error?:string}> {
 const {db,businessId,member}=await requireMerchant();
 if(member.role!=='rider'||member.delivery_active===false)return {ok:false,error:'Your rider access is inactive. Contact your operations team.'};
 if(!Number.isInteger(historyPage)||historyPage<1||historyPage>10000)return {ok:false,error:'Invalid history page.'};
 const [active,history]=await Promise.all([db.rpc('rider_deliveries',{bid:businessId}),db.rpc('rider_delivery_history',{bid:businessId,page_number:historyPage})]);
 if(active.error||history.error)return {ok:false,error:'Could not refresh assignments. Check your connection and try again.'};
 return {ok:true,deliveries:active.data??[],history:history.data};
}
