begin;
-- Yield a leased batch before the host's deadline. The next scheduled invocation
-- can resume immediately; a hard crash still recovers via the existing expiry.
create function public.release_order_import(iid uuid,token uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 update public.order_import_batches set status='queued',lease_token=null,lease_until=null
 where id=iid and lease_token=token and status='processing';
 return found;
end $$;
revoke all on function public.release_order_import(uuid,uuid) from public,anon,authenticated;
grant execute on function public.release_order_import(uuid,uuid) to service_role;
commit;
