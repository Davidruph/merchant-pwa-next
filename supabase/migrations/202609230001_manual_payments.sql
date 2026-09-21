begin;
create table public.receiving_accounts (
 business_id uuid primary key references public.businesses on delete cascade,
 bank_name text not null check(length(trim(bank_name)) between 2 and 120),
 account_name text not null check(length(trim(account_name)) between 2 and 120),
 account_number text not null check(account_number ~ '^[0-9]{10}$'),
 enabled boolean not null default true
);
alter table public.receiving_accounts enable row level security;
revoke all on public.receiving_accounts from public,anon,authenticated;
grant select on public.receiving_accounts to authenticated;
create policy owner_read on public.receiving_accounts for select to authenticated using(exists(select 1 from public.business_members where business_id=receiving_accounts.business_id and user_id=auth.uid() and role='owner'));
create function public.save_receiving_account(bid uuid,payload jsonb) returns void language plpgsql security definer set search_path='' as $$
declare display_name text;
begin
 select coalesce(name,'Business owner') into display_name from public.business_members where business_id=bid and user_id=auth.uid() and role='owner' for update;
 if not found then raise exception 'Only the owner can change receiving accounts'; end if;
 if jsonb_typeof(payload->'enabled') is distinct from 'boolean' then raise exception 'Invalid settings'; end if;
 insert into public.receiving_accounts(business_id,bank_name,account_name,account_number,enabled)
 values(bid,trim(payload->>'bank_name'),trim(payload->>'account_name'),payload->>'account_number',(payload->>'enabled')::boolean)
 on conflict(business_id) do update set bank_name=excluded.bank_name,account_name=excluded.account_name,account_number=excluded.account_number,enabled=excluded.enabled;
 insert into public.audit_events(business_id,actor_id,actor_name,action,resource,resource_id,metadata)
 values(bid,auth.uid(),display_name,'updated_receiving_account','businesses',bid,jsonb_build_object('account_last_four',right(payload->>'account_number',4),'enabled',payload->'enabled'));
end $$;
alter table public.orders add column payment_method text check(payment_method in ('bank_transfer','cash'));
alter table public.payment_requests drop constraint payment_requests_provider_check;
alter table public.payment_requests add constraint payment_requests_provider_check check(provider in ('simulation','paystack_test','paystack','bank_transfer','cash'));
alter table public.payment_events drop constraint payment_events_event_check;
alter table public.payment_events drop constraint payment_event_mode;
alter table public.payment_events add constraint payment_events_event_check check(event in ('requested','simulated_paid','simulated_failed','paystack_paid','paystack_test_paid','manual_paid'));
alter table public.payment_events add constraint payment_event_mode check(simulated = (event not in ('paystack_paid','manual_paid')));
create function public.confirm_manual_payment(bid uuid,payload jsonb) returns boolean language plpgsql security definer set search_path='' as $$
declare o public.orders; pid uuid; method text:=payload->>'method'; display_name text;
begin
 select coalesce(name,'Team member') into display_name from public.business_members where business_id=bid and user_id=auth.uid() and role in ('owner','admin') for update;
 if not found then raise exception 'Only owners and admins can confirm receipt'; end if;
 if method is null or method not in ('bank_transfer','cash') or payload->>'confirmed' is distinct from 'true' or length(coalesce(payload->>'note',''))>200 then raise exception 'Confirm receipt of funds'; end if;
 select * into o from public.orders where business_id=bid and id=(payload->>'id')::uuid for update;
 if not found then raise exception 'Order unavailable'; end if;
 if exists(select 1 from public.paystack_checkouts where order_id=o.id) then raise exception 'Online checkout exists. Reconcile it before accepting another payment'; end if;
 if o.payment_status='paid' and o.payment_method=method then return false; end if;
 if o.status<>'awaiting_payment' or o.payment_status='paid' or o.total_kobo is distinct from (payload->>'expected_total')::bigint or o.revision is distinct from (payload->>'expected_revision')::bigint then raise exception 'Order changed. Refresh before confirming'; end if;
 if exists(select 1 from public.payment_requests where order_id=o.id) then raise exception 'Existing payment requires review'; end if;
 insert into public.payment_requests(business_id,order_id,amount_kobo,provider,status) values(bid,o.id,o.total_kobo,method,'paid') returning id into pid;
 update public.orders set payment_status='paid',payment_simulated=false,payment_method=method,status='processing',updated_at=now() where id=o.id;
 insert into public.payment_events(business_id,payment_request_id,event,simulated,actor_id) values(bid,pid,'manual_paid',false,auth.uid());
 insert into public.order_status_history(business_id,order_id,status,actor_id) values(bid,o.id,'processing',auth.uid());
 insert into public.audit_events(business_id,actor_id,actor_name,action,resource,resource_id,order_id,metadata)
 values(bid,auth.uid(),display_name,'confirmed_manual_payment','orders',o.id,o.id,jsonb_build_object('method',method,'amount_kobo',o.total_kobo,'kanti_fee_kobo',0,'note',coalesce(payload->>'note','')));
 insert into public.notifications(business_id,message) values(bid,'Payment received by '||replace(method,'_',' ')||' for ORD-'||o.number||', confirmed by '||display_name||'.');
 return true;
