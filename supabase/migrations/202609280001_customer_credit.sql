begin;
-- Preserve existing payment evidence; each manual receipt is now its own payment.
alter table public.orders add column received_kobo bigint not null default 0 check(received_kobo>=0);
alter table public.orders add column credit_allowed boolean not null default false;
alter table public.orders add column payment_due_on date;
alter table public.orders drop constraint orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check check(payment_status in ('unpaid','partial','pending','paid','failed'));
alter table public.payment_requests drop constraint payment_requests_order_id_key;
create index payment_requests_order_idx on public.payment_requests(order_id);
create unique index payment_requests_online_order_idx on public.payment_requests(order_id) where provider not in ('cash','bank_transfer');
alter table public.payment_requests add column request_id uuid;
alter table public.payment_requests add column recorded_by text;
alter table public.payment_requests add column note text check(length(note)<=200);
create unique index payment_receipt_request_idx on public.payment_requests(business_id,request_id) where request_id is not null;
update public.orders o set received_kobo=coalesce((select sum(p.amount_kobo) from public.payment_requests p where p.order_id=o.id and p.status='paid' and p.provider in ('paystack','cash','bank_transfer')),0);
alter table public.orders add constraint received_within_total check(received_kobo<=total_kobo);
-- Derive receipts from the payment ledger, including verified online completions.
create function public.refresh_order_received() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.orders where id=new.order_id for update;
 update public.orders o set received_kobo=(select coalesce(sum(p.amount_kobo),0) from public.payment_requests p where p.order_id=o.id and p.status='paid' and p.provider in ('paystack','cash','bank_transfer')), revision=revision+1 where o.id=new.order_id;
 return new;
end $$;
create trigger order_received after insert or update of status on public.payment_requests for each row execute function public.refresh_order_received();
revoke all on function public.refresh_order_received() from public,anon,authenticated;

create or replace function public.confirm_manual_payment(bid uuid,payload jsonb) returns boolean language plpgsql security definer set search_path='' as $$
declare o public.orders; p public.payment_requests; pid uuid; method text:=payload->>'method'; display_name text; amount bigint; rid uuid:=(payload->>'request_id')::uuid;
begin
 select coalesce(name,'Team member') into display_name from public.business_members where business_id=bid and user_id=auth.uid() and role in ('owner','admin') for update;
 if not found then raise exception 'Only owners and admins can confirm receipt'; end if;
 if method is null or method not in ('bank_transfer','cash') or payload->>'confirmed' is distinct from 'true' or length(coalesce(payload->>'note',''))>200 then raise exception 'Confirm receipt of funds'; end if;
 if payload ? 'amount_kobo' and (jsonb_typeof(payload->'amount_kobo') is distinct from 'number' or payload->>'amount_kobo' !~ '^[0-9]+$') then raise exception 'Payment amount must be whole kobo'; end if;
 select * into o from public.orders where business_id=bid and id=(payload->>'id')::uuid for update;
 if not found then raise exception 'Order unavailable'; end if;
 if rid is not null then
  select * into p from public.payment_requests where business_id=bid and request_id=rid;
  if found then
   if p.order_id<>o.id or p.provider<>method or p.amount_kobo is distinct from (payload->>'amount_kobo')::bigint or coalesce(p.note,'')<>coalesce(payload->>'note','') then raise exception 'Payment reference reused'; end if;
   return false;
  end if;
 end if;
 if exists(select 1 from public.paystack_checkouts where order_id=o.id) or exists(select 1 from public.payment_requests where order_id=o.id and provider not in ('cash','bank_transfer')) then raise exception 'Existing online payment requires reconciliation'; end if;
 -- Legacy callers can still confirm a full payment, and safely retry it.
 if rid is null and not (payload ? 'amount_kobo') and o.payment_status='paid' and o.payment_method=method then return false; end if;
 if o.status='cancelled' or o.payment_status='paid' or o.payment_simulated or o.total_kobo is distinct from (payload->>'expected_total')::bigint or o.revision is distinct from (payload->>'expected_revision')::bigint then raise exception 'Order changed. Refresh before confirming'; end if;
 amount:=coalesce((payload->>'amount_kobo')::bigint,o.total_kobo-o.received_kobo);
 if amount<0 or amount>o.total_kobo-o.received_kobo or (amount=0 and o.total_kobo>0) or (payload ? 'amount_kobo' and rid is null) then raise exception 'Invalid payment amount or reference'; end if;
 insert into public.payment_requests(business_id,order_id,amount_kobo,provider,status,request_id,recorded_by,note) values(bid,o.id,amount,method,'paid',rid,display_name,coalesce(payload->>'note','')) returning id into pid;
 update public.orders set payment_status=case when received_kobo=total_kobo then 'paid' else 'partial' end,payment_simulated=false,payment_method=method,
 status=case when o.status='awaiting_payment' and received_kobo=total_kobo then 'processing' else o.status end,updated_at=now() where id=o.id;
 insert into public.payment_events(business_id,payment_request_id,event,simulated,actor_id) values(bid,pid,'manual_paid',false,auth.uid());
 if o.status='awaiting_payment' and o.received_kobo+amount=o.total_kobo then insert into public.order_status_history(business_id,order_id,status,actor_id) values(bid,o.id,'processing',auth.uid()); end if;
 insert into public.audit_events(business_id,actor_id,actor_name,action,resource,resource_id,order_id,metadata)
 values(bid,auth.uid(),display_name,'confirmed_manual_payment','orders',o.id,o.id,jsonb_build_object('method',method,'amount_kobo',amount,'note',coalesce(payload->>'note','')));
 insert into public.notifications(business_id,message) values(bid,'Payment received by '||replace(method,'_',' ')||' for ORD-'||o.number||', confirmed by '||display_name||'.');
 return true;
