begin;
-- Retire the callable legacy flow; retain financial history and prior migrations.
drop function public.simulate_payment(uuid,uuid,text);
alter table public.payment_requests alter column provider drop default;
-- Do not destroy stored numbers during an upgrade. The retired table is inaccessible
-- to app roles and has no active write path; only the verified Paystack account is used.
revoke all on public.business_bank_accounts from public,anon,authenticated,service_role;

create or replace function public.complete_onboarding(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare bid uuid;
begin
 if auth.uid() is null then raise exception 'Unauthorized'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 select business_id into bid from public.business_members where user_id=auth.uid() order by created_at limit 1;
 if bid is not null then return bid; end if;
 insert into public.businesses(owner_id,name,phone,sells) values(auth.uid(),trim(payload->>'name'),trim(payload->>'phone'),trim(payload->>'sells')) returning id into bid;
 insert into public.business_members(business_id,user_id,role,name) values(bid,auth.uid(),'owner',coalesce(nullif(trim(payload->>'member_name'),''),(select left(email,120) from auth.users where id=auth.uid())));
 insert into public.profiles(id) values(auth.uid()) on conflict do nothing;
 update public.profiles set onboarding_draft='{}',updated_at=now() where id=auth.uid();
 return bid;
end $$;
create or replace function public.save_business(bid uuid,payload jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 update public.businesses set name=trim(payload->>'name'),phone=trim(payload->>'phone'),sells=trim(payload->>'sells'),updated_at=now() where id=bid;
end $$;
-- Do not retain arbitrary payload fields in onboarding drafts.
create or replace function public.save_profile(payload jsonb,preferences boolean default false) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Unauthorized'; end if;
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>4096 then raise exception 'Invalid profile'; end if;
 insert into public.profiles(id) values(auth.uid()) on conflict do nothing;
 if preferences then
  if payload->>'timezone' is null or payload->>'timezone' not in ('Africa/Lagos','UTC') or jsonb_typeof(payload->'notifications') is distinct from 'boolean' or jsonb_typeof(payload->'payment_alerts') is distinct from 'boolean' or jsonb_typeof(payload->'order_updates') is distinct from 'boolean' then raise exception 'Invalid preferences'; end if;
  update public.profiles set preferences=jsonb_build_object('timezone',payload->'timezone','notifications',payload->'notifications','payment_alerts',payload->'payment_alerts','order_updates',payload->'order_updates'),updated_at=now() where id=auth.uid();
 else
  update public.profiles set onboarding_draft=jsonb_strip_nulls(jsonb_build_object('name',payload->'name','phone',payload->'phone','sells',payload->'sells')),updated_at=now() where id=auth.uid();
 end if;
end $$;
update public.profiles set onboarding_draft=onboarding_draft-'account_number' where onboarding_draft ? 'account_number';

-- Only owners can read or change payment destinations.
drop policy manager_read on public.paystack_accounts;
create policy owner_read on public.paystack_accounts for select to authenticated using(exists(select 1 from public.business_members where business_id=paystack_accounts.business_id and user_id=auth.uid() and role='owner'));

-- Shared database-backed limits continue to work across serverless instances.
create table public.payment_rate_limits (
 bucket text primary key check(length(bucket)=64), started_at timestamptz not null, hits integer not null
);
alter table public.payment_rate_limits enable row level security;
revoke all on public.payment_rate_limits from public,anon,authenticated,service_role;
create function public.take_payment_rate_limit(bucket_key text,maximum integer,window_seconds integer) returns boolean language plpgsql security definer set search_path='' as $$
declare result integer;
begin
 if length(bucket_key)<>64 or maximum not between 1 and 100 or window_seconds not between 1 and 3600 then raise exception 'Invalid rate limit'; end if;
 delete from public.payment_rate_limits where started_at<now()-interval '2 hours';
 insert into public.payment_rate_limits(bucket,started_at,hits) values(bucket_key,now(),1)
 on conflict(bucket) do update set hits=case when payment_rate_limits.started_at<now()-make_interval(secs=>window_seconds) then 1 else payment_rate_limits.hits+1 end,
 started_at=case when payment_rate_limits.started_at<now()-make_interval(secs=>window_seconds) then now() else payment_rate_limits.started_at end
 returning hits into result;
 return result<=maximum;
end $$;
revoke all on function public.take_payment_rate_limit(text,integer,integer) from public,anon,authenticated;
grant execute on function public.take_payment_rate_limit(text,integer,integer) to service_role;
create function public.save_paystack_account(bid uuid,actor uuid,payment_mode text,account jsonb) returns void language plpgsql security definer set search_path='' as $$
declare display_name text;
begin
 select coalesce(name,'Business owner') into display_name from public.business_members where business_id=bid and user_id=actor and role='owner' for update;
 if not found then raise exception 'Only the owner can change settlement accounts'; end if;
 if payment_mode is null or payment_mode not in ('test','live') or account->>'subaccount_code' is null or account->>'subaccount_code' !~ '^ACCT_[a-zA-Z0-9]+$' or account->>'bank_code' is null or account->>'bank_code' !~ '^[0-9]{3,10}$' or account->>'account_number' is null or account->>'account_number' !~ '^[0-9]{10}$' or nullif(account->>'account_name','') is null then raise exception 'Invalid verified account'; end if;
 insert into public.paystack_accounts(business_id,mode,subaccount_code,bank_code,account_number,account_name)
 values(bid,payment_mode,account->>'subaccount_code',account->>'bank_code',account->>'account_number',account->>'account_name')
 on conflict(business_id,mode) do update set subaccount_code=excluded.subaccount_code,bank_code=excluded.bank_code,account_number=excluded.account_number,account_name=excluded.account_name;
 insert into public.audit_events(business_id,actor_id,actor_name,action,resource,resource_id,metadata)
 values(bid,actor,display_name,'updated_settlement_account','businesses',bid,jsonb_build_object('mode',payment_mode,'account_last_four',right(account->>'account_number',4)));
end $$;
revoke all on function public.save_paystack_account(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.save_paystack_account(uuid,uuid,text,jsonb) to service_role;
commit;
