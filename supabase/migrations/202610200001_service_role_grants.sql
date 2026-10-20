-- Supabase no longer grants Data API access to new public tables automatically
-- (from 30 October 2026, including fresh projects, branches and db reset).
-- These are the only tables read through the API with the server-only secret
-- key that relied on that default: the platform subaccount check reads
-- businesses, and the image cleanup script reads order_items.
grant select on public.businesses to service_role;
grant select on public.order_items to service_role;
