alter table public.catalog_categories add column editorial_images jsonb not null default '[]'
  check(private.valid_editorial_images(editorial_images,business_id,1,publication_status='published'));
grant select(editorial_images) on public.catalog_categories to anon;
alter table public.orders
  add column payment_method text check(payment_method in ('bank_transfer','cod')),
  add column payment_status text not null default 'pending' check(payment_status in ('pending','paid','cod')),
  add column secondary_phone text check(secondary_phone ~ '^\+[1-9][0-9]{7,14}$');
create table public.cosmetics_order_rate_events (
  id bigint generated always as identity primary key,
  fingerprint text not null check (fingerprint ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);
create index cosmetics_order_rate_events_lookup_idx
  on public.cosmetics_order_rate_events(fingerprint, created_at desc);
alter table public.cosmetics_order_rate_events enable row level security;
revoke all on public.cosmetics_order_rate_events from public, anon, authenticated;
grant select, insert on public.cosmetics_order_rate_events to service_role;
grant usage, select on sequence public.cosmetics_order_rate_events_id_seq to service_role;

create function public.submit_cosmetics_order(
  p_request jsonb, p_key uuid, p_hash text, p_fingerprint text
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_business uuid;
  v_customer uuid;
  v_inquiry uuid;
  v_order uuid;
  v_reference text;
  v_old public.idempotency_keys%rowtype;
  v_line jsonb;
  v_item public.catalog_items%rowtype;
  v_variant public.catalog_variants%rowtype;
  v_variant_id uuid;
  v_quantity integer;
  v_price numeric(12,2);
  v_subtotal numeric(12,2) := 0;
begin
  if (select auth.jwt())->>'role' is distinct from 'service_role' then
    raise exception 'Not authorized';
  end if;
  if p_hash !~ '^[a-f0-9]{64}$' or p_key is null or p_fingerprint !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid request key';
  end if;
  select id into v_business from public.businesses where code = 'cosmetics' and status = 'active';
  if v_business is null then raise exception 'Cosmetics is unavailable'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_key::text, 0));
  select * into v_old from public.idempotency_keys where business_id = v_business and key = p_key;
  if found then
    if v_old.request_hash <> p_hash or v_old.operation <> 'cosmetics_order' then
      raise exception 'Request key was used for different details';
    end if;
    return v_old.response_reference;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_fingerprint, 1));
  if (select count(*) from public.cosmetics_order_rate_events
      where fingerprint = p_fingerprint and created_at > now() - interval '15 minutes') >= 8 then
    raise exception 'Too many requests. Please try again later';
  end if;
  insert into public.cosmetics_order_rate_events(fingerprint) values (p_fingerprint);
  if jsonb_typeof(p_request->'items') is distinct from 'array'
      or jsonb_array_length(p_request->'items') not between 1 and 20 then
    raise exception 'Choose at least one product';
  end if;
  if p_request->>'fulfillment' = 'delivery'
      and nullif(p_request->>'address', '') is null then
    raise exception 'Delivery address is required';
  end if;
  if p_request->>'fulfillment' not in ('collection','delivery','dine_in','other') then
    raise exception 'Choose a request type';
  end if;
  if p_request->>'payment_method' not in ('bank_transfer','cod') or nullif(p_request->>'address','') is null then
    raise exception 'Choose payment and delivery address';
  end if;
  -- Lock published catalogue rows while the request is priced and written.
  for v_line in select value from jsonb_array_elements(p_request->'items') loop
    v_quantity := (v_line->>'quantity')::integer;
    if v_quantity not between 1 and 30 then raise exception 'Invalid quantity'; end if;
    select * into v_item from public.catalog_items
      where id = (v_line->>'item_id')::uuid and business_id = v_business
        and item_type = 'cosmetics_product' and publication_status = 'published'
        and availability_status = 'available' for share;
    if not found then raise exception 'A product is unavailable'; end if;
    v_variant_id := nullif(v_line->>'variant_id', '')::uuid;
    if v_variant_id is null and exists (
      select 1 from public.catalog_variants where item_id = v_item.id
    ) then raise exception 'Choose an option for each product'; end if;
    if v_variant_id is not null then
      select * into v_variant from public.catalog_variants
        where id = v_variant_id and item_id = v_item.id and business_id = v_business
          and availability_status = 'available'
          and (not stock_tracking_enabled or stock_quantity >= v_quantity) for share;
      if not found then raise exception 'A product option is unavailable'; end if;
      v_price := coalesce(v_variant.promotional_price, v_variant.regular_price,
        v_item.promotional_price, v_item.regular_price);
    else
      v_price := coalesce(v_item.promotional_price, v_item.regular_price);
    end if;
    v_subtotal := v_subtotal + v_price * v_quantity;
  end loop;
  insert into public.customers (business_id, full_name, normalized_phone, email, source)
  values (v_business, p_request->>'name', p_request->>'phone',
    nullif(p_request->>'email',''), 'website')
  on conflict (business_id, normalized_phone) where status <> 'anonymized'
  do update set last_inquiry_at = now()
  returning id into v_customer;
  v_reference := 'YG-COS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.inquiries (
    business_id, customer_id, reference, inquiry_type, source,
    customer_name_snapshot, customer_phone_snapshot, customer_email_snapshot,
    message, idempotency_key
  ) values (
    v_business, v_customer, v_reference, 'cosmetics_order', 'website',
    p_request->>'name', p_request->>'phone', nullif(p_request->>'email',''),
    nullif(p_request->>'instructions',''), p_key
  ) returning id into v_inquiry;
  insert into public.orders (
    business_id, inquiry_id, customer_id, order_type, reference, status,
    fulfillment_type, requested_for, special_instructions,
    customer_name_snapshot, customer_phone_snapshot, customer_email_snapshot,
    estimated_subtotal, estimated_total, delivery_address,
    delivery_latitude, delivery_longitude, delivery_maps_url
  ) values (
    v_business, v_inquiry, v_customer, 'cosmetics', v_reference, 'new',
    p_request->>'fulfillment', nullif(p_request->>'requested_for','')::timestamptz,
    nullif(p_request->>'instructions',''), p_request->>'name', p_request->>'phone',
    nullif(p_request->>'email',''), v_subtotal, v_subtotal,
    nullif(p_request->>'address',''), nullif(p_request->>'latitude','')::numeric,
    nullif(p_request->>'longitude','')::numeric, nullif(p_request->>'maps_url','')
  ) returning id into v_order;
  for v_line in select value from jsonb_array_elements(p_request->'items') loop
    select * into v_item from public.catalog_items where id = (v_line->>'item_id')::uuid;
    v_variant_id := nullif(v_line->>'variant_id','')::uuid;
    if v_variant_id is not null then
      select * into v_variant from public.catalog_variants where id = v_variant_id;
      v_price := coalesce(v_variant.promotional_price, v_variant.regular_price,
        v_item.promotional_price, v_item.regular_price);
    else
      v_price := coalesce(v_item.promotional_price, v_item.regular_price);
    end if;
    insert into public.order_items (
      business_id, order_id, catalog_item_id, catalog_variant_id,
      item_name_snapshot, variant_name_snapshot, sku_snapshot, quantity,
      unit_price, line_total, instructions
    ) values (
      v_business, v_order, v_item.id, v_variant_id, v_item.name,
      case when v_variant_id is not null then v_variant.name else null end,
      coalesce(v_variant.sku, v_item.sku), (v_line->>'quantity')::integer,
      v_price, v_price * (v_line->>'quantity')::integer,
      nullif(v_line->>'instructions','')
    );
    v_variant := null;
  end loop;
  insert into public.inquiry_status_history (business_id, inquiry_id, to_status)
    values (v_business, v_inquiry, 'new');
  insert into public.order_status_history (business_id, order_id, to_status)
    values (v_business, v_order, 'new');
  insert into public.idempotency_keys (business_id, key, operation, request_hash, response_reference)
    values (v_business, p_key, 'cosmetics_order', p_hash, v_reference);
  update public.orders set payment_method=p_request->>'payment_method',
    secondary_phone=nullif(p_request->>'phone2',''),
    payment_status=case when p_request->>'payment_method'='cod' then 'cod' else 'pending' end
    where id=v_order;
  return v_reference;
end;
$$;
revoke all on function public.submit_cosmetics_order(jsonb, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.submit_cosmetics_order(jsonb, uuid, text, text) to service_role;


create function public.set_cosmetics_payment(p_order uuid,p_status text) returns void
language plpgsql security definer set search_path='' as $$
declare v_order public.orders%rowtype;
begin
 select * into v_order from public.orders where id=p_order for update;
 if not found or v_order.order_type<>'cosmetics' or not private.has_permission(v_order.business_id,'orders.write')
 or not private.editorial_session_ready() then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_status not in ('pending','paid','cod') then raise exception 'Invalid payment status'; end if;
 update public.orders set payment_status=p_status where id=p_order;
 insert into public.audit_logs(business_id,actor_id,action,entity_type,entity_id)
 values(v_order.business_id,auth.uid(),'cosmetics.payment.'||p_status,'orders',p_order);
end; $$;
revoke all on function public.set_cosmetics_payment(uuid,text) from public,anon;
grant execute on function public.set_cosmetics_payment(uuid,text) to authenticated;
