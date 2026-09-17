begin;
-- Bearer links expose only an explicitly projected order summary. No contact details.
create table public.order_links (
 id uuid primary key default gen_random_uuid(), business_id uuid not null, order_id uuid not null unique,
 token uuid not null unique default gen_random_uuid(), expires_at timestamptz not null default now()+interval '30 days',
 created_at timestamptz not null default now(), foreign key(business_id,order_id) references public.orders(business_id,id) on delete cascade
);
alter table public.order_links enable row level security;
create policy tenant_read on public.order_links for select to authenticated using(public.is_member(business_id));
revoke all on public.order_links from anon,authenticated;
grant select on public.order_links to authenticated;
create function public.share_order(bid uuid,oid uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not public.is_member(bid) or not exists(select 1 from public.orders where business_id=bid and id=oid) then raise exception 'Unauthorized'; end if;
 insert into public.order_links(business_id,order_id) values(bid,oid) on conflict(order_id) do update set expires_at=now()+interval '30 days' returning token into result;
 return result;
end $$;
create function public.public_order(link_token uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('number',o.number,'business_name',b.name,'status',o.status,'payment_status',o.payment_status,'simulated',o.payment_simulated,
 'total_kobo',o.total_kobo,'delivery_fee_kobo',o.delivery_fee_kobo,'fulfilment',o.fulfilment,
 'items',(select jsonb_agg(jsonb_build_object('description',i.description,'quantity',i.quantity,'unit_price_kobo',i.unit_price_kobo)) from public.order_items i where i.order_id=o.id and i.business_id=o.business_id))
 from public.order_links l join public.orders o on o.id=l.order_id join public.businesses b on b.id=o.business_id
 where l.token=link_token and l.expires_at>now();
$$;
revoke all on function public.share_order(uuid,uuid), public.public_order(uuid) from public;
grant execute on function public.share_order(uuid,uuid) to authenticated;
grant execute on function public.public_order(uuid) to anon,authenticated;
commit;
