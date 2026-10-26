-- Run once in Supabase SQL Editor AFTER deployment and configuring Vault.
-- Required Vault entries (create through the Dashboard, not in this file):
--   kanti_app_url: production HTTPS origin, e.g. https://getkanti.com (shared with the import worker)
--   kanti_nudge_worker_secret: same value as the host's NUDGE_WORKER_SECRET
-- Enable Cron (pg_cron) and pg_net in the Supabase Dashboard first.
-- This is deliberately an opt-in operation, not a migration that activates itself.
begin;
do $$
declare origin text; secret text;
begin
 select decrypted_secret into origin from vault.decrypted_secrets where name='kanti_app_url';
 select decrypted_secret into secret from vault.decrypted_secrets where name='kanti_nudge_worker_secret';
 if origin is null or origin !~ '^https://[A-Za-z0-9.-]+(:[0-9]+)?/?$' then raise exception 'Set kanti_app_url in Vault to your production HTTPS origin'; end if;
 if secret is null or length(secret)<32 then raise exception 'Set a strong kanti_nudge_worker_secret in Vault'; end if;
 if to_regprocedure('public.claim_inactivity_nudges(integer,integer)') is null then raise exception 'Apply the inactivity nudges migration first'; end if;
end $$;
-- Daily at 09:00 Africa/Lagos (08:00 UTC). Scheduling the same name again updates it.
select cron.schedule('kanti-inactivity-nudges','0 8 * * *', $job$
 select net.http_post(
  url:=rtrim((select decrypted_secret from vault.decrypted_secrets where name='kanti_app_url'),'/')||'/api/internal/inactivity-nudges',
  headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='kanti_nudge_worker_secret')),
  body:='{}'::jsonb,
  timeout_milliseconds:=65000
 );
$job$);
commit;

-- Pause when needed: select cron.unschedule('kanti-inactivity-nudges');
