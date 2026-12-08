-- Yellow Girl database and authorization foundation.
-- PostgreSQL 17 / Supabase. All application tables use RLS and explicit grants.

create extension if not exists btree_gist with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated, service_role;

revoke all on schema public from public;
grant usage on schema public to anon, authenticated, service_role;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = statement_timestamp();
  return new;
end;
$$;

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code in ('restaurant', 'villa', 'cosmetics')),
  name text not null check (char_length(name) between 2 and 100),
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 2 and 100),
  phone text check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'),
  locale text not null default 'en-LK' check (locale in ('en-LK', 'si-LK', 'ta-LK')),
  status text not null default 'active' check (status in ('active', 'suspended', 'invited')),
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z][a-z0-9_]{2,49}$'),
  name text not null check (char_length(name) between 2 and 80),
  description text,
  scope text not null check (scope in ('global', 'business')),
  is_super_admin boolean not null default false,
  is_system boolean not null default true,
  created_at timestamptz not null default now(),
  constraint roles_super_admin_scope_check check (not is_super_admin or scope = 'global')
);

create table public.permissions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z][a-z0-9_.]{2,79}$'),
  name text not null check (char_length(name) between 2 and 100),
  created_at timestamptz not null default now()
);

create table public.role_permissions (
  role_id uuid not null references public.roles(id) on delete cascade,
  permission_id uuid not null references public.permissions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (role_id, permission_id)
);
create index role_permissions_permission_id_idx on public.role_permissions(permission_id);

create table public.business_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete cascade,
  role_id uuid not null references public.roles(id) on delete restrict,
  status text not null default 'active' check (status in ('invited', 'active', 'suspended')),
  invited_by uuid references public.profiles(id) on delete set null,
  invited_at timestamptz,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index business_memberships_global_user_uidx
  on public.business_memberships(user_id)
  where business_id is null;
create unique index business_memberships_business_user_uidx
  on public.business_memberships(user_id, business_id)
  where business_id is not null;
create index business_memberships_business_status_idx
  on public.business_memberships(business_id, status, user_id);
create index business_memberships_role_id_idx on public.business_memberships(role_id);

create or replace function private.validate_membership_scope()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_scope text;
  target_is_super boolean;
begin
  select r.scope, r.is_super_admin
    into target_scope, target_is_super
  from public.roles r
  where r.id = new.role_id;

  if not found then
    raise exception 'Unknown role' using errcode = '23503';
  end if;

  if target_scope = 'global' and new.business_id is not null then
    raise exception 'Global roles cannot be business scoped' using errcode = '23514';
  end if;

  if target_scope = 'business' and new.business_id is null then
    raise exception 'Business roles require a business' using errcode = '23514';
  end if;

  if target_is_super and new.business_id is not null then
    raise exception 'Super administrator membership must be global' using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger business_memberships_validate_scope
before insert or update of business_id, role_id on public.business_memberships
for each row execute function private.validate_membership_scope();

create or replace function private.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_memberships bm
    join public.roles r on r.id = bm.role_id
    join public.profiles p on p.id = bm.user_id
    where bm.user_id = (select auth.uid())
      and bm.business_id is null
      and bm.status = 'active'
      and p.status = 'active'
      and r.is_super_admin
  );
$$;

create or replace function private.has_permission(target_business_id uuid, required_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_memberships bm
    join public.roles r on r.id = bm.role_id
    join public.profiles p on p.id = bm.user_id
    left join public.role_permissions rp on rp.role_id = r.id
    left join public.permissions perm on perm.id = rp.permission_id
    where bm.user_id = (select auth.uid())
      and bm.status = 'active'
      and p.status = 'active'
      and (
        (r.is_super_admin and bm.business_id is null)
        or (
          bm.business_id = target_business_id
          and perm.code = required_permission
        )
      )
  );
$$;

revoke all on function private.is_super_admin() from public, anon;
revoke all on function private.has_permission(uuid, text) from public, anon;
grant execute on function private.is_super_admin() to authenticated, service_role;
grant execute on function private.has_permission(uuid, text) to authenticated, service_role;

create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, status)
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), ''),
    'active'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_auth_user();

create or replace function private.ensure_active_super_admin_exists()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.business_memberships bm
    join public.roles r on r.id = bm.role_id
    join public.profiles p on p.id = bm.user_id
    where bm.business_id is null
      and bm.status = 'active'
      and p.status = 'active'
      and r.is_super_admin
  ) then
    raise exception 'At least one active super administrator is required'
      using errcode = '23514';
  end if;
  return null;
end;
$$;

create constraint trigger business_memberships_keep_super_admin
after delete or update of role_id, status on public.business_memberships
deferrable initially deferred
for each row execute function private.ensure_active_super_admin_exists();

create constraint trigger profiles_keep_super_admin
after update of status or delete on public.profiles
deferrable initially deferred
for each row execute function private.ensure_active_super_admin_exists();

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  full_name text not null check (char_length(full_name) between 2 and 120),
  normalized_phone text not null check (normalized_phone ~ '^\+[1-9][0-9]{7,14}$'),
  email text check (email is null or email = lower(email)),
  source text not null check (source in ('website', 'phone', 'walk_in', 'whatsapp', 'admin')),
  status text not null default 'active' check (status in ('active', 'blocked', 'anonymized')),
  first_inquiry_at timestamptz not null default now(),
  last_inquiry_at timestamptz not null default now(),
  marketing_consent boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, business_id)
);
create unique index customers_business_phone_active_uidx
  on public.customers(business_id, normalized_phone)
  where status <> 'anonymized';
create index customers_business_last_inquiry_idx
  on public.customers(business_id, last_inquiry_at desc, id);
create index customers_business_email_idx
  on public.customers(business_id, email)
  where email is not null and status <> 'anonymized';

create table public.customer_notes (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  customer_id uuid not null,
  note text not null check (char_length(note) between 1 and 4000),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint customer_notes_customer_fkey
    foreign key (customer_id, business_id)
    references public.customers(id, business_id) on delete cascade
);
create index customer_notes_customer_created_idx
  on public.customer_notes(customer_id, created_at desc);
create index customer_notes_business_id_idx on public.customer_notes(business_id);
create index customer_notes_created_by_idx on public.customer_notes(created_by);

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  customer_id uuid not null,
  reference text not null unique check (reference ~ '^YG-[A-Z]{3}-[A-Z0-9]{8}$'),
  inquiry_type text not null check (inquiry_type in ('restaurant_order', 'villa_booking', 'cosmetics_order', 'general')),
  source text not null check (source in ('website', 'phone', 'walk_in', 'whatsapp', 'admin')),
  status text not null default 'new' check (status in ('new', 'assigned', 'follow_up', 'completed', 'cancelled')),
  assigned_to uuid references public.profiles(id) on delete set null,
  customer_name_snapshot text not null,
  customer_phone_snapshot text not null,
  customer_email_snapshot text,
  message text check (message is null or char_length(message) <= 4000),
  idempotency_key uuid,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, business_id),
  constraint inquiries_customer_fkey
    foreign key (customer_id, business_id)
    references public.customers(id, business_id) on delete restrict,
  constraint inquiries_business_idempotency_unique unique (business_id, idempotency_key)
);
create index inquiries_business_status_created_idx
  on public.inquiries(business_id, status, created_at desc, id);
create index inquiries_customer_created_idx
  on public.inquiries(customer_id, created_at desc);
create index inquiries_assigned_to_idx on public.inquiries(assigned_to) where assigned_to is not null;

create table public.inquiry_status_history (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  inquiry_id uuid not null,
  from_status text,
  to_status text not null,
  note text check (note is null or char_length(note) <= 1000),
  changed_by uuid references public.profiles(id) on delete set null,
  changed_at timestamptz not null default now(),
  constraint inquiry_status_history_inquiry_fkey
    foreign key (inquiry_id, business_id)
    references public.inquiries(id, business_id) on delete cascade
);
create index inquiry_status_history_inquiry_changed_idx
  on public.inquiry_status_history(inquiry_id, changed_at desc);
create index inquiry_status_history_business_id_idx on public.inquiry_status_history(business_id);

create table public.catalog_categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 100),
  description text,
  display_order integer not null default 0,
  publication_status text not null default 'draft'
    check (publication_status in ('draft', 'published', 'unpublished', 'archived')),
  revision integer not null default 1 check (revision > 0),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, slug),
  unique (id, business_id)
);
create index catalog_categories_public_idx
  on public.catalog_categories(business_id, display_order, id)
  where publication_status = 'published';

