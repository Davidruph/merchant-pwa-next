import {estimateSharedFees,type FeePolicy} from '../src/lib/paystack/fees';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import type { BusinessAnalytics } from '../src/lib/domain/types';
const A='00000000-0000-4000-8000-000000000001';
const B='00000000-0000-4000-8000-000000000002';
const C='00000000-0000-4000-8000-000000000003';
const uuid=(n:number)=>`10000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
test('PostgreSQL migrations, tenant isolation, transactions and public boundaries',async t=>{
 const db=new PGlite();
 try {
 await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,unique(bucket_id,name));
 alter table storage.objects enable row level security;
 grant usage on schema storage to authenticated,anon;grant select,insert on storage.objects to authenticated;
 grant usage on schema auth,public to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;`);
 for(const file of (await readdir('supabase/migrations')).filter(f=>f.endsWith('.sql')&&!f.includes('retire_legacy')&&!f.includes('manual_payments')&&!f.includes('fee_sharing')&&!f.includes('platform_admin')&&!f.includes('activity_pagination')&&!f.includes('_support')&&!f.includes('customer_credit')).sort())await db.exec(await readFile(`supabase/migrations/${file}`,'utf8'));
 await db.query('insert into auth.users values ($1,$2,now()),($3,$4,now()),($5,$6,now())',[A,'a@example.com',B,'b@example.com',C,'c@example.com']);
 async function as(user:string,role='authenticated'){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);await db.exec(`set role ${role}`);}
 async function rpc<T=string>(fn:string,args:unknown[]=[]){const response=await db.query<{value:T}>(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(',')}) as value`,args);return response.rows[0].value;}
 const today=(await db.query<{day:string}>("select (now() at time zone 'Africa/Lagos')::date::text as day")).rows[0].day;
 const business={name:'Test business',phone:'+2348012345678',sells:'Test products',account_number:'0012345678'};
 await as(A);const ba=await rpc('complete_onboarding',[business]);
 assert.equal(await rpc('complete_onboarding',[business]),ba);
 const ca=await rpc('save_customer',[ba,{name:'Customer A',phone:'+2348012345678'}]);
 const input={request_id:uuid(1),customer_id:ca,items:[{description:'Product',quantity:2,unit_price_kobo:12345}],fulfilment:'delivery',address:'Address A',delivery_fee_kobo:500,total_kobo:1};
 const oa=await rpc('create_order',[ba,input]);assert.equal(await rpc('create_order',[ba,input]),oa);
 const money=(await db.query<{total_kobo:number}>('select total_kobo from public.orders where id=$1',[oa])).rows[0];assert.equal(Number(money.total_kobo),25190);
 await assert.rejects(rpc('advance_order',[ba,{id:oa,status:'delivered'}]));
 await rpc('simulate_payment',[ba,oa,'pay']);await rpc('simulate_payment',[ba,oa,'pay']);
 await rpc('advance_order',[ba,{id:oa,status:'ready'}]);await rpc('advance_order',[ba,{id:oa,status:'out_for_delivery',rider:'Rider',rider_phone:'+2348000000000'}]);
 await rpc('create_expense',[ba,{request_id:uuid(2),description:'Packaging',amount_kobo:1000,category:'Supplies',spent_on:today}]);
 await rpc('save_profile',[{name:'Draft'}]);await rpc('invite_member',[ba,{name:'Sarah',email:'c@example.com',role:'staff'}]);
 const token=await rpc('share_order',[ba,oa]);
 await t.test('legal acceptance is private, versioned and cannot forge identity or server timestamps',async()=>{
  await as(A);
  await db.query('insert into public.legal_acceptances(user_id,version) values ($1,$2)',[A,'2026-09-18']);
  assert.equal((await db.query('select * from public.legal_acceptances')).rows.length,1);
  await assert.rejects(db.query('insert into public.legal_acceptances(user_id,version,accepted_at) values ($1,$2,$3)',[A,'2026-09-18','2000-01-01']));
  await assert.rejects(db.query('update public.legal_acceptances set accepted_at=now()'));
  await assert.rejects(db.query('delete from public.legal_acceptances'));
  await as(B);
  assert.equal((await db.query('select * from public.legal_acceptances')).rows.length,0);
  await assert.rejects(db.query('insert into public.legal_acceptances(user_id,version) values ($1,$2)',[A,'2026-09-18']));
  await assert.rejects(db.query('insert into public.legal_acceptances(user_id,version) values ($1,$2)',[B,'unknown']));
  await as('','anon');
  await assert.rejects(db.query('select * from public.legal_acceptances'));
  await assert.rejects(db.query('insert into public.legal_acceptances(user_id,version) values ($1,$2)',[B,'2026-09-18']));
  await as(A);
 });
 await t.test('paid simulation is idempotent and excluded from real revenue',async()=>{
  const count=await db.query<{count:number}>("select count(*)::int as count from public.payment_events where event='simulated_paid'");assert.equal(count.rows[0].count,1);
  const stats=await rpc<{revenue:number;simulated_total:number}>('dashboard_stats',[ba]);assert.equal(stats.revenue,0);assert.equal(stats.simulated_total,25190);
  await assert.rejects(rpc('simulate_payment',[ba,oa,null]));
 });
 await as(B);const bb=await rpc('complete_onboarding',[business]);const cb=await rpc('save_customer',[bb,{name:'Customer B',phone:'+2348023456789'}]);
 const ob=await rpc('create_order',[bb,{...input,request_id:uuid(3),customer_id:cb}]);
 await t.test('every tenant table hides business A from business B',async()=>{
  for(const table of ['business_members','business_invitations','customers','orders','order_items','order_status_history','fulfilments','payment_requests','payment_events','expenses','notifications','order_links','business_bank_accounts']){
   const rows=await db.query(`select * from public.${table} where business_id=$1`,[ba]);assert.equal(rows.rows.length,0,table);
  }
  assert.equal((await db.query('select * from public.businesses where id=$1',[ba])).rows.length,0);
  assert.equal((await db.query('select * from public.profiles where id=$1',[A])).rows.length,0);
 });
 await t.test('cross-tenant mutations and foreign keys reject forged IDs',async()=>{
  await assert.rejects(rpc('save_customer',[ba,{name:'Hacker',phone:'+2348012345678'}]));
  await assert.rejects(rpc('create_order',[bb,{...input,request_id:uuid(4)}]));
  await assert.rejects(rpc('advance_order',[bb,{id:oa,status:'ready'}]));
  await assert.rejects(rpc('simulate_payment',[bb,oa,'pay']));
  await assert.rejects(rpc('share_order',[bb,oa]));
  await assert.rejects(rpc('save_business',[ba,business]));
  await assert.rejects(rpc('create_expense',[ba,{request_id:uuid(9),description:'Bad expense',amount_kobo:1,category:'x',spent_on:'2026-09-17'}]));
  await assert.rejects(db.query('update public.business_members set role=$1 where business_id=$2',['owner',bb]));
  await assert.rejects(db.query('insert into public.customers(business_id,name,phone) values ($1,$2,$3)',[ba,'Hacker','+2348000000000']));
 });
 await t.test('retrying a failed simulation keeps request and order statuses consistent',async()=>{
  await rpc('simulate_payment',[bb,ob,'fail']);
  await rpc('simulate_payment',[bb,ob,'request']);
  const request=await db.query<{status:string}>('select status from public.payment_requests where order_id=$1',[ob]);
  const order=await db.query<{payment_status:string}>('select payment_status from public.orders where id=$1',[ob]);
  assert.equal(request.rows[0].status,'pending');assert.equal(order.rows[0].payment_status,'pending');
 });
 await t.test('invalid orders roll back and duplicate expenses stay single',async()=>{
  await assert.rejects(rpc('create_order',[bb,{...input,request_id:uuid(5),customer_id:cb,items:[{description:'Bad',quantity:-1,unit_price_kobo:100}]}]));
  assert.equal((await db.query('select * from public.orders where business_id=$1',[bb])).rows.length,1);
  const exp={request_id:uuid(6),description:'Transport',amount_kobo:500,category:'Travel',spent_on:'2026-09-17'};assert.equal(await rpc('create_expense',[bb,exp]),await rpc('create_expense',[bb,exp]));
 });
 await t.test('invitations are bound to a verified email and staff cannot elevate privileges',async()=>{
  await as(A);const invitation=(await db.query<{id:string}>('select id from public.business_invitations')).rows[0].id;
  await as(B);await assert.rejects(rpc('accept_invitation',[invitation]));
  await as(C);await rpc('accept_invitation',[invitation]);
  assert.equal((await db.query('select * from public.orders where id=$1',[oa])).rows.length,1);
  assert.equal((await db.query('select * from public.orders where id=$1',[ob])).rows.length,0);
  await assert.rejects(rpc('invite_member',[ba,{email:'evil@example.com',role:'admin'}]));
  await assert.rejects(rpc('save_business',[ba,business]));await assert.rejects(rpc('remove_member',[ba,A]));
 });
 await t.test('anonymous access is restricted to minimal bearer-link projection',async()=>{
  await as('','anon');await assert.rejects(db.query('select * from public.orders'));await assert.rejects(rpc('simulate_payment',[ba,oa,'pay']));await assert.rejects(rpc('share_order',[ba,oa]));
  const summary=await rpc<Record<string,unknown>>('public_order',[token]);assert.equal(summary.total_kobo,25190);
  for(const field of ['customer','customer_id','phone','address','rider','business_id','account_number'])assert.equal(field in summary,false,field);
  assert.equal(await rpc('public_order',[uuid(99)]),null);
 });
 await t.test('business banking is manager-only and preserves leading zeroes',async()=>{
  await as(A);
  assert.equal((await db.query<{account_number:string}>('select account_number from public.business_bank_accounts where business_id=$1',[ba])).rows[0].account_number,'0012345678');
  await rpc('save_business',[ba,{name:business.name,phone:business.phone,sells:business.sells}]);
  assert.equal((await db.query<{account_number:string}>('select account_number from public.business_bank_accounts where business_id=$1',[ba])).rows[0].account_number,'0012345678');
  await assert.rejects(rpc('save_business',[ba,{...business,account_number:'123'}]));
  await as(C);assert.equal((await db.query('select * from public.business_bank_accounts where business_id=$1',[ba])).rows.length,0);
  await assert.rejects(rpc('save_business',[ba,{...business,account_number:'9999999999'}]));
  await as(B);assert.equal((await db.query('select * from public.business_bank_accounts where business_id=$1',[ba])).rows.length,0);
  await as('','anon');await assert.rejects(db.query('select * from public.business_bank_accounts'));
 });
 await t.test('analytics aggregates isolate tenants, exclude simulation from revenue and enforce role/date bounds',async()=>{
  await as(A);
  const cancelled=await rpc('create_order',[ba,{...input,request_id:uuid(81)}]);
  await rpc('advance_order',[ba,{id:cancelled,status:'cancelled'}]);
  const analytics=await rpc<BusinessAnalytics>('business_analytics',[ba,7,'Africa/Lagos']);
  assert.equal(analytics.summary.order_count,2);assert.equal(analytics.summary.cancelled_count,1);
  assert.equal(analytics.summary.order_value,25190);assert.equal(analytics.summary.average_order_value,25190);
  assert.equal(analytics.summary.revenue,0);assert.equal(analytics.summary.simulated_payments,25190);
  assert.equal(analytics.summary.expenses,1000);assert.equal(analytics.summary.uncollected_value,25190);
  assert.equal(analytics.summary.customers_ordering,1);assert.equal(analytics.trend.length,7);
  assert.equal(analytics.trend.reduce((sum,d)=>sum+d.orders,0),2);
  assert.equal(analytics.products.length,1);assert.equal(analytics.products[0].quantity,2);assert.equal(analytics.products[0].order_value,24690);
  assert.equal(analytics.categories[0].amount,1000);
  assert.equal((await rpc<BusinessAnalytics>('business_analytics',[ba,30,'UTC'])).trend.length,30);
  assert.equal((await rpc<BusinessAnalytics>('business_analytics',[ba,90,'Africa/Lagos'])).trend.length,90);
  await assert.rejects(rpc('business_analytics',[ba,100000,'UTC']));await assert.rejects(rpc('business_analytics',[ba,7,'invalid']));
  await as(B);await assert.rejects(rpc('business_analytics',[ba,7,'UTC']));
  const own=await rpc<BusinessAnalytics>('business_analytics',[bb,7,'Africa/Lagos']);assert.equal(own.summary.order_count,1);
  await as(C);await assert.rejects(rpc('business_analytics',[ba,7,'UTC']));
  await as('','anon');await assert.rejects(rpc('business_analytics',[ba,7,'UTC']));
 });
 await t.test('image-only orders, private storage, safe editing and named audit records',async()=>{
  await as(A);await rpc('save_member_name',[ba,'David']);
  const image=`${ba}/${A}/${uuid(90)}.webp`;
  await db.query('insert into storage.objects(bucket_id,name) values ($1,$2)',['order-item-images',image]);
  const imageOrder=await rpc('create_order',[ba,{...input,request_id:uuid(91),items:[{description:'',image_path:image,quantity:1,unit_price_kobo:500}]}]);
  assert.equal((await db.query('select description,image_path from public.order_items where order_id=$1',[imageOrder])).rows.length,1);
  await assert.rejects(rpc('create_order',[ba,{...input,request_id:uuid(92),items:[{description:'',quantity:1,unit_price_kobo:500}]}]));
  await as(B);assert.equal((await db.query('select * from storage.objects where name=$1',[image])).rows.length,0);
  await assert.rejects(db.query('insert into storage.objects(bucket_id,name) values ($1,$2)',['order-item-images',`${ba}/${B}/${uuid(93)}.webp`]));
  await assert.rejects(rpc('create_order',[bb,{...input,customer_id:cb,request_id:uuid(94),items:[{description:'',image_path:image,quantity:1,unit_price_kobo:500}]}]));
  await as(A);
  const existing=(await db.query<{id:string}>('select id from public.order_items where order_id=$1',[imageOrder])).rows[0].id;
  const edit={id:imageOrder,expected_revision:1,customer_id:ca,items:[{id:existing,description:'New name',image_path:image,quantity:2,unit_price_kobo:700},{description:'Extra',quantity:1,unit_price_kobo:100}],fulfilment:'pickup',address:'',delivery_fee_kobo:0};
  assert.equal(await rpc('edit_order',[ba,edit]),imageOrder);
  const updated=(await db.query<{total_kobo:number;revision:number}>('select total_kobo,revision from public.orders where id=$1',[imageOrder])).rows[0];
  assert.equal(Number(updated.total_kobo),1500);assert.equal(Number(updated.revision),2);
  await assert.rejects(rpc('edit_order',[ba,edit]));
  await rpc('edit_order',[ba,{...edit,expected_revision:2,items:[edit.items[0]]}]);
  assert.equal((await db.query('select id from public.order_items where order_id=$1',[imageOrder])).rows.length,1);
  await rpc('record_receipt',[ba,imageOrder]);
  const audits=await db.query<{actor_id:string;actor_name:string;action:string}>('select actor_id,actor_name,action from public.audit_events where order_id=$1',[imageOrder]);
  assert.ok(audits.rows.some(row=>row.action==='removed'));assert.ok(audits.rows.some(row=>row.action==='generated_receipt'));
  assert.ok(audits.rows.every(row=>row.actor_id===A&&row.actor_name==='David'));
  await rpc('save_member_name',[ba,'David Updated']);
  assert.equal((await db.query<{actor_name:string}>('select actor_name from public.audit_events where order_id=$1 limit 1',[imageOrder])).rows[0].actor_name,'David');
  await as(C);await assert.rejects(rpc('edit_order',[ba,{...edit,expected_revision:3}]));
  await rpc('save_member_name',[ba,'Sarah']);await rpc('record_receipt',[ba,imageOrder]);
  assert.equal((await db.query<{actor_name:string}>('select actor_name from public.audit_events where actor_id=$1 and order_id=$2',[C,imageOrder])).rows[0].actor_name,'Sarah');
  await as(A);await rpc('simulate_payment',[ba,imageOrder,'request']);await assert.rejects(rpc('edit_order',[ba,{...edit,expected_revision:3}]));
  await rpc('simulate_payment',[ba,imageOrder,'pay']);await assert.rejects(rpc('edit_order',[ba,{...edit,expected_revision:3}]));
  await assert.rejects(db.query('insert into public.audit_events(business_id,actor_name,action,resource,resource_id) values ($1,$2,$3,$4,$5)',[ba,'Forged','created','orders',imageOrder]));
  await as(B);assert.equal((await db.query('select * from public.audit_events where business_id=$1',[ba])).rows.length,0);
  await as('','anon');await assert.rejects(db.query('select * from storage.objects'));await assert.rejects(db.query('select * from public.audit_events'));
  await as(A);
 });
 await t.test('Paystack reservation, service-only confirmation, locks, fees and test revenue isolation',async()=>{
  // Use business B so existing deletion tests still exercise business A.
  await as(B);
  const oid=await rpc('create_order',[bb,{...input,customer_id:cb,request_id:uuid(201)}]);
  const link=await rpc('share_order',[bb,oid]);
  await assert.rejects(rpc('reserve_paystack_checkout',[link,'buyer@example.com','test']));
  await assert.rejects(db.query('select * from public.paystack_checkouts'));
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");
  await db.query("insert into public.paystack_accounts(business_id,mode,subaccount_code,bank_code,account_number,account_name) values ($1,'test','ACCT_test','058','0012345678','Merchant B'),($1,'live','ACCT_live','058','0012345678','Merchant B')",[bb]);
  const c=await rpc<{reference:string;amount_kobo:number;kanti_fee_kobo:number}>('reserve_paystack_checkout',[link,'buyer@example.com','test']);
  assert.equal(Number(c.kanti_fee_kobo),5000);assert.equal(Number(c.amount_kobo),25190);
  assert.equal((await rpc<{reference:string}>('reserve_paystack_checkout',[link,'other@example.com','test'])).reference,c.reference);
  await assert.rejects(rpc('reserve_paystack_checkout',[link,'buyer@example.com','live']));
  await as(B);
  await assert.rejects(rpc('simulate_payment',[bb,oid,'pay']));
  await assert.rejects(rpc('advance_order',[bb,{id:oid,status:'cancelled'}]));
  await assert.rejects(rpc('complete_paystack_checkout',[c.reference,'123',25190,'NGN','test',1500]));
  assert.equal((await db.query('select * from public.paystack_accounts where business_id=$1',[bb])).rows.length,2);
  await as(A);assert.equal((await db.query('select * from public.paystack_accounts where business_id=$1',[bb])).rows.length,0);
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");
  for(const args of [[c.reference,'123',1,'NGN','test',1500],[c.reference,'123',25190,'USD','test',1500],[c.reference,'123',25190,'NGN','live',1500]])await assert.rejects(rpc('complete_paystack_checkout',args));
  assert.equal(await rpc('complete_paystack_checkout',[c.reference,'123',25190,'NGN','test',1500]),true);
  assert.equal(await rpc('complete_paystack_checkout',[c.reference,'123',25190,'NGN','test',1500]),false);
  await assert.rejects(rpc('complete_paystack_checkout',[c.reference,'124',25190,'NGN','test',1500]));
  await as(B);const analytics=await rpc<BusinessAnalytics>('business_analytics',[bb,7,'Africa/Lagos']);assert.equal(analytics.summary.revenue,0);assert.equal(analytics.summary.simulated_payments,25190);
  const liveOrder=await rpc('create_order',[bb,{...input,customer_id:cb,request_id:uuid(202)}]);const liveLink=await rpc('share_order',[bb,liveOrder]);
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");
  const live=await rpc<{reference:string}>('reserve_paystack_checkout',[liveLink,'buyer@example.com','live']);await rpc('complete_paystack_checkout',[live.reference,'999',25190,'NGN','live',1500]);
  await as(B);const liveStats=await rpc<BusinessAnalytics>('business_analytics',[bb,7,'Africa/Lagos']);assert.equal(liveStats.summary.revenue,25190);assert.equal(liveStats.summary.simulated_payments,25190);
  assert.equal((await rpc<{revenue:number}>('dashboard_stats',[bb,'Africa/Lagos'])).revenue,25190);
  await assert.rejects(rpc('delete_business',[bb,business.name]));
 });
 await t.test('business deletion requires the owner and exact confirmation and deletes dependent records atomically',async()=>{
  await as(B);await assert.rejects(rpc('delete_business',[ba,business.name]));
  await as(C);await assert.rejects(rpc('delete_business',[ba,business.name]));
  await as(A);await assert.rejects(rpc('delete_business',[ba,'Wrong name']));
  await rpc('delete_business',[ba,business.name]);
  assert.equal(await rpc('public_order',[token]),null);
  assert.equal((await db.query('select * from public.business_members where business_id=$1',[ba])).rows.length,0);
  await as(B);assert.equal((await db.query('select * from public.orders where id=$1',[ob])).rows.length,1);
 });

 // Exercise the upgrade from historical data, then verify the final deployed permissions.
 await t.test('retired endpoints are gone, bank fields are ignored and payment limits are private',async()=>{
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");
  await db.exec(await readFile('supabase/migrations/202609220002_retire_legacy_payments.sql','utf8'));
  await as(B);
  await assert.rejects(rpc('simulate_payment',[bb,ob,'pay']));
  await assert.rejects(db.query('select * from public.business_bank_accounts'));
  await assert.rejects(rpc('take_payment_rate_limit',['a'.repeat(64),2,60]));
  await assert.rejects(db.query('select * from public.payment_rate_limits'));
  await rpc('save_profile',[{name:'Draft',account_number:'0012345678',arbitrary:'not stored'}]);
  const profile=(await db.query<{onboarding_draft:Record<string,unknown>}>('select onboarding_draft from public.profiles where id=$1',[B])).rows[0];assert.deepEqual(profile.onboarding_draft,{name:'Draft'});
  await rpc('save_business',[bb,{name:'Owner business',phone:'+2348012345678',sells:'Products',account_number:'not valid and ignored'}]);
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");
  const d=uuid(999);await db.query('insert into auth.users values ($1,$2,now())',[d,'new@example.com']);
  await as(d);const newBusiness=await rpc('complete_onboarding',[{...business,account_number:'not accepted or stored'}]);
  await db.exec('reset role');assert.equal((await db.query('select * from public.business_bank_accounts where business_id=$1',[newBusiness])).rows.length,0);
  await db.query("select set_config('request.jwt.claim.sub','',false)");await db.exec('set role service_role');
  assert.equal(await rpc('take_payment_rate_limit',['a'.repeat(64),2,60]),true);assert.equal(await rpc('take_payment_rate_limit',['a'.repeat(64),2,60]),true);assert.equal(await rpc('take_payment_rate_limit',['a'.repeat(64),2,60]),false);
  await db.exec('reset role');await db.query("insert into public.business_members(business_id,user_id,role,name) values ($1,$2,'admin','Admin')",[bb,d]);
  await as(d);assert.equal((await db.query('select * from public.paystack_accounts where business_id=$1',[bb])).rows.length,0);
  const verifiedAccount={subaccount_code:'ACCT_replacement',bank_code:'058',account_number:'0012345678',account_name:'Verified owner'};
  await assert.rejects(rpc('save_paystack_account',[bb,B,'test',verifiedAccount]));
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");await db.exec('set role service_role');
  await assert.rejects(rpc('save_paystack_account',[bb,d,'test',verifiedAccount]));
  await rpc('save_paystack_account',[bb,B,'test',verifiedAccount]);
  await as(B);assert.equal((await db.query<{subaccount_code:string}>("select subaccount_code from public.paystack_accounts where business_id=$1 and mode='test'",[bb])).rows[0].subaccount_code,'ACCT_replacement');
  const audit=(await db.query<{metadata:Record<string,unknown>}>("select metadata from public.audit_events where business_id=$1 and action='updated_settlement_account'",[bb])).rows[0];assert.equal(audit.metadata.account_last_four,'5678');assert.equal('account_number' in audit.metadata,false);

 });


 await t.test('manual payments enforce owner setup, manager confirmation, order locks and private audit trails',async()=>{
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");
  await db.exec(await readFile('supabase/migrations/202609230001_manual_payments.sql','utf8'));
  await as(B);
  const account={bank_name:'Merchant Bank',account_name:'Owner business',account_number:'0012345678',enabled:true};
  await rpc('save_receiving_account',[bb,account]);
  const manual=await rpc('create_order',[bb,{...input,customer_id:cb,request_id:uuid(301)}]);
  const link=await rpc('share_order',[bb,manual]);
  const payload={id:manual,method:'bank_transfer',confirmed:true,expected_total:25190,expected_revision:1,note:'Bank reference 123'};
  await assert.rejects(rpc('confirm_manual_payment',[bb,{...payload,expected_total:1}]));
  await assert.rejects(rpc('confirm_manual_payment',[bb,{...payload,expected_revision:2}]));
  await assert.rejects(rpc('confirm_manual_payment',[bb,{...payload,confirmed:false}]));
  await assert.rejects(rpc('confirm_manual_payment',[bb,{...payload,method:'paystack'}]));
  await as(A);await assert.rejects(rpc('save_receiving_account',[bb,account]));await assert.rejects(rpc('confirm_manual_payment',[bb,payload]));assert.equal((await db.query('select * from public.receiving_accounts')).rows.length,0);
  await db.exec('reset role');await db.query("insert into public.business_members(business_id,user_id,role,name) values ($1,$2,'staff','Staff')",[bb,C]);
  await as(C);await assert.rejects(rpc('confirm_manual_payment',[bb,payload]));await assert.rejects(rpc('save_receiving_account',[bb,account]));
  await as('','anon');await assert.rejects(rpc('confirm_manual_payment',[bb,payload]));await assert.rejects(db.query('select * from public.receiving_accounts'));
  const options=await rpc<{bank:Record<string,string>;manual_available:boolean}>('public_payment_options',[link]);assert.equal(options.bank.account_number,'0012345678');assert.equal(options.manual_available,true);assert.equal('business_id' in options.bank,false);
  assert.equal(await rpc('public_payment_options',[uuid(9999)]),null);
  await as(B);await rpc('save_receiving_account',[bb,{...account,enabled:false}]);assert.equal((await rpc<{bank:null}>('public_payment_options',[link])).bank,null);
  const admin=uuid(999);await as(admin);await assert.rejects(rpc('save_receiving_account',[bb,account]));
  assert.equal(await rpc('confirm_manual_payment',[bb,payload]),true);assert.equal(await rpc('confirm_manual_payment',[bb,payload]),false);
  await assert.rejects(rpc('confirm_manual_payment',[bb,{...payload,method:'cash'}]));
  assert.equal(await rpc('public_payment_options',[link]),null);
  const paid=(await db.query<{payment_status:string;payment_method:string;payment_simulated:boolean}>("select payment_status,payment_method,payment_simulated from public.orders where id=$1",[manual])).rows[0];assert.deepEqual(paid,{payment_status:'paid',payment_method:'bank_transfer',payment_simulated:false});
  const audit=(await db.query<{actor_id:string;metadata:{method:string}}>("select actor_id,metadata from public.audit_events where order_id=$1 and action='confirmed_manual_payment'",[manual])).rows;assert.equal(audit.length,1);assert.equal(audit[0].actor_id,admin);assert.equal(audit[0].metadata.method,'bank_transfer');
  await as(B);const cash=await rpc('create_order',[bb,{...input,customer_id:cb,request_id:uuid(302)}]);await rpc('confirm_manual_payment',[bb,{...payload,id:cash,method:'cash'}]);
  assert.equal((await rpc<{revenue:number}>('dashboard_stats',[bb])).revenue,25190*3);
  assert.equal((await rpc<BusinessAnalytics>('business_analytics',[bb,7,'Africa/Lagos'])).summary.revenue,25190*3);
  const online=await rpc('create_order',[bb,{...input,customer_id:cb,request_id:uuid(303)}]);const onlineLink=await rpc('share_order',[bb,online]);
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");
  await assert.rejects(rpc('reserve_paystack_checkout',[link,'buyer@example.com','live']));
  await rpc('reserve_paystack_checkout',[onlineLink,'buyer@example.com','live']);
  await as(B);await assert.rejects(rpc('confirm_manual_payment',[bb,{...payload,id:online}]));
  assert.equal((await rpc<{manual_available:boolean}>('public_payment_options',[onlineLink])).manual_available,false);
  await db.exec('reset role');await db.query("update public.order_links set expires_at=now()-interval '1 second' where token=$1",[onlineLink]);await as('','anon');assert.equal(await rpc('public_payment_options',[onlineLink]),null);
 });


 await t.test('owner fee policies, accepted quotes, snapshots and gross settlement stay consistent',async()=>{
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");
  await db.exec(await readFile('supabase/migrations/202609230002_fee_sharing.sql','utf8'));
  for(const amount of [0,100,5000,249000,249900,250000,300000,20000000,2000000000])for(const policy of ['merchant','shared','customer'] as FeePolicy[]){
   const quote=await rpc<{amount_kobo:number;customer_fee_kobo:number;merchant_net_kobo:number}>('calculate_payment_quote',[amount,policy]);const js=estimateSharedFees(amount,policy);assert.equal(quote.amount_kobo,js.total);assert.equal(quote.customer_fee_kobo,js.customer);assert.equal(quote.merchant_net_kobo,js.net);
  }
  await as(B);assert.equal((await db.query<{fee_policy:string}>('select fee_policy from public.businesses where id=$1',[bb])).rows[0].fee_policy,'merchant');
  const oid=await rpc('create_order',[bb,{...input,items:[{description:'Product',quantity:1,unit_price_kobo:300000}],delivery_fee_kobo:0,customer_id:cb,request_id:uuid(401)}]);const link=await rpc('share_order',[bb,oid]);
  const defaultQuote=await rpc<Record<string,unknown>>('public_checkout_quote',[link,'live']);assert.equal(defaultQuote.amount_kobo,300000);assert.equal(defaultQuote.customer_fee_kobo,0);
  await as(C);await assert.rejects(rpc('save_fee_policy',[bb,'customer']));
  await as(uuid(999));await assert.rejects(rpc('save_fee_policy',[bb,'shared']));
  await as(A);await assert.rejects(rpc('save_fee_policy',[bb,'shared']));
  await as(B);await assert.rejects(rpc('save_fee_policy',[bb,'unknown']));await rpc('save_fee_policy',[bb,'shared']);
  await as('','anon');await assert.rejects(rpc('save_fee_policy',[bb,'customer']));
  const quote=await rpc<Record<string,unknown>>('public_checkout_quote',[link,'live']);assert.equal(quote.amount_kobo,309824);assert.equal(quote.customer_fee_kobo,9824);
  assert.equal(await rpc('public_checkout_quote',[uuid(4444),'live']),null);
  await assert.rejects(rpc('reserve_paystack_checkout',[link,'buyer@example.com','live',{...quote,accepted:true}]));
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");await db.exec('set role service_role');
  await assert.rejects(rpc('reserve_paystack_checkout',[link,'buyer@example.com','live']));
  await assert.rejects(rpc('reserve_paystack_checkout',[link,'buyer@example.com','live',{...defaultQuote,accepted:true}]));
  await assert.rejects(rpc('reserve_paystack_checkout',[link,'buyer@example.com','live',{...quote,accepted:false}]));
  await assert.rejects(rpc('reserve_paystack_checkout',[link,'buyer@example.com','live',{...quote,accepted:true,amount_kobo:1}]));
  await assert.rejects(rpc('reserve_paystack_checkout',[link,'buyer@example.com','live',{...quote,accepted:true,mode:'test'}]));
  const checkout=await rpc<{reference:string;amount_kobo:number;fee_accepted_at:string}>('reserve_paystack_checkout',[link,'buyer@example.com','live',{...quote,accepted:true}]);assert.equal(Number(checkout.amount_kobo),309824);assert.ok(checkout.fee_accepted_at);
  await as(B);await rpc('save_fee_policy',[bb,'customer']);const saved=await rpc<Record<string,unknown>>('public_checkout_quote',[link,'live']);assert.equal(saved.amount_kobo,309824);assert.equal(saved.fee_policy,'shared');
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");await db.exec('set role service_role');
  assert.equal((await rpc<{reference:string}>('reserve_paystack_checkout',[link,'buyer@example.com','live',{...quote,accepted:true}])).reference,checkout.reference);
  await assert.rejects(rpc('complete_paystack_checkout',[checkout.reference,'2222',300000,'NGN','live',14647]));
  await rpc('complete_paystack_checkout',[checkout.reference,'2222',309824,'NGN','live',14647]);
  await as(B);assert.equal(Number((await db.query<{customer_payment_fee_kobo:number}>('select customer_payment_fee_kobo from public.orders where id=$1',[oid])).rows[0].customer_payment_fee_kobo),9824);
  assert.equal(Number((await db.query<{amount_kobo:number}>('select amount_kobo from public.payment_requests where order_id=$1',[oid])).rows[0].amount_kobo),300000);
  assert.equal(await rpc('public_checkout_quote',[link,'live']),null);
 });


 await t.test('platform access requires explicit grants and MFA, audited reads never change payment records',async()=>{
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");
  await db.exec(`create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('aal',current_setting('test.aal',true))$$; grant execute on function auth.jwt() to authenticated;`);
  await db.exec(await readFile('supabase/migrations/202609230003_platform_admin.sql','utf8'));
  await as(B);assert.deepEqual(await rpc('platform_admin_status'),{allowed:false,mfa:false});
  await assert.rejects(rpc('platform_dashboard'));await assert.rejects(db.query('select * from public.platform_admins'));await assert.rejects(db.query('insert into public.platform_admins(user_id) values ($1)',[B]));
  await db.exec('reset role');await db.query('insert into public.platform_admins(user_id) values ($1)',[B]);
  await as(B);await assert.rejects(rpc('platform_dashboard'));assert.deepEqual(await rpc('platform_admin_status'),{allowed:true,mfa:false});
  await db.query("select set_config('test.aal','aal2',false)");
  const dashboard=await rpc<{summary:{businesses:number;gross_kanti_fees:number};rows:{id:string;name:string}[]}>('platform_dashboard',['businesses','',1]);assert.ok(dashboard.summary.businesses>0);assert.ok(dashboard.summary.gross_kanti_fees>0);assert.ok(dashboard.rows.some(r=>r.id===bb));
  const payments=await rpc<{rows:{reference:string;order_id:string;status:string}[]}>('platform_dashboard',['payments',bb,1]);const ref=payments.rows.find(r=>r.reference)!.reference;
  const checkout=await rpc<Record<string,unknown>>('platform_checkout',[ref]);assert.equal('email' in checkout,false);assert.equal('authorization_url' in checkout,false);assert.equal('subaccount_code' in checkout,false);
  await assert.rejects(rpc('save_platform_payment_check',[B,ref,{provider_status:'success',amount_matches:true,refund_kobo:100,refund_count:1,dispute_count:0}]));
  await assert.rejects(db.query("update public.platform_payment_checks set provider_status='success'"));
  await assert.rejects(rpc('platform_dashboard',['payments','',0]));await assert.rejects(rpc('platform_dashboard',['other','',1]));
  const literal=await rpc<{rows:unknown[]}>('platform_dashboard',['businesses','%',1]);assert.equal(literal.rows.length,0);
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");await db.exec('set role service_role');
  await rpc('save_platform_payment_check',[B,ref,{provider_status:'success',amount_matches:true,refund_kobo:100,refund_count:1,dispute_count:0}]);
  await rpc('save_platform_payment_check',[B,ref,{provider_status:'success',amount_matches:true,refund_kobo:null,refund_count:null,dispute_count:null}]);
  await as(B);const reviewed=await rpc<{rows:{reference:string;refund_kobo:number;evidence_complete:boolean}[]}>('platform_dashboard',['reconciliation',ref,1]);assert.equal(reviewed.rows[0].reference,ref);assert.equal(Number(reviewed.rows[0].refund_kobo),100);assert.equal(reviewed.rows[0].evidence_complete,false);
  assert.equal((await rpc<Record<string,unknown>>('platform_checkout',[ref])).status,checkout.status);
  const audit=await rpc<{rows:{action:string;actor_id:string}[]}>('platform_dashboard',['activity','',1]);assert.ok(audit.rows.some(r=>r.action==='checked_provider'&&r.actor_id===B));
  await as(C);await assert.rejects(rpc('platform_dashboard'));await assert.rejects(rpc('platform_checkout',[ref]));
  await as('','anon');await assert.rejects(rpc('platform_admin_status'));await assert.rejects(rpc('platform_dashboard'));
  await db.exec('reset role');await db.query('delete from public.platform_admins where user_id=$1',[B]);await as(B);await assert.rejects(rpc('platform_dashboard'));
  await db.exec('reset role');await db.exec('set role service_role');await assert.rejects(rpc('save_platform_payment_check',[B,ref,{provider_status:'success',amount_matches:true}]));
 });


 await t.test('platform activity uses ten stable records per page while new events arrive',async()=>{
  await db.exec('reset role');await db.exec(await readFile('supabase/migrations/202609230004_activity_pagination.sql','utf8'));
  await db.query('insert into public.platform_admins(user_id) values ($1)',[B]);
  await db.query("insert into public.platform_admin_audit(actor_id,action) select $1,'pagination_test' from generate_series(1,27)",[B]);
  await as(B);await db.query("select set_config('test.aal','aal2',false)");
  type ActivityPage={rows:{id:number}[];total:number;snapshot:string};
  const first=await rpc<ActivityPage>('platform_dashboard',['activity','pagination_test',1]);assert.equal(first.rows.length,10);assert.equal(first.total,27);assert.equal(typeof first.snapshot,'string');
  await db.exec('reset role');await db.query("insert into public.platform_admin_audit(actor_id,action) select $1,'pagination_test' from generate_series(1,3)",[B]);await as(B);
  const second=await rpc<ActivityPage>('platform_dashboard',['activity','pagination_test',2,first.snapshot]);const third=await rpc<ActivityPage>('platform_dashboard',['activity','pagination_test',3,first.snapshot]);assert.equal(second.rows.length,10);assert.equal(third.rows.length,7);assert.equal(second.total,27);
  assert.equal(new Set([...first.rows,...second.rows,...third.rows].map(r=>r.id)).size,27);
  assert.equal((await rpc<ActivityPage>('platform_dashboard',['activity','pagination_test',1])).total,30);
  assert.deepEqual((await rpc<ActivityPage>('platform_dashboard',['activity','pagination_test',1,first.snapshot])).rows,first.rows);
  await assert.rejects(rpc('platform_dashboard',['activity','',1,-1]));await as(C);await assert.rejects(rpc('platform_dashboard',['activity','',1,first.snapshot]));
 });

 await t.test('support reports isolate businesses, enforce MFA and preserve conversations and status history',async()=>{
  await db.exec('reset role');await db.exec(await readFile('supabase/migrations/202609230005_support.sql','utf8'));
  await as(A);const businessA=await rpc('complete_onboarding',[business]);
  const tid=await rpc('create_support_ticket',[businessA,'Payment missing','My customer says they paid but it is still pending.','payment',null]);
  await assert.rejects(rpc('create_support_ticket',[businessA,'Wrong order','Trying an order from another business.','order',ob]));
  await assert.rejects(rpc('create_support_ticket',[businessA,'Hi','Too short','other',null]));
  await assert.rejects(db.query('select * from public.support_tickets'));
  await assert.rejects(db.query("update public.support_tickets set status='resolved'"));
  await assert.rejects(db.query('select * from public.support_messages'));
  type Thread={ticket:{status:string;reporter_id:string;order_number:number|null};messages:{body:string;from_admin:boolean;status:string}[];total:number};
  type Inbox={rows:{id:string}[];total:number};
  assert.equal((await rpc<Inbox>('support_inbox',[businessA])).total,1);
  await as(C);await assert.rejects(rpc('support_thread',[tid,businessA]));await assert.rejects(rpc('support_inbox',[businessA]));await assert.rejects(rpc('reply_support',[tid,'Unauthorized',businessA]));
  await as(B);assert.equal((await rpc<Inbox>('support_inbox',[bb])).total,0);await assert.rejects(rpc('support_thread',[tid,bb]));await assert.rejects(rpc('reply_support',[tid,'Wrong business',bb]));
  await db.query("select set_config('test.aal','aal1',false)");await assert.rejects(rpc('support_inbox'));await assert.rejects(rpc('support_thread',[tid]));await assert.rejects(rpc('reply_support',[tid,'No MFA',null,'resolved']));
  await db.query("select set_config('test.aal','aal2',false)");
  assert.equal((await rpc<Inbox>('support_inbox')).total,1);
  await rpc('reply_support',[tid,'We are checking the transaction.',null,'in_progress']);await rpc('reply_support',[tid,'Payment verified. Please check again.',null,'resolved']);
  await as(A);let thread=await rpc<Thread>('support_thread',[tid,businessA]);assert.equal(thread.ticket.status,'resolved');assert.equal(thread.ticket.reporter_id,A);assert.equal(thread.messages[0].from_admin,true);assert.equal(thread.messages[0].status,'resolved');
  await assert.rejects(rpc('reply_support',[tid,'Set my own status',businessA,'resolved']));
  await rpc('reply_support',[tid,'It is still showing pending.',businessA]);thread=await rpc<Thread>('support_thread',[tid,businessA]);assert.equal(thread.ticket.status,'open');assert.equal(thread.total,3);assert.equal(thread.messages[0].from_admin,false);
  for(let i=0;i<22;i++)await rpc('reply_support',[tid,`More context ${i}`,businessA]);
  assert.equal((await rpc<Thread>('support_thread',[tid,businessA,1])).messages.length,20);assert.equal((await rpc<Thread>('support_thread',[tid,businessA,2])).messages.length,5);
  for(let i=0;i<7;i++)await rpc('reply_support',[tid,'Extra detail',businessA]);await assert.rejects(rpc('reply_support',[tid,'Rate limited',businessA]));
  for(let i=0;i<9;i++)await rpc('create_support_ticket',[businessA,'Another problem','Here is enough detail about this problem.','other',null]);await assert.rejects(rpc('create_support_ticket',[businessA,'Too many reports','This report should hit the hourly limit.','other',null]));
  await as(B);await rpc('create_support_ticket',[bb,'Order problem','Here are the details of my order problem.','order',ob]);
  assert.equal((await rpc<Inbox>('support_inbox',[null,1])).rows.length,10);assert.equal((await rpc<Inbox>('support_inbox',[null,2])).rows.length,1);assert.equal((await rpc<Inbox>('support_inbox',[null,1,'resolved'])).total,0);
  const audit=await rpc<{rows:{action:string}[]}>('platform_dashboard',['activity','reply_support_report',1]);assert.equal(audit.rows.length,2);
  await as('','anon');await assert.rejects(rpc('support_inbox'));await assert.rejects(rpc('create_support_ticket',[businessA,'Anonymous report','Must not be allowed to submit.','other',null]));
  await db.exec('reset role');await db.query('delete from public.platform_admins where user_id=$1',[B]);await as(B);await assert.rejects(rpc('support_thread',[tid]));await assert.rejects(rpc('reply_support',[tid,'Revoked admin',null,'resolved']));
 });

 await t.test('credit migration preserves paid orders and supports deposits, debt, delivery and online balance settlement',async()=>{
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");
  await db.exec(await readFile('supabase/migrations/202609280001_customer_credit.sql','utf8'));
  const mismatches=await db.query("select id from public.orders where payment_status='paid' and not payment_simulated and received_kobo<>total_kobo");assert.equal(mismatches.rows.length,0);
  await as(B);
  const customer=await rpc('save_customer',[bb,{name:'Credit customer',phone:'+2348012345678'}]);
  const create=async(n:number)=>rpc('create_order',[bb,{...input,customer_id:customer,request_id:uuid(n)}]);
  type CreditOrder={revision:number;received_kobo:number;payment_status:string;status:string;credit_allowed:boolean};
  const read=async(id:string)=>(await db.query<CreditOrder>('select * from public.orders where id=$1',[id])).rows[0];
  const oid=await create(601);const link=await rpc('share_order',[bb,oid]);
  const payload={id:oid,method:'cash',confirmed:true,expected_total:25190,expected_revision:1,amount_kobo:10000,request_id:uuid(602),note:'Deposit'};
  await as(C);await assert.rejects(rpc('confirm_manual_payment',[bb,payload]));await assert.rejects(rpc('set_order_credit',[bb,{id:oid,expected_revision:1,due_on:today}]));
  await as(A);await assert.rejects(rpc('confirm_manual_payment',[bb,payload]));await assert.rejects(rpc('set_order_credit',[bb,{id:oid,expected_revision:1,due_on:today}]));
  await as(B);
  for(const amount of [30000,-1,0,1.5,'1000',null])await assert.rejects(rpc('confirm_manual_payment',[bb,{...payload,amount_kobo:amount}]));
  await assert.rejects(rpc('confirm_manual_payment',[bb,{...payload,amount_kobo:0}]));
  await assert.rejects(rpc('confirm_manual_payment',[bb,{...payload,request_id:null}]));
  assert.equal(await rpc('confirm_manual_payment',[bb,payload]),true);
  assert.equal(await rpc('confirm_manual_payment',[bb,payload]),false);
  await assert.rejects(rpc('confirm_manual_payment',[bb,{...payload,amount_kobo:5000}]));
  await assert.rejects(rpc('confirm_manual_payment',[bb,{...payload,request_id:uuid(603)}]));
  let order=await read(oid);assert.equal(Number(order.received_kobo),10000);assert.equal(order.payment_status,'partial');assert.equal(order.status,'awaiting_payment');
  await assert.rejects(rpc('advance_order',[bb,{id:oid,status:'ready'}]));
  await assert.rejects(rpc('advance_order',[bb,{id:oid,status:'cancelled'}]));
  await assert.rejects(rpc('edit_order',[bb,{...input,id:oid,customer_id:customer,expected_revision:order.revision}]));
  await rpc('set_order_credit',[bb,{id:oid,expected_revision:order.revision,due_on:'2020-01-01'}]);
  order=await read(oid);assert.equal(order.status,'processing');assert.equal(order.credit_allowed,true);
  await rpc('advance_order',[bb,{id:oid,status:'ready'}]);await rpc('advance_order',[bb,{id:oid,status:'out_for_delivery'}]);await rpc('advance_order',[bb,{id:oid,status:'delivered'}]);
  const summary=(await db.query<{outstanding_kobo:number;overdue_kobo:number;total_spent_kobo:number}>('select * from public.customer_summaries where id=$1',[customer])).rows[0];assert.equal(Number(summary.outstanding_kobo),15190);assert.equal(Number(summary.overdue_kobo),15190);assert.equal(Number(summary.total_spent_kobo),10000);
  await as('','anon');
  const publicOrder=await rpc<{received_kobo:number;balance_kobo:number;due_on:string}>('public_order',[link]);assert.equal(publicOrder.received_kobo,10000);assert.equal(publicOrder.balance_kobo,15190);assert.equal(publicOrder.due_on,'2020-01-01');assert.equal('customer_id' in publicOrder,false);
  assert.equal((await rpc<{manual_available:boolean}>('public_payment_options',[link])).manual_available,true);
  assert.equal(await rpc('public_checkout_quote',[link,'test']),null);
  const quote=await rpc<Record<string,unknown>>('public_checkout_quote',[link,'live']);assert.equal(quote.order_amount_kobo,15190);
  await assert.rejects(rpc('set_order_credit',[bb,{id:oid,expected_revision:order.revision,due_on:today}]));
  await db.exec('reset role');
  const checkout=await rpc<{reference:string;amount_kobo:number}>('reserve_paystack_checkout',[link,'buyer@example.com','live',{...quote,accepted:true}]);
  await as(B);await assert.rejects(rpc('confirm_manual_payment',[bb,{...payload,amount_kobo:15190,expected_revision:(await read(oid)).revision,request_id:uuid(604)}]));
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");
  assert.equal(await rpc('complete_paystack_checkout',[checkout.reference,'credit-transaction',checkout.amount_kobo,'NGN','live',1000]),true);
  assert.equal(await rpc('complete_paystack_checkout',[checkout.reference,'credit-transaction',checkout.amount_kobo,'NGN','live',1000]),false);
  await as(B);order=await read(oid);assert.equal(order.status,'delivered');assert.equal(order.payment_status,'paid');assert.equal(Number(order.received_kobo),25190);
  assert.equal(Number((await db.query<{outstanding_kobo:number}>('select outstanding_kobo from public.customer_summaries where id=$1',[customer])).rows[0].outstanding_kobo),0);
  // More than one manual receipt, including collection after fulfilment.
  const manual=await create(605);await rpc('set_order_credit',[bb,{id:manual,expected_revision:1,due_on:''}]);
  await rpc('advance_order',[bb,{id:manual,status:'ready'}]);await rpc('advance_order',[bb,{id:manual,status:'out_for_delivery'}]);await rpc('advance_order',[bb,{id:manual,status:'delivered'}]);
  const before=await rpc<{revenue:number}>('dashboard_stats',[bb]);
  for(const [n,amount] of [[606,10000],[607,15190]])await rpc('confirm_manual_payment',[bb,{...payload,id:manual,request_id:uuid(n),amount_kobo:amount,expected_revision:(await read(manual)).revision}]);
  assert.equal((await read(manual)).status,'delivered');assert.equal((await read(manual)).payment_status,'paid');
  assert.equal((await db.query('select * from public.payment_requests where order_id=$1',[manual])).rows.length,2);
  assert.equal((await rpc<{revenue:number}>('dashboard_stats',[bb])).revenue-before.revenue,25190);
  const full=await create(608);const legacy={id:full,method:'cash',confirmed:true,expected_total:25190,expected_revision:1};assert.equal(await rpc('confirm_manual_payment',[bb,legacy]),true);assert.equal(await rpc('confirm_manual_payment',[bb,legacy]),false);assert.equal((await read(full)).status,'processing');
  const analytics=await rpc<BusinessAnalytics>('business_analytics',[bb,30,'Africa/Lagos']);
  const uncollected=(await db.query<{amount:number}>("select coalesce(sum(greatest(total_kobo-received_kobo,0)),0) as amount from public.orders where business_id=$1 and status<>'cancelled' and created_at>now()-interval '29 days'",[bb])).rows[0];assert.equal(analytics.summary.uncollected_value,Number(uncollected.amount));
  await as(A);assert.equal((await db.query('select * from public.payment_requests where order_id=$1',[manual])).rows.length,0);assert.equal((await db.query('select * from public.customer_summaries where id=$1',[customer])).rows.length,0);
 });

 } finally {await db.close();}
});
