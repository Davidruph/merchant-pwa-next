begin;
alter table public.business_members add column name text check(length(name) between 2 and 120);
alter table public.business_invitations add column name text check(length(name) between 2 and 120);
-- Existing rows remain valid; email labels are a fallback until names are supplied.
update public.business_members m set name=left(u.email,120) from auth.users u where m.user_id=u.id and length(u.email)>=2;
alter table public.orders add column revision bigint not null default 1;
alter table public.order_items add column image_path text;
alter table public.order_items drop constraint order_items_description_check;
alter table public.order_items add constraint item_description_length check(length(description)<=240);
alter table public.order_items add constraint item_identity check(length(trim(description))>0 or image_path is not null);
alter table public.order_items add constraint image_path_length check(image_path is null or length(image_path)<=200);

create table public.audit_events (
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses(id) on delete cascade,
 actor_id uuid, actor_name text not null, action text not null, resource text not null, resource_id uuid not null,
 order_id uuid, metadata jsonb not null default '{}', created_at timestamptz not null default now()
);
-- actor_id deliberately remains a historical identifier even if an account is removed.
create index audit_business_time on public.audit_events(business_id,created_at desc,id);
create index audit_order_time on public.audit_events(business_id,order_id,created_at desc);
alter table public.audit_events enable row level security;
create policy audit_read on public.audit_events for select to authenticated using(public.is_member(business_id));
revoke all on public.audit_events from public,anon,authenticated;
grant select on public.audit_events to authenticated;
create function public.write_audit(bid uuid,action_name text,resource_name text,rid uuid,oid uuid default null,context jsonb default '{}') returns void language plpgsql security definer set search_path='' as $$
declare display_name text;
begin
 if auth.uid() is null or not public.is_member(bid) or not exists(select 1 from public.businesses where id=bid) then return; end if;
 select coalesce(name,'Member '||left(user_id::text,8)) into display_name from public.business_members where business_id=bid and user_id=auth.uid();
 insert into public.audit_events(business_id,actor_id,actor_name,action,resource,resource_id,order_id,metadata)
 values(bid,auth.uid(),display_name,action_name,resource_name,rid,oid,context);
end $$;
create function public.audit_business_action() returns trigger language plpgsql security definer set search_path='' as $$
declare rowdata jsonb; previous jsonb; verb text; rid uuid; oid uuid; context jsonb := '{}';
begin
 rowdata := case when TG_OP='DELETE' then to_jsonb(old) else to_jsonb(new) end;
 previous := case when TG_OP='UPDATE' then to_jsonb(old) else '{}' end;
 if TG_OP='UPDATE' and rowdata=previous then return new; end if;
 rid:=coalesce(rowdata->>'id',rowdata->>'user_id')::uuid;
 oid:=case when TG_TABLE_NAME='orders' then rid else (rowdata->>'order_id')::uuid end;
 verb:=case when TG_OP='INSERT' then 'created' when TG_OP='DELETE' then 'removed' else 'updated' end;
 if TG_TABLE_NAME='orders' then
  context:=jsonb_build_object('number',rowdata->'number','total_kobo',rowdata->'total_kobo');
  if TG_OP='UPDATE' and rowdata->>'status' is distinct from previous->>'status' then
   verb:='changed_status'; context:=context||jsonb_build_object('from',previous->'status','to',rowdata->'status');
  end if;
 elsif TG_TABLE_NAME='order_items' then
  context:=jsonb_build_object('description',rowdata->'description','quantity',rowdata->'quantity','unit_price_kobo',rowdata->'unit_price_kobo');
  if TG_OP='UPDATE' then context:=context||jsonb_build_object('previous_quantity',previous->'quantity','previous_price_kobo',previous->'unit_price_kobo'); end if;
 elsif TG_TABLE_NAME in ('customers','business_members','business_invitations') then
  context:=jsonb_build_object('name',rowdata->'name');
 end if;
 perform public.write_audit((rowdata->>'business_id')::uuid,verb,TG_TABLE_NAME,rid,oid,context);
 return case when TG_OP='DELETE' then old else new end;
end $$;
do $$ declare t text; begin
 foreach t in array array['orders','order_items','customers','business_members','business_invitations','expenses'] loop
 execute format('create trigger business_audit after insert or update or delete on public.%I for each row execute function public.audit_business_action()',t);
 end loop;
end $$;

