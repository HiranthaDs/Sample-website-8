create table public.cosmetics_agents (
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses(id),
 name text not null check(char_length(name) between 2 and 160),slug text not null,
 country text not null check(char_length(country) between 2 and 160),
 whatsapp text not null check(whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
 phone text not null check(phone ~ '^\+[1-9][0-9]{7,14}$'),description text check(char_length(description)<=600),
 display_order integer not null default 0,publication_status text not null default 'draft' check(publication_status in ('draft','published','unpublished','archived')),
 revision integer not null default 1,created_by uuid references public.profiles(id),updated_by uuid references public.profiles(id),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(business_id,slug)
);
create index cosmetics_agents_business_idx on public.cosmetics_agents(business_id,publication_status,display_order);
alter table public.cosmetics_agents enable row level security;
revoke all on public.cosmetics_agents from public,anon,authenticated;
grant select(id,business_id,name,slug,country,whatsapp,phone,description,display_order,publication_status) on public.cosmetics_agents to anon;
grant select,insert,update on public.cosmetics_agents to authenticated;
grant all on public.cosmetics_agents to service_role;
create policy cosmetics_agents_public on public.cosmetics_agents for select to anon using(publication_status='published' and business_id in (select id from public.businesses where code='cosmetics'));
create policy cosmetics_agents_read on public.cosmetics_agents for select to authenticated using(private.has_permission(business_id,'content.read'));
create policy cosmetics_agents_insert on public.cosmetics_agents for insert to authenticated with check(private.editorial_session_ready() and private.has_permission(business_id,'content.write') and business_id in(select id from public.businesses where code='cosmetics') and (publication_status<>'published' or private.has_permission(business_id,'content.publish')));
create policy cosmetics_agents_update on public.cosmetics_agents for update to authenticated using(private.has_permission(business_id,'content.write')) with check(private.editorial_session_ready() and private.has_permission(business_id,'content.write') and business_id in(select id from public.businesses where code='cosmetics') and (publication_status<>'published' or private.has_permission(business_id,'content.publish')));
