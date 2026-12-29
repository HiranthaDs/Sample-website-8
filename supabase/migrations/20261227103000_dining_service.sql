-- Staff may read their own table visits. Cashiers may review all Food Hut visits.
delete from public.role_permissions where role_id=(select id from public.roles where code='restaurant_waiter');
insert into public.permissions(code,name) values ('dining.serve','Take table orders');
insert into public.role_permissions(role_id,permission_id)
select r.id,p.id from public.roles r cross join public.permissions p
where r.code in ('restaurant_waiter','business_admin','operations_staff') and p.code='dining.serve';

create policy dining_own_tables on public.restaurant_tables for select to authenticated
using(private.has_permission(business_id,'dining.serve'));
create policy dining_own_visits on public.dining_sessions for select to authenticated
using(waiter_id=auth.uid() and private.has_permission(business_id,'dining.serve'));
create policy dining_visible_rounds on public.dining_order_rounds for select to authenticated
using(exists(select 1 from public.dining_sessions s where s.id=session_id));
create policy dining_visible_items on public.dining_order_items for select to authenticated
using(exists(select 1 from public.dining_order_rounds r where r.id=round_id));

alter table public.dining_sessions add column waiter_name text, add column receipt_number bigint unique,
  add column total numeric(14,2), add column closed_by uuid references public.profiles;
create sequence private.dining_receipt_numbers;
alter table public.dining_order_rounds add column waiter_name text;
alter table public.dining_order_items add column regular_unit_price numeric(12,2), add column offer_title text;
alter table public.dining_sessions add column billed_table text;
create table private.dining_changes (
  request_id uuid primary key, visit_id uuid not null references public.dining_sessions,
  actor_id uuid not null references public.profiles, action text not null,
  previous_table uuid, next_table uuid, occurred_at timestamptz not null default now()
);
revoke all on private.dining_changes from public, anon, authenticated;

create function public.dining_command(action text, visit uuid, request_id uuid, expected_revision integer,
  table_number text default null, phone text default null, lines jsonb default '[]')
returns uuid language plpgsql security definer set search_path='' as $$
declare
  b uuid := (select id from public.businesses where code='restaurant');
  actor uuid := auth.uid();
  manager boolean := private.has_permission(b,'orders.write');
  ticket uuid;
  target uuid;
  prior uuid;
  s public.dining_sessions;
  product public.catalog_items;
  entry jsonb;
  qty integer;
  offer_price numeric(12,2);
  offer_label text;
