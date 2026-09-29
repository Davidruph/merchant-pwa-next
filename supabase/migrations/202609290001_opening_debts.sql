begin;
alter table public.orders add column opening_debt boolean not null default false;
-- Existing debt is an opening balance, not a new sale or a payment received today.
create function public.create_opening_debt(bid uuid,payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare oid uuid; cid uuid; rid uuid:=(payload->>'request_id')::uuid; amount bigint; debt_description text:=trim(payload->>'description'); due date; previous public.orders;
begin
 if not public.is_manager(bid) then raise exception 'Only owners and admins can add debts'; end if;
 if rid is null or jsonb_typeof(payload->'amount_kobo') is distinct from 'number' or payload->>'amount_kobo' !~ '^[0-9]+$' then raise exception 'Invalid debt amount'; end if;
 amount:=(payload->>'amount_kobo')::bigint;
 if amount not between 1 and 2000000000 or debt_description is null or length(debt_description) not between 2 and 240 then raise exception 'Enter a description and the amount still owed'; end if;
 due:=nullif(payload->>'due_on','')::date;
 perform pg_advisory_xact_lock(hashtextextended(bid::text || rid::text,0));
 select * into previous from public.orders where business_id=bid and request_id=rid;
 if found then
  if not previous.opening_debt or previous.total_kobo<>amount or previous.payment_due_on is distinct from due or
   ((payload->>'customer_id') is not null and previous.customer_id<>(payload->>'customer_id')::uuid) or
   ((payload->>'customer_id') is null and not exists(select 1 from public.customers c where c.id=previous.customer_id and c.name=trim(payload->'customer'->>'name') and c.phone=trim(payload->'customer'->>'phone'))) or
   not exists(select 1 from public.order_items i where i.order_id=previous.id and i.description=debt_description) then raise exception 'Request reference reused'; end if;
  return previous.id;
 end if;
 cid:=(payload->>'customer_id')::uuid;
 if cid is null then cid:=public.save_customer(bid,payload->'customer'); end if;
 insert into public.orders(business_id,customer_id,request_id,status,subtotal_kobo,delivery_fee_kobo,fulfilment,opening_debt,credit_allowed,payment_due_on)
 values(bid,cid,rid,'delivered',amount,0,'pickup',true,true,due) returning id into oid;
 insert into public.order_items(business_id,order_id,description,quantity,unit_price_kobo) values(bid,oid,debt_description,1,amount);
 insert into public.order_status_history(business_id,order_id,status,actor_id) values(bid,oid,'delivered',auth.uid());
 insert into public.audit_events(business_id,actor_id,actor_name,action,resource,resource_id,order_id,metadata)
 values(bid,auth.uid(),coalesce((select name from public.business_members where business_id=bid and user_id=auth.uid()),'Team member'),'added_opening_debt','orders',oid,oid,jsonb_build_object('amount_kobo',amount,'due_on',due));
 return oid;
end $$;
revoke all on function public.create_opening_debt(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.create_opening_debt(uuid,jsonb) to authenticated;
create function public.debt_summary(bid uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_member(bid) then raise exception 'Unauthorized'; end if;
 return (select jsonb_build_object('outstanding',coalesce(sum(total_kobo-received_kobo),0),'overdue',coalesce(sum(total_kobo-received_kobo) filter(where payment_due_on<(now() at time zone 'Africa/Lagos')::date),0),'customers',count(distinct customer_id)) from public.orders where business_id=bid and status<>'cancelled' and not payment_simulated and received_kobo<total_kobo);
end $$;
revoke all on function public.debt_summary(uuid) from public,anon,authenticated;
grant execute on function public.debt_summary(uuid) to authenticated;
create or replace function public.dashboard_stats(bid uuid,zone text default 'Africa/Lagos') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.is_member(bid) or zone not in ('Africa/Lagos','UTC') or zone is null then raise exception 'Unauthorized'; end if;
 select jsonb_build_object('revenue',coalesce(sum(amount_kobo) filter(where provider in ('paystack','bank_transfer','cash')),0),'paid_count',count(*) filter(where provider in ('paystack','bank_transfer','cash')),'simulated_total',coalesce(sum(amount_kobo) filter(where provider in ('simulation','paystack_test')),0)) into result
 from public.payment_requests where business_id=bid and status='paid' and paid_at>=date_trunc('day',now() at time zone zone) at time zone zone;
 return result||jsonb_build_object('order_count',(select count(*) from public.orders where business_id=bid and not opening_debt and created_at>=date_trunc('day',now() at time zone zone) at time zone zone));
end $$;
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
 from public.orders where business_id=bid and not opening_debt and created_at>=start_at and created_at<end_at;
 summary:=summary || (select jsonb_build_object(
  'revenue',coalesce(sum(amount_kobo) filter(where provider in ('paystack','bank_transfer','cash')),0),
  'simulated_payments',coalesce(sum(amount_kobo) filter(where provider in ('simulation','paystack_test')),0))
 from public.payment_requests where business_id=bid and status='paid' and paid_at>=start_at and paid_at<end_at);
 summary:=summary || jsonb_build_object(
  'expenses',(select coalesce(sum(amount_kobo),0) from public.expenses where business_id=bid and spent_on between first_day and last_day),
  'new_customers',(select count(*) from public.customers where business_id=bid and created_at>=start_at and created_at<end_at));
 select jsonb_build_object('order_count',count(*),'order_value',coalesce(sum(total_kobo) filter(where status<>'cancelled'),0)) into previous
 from public.orders where business_id=bid and not opening_debt and created_at>=previous_at and created_at<start_at;
 previous:=previous || jsonb_build_object(
  'revenue',(select coalesce(sum(amount_kobo),0) from public.payment_requests where business_id=bid and status='paid' and provider in ('paystack','bank_transfer','cash') and paid_at>=previous_at and paid_at<start_at),
  'expenses',(select coalesce(sum(amount_kobo),0) from public.expenses where business_id=bid and spent_on>=first_day-days and spent_on<first_day));
 with calendar as (select first_day+i as day from generate_series(0,days-1) i),
 orders_daily as (select (created_at at time zone zone)::date as day,count(*) as orders,coalesce(sum(total_kobo) filter(where status<>'cancelled'),0) as order_value from public.orders where business_id=bid and not opening_debt and created_at>=start_at and created_at<end_at group by 1)
 select jsonb_agg(jsonb_build_object('date',c.day,'orders',coalesce(o.orders,0),'order_value',coalesce(o.order_value,0)) order by c.day) into trend from calendar c left join orders_daily o using(day);
 select coalesce(jsonb_agg(to_jsonb(p)),'[]') into products from (
  select min(trim(i.description)) as name,sum(i.quantity) as quantity,sum(i.quantity*i.unit_price_kobo) as order_value
  from public.order_items i join public.orders o on o.id=i.order_id and o.business_id=i.business_id
  where o.business_id=bid and not o.opening_debt and o.status<>'cancelled' and o.created_at>=start_at and o.created_at<end_at
  group by lower(trim(i.description)) order by sum(i.quantity) desc,lower(trim(i.description)) limit 5
 ) p;
 select coalesce(jsonb_agg(to_jsonb(c)),'[]') into categories from (
  select min(trim(category)) as name,sum(amount_kobo) as amount from public.expenses
  where business_id=bid and spent_on between first_day and last_day group by lower(trim(category)) order by sum(amount_kobo) desc,lower(trim(category)) limit 5
 ) c;
 select coalesce(jsonb_agg(to_jsonb(s)),'[]') into statuses from (
  select status,count(*) as count from public.orders where business_id=bid and not opening_debt and created_at>=start_at and created_at<end_at group by status order by status
 ) s;
 return jsonb_build_object('days',days,'from',first_day,'to',last_day,'timezone',zone,'summary',summary,'previous',previous,'trend',trend,'products',products,'categories',categories,'statuses',statuses);
end $$;
create or replace function public.public_order(link_token uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('number',o.number,'business_name',b.name,'status',o.status,'payment_status',o.payment_status,'simulated',o.payment_simulated,
 'opening_debt',o.opening_debt,'received_kobo',o.received_kobo,'balance_kobo',greatest(o.total_kobo-o.received_kobo,0),'due_on',o.payment_due_on,'total_kobo',o.total_kobo,'delivery_fee_kobo',o.delivery_fee_kobo,'fulfilment',o.fulfilment,
 'items',(select jsonb_agg(jsonb_build_object('description',i.description,'quantity',i.quantity,'unit_price_kobo',i.unit_price_kobo)) from public.order_items i where i.order_id=o.id and i.business_id=o.business_id))
 from public.order_links l join public.orders o on o.id=l.order_id join public.businesses b on b.id=o.business_id
 where l.token=link_token and l.expires_at>now();
$$;
create or replace view public.customer_summaries with (security_invoker=true) as
 select c.*, (select count(*) from public.orders o where not o.opening_debt and o.business_id=c.business_id and o.customer_id=c.id) as order_count,
 (select coalesce(sum(o.received_kobo),0) from public.orders o where o.business_id=c.business_id and o.customer_id=c.id) as total_spent_kobo,
 (select coalesce(sum(greatest(o.total_kobo-o.received_kobo,0)),0) from public.orders o where o.business_id=c.business_id and o.customer_id=c.id and o.status<>'cancelled' and not o.payment_simulated) as outstanding_kobo,
 (select coalesce(sum(greatest(o.total_kobo-o.received_kobo,0)),0) from public.orders o where o.business_id=c.business_id and o.customer_id=c.id and o.status<>'cancelled' and not o.payment_simulated and o.payment_due_on<(now() at time zone 'Africa/Lagos')::date) as overdue_kobo
 from public.customers c;
commit;
