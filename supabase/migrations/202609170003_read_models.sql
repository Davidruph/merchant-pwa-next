begin;
create view public.customer_summaries with (security_invoker=true) as
 select c.*, (select count(*) from public.orders o where o.business_id=c.business_id and o.customer_id=c.id) as order_count,
 (select coalesce(sum(o.total_kobo),0) from public.orders o where o.business_id=c.business_id and o.customer_id=c.id and o.payment_status='paid' and not o.payment_simulated) as total_spent_kobo
 from public.customers c;
grant select on public.customer_summaries to authenticated;
create function public.dashboard_stats(bid uuid, zone text default 'Africa/Lagos') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if zone is null or zone not in ('Africa/Lagos','UTC') then raise exception 'Invalid timezone'; end if;
 if not public.is_member(bid) then raise exception 'Unauthorized'; end if;
 select jsonb_build_object('revenue',coalesce(sum(p.amount_kobo) filter(where p.provider<>'simulation'),0),
 'paid_count',count(*) filter(where p.provider<>'simulation'),
 'simulated_total',coalesce(sum(p.amount_kobo) filter(where p.provider='simulation'),0)) into result
 from public.payment_requests p join public.payment_events e on e.payment_request_id=p.id
 where p.business_id=bid and e.event='simulated_paid' and e.created_at>=date_trunc('day',now() at time zone zone) at time zone zone;
 return result || jsonb_build_object('order_count',(select count(*) from public.orders where business_id=bid and created_at>=date_trunc('day',now() at time zone zone) at time zone zone));
end $$;
revoke all on function public.dashboard_stats(uuid,text) from public,anon;
grant execute on function public.dashboard_stats(uuid,text) to authenticated;
commit;
