// Node-only worker, shared by the authenticated scheduled endpoint and CLI.
import {createClient} from '@supabase/supabase-js';
import {parseImportFile} from './parse-file';
import {normalizeImportRows,type ColumnMapping,type StagedRow} from './import-records';

export type ImportJob={id:string;lease_token:string;stage:'validate'|'import';filename:string;storage_path:string;mapping:ColumnMapping;processed_rows:number};
export type WorkerResult={claimed:number;completed:number;released:number;failed:number;filesDeleted:number};
export interface WorkerStore {
 claim():Promise<ImportJob|null>;
 download(path:string):Promise<Buffer>;
 stage(job:ImportJob,records:StagedRow[],columns:string[],finished:boolean):Promise<void>;
 process(job:ImportJob):Promise<boolean>;
 release(job:ImportJob):Promise<void>;
 fail(job:ImportJob):Promise<void>;
 expired(cutoff:string):Promise<{id:string;storage_path:string}[]>;
 removeFile(id:string,path:string):Promise<void>;
}
export function createWorkerStore():WorkerStore {
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,secret=process.env.SUPABASE_SECRET_KEY;
 if(!url||!secret)throw new Error('Worker configuration missing.');
 const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.any([AbortSignal.timeout(5000),...(init?.signal?[init.signal]:[])])})}});
 async function rpc(name:string,args:Record<string,unknown>={}) {
  const {data,error}=await db.rpc(name,args);if(error)throw new Error('Worker database operation failed.');return data;
 }
 const args=(j:ImportJob)=>({iid:j.id,token:j.lease_token});
 return {
  claim:()=>rpc('claim_order_import'),
  async download(path){const {data,error}=await db.storage.from('order-imports').download(path);if(error||!data)throw new Error('Download failed.');return Buffer.from(await data.arrayBuffer());},
  async stage(j,records,columns,finished){await rpc('stage_order_import',{...args(j),records,columns,finished});},
  process:j=>rpc('process_order_import',args(j)),
  async release(j){await rpc('release_order_import',args(j));},
  async fail(j){await rpc('fail_order_import',args(j));},
  async expired(cutoff){const {data,error}=await db.from('order_import_batches').select('id,storage_path').is('file_deleted_at',null).lt('created_at',cutoff).in('status',['completed','completed_with_errors','uploaded']).limit(20);if(error)throw new Error('Retention query failed.');return data??[];},
  async removeFile(id,path){const removed=await db.storage.from('order-imports').remove([path]);if(removed.error)throw new Error('File removal failed.');const updated=await db.from('order_import_batches').update({file_deleted_at:new Date().toISOString()}).eq('id',id);if(updated.error)throw new Error('Retention update failed.');},
 };
}
export async function runImportWorker(store:WorkerStore,options:{budgetMs?:number;retentionDays?:number;now?:()=>number}={}):Promise<WorkerResult> {
 const now=options.now??Date.now,budget=options.budgetMs??45000,retention=options.retentionDays??14;
 if(!Number.isInteger(retention)||retention<7||retention>90)throw new Error('Invalid retention configuration.');
 if(!Number.isInteger(budget)||budget<15000||budget>240000)throw new Error('Invalid worker budget.');
 const deadline=now()+budget;
 // Reserve time for a network call plus release/failure recording before returning.
 const hasTime=()=>now()<deadline-12000;
 const result:WorkerResult={claimed:0,completed:0,released:0,failed:0,filesDeleted:0};
 while(hasTime()) {
  const job=await store.claim();if(!job?.id)break;result.claimed++;
  let finished=false;
  try {
   if(job.stage==='validate') {
    if(hasTime()) {
     const file=await store.download(job.storage_path);
     const {headers,rows}=await parseImportFile(file,job.filename);
     const records=normalizeImportRows(rows,job.mapping);
     // Staged rows survive short runs. Reparse the bounded source, skip committed groups.
     for(let i=job.processed_rows;i<records.length&&hasTime();i+=50) {
      finished=i+50>=records.length;
      await store.stage(job,records.slice(i,i+50),headers,finished);
     }
    }
   } else {
    while(hasTime()) {finished=await store.process(job);if(finished)break;}
   }
   if(finished)result.completed++;
   else {await store.release(job);result.released++;break;}
  } catch {
   // Never expose rows, credentials or database errors in HTTP responses/logs.
   await store.fail(job);result.failed++;
  }
 }
 if(hasTime()) {
  const expired=await store.expired(new Date(now()-retention*86400000).toISOString());
  for(const file of expired) {
   if(!hasTime())break;
   await store.removeFile(file.id,file.storage_path);result.filesDeleted++;
  }
 }
 return result;
}