create table public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  category_id uuid,
  item_type text not null check (item_type in ('restaurant_item', 'cosmetics_product')),
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 160),
  sku text,
  brand text,
  short_description text check (short_description is null or char_length(short_description) <= 400),
  description text,
  regular_price numeric(12,2) not null check (regular_price >= 0),
  promotional_price numeric(12,2)
    check (promotional_price is null or (promotional_price >= 0 and promotional_price <= regular_price)),
  currency text not null default 'LKR' check (currency = 'LKR'),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  availability_status text not null default 'available'
    check (availability_status in ('available', 'unavailable', 'seasonal', 'discontinued')),
  availability_note text,
  is_featured boolean not null default false,
  display_order integer not null default 0,
  publication_status text not null default 'draft'
    check (publication_status in ('draft', 'published', 'unpublished', 'archived')),
  revision integer not null default 1 check (revision > 0),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, slug),
  unique (business_id, sku),
  unique (id, business_id),
  constraint catalog_items_category_fkey
    foreign key (category_id, business_id)
    references public.catalog_categories(id, business_id) on delete set null
);
create index catalog_items_category_id_idx on public.catalog_items(category_id);
create index catalog_items_public_listing_idx
  on public.catalog_items(business_id, item_type, display_order, id)
  where publication_status = 'published';
create index catalog_items_featured_idx
  on public.catalog_items(business_id, display_order, id)
  where publication_status = 'published' and is_featured;

create table public.catalog_variants (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  item_id uuid not null,
  name text not null check (char_length(name) between 1 and 120),
  sku text,
  attributes jsonb not null default '{}'::jsonb check (jsonb_typeof(attributes) = 'object'),
  regular_price numeric(12,2) check (regular_price is null or regular_price >= 0),
  promotional_price numeric(12,2)
    check (
      promotional_price is null
      or (
        promotional_price >= 0
        and regular_price is not null
        and promotional_price <= regular_price
      )
    ),
  availability_status text not null default 'available'
    check (availability_status in ('available', 'unavailable', 'discontinued')),
  stock_tracking_enabled boolean not null default false,
  stock_quantity integer check (stock_quantity is null or stock_quantity >= 0),
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, sku),
  unique (id, business_id),
  constraint catalog_variants_item_fkey
    foreign key (item_id, business_id)
    references public.catalog_items(id, business_id) on delete cascade,
  constraint catalog_variants_stock_check
    check ((stock_tracking_enabled and stock_quantity is not null) or not stock_tracking_enabled)
);
create index catalog_variants_item_order_idx on public.catalog_variants(item_id, display_order, id);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  inquiry_id uuid not null,
  customer_id uuid not null,
  order_type text not null check (order_type in ('restaurant', 'cosmetics')),
  reference text not null unique check (reference ~ '^YG-(RES|COS)-[A-Z0-9]{8}$'),
  status text not null default 'new'
    check (status in ('new', 'contacted', 'confirmed', 'preparing', 'processing', 'ready', 'completed', 'cancelled', 'rejected')),
  fulfillment_type text check (fulfillment_type in ('collection', 'delivery', 'dine_in', 'other')),
  requested_for timestamptz,
  special_instructions text check (special_instructions is null or char_length(special_instructions) <= 2000),
  customer_name_snapshot text not null,
  customer_phone_snapshot text not null,
  customer_email_snapshot text,
  estimated_subtotal numeric(12,2) not null check (estimated_subtotal >= 0),
  estimated_discount numeric(12,2) not null default 0 check (estimated_discount >= 0),
  estimated_total numeric(12,2) not null check (estimated_total >= 0),
  final_agreed_total numeric(12,2) check (final_agreed_total is null or final_agreed_total >= 0),
  currency text not null default 'LKR' check (currency = 'LKR'),
  staff_notes text check (staff_notes is null or char_length(staff_notes) <= 4000),
  assigned_to uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, business_id),
  constraint orders_inquiry_fkey
    foreign key (inquiry_id, business_id)
    references public.inquiries(id, business_id) on delete restrict,
  constraint orders_customer_fkey
    foreign key (customer_id, business_id)
    references public.customers(id, business_id) on delete restrict,
  constraint orders_total_check
    check (estimated_total = estimated_subtotal - estimated_discount and estimated_discount <= estimated_subtotal)
);
create index orders_business_status_created_idx
  on public.orders(business_id, status, created_at desc, id);
create index orders_customer_created_idx on public.orders(customer_id, created_at desc);
create index orders_inquiry_id_idx on public.orders(inquiry_id);
create index orders_assigned_to_idx on public.orders(assigned_to) where assigned_to is not null;

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  order_id uuid not null,
  catalog_item_id uuid,
  catalog_variant_id uuid,
  item_name_snapshot text not null,
  variant_name_snapshot text,
  sku_snapshot text,
  quantity integer not null check (quantity between 1 and 100),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  discount_amount numeric(12,2) not null default 0 check (discount_amount >= 0),
  line_total numeric(12,2) not null check (line_total >= 0),
  offer_snapshot jsonb check (offer_snapshot is null or jsonb_typeof(offer_snapshot) = 'object'),
  instructions text check (instructions is null or char_length(instructions) <= 1000),
  created_at timestamptz not null default now(),
  constraint order_items_order_fkey
    foreign key (order_id, business_id)
    references public.orders(id, business_id) on delete cascade,
  constraint order_items_catalog_item_fkey
    foreign key (catalog_item_id, business_id)
    references public.catalog_items(id, business_id) on delete set null,
  constraint order_items_catalog_variant_fkey
    foreign key (catalog_variant_id, business_id)
    references public.catalog_variants(id, business_id) on delete set null,
  constraint order_items_total_check
    check (line_total = (unit_price * quantity) - discount_amount and discount_amount <= unit_price * quantity)
);
create index order_items_order_id_idx on public.order_items(order_id);
create index order_items_business_id_idx on public.order_items(business_id);
create index order_items_catalog_item_id_idx on public.order_items(catalog_item_id) where catalog_item_id is not null;
create index order_items_catalog_variant_id_idx on public.order_items(catalog_variant_id) where catalog_variant_id is not null;

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  order_id uuid not null,
  from_status text,
  to_status text not null,
  note text check (note is null or char_length(note) <= 1000),
  changed_by uuid references public.profiles(id) on delete set null,
  changed_at timestamptz not null default now(),
  constraint order_status_history_order_fkey
    foreign key (order_id, business_id)
    references public.orders(id, business_id) on delete cascade
);
create index order_status_history_order_changed_idx
  on public.order_status_history(order_id, changed_at desc);
create index order_status_history_business_id_idx on public.order_status_history(business_id);

create table public.villa_room_types (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 160),
  short_description text check (short_description is null or char_length(short_description) <= 400),
  description text,
  regular_nightly_rate numeric(12,2) not null check (regular_nightly_rate >= 0),
  promotional_nightly_rate numeric(12,2)
    check (promotional_nightly_rate is null or (promotional_nightly_rate >= 0 and promotional_nightly_rate <= regular_nightly_rate)),
  currency text not null default 'LKR' check (currency = 'LKR'),
  max_guests smallint not null check (max_guests between 1 and 50),
  max_adults smallint not null check (max_adults between 1 and 50),
  max_children smallint not null default 0 check (max_children between 0 and 50),
  bed_configuration text,
  room_size_text text,
  availability_note text,
  is_featured boolean not null default false,
  display_order integer not null default 0,
  publication_status text not null default 'draft'
    check (publication_status in ('draft', 'published', 'unpublished', 'archived')),
  revision integer not null default 1 check (revision > 0),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, slug),
  unique (id, business_id),
  constraint villa_room_types_capacity_check
    check (max_adults <= max_guests and max_children <= max_guests)
);
create index villa_room_types_public_idx
  on public.villa_room_types(business_id, display_order, id)
  where publication_status = 'published';

create table public.villa_inventory_units (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  room_type_id uuid not null,
  code text not null check (char_length(code) between 1 and 40),
  name text not null check (char_length(name) between 1 and 100),
  status text not null default 'active' check (status in ('active', 'inactive', 'maintenance')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, code),
  unique (id, business_id),
  constraint villa_inventory_units_room_type_fkey
    foreign key (room_type_id, business_id)
    references public.villa_room_types(id, business_id) on delete restrict
);
create index villa_inventory_units_room_type_idx on public.villa_inventory_units(room_type_id, status);

