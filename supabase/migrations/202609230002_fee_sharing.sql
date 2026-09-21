begin;
alter table public.businesses add column fee_policy text not null default 'merchant' check(fee_policy in ('merchant','shared','customer'));
alter table public.orders add column customer_payment_fee_kobo bigint not null default 0 check(customer_payment_fee_kobo>=0);
alter table public.paystack_checkouts add column order_amount_kobo bigint;
update public.paystack_checkouts set order_amount_kobo=amount_kobo;
alter table public.paystack_checkouts alter column order_amount_kobo set not null;
alter table public.paystack_checkouts add column customer_fee_kobo bigint not null default 0 check(customer_fee_kobo>=0);
alter table public.paystack_checkouts add column fee_policy text not null default 'merchant' check(fee_policy in ('merchant','shared','customer'));
alter table public.paystack_checkouts add column fee_accepted_at timestamptz;
alter table public.paystack_checkouts add constraint checkout_amount_parts check(amount_kobo=order_amount_kobo+customer_fee_kobo);
create function public.save_fee_policy(bid uuid,policy text) returns void language plpgsql security definer set search_path='' as $$
declare display_name text;
begin
 select coalesce(name,'Business owner') into display_name from public.business_members where business_id=bid and user_id=auth.uid() and role='owner' for update;
 if not found then raise exception 'Only the owner can change fee sharing'; end if;
 if policy is null or policy not in ('merchant','shared','customer') then raise exception 'Invalid fee policy'; end if;
 update public.businesses set fee_policy=policy where id=bid;
 insert into public.audit_events(business_id,actor_id,actor_name,action,resource,resource_id,metadata) values(bid,auth.uid(),display_name,'updated_fee_policy','businesses',bid,jsonb_build_object('fee_policy',policy));
end $$;
-- Integer kobo; gross up the customer contribution, including threshold and cap.
create function public.calculate_payment_quote(order_amount bigint,policy text) returns jsonb language plpgsql immutable set search_path='' as $$
declare contribution bigint:=0; next_contribution bigint; provider bigint; share integer; i integer;
begin
 if order_amount is null or order_amount not between 0 and 2000000000 or policy is null or policy not in ('merchant','shared','customer') then raise exception 'Invalid quote'; end if;
 share:=case policy when 'shared' then 50 when 'customer' then 100 else 0 end;
 for i in 1..30 loop
  provider:=least(200000,round((order_amount+contribution)*15::numeric/1000)::bigint+case when order_amount+contribution>=250000 then 10000 else 0 end);
  next_contribution:=ceil((provider+5000)*share::numeric/100)::bigint;
  exit when next_contribution=contribution;
  contribution:=next_contribution;
 end loop;
 return jsonb_build_object('fee_policy',policy,'order_amount_kobo',order_amount,'customer_fee_kobo',contribution,'amount_kobo',order_amount+contribution,'provider_fee_kobo',provider,'kanti_fee_kobo',5000,'merchant_net_kobo',order_amount+contribution-provider-5000);
