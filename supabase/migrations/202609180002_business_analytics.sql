begin;
alter table public.payment_requests add column paid_at timestamptz;
update public.payment_requests p set paid_at=(select min(e.created_at) from public.payment_events e where e.payment_request_id=p.id and e.event='simulated_paid') where p.status='paid';
create function public.stamp_payment_completion() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='paid' and (tg_op='INSERT' or old.status is distinct from 'paid') then new.paid_at=now(); end if;
 return new;
end $$;
revoke all on function public.stamp_payment_completion() from public,anon,authenticated;
create trigger payment_completion before insert or update of status on public.payment_requests for each row execute function public.stamp_payment_completion();
create index payments_business_paid_idx on public.payment_requests(business_id,paid_at) where status='paid';

create function public.business_analytics(bid uuid,days integer default 30,zone text default 'Africa/Lagos') returns jsonb language plpgsql stable security definer set search_path='' as $$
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
  'revenue',coalesce(sum(amount_kobo) filter(where provider<>'simulation'),0),
  'simulated_payments',coalesce(sum(amount_kobo) filter(where provider='simulation'),0))
 from public.payment_requests where business_id=bid and status='paid' and paid_at>=start_at and paid_at<end_at);
 summary:=summary || jsonb_build_object(
  'expenses',(select coalesce(sum(amount_kobo),0) from public.expenses where business_id=bid and spent_on between first_day and last_day),
  'new_customers',(select count(*) from public.customers where business_id=bid and created_at>=start_at and created_at<end_at));
 select jsonb_build_object('order_count',count(*),'order_value',coalesce(sum(total_kobo) filter(where status<>'cancelled'),0)) into previous
 from public.orders where business_id=bid and created_at>=previous_at and created_at<start_at;
 previous:=previous || jsonb_build_object(
  'revenue',(select coalesce(sum(amount_kobo),0) from public.payment_requests where business_id=bid and status='paid' and provider<>'simulation' and paid_at>=previous_at and paid_at<start_at),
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
revoke all on function public.business_analytics(uuid,integer,text) from public,anon;
grant execute on function public.business_analytics(uuid,integer,text) to authenticated;
commit;
