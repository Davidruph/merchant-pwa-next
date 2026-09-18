begin;
-- Separate the service agreement from optional browser analytics consent.
-- Immutable, server-timestamped acceptance belongs to the authenticated person.
create table public.legal_acceptances (
 user_id uuid not null references auth.users(id) on delete cascade,
 version text not null check (version = '2026-09-18'),
 accepted_at timestamptz not null default now(),
 primary key (user_id, version)
);
alter table public.legal_acceptances enable row level security;
create policy own_acceptance_read on public.legal_acceptances for select to authenticated using (user_id = auth.uid());
create policy own_acceptance_insert on public.legal_acceptances for insert to authenticated with check (user_id = auth.uid());
revoke all on public.legal_acceptances from public, anon, authenticated;
grant select on public.legal_acceptances to authenticated;
grant insert (user_id, version) on public.legal_acceptances to authenticated;
commit;
