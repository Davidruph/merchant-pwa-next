begin;
alter table public.order_status_history alter column actor_id drop not null;
alter table public.payment_requests drop constraint payment_requests_provider_check;
alter table public.payment_requests add constraint payment_requests_provider_check check(provider in ('simulation','paystack_test','paystack'));
alter table public.payment_events drop constraint payment_events_event_check;
alter table public.payment_events drop constraint payment_events_simulated_check;
alter table public.payment_events alter column actor_id drop not null;
alter table public.payment_events add constraint payment_events_event_check check(event in ('requested','simulated_paid','simulated_failed','paystack_paid','paystack_test_paid'));
alter table public.payment_events add constraint payment_event_mode check(simulated = (event <> 'paystack_paid'));

create table public.paystack_accounts (
 business_id uuid not null references public.businesses on delete cascade,
 mode text not null check(mode in ('test','live')),
 subaccount_code text not null check(subaccount_code like 'ACCT_%'),
 bank_code text not null, account_number text not null check(account_number ~ '^[0-9]{10}$'),
 account_name text not null, created_at timestamptz not null default now(),
 primary key(business_id,mode), unique(mode,subaccount_code)
);
alter table public.paystack_accounts enable row level security;
create policy manager_read on public.paystack_accounts for select to authenticated using(public.is_manager(business_id));
revoke all on public.paystack_accounts from public,anon,authenticated;
grant select on public.paystack_accounts to authenticated;
grant all on public.paystack_accounts to service_role;

create table public.paystack_checkouts (
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses,
 order_id uuid not null unique, payment_request_id uuid not null unique,
 reference text not null unique, mode text not null check(mode in ('test','live')),
 subaccount_code text not null, email text not null,
 amount_kobo bigint not null check(amount_kobo>5000), kanti_fee_kobo integer not null default 5000 check(kanti_fee_kobo=5000),
 initializing_at timestamptz, authorization_url text, provider_id text unique, provider_fee_kobo bigint,
 status text not null default 'pending' check(status in ('pending','paid')),
 created_at timestamptz not null default now(), paid_at timestamptz,
 foreign key(business_id,order_id) references public.orders(business_id,id),
 foreign key(business_id,payment_request_id) references public.payment_requests(business_id,id)
);
alter table public.paystack_checkouts enable row level security;
revoke all on public.paystack_checkouts from public,anon,authenticated;
grant all on public.paystack_checkouts to service_role;

-- Only the trusted server can reserve a checkout, after validating a bearer link.
create function public.reserve_paystack_checkout(link_token uuid,payer_email text,payment_mode text) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.orders; a public.paystack_accounts; c public.paystack_checkouts; pid uuid; bid uuid; oid uuid;
begin
 if payment_mode is null or payment_mode not in ('test','live') or payer_email is null or length(payer_email)>254 or payer_email not like '%@%' then raise exception 'Invalid checkout'; end if;
 select business_id,order_id into bid,oid from public.order_links where token=link_token and expires_at>now();
 if oid is null then raise exception 'Link expired'; end if;
 select * into o from public.orders where id=oid and business_id=bid for update;
 if o.status<>'awaiting_payment' or o.payment_status='paid' then raise exception 'Order unavailable'; end if;
 select * into c from public.paystack_checkouts where order_id=oid;
 if found then
  if c.mode<>payment_mode then raise exception 'Payment environment changed; use a new order'; end if;
  return to_jsonb(c);
 end if;
 select * into a from public.paystack_accounts where business_id=bid and mode=payment_mode;
 if not found then raise exception 'Merchant payment setup required'; end if;
 if o.total_kobo<=5000 then raise exception 'Order total must exceed the platform fee'; end if;
 if exists(select 1 from public.payment_requests where order_id=oid) then raise exception 'This order already has a payment request; use a new order'; end if;
 insert into public.payment_requests(business_id,order_id,amount_kobo,provider) values(bid,oid,o.total_kobo,case when payment_mode='live' then 'paystack' else 'paystack_test' end) returning id into pid;
 insert into public.paystack_checkouts(business_id,order_id,payment_request_id,reference,mode,subaccount_code,email,amount_kobo)
 values(bid,oid,pid,'kanti-'||gen_random_uuid()::text,payment_mode,a.subaccount_code,payer_email,o.total_kobo) returning * into c;
 update public.orders set payment_status='pending',payment_simulated=(payment_mode='test'),updated_at=now() where id=oid;
 return to_jsonb(c);
end $$;