end $$;
create function public.public_checkout_quote(link_token uuid,payment_mode text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare o public.orders; c public.paystack_checkouts; policy text; quote jsonb;
begin
 if payment_mode is null or payment_mode not in ('test','live') then raise exception 'Invalid mode'; end if;
 select o2.* into o from public.order_links l join public.orders o2 on o2.id=l.order_id and o2.business_id=l.business_id where l.token=link_token and l.expires_at>now();
 if not found or o.status<>'awaiting_payment' or o.payment_status='paid' then return null; end if;
 select * into c from public.paystack_checkouts where order_id=o.id;
 if found then
  if c.mode<>payment_mode then return null; end if;
  quote:=public.calculate_payment_quote(c.order_amount_kobo,c.fee_policy)||jsonb_build_object('customer_fee_kobo',c.customer_fee_kobo,'amount_kobo',c.amount_kobo);
 else
  if exists(select 1 from public.payment_requests where order_id=o.id) or not exists(select 1 from public.paystack_accounts where business_id=o.business_id and mode=payment_mode) then return null; end if;
  select fee_policy into policy from public.businesses where id=o.business_id;
  quote:=public.calculate_payment_quote(o.total_kobo,policy);
 end if;
 if (quote->>'merchant_net_kobo')::bigint<0 then return null; end if;
 return quote||jsonb_build_object('revision',o.revision,'mode',payment_mode);
end $$;
drop function public.reserve_paystack_checkout(uuid,text,text);
create function public.reserve_paystack_checkout(link_token uuid,payer_email text,payment_mode text,accepted_quote jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.orders; a public.paystack_accounts; c public.paystack_checkouts; pid uuid; bid uuid; oid uuid; quote jsonb;
begin
 if payment_mode is null or payment_mode not in ('test','live') or payer_email is null or length(payer_email)>254 or payer_email not like '%@%' then raise exception 'Invalid checkout'; end if;
 select business_id,order_id into bid,oid from public.order_links where token=link_token and expires_at>now();
 if oid is null then raise exception 'Link expired'; end if;
 select * into o from public.orders where id=oid and business_id=bid for update;
 if o.status<>'awaiting_payment' or o.payment_status='paid' then raise exception 'Order unavailable'; end if;
 -- Hold policy stable until reservation commits. Existing checkouts keep their snapshot.
 perform 1 from public.businesses where id=bid for share;
 quote:=public.public_checkout_quote(link_token,payment_mode);
 if quote is null or accepted_quote->>'accepted' is distinct from 'true' or
 accepted_quote->>'mode' is distinct from payment_mode or
 accepted_quote->>'amount_kobo' is distinct from quote->>'amount_kobo' or
 accepted_quote->>'customer_fee_kobo' is distinct from quote->>'customer_fee_kobo' or
 accepted_quote->>'order_amount_kobo' is distinct from quote->>'order_amount_kobo' or
 accepted_quote->>'fee_policy' is distinct from quote->>'fee_policy' or
 accepted_quote->>'revision' is distinct from quote->>'revision' then raise exception 'Quote changed. Review the latest total and accept it again'; end if;
 select * into c from public.paystack_checkouts where order_id=oid;
 if found then
  update public.paystack_checkouts set fee_accepted_at=coalesce(fee_accepted_at,now()) where id=c.id returning * into c;
  return to_jsonb(c);
 end if;
 select * into a from public.paystack_accounts where business_id=bid and mode=payment_mode;
 if not found then raise exception 'Merchant payment setup required'; end if;
 insert into public.payment_requests(business_id,order_id,amount_kobo,provider) values(bid,oid,o.total_kobo,case when payment_mode='live' then 'paystack' else 'paystack_test' end) returning id into pid;
 insert into public.paystack_checkouts(business_id,order_id,payment_request_id,reference,mode,subaccount_code,email,amount_kobo,order_amount_kobo,customer_fee_kobo,fee_policy,fee_accepted_at)
 values(bid,oid,pid,'kanti-'||gen_random_uuid()::text,payment_mode,a.subaccount_code,payer_email,(quote->>'amount_kobo')::bigint,o.total_kobo,(quote->>'customer_fee_kobo')::bigint,quote->>'fee_policy',now()) returning * into c;
 update public.orders set payment_status='pending',payment_simulated=(payment_mode='test'),updated_at=now() where id=oid;
 return to_jsonb(c);
end $$;
revoke all on function public.save_fee_policy(uuid,text),public.calculate_payment_quote(bigint,text),public.public_checkout_quote(uuid,text),public.reserve_paystack_checkout(uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.save_fee_policy(uuid,text) to authenticated;
grant execute on function public.public_checkout_quote(uuid,text) to anon,authenticated,service_role;
grant execute on function public.reserve_paystack_checkout(uuid,text,text,jsonb) to service_role;
create or replace function public.complete_paystack_checkout(tx_reference text,tx_id text,tx_amount bigint,tx_currency text,tx_mode text,tx_fee bigint) returns boolean language plpgsql security definer set search_path='' as $$
declare c public.paystack_checkouts; o public.orders;
begin
 -- Lock the order first, consistently with reservation and merchant mutations.
 select o2.* into o from public.orders o2 join public.paystack_checkouts c2 on c2.order_id=o2.id where c2.reference=tx_reference for update of o2;
 select * into c from public.paystack_checkouts where reference=tx_reference for update;
 if not found or tx_amount is distinct from c.amount_kobo or tx_currency is distinct from 'NGN' or tx_mode is distinct from c.mode or tx_id is null or tx_fee is null or tx_fee<0 or tx_fee+c.kanti_fee_kobo>c.amount_kobo then raise exception 'Payment mismatch'; end if;
 if c.status='paid' then
  if c.provider_id<>tx_id then raise exception 'Duplicate payment requires review'; end if;
  return false;
 end if;
 if o.status<>'awaiting_payment' or o.total_kobo<>c.order_amount_kobo then raise exception 'Order requires review'; end if;
 update public.paystack_checkouts set status='paid',paid_at=now(),provider_id=tx_id,provider_fee_kobo=tx_fee where id=c.id;
 update public.payment_requests set status='paid' where id=c.payment_request_id;
 update public.orders set customer_payment_fee_kobo=c.customer_fee_kobo,payment_status='paid',payment_simulated=(c.mode='test'),status='processing',updated_at=now() where id=c.order_id;
 insert into public.payment_events(business_id,payment_request_id,event,simulated,actor_id)
 values(c.business_id,c.payment_request_id,case when c.mode='live' then 'paystack_paid' else 'paystack_test_paid' end,c.mode='test',null);
 insert into public.order_status_history(business_id,order_id,status,actor_id) values(c.business_id,c.order_id,'processing',null);
 insert into public.audit_events(business_id,actor_id,actor_name,action,resource,resource_id,order_id,metadata)
 values(c.business_id,null,'Paystack','confirmed_payment','orders',c.order_id,c.order_id,jsonb_build_object('mode',c.mode,'reference',c.reference,'kanti_fee_kobo',5000,'provider_fee_kobo',tx_fee,'customer_fee_kobo',c.customer_fee_kobo,'fee_policy',c.fee_policy));
 insert into public.notifications(business_id,message) values(c.business_id,case when c.mode='test' then 'Paystack test payment confirmed. No money moved.' else 'Paystack payment confirmed for ORD-'||o.number||'. Bank settlement follows Paystack’s schedule.' end);
 return true;
end $$;
commit;