create or replace function public.invite_member(bid uuid,payload jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 if payload->>'email' !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'Invalid email'; end if;
 insert into public.business_invitations(business_id,email,role,name) values(bid,lower(trim(payload->>'email')),payload->>'role',nullif(trim(payload->>'name'),''))
 on conflict(business_id,email) do update set name=excluded.name,role=excluded.role,expires_at=now()+interval '7 days';
end $$;
create or replace function public.accept_invitation(iid uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare i public.business_invitations; verified_email text;
begin
 select lower(email) into verified_email from auth.users where id=auth.uid() and email_confirmed_at is not null;
 select * into i from public.business_invitations where id=iid and email=verified_email and expires_at>now() for update;
 if i.id is null then raise exception 'Invitation unavailable'; end if;
 insert into public.business_members(business_id,user_id,role,name) values(i.business_id,auth.uid(),i.role,coalesce(i.name,left(verified_email,120))) on conflict do nothing;
 delete from public.business_invitations where id=i.id;
 return i.business_id;
end $$;
create function public.save_member_name(bid uuid,display_name text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_member(bid) or length(trim(display_name)) not between 2 and 120 then raise exception 'Invalid name'; end if;
 update public.business_members set name=trim(display_name) where business_id=bid and user_id=auth.uid();
end $$;
-- Column-list insert keeps older onboarding compatible with the added name column.
create or replace function public.complete_onboarding(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare bid uuid; account text := nullif(trim(payload->>'account_number'),'');
begin
 if auth.uid() is null then raise exception 'Unauthorized'; end if;
 if account is not null and account !~ '^[0-9]{10}$' then raise exception 'Invalid account number'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 select business_id into bid from public.business_members where user_id=auth.uid() order by created_at limit 1;
 if bid is not null then return bid; end if;
 insert into public.businesses(owner_id,name,phone,sells) values(auth.uid(),trim(payload->>'name'),trim(payload->>'phone'),trim(payload->>'sells')) returning id into bid;
 insert into public.business_members(business_id,user_id,role,name) values(bid,auth.uid(),'owner',coalesce(nullif(trim(payload->>'member_name'),''),(select left(email,120) from auth.users where id=auth.uid())));
 if account is not null then insert into public.business_bank_accounts(business_id,account_number) values(bid,account); end if;
 insert into public.profiles(id) values(auth.uid()) on conflict do nothing;
 update public.profiles set onboarding_draft='{}',updated_at=now() where id=auth.uid();
 return bid;
end $$;
create function public.validate_order_items(bid uuid,items jsonb) returns bigint language plpgsql security definer set search_path='' as $$
declare item jsonb; subtotal bigint:=0; image text;
begin
 if not public.is_member(bid) then raise exception 'Unauthorized'; end if;
 if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 100 then raise exception 'Invalid items'; end if;
 for item in select * from jsonb_array_elements(items) loop
  image:=nullif(item->>'image_path','');
  if length(coalesce(trim(item->>'description'),''))>240 or (length(coalesce(trim(item->>'description'),''))=0 and image is null) then raise exception 'Add an item name or image'; end if;
  if image is not null and (split_part(image,'/',1)<>bid::text or not exists(select 1 from storage.objects where bucket_id='order-item-images' and name=image)) then raise exception 'Image unavailable'; end if;
  if (item->>'quantity') is null or (item->>'quantity') !~ '^[0-9]+$' or (item->>'quantity')::bigint not between 1 and 10000 or (item->>'unit_price_kobo') is null or (item->>'unit_price_kobo') !~ '^[0-9]+$' or (item->>'unit_price_kobo')::bigint not between 0 and 2000000000 then raise exception 'Invalid quantity or price'; end if;
  subtotal:=subtotal+(item->>'quantity')::bigint*(item->>'unit_price_kobo')::bigint;
 end loop;
 if subtotal>2000000000 then raise exception 'Order total too large'; end if;
 return subtotal;
end $$;
create or replace function public.create_order(bid uuid,payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare oid uuid; cid uuid; subtotal bigint; item jsonb; rid uuid;
begin
 if not public.is_member(bid) then raise exception 'Unauthorized'; end if;
 rid:=(payload->>'request_id')::uuid;
 perform pg_advisory_xact_lock(hashtextextended(bid::text||rid::text,0));
 select id into oid from public.orders where business_id=bid and request_id=rid;
 if oid is not null then return oid; end if;
 subtotal:=public.validate_order_items(bid,payload->'items');
 cid:=(payload->>'customer_id')::uuid;
 if cid is null then cid:=public.save_customer(bid,payload->'customer'); end if;
 insert into public.orders(business_id,customer_id,request_id,subtotal_kobo,delivery_fee_kobo,fulfilment,address)
 values(bid,cid,rid,subtotal,(payload->>'delivery_fee_kobo')::bigint,payload->>'fulfilment',coalesce(payload->>'address','')) returning id into oid;
 for item in select * from jsonb_array_elements(payload->'items') loop
 insert into public.order_items(business_id,order_id,description,quantity,unit_price_kobo,image_path)
 values(bid,oid,coalesce(trim(item->>'description'),''),(item->>'quantity')::integer,(item->>'unit_price_kobo')::bigint,nullif(item->>'image_path',''));
 end loop;
 insert into public.order_status_history(business_id,order_id,status,actor_id) values(bid,oid,'awaiting_payment',auth.uid());
 return oid;
end $$;
create function public.edit_order(bid uuid,payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare o public.orders; subtotal bigint; item jsonb; iid uuid; seen uuid[]:='{}';
begin
 if not public.is_manager(bid) then raise exception 'Only owners and admins can edit orders'; end if;
 select * into o from public.orders where business_id=bid and id=(payload->>'id')::uuid for update;
 if o.id is null then raise exception 'Order unavailable'; end if;
 if o.revision is distinct from (payload->>'expected_revision')::bigint then raise exception 'Order changed. Reload before editing.'; end if;
 if o.status<>'awaiting_payment' or o.payment_status not in ('unpaid','failed') or exists(select 1 from public.payment_requests where order_id=o.id and status in ('pending','paid')) then raise exception 'Only unpaid orders without a pending payment can be edited'; end if;
 subtotal:=public.validate_order_items(bid,payload->'items');
 for item in select * from jsonb_array_elements(payload->'items') loop
  iid:=nullif(item->>'id','')::uuid;
  if iid is not null then
   if iid=any(seen) then raise exception 'Duplicate item'; end if;
   update public.order_items set description=coalesce(trim(item->>'description'),''),quantity=(item->>'quantity')::integer,unit_price_kobo=(item->>'unit_price_kobo')::bigint,image_path=nullif(item->>'image_path','') where business_id=bid and order_id=o.id and id=iid;
   if not found then raise exception 'Item unavailable'; end if;
  else
   insert into public.order_items(business_id,order_id,description,quantity,unit_price_kobo,image_path) values(bid,o.id,coalesce(trim(item->>'description'),''),(item->>'quantity')::integer,(item->>'unit_price_kobo')::bigint,nullif(item->>'image_path','')) returning id into iid;
  end if;
  seen:=array_append(seen,iid);
 end loop;
 delete from public.order_items where business_id=bid and order_id=o.id and not(id=any(seen));
 update public.orders set customer_id=(payload->>'customer_id')::uuid,subtotal_kobo=subtotal,delivery_fee_kobo=(payload->>'delivery_fee_kobo')::bigint,fulfilment=payload->>'fulfilment',address=coalesce(payload->>'address',''),updated_at=clock_timestamp(),revision=revision+1 where id=o.id;
 update public.payment_requests set amount_kobo=(select total_kobo from public.orders where id=o.id) where order_id=o.id and status='failed';
 return o.id;
end $$;
create function public.record_receipt(bid uuid,oid uuid) returns void language plpgsql security definer set search_path='' as $$
declare num bigint;
begin
 if not public.is_member(bid) then raise exception 'Unauthorized'; end if;
 select number into num from public.orders where business_id=bid and id=oid;
 if num is null then raise exception 'Order unavailable'; end if;
 perform public.write_audit(bid,'generated_receipt','orders',oid,oid,jsonb_build_object('number',num));
end $$;
revoke all on function public.write_audit(uuid,text,text,uuid,uuid,jsonb),public.audit_business_action(),public.validate_order_items(uuid,jsonb),public.edit_order(uuid,jsonb),public.save_member_name(uuid,text),public.record_receipt(uuid,uuid) from public,anon,authenticated;
grant execute on function public.edit_order(uuid,jsonb),public.save_member_name(uuid,text),public.record_receipt(uuid,uuid) to authenticated;
commit;