create table public.villa_amenities (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  icon_name text,
  display_order integer not null default 0,
  unique (business_id, name),
  unique (id, business_id)
);

create table public.villa_room_amenities (
  room_type_id uuid not null,
  amenity_id uuid not null,
  business_id uuid not null references public.businesses(id) on delete cascade,
  primary key (room_type_id, amenity_id),
  constraint villa_room_amenities_room_fkey
    foreign key (room_type_id, business_id)
    references public.villa_room_types(id, business_id) on delete cascade,
  constraint villa_room_amenities_amenity_fkey
    foreign key (amenity_id, business_id)
    references public.villa_amenities(id, business_id) on delete cascade
);
create index villa_room_amenities_amenity_id_idx on public.villa_room_amenities(amenity_id);
create index villa_room_amenities_business_id_idx on public.villa_room_amenities(business_id);

create table public.villa_pricing_rules (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  room_type_id uuid,
  name text not null check (char_length(name) between 2 and 120),
  rule_type text not null check (rule_type in ('special_dates', 'seasonal', 'weekend', 'long_stay')),
  date_range daterange,
  applicable_days smallint[] check (
    applicable_days is null
    or applicable_days <@ array[0,1,2,3,4,5,6]::smallint[]
  ),
  nightly_rate numeric(12,2) check (nightly_rate is null or nightly_rate >= 0),
  discount_percentage numeric(5,2) check (discount_percentage is null or discount_percentage between 0 and 100),
  minimum_nights smallint check (minimum_nights is null or minimum_nights > 0),
  priority integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint villa_pricing_rules_room_type_fkey
    foreign key (room_type_id, business_id)
    references public.villa_room_types(id, business_id) on delete cascade,
  constraint villa_pricing_rules_value_check
    check (nightly_rate is not null or discount_percentage is not null)
);
create index villa_pricing_rules_room_dates_idx
  on public.villa_pricing_rules(room_type_id, priority desc)
  where is_active;
create index villa_pricing_rules_business_id_idx on public.villa_pricing_rules(business_id);

create table public.villa_bookings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  inquiry_id uuid not null,
  customer_id uuid not null,
  room_type_id uuid not null,
  inventory_unit_id uuid,
  reference text not null unique check (reference ~ '^YG-VIL-[A-Z0-9]{8}$'),
  status text not null default 'pending'
    check (status in ('pending', 'contacted', 'confirmed', 'checked_in', 'checked_out', 'cancelled', 'rejected', 'no_show')),
  check_in date not null,
  check_out date not null,
  nights integer generated always as (check_out - check_in) stored,
  stay daterange generated always as (daterange(check_in, check_out, '[)')) stored,
  adults smallint not null check (adults between 1 and 50),
  children smallint not null default 0 check (children between 0 and 50),
  customer_name_snapshot text not null,
  customer_phone_snapshot text not null,
  customer_email_snapshot text,
  country_of_residence text,
  expected_arrival_time time,
  special_requests text check (special_requests is null or char_length(special_requests) <= 2000),
  policies_accepted_at timestamptz,
  nightly_price_snapshot jsonb not null default '[]'::jsonb
    check (jsonb_typeof(nightly_price_snapshot) = 'array'),
  estimated_subtotal numeric(12,2) not null check (estimated_subtotal >= 0),
  estimated_discount numeric(12,2) not null default 0 check (estimated_discount >= 0),
  estimated_total numeric(12,2) not null check (estimated_total >= 0),
  final_agreed_total numeric(12,2) check (final_agreed_total is null or final_agreed_total >= 0),
  currency text not null default 'LKR' check (currency = 'LKR'),
  offer_snapshot jsonb check (offer_snapshot is null or jsonb_typeof(offer_snapshot) = 'object'),
  staff_notes text check (staff_notes is null or char_length(staff_notes) <= 4000),
  assigned_to uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, business_id),
  constraint villa_bookings_inquiry_fkey
    foreign key (inquiry_id, business_id)
    references public.inquiries(id, business_id) on delete restrict,
  constraint villa_bookings_customer_fkey
    foreign key (customer_id, business_id)
    references public.customers(id, business_id) on delete restrict,
  constraint villa_bookings_room_type_fkey
    foreign key (room_type_id, business_id)
    references public.villa_room_types(id, business_id) on delete restrict,
  constraint villa_bookings_inventory_unit_fkey
    foreign key (inventory_unit_id, business_id)
    references public.villa_inventory_units(id, business_id) on delete restrict,
  constraint villa_bookings_dates_check check (check_out > check_in),
  constraint villa_bookings_guests_check check ((adults + children) between 1 and 50),
  constraint villa_bookings_assignment_check
    check (status not in ('confirmed', 'checked_in') or inventory_unit_id is not null),
  constraint villa_bookings_total_check
    check (estimated_total = estimated_subtotal - estimated_discount and estimated_discount <= estimated_subtotal)
);
create index villa_bookings_business_status_checkin_idx
  on public.villa_bookings(business_id, status, check_in, id);
create index villa_bookings_unit_stay_idx
  on public.villa_bookings using gist(inventory_unit_id, stay)
  where inventory_unit_id is not null and status in ('confirmed', 'checked_in');
create index villa_bookings_customer_created_idx on public.villa_bookings(customer_id, created_at desc);
create index villa_bookings_inquiry_id_idx on public.villa_bookings(inquiry_id);
create index villa_bookings_room_type_id_idx on public.villa_bookings(room_type_id);
create index villa_bookings_assigned_to_idx on public.villa_bookings(assigned_to) where assigned_to is not null;

create table public.villa_booking_guests (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  booking_id uuid not null,
  full_name text not null check (char_length(full_name) between 2 and 120),
  guest_type text not null check (guest_type in ('adult', 'child')),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  constraint villa_booking_guests_booking_fkey
    foreign key (booking_id, business_id)
    references public.villa_bookings(id, business_id) on delete cascade
);
create index villa_booking_guests_booking_id_idx on public.villa_booking_guests(booking_id);
create index villa_booking_guests_business_id_idx on public.villa_booking_guests(business_id);

create table public.villa_booking_status_history (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  booking_id uuid not null,
  from_status text,
  to_status text not null,
  note text check (note is null or char_length(note) <= 1000),
  changed_by uuid references public.profiles(id) on delete set null,
  changed_at timestamptz not null default now(),
  constraint villa_booking_status_history_booking_fkey
    foreign key (booking_id, business_id)
    references public.villa_bookings(id, business_id) on delete cascade
);
create index villa_booking_status_history_booking_changed_idx
  on public.villa_booking_status_history(booking_id, changed_at desc);
create index villa_booking_status_history_business_id_idx on public.villa_booking_status_history(business_id);

create table public.villa_inventory_blocks (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  inventory_unit_id uuid not null,
  blocked_range daterange not null check (not isempty(blocked_range)),
  reason text not null check (char_length(reason) between 2 and 500),
  is_active boolean not null default true,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, business_id),
  constraint villa_inventory_blocks_unit_fkey
    foreign key (inventory_unit_id, business_id)
    references public.villa_inventory_units(id, business_id) on delete cascade
);
create index villa_inventory_blocks_unit_range_idx
  on public.villa_inventory_blocks using gist(inventory_unit_id, blocked_range)
  where is_active;
create index villa_inventory_blocks_business_id_idx on public.villa_inventory_blocks(business_id);

create table public.villa_inventory_reservations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  inventory_unit_id uuid not null,
  booking_id uuid,
  block_id uuid,
  reservation_type text not null check (reservation_type in ('booking', 'block')),
  reserved_range daterange not null check (not isempty(reserved_range)),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint villa_inventory_reservations_unit_fkey
    foreign key (inventory_unit_id, business_id)
    references public.villa_inventory_units(id, business_id) on delete cascade,
  constraint villa_inventory_reservations_booking_fkey
    foreign key (booking_id, business_id)
    references public.villa_bookings(id, business_id) on delete cascade,
  constraint villa_inventory_reservations_block_fkey
    foreign key (block_id, business_id)
    references public.villa_inventory_blocks(id, business_id) on delete cascade,
  constraint villa_inventory_reservations_source_check check (
    (reservation_type = 'booking' and booking_id is not null and block_id is null)
    or (reservation_type = 'block' and block_id is not null and booking_id is null)
  ),
  exclude using gist (
    inventory_unit_id with =,
    reserved_range with &&
  ) where (is_active)
);
create unique index villa_inventory_reservations_booking_uidx
  on public.villa_inventory_reservations(booking_id)
  where booking_id is not null;
