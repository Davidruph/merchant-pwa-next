begin;
drop function public.platform_dashboard(text,text,integer);
create function public.platform_dashboard(tab text default 'businesses',term text default '',page_number integer default 1,snapshot_id bigint default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare rows jsonb; total bigint; summary jsonb; pattern text; activity_snapshot bigint;
begin
 perform public.require_platform_admin();
 if tab is null or tab not in ('businesses','payments','reconciliation','activity') or term is null or length(term)>100 or page_number is null or page_number not between 1 and 10000 then raise exception 'Invalid filters'; end if;
 if snapshot_id is not null and snapshot_id<0 then raise exception 'Invalid snapshot'; end if;
 if tab='activity' then select least(coalesce(snapshot_id,coalesce(max(id),0)),coalesce(max(id),0)) into activity_snapshot from public.platform_admin_audit; end if;
 pattern:='%'||replace(replace(replace(trim(term),'\','\\'),'%','\%'),'_','\_')||'%';
 insert into public.platform_admin_audit(actor_id,action,details) values(auth.uid(),'view_dashboard',jsonb_build_object('tab',tab,'term',term,'page',page_number));
 select jsonb_build_object('businesses',(select count(*) from public.businesses),'users_without_business',(select count(*) from auth.users u where not exists(select 1 from public.business_members m where m.user_id=u.id)),
 'live_paid',count(*) filter(where c.mode='live' and c.status='paid'),
 'gross_kanti_fees',coalesce(sum(c.kanti_fee_kobo) filter(where c.mode='live' and c.status='paid'),0),
 'stale_pending',count(*) filter(where c.status='pending' and c.created_at<now()-interval '15 minutes'),
 'refund_kobo',coalesce(sum(x.refund_kobo) filter(where c.mode='live'),0),
 'refund_or_dispute_fees',coalesce(sum(c.kanti_fee_kobo) filter(where c.mode='live' and c.status='paid' and (x.refund_count>0 or x.dispute_count>0)),0),
 'unchecked_live',count(*) filter(where c.mode='live' and (x.reference is null or not x.evidence_complete))) into summary
 from public.paystack_checkouts c left join public.platform_payment_checks x on x.reference=c.reference;
 if tab='businesses' then
  select count(*) into total from public.businesses b where b.name ilike pattern or b.id::text=term or b.owner_id::text=term;
  select coalesce(jsonb_agg(to_jsonb(r)),'[]') into rows from (
   select b.id,b.name,b.owner_id,b.created_at,b.fee_policy,
    (select count(*) from public.business_members where business_id=b.id) as members,
    (select count(*) from public.orders where business_id=b.id) as orders,
    exists(select 1 from public.paystack_accounts where business_id=b.id and mode='live') as live_ready,
    exists(select 1 from public.receiving_accounts where business_id=b.id and enabled) as direct_ready
   from public.businesses b where b.name ilike pattern or b.id::text=term or b.owner_id::text=term order by b.created_at desc,b.id limit 25 offset (page_number-1)*25
  ) r;
 elsif tab='activity' then
  select count(*) into total from public.platform_admin_audit where id<=activity_snapshot and (action ilike pattern or actor_id::text=term);
  select coalesce(jsonb_agg(to_jsonb(r)),'[]') into rows from (select * from public.platform_admin_audit where id<=activity_snapshot and (action ilike pattern or actor_id::text=term) order by id desc limit 10 offset (page_number-1)*10) r;
 else
  select count(*) into total from public.payment_requests p join public.businesses b on b.id=p.business_id join public.orders o on o.id=p.order_id left join public.paystack_checkouts c on c.payment_request_id=p.id left join public.platform_payment_checks x on x.reference=c.reference
  where (b.name ilike pattern or b.id::text=term or o.id::text=term or c.reference=term or 'ORD-'||lpad(o.number::text,4,'0')=upper(term)) and
  (tab='payments' or (c.status='pending' and c.created_at<now()-interval '15 minutes') or (x.provider_status='success' and c.status<>'paid') or x.amount_matches=false or x.refund_count>0 or x.dispute_count>0);
  select coalesce(jsonb_agg(to_jsonb(r)),'[]') into rows from (
   select p.id,b.name as business,b.id as business_id,o.id as order_id,o.number as order_number,p.provider,p.status,p.amount_kobo as order_amount,p.created_at,c.reference,c.mode,c.amount_kobo as charged_amount,c.kanti_fee_kobo,c.provider_fee_kobo,c.customer_fee_kobo,x.provider_status,x.amount_matches,x.refund_kobo,x.refund_count,x.dispute_count,x.evidence_complete,x.checked_at
   from public.payment_requests p join public.businesses b on b.id=p.business_id join public.orders o on o.id=p.order_id left join public.paystack_checkouts c on c.payment_request_id=p.id left join public.platform_payment_checks x on x.reference=c.reference
   where (b.name ilike pattern or b.id::text=term or o.id::text=term or c.reference=term or 'ORD-'||lpad(o.number::text,4,'0')=upper(term)) and
   (tab='payments' or (c.status='pending' and c.created_at<now()-interval '15 minutes') or (x.provider_status='success' and c.status<>'paid') or x.amount_matches=false or x.refund_count>0 or x.dispute_count>0)
   order by p.created_at desc,p.id limit 25 offset (page_number-1)*25
  ) r;
 end if;
 return jsonb_build_object('summary',summary,'rows',rows,'total',total,'snapshot',activity_snapshot::text);
end $$;
revoke all on function public.platform_dashboard(text,text,integer,bigint) from public,anon,authenticated;
grant execute on function public.platform_dashboard(text,text,integer,bigint) to authenticated;
commit;
