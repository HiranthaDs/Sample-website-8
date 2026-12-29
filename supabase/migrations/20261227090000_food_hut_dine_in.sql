-- Food Hut table service. Staff accounts use existing profiles and memberships.
insert into public.roles (code, name, description, scope, is_super_admin)
values ('restaurant_waiter', 'Restaurant waiter', 'Take and update Food Hut table orders.', 'business', false)
on conflict (code) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r cross join public.permissions p
where r.code = 'restaurant_waiter' and p.code in ('catalog.read', 'orders.read', 'orders.write')
on conflict do nothing;

create table public.restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  number text not null check (length(trim(number)) between 1 and 20),
  capacity integer check (capacity between 1 and 50),
  active boolean not null default true,
  unique (business_id, number),
  unique (id, business_id)
);
create index restaurant_tables_business_idx on public.restaurant_tables(business_id);

create table public.dining_sessions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  table_id uuid not null,
  waiter_id uuid not null references public.profiles(id) on delete restrict,
  customer_phone text,
  status text not null default 'open' check (status in ('open', 'bill_requested', 'closed', 'void')),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  revision integer not null default 1,
  foreign key (table_id, business_id) references public.restaurant_tables(id, business_id),
  unique (id, business_id),
  check ((status = 'closed') = (closed_at is not null))
);
create unique index dining_one_open_session_per_table
on public.dining_sessions(table_id) where status in ('open', 'bill_requested');
create index dining_sessions_business_status_idx on public.dining_sessions(business_id, status, opened_at desc);
create index dining_sessions_waiter_idx on public.dining_sessions(waiter_id, opened_at desc);

create table public.dining_order_rounds (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  session_id uuid not null,
  waiter_id uuid not null references public.profiles(id) on delete restrict,
  submission_key uuid not null,
  status text not null default 'submitted'
    check (status in ('submitted', 'preparing', 'ready', 'served', 'cancelled')),
  submitted_at timestamptz not null default now(),
  foreign key (session_id, business_id) references public.dining_sessions(id, business_id),
  unique (business_id, submission_key),
  unique (id, business_id)
);
create index dining_rounds_session_idx on public.dining_order_rounds(session_id, submitted_at);

create table public.dining_order_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  round_id uuid not null,
  catalog_item_id uuid not null,
  name_snapshot text not null check (length(trim(name_snapshot)) between 1 and 200),
  quantity integer not null check (quantity between 1 and 100),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  note text check (note is null or length(note) <= 500),
  status text not null default 'active' check (status in ('active', 'cancelled')),
  foreign key (round_id, business_id) references public.dining_order_rounds(id, business_id),
  foreign key (catalog_item_id, business_id) references public.catalog_items(id, business_id)
);
create index dining_items_round_idx on public.dining_order_items(round_id);

alter table public.restaurant_tables enable row level security;
alter table public.dining_sessions enable row level security;
alter table public.dining_order_rounds enable row level security;
alter table public.dining_order_items enable row level security;

create policy restaurant_tables_read on public.restaurant_tables for select to authenticated
using (private.has_permission(business_id, 'orders.read'));
create policy restaurant_tables_write on public.restaurant_tables for all to authenticated
using (private.has_permission(business_id, 'settings.write'))
with check (private.has_permission(business_id, 'settings.write'));

create policy dining_sessions_read on public.dining_sessions for select to authenticated
using (private.has_permission(business_id, 'orders.read'));
-- Order changes will use a validated transaction function in the service release.
-- No direct Data API writes are granted to dining sessions, rounds or items.
grant select on public.restaurant_tables, public.dining_sessions,
  public.dining_order_rounds, public.dining_order_items to authenticated;
grant insert, update on public.restaurant_tables to authenticated;