create unique index villa_inventory_reservations_block_uidx
  on public.villa_inventory_reservations(block_id)
  where block_id is not null;
create index villa_inventory_reservations_business_id_idx
  on public.villa_inventory_reservations(business_id);

create or replace function private.sync_booking_reservation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.villa_inventory_reservations where booking_id = old.id;
    return old;
  end if;

  delete from public.villa_inventory_reservations where booking_id = new.id;

  if new.status in ('confirmed', 'checked_in') then
    insert into public.villa_inventory_reservations (
      business_id,
      inventory_unit_id,
      booking_id,
      reservation_type,
      reserved_range
    ) values (
      new.business_id,
      new.inventory_unit_id,
      new.id,
      'booking',
      new.stay
    );
  end if;

  return new;
end;
$$;

create trigger villa_bookings_sync_reservation
after insert or update of status, inventory_unit_id, check_in, check_out or delete
on public.villa_bookings
for each row execute function private.sync_booking_reservation();

create or replace function private.sync_inventory_block_reservation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.villa_inventory_reservations where block_id = old.id;
    return old;
  end if;

  delete from public.villa_inventory_reservations where block_id = new.id;

  if new.is_active then
    insert into public.villa_inventory_reservations (
      business_id,
      inventory_unit_id,
      block_id,
      reservation_type,
      reserved_range
    ) values (
      new.business_id,
      new.inventory_unit_id,
      new.id,
      'block',
      new.blocked_range
    );
  end if;

  return new;
end;
$$;

create trigger villa_inventory_blocks_sync_reservation
after insert or update of is_active, inventory_unit_id, blocked_range or delete
on public.villa_inventory_blocks
for each row execute function private.sync_inventory_block_reservation();

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 2 and 160),
  short_description text check (short_description is null or char_length(short_description) <= 400),
  description text,
  offer_type text not null
    check (offer_type in ('percentage', 'fixed_discount', 'fixed_price', 'quantity', 'long_stay')),
  discount_percentage numeric(5,2) check (discount_percentage is null or discount_percentage between 0 and 100),
  discount_amount numeric(12,2) check (discount_amount is null or discount_amount >= 0),
  fixed_price numeric(12,2) check (fixed_price is null or fixed_price >= 0),
  minimum_value numeric(12,2) check (minimum_value is null or minimum_value >= 0),
  minimum_quantity integer check (minimum_quantity is null or minimum_quantity > 0),
  minimum_nights integer check (minimum_nights is null or minimum_nights > 0),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  applicable_days smallint[] check (
    applicable_days is null
    or applicable_days <@ array[0,1,2,3,4,5,6]::smallint[]
  ),
  terms text,
  priority integer not null default 0,
  is_featured boolean not null default false,
  homepage_visible boolean not null default false,
  publication_status text not null default 'draft'
    check (publication_status in ('draft', 'published', 'unpublished', 'archived')),
  revision integer not null default 1 check (revision > 0),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, slug),
  unique (id, business_id),
  constraint offers_dates_check check (ends_at > starts_at),
  constraint offers_value_check check (
    num_nonnulls(discount_percentage, discount_amount, fixed_price) = 1
  )
);
create index offers_public_active_idx
  on public.offers(business_id, starts_at, ends_at, priority desc)
  where publication_status = 'published';

create table public.offer_targets (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  offer_id uuid not null,
  target_type text not null check (target_type in ('all', 'category', 'catalog_item', 'room_type')),
  category_id uuid,
  catalog_item_id uuid,
  room_type_id uuid,
  created_at timestamptz not null default now(),
  constraint offer_targets_offer_fkey
    foreign key (offer_id, business_id)
    references public.offers(id, business_id) on delete cascade,
  constraint offer_targets_category_fkey
    foreign key (category_id, business_id)
    references public.catalog_categories(id, business_id) on delete cascade,
  constraint offer_targets_catalog_item_fkey
    foreign key (catalog_item_id, business_id)
    references public.catalog_items(id, business_id) on delete cascade,
  constraint offer_targets_room_type_fkey
    foreign key (room_type_id, business_id)
    references public.villa_room_types(id, business_id) on delete cascade,
  constraint offer_targets_shape_check check (
    (target_type = 'all' and num_nonnulls(category_id, catalog_item_id, room_type_id) = 0)
    or (target_type = 'category' and category_id is not null and num_nonnulls(catalog_item_id, room_type_id) = 0)
    or (target_type = 'catalog_item' and catalog_item_id is not null and num_nonnulls(category_id, room_type_id) = 0)
    or (target_type = 'room_type' and room_type_id is not null and num_nonnulls(category_id, catalog_item_id) = 0)
  )
);
create index offer_targets_offer_id_idx on public.offer_targets(offer_id);
create index offer_targets_business_id_idx on public.offer_targets(business_id);
create index offer_targets_category_id_idx on public.offer_targets(category_id) where category_id is not null;
create index offer_targets_catalog_item_id_idx on public.offer_targets(catalog_item_id) where catalog_item_id is not null;
create index offer_targets_room_type_id_idx on public.offer_targets(room_type_id) where room_type_id is not null;

create table public.offer_applications (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  offer_id uuid,
  inquiry_id uuid,
  order_id uuid,
  booking_id uuid,
  offer_snapshot jsonb not null check (jsonb_typeof(offer_snapshot) = 'object'),
  discount_amount numeric(12,2) not null check (discount_amount >= 0),
  created_at timestamptz not null default now(),
  constraint offer_applications_offer_fkey
    foreign key (offer_id, business_id)
    references public.offers(id, business_id) on delete set null,
  constraint offer_applications_inquiry_fkey
    foreign key (inquiry_id, business_id)
    references public.inquiries(id, business_id) on delete cascade,
  constraint offer_applications_order_fkey
    foreign key (order_id, business_id)
    references public.orders(id, business_id) on delete cascade,
  constraint offer_applications_booking_fkey
    foreign key (booking_id, business_id)
    references public.villa_bookings(id, business_id) on delete cascade,
  constraint offer_applications_owner_check
    check (num_nonnulls(inquiry_id, order_id, booking_id) = 1)
);
create index offer_applications_offer_id_idx on public.offer_applications(offer_id) where offer_id is not null;
create index offer_applications_inquiry_id_idx on public.offer_applications(inquiry_id) where inquiry_id is not null;
create index offer_applications_order_id_idx on public.offer_applications(order_id) where order_id is not null;
create index offer_applications_booking_id_idx on public.offer_applications(booking_id) where booking_id is not null;
create index offer_applications_business_id_idx on public.offer_applications(business_id);

create table public.business_locations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  address_line_1 text,
  address_line_2 text,
  city text,
  district text,
  postal_code text,
  country text not null default 'Sri Lanka',
  latitude numeric(9,6) check (latitude is null or latitude between -90 and 90),
  longitude numeric(9,6) check (longitude is null or longitude between -180 and 180),
  maps_url text,
  directions_url text,
  phone text check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'),
  whatsapp_number text check (whatsapp_number is null or whatsapp_number ~ '^\+[1-9][0-9]{7,14}$'),
  email text check (email is null or email = lower(email)),
  contact_instructions text,
  is_primary boolean not null default true,
  publication_status text not null default 'draft'
    check (publication_status in ('draft', 'published', 'unpublished', 'archived')),
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, business_id)
);
create unique index business_locations_primary_uidx
  on public.business_locations(business_id)
  where is_primary and publication_status <> 'archived';
create index business_locations_public_idx
  on public.business_locations(business_id)
  where publication_status = 'published';

create table public.business_hours (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  location_id uuid not null,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  opens_at time,
  closes_at time,
  is_closed boolean not null default false,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (location_id, day_of_week),
  constraint business_hours_location_fkey
    foreign key (location_id, business_id)
    references public.business_locations(id, business_id) on delete cascade,
  constraint business_hours_time_check check (
    (is_closed and opens_at is null and closes_at is null)
    or (not is_closed and opens_at is not null and closes_at is not null and closes_at > opens_at)
  )
);
create index business_hours_business_id_idx on public.business_hours(business_id);

