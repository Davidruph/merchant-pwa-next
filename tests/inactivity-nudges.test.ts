import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {EmailError,createBrevoSender,inactivityEmail,runInactivityNudges,type EmailMessage,type Nudge,type NudgeStore} from '../src/lib/engagement/inactivity';
const nudge=(n:number):Nudge=>({nudge_id:`n${n}`,email:`owner${n}@example.com`,business_name:`Shop ${n}`,idle_since:'2026-10-01T00:00:00Z'});
function store(nudges:Nudge[]):NudgeStore&{released:string[]} {const released:string[]=[];return {released,claim:async()=>nudges,release:async id=>{released.push(id);}};}
test('check-in email asks about issues, links support and escapes business names',()=>{
 const email=inactivityEmail({...nudge(1),business_name:'<b>Ada & Co</b>'},'https://getkanti.com/');
 assert.equal(email.to,'owner1@example.com');
 assert.ok(email.text.includes('https://getkanti.com/support'));assert.ok(email.text.includes('https://getkanti.com/settings/app'));
 assert.ok(email.html.includes('&lt;b&gt;Ada &amp; Co&lt;/b&gt;'));assert.ok(!email.html.includes('<b>Ada'));
});
test('runner sends each claim once, keeps permanent rejections and releases after retryable failures',async()=>{
 const sent:EmailMessage[]=[];
 const ok=store([nudge(1),nudge(2)]);
 assert.deepEqual(await runInactivityNudges(ok,async m=>{sent.push(m);},{appUrl:'https://getkanti.com'}),{claimed:2,sent:2,released:0,failed:0});
 assert.deepEqual(sent.map(m=>m.idempotencyKey),['n1','n2']);
 const mixed=store([nudge(1),nudge(2),nudge(3),nudge(4)]);
 const result=await runInactivityNudges(mixed,async m=>{if(m.to.startsWith('owner1'))throw new EmailError(false);if(m.to.startsWith('owner3'))throw new EmailError(true);},{appUrl:'https://getkanti.com'});
 assert.deepEqual(result,{claimed:4,sent:1,released:2,failed:2});assert.deepEqual(mixed.released,['n3','n4']);
 let time=0;const late=store([nudge(1),nudge(2)]);
 const timed=await runInactivityNudges(late,async()=>{time+=40000;},{appUrl:'https://getkanti.com',now:()=>time});
 assert.equal(timed.sent,1);assert.deepEqual(late.released,['n2']);
 await assert.rejects(runInactivityNudges(store([]),async()=>{},{appUrl:''}));
 await assert.rejects(runInactivityNudges(store([]),async()=>{},{appUrl:'https://getkanti.com',idleDays:1}));
});
test('Brevo sender posts a transactional email and classifies failures',async t=>{
 const env={...process.env};const realFetch=globalThis.fetch;
 t.after(()=>{process.env=env;globalThis.fetch=realFetch;});
 delete process.env.BREVO_API_KEY;assert.throws(()=>createBrevoSender());
 Object.assign(process.env,{BREVO_API_KEY:'xkeysib-test',NUDGE_SENDER_EMAIL:'hello@getkanti.com',NUDGE_REPLY_TO:'support@getkanti.com'});
 let status=201;const calls:{url:string;init:RequestInit}[]=[];
 globalThis.fetch=(async(url:string,init:RequestInit)=>{calls.push({url,init});return new Response('{}',{status});}) as typeof fetch;
 const send=createBrevoSender();const message={to:'owner@example.com',subject:'Hi',text:'t',html:'<p>h</p>',idempotencyKey:'n1'};
 await send(message);
 assert.equal(calls[0].url,'https://api.brevo.com/v3/smtp/email');assert.equal((calls[0].init.headers as Record<string,string>)['api-key'],'xkeysib-test');
 assert.deepEqual(JSON.parse(String(calls[0].init.body)),{sender:{name:'Kanti',email:'hello@getkanti.com'},to:[{email:'owner@example.com'}],subject:'Hi',textContent:'t',htmlContent:'<p>h</p>',headers:{idempotencyKey:'n1'},replyTo:{email:'support@getkanti.com'}});
 for(const [code,retryable] of [[400,false],[401,true],[429,true],[502,true]] as const){status=code;await assert.rejects(send(message),(e:unknown)=>e instanceof EmailError&&e.retryable===retryable);}
 globalThis.fetch=(async()=>{throw new Error('offline');}) as typeof fetch;
 await assert.rejects(send(message),(e:unknown)=>e instanceof EmailError&&e.retryable);
});
test('database claims quiet, opted-in owners once per quiet stretch',async()=>{
 const db=new PGlite();
 try {
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
  create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,unique(bucket_id,name));alter table storage.objects enable row level security;grant usage on schema storage,auth,public to authenticated,anon,service_role;grant select,insert on storage.objects to authenticated;grant execute on function auth.uid() to authenticated,anon,service_role;`);
  for(const file of (await readdir('supabase/migrations')).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile(`supabase/migrations/${file}`,'utf8'));
  const user=(n:number)=>`00000000-0000-4000-8000-00000000000${n}`;
  await db.query(`insert into auth.users values ($1,'quiet@example.com',now()),($2,'busy@example.com',now()),($3,'new@example.com',now()),($4,'optout@example.com',now()),($5,'unverified@example.com',null)`,[user(1),user(2),user(3),user(4),user(5)]);
  for(const n of [1,2,3,4,5])await db.query(`insert into public.businesses(owner_id,name,phone,sells,created_at) values ($1,$2,'+2348012345678','Things',$3)`,[user(n),`Shop ${n}`,n===3?new Date().toISOString():'2026-01-01T00:00:00Z']);
  await db.query(`insert into public.profiles(id,preferences) values ($1,'{"notifications":false}')`,[user(4)]);
  const bid=async(n:number)=>(await db.query<{id:string}>('select id from public.businesses where owner_id=$1',[user(n)])).rows[0].id;
  const audit=(b:string,at:string)=>db.query(`insert into public.audit_events(business_id,actor_name,action,resource,resource_id,created_at) values ($1,'Owner','created','orders',gen_random_uuid(),$2)`,[b,at]);
  await audit(await bid(1),new Date(Date.now()-10*86400000).toISOString());await audit(await bid(2),new Date().toISOString());
  await db.exec('set role authenticated');await assert.rejects(db.query('select * from public.claim_inactivity_nudges()'));await db.exec('reset role');
  await db.exec('set role service_role');
  const claim=async()=>(await db.query<Nudge>('select * from public.claim_inactivity_nudges(7,40)')).rows;
  const first=await claim();assert.deepEqual(first.map(r=>r.email),['quiet@example.com']);assert.equal(first[0].business_name,'Shop 1');
  assert.deepEqual(await claim(),[]);
  assert.equal((await db.query<{value:boolean}>('select public.release_inactivity_nudge($1) value',[first[0].nudge_id])).rows[0].value,true);
  assert.equal((await claim()).length,1);
  await db.exec('reset role');await audit(await bid(1),new Date(Date.now()-8*86400000).toISOString());await db.exec('set role service_role');
  assert.deepEqual(await claim(),[],'activity before the last nudge does not reopen eligibility');
  await db.exec('reset role');await db.query(`update public.inactivity_nudges set created_at=now()-interval '20 days'`);await db.exec('set role service_role');
  assert.equal((await claim()).length,1,'new activity after a nudge starts a new quiet stretch');
  await assert.rejects(db.query('select * from public.claim_inactivity_nudges(1,40)'));
 } finally {await db.close();}
});
test('Cron setup for check-ins validates Vault and resolves secrets at execution time',async()=>{
 const db=new PGlite();try {
  await db.exec(`create schema vault;create table vault.decrypted_secrets(name text primary key,decrypted_secret text);create schema cron;create table cron.job(jobname text primary key,schedule text,command text);create function cron.schedule(text,text,text) returns bigint language sql as $$ insert into cron.job values($1,$2,$3) on conflict(jobname) do update set schedule=excluded.schedule,command=excluded.command returning 1::bigint $$;create function public.claim_inactivity_nudges(integer,integer) returns void language sql as $$ select $$;`);
  const sql=await readFile('supabase/ops/schedule-inactivity-nudges.sql','utf8');
  await assert.rejects(db.exec(sql),/kanti_app_url/);await db.exec('rollback');
  await db.query('insert into vault.decrypted_secrets values ($1,$2),($3,$4)',['kanti_app_url','https://example.com','kanti_nudge_worker_secret','x'.repeat(64)]);
  await db.exec(sql);await db.exec(sql);
  const jobs=(await db.query<{schedule:string;command:string}>('select * from cron.job')).rows;assert.equal(jobs.length,1);assert.equal(jobs[0].schedule,'0 8 * * *');assert.ok(jobs[0].command.includes('/api/internal/inactivity-nudges'));assert.ok(!jobs[0].command.includes('x'.repeat(64)));
 }finally{await db.close();}
});
