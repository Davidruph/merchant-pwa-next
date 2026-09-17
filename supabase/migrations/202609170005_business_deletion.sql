begin;
create function public.delete_business(bid uuid,confirmation text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.businesses b join public.business_members m on m.business_id=b.id
 where b.id=bid and b.owner_id=auth.uid() and m.user_id=auth.uid() and m.role='owner' and b.name=confirmation) then raise exception 'Unauthorized or incorrect confirmation'; end if;
 -- Keep deletion atomic, including the order/payment FK dependency chain.
 perform 1 from public.businesses where id=bid for update;
 delete from public.payment_events where business_id=bid;
 delete from public.payment_requests where business_id=bid;
 delete from public.businesses where id=bid;
end $$;
revoke all on function public.delete_business(uuid,text) from public,anon;
grant execute on function public.delete_business(uuid,text) to authenticated;
commit;
