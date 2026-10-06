begin;
-- Customer-facing receiving details only, scoped to a member's order.
-- Match the existing direct-payment restriction when an online attempt exists.
create function public.receipt_payment_details(bid uuid,oid uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_member(bid) then raise exception 'Unauthorized'; end if;
 if not exists(select 1 from public.orders where business_id=bid and id=oid) then raise exception 'Order unavailable'; end if;
 return (select jsonb_build_object('bank_name',a.bank_name,'account_name',a.account_name,'account_number',a.account_number)
 from public.orders o join public.receiving_accounts a on a.business_id=o.business_id and a.enabled
 where o.business_id=bid and o.id=oid and o.status<>'cancelled' and not o.payment_simulated
 and o.received_kobo<o.total_kobo
 and not exists(select 1 from public.payment_requests p where p.order_id=o.id and p.provider not in ('cash','bank_transfer')));
end $$;
revoke all on function public.receipt_payment_details(uuid,uuid) from public,anon,authenticated;
grant execute on function public.receipt_payment_details(uuid,uuid) to authenticated;
commit;