end $$;
-- Public bank details are explicitly published by the owner and only available
-- through an unexpired bearer link for an unpaid, unlocked order.
create function public.public_payment_options(link_token uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('manual_available',not exists(select 1 from public.payment_requests where order_id=o.id),
 'bank',case when not exists(select 1 from public.payment_requests where order_id=o.id) then
 (select jsonb_build_object('bank_name',a.bank_name,'account_name',a.account_name,'account_number',a.account_number) from public.receiving_accounts a where a.business_id=o.business_id and a.enabled) else null end,
 'paystack_test',exists(select 1 from public.paystack_accounts where business_id=o.business_id and mode='test'),
 'paystack_live',exists(select 1 from public.paystack_accounts where business_id=o.business_id and mode='live'))
 from public.order_links l join public.orders o on o.id=l.order_id and o.business_id=l.business_id
 where l.token=link_token and l.expires_at>now() and o.status='awaiting_payment' and o.payment_status<>'paid';
$$;
revoke all on function public.save_receiving_account(uuid,jsonb),public.confirm_manual_payment(uuid,jsonb),public.public_payment_options(uuid) from public,anon,authenticated;
grant execute on function public.save_receiving_account(uuid,jsonb),public.confirm_manual_payment(uuid,jsonb) to authenticated;
grant execute on function public.public_payment_options(uuid) to anon,authenticated;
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
  'revenue',coalesce(sum(amount_kobo) filter(where provider in ('paystack','bank_transfer','cash')),0),
  'simulated_payments',coalesce(sum(amount_kobo) filter(where provider in ('simulation','paystack_test')),0))
 from public.payment_requests where business_id=bid and status='paid' and paid_at>=start_at and paid_at<end_at);
 summary:=summary || jsonb_build_object(
  'expenses',(select coalesce(sum(amount_kobo),0) from public.expenses where business_id=bid and spent_on between first_day and last_day),
  'new_customers',(select count(*) from public.customers where business_id=bid and created_at>=start_at and created_at<end_at));
 select jsonb_build_object('order_count',count(*),'order_value',coalesce(sum(total_kobo) filter(where status<>'cancelled'),0)) into previous
 from public.orders where business_id=bid and created_at>=previous_at and created_at<start_at;
 previous:=previous || jsonb_build_object(
  'revenue',(select coalesce(sum(amount_kobo),0) from public.payment_requests where business_id=bid and status='paid' and provider in ('paystack','bank_transfer','cash') and paid_at>=previous_at and paid_at<start_at),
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
 select jsonb_build_object('revenue',coalesce(sum(amount_kobo) filter(where provider in ('paystack','bank_transfer','cash')),0),'paid_count',count(*) filter(where provider in ('paystack','bank_transfer','cash')),'simulated_total',coalesce(sum(amount_kobo) filter(where provider in ('simulation','paystack_test')),0)) into result
 from public.payment_requests where business_id=bid and status='paid' and paid_at>=date_trunc('day',now() at time zone zone) at time zone zone;
 return result||jsonb_build_object('order_count',(select count(*) from public.orders where business_id=bid and created_at>=date_trunc('day',now() at time zone zone) at time zone zone));
end $$;
commit;
