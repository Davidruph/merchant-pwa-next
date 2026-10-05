import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {handleWorkerRequest} from '../src/lib/fulfilment/worker-http';
import {runImportWorker,type WorkerStore,type ImportJob,type WorkerResult} from '../src/lib/fulfilment/worker';
import {IMPORT_TEMPLATE} from '../src/lib/fulfilment/import-records';
const summary:WorkerResult={claimed:0,completed:0,released:0,failed:0,filesDeleted:0};
test('scheduled endpoint fails closed before running work, awaits work and hides internal errors',async()=>{
 const secret='s'.repeat(64);let calls=0;
 const request=(authorization?:string)=>new Request('https://example.com/api/internal/import-worker',{method:'POST',headers:authorization?{authorization}:{}});
 const run=async()=>{calls++;return summary;};
 assert.equal((await handleWorkerRequest(request(),undefined,run)).status,503);
 assert.equal((await handleWorkerRequest(request('Bearer short'),'short',run)).status,503);
 for(const header of [undefined,secret,`Bearer ${'x'.repeat(64)}`,`Bearer ${secret}extra`])assert.equal((await handleWorkerRequest(request(header),secret,run)).status,401);
 assert.equal(calls,0);
 const response=await handleWorkerRequest(request(`Bearer ${secret}`),secret,run);assert.equal(calls,1);assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'private, no-store');
 let complete=false;const pending=handleWorkerRequest(request(`Bearer ${secret}`),secret,async()=>{await new Promise(r=>setTimeout(r,10));complete=true;return summary;});assert.equal(complete,false);await pending;assert.equal(complete,true);
 const failed=await handleWorkerRequest(request(`Bearer ${secret}`),secret,async()=>{throw new Error('sensitive database detail');});assert.equal(failed.status,503);assert.ok(!(await failed.text()).includes('sensitive'));
 assert.equal((await handleWorkerRequest(request(`Bearer ${secret}`),secret,async()=>({...summary,failed:1}))).status,503);
});
function store(overrides:Partial<WorkerStore>={}):WorkerStore {return {claim:async()=>null,download:async()=>Buffer.from(IMPORT_TEMPLATE),stage:async()=>{},process:async()=>true,release:async()=>{},fail:async()=>{},expired:async()=>[],removeFile:async()=>{},...overrides};}
const job:ImportJob={id:'job',lease_token:'token',stage:'validate',filename:'orders.csv',storage_path:'private/path',mapping:{},processed_rows:0};
test('validation yields after committed groups then resumes at its persisted cursor',async()=>{
 let time=0;let queued=true;let persisted=0;let released=0;const written:number[]=[];
 const source=IMPORT_TEMPLATE.split('\n')[0]+'\n'+Array.from({length:80},(_,i)=>IMPORT_TEMPLATE.split('\n')[1].replace('FB-1001',`REF-${i}`)).join('\n');
 const adapter=store({claim:async()=>{if(!queued)return null;queued=false;return {...job,processed_rows:persisted};},download:async()=>Buffer.from(source),stage:async(_j,rows)=>{written.push(...rows.map(r=>r.row_number));persisted+=rows.length;time+=35000;},release:async()=>{queued=true;released++;}});
 const first=await runImportWorker(adapter,{now:()=>time});assert.equal(first.released,1);assert.equal(persisted,50);assert.equal(released,1);
 const second=await runImportWorker(adapter,{now:()=>time});assert.equal(second.completed,1);assert.equal(persisted,80);assert.equal(new Set(written).size,80);
});
test('order creation yields between chunks; failures are recorded and retention remains bounded',async()=>{
 let time=0;let calls=0;let release=0;let claimed=false;
 const adapter=store({claim:async()=>{if(claimed)return null;claimed=true;return {...job,stage:'import'};},process:async()=>{calls++;time+=20000;return false;},release:async()=>{release++;}});
 const result=await runImportWorker(adapter,{now:()=>time});assert.equal(calls,2);assert.equal(release,1);assert.equal(result.released,1);
 let failures=0;claimed=false;
 const failed=await runImportWorker(store({claim:adapter.claim,download:async()=>{throw new Error('network');},process:async()=>{throw new Error('network');},fail:async()=>{failures++;}}));assert.equal(failed.failed,1);assert.equal(failures,1);
 const deleted:string[]=[];
 await runImportWorker(store({expired:async cutoff=>{assert.match(cutoff,/^\d{4}-/);return [{id:'a',storage_path:'one'}];},removeFile:async id=>{deleted.push(id);}}));assert.deepEqual(deleted,['a']);
 await assert.rejects(runImportWorker(store(),{retentionDays:1}));
});
test('Cron setup validates Vault configuration, updates one job and resolves secrets at execution time',async()=>{
 const db=new PGlite();try {
  await db.exec(`create schema vault;create table vault.decrypted_secrets(name text primary key,decrypted_secret text);create schema cron;create table cron.job(jobname text primary key,schedule text,command text);create function cron.schedule(text,text,text) returns bigint language sql as $$ insert into cron.job values($1,$2,$3) on conflict(jobname) do update set schedule=excluded.schedule,command=excluded.command returning 1::bigint $$;create function public.release_order_import(uuid,uuid) returns boolean language sql as $$ select true $$;`);
  const sql=await readFile('supabase/ops/schedule-import-worker.sql','utf8');
  await assert.rejects(db.exec(sql),/kanti_app_url/);await db.exec('rollback');
  await db.query('insert into vault.decrypted_secrets values ($1,$2),($3,$4)',['kanti_app_url','https://example.com','kanti_import_worker_secret','x'.repeat(64)]);
  await db.exec(sql);await db.exec(sql);
  const jobs=(await db.query<{schedule:string;command:string}>('select * from cron.job')).rows;assert.equal(jobs.length,1);assert.equal(jobs[0].schedule,'* * * * *');assert.ok(jobs[0].command.includes('vault.decrypted_secrets'));assert.ok(!jobs[0].command.includes('x'.repeat(64)));assert.ok(jobs[0].command.includes('timeout_milliseconds:=65000'));
 }finally{await db.close();}
});
