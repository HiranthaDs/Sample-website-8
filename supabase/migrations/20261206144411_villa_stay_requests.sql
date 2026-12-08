-- Public stay requests are submitted only through the server-held secret key.
-- One database transaction creates the customer, inquiry, booking and histories.
create table public.villa_stay_rate_events (
  id bigint generated always as identity primary key,
  fingerprint text not null check (fingerprint ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);
create index villa_stay_rate_events_lookup_idx on public.villa_stay_rate_events(fingerprint, created_at desc);
alter table public.villa_stay_rate_events enable row level security;
revoke all on public.villa_stay_rate_events from public, anon, authenticated;
grant select, insert on public.villa_stay_rate_events to service_role;

create function public.submit_villa_stay(p_request jsonb, p_key uuid, p_hash text, p_fingerprint text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_business uuid;
  v_room public.villa_room_types%rowtype;
  v_customer uuid;
  v_inquiry uuid;
  v_booking uuid;
  v_reference text;
  v_old public.idempotency_keys%rowtype;
  v_nights integer;
  v_rate numeric(12,2);
  v_subtotal numeric(12,2);
  v_days jsonb;
begin
  if (select auth.jwt())->>'role' is distinct from 'service_role' then
    raise exception 'Not authorized';
  end if;
  if p_hash !~ '^[a-f0-9]{64}$' or p_key is null then raise exception 'Invalid request key'; end if;
  if p_fingerprint !~ '^[a-f0-9]{64}$' then raise exception 'Invalid request source'; end if;
  select id into v_business from public.businesses where code = 'villa' and status = 'active';
  if v_business is null then raise exception 'Villa is unavailable'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_key::text, 0));
  select * into v_old from public.idempotency_keys where business_id = v_business and key = p_key;
  if found then
    if v_old.request_hash <> p_hash or v_old.operation <> 'villa_booking' then
      raise exception 'Request key was used for different details';
    end if;
    return v_old.response_reference;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_fingerprint, 1));
  if (select count(*) from public.villa_stay_rate_events
      where fingerprint = p_fingerprint and created_at > now() - interval '15 minutes') >= 8
    then raise exception 'Too many requests. Please try again later'; end if;
  insert into public.villa_stay_rate_events(fingerprint) values (p_fingerprint);
  select * into v_room from public.villa_room_types
  where id = (p_request->>'room_id')::uuid and business_id = v_business
    and publication_status = 'published';
  if not found then raise exception 'Room is unavailable'; end if;
  v_nights := (p_request->>'check_out')::date - (p_request->>'check_in')::date;
  if v_nights < 1 or v_nights > 30 or (p_request->>'check_in')::date <
      (now() at time zone 'Asia/Colombo')::date then raise exception 'Invalid stay dates'; end if;
  if (p_request->>'adults')::integer < 1 or (p_request->>'adults')::integer > v_room.max_adults
    or (p_request->>'children')::integer < 0 or (p_request->>'children')::integer > v_room.max_children
    or (p_request->>'adults')::integer + (p_request->>'children')::integer > v_room.max_guests
    then raise exception 'Guest count exceeds room capacity'; end if;
  v_rate := coalesce(v_room.promotional_nightly_rate, v_room.regular_nightly_rate);
  select jsonb_agg(jsonb_build_object('date', d::date, 'rate',
      coalesce(r.nightly_rate, round(v_rate * (1 - r.discount_percentage / 100), 2), v_rate),
      'currency', 'LKR') order by d),
    sum(coalesce(r.nightly_rate, round(v_rate * (1 - r.discount_percentage / 100), 2), v_rate))
  into v_days, v_subtotal from pg_catalog.generate_series(
    (p_request->>'check_in')::date, (p_request->>'check_out')::date - 1, interval '1 day'
  ) as d
  left join lateral (
    select rule.nightly_rate, rule.discount_percentage
    from public.villa_pricing_rules rule
    where rule.business_id = v_business and rule.is_active
      and (rule.room_type_id is null or rule.room_type_id = v_room.id)
      and (rule.date_range is null or rule.date_range @> d::date)
      and (rule.applicable_days is null or extract(dow from d)::smallint = any(rule.applicable_days))
      and (rule.minimum_nights is null or v_nights >= rule.minimum_nights)
    order by case rule.rule_type when 'special_dates' then 0
      when 'seasonal' then 1 when 'weekend' then 1 else 2 end,
      rule.priority desc, rule.id
    limit 1
  ) r on true;
  insert into public.customers (business_id, full_name, normalized_phone, email, source)
  values (v_business, p_request->>'name', p_request->>'phone', nullif(p_request->>'email',''), 'website')
  on conflict (business_id, normalized_phone) where status <> 'anonymized'
  do update set last_inquiry_at = now()
  returning id into v_customer;
  v_reference := 'YG-VIL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.inquiries (
    business_id, customer_id, reference, inquiry_type, source, customer_name_snapshot,
    customer_phone_snapshot, customer_email_snapshot, message, idempotency_key
  ) values (
    v_business, v_customer, v_reference, 'villa_booking', 'website', p_request->>'name',
    p_request->>'phone', nullif(p_request->>'email',''), nullif(p_request->>'requests',''), p_key
  ) returning id into v_inquiry;
  insert into public.villa_bookings (
    business_id, inquiry_id, customer_id, room_type_id, reference, check_in, check_out,
    adults, children, customer_name_snapshot, customer_phone_snapshot, customer_email_snapshot,
    country_of_residence, expected_arrival_time, special_requests, policies_accepted_at,
    nightly_price_snapshot, estimated_subtotal, estimated_total
  ) values (
    v_business, v_inquiry, v_customer, v_room.id, v_reference,
    (p_request->>'check_in')::date, (p_request->>'check_out')::date,
    (p_request->>'adults')::integer, (p_request->>'children')::integer,
    p_request->>'name', p_request->>'phone', nullif(p_request->>'email',''),
    nullif(p_request->>'country',''), nullif(p_request->>'arrival_time','')::time,
    nullif(p_request->>'requests',''), now(), v_days, v_subtotal, v_subtotal
  ) returning id into v_booking;
  insert into public.villa_booking_guests (business_id, booking_id, full_name, guest_type, is_primary)
  values (v_business, v_booking, p_request->>'name', 'adult', true);
  insert into public.inquiry_status_history (business_id, inquiry_id, to_status)
  values (v_business, v_inquiry, 'new');
  insert into public.villa_booking_status_history (business_id, booking_id, to_status)
  values (v_business, v_booking, 'pending');
  insert into public.idempotency_keys (business_id, key, operation, request_hash, response_reference)
  values (v_business, p_key, 'villa_booking', p_hash, v_reference);
  return v_reference;
