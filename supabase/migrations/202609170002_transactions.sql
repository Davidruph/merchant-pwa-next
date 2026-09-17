begin;
create function public.save_profile(payload jsonb, preferences boolean default false) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Unauthorized'; end if;
 if jsonb_typeof(payload)<>'object' or octet_length(payload::text)>4096 then raise exception 'Invalid profile'; end if;
 insert into public.profiles(id) values(auth.uid()) on conflict do nothing;
 if preferences then
  if payload->>'timezone' is null or payload->>'timezone' not in ('Africa/Lagos','UTC') or jsonb_typeof(payload->'notifications') is distinct from 'boolean' or jsonb_typeof(payload->'payment_alerts') is distinct from 'boolean' or jsonb_typeof(payload->'order_updates') is distinct from 'boolean' then raise exception 'Invalid preferences'; end if;
  update public.profiles set preferences=payload,updated_at=now() where id=auth.uid();
 else
  update public.profiles set onboarding_draft=payload,updated_at=now() where id=auth.uid();
 end if;
end $$;
create function public.complete_onboarding(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare bid uuid;
begin
 if auth.uid() is null then raise exception 'Unauthorized'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 select business_id into bid from public.business_members where user_id=auth.uid() order by created_at limit 1;
 if bid is not null then return bid; end if;
 insert into public.businesses(owner_id,name,phone,sells) values(auth.uid(),trim(payload->>'name'),trim(payload->>'phone'),trim(payload->>'sells')) returning id into bid;
 insert into public.business_members values(bid,auth.uid(),'owner',now());
 insert into public.profiles(id) values(auth.uid()) on conflict do nothing;
 update public.profiles set onboarding_draft='{}',updated_at=now() where id=auth.uid();
 return bid;
end $$;
create function public.save_business(bid uuid,payload jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 update public.businesses set name=trim(payload->>'name'),phone=trim(payload->>'phone'),sells=trim(payload->>'sells'),updated_at=now() where id=bid;
end $$;
create function public.save_customer(bid uuid,payload jsonb,cid uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not public.is_member(bid) then raise exception 'Unauthorized'; end if;
 if cid is null then
 insert into public.customers(business_id,name,phone) values(bid,trim(payload->>'name'),trim(payload->>'phone')) returning id into result;
 else
 update public.customers set name=trim(payload->>'name'),phone=trim(payload->>'phone'),updated_at=now() where business_id=bid and id=cid returning id into result;
 if result is null then raise exception 'Customer unavailable'; end if;
 end if;
 return result;
end $$;
create function public.create_order(bid uuid,payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare oid uuid; cid uuid; subtotal bigint; item jsonb; rid uuid;
begin
 if not public.is_member(bid) then raise exception 'Unauthorized'; end if;
 rid := (payload->>'request_id')::uuid;
 perform pg_advisory_xact_lock(hashtextextended(bid::text || rid::text,0));
 select id into oid from public.orders where business_id=bid and request_id=rid;
 if oid is not null then return oid; end if;
 if jsonb_typeof(payload->'items') is distinct from 'array' or jsonb_array_length(payload->'items') not between 1 and 100 then raise exception 'Invalid items'; end if;
 select sum((i->>'quantity')::bigint*(i->>'unit_price_kobo')::bigint) into subtotal from jsonb_array_elements(payload->'items') i;
 cid := (payload->>'customer_id')::uuid;
 if cid is null then cid := public.save_customer(bid,payload->'customer'); end if;
 insert into public.orders(business_id,customer_id,request_id,subtotal_kobo,delivery_fee_kobo,fulfilment,address)
 values(bid,cid,rid,subtotal,(payload->>'delivery_fee_kobo')::bigint,payload->>'fulfilment',coalesce(payload->>'address','')) returning id into oid;
 for item in select * from jsonb_array_elements(payload->'items') loop
 insert into public.order_items(business_id,order_id,description,quantity,unit_price_kobo) values(bid,oid,trim(item->>'description'),(item->>'quantity')::integer,(item->>'unit_price_kobo')::bigint);
 end loop;
 insert into public.order_status_history(business_id,order_id,status,actor_id) values(bid,oid,'awaiting_payment',auth.uid());
 return oid;
end $$;
create function public.advance_order(bid uuid,payload jsonb) returns void language plpgsql security definer set search_path='' as $$
declare o public.orders; target text := payload->>'status';
begin
 if not public.is_member(bid) then raise exception 'Unauthorized'; end if;
 select * into o from public.orders where business_id=bid and id=(payload->>'id')::uuid for update;
 if o.id is null then raise exception 'Order unavailable'; end if;
 if o.status=target then return; end if;
 if not ((o.status='processing' and target='ready') or (o.status='ready' and target=case when o.fulfilment='delivery' then 'out_for_delivery' else 'delivered' end) or (o.status='out_for_delivery' and target='delivered') or (o.status in ('awaiting_payment','processing','ready') and target='cancelled')) then raise exception 'Invalid status transition'; end if;
 update public.orders set status=target,updated_at=now() where id=o.id;
 insert into public.order_status_history(business_id,order_id,status,actor_id) values(bid,o.id,target,auth.uid());
 if target in ('out_for_delivery','delivered') then
 insert into public.fulfilments(business_id,order_id,rider,rider_phone,dispatched_at,delivered_at)
 values(bid,o.id,coalesce(payload->>'rider',''),coalesce(payload->>'rider_phone',''),case when target='out_for_delivery' then now() end,case when target='delivered' then now() end)
 on conflict(order_id) do update set delivered_at=case when target='delivered' then now() else public.fulfilments.delivered_at end;
 end if;
 insert into public.notifications(business_id,message) values(bid,'Order ORD-'||o.number||': '||replace(target,'_',' '));
end $$;
-- Explicit simulation boundary. Replace this adapter with verified provider events later.
create function public.simulate_payment(bid uuid,oid uuid,operation text) returns uuid language plpgsql security definer set search_path='' as $$
declare o public.orders; pid uuid;
begin
 if not public.is_member(bid) then raise exception 'Unauthorized'; end if;
 if operation is null or operation not in ('request','pay','fail') then raise exception 'Invalid operation'; end if;
 select * into o from public.orders where business_id=bid and id=oid for update;
 if o.id is null or o.status='cancelled' then raise exception 'Order unavailable'; end if;
 insert into public.payment_requests(business_id,order_id,amount_kobo) values(bid,oid,o.total_kobo) on conflict(order_id) do nothing;
 select id into pid from public.payment_requests where order_id=oid;
 insert into public.payment_events(business_id,payment_request_id,event,actor_id) values(bid,pid,'requested',auth.uid()) on conflict do nothing;
 if o.payment_status='paid' then return pid; end if;
 if operation='request' then
 update public.payment_requests set status='pending' where id=pid;
 update public.orders set payment_status='pending',payment_simulated=true,updated_at=now() where id=oid;
 elsif operation='fail' then
 update public.payment_requests set status='failed' where id=pid;
 update public.orders set payment_status='failed',payment_simulated=true,updated_at=now() where id=oid;
 insert into public.payment_events(business_id,payment_request_id,event,actor_id) values(bid,pid,'simulated_failed',auth.uid()) on conflict do nothing;
 else
 update public.payment_requests set status='paid' where id=pid;
 update public.orders set payment_status='paid',payment_simulated=true,status='processing',updated_at=now() where id=oid;
 insert into public.payment_events(business_id,payment_request_id,event,actor_id) values(bid,pid,'simulated_paid',auth.uid()) on conflict do nothing;
 insert into public.order_status_history(business_id,order_id,status,actor_id) values(bid,oid,'processing',auth.uid());
 insert into public.notifications(business_id,message) values(bid,'Simulated payment for ORD-'||o.number||'. No money moved.');
 end if;
 return pid;
end $$;
create function public.create_expense(bid uuid,payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare eid uuid;
begin
 if not public.is_member(bid) then raise exception 'Unauthorized'; end if;
 insert into public.expenses(business_id,request_id,description,category,amount_kobo,spent_on)
 values(bid,(payload->>'request_id')::uuid,trim(payload->>'description'),trim(payload->>'category'),(payload->>'amount_kobo')::bigint,(payload->>'spent_on')::date)
 on conflict(business_id,request_id) do update set request_id=excluded.request_id returning id into eid;
 return eid;
end $$;
create function public.invite_member(bid uuid,payload jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 if payload->>'email' !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'Invalid email'; end if;
 insert into public.business_invitations(business_id,email,role) values(bid,lower(trim(payload->>'email')),payload->>'role')
 on conflict(business_id,email) do update set role=excluded.role,expires_at=now()+interval '7 days';
end $$;
create function public.accept_invitation(iid uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare i public.business_invitations; verified_email text;
begin
 select lower(email) into verified_email from auth.users where id=auth.uid() and email_confirmed_at is not null;
 select * into i from public.business_invitations where id=iid and email=verified_email and expires_at>now() for update;
 if i.id is null then raise exception 'Invitation unavailable'; end if;
 insert into public.business_members(business_id,user_id,role) values(i.business_id,auth.uid(),i.role) on conflict do nothing;
 delete from public.business_invitations where id=i.id;
 return i.business_id;
end $$;
create function public.my_invitations() returns table(id uuid,business_name text,role text) language sql stable security definer set search_path='' as $$
 select i.id,b.name,i.role from public.business_invitations i join public.businesses b on b.id=i.business_id
 join auth.users u on lower(u.email)=i.email where u.id=auth.uid() and u.email_confirmed_at is not null and i.expires_at>now() limit 20;
$$;
create function public.remove_member(bid uuid,uid uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.business_members where business_id=bid and user_id=auth.uid() and role='owner') then raise exception 'Unauthorized'; end if;
 delete from public.business_members where business_id=bid and user_id=uid and role<>'owner';
end $$;
create function public.revoke_invitation(bid uuid,iid uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 delete from public.business_invitations where business_id=bid and id=iid;
end $$;
-- No function is implicitly callable by anon/PUBLIC.
revoke execute on all functions in schema public from public,anon;
grant execute on all functions in schema public to authenticated;
commit;
