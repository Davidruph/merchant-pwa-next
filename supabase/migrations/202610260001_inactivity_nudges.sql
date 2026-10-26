begin;
-- One check-in email per quiet stretch: a business becomes eligible again only
-- after new activity is recorded and it goes quiet for another full period.
create table public.inactivity_nudges (
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses on delete cascade,
 idle_since timestamptz not null, created_at timestamptz not null default now()
);
create index inactivity_nudges_business_time on public.inactivity_nudges(business_id,created_at desc);
alter table public.inactivity_nudges enable row level security;
revoke all on public.inactivity_nudges from public,anon,authenticated;

-- Activity is any audited member action (orders, items, customers, expenses, team).
-- Claiming records the nudge before sending, so overlapping runs never double-send.
create function public.claim_inactivity_nudges(idle_days integer default 7,max_rows integer default 40)
returns table(nudge_id uuid,email text,business_name text,idle_since timestamptz)
language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
begin
 if idle_days is null or idle_days not between 3 and 90 or max_rows is null or max_rows not between 1 and 200 then raise exception 'Invalid nudge options'; end if;
 perform pg_advisory_xact_lock(hashtext('kanti-inactivity-nudges'));
 return query
 with quiet as (
  select b.id,b.name,u.email,coalesce((select max(a.created_at) from public.audit_events a where a.business_id=b.id),b.created_at) as last_at
  from public.businesses b
  join auth.users u on u.id=b.owner_id
  left join public.profiles p on p.id=b.owner_id
  where u.email is not null and u.email_confirmed_at is not null
   and coalesce((p.preferences->>'notifications')::boolean,true)
 ), due as (
  select q.* from quiet q
  where q.last_at<now()-make_interval(days=>idle_days)
   and not exists(select 1 from public.inactivity_nudges n where n.business_id=q.id and n.created_at>=q.last_at)
  order by q.last_at limit max_rows
 ), claimed as (
  insert into public.inactivity_nudges(business_id,idle_since) select d.id,d.last_at from due d returning id,business_id
 )
 select c.id,d.email,d.name,d.last_at from claimed c join due d on d.id=c.business_id;
end $$;

-- Undo a claim whose email could not be delivered so a later run can retry it.
create function public.release_inactivity_nudge(nid uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 delete from public.inactivity_nudges where id=nid and created_at>now()-interval '1 hour';
 return found;
end $$;
revoke all on function public.claim_inactivity_nudges(integer,integer),public.release_inactivity_nudge(uuid) from public,anon,authenticated;
grant execute on function public.claim_inactivity_nudges(integer,integer),public.release_inactivity_nudge(uuid) to service_role;
commit;
