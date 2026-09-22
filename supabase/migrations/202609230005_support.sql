begin;
-- Reports and conversations are available only through checked RPCs, never direct table access.
create table public.support_tickets (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses on delete cascade,
 reporter_id uuid not null,
 category text not null check(category in ('payment','order','account','technical','other')),
 subject text not null check(length(trim(subject)) between 3 and 120),
 description text not null check(length(trim(description)) between 10 and 4000),
 order_id uuid references public.orders on delete set null,
 status text not null default 'open' check(status in ('open','in_progress','resolved')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.support_messages (
 id bigint generated always as identity primary key,
 ticket_id uuid not null references public.support_tickets on delete cascade,
 actor_id uuid not null, from_admin boolean not null,
 body text not null check(length(trim(body)) between 1 and 4000),
 status text not null check(status in ('open','in_progress','resolved')),
 created_at timestamptz not null default now()
);
create index support_business_created on public.support_tickets(business_id,created_at desc,id);
create index support_messages_ticket on public.support_messages(ticket_id,id);
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
revoke all on public.support_tickets,public.support_messages from public,anon,authenticated;

create function public.create_support_ticket(bid uuid,subject text,description text,category text,oid uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
declare tid uuid;
begin
 if not public.is_member(bid) then raise exception 'Unauthorized'; end if;
 -- Serialize submissions per business so concurrent requests cannot bypass the limit.
 perform 1 from public.businesses where id=bid for update;
 if (select count(*) from public.support_tickets where business_id=bid and created_at>now()-interval '1 hour')>=10 then raise exception 'Please wait before submitting more reports'; end if;
 if oid is not null and not exists(select 1 from public.orders where id=oid and business_id=bid) then raise exception 'Order does not belong to this business'; end if;
 insert into public.support_tickets(business_id,reporter_id,subject,description,category,order_id) values(bid,auth.uid(),trim(subject),trim(description),category,oid) returning id into tid;
 return tid;
end $$;

-- A null business selects the platform inbox and always requires allowlist + MFA.
create function public.support_inbox(bid uuid default null,page_number integer default 1,status_filter text default '') returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; total bigint;
begin
 if bid is null then perform public.require_platform_admin(); elsif not public.is_member(bid) then raise exception 'Unauthorized'; end if;
 if page_number is null or page_number not between 1 and 10000 or status_filter is null or status_filter not in ('','open','in_progress','resolved') then raise exception 'Invalid filters'; end if;
 select count(*) into total from public.support_tickets t where (bid is null or t.business_id=bid) and (status_filter='' or t.status=status_filter);
 select coalesce(jsonb_agg(to_jsonb(r)),'[]') into result from (
 select t.id,t.subject,t.category,t.status,t.created_at,t.updated_at,b.name as business from public.support_tickets t join public.businesses b on b.id=t.business_id where (bid is null or t.business_id=bid) and (status_filter='' or t.status=status_filter) order by t.created_at desc,t.id limit 10 offset (page_number-1)*10
 ) r;
 if bid is null then insert into public.platform_admin_audit(actor_id,action,details) values(auth.uid(),'view_support_inbox',jsonb_build_object('page',page_number,'status',status_filter)); end if;
 return jsonb_build_object('rows',result,'total',total);
end $$;

create function public.support_thread(tid uuid,bid uuid default null,page_number integer default 1) returns jsonb language plpgsql security definer set search_path='' as $$
declare ticket public.support_tickets; messages jsonb; total bigint; reporter text; business text; order_number bigint;
begin
 if bid is null then perform public.require_platform_admin(); elsif not public.is_member(bid) then raise exception 'Unauthorized'; end if;
 select * into ticket from public.support_tickets where id=tid and (bid is null or business_id=bid);
 if ticket.id is null then raise exception 'Report unavailable'; end if;
 if page_number is null or page_number not between 1 and 10000 then raise exception 'Invalid page'; end if;
 select name into business from public.businesses where id=ticket.business_id;
 select name into reporter from public.business_members where business_id=ticket.business_id and user_id=ticket.reporter_id;
 select number into order_number from public.orders where id=ticket.order_id;
 select count(*) into total from public.support_messages where ticket_id=tid;
 select coalesce(jsonb_agg(to_jsonb(r)),'[]') into messages from (select id,body,from_admin,status,created_at from public.support_messages where ticket_id=tid order by id desc limit 20 offset (page_number-1)*20) r;
 if bid is null then insert into public.platform_admin_audit(actor_id,action,details) values(auth.uid(),'view_support_report',jsonb_build_object('ticket_id',tid)); end if;
 return jsonb_build_object('ticket',to_jsonb(ticket)||jsonb_build_object('business',business,'reporter',coalesce(nullif(reporter,''),'Business teammate'),'order_number',order_number),'messages',messages,'total',total);
end $$;

create function public.reply_support(tid uuid,body text,bid uuid default null,new_status text default null) returns void language plpgsql security definer set search_path='' as $$
declare ticket public.support_tickets; next_status text;
begin
 if bid is null then perform public.require_platform_admin(); elsif not public.is_member(bid) then raise exception 'Unauthorized'; end if;
 select * into ticket from public.support_tickets where id=tid and (bid is null or business_id=bid) for update;
 if ticket.id is null then raise exception 'Report unavailable'; end if;
 if bid is not null and new_status is not null then raise exception 'Only platform support can set status'; end if;
 next_status:=case when bid is null then coalesce(new_status,ticket.status) when ticket.status='resolved' then 'open' else ticket.status end;
 if (select count(*) from public.support_messages where ticket_id=tid and actor_id=auth.uid() and created_at>now()-interval '1 hour')>=30 then raise exception 'Please wait before sending more replies'; end if;
 insert into public.support_messages(ticket_id,actor_id,from_admin,body,status) values(tid,auth.uid(),bid is null,trim(body),next_status);
 update public.support_tickets set status=next_status,updated_at=now() where id=tid;
 if bid is null then insert into public.platform_admin_audit(actor_id,action,details) values(auth.uid(),'reply_support_report',jsonb_build_object('ticket_id',tid,'status',next_status)); end if;
end $$;
revoke all on function public.create_support_ticket(uuid,text,text,text,uuid),public.support_inbox(uuid,integer,text),public.support_thread(uuid,uuid,integer),public.reply_support(uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.create_support_ticket(uuid,text,text,text,uuid),public.support_inbox(uuid,integer,text),public.support_thread(uuid,uuid,integer),public.reply_support(uuid,text,uuid,text) to authenticated;
commit;