end $$;

create function public.set_order_credit(bid uuid,payload jsonb) returns void language plpgsql security definer set search_path='' as $$
declare o public.orders; display_name text;
begin
 select coalesce(name,'Team member') into display_name from public.business_members where business_id=bid and user_id=auth.uid() and role in ('owner','admin') for update;
 if not found then raise exception 'Only owners and admins can approve credit'; end if;
 select * into o from public.orders where business_id=bid and id=(payload->>'id')::uuid for update;
 if not found or o.status='cancelled' or o.payment_status='paid' or o.payment_simulated or o.revision is distinct from (payload->>'expected_revision')::bigint then raise exception 'Order changed. Refresh before approving credit'; end if;
 if exists(select 1 from public.payment_requests where order_id=o.id and provider not in ('cash','bank_transfer')) then raise exception 'Reconcile the existing checkout first'; end if;
 update public.orders set credit_allowed=true,payment_due_on=nullif(payload->>'due_on','')::date,status=case when status='awaiting_payment' then 'processing' else status end,revision=revision+1,updated_at=now() where id=o.id;
 if o.status='awaiting_payment' then insert into public.order_status_history(business_id,order_id,status,actor_id) values(bid,o.id,'processing',auth.uid()); end if;
 insert into public.audit_events(business_id,actor_id,actor_name,action,resource,resource_id,order_id,metadata) values(bid,auth.uid(),display_name,'approved_credit','orders',o.id,o.id,jsonb_build_object('due_on',payload->>'due_on'));
