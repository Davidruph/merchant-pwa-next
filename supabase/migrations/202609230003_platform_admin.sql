begin;
create table public.platform_admins(user_id uuid primary key references auth.users on delete cascade,created_at timestamptz not null default now());
create table public.platform_admin_audit(id bigint generated always as identity primary key,actor_id uuid not null,action text not null,details jsonb not null default '{}',created_at timestamptz not null default now());
create table public.platform_payment_checks(reference text primary key references public.paystack_checkouts(reference),provider_status text not null,amount_matches boolean not null,refund_kobo bigint check(refund_kobo>=0),refund_count integer check(refund_count>=0),dispute_count integer check(dispute_count>=0),evidence_complete boolean not null default false,checked_at timestamptz not null default now());
alter table public.platform_admins enable row level security;
alter table public.platform_admin_audit enable row level security;
alter table public.platform_payment_checks enable row level security;
revoke all on public.platform_admins,public.platform_admin_audit,public.platform_payment_checks from public,anon,authenticated;
create function public.platform_admin_status() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('allowed',exists(select 1 from public.platform_admins where user_id=auth.uid()),'mfa',coalesce(auth.jwt()->>'aal'='aal2',false));
$$;
create function public.require_platform_admin() returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.platform_admins where user_id=auth.uid()) or coalesce(auth.jwt()->>'aal','')<>'aal2' then raise exception 'Platform admin with MFA required'; end if;
end $$;
create function public.platform_dashboard(tab text default 'businesses',term text default '',page_number integer default 1) returns jsonb language plpgsql security definer set search_path='' as $$
declare rows jsonb; total bigint; summary jsonb; pattern text;
begin
 perform public.require_platform_admin();
 if tab is null or tab not in ('businesses','payments','reconciliation','activity') or term is null or length(term)>100 or page_number is null or page_number not between 1 and 10000 then raise exception 'Invalid filters'; end if;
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
  select count(*) into total from public.platform_admin_audit where action ilike pattern or actor_id::text=term;
  select coalesce(jsonb_agg(to_jsonb(r)),'[]') into rows from (select * from public.platform_admin_audit where action ilike pattern or actor_id::text=term order by id desc limit 25 offset (page_number-1)*25) r;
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
 return jsonb_build_object('summary',summary,'rows',rows,'total',total);
end $$;
create function public.platform_checkout(tx_reference text) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 perform public.require_platform_admin();
 select jsonb_build_object('reference',reference,'mode',mode,'amount_kobo',amount_kobo,'status',status) into result from public.paystack_checkouts where reference=tx_reference;
 if result is null then raise exception 'Checkout not found'; end if;
 insert into public.platform_admin_audit(actor_id,action,details) values(auth.uid(),'inspect_payment',jsonb_build_object('reference',tx_reference));
 return result;
end $$;
create function public.save_platform_payment_check(actor uuid,tx_reference text,observation jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.platform_admins where user_id=actor) then raise exception 'Admin access revoked'; end if;
 if length(observation->>'provider_status')>60 or jsonb_typeof(observation->'amount_matches') is distinct from 'boolean' then raise exception 'Invalid observation'; end if;
 insert into public.platform_payment_checks(reference,provider_status,amount_matches,refund_kobo,refund_count,dispute_count,evidence_complete)
 values(tx_reference,observation->>'provider_status',(observation->>'amount_matches')::boolean,(observation->>'refund_kobo')::bigint,(observation->>'refund_count')::integer,(observation->>'dispute_count')::integer,observation->>'refund_kobo' is not null and observation->>'dispute_count' is not null)
 on conflict(reference) do update set provider_status=excluded.provider_status,amount_matches=excluded.amount_matches,refund_kobo=coalesce(excluded.refund_kobo,platform_payment_checks.refund_kobo),refund_count=coalesce(excluded.refund_count,platform_payment_checks.refund_count),dispute_count=coalesce(excluded.dispute_count,platform_payment_checks.dispute_count),evidence_complete=excluded.evidence_complete,checked_at=now();
 insert into public.platform_admin_audit(actor_id,action,details) values(actor,'checked_provider',jsonb_build_object('reference',tx_reference)||observation);
end $$;
revoke all on function public.platform_admin_status(),public.require_platform_admin(),public.platform_dashboard(text,text,integer),public.platform_checkout(text),public.save_platform_payment_check(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.platform_admin_status(),public.platform_dashboard(text,text,integer),public.platform_checkout(text) to authenticated;
grant execute on function public.save_platform_payment_check(uuid,text,jsonb) to service_role;
commit;