create function public.complete_paystack_checkout(tx_reference text,tx_id text,tx_amount bigint,tx_currency text,tx_mode text,tx_fee bigint) returns boolean language plpgsql security definer set search_path='' as $$
declare c public.paystack_checkouts; o public.orders;
begin
 -- Lock the order first, consistently with reservation and merchant mutations.
 select o2.* into o from public.orders o2 join public.paystack_checkouts c2 on c2.order_id=o2.id where c2.reference=tx_reference for update of o2;
 select * into c from public.paystack_checkouts where reference=tx_reference for update;
 if not found or tx_amount is distinct from c.amount_kobo or tx_currency is distinct from 'NGN' or tx_mode is distinct from c.mode or tx_id is null or tx_fee is null or tx_fee<0 or tx_fee+c.kanti_fee_kobo>c.amount_kobo then raise exception 'Payment mismatch'; end if;
 if c.status='paid' then
  if c.provider_id<>tx_id then raise exception 'Duplicate payment requires review'; end if;
  return false;
 end if;
 if o.status<>'awaiting_payment' or o.total_kobo<>c.amount_kobo then raise exception 'Order requires review'; end if;
 update public.paystack_checkouts set status='paid',paid_at=now(),provider_id=tx_id,provider_fee_kobo=tx_fee where id=c.id;
 update public.payment_requests set status='paid' where id=c.payment_request_id;
 update public.orders set payment_status='paid',payment_simulated=(c.mode='test'),status='processing',updated_at=now() where id=c.order_id;
 insert into public.payment_events(business_id,payment_request_id,event,simulated,actor_id)
 values(c.business_id,c.payment_request_id,case when c.mode='live' then 'paystack_paid' else 'paystack_test_paid' end,c.mode='test',null);
 insert into public.order_status_history(business_id,order_id,status,actor_id) values(c.business_id,c.order_id,'processing',null);
 insert into public.audit_events(business_id,actor_id,actor_name,action,resource,resource_id,order_id,metadata)
 values(c.business_id,null,'Paystack','confirmed_payment','orders',c.order_id,c.order_id,jsonb_build_object('mode',c.mode,'reference',c.reference,'kanti_fee_kobo',5000,'provider_fee_kobo',tx_fee));
 insert into public.notifications(business_id,message) values(c.business_id,case when c.mode='test' then 'Paystack test payment confirmed. No money moved.' else 'Paystack payment confirmed for ORD-'||o.number||'. Bank settlement follows Paystack’s schedule.' end);
 return true;
end $$;
revoke all on function public.reserve_paystack_checkout(uuid,text,text), public.complete_paystack_checkout(text,text,bigint,text,text,bigint) from public,anon,authenticated;
grant execute on function public.reserve_paystack_checkout(uuid,text,text), public.complete_paystack_checkout(text,text,bigint,text,text,bigint) to service_role;

-- Existing simulation and cancellation RPCs cannot overwrite provider-owned state.
create function public.guard_paystack_order() returns trigger language plpgsql set search_path='' as $$
begin
 if exists(select 1 from public.paystack_checkouts where order_id=old.id) then
  if new.total_kobo<>old.total_kobo or (new.status='cancelled' and old.status<>'cancelled') or
   (auth.uid() is not null and (new.payment_status<>old.payment_status or new.payment_simulated<>old.payment_simulated)) then raise exception 'Paystack checkout is locked; reconcile payment before changes'; end if;
 end if;
 return new;