create table public.site_settings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete cascade,
  key text not null check (key ~ '^[a-z][a-z0-9_.]{2,79}$'),
  draft_value jsonb not null default '{}'::jsonb,
  published_value jsonb,
  publication_status text not null default 'draft'
    check (publication_status in ('draft', 'published', 'unpublished', 'archived')),
  revision integer not null default 1 check (revision > 0),
  published_revision integer,
  updated_by uuid references public.profiles(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index site_settings_global_key_uidx
  on public.site_settings(key)
  where business_id is null;
create unique index site_settings_business_key_uidx
  on public.site_settings(business_id, key)
  where business_id is not null;
create index site_settings_public_idx
  on public.site_settings(business_id, key)
  where publication_status = 'published';

create table public.page_sections (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete cascade,
  page_key text not null check (page_key ~ '^[a-z0-9/_-]{1,120}$'),
  section_key text not null check (section_key ~ '^[a-z][a-z0-9_-]{1,79}$'),
  section_type text not null
    check (section_type in ('hero', 'rich_text', 'feature_grid', 'gallery', 'faq', 'banner', 'contact', 'policy')),
  draft_content jsonb not null default '{}'::jsonb check (jsonb_typeof(draft_content) = 'object'),
  published_content jsonb check (published_content is null or jsonb_typeof(published_content) = 'object'),
  display_order integer not null default 0,
  is_visible boolean not null default true,
  publication_status text not null default 'draft'
    check (publication_status in ('draft', 'published', 'unpublished', 'archived')),
  revision integer not null default 1 check (revision > 0),
  published_revision integer,
  updated_by uuid references public.profiles(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index page_sections_global_key_uidx
  on public.page_sections(page_key, section_key)
  where business_id is null;
create unique index page_sections_business_key_uidx
  on public.page_sections(business_id, page_key, section_key)
  where business_id is not null;
create index page_sections_public_idx
  on public.page_sections(business_id, page_key, display_order, id)
  where publication_status = 'published' and is_visible;

create table public.seo_metadata (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete cascade,
  route_path text not null check (route_path like '/%'),
  title text not null check (char_length(title) between 2 and 120),
  description text check (description is null or char_length(description) <= 320),
  canonical_path text check (canonical_path is null or canonical_path like '/%'),
  noindex boolean not null default false,
  structured_data jsonb check (structured_data is null or jsonb_typeof(structured_data) = 'object'),
  publication_status text not null default 'draft'
    check (publication_status in ('draft', 'published', 'unpublished', 'archived')),
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (route_path)
);
create index seo_metadata_public_idx
  on public.seo_metadata(route_path)
  where publication_status = 'published';

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete restrict,
  bucket text not null check (bucket in ('yellow-girl-public', 'yellow-girl-drafts')),
  object_path text not null unique check (object_path !~ '[[:space:]]'),
  mime_type text not null check (mime_type in ('image/webp', 'image/jpeg', 'image/png')),
  byte_size bigint not null check (byte_size between 1 and 12582912),
  width integer not null check (width between 1 and 10000),
  height integer not null check (height between 1 and 10000),
  checksum_sha256 text check (checksum_sha256 is null or checksum_sha256 ~ '^[a-f0-9]{64}$'),
  usage_type text not null check (usage_type in ('logo', 'thumbnail', 'catalog', 'room', 'gallery', 'hero', 'social')),
  alt_text text check (alt_text is null or char_length(alt_text) <= 300),
  publication_status text not null default 'draft'
    check (publication_status in ('draft', 'published', 'unpublished', 'archived')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, business_id)
);
create unique index media_assets_business_checksum_uidx
  on public.media_assets(business_id, checksum_sha256)
  where checksum_sha256 is not null and publication_status <> 'archived';
create index media_assets_business_status_created_idx
  on public.media_assets(business_id, publication_status, created_at desc, id);

create table public.media_variants (
  id uuid primary key default gen_random_uuid(),
  media_asset_id uuid not null references public.media_assets(id) on delete cascade,
  variant_type text not null check (variant_type in ('thumbnail', 'main')),
  object_path text not null unique,
  mime_type text not null check (mime_type in ('image/webp', 'image/jpeg', 'image/png')),
  byte_size bigint not null check (byte_size > 0),
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  created_at timestamptz not null default now(),
  unique (media_asset_id, variant_type)
);
create index media_variants_media_asset_id_idx on public.media_variants(media_asset_id);

create table public.media_references (
  id uuid primary key default gen_random_uuid(),
  media_asset_id uuid not null references public.media_assets(id) on delete restrict,
  business_id uuid references public.businesses(id) on delete restrict,
  entity_type text not null check (entity_type in ('site', 'category', 'catalog_item', 'room_type', 'offer', 'location')),
  entity_id uuid,
  field_key text not null check (field_key ~ '^[a-z][a-z0-9_]{1,79}$'),
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index media_references_asset_id_idx on public.media_references(media_asset_id);
create index media_references_entity_idx on public.media_references(entity_type, entity_id, field_key);
create index media_references_business_id_idx on public.media_references(business_id);

create table public.publication_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete restrict,
  entity_type text not null,
  entity_id uuid,
  requested_revision integer not null check (requested_revision > 0),
  deployed_revision integer,
  status text not null check (status in ('saved', 'pending', 'building', 'live', 'failed')),
  deployment_id text,
  error_code text,
  requested_by uuid not null references public.profiles(id) on delete restrict,
  requested_at timestamptz not null default now(),
  deployed_at timestamptz,
  updated_at timestamptz not null default now()
);
create index publication_events_business_status_idx
  on public.publication_events(business_id, status, requested_at desc, id);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete restrict,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null check (action ~ '^[a-z][a-z0-9_.]{2,119}$'),
  entity_type text not null check (char_length(entity_type) between 2 and 80),
  entity_id uuid,
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);
create index audit_logs_business_created_idx
  on public.audit_logs(business_id, created_at desc, id);
create index audit_logs_actor_created_idx
  on public.audit_logs(actor_id, created_at desc, id)
  where actor_id is not null;

create table public.idempotency_keys (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  key uuid not null,
  operation text not null check (operation in ('restaurant_order', 'villa_booking', 'cosmetics_order', 'general_inquiry')),
  request_hash text not null check (request_hash ~ '^[a-f0-9]{64}$'),
  response_reference text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  unique (business_id, key)
);
create index idempotency_keys_expiry_idx on public.idempotency_keys(expires_at);

-- Common timestamp triggers.
do $$
declare
  target_table regclass;
begin
  foreach target_table in array array[
    'public.businesses'::regclass,
    'public.profiles'::regclass,
    'public.business_memberships'::regclass,
    'public.customers'::regclass,
    'public.inquiries'::regclass,
    'public.catalog_categories'::regclass,
    'public.catalog_items'::regclass,
    'public.catalog_variants'::regclass,
    'public.orders'::regclass,
    'public.villa_room_types'::regclass,
    'public.villa_inventory_units'::regclass,
    'public.villa_pricing_rules'::regclass,
    'public.villa_bookings'::regclass,
    'public.villa_inventory_blocks'::regclass,
    'public.villa_inventory_reservations'::regclass,
    'public.offers'::regclass,
    'public.business_locations'::regclass,
    'public.business_hours'::regclass,
    'public.site_settings'::regclass,
    'public.page_sections'::regclass,
    'public.seo_metadata'::regclass,
    'public.media_assets'::regclass,
    'public.publication_events'::regclass
  ]
  loop
    execute format(
      'create trigger set_updated_at before update on %s for each row execute function private.set_updated_at()',
      target_table
    );
  end loop;
end;
$$;

-- Seed immutable businesses, roles, permissions, and role mappings.
insert into public.businesses (code, name) values
  ('restaurant', 'Yellow Girl Restaurant'),
  ('villa', 'Yellow Girl Villa'),
  ('cosmetics', 'Yellow Girl Cosmetics');

insert into public.roles (code, name, description, scope, is_super_admin) values
  ('super_admin', 'Super administrator', 'Global owner access across all businesses.', 'global', true),
  ('business_admin', 'Business administrator', 'Full operational and content access to one business.', 'business', false),
  ('operations_staff', 'Operations staff', 'Customers, inquiries, orders, and bookings.', 'business', false),
  ('content_editor', 'Content editor', 'Catalogue, offers, media, and website content.', 'business', false),
  ('viewer', 'Viewer', 'Read-only operational and reporting access.', 'business', false);

insert into public.permissions (code, name) values
  ('users.manage', 'Manage administrators and roles'),
  ('audit.read', 'Read audit activity'),
  ('customers.read', 'Read customers'),
  ('customers.write', 'Create and update customers'),
  ('inquiries.read', 'Read inquiries'),
  ('inquiries.write', 'Manage inquiries'),
  ('catalog.read', 'Read catalogue drafts'),
  ('catalog.write', 'Manage catalogue'),
  ('orders.read', 'Read orders'),
  ('orders.write', 'Manage orders'),
  ('bookings.read', 'Read bookings'),
  ('bookings.write', 'Manage bookings and inventory'),
  ('offers.read', 'Read offers'),
  ('offers.write', 'Manage offers'),
  ('content.read', 'Read content drafts'),
  ('content.write', 'Manage content and locations'),
  ('content.publish', 'Publish website content'),
  ('media.read', 'Read media library'),
  ('media.write', 'Manage media'),
  ('reports.read', 'Read reports and exports'),
  ('settings.read', 'Read business settings'),
  ('settings.write', 'Manage business settings');

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
cross join public.permissions p
where r.code in ('super_admin', 'business_admin')
  and (r.code = 'super_admin' or p.code not in ('users.manage', 'audit.read'));

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.code in (
  'customers.read', 'customers.write', 'inquiries.read', 'inquiries.write',
  'orders.read', 'orders.write', 'bookings.read', 'bookings.write',
  'catalog.read', 'offers.read', 'content.read', 'media.read',
  'reports.read', 'settings.read'
)
where r.code = 'operations_staff';

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.code in (
  'catalog.read', 'catalog.write', 'offers.read', 'offers.write',
  'content.read', 'content.write', 'content.publish',
  'media.read', 'media.write', 'settings.read'
)
where r.code = 'content_editor';

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.code in (
  'customers.read', 'inquiries.read', 'catalog.read', 'orders.read',
  'bookings.read', 'offers.read', 'content.read', 'media.read',
  'reports.read', 'settings.read'
)
where r.code = 'viewer';

-- Row level security is deny-by-default. Anonymous access exists only for
-- explicitly granted published columns below.
do $$
declare
  target_table regclass;
begin
  foreach target_table in array array[
    'public.businesses'::regclass,
    'public.profiles'::regclass,
    'public.roles'::regclass,
    'public.permissions'::regclass,
    'public.role_permissions'::regclass,
    'public.business_memberships'::regclass,
    'public.customers'::regclass,
    'public.customer_notes'::regclass,
    'public.inquiries'::regclass,
    'public.inquiry_status_history'::regclass,
    'public.catalog_categories'::regclass,
    'public.catalog_items'::regclass,
    'public.catalog_variants'::regclass,
    'public.orders'::regclass,
    'public.order_items'::regclass,
    'public.order_status_history'::regclass,
    'public.villa_room_types'::regclass,
    'public.villa_inventory_units'::regclass,
    'public.villa_amenities'::regclass,
    'public.villa_room_amenities'::regclass,
    'public.villa_pricing_rules'::regclass,
    'public.villa_bookings'::regclass,
    'public.villa_booking_guests'::regclass,
    'public.villa_booking_status_history'::regclass,
    'public.villa_inventory_blocks'::regclass,
    'public.villa_inventory_reservations'::regclass,
    'public.offers'::regclass,
    'public.offer_targets'::regclass,
    'public.offer_applications'::regclass,
    'public.business_locations'::regclass,
    'public.business_hours'::regclass,
    'public.site_settings'::regclass,
    'public.page_sections'::regclass,
    'public.seo_metadata'::regclass,
    'public.media_assets'::regclass,
    'public.media_variants'::regclass,
    'public.media_references'::regclass,
    'public.publication_events'::regclass,
    'public.audit_logs'::regclass,
    'public.idempotency_keys'::regclass
  ]
  loop
    execute format('alter table %s enable row level security', target_table);
  end loop;
end;
$$;

create policy businesses_public_read on public.businesses
for select to anon, authenticated
using (status = 'active');

create policy businesses_admin_update on public.businesses
for update to authenticated
using (private.has_permission(id, 'settings.write'))
with check (private.has_permission(id, 'settings.write'));

create policy profiles_self_or_super_read on public.profiles
for select to authenticated
using (id = (select auth.uid()) or private.is_super_admin());

create policy profiles_self_or_super_update on public.profiles
for update to authenticated
using (id = (select auth.uid()) or private.is_super_admin())
with check (id = (select auth.uid()) or private.is_super_admin());

create policy roles_authenticated_read on public.roles
for select to authenticated using (true);
create policy permissions_authenticated_read on public.permissions
for select to authenticated using (true);
create policy role_permissions_authenticated_read on public.role_permissions
for select to authenticated using (true);

create policy memberships_self_or_super_read on public.business_memberships
for select to authenticated
using (user_id = (select auth.uid()) or private.is_super_admin());
create policy memberships_super_insert on public.business_memberships
for insert to authenticated with check (private.is_super_admin());
create policy memberships_super_update on public.business_memberships
for update to authenticated using (private.is_super_admin()) with check (private.is_super_admin());
create policy memberships_super_delete on public.business_memberships
for delete to authenticated using (private.is_super_admin());

create policy customers_read on public.customers
for select to authenticated using (private.has_permission(business_id, 'customers.read'));
create policy customers_insert on public.customers
for insert to authenticated with check (private.has_permission(business_id, 'customers.write'));
create policy customers_update on public.customers
for update to authenticated
using (private.has_permission(business_id, 'customers.write'))
with check (private.has_permission(business_id, 'customers.write'));

create policy customer_notes_read on public.customer_notes
for select to authenticated using (private.has_permission(business_id, 'customers.read'));
create policy customer_notes_insert on public.customer_notes
for insert to authenticated with check (
  private.has_permission(business_id, 'customers.write')
  and created_by = (select auth.uid())
);

create policy inquiries_read on public.inquiries
for select to authenticated using (private.has_permission(business_id, 'inquiries.read'));
create policy inquiries_insert on public.inquiries
for insert to authenticated with check (private.has_permission(business_id, 'inquiries.write'));
create policy inquiries_update on public.inquiries
for update to authenticated
using (private.has_permission(business_id, 'inquiries.write'))
with check (private.has_permission(business_id, 'inquiries.write'));
create policy inquiry_history_read on public.inquiry_status_history
for select to authenticated using (private.has_permission(business_id, 'inquiries.read'));

create policy catalog_categories_public_read on public.catalog_categories
for select to anon using (publication_status = 'published');
create policy catalog_categories_admin_read on public.catalog_categories
for select to authenticated using (
  publication_status = 'published' or private.has_permission(business_id, 'catalog.read')
);
create policy catalog_categories_admin_insert on public.catalog_categories
for insert to authenticated with check (private.has_permission(business_id, 'catalog.write'));
create policy catalog_categories_admin_update on public.catalog_categories
for update to authenticated
using (private.has_permission(business_id, 'catalog.write'))
with check (private.has_permission(business_id, 'catalog.write'));
create policy catalog_categories_admin_delete on public.catalog_categories
for delete to authenticated using (private.has_permission(business_id, 'catalog.write'));

create policy catalog_items_public_read on public.catalog_items
for select to anon using (publication_status = 'published');
create policy catalog_items_admin_read on public.catalog_items
for select to authenticated using (
  publication_status = 'published' or private.has_permission(business_id, 'catalog.read')
);
create policy catalog_items_admin_insert on public.catalog_items
for insert to authenticated with check (private.has_permission(business_id, 'catalog.write'));
create policy catalog_items_admin_update on public.catalog_items
for update to authenticated
using (private.has_permission(business_id, 'catalog.write'))
with check (private.has_permission(business_id, 'catalog.write'));
create policy catalog_items_admin_delete on public.catalog_items
for delete to authenticated using (private.has_permission(business_id, 'catalog.write'));

create policy catalog_variants_public_read on public.catalog_variants
for select to anon using (
  exists (
    select 1 from public.catalog_items i
    where i.id = catalog_variants.item_id and i.publication_status = 'published'
  )
);
create policy catalog_variants_admin_read on public.catalog_variants
for select to authenticated using (private.has_permission(business_id, 'catalog.read'));
create policy catalog_variants_admin_insert on public.catalog_variants
for insert to authenticated with check (private.has_permission(business_id, 'catalog.write'));
create policy catalog_variants_admin_update on public.catalog_variants
for update to authenticated
using (private.has_permission(business_id, 'catalog.write'))
with check (private.has_permission(business_id, 'catalog.write'));
create policy catalog_variants_admin_delete on public.catalog_variants
for delete to authenticated using (private.has_permission(business_id, 'catalog.write'));

create policy orders_read on public.orders
for select to authenticated using (private.has_permission(business_id, 'orders.read'));
create policy orders_insert on public.orders
for insert to authenticated with check (private.has_permission(business_id, 'orders.write'));
create policy orders_update on public.orders
for update to authenticated
using (private.has_permission(business_id, 'orders.write'))
with check (private.has_permission(business_id, 'orders.write'));
create policy order_items_read on public.order_items
for select to authenticated using (private.has_permission(business_id, 'orders.read'));
create policy order_items_insert on public.order_items
for insert to authenticated with check (private.has_permission(business_id, 'orders.write'));
create policy order_history_read on public.order_status_history
for select to authenticated using (private.has_permission(business_id, 'orders.read'));

create policy villa_room_types_public_read on public.villa_room_types
for select to anon using (publication_status = 'published');
create policy villa_room_types_admin_read on public.villa_room_types
for select to authenticated using (
  publication_status = 'published' or private.has_permission(business_id, 'catalog.read')
);
create policy villa_room_types_admin_insert on public.villa_room_types
for insert to authenticated with check (private.has_permission(business_id, 'catalog.write'));
create policy villa_room_types_admin_update on public.villa_room_types
for update to authenticated
using (private.has_permission(business_id, 'catalog.write'))
with check (private.has_permission(business_id, 'catalog.write'));
create policy villa_room_types_admin_delete on public.villa_room_types
for delete to authenticated using (private.has_permission(business_id, 'catalog.write'));

create policy villa_units_read on public.villa_inventory_units
for select to authenticated using (private.has_permission(business_id, 'bookings.read'));
create policy villa_units_write on public.villa_inventory_units
for all to authenticated
using (private.has_permission(business_id, 'bookings.write'))
with check (private.has_permission(business_id, 'bookings.write'));
create policy villa_amenities_public_read on public.villa_amenities
for select to anon using (true);
create policy villa_amenities_admin_read on public.villa_amenities
for select to authenticated using (true);
create policy villa_amenities_write on public.villa_amenities
for all to authenticated
using (private.has_permission(business_id, 'catalog.write'))
with check (private.has_permission(business_id, 'catalog.write'));
create policy villa_room_amenities_public_read on public.villa_room_amenities
for select to anon using (
  exists (
    select 1 from public.villa_room_types rt
    where rt.id = villa_room_amenities.room_type_id and rt.publication_status = 'published'
  )
);
create policy villa_room_amenities_admin_read on public.villa_room_amenities
for select to authenticated using (private.has_permission(business_id, 'catalog.read'));
create policy villa_room_amenities_write on public.villa_room_amenities
for all to authenticated
using (private.has_permission(business_id, 'catalog.write'))
with check (private.has_permission(business_id, 'catalog.write'));
create policy villa_pricing_rules_read on public.villa_pricing_rules
for select to authenticated using (private.has_permission(business_id, 'bookings.read'));
create policy villa_pricing_rules_write on public.villa_pricing_rules
for all to authenticated
using (private.has_permission(business_id, 'bookings.write'))
with check (private.has_permission(business_id, 'bookings.write'));

create policy villa_bookings_read on public.villa_bookings
for select to authenticated using (private.has_permission(business_id, 'bookings.read'));
create policy villa_bookings_insert on public.villa_bookings
for insert to authenticated with check (private.has_permission(business_id, 'bookings.write'));
create policy villa_bookings_update on public.villa_bookings
for update to authenticated
using (private.has_permission(business_id, 'bookings.write'))
with check (private.has_permission(business_id, 'bookings.write'));
create policy villa_booking_guests_read on public.villa_booking_guests
for select to authenticated using (private.has_permission(business_id, 'bookings.read'));
create policy villa_booking_guests_write on public.villa_booking_guests
for all to authenticated
using (private.has_permission(business_id, 'bookings.write'))
with check (private.has_permission(business_id, 'bookings.write'));
create policy villa_booking_history_read on public.villa_booking_status_history
for select to authenticated using (private.has_permission(business_id, 'bookings.read'));
create policy villa_blocks_read on public.villa_inventory_blocks
for select to authenticated using (private.has_permission(business_id, 'bookings.read'));
create policy villa_blocks_write on public.villa_inventory_blocks
for all to authenticated
using (private.has_permission(business_id, 'bookings.write'))
with check (private.has_permission(business_id, 'bookings.write'));
create policy villa_reservations_read on public.villa_inventory_reservations
for select to authenticated using (private.has_permission(business_id, 'bookings.read'));

create policy offers_public_read on public.offers
for select to anon using (
  publication_status = 'published' and starts_at <= now() and ends_at > now()
);
create policy offers_admin_read on public.offers
for select to authenticated using (
  publication_status = 'published' or private.has_permission(business_id, 'offers.read')
);
create policy offers_admin_write on public.offers
for all to authenticated
using (private.has_permission(business_id, 'offers.write'))
with check (private.has_permission(business_id, 'offers.write'));
create policy offer_targets_public_read on public.offer_targets
for select to anon using (
  exists (
    select 1 from public.offers o
    where o.id = offer_targets.offer_id
      and o.publication_status = 'published'
      and o.starts_at <= now()
      and o.ends_at > now()
  )
);
create policy offer_targets_admin_read on public.offer_targets
for select to authenticated using (private.has_permission(business_id, 'offers.read'));
create policy offer_targets_admin_write on public.offer_targets
for all to authenticated
using (private.has_permission(business_id, 'offers.write'))
with check (private.has_permission(business_id, 'offers.write'));
create policy offer_applications_read on public.offer_applications
for select to authenticated using (
  private.has_permission(business_id, 'orders.read')
  or private.has_permission(business_id, 'bookings.read')
);

create policy locations_public_read on public.business_locations
for select to anon using (publication_status = 'published');
create policy locations_admin_read on public.business_locations
for select to authenticated using (
  publication_status = 'published' or private.has_permission(business_id, 'content.read')
);
create policy locations_admin_write on public.business_locations
for all to authenticated
using (private.has_permission(business_id, 'content.write'))
with check (private.has_permission(business_id, 'content.write'));
create policy business_hours_public_read on public.business_hours
for select to anon using (
  exists (
    select 1 from public.business_locations l
    where l.id = business_hours.location_id and l.publication_status = 'published'
  )
);
create policy business_hours_admin_read on public.business_hours
for select to authenticated using (private.has_permission(business_id, 'content.read'));
create policy business_hours_admin_write on public.business_hours
for all to authenticated
using (private.has_permission(business_id, 'content.write'))
with check (private.has_permission(business_id, 'content.write'));

create policy site_settings_public_read on public.site_settings
for select to anon using (publication_status = 'published');
create policy site_settings_admin_read on public.site_settings
for select to authenticated using (
  publication_status = 'published'
  or private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.read'))
);
create policy site_settings_admin_write on public.site_settings
for all to authenticated
using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
)
with check (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
);