end;
$$;
revoke all on function public.submit_villa_stay(jsonb, uuid, text, text) from public, anon, authenticated;
grant execute on function public.submit_villa_stay(jsonb, uuid, text, text) to service_role;

-- Authorized status changes and the history entry succeed or fail together.
create function public.transition_villa_booking(p_booking uuid, p_status text, p_unit uuid default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_booking public.villa_bookings%rowtype;
begin
  select * into v_booking from public.villa_bookings where id = p_booking for update;
  if not found or not private.has_permission(v_booking.business_id, 'bookings.write') then
    raise exception 'Booking unavailable';
  end if;
  if not (
    (v_booking.status = 'pending' and p_status in ('contacted','confirmed','rejected','cancelled')) or
    (v_booking.status = 'contacted' and p_status in ('confirmed','rejected','cancelled')) or
    (v_booking.status = 'confirmed' and p_status in ('checked_in','cancelled','no_show')) or
    (v_booking.status = 'checked_in' and p_status = 'checked_out')
  ) then raise exception 'Invalid booking transition'; end if;
  if p_status = 'confirmed' and (p_unit is null or not exists (
    select 1 from public.villa_inventory_units where id = p_unit
    and business_id = v_booking.business_id and room_type_id = v_booking.room_type_id and status = 'active'
  )) then raise exception 'Choose an active unit for this room'; end if;
  update public.villa_bookings set status = p_status,
    inventory_unit_id = case when p_status = 'confirmed' then p_unit else inventory_unit_id end
  where id = p_booking;
  insert into public.villa_booking_status_history (business_id, booking_id, from_status, to_status, changed_by)
  values (v_booking.business_id, p_booking, v_booking.status, p_status, auth.uid());
end;
$$;
revoke all on function public.transition_villa_booking(uuid, text, uuid) from public, anon;
grant execute on function public.transition_villa_booking(uuid, text, uuid) to authenticated;
