begin;
-- Bank account numbers are stored as text to retain leading zeroes. Staff and
-- public order links cannot read them; membership alone is insufficient.
create table public.business_bank_accounts (
 business_id uuid primary key references public.businesses(id) on delete cascade,
 account_number text not null check(account_number ~ '^[0-9]{10}$'),
 updated_at timestamptz not null default now()
);
alter table public.business_bank_accounts enable row level security;
create policy manager_read on public.business_bank_accounts for select to authenticated using(public.is_manager(business_id));
revoke all on public.business_bank_accounts from public,anon,authenticated;
grant select on public.business_bank_accounts to authenticated;

create or replace function public.complete_onboarding(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare bid uuid; account text := nullif(trim(payload->>'account_number'),'');
begin
 if auth.uid() is null then raise exception 'Unauthorized'; end if;
 if account is not null and account !~ '^[0-9]{10}$' then raise exception 'Invalid account number'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 select business_id into bid from public.business_members where user_id=auth.uid() order by created_at limit 1;
 if bid is not null then return bid; end if;
 insert into public.businesses(owner_id,name,phone,sells) values(auth.uid(),trim(payload->>'name'),trim(payload->>'phone'),trim(payload->>'sells')) returning id into bid;
 insert into public.business_members values(bid,auth.uid(),'owner',now());
 if account is not null then insert into public.business_bank_accounts(business_id,account_number) values(bid,account); end if;
 insert into public.profiles(id) values(auth.uid()) on conflict do nothing;
 update public.profiles set onboarding_draft='{}',updated_at=now() where id=auth.uid();
 return bid;
end $$;
create or replace function public.save_business(bid uuid,payload jsonb) returns void language plpgsql security definer set search_path='' as $$
declare account text := nullif(trim(payload->>'account_number'),'');
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 if account is not null and account !~ '^[0-9]{10}$' then raise exception 'Invalid account number'; end if;
 update public.businesses set name=trim(payload->>'name'),phone=trim(payload->>'phone'),sells=trim(payload->>'sells'),updated_at=now() where id=bid;
 -- Older clients that omit this field must not clear an existing account.
 if payload ? 'account_number' then
  if account is null then delete from public.business_bank_accounts where business_id=bid;
  else insert into public.business_bank_accounts(business_id,account_number) values(bid,account)
   on conflict(business_id) do update set account_number=excluded.account_number,updated_at=now();
  end if;
 end if;
end $$;
revoke all on function public.complete_onboarding(jsonb),public.save_business(uuid,jsonb) from public,anon;
grant execute on function public.complete_onboarding(jsonb),public.save_business(uuid,jsonb) to authenticated;
commit;