create policy page_sections_public_read on public.page_sections
for select to anon using (publication_status = 'published' and is_visible);
create policy page_sections_admin_read on public.page_sections
for select to authenticated using (
  (publication_status = 'published' and is_visible)
  or private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.read'))
);
create policy page_sections_admin_write on public.page_sections
for all to authenticated
using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
)
with check (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
);

create policy seo_public_read on public.seo_metadata
for select to anon using (publication_status = 'published' and not noindex);
create policy seo_admin_read on public.seo_metadata
for select to authenticated using (
  publication_status = 'published'
  or private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.read'))
);
create policy seo_admin_write on public.seo_metadata
for all to authenticated
using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
)
with check (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
);

create policy media_assets_public_read on public.media_assets
for select to anon using (publication_status = 'published' and bucket = 'yellow-girl-public');
create policy media_assets_admin_read on public.media_assets
for select to authenticated using (
  publication_status = 'published'
  or private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'media.read'))
);
create policy media_assets_admin_write on public.media_assets
for all to authenticated
using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'media.write'))
)
with check (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'media.write'))
);
create policy media_variants_public_read on public.media_variants
for select to anon using (
  exists (
    select 1 from public.media_assets a
    where a.id = media_variants.media_asset_id
      and a.publication_status = 'published'
      and a.bucket = 'yellow-girl-public'
  )
);
create policy media_variants_admin_read on public.media_variants
for select to authenticated using (
  exists (
    select 1 from public.media_assets a
    where a.id = media_variants.media_asset_id
      and (
        private.is_super_admin()
        or (a.business_id is not null and private.has_permission(a.business_id, 'media.read'))
      )
  )
);
create policy media_references_public_read on public.media_references
for select to anon using (
  exists (
    select 1 from public.media_assets a
    where a.id = media_references.media_asset_id
      and a.publication_status = 'published'
      and a.bucket = 'yellow-girl-public'
  )
);
create policy media_references_admin_read on public.media_references
for select to authenticated using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'media.read'))
);
create policy media_references_admin_write on public.media_references
for all to authenticated
using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'media.write'))
)
with check (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'media.write'))
);

