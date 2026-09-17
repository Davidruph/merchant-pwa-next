begin;
create table public.profiles (
 id uuid primary key references auth.users on delete cascade,
 onboarding_draft jsonb not null default '{}',
 preferences jsonb not null default '{"notifications":true,"payment_alerts":true,"order_updates":true,"timezone":"Africa/Lagos"}',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.businesses (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null unique references auth.users,
 name text not null check(length(name) between 2 and 120), phone text not null check(length(phone) between 7 and 25),
 sells text not null check(length(sells) between 2 and 240), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.business_members (
 business_id uuid not null references public.businesses on delete cascade, user_id uuid not null references auth.users,
 role text not null check(role in ('owner','admin','staff')), created_at timestamptz not null default now(), primary key(business_id,user_id)
);
create index members_user_idx on public.business_members(user_id);
create table public.business_invitations (
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses on delete cascade,
 email text not null check(length(email) between 3 and 254), role text not null check(role in ('admin','staff')),
 created_at timestamptz not null default now(), expires_at timestamptz not null default now() + interval '7 days', unique(business_id,email)
);
create table public.customers (
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses on delete cascade,
 name text not null check(length(name) between 2 and 120), phone text not null check(length(phone) between 7 and 25),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(business_id,id)
);
create index customers_business_created_idx on public.customers(business_id,created_at desc,id);
create index customers_business_name_idx on public.customers(business_id,lower(name) text_pattern_ops);
create table public.orders (
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses on delete cascade,
 customer_id uuid not null, request_id uuid not null, number bigint generated always as identity,
 status text not null default 'awaiting_payment' check(status in ('awaiting_payment','processing','ready','out_for_delivery','delivered','cancelled')),
 payment_status text not null default 'unpaid' check(payment_status in ('unpaid','pending','paid','failed')),
 payment_simulated boolean not null default false,
 subtotal_kobo bigint not null check(subtotal_kobo between 0 and 2000000000), delivery_fee_kobo bigint not null check(delivery_fee_kobo between 0 and 2000000000),
 total_kobo bigint generated always as (subtotal_kobo + delivery_fee_kobo) stored check(total_kobo <= 2000000000),
 fulfilment text not null check(fulfilment in ('delivery','pickup')), address text not null default '' check(length(address)<=500),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(business_id,customer_id) references public.customers(business_id,id), unique(business_id,id), unique(business_id,request_id),
 check((fulfilment='delivery' and length(address)>0) or (fulfilment='pickup' and delivery_fee_kobo=0))
);
create index orders_business_created_idx on public.orders(business_id,created_at desc,id);
create index orders_business_status_idx on public.orders(business_id,status,created_at desc);
create index orders_customer_idx on public.orders(business_id,customer_id,created_at desc);
create table public.order_items (
 id uuid primary key default gen_random_uuid(), business_id uuid not null, order_id uuid not null,
 description text not null check(length(description) between 1 and 240), quantity integer not null check(quantity between 1 and 10000),
 unit_price_kobo bigint not null check(unit_price_kobo between 0 and 2000000000),
 created_at timestamptz not null default now(), foreign key(business_id,order_id) references public.orders(business_id,id) on delete cascade
);
create index items_order_idx on public.order_items(business_id,order_id);
create table public.order_status_history (
 id uuid primary key default gen_random_uuid(), business_id uuid not null, order_id uuid not null,
 status text not null check(status in ('awaiting_payment','processing','ready','out_for_delivery','delivered','cancelled')),
 actor_id uuid not null references auth.users, created_at timestamptz not null default now(),
 foreign key(business_id,order_id) references public.orders(business_id,id) on delete cascade
);
create index status_order_idx on public.order_status_history(business_id,order_id,created_at);
create table public.fulfilments (
 id uuid primary key default gen_random_uuid(), business_id uuid not null, order_id uuid not null unique,
 rider text not null default '' check(length(rider)<=120), rider_phone text not null default '' check(length(rider_phone)<=25),
 dispatched_at timestamptz, delivered_at timestamptz, created_at timestamptz not null default now(),
 foreign key(business_id,order_id) references public.orders(business_id,id) on delete cascade
);
create table public.payment_requests (
 id uuid primary key default gen_random_uuid(), business_id uuid not null, order_id uuid not null unique,
 amount_kobo bigint not null check(amount_kobo between 0 and 2000000000), provider text not null default 'simulation' check(provider='simulation'),
 status text not null default 'pending' check(status in ('pending','paid','failed')), created_at timestamptz not null default now(),
 foreign key(business_id,order_id) references public.orders(business_id,id), unique(business_id,id)
);
create table public.payment_events (
 id uuid primary key default gen_random_uuid(), business_id uuid not null, payment_request_id uuid not null,
 event text not null check(event in ('requested','simulated_paid','simulated_failed')), simulated boolean not null default true check(simulated),
 actor_id uuid not null references auth.users, created_at timestamptz not null default now(),
 foreign key(business_id,payment_request_id) references public.payment_requests(business_id,id), unique(payment_request_id,event)
);
create index payments_business_created_idx on public.payment_requests(business_id,created_at desc,id);
create index events_business_created_idx on public.payment_events(business_id,created_at desc,id);
create table public.expenses (
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses on delete cascade,
 request_id uuid not null, description text not null check(length(description) between 2 and 240), category text not null check(length(category) between 1 and 80),
 amount_kobo bigint not null check(amount_kobo between 1 and 2000000000), spent_on date not null,
 created_at timestamptz not null default now(), unique(business_id,request_id)
);
create index expenses_business_date_idx on public.expenses(business_id,spent_on desc,id);
create table public.notifications (
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses on delete cascade,
 message text not null, created_at timestamptz not null default now()
);
create index notifications_business_created_idx on public.notifications(business_id,created_at desc,id);

-- Membership checks bypass only the membership table's own RLS, preventing recursion.
create function public.is_member(bid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.business_members where business_id=bid and user_id=(select auth.uid()));
$$;
create function public.is_manager(bid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.business_members where business_id=bid and user_id=(select auth.uid()) and role in ('owner','admin'));
$$;
alter table public.profiles enable row level security;
create policy profile_read on public.profiles for select to authenticated using(id=(select auth.uid()));
alter table public.businesses enable row level security;
create policy business_read on public.businesses for select to authenticated using(public.is_member(id));
do $$ declare t text; begin
 foreach t in array array['business_members','business_invitations','customers','orders','order_items','order_status_history','fulfilments','payment_requests','payment_events','expenses','notifications'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('create policy tenant_read on public.%I for select to authenticated using (public.is_member(business_id))',t);
 end loop;
end $$;
-- Writes are intentionally RPC-only: every function checks identity and tenant membership.
revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
revoke all on function public.is_member(uuid), public.is_manager(uuid) from public;
grant execute on function public.is_member(uuid), public.is_manager(uuid) to authenticated;
commit;
