import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {normalizeImportRows} from '../src/lib/fulfilment/import-records';
import type {Batch,Summary} from '../src/lib/fulfilment/types';
const owner='00000000-0000-4000-8000-000000000001',rider='00000000-0000-4000-8000-000000000002',other='00000000-0000-4000-8000-000000000003';
test('durable import queue, assignment-only riders and verified COD accounting',async t=>{
 const db=new PGlite();
 try {
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
 create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,unique(bucket_id,name));alter table storage.objects enable row level security;grant usage on schema storage,auth,public to authenticated,anon,service_role;grant select,insert on storage.objects to authenticated;grant execute on function auth.uid() to authenticated,anon,service_role;`);
 for(const file of (await readdir('supabase/migrations')).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile(`supabase/migrations/${file}`,'utf8'));
 await db.query('insert into auth.users values ($1,$2,now()),($3,$4,now()),($5,$6,now())',[owner,'owner@example.com',rider,'rider@example.com',other,'other@example.com']);
 async function as(uid:string,role='authenticated'){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);await db.exec(`set role ${role}`);}
 async function rpc<T=string>(fn:string,args:unknown[]=[]){return (await db.query<{value:T}>(`select to_jsonb(public.${fn}(${args.map((_,i)=>'$'+(i+1)).join(',')})) value`,args)).rows[0].value;}
 await as(owner);const bid=await rpc('complete_onboarding',[{name:'Import shop',phone:'+2348012345678',sells:'Clothes'}]);
 await rpc('invite_member',[bid,{name:'Our rider',email:'rider@example.com',role:'rider'}]);const invite=(await db.query<{id:string}>('select id from public.business_invitations')).rows[0].id;
 await as(rider);assert.equal(await rpc('accept_invitation',[invite]),bid);
 await as(other);const otherBid=await rpc('complete_onboarding',[{name:'Other shop',phone:'+2348012345678',sells:'Shoes'}]);
 const row={external_order_ref:'EXT-1',customer_name:'Ada Buyer',customer_phone:'08012345678',product:'Shirt',quantity:'1',amount:'100',state:'Lagos',delivery_address:'12 Main Street',payment_type:'COD'};
 let iid='',oid='',fid='',token='';
 await t.test('private uploads queue without creating orders, isolation and preview gate',async()=>{
  await as(owner);const batch=await rpc<Batch&{storage_path:string}>('prepare_order_import',[bid,'orders.csv','facebook']);iid=batch.id;
  await assert.rejects(rpc('review_order_import',[bid,iid,'queue']));
  await db.query('insert into storage.objects(bucket_id,name) values ($1,$2)',['order-imports',batch.storage_path]);
  await as(other);assert.equal((await db.query('select * from storage.objects where name=$1',[batch.storage_path])).rows.length,0);await assert.rejects(rpc('review_order_import',[bid,iid,'queue']));
  await assert.rejects(db.query('insert into storage.objects(bucket_id,name) values ($1,$2)',['order-imports',`${bid}/forged.csv`]));
  await as(owner);await rpc('review_order_import',[bid,iid,'queue']);assert.equal((await db.query('select * from public.orders')).rows.length,0);await assert.rejects(rpc('claim_order_import'));await assert.rejects(rpc('release_order_import',[iid,owner]));
  await as('','service_role');const job=await rpc<{id:string;lease_token:string}>('claim_order_import');token=job.lease_token;assert.equal(job.id,iid);
  await rpc('stage_order_import',[iid,token,normalizeImportRows([row,{...row,external_order_ref:'INVALID',quantity:'-1'}]),Object.keys(row),true]);
  await assert.rejects(rpc('process_order_import',[iid,token]));
  await as(owner);assert.equal((await db.query<{status:string}>('select status from public.order_import_batches')).rows[0].status,'awaiting_review');await rpc('review_order_import',[bid,iid,'approve']);
  await as('','service_role');token=(await rpc<{lease_token:string}>('claim_order_import')).lease_token;
  assert.equal(await rpc<boolean>('process_order_import',[iid,token]),true);
  await as(owner);const batchAfter=(await db.query<Batch>('select * from public.order_import_batches')).rows[0];assert.equal(batchAfter.successful_rows,1);assert.equal(batchAfter.failed_rows,1);assert.equal(batchAfter.processed_rows,2);assert.equal((await rpc<Batch[]>('import_batch_progress',[bid,[iid]]))[0].retryable_rows,0);await assert.rejects(rpc('review_order_import',[bid,iid,'retry']));
  const order=(await db.query<{id:string}>('select id from public.orders')).rows[0];oid=order.id;assert.equal((await db.query('select * from public.order_items where order_id=$1',[oid])).rows.length,1);
  assert.ok((await db.query('select * from public.notifications')).rows.length>=2);
 });
 await t.test('failed rows can be corrected with optimistic concurrency and explicitly approved again',async()=>{
  await as(owner);
  const failed=(await db.query<{id:string;raw_data:Record<string,string>[]}>('select id,raw_data from public.order_import_rows where batch_id=$1 and status=$2',[iid,'failed'])).rows[0];
  const corrected=normalizeImportRows([{...row,external_order_ref:'FIXED-ROW',quantity:'2'}])[0];
  await rpc('correct_import_row',[bid,failed.id,failed.raw_data,corrected]);
  await assert.rejects(rpc('correct_import_row',[bid,failed.id,failed.raw_data,corrected]));
  await rpc('review_order_import',[bid,iid,'approve']);await as('','service_role');const job=await rpc<{lease_token:string}>('claim_order_import');await rpc('process_order_import',[iid,job.lease_token]);
  await as(owner);const result=(await db.query<Batch>('select * from public.order_import_batches where id=$1',[iid])).rows[0];assert.equal(result.successful_rows,2);assert.equal(result.failed_rows,0);assert.equal(result.status,'completed');
  await assert.rejects(rpc('review_order_import',[bid,iid,'retry']));
  const progress=await rpc<Batch[]>('import_batch_progress',[bid,[iid]]);assert.equal(progress[0].retryable_rows,0);
  await as(other);await assert.rejects(rpc('import_batch_progress',[bid,[iid]]));
  assert.deepEqual(await rpc('import_batch_progress',[otherBid,[iid]]),[]);
 });
 await t.test('expired workers are fenced; committed chunks resume without duplicates at 80, 500 and 1000 rows',async()=>{
  for(const size of [80,500,1000]) {
   await as(owner);const batch=await rpc<Batch&{storage_path:string}>('prepare_order_import',[bid,`batch-${size}.csv`,'facebook']);await db.query('insert into storage.objects(bucket_id,name) values ($1,$2)',['order-imports',batch.storage_path]);await rpc('review_order_import',[bid,batch.id,'queue']);
   await as('','service_role');let job=await rpc<{lease_token:string}>('claim_order_import');const records=normalizeImportRows(Array.from({length:size},(_,i)=>({...row,external_order_ref:i===0?'EXT-1':`${size}-${i}`})));
   for(let i=0;i<size;i+=50)await rpc('stage_order_import',[batch.id,job.lease_token,records.slice(i,i+50),Object.keys(row),i+50>=size]);
   await as(owner);await rpc('review_order_import',[bid,batch.id,'approve']);await as('','service_role');job=await rpc<{lease_token:string}>('claim_order_import');
   await rpc('process_order_import',[batch.id,job.lease_token]);const staleToken=job.lease_token;
   await db.query("update public.order_import_batches set lease_until=now()-interval '1 second' where id=$1",[batch.id]);job=await rpc<{lease_token:string}>('claim_order_import');assert.notEqual(staleToken,job.lease_token);assert.equal(await rpc<boolean>('release_order_import',[batch.id,staleToken]),false);assert.equal(await rpc<boolean>('release_order_import',[batch.id,job.lease_token]),true);job=await rpc<{lease_token:string}>('claim_order_import');await assert.rejects(rpc('process_order_import',[batch.id,staleToken]));
   while(!await rpc<boolean>('process_order_import',[batch.id,job.lease_token])){/* each call commits 25 rows */}
   await as(owner);const result=(await db.query<Batch>('select * from public.order_import_batches where id=$1',[batch.id])).rows[0];assert.equal(result.successful_rows,size);assert.equal(result.processed_rows,size);
   assert.equal((await db.query('select * from public.orders where import_batch_id=$1',[batch.id])).rows.length,size-1);
  }
 });
 await t.test('assignment checks revision, tenant, coverage and rider access',async()=>{
  await as(owner);await rpc('configure_rider',[bid,rider,'08012345678',['Rivers']]);await assert.rejects(rpc('assign_deliveries',[bid,rider,[{id:oid,revision:1,version:null}],false]));
  await rpc('assign_deliveries',[bid,rider,[{id:oid,revision:1,version:null}],true]);
  await assert.rejects(rpc('assign_deliveries',[bid,rider,[{id:oid,revision:1,version:null}],true]));
  fid=(await db.query<{id:string}>('select id from public.fulfilments where order_id=$1',[oid])).rows[0].id;
  await as(rider);assert.equal((await db.query('select * from public.orders')).rows.length,0);assert.equal((await db.query('select * from public.customers')).rows.length,0);assert.equal((await db.query('select * from public.payment_requests')).rows.length,0);assert.equal((await db.query('select * from public.order_import_batches')).rows.length,0);
  assert.equal((await rpc<unknown[]>('rider_deliveries',[bid])).length,1);assert.equal((await db.query('select * from public.business_members')).rows.length,1);assert.equal((await db.query('select * from public.businesses')).rows.length,1);
  await assert.rejects(rpc('rider_deliveries',[otherBid]));await assert.rejects(rpc('fulfilment_summary',[bid]));await assert.rejects(rpc('assign_deliveries',[bid,rider,[{id:oid,revision:2,version:1}],true]));await assert.rejects(rpc('create_order',[bid,{}]));
  await assert.rejects(rpc('report_delivery',[bid,fid,1,'out_for_delivery','',null]), /Operations must approve credit or verify payment before dispatch/);
 });
 await t.test('delivery transition, collection acceptance and partial remittance are separate facts',async()=>{
  await as(owner);await rpc('set_order_credit',[bid,{id:oid,expected_revision:2,due_on:''}]);
  await as(rider);await rpc('report_delivery',[bid,fid,1,'out_for_delivery','',null]);await assert.rejects(rpc('report_delivery',[bid,fid,1,'delivered','',10000]));await assert.rejects(rpc('report_delivery',[bid,fid,2,'delivered','',-1]));
  await rpc('report_delivery',[bid,fid,2,'delivered','Collected full amount',10000]);assert.equal((await rpc<unknown[]>('rider_deliveries',[bid])).length,0);
  const history=await rpc<{count:number;rows:{id:string;delivery_status:string}[]}>('rider_delivery_history',[bid,1]);assert.equal(history.count,1);assert.equal(history.rows[0].id,fid);assert.equal(history.rows[0].delivery_status,'delivered');
  await assert.rejects(rpc('rider_delivery_history',[otherBid,1]));

  await as(owner);let summary=await rpc<Summary>('fulfilment_summary',[bid]);assert.equal(summary.riders[0].collected,0);
  assert.equal(Number((await db.query<{received_kobo:number}>('select received_kobo from public.orders where id=$1',[oid])).rows[0].received_kobo),0);
  const aid=(await db.query<{id:string}>('select id from public.delivery_attempts where amount_kobo is not null')).rows[0].id;
  await rpc('review_collection',[bid,aid,true,'Checked collection']);await assert.rejects(rpc('review_collection',[bid,aid,true,'Again']));
  assert.equal(Number((await db.query<{received_kobo:number}>('select received_kobo from public.orders where id=$1',[oid])).rows[0].received_kobo),10000);
  const payload={request_id:'10000000-0000-4000-8000-000000000001',rider_id:rider,amount_kobo:4000,method:'bank_transfer',reference:'BANK-ONE'};
  const rid=await rpc('record_remittance',[bid,payload]);assert.equal(await rpc('record_remittance',[bid,payload]),rid);await assert.rejects(rpc('record_remittance',[bid,{...payload,amount_kobo:5000}]));await assert.rejects(rpc('record_remittance',[bid,{...payload,request_id:'10000000-0000-4000-8000-000000000002'}]));
  summary=await rpc<Summary>('fulfilment_summary',[bid]);assert.equal(summary.riders[0].collected,10000);assert.equal(summary.riders[0].remitted,0);
  await as(rider);await assert.rejects(rpc('verify_remittance',[bid,rid]));await as(other);await assert.rejects(rpc('verify_remittance',[bid,rid]));
  await as(owner);await rpc('verify_remittance',[bid,rid]);summary=await rpc<Summary>('fulfilment_summary',[bid]);assert.equal(summary.riders[0].collected-summary.riders[0].remitted,6000);await assert.rejects(rpc('verify_remittance',[bid,rid]));
  assert.equal((await db.query('select * from public.payment_requests where order_id=$1',[oid])).rows.length,1);
  const full=await rpc('record_remittance',[bid,{...payload,request_id:'10000000-0000-4000-8000-000000000003',amount_kobo:6000,reference:'BANK-TWO'}]);await rpc('verify_remittance',[bid,full]);
  summary=await rpc<Summary>('fulfilment_summary',[bid]);assert.equal(summary.riders[0].collected-summary.riders[0].remitted,0);
  await rpc('adjust_rider_balance',[bid,{request_id:'10000000-0000-4000-8000-000000000004',rider_id:rider,amount_kobo:1000,reason:'Documented correction'}]);
  summary=await rpc<Summary>('fulfilment_summary',[bid]);assert.equal(summary.riders[0].adjustments,1000);
 });
 await t.test('server filters apply before pagination and financial RPCs reject other businesses',async()=>{
  await as(owner);const filtered=await rpc<{count:number;rows:{id:string}[]}>('fulfilment_orders',[bid,{rider,status:'delivered'},1]);assert.equal(filtered.count,1);assert.equal(filtered.rows[0].id,oid);
  assert.equal((await rpc<{count:number}>('fulfilment_orders',[bid,{state:'Rivers'},1])).count,0);
  await as(rider);await assert.rejects(rpc('fulfilment_orders',[bid,{},1]));await assert.rejects(rpc('record_remittance',[bid,{}]));
  await as(other);for(const table of ['order_import_rows','delivery_attempts','collection_reviews','rider_remittances','rider_adjustments'])assert.equal((await db.query(`select * from public.${table} where business_id=$1`,[bid])).rows.length,0);
 });
 await t.test('rider deactivation, period totals, exception retries, reassignment and zero collection',async()=>{
  await as(owner);
  const today=(await db.query<{day:string}>("select (now() at time zone 'Africa/Lagos')::date::text as day")).rows[0].day;
  const period=await rpc<{collected:number;remitted:number}>('fulfilment_period',[bid,today,today]);assert.equal(period.collected,10000);assert.equal(period.remitted,10000);
  assert.equal((await rpc<{count:number}>('pending_collections',[bid,1])).count,0);
  await rpc('configure_rider',[bid,rider,'08012345678',['Lagos'],false]);await as(rider);await assert.rejects(rpc('rider_deliveries',[bid]));await assert.rejects(rpc('rider_delivery_history',[bid,1]));
  await as(owner);await rpc('configure_rider',[bid,rider,'08012345678',['Lagos'],true]);
  const next=(await db.query<{id:string;revision:number}>("select id,revision from public.orders where external_order_ref='FIXED-ROW'")).rows[0];
  await rpc('assign_deliveries',[bid,rider,[{id:next.id,revision:next.revision,version:null}],false]);await rpc('set_order_credit',[bid,{id:next.id,expected_revision:Number(next.revision)+1,due_on:''}]);
  const f=(await db.query<{id:string}>('select id from public.fulfilments where order_id=$1',[next.id])).rows[0];
  await as(rider);await rpc('report_delivery',[bid,f.id,1,'out_for_delivery','',null]);await assert.rejects(rpc('report_delivery',[bid,f.id,2,'failed','',null]));await rpc('report_delivery',[bid,f.id,2,'failed','Customer unavailable',null]);
  await as(owner);const current=(await db.query<{revision:number}>('select revision from public.orders where id=$1',[next.id])).rows[0];await rpc('assign_deliveries',[bid,rider,[{id:next.id,revision:current.revision,version:3}],false]);
  await as(rider);await assert.rejects(rpc('report_delivery',[bid,f.id,3,'out_for_delivery','',null]));await rpc('report_delivery',[bid,f.id,4,'rescheduled','Try tomorrow',null]);await rpc('report_delivery',[bid,f.id,5,'out_for_delivery','',null]);await rpc('report_delivery',[bid,f.id,6,'delivered','Customer accepted but did not pay',0]);
  await as(owner);const pending=await rpc<{count:number;rows:{id:string;amount_kobo:number}[]}>('pending_collections',[bid,1]);assert.equal(pending.count,1);assert.equal(pending.rows[0].amount_kobo,0);await rpc('review_collection',[bid,pending.rows[0].id,true,'Zero collection acknowledged; follow up customer']);
  assert.equal((await db.query('select * from public.payment_requests where order_id=$1',[next.id])).rows.length,0);
  assert.equal((await db.query('select * from public.delivery_attempts where order_id=$1',[next.id])).rows.length,5);
 });
 await t.test('receipt bank details are scoped, enabled and only offered for outstanding direct payments',async()=>{
  await as(owner);const account={bank_name:'Merchant Bank',account_name:'Import shop',account_number:'0012345678',enabled:true};
  await rpc('save_receiving_account',[bid,account]);
  const receiptOrder=await rpc('create_order',[bid,{...normalizeImportRows([row])[0].normalized_data!.order,request_id:'20000000-0000-4000-8000-000000000001'}]);
  assert.deepEqual(await rpc('receipt_payment_details',[bid,receiptOrder]),{bank_name:account.bank_name,account_name:account.account_name,account_number:account.account_number});
  await as(other);await assert.rejects(rpc('receipt_payment_details',[bid,receiptOrder]));await assert.rejects(rpc('receipt_payment_details',[otherBid,receiptOrder]));
  await as(rider);await assert.rejects(rpc('receipt_payment_details',[bid,receiptOrder]));
  await as(owner);await rpc('save_receiving_account',[bid,{...account,enabled:false}]);assert.equal(await rpc('receipt_payment_details',[bid,receiptOrder]),null);
  await rpc('save_receiving_account',[bid,account]);
  await db.exec('reset role');await db.query("update public.orders set received_kobo=total_kobo,payment_status='paid' where id=$1",[receiptOrder]);
  await as(owner);assert.equal(await rpc('receipt_payment_details',[bid,receiptOrder]),null);
  await db.exec('reset role');await db.query("update public.orders set received_kobo=0,payment_status='unpaid',status='cancelled' where id=$1",[receiptOrder]);
  await as(owner);assert.equal(await rpc('receipt_payment_details',[bid,receiptOrder]),null);
 });
 await t.test('existing business deletion still cascades through imported orders and delivery ledgers',async()=>{
  await as(owner);await rpc('delete_business',[bid,'Import shop']);assert.equal((await db.query('select * from public.businesses where id=$1',[bid])).rows.length,0);
 });
 } finally {await db.close();}
});