create policy publication_events_read on public.publication_events
for select to authenticated using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.read'))
);
create policy audit_logs_read on public.audit_logs
for select to authenticated using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'audit.read'))
);

-- Explicit Data API privileges. Public roles receive only published-safe columns.
grant select on public.businesses to anon, authenticated;
grant update (name, status) on public.businesses to authenticated;

grant select on public.profiles, public.roles, public.permissions, public.role_permissions,
  public.business_memberships to authenticated;
grant update (display_name, phone, locale) on public.profiles to authenticated;
grant insert, update, delete on public.business_memberships to authenticated;

grant select, insert, update on public.customers, public.inquiries to authenticated;
grant select, insert on public.customer_notes to authenticated;
grant select on public.inquiry_status_history to authenticated;

grant select (
  id, business_id, slug, name, description, display_order, publication_status, updated_at
) on public.catalog_categories to anon;
grant select on public.catalog_categories to authenticated;
grant insert, update, delete on public.catalog_categories to authenticated;
grant select (
  id, business_id, category_id, item_type, slug, name, sku, brand,
  short_description, description, regular_price, promotional_price, currency,
  details, availability_status, availability_note, is_featured, display_order,
  publication_status, published_at, updated_at
) on public.catalog_items to anon;
grant select on public.catalog_items to authenticated;
grant insert, update, delete on public.catalog_items to authenticated;
grant select (
  id, business_id, item_id, name, sku, attributes, regular_price,
  promotional_price, availability_status, stock_tracking_enabled,
  stock_quantity, display_order
) on public.catalog_variants to anon;
grant select, insert, update, delete on public.catalog_variants to authenticated;