end $$;
revoke all on function public.set_order_credit(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.set_order_credit(uuid,jsonb) to authenticated;

-- Do not silently discard a deposit or an approved debt through cancellation.
create function public.guard_credit_cancellation() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='cancelled' and old.status<>'cancelled' and old.received_kobo<old.total_kobo and (old.received_kobo>0 or old.credit_allowed) then raise exception 'Outstanding credit or deposit requires settlement before cancellation'; end if;
 return new;
end $$;
create trigger credit_cancellation before update on public.orders for each row execute function public.guard_credit_cancellation();
revoke all on function public.guard_credit_cancellation() from public,anon,authenticated;

create or replace view public.customer_summaries with (security_invoker=true) as
 select c.*, (select count(*) from public.orders o where o.business_id=c.business_id and o.customer_id=c.id) as order_count,
 (select coalesce(sum(o.received_kobo),0) from public.orders o where o.business_id=c.business_id and o.customer_id=c.id) as total_spent_kobo,
 (select coalesce(sum(greatest(o.total_kobo-o.received_kobo,0)),0) from public.orders o where o.business_id=c.business_id and o.customer_id=c.id and o.status<>'cancelled' and not o.payment_simulated) as outstanding_kobo,
 (select coalesce(sum(greatest(o.total_kobo-o.received_kobo,0)),0) from public.orders o where o.business_id=c.business_id and o.customer_id=c.id and o.status<>'cancelled' and not o.payment_simulated and o.payment_due_on<(now() at time zone 'Africa/Lagos')::date) as overdue_kobo
 from public.customers c;
create or replace function public.public_payment_options(link_token uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('manual_available',not exists(select 1 from public.payment_requests where order_id=o.id and provider not in ('cash','bank_transfer')),
 'bank',case when not exists(select 1 from public.payment_requests where order_id=o.id and provider not in ('cash','bank_transfer')) then
 (select jsonb_build_object('bank_name',a.bank_name,'account_name',a.account_name,'account_number',a.account_number) from public.receiving_accounts a where a.business_id=o.business_id and a.enabled) else null end,
 'paystack_test',exists(select 1 from public.paystack_accounts where business_id=o.business_id and mode='test') and o.received_kobo=0,
 'paystack_live',exists(select 1 from public.paystack_accounts where business_id=o.business_id and mode='live'))
 from public.order_links l join public.orders o on o.id=l.order_id and o.business_id=l.business_id
 where l.token=link_token and l.expires_at>now() and o.status<>'cancelled' and o.payment_status<>'paid';
$$;
create or replace function public.public_checkout_quote(link_token uuid,payment_mode text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare o public.orders; c public.paystack_checkouts; policy text; quote jsonb;
begin
 if payment_mode is null or payment_mode not in ('test','live') then raise exception 'Invalid mode'; end if;
 select o2.* into o from public.order_links l join public.orders o2 on o2.id=l.order_id and o2.business_id=l.business_id where l.token=link_token and l.expires_at>now();
 if not found or o.status='cancelled' or o.payment_status='paid' then return null; end if;
 if payment_mode='test' and o.received_kobo>0 then return null; end if;
 select * into c from public.paystack_checkouts where order_id=o.id;
 if found then
  if c.mode<>payment_mode then return null; end if;
  quote:=public.calculate_payment_quote(c.order_amount_kobo,c.fee_policy)||jsonb_build_object('customer_fee_kobo',c.customer_fee_kobo,'amount_kobo',c.amount_kobo);
 else
  if exists(select 1 from public.payment_requests where order_id=o.id and provider not in ('cash','bank_transfer')) or not exists(select 1 from public.paystack_accounts where business_id=o.business_id and mode=payment_mode) then return null; end if;
  select fee_policy into policy from public.businesses where id=o.business_id;
  quote:=public.calculate_payment_quote(o.total_kobo-o.received_kobo,policy);
 end if;
 if (quote->>'merchant_net_kobo')::bigint<0 then return null; end if;
 return quote||jsonb_build_object('revision',o.revision,'mode',payment_mode);
end $$;
create or replace function public.reserve_paystack_checkout(link_token uuid,payer_email text,payment_mode text,accepted_quote jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.orders; a public.paystack_accounts; c public.paystack_checkouts; pid uuid; bid uuid; oid uuid; quote jsonb;
begin
 if payment_mode is null or payment_mode not in ('test','live') or payer_email is null or length(payer_email)>254 or payer_email not like '%@%' then raise exception 'Invalid checkout'; end if;
 select business_id,order_id into bid,oid from public.order_links where token=link_token and expires_at>now();
 if oid is null then raise exception 'Link expired'; end if;
 select * into o from public.orders where id=oid and business_id=bid for update;
 if o.status='cancelled' or o.payment_status='paid' then raise exception 'Order unavailable'; end if;
 -- Hold policy stable until reservation commits. Existing checkouts keep their snapshot.
 perform 1 from public.businesses where id=bid for share;
 quote:=public.public_checkout_quote(link_token,payment_mode);
 if quote is null or accepted_quote->>'accepted' is distinct from 'true' or
 accepted_quote->>'mode' is distinct from payment_mode or
 accepted_quote->>'amount_kobo' is distinct from quote->>'amount_kobo' or
 accepted_quote->>'customer_fee_kobo' is distinct from quote->>'customer_fee_kobo' or
 accepted_quote->>'order_amount_kobo' is distinct from quote->>'order_amount_kobo' or
 accepted_quote->>'fee_policy' is distinct from quote->>'fee_policy' or
 accepted_quote->>'revision' is distinct from quote->>'revision' then raise exception 'Quote changed. Review the latest total and accept it again'; end if;
 select * into c from public.paystack_checkouts where order_id=oid;
 if found then
  update public.paystack_checkouts set fee_accepted_at=coalesce(fee_accepted_at,now()) where id=c.id returning * into c;
  return to_jsonb(c);
 end if;
 select * into a from public.paystack_accounts where business_id=bid and mode=payment_mode;
 if not found then raise exception 'Merchant payment setup required'; end if;
 insert into public.payment_requests(business_id,order_id,amount_kobo,provider) values(bid,oid,o.total_kobo-o.received_kobo,case when payment_mode='live' then 'paystack' else 'paystack_test' end) returning id into pid;
 insert into public.paystack_checkouts(business_id,order_id,payment_request_id,reference,mode,subaccount_code,email,amount_kobo,order_amount_kobo,customer_fee_kobo,fee_policy,fee_accepted_at)
 values(bid,oid,pid,'kanti-'||gen_random_uuid()::text,payment_mode,a.subaccount_code,payer_email,(quote->>'amount_kobo')::bigint,o.total_kobo-o.received_kobo,(quote->>'customer_fee_kobo')::bigint,quote->>'fee_policy',now()) returning * into c;
 update public.orders set payment_status='pending',payment_simulated=(payment_mode='test'),updated_at=now() where id=oid;
 return to_jsonb(c);
end $$;
create or replace function public.complete_paystack_checkout(tx_reference text,tx_id text,tx_amount bigint,tx_currency text,tx_mode text,tx_fee bigint) returns boolean language plpgsql security definer set search_path='' as $$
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
 if o.status='cancelled' or o.total_kobo-o.received_kobo<>c.order_amount_kobo then raise exception 'Order requires review'; end if;
 update public.paystack_checkouts set status='paid',paid_at=now(),provider_id=tx_id,provider_fee_kobo=tx_fee where id=c.id;
 update public.payment_requests set status='paid' where id=c.payment_request_id;
 update public.orders set customer_payment_fee_kobo=c.customer_fee_kobo,payment_status='paid',payment_simulated=(c.mode='test'),payment_method=null,status=case when o.status='awaiting_payment' then 'processing' else o.status end,updated_at=now() where id=c.order_id;
 insert into public.payment_events(business_id,payment_request_id,event,simulated,actor_id)
 values(c.business_id,c.payment_request_id,case when c.mode='live' then 'paystack_paid' else 'paystack_test_paid' end,c.mode='test',null);
 if o.status='awaiting_payment' then insert into public.order_status_history(business_id,order_id,status,actor_id) values(c.business_id,c.order_id,'processing',null); end if;
 insert into public.audit_events(business_id,actor_id,actor_name,action,resource,resource_id,order_id,metadata)
 values(c.business_id,null,'Paystack','confirmed_payment','orders',c.order_id,c.order_id,jsonb_build_object('mode',c.mode,'reference',c.reference,'kanti_fee_kobo',5000,'provider_fee_kobo',tx_fee,'customer_fee_kobo',c.customer_fee_kobo,'fee_policy',c.fee_policy));
 insert into public.notifications(business_id,message) values(c.business_id,case when c.mode='test' then 'Paystack test payment confirmed. No money moved.' else 'Paystack payment confirmed for ORD-'||o.number||'. Bank settlement follows Paystack’s schedule.' end);
 return true;
end $$;
create or replace function public.public_order(link_token uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('number',o.number,'business_name',b.name,'status',o.status,'payment_status',o.payment_status,'simulated',o.payment_simulated,
 'received_kobo',o.received_kobo,'balance_kobo',greatest(o.total_kobo-o.received_kobo,0),'due_on',o.payment_due_on,'total_kobo',o.total_kobo,'delivery_fee_kobo',o.delivery_fee_kobo,'fulfilment',o.fulfilment,
 'items',(select jsonb_agg(jsonb_build_object('description',i.description,'quantity',i.quantity,'unit_price_kobo',i.unit_price_kobo)) from public.order_items i where i.order_id=o.id and i.business_id=o.business_id))
 from public.order_links l join public.orders o on o.id=l.order_id join public.businesses b on b.id=o.business_id
 where l.token=link_token and l.expires_at>now();
$$;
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
  'uncollected_value',coalesce(sum(greatest(total_kobo-received_kobo,0)) filter(where status<>'cancelled'),0),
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
commit;