begin
  if actor is null or not private.has_permission(b,'dining.serve') or not private.editorial_session_ready() then
    raise exception 'Table service access required' using errcode='42501';
  end if;
  if visit is null or request_id is null then raise exception 'Missing request reference'; end if;
  perform pg_advisory_xact_lock(hashtextextended(visit::text,0));
  select * into s from public.dining_sessions where id=visit and business_id=b for update;
  if s.id is not null and s.waiter_id<>actor and not manager then raise exception 'Table belongs to another waiter' using errcode='42501'; end if;
  if exists(select from private.dining_changes c where c.request_id=dining_command.request_id and c.visit_id=visit and c.actor_id=actor and c.action=dining_command.action) then return visit; end if;
  if action='round' then
    select session_id into prior from public.dining_order_rounds where business_id=b and submission_key=request_id and waiter_id=actor;
    if prior=visit then return visit; end if;
  end if;
  if action='close' and manager and s.status='closed' then return visit; end if;
  if s.id is not null and (s.status<>'open' or s.revision is distinct from expected_revision) then raise exception 'Table changed. Refresh before continuing.'; end if;
  if s.id is null and (action<>'round' or expected_revision<>0) then raise exception 'Open a table first'; end if;
  if s.id is null or action='move' then
    table_number:=upper(trim(table_number));
    if table_number is null or length(table_number) not between 1 and 20 then raise exception 'Enter a table number'; end if;
    insert into public.restaurant_tables(business_id,number) values(b,table_number) on conflict(business_id,number) do nothing;
    select id into strict target from public.restaurant_tables where business_id=b and number=table_number and active for update;
    if exists(select 1 from public.dining_sessions where table_id=target and status in ('open','bill_requested') and id<>visit) then raise exception 'This table is already occupied'; end if;
  end if;
  if s.id is null then
    if nullif(phone,'') is not null and phone !~ '^[+]?[0-9]{7,15}$' then raise exception 'Check the customer phone number'; end if;
    insert into public.dining_sessions(id,business_id,table_id,waiter_id,waiter_name,customer_phone)
      select visit,b,target,actor,display_name,nullif(dining_command.phone,'') from public.profiles where id=actor;
  end if;
  if action='move' then
    update public.dining_sessions set table_id=target,revision=revision+1 where id=visit;
  elsif action='close' then
    if not manager then raise exception 'Cashier access required' using errcode='42501'; end if;
    update public.dining_sessions set status='closed',closed_at=now(),closed_by=actor,receipt_number=nextval('private.dining_receipt_numbers'),
      billed_table=(select t.number from public.restaurant_tables t where t.id=s.table_id),
      total=(select sum(i.quantity*i.unit_price) from public.dining_order_items i join public.dining_order_rounds r on r.id=i.round_id where r.session_id=visit),
      revision=revision+1 where id=visit;
  elsif action='round' then
    if jsonb_typeof(lines) is distinct from 'array' or jsonb_array_length(lines) not between 1 and 60 then raise exception 'Choose 1 to 60 menu items'; end if;
    insert into public.dining_order_rounds(business_id,session_id,waiter_id,submission_key,waiter_name)
      select b,visit,actor,request_id,display_name from public.profiles where id=actor returning id into ticket;
    for entry in select value from jsonb_array_elements(lines) loop
      qty:=(entry->>'quantity')::integer;
      select * into product from public.catalog_items where id=(entry->>'id')::uuid and business_id=b
        and item_type='restaurant_item' and publication_status='published' and availability_status='available' for share;
      if product.id is null or qty is null or qty not between 1 and 100 then raise exception 'Check dish availability and quantity'; end if;
      select o.title, greatest(0,round(coalesce(o.fixed_price,product.regular_price-o.discount_amount,product.regular_price*(1-o.discount_percentage/100)),2))
        into offer_label,offer_price from public.offers o
        where o.business_id=b and o.publication_status='published' and o.starts_at<=now() and o.ends_at>now()
          and o.offer_type<>'long_stay' and coalesce(o.minimum_quantity,1)<=qty and coalesce(o.minimum_value,0)<=qty*product.regular_price
          and (o.applicable_days is null or extract(dow from now() at time zone 'Asia/Colombo')::smallint=any(o.applicable_days))
          and exists(select from public.offer_targets t where t.offer_id=o.id and
            (t.target_type='all' or t.catalog_item_id=product.id or t.category_id=product.category_id))
        order by 2,o.priority desc,o.id limit 1;
      if offer_price is null or offer_price>=coalesce(product.promotional_price,product.regular_price) then
        offer_price:=coalesce(product.promotional_price,product.regular_price); offer_label:=null;
      end if;
      insert into public.dining_order_items(business_id,round_id,catalog_item_id,name_snapshot,quantity,unit_price,note,regular_unit_price,offer_title)
        values(b,ticket,product.id,product.name,qty,offer_price,nullif(entry->>'note',''),product.regular_price,offer_label);
    end loop;
    update public.dining_sessions set revision=revision+1 where id=visit;
  else raise exception 'Unknown table action';
  end if;
  insert into private.dining_changes(request_id,visit_id,actor_id,action,previous_table,next_table)
    values(request_id,visit,actor,action,s.table_id,coalesce(target,s.table_id));
  return visit;
end;
$$;
revoke all on function public.dining_command(text,uuid,uuid,integer,text,text,jsonb) from public,anon;
grant execute on function public.dining_command(text,uuid,uuid,integer,text,text,jsonb) to authenticated;