grant select, insert, update on public.orders to authenticated;
grant select, insert on public.order_items to authenticated;
grant select on public.order_status_history to authenticated;

grant select (
  id, business_id, slug, name, short_description, description,
  regular_nightly_rate, promotional_nightly_rate, currency,
  max_guests, max_adults, max_children, bed_configuration, room_size_text,
  availability_note, is_featured, display_order, publication_status,
  published_at, updated_at
) on public.villa_room_types to anon;
grant select, insert, update, delete on public.villa_room_types to authenticated;
grant select, insert, update, delete on public.villa_inventory_units,
  public.villa_amenities, public.villa_room_amenities, public.villa_pricing_rules to authenticated;
grant select (id, business_id, name, icon_name, display_order) on public.villa_amenities to anon;
grant select (room_type_id, amenity_id, business_id) on public.villa_room_amenities to anon;
grant select, insert, update on public.villa_bookings to authenticated;
grant select, insert, update, delete on public.villa_booking_guests,
  public.villa_inventory_blocks to authenticated;
grant select on public.villa_booking_status_history,
  public.villa_inventory_reservations to authenticated;

grant select (
  id, business_id, slug, title, short_description, description, offer_type,
  discount_percentage, discount_amount, fixed_price, minimum_value,
  minimum_quantity, minimum_nights, starts_at, ends_at, applicable_days,
  terms, priority, is_featured, homepage_visible, publication_status, updated_at
) on public.offers to anon;
grant select, insert, update, delete on public.offers to authenticated;
grant select (id, business_id, offer_id, target_type, category_id, catalog_item_id, room_type_id)
  on public.offer_targets to anon;
grant select, insert, update, delete on public.offer_targets to authenticated;
grant select on public.offer_applications to authenticated;

grant select (
  id, business_id, name, address_line_1, address_line_2, city, district,
  postal_code, country, latitude, longitude, maps_url, directions_url,
  phone, whatsapp_number, email, contact_instructions, is_primary,
  publication_status, updated_at
) on public.business_locations to anon;
grant select, insert, update, delete on public.business_locations to authenticated;
grant select (id, business_id, location_id, day_of_week, opens_at, closes_at, is_closed, note)
  on public.business_hours to anon;
grant select, insert, update, delete on public.business_hours to authenticated;
grant select (id, business_id, key, published_value, publication_status, published_revision, published_at)
  on public.site_settings to anon;
grant select, insert, update, delete on public.site_settings to authenticated;
grant select (
  id, business_id, page_key, section_key, section_type, published_content,
  display_order, is_visible, publication_status, published_revision, published_at
) on public.page_sections to anon;
grant select, insert, update, delete on public.page_sections to authenticated;
grant select (
  id, business_id, route_path, title, description, canonical_path,
  noindex, structured_data, publication_status
) on public.seo_metadata to anon;
grant select, insert, update, delete on public.seo_metadata to authenticated;

grant select (
  id, business_id, bucket, object_path, mime_type, byte_size, width, height,
  usage_type, alt_text, publication_status, created_at, updated_at
) on public.media_assets to anon;
grant select, insert, update, delete on public.media_assets to authenticated;
grant select on public.media_variants, public.media_references to anon, authenticated;
grant insert, update, delete on public.media_variants, public.media_references to authenticated;
grant select on public.publication_events, public.audit_logs to authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Storage buckets and object policies. Deletion must still use the Storage API.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'yellow-girl-public',
    'yellow-girl-public',
    true,
    12582912,
    array['image/webp', 'image/jpeg', 'image/png']
  ),
  (
    'yellow-girl-drafts',
    'yellow-girl-drafts',
    false,
    12582912,
    array['image/webp', 'image/jpeg', 'image/png']
  )
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function private.storage_business_id(object_name text)
returns uuid
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  first_segment text;
begin
  first_segment := split_part(object_name, '/', 1);
  if first_segment ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
    return first_segment::uuid;
  end if;
  return null;
end;
$$;
grant execute on function private.storage_business_id(text) to authenticated, service_role;

create policy storage_drafts_read on storage.objects
for select to authenticated
using (
  bucket_id = 'yellow-girl-drafts'
  and private.has_permission(private.storage_business_id(name), 'media.read')
);
create policy storage_drafts_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'yellow-girl-drafts'
  and private.has_permission(private.storage_business_id(name), 'media.write')
);
create policy storage_drafts_update on storage.objects
for update to authenticated
using (
  bucket_id = 'yellow-girl-drafts'
  and private.has_permission(private.storage_business_id(name), 'media.write')
)
with check (
  bucket_id = 'yellow-girl-drafts'
  and private.has_permission(private.storage_business_id(name), 'media.write')
);
create policy storage_drafts_delete on storage.objects
for delete to authenticated
using (
  bucket_id = 'yellow-girl-drafts'
  and private.has_permission(private.storage_business_id(name), 'media.write')
);
create policy storage_public_admin_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'yellow-girl-public'
  and private.has_permission(private.storage_business_id(name), 'media.write')
);
create policy storage_public_admin_update on storage.objects
for update to authenticated
using (
  bucket_id = 'yellow-girl-public'
  and private.has_permission(private.storage_business_id(name), 'media.write')
)
with check (
  bucket_id = 'yellow-girl-public'
  and private.has_permission(private.storage_business_id(name), 'media.write')
);
create policy storage_public_admin_delete on storage.objects
for delete to authenticated
using (
  bucket_id = 'yellow-girl-public'
  and private.has_permission(private.storage_business_id(name), 'media.write')
);