end $$;
create trigger paystack_order_guard before update on public.orders for each row execute function public.guard_paystack_order();
-- Retain payment evidence; business deletion needs a separate financial retention process.
-- FK restrictions on paystack_checkouts prevent destructive deletion via existing RPCs.
revoke all on function public.guard_paystack_order() from public,anon,authenticated;
create or replace function public.business_analytics(bid uuid,days integer default 30,zone text default 'Africa/Lagos') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 last_day date; first_day date; start_at timestamptz; end_at timestamptz; previous_at timestamptz;
 summary jsonb; previous jsonb; trend jsonb; products jsonb; categories jsonb; statuses jsonb;
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 if days is null or days not in (7,30,90) or zone is null or zone not in ('Africa/Lagos','UTC') then raise exception 'Invalid period'; end if;
 last_day:=(now() at time zone zone)::date;
 first_day:=last_day-(days-1);
 start_at:=first_day::timestamp at time zone zone;
 end_at:=(last_day+1)::timestamp at time zone zone;
 previous_at:=(first_day-days)::timestamp at time zone zone;
 select jsonb_build_object(
  'order_count',count(*),
  'order_value',coalesce(sum(total_kobo) filter(where status<>'cancelled'),0),
  'average_order_value',coalesce(round(avg(total_kobo) filter(where status<>'cancelled')),0),
  'delivered_count',count(*) filter(where status='delivered'),
  'cancelled_count',count(*) filter(where status='cancelled'),
  'uncollected_value',coalesce(sum(total_kobo) filter(where status<>'cancelled' and (payment_status<>'paid' or payment_simulated)),0),
  'customers_ordering',count(distinct customer_id) filter(where status<>'cancelled')) into summary
 from public.orders where business_id=bid and created_at>=start_at and created_at<end_at;
 summary:=summary || (select jsonb_build_object(
  'revenue',coalesce(sum(amount_kobo) filter(where provider='paystack'),0),
  'simulated_payments',coalesce(sum(amount_kobo) filter(where provider in ('simulation','paystack_test')),0))
 from public.payment_requests where business_id=bid and status='paid' and paid_at>=start_at and paid_at<end_at);
 summary:=summary || jsonb_build_object(
  'expenses',(select coalesce(sum(amount_kobo),0) from public.expenses where business_id=bid and spent_on between first_day and last_day),
  'new_customers',(select count(*) from public.customers where business_id=bid and created_at>=start_at and created_at<end_at));
 select jsonb_build_object('order_count',count(*),'order_value',coalesce(sum(total_kobo) filter(where status<>'cancelled'),0)) into previous
 from public.orders where business_id=bid and created_at>=previous_at and created_at<start_at;
 previous:=previous || jsonb_build_object(
  'revenue',(select coalesce(sum(amount_kobo),0) from public.payment_requests where business_id=bid and status='paid' and provider='paystack' and paid_at>=previous_at and paid_at<start_at),
  'expenses',(select coalesce(sum(amount_kobo),0) from public.expenses where business_id=bid and spent_on>=first_day-days and spent_on<first_day));
 with calendar as (select first_day+i as day from generate_series(0,days-1) i),
 orders_daily as (select (created_at at time zone zone)::date as day,count(*) as orders,coalesce(sum(total_kobo) filter(where status<>'cancelled'),0) as order_value from public.orders where business_id=bid and created_at>=start_at and created_at<end_at group by 1)
 select jsonb_agg(jsonb_build_object('date',c.day,'orders',coalesce(o.orders,0),'order_value',coalesce(o.order_value,0)) order by c.day) into trend from calendar c left join orders_daily o using(day);
 select coalesce(jsonb_agg(to_jsonb(p)),'[]') into products from (
  select min(trim(i.description)) as name,sum(i.quantity) as quantity,sum(i.quantity*i.unit_price_kobo) as order_value
  from public.order_items i join public.orders o on o.id=i.order_id and o.business_id=i.business_id
  where o.business_id=bid and o.status<>'cancelled' and o.created_at>=start_at and o.created_at<end_at
  group by lower(trim(i.description)) order by sum(i.quantity) desc,lower(trim(i.description)) limit 5
 ) p;
 select coalesce(jsonb_agg(to_jsonb(c)),'[]') into categories from (
  select min(trim(category)) as name,sum(amount_kobo) as amount from public.expenses
  where business_id=bid and spent_on between first_day and last_day group by lower(trim(category)) order by sum(amount_kobo) desc,lower(trim(category)) limit 5
 ) c;
 select coalesce(jsonb_agg(to_jsonb(s)),'[]') into statuses from (
  select status,count(*) as count from public.orders where business_id=bid and created_at>=start_at and created_at<end_at group by status order by status
 ) s;
 return jsonb_build_object('days',days,'from',first_day,'to',last_day,'timezone',zone,'summary',summary,'previous',previous,'trend',trend,'products',products,'categories',categories,'statuses',statuses);
end $$;
create or replace function public.dashboard_stats(bid uuid,zone text default 'Africa/Lagos') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.is_member(bid) or zone not in ('Africa/Lagos','UTC') or zone is null then raise exception 'Unauthorized'; end if;
 select jsonb_build_object('revenue',coalesce(sum(amount_kobo) filter(where provider='paystack'),0),'paid_count',count(*) filter(where provider='paystack'),'simulated_total',coalesce(sum(amount_kobo) filter(where provider in ('simulation','paystack_test')),0)) into result
 from public.payment_requests where business_id=bid and status='paid' and paid_at>=date_trunc('day',now() at time zone zone) at time zone zone;
 return result||jsonb_build_object('order_count',(select count(*) from public.orders where business_id=bid and created_at>=date_trunc('day',now() at time zone zone) at time zone zone));
end $$;
commit;
