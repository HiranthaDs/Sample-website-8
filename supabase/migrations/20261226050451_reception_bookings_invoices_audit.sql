-- Reception saves are atomic: all selected rooms reserve inventory or none do.
create function public.create_admin_villa_booking(p_request jsonb, p_key uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_business uuid; v_customer uuid; v_inquiry uuid; v_existing public.inquiries%rowtype;
  v_entry jsonb; v_unit public.villa_inventory_units%rowtype; v_room public.villa_room_types%rowtype;
  v_reference text; v_booking uuid; v_start date; v_end date; v_nights integer;
  v_days jsonb; v_total numeric(12,2); v_rate numeric(12,2);
begin
  select id into v_business from public.businesses where code = 'villa' and status = 'active';
  if auth.uid() is null or not private.has_permission(v_business, 'bookings.write')
    or not private.editorial_session_ready() then raise exception 'Not authorized' using errcode = '42501'; end if;
  if p_key is null or coalesce(jsonb_typeof(p_request->'rooms'),'null') <> 'array'
    or jsonb_array_length(p_request->'rooms') not between 1 and 20
    or coalesce(length(trim(p_request->>'name')),0) not between 2 and 120
    or coalesce(p_request->>'phone','') !~ '^\+[1-9][0-9]{7,14}$'
    or coalesce(length(p_request->>'requests'),0) > 2000
    or coalesce(length(p_request->>'email'),0) > 254
    or coalesce(length(p_request->>'country'),0) > 100
    then raise exception 'Invalid booking details'; end if;
  v_start := (p_request->>'check_in')::date; v_end := (p_request->>'check_out')::date;
  v_nights := v_end - v_start;
  if v_nights is null or v_nights not between 1 and 365 then raise exception 'Invalid stay dates'; end if;
  if (select count(distinct value->>'unit') from jsonb_array_elements(p_request->'rooms')) <> jsonb_array_length(p_request->'rooms')
    then raise exception 'Select each room once'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_key::text, 2));
  select * into v_existing from public.inquiries where business_id = v_business and idempotency_key = p_key;
  if found then
    if v_existing.source <> 'admin' or v_existing.created_by <> auth.uid() or
      not exists(select 1 from public.audit_logs where entity_id = v_existing.id and action = 'reception.created' and details->>'request_hash' = md5(p_request::text))
      then raise exception 'Request key already used for different details'; end if;
    return v_existing.id;
  end if;
  insert into public.customers(business_id, full_name, normalized_phone, email, source)
  values(v_business, trim(p_request->>'name'), p_request->>'phone', nullif(p_request->>'email',''), 'admin')
  on conflict (business_id, normalized_phone) where status <> 'anonymized'
  do update set last_inquiry_at = now() returning id into v_customer;
  v_reference := 'YG-VIL-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
  insert into public.inquiries(business_id, customer_id, reference, inquiry_type, source,
    customer_name_snapshot, customer_phone_snapshot, customer_email_snapshot, idempotency_key, created_by)
  values(v_business,v_customer,v_reference,'villa_booking','admin',trim(p_request->>'name'),p_request->>'phone',
    nullif(p_request->>'email',''),p_key,auth.uid()) returning id into v_inquiry;
  -- Stable lock order avoids deadlocks when two multi-room bookings race.
  for v_entry in select value from jsonb_array_elements(p_request->'rooms') order by value->>'unit' loop
    select * into v_unit from public.villa_inventory_units where id = (v_entry->>'unit')::uuid
      and business_id = v_business and status = 'active' for update;
    if not found then raise exception 'Choose an active physical room'; end if;
    select * into v_room from public.villa_room_types where id = v_unit.room_type_id and business_id = v_business
      and publication_status <> 'archived';
    if not found then raise exception 'Room type unavailable'; end if;
    if coalesce((v_entry->>'adults')::integer,0) not between 1 and v_room.max_adults
      or coalesce((v_entry->>'children')::integer,-1) not between 0 and v_room.max_children
      or (v_entry->>'adults')::integer + (v_entry->>'children')::integer > v_room.max_guests
      then raise exception 'Guest count exceeds room capacity'; end if;
    if nullif(v_entry->>'agreed_total','') is not null and (v_entry->>'agreed_total') !~ '^[0-9]{1,10}([.][0-9]{1,2})?$'
      then raise exception 'Invalid agreed amount'; end if;
    v_rate := coalesce(v_room.promotional_nightly_rate,v_room.regular_nightly_rate);
    select jsonb_agg(jsonb_build_object('date',d::date,'rate',coalesce(r.nightly_rate,round(v_rate*(1-r.discount_percentage/100),2),v_rate),'currency','LKR') order by d),
      sum(coalesce(r.nightly_rate,round(v_rate*(1-r.discount_percentage/100),2),v_rate)) into v_days,v_total
    from pg_catalog.generate_series(v_start,v_end-1,interval '1 day') d
    left join lateral (
      select rule.nightly_rate,rule.discount_percentage from public.villa_pricing_rules rule
      where rule.business_id = v_business and rule.is_active
        and (rule.room_type_id is null or rule.room_type_id = v_room.id)
        and (rule.date_range is null or rule.date_range @> d::date)
        and (rule.applicable_days is null or extract(dow from d)::smallint = any(rule.applicable_days))
        and (rule.minimum_nights is null or v_nights >= rule.minimum_nights)
      order by case rule.rule_type when 'special_dates' then 0 when 'seasonal' then 1 when 'weekend' then 1 else 2 end,rule.priority desc,rule.id limit 1
    ) r on true;
    v_reference := 'YG-VIL-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
    insert into public.villa_bookings(business_id,inquiry_id,customer_id,room_type_id,inventory_unit_id,reference,status,
      check_in,check_out,adults,children,customer_name_snapshot,customer_phone_snapshot,customer_email_snapshot,
      country_of_residence,special_requests,nightly_price_snapshot,estimated_subtotal,estimated_total,final_agreed_total,created_by)
    values(v_business,v_inquiry,v_customer,v_room.id,v_unit.id,v_reference,'confirmed',v_start,v_end,
      (v_entry->>'adults')::integer,(v_entry->>'children')::integer,trim(p_request->>'name'),p_request->>'phone',
      nullif(p_request->>'email',''),nullif(p_request->>'country',''),nullif(p_request->>'requests',''),v_days,v_total,v_total,
      nullif(v_entry->>'agreed_total','')::numeric,auth.uid()) returning id into v_booking;
    insert into public.villa_booking_status_history(business_id,booking_id,to_status,changed_by,note)
    values(v_business,v_booking,'confirmed',auth.uid(),'Reception booking');
    insert into public.villa_booking_guests(business_id,booking_id,full_name,guest_type,is_primary)
    values(v_business,v_booking,trim(p_request->>'name'),'adult',true);
  end loop;
  insert into public.inquiry_status_history(business_id,inquiry_id,to_status,changed_by)
  values(v_business,v_inquiry,'new',auth.uid());
  -- Store only a digest of the request for retries; no customer details in the audit log.
  insert into public.audit_logs(business_id,actor_id,action,entity_type,entity_id,details)
  values(v_business,auth.uid(),'reception.created','inquiries',v_inquiry,jsonb_build_object('request_hash',md5(p_request::text)));
  return v_inquiry;
end; $$;
revoke all on function public.create_admin_villa_booking(jsonb,uuid) from public,anon;
grant execute on function public.create_admin_villa_booking(jsonb,uuid) to authenticated;

create table public.villa_invoices (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  inquiry_id uuid not null,
  number text not null unique default ('YG-INV-' || upper(replace(gen_random_uuid()::text,'-',''))),
  document_type text not null check(document_type in ('invoice','proforma')),
  snapshot jsonb not null check(jsonb_typeof(snapshot) = 'object'),
  total numeric(12,2) not null check(total >= 0),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique(inquiry_id,document_type),
  foreign key(inquiry_id,business_id) references public.inquiries(id,business_id)
);
create index villa_invoices_business_created_idx on public.villa_invoices(business_id,created_at);
create index villa_invoices_created_by_idx on public.villa_invoices(created_by);
alter table public.villa_invoices enable row level security;
revoke all on public.villa_invoices from public,anon,authenticated;
grant select on public.villa_invoices to authenticated;
create policy villa_invoices_read on public.villa_invoices for select to authenticated
using(private.has_permission(business_id,'bookings.read'));

create function public.issue_villa_invoice(p_inquiry uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_inquiry public.inquiries%rowtype; v_id uuid; v_lines jsonb; v_total numeric(12,2); v_final boolean;
begin
  select * into v_inquiry from public.inquiries where id = p_inquiry for update;
  if not found or auth.uid() is null or not private.has_permission(v_inquiry.business_id,'bookings.write')
    or not private.editorial_session_ready() then raise exception 'Not authorized' using errcode = '42501'; end if;
  if exists(select 1 from public.villa_bookings where inquiry_id = p_inquiry and status in ('cancelled','rejected','no_show'))
    then raise exception 'Cannot issue an invoice for a cancelled or rejected stay'; end if;
  select jsonb_agg(jsonb_build_object('reference',b.reference,'room',r.name,'unit',u.name,
    'check_in',b.check_in,'check_out',b.check_out,'nights',b.nights,'adults',b.adults,'children',b.children,
    'nightly_rates',b.nightly_price_snapshot,'amount',coalesce(b.final_agreed_total,b.estimated_total)) order by b.reference),
    sum(coalesce(b.final_agreed_total,b.estimated_total)),bool_and(b.final_agreed_total is not null)
  into v_lines,v_total,v_final from public.villa_bookings b
    join public.villa_room_types r on r.id = b.room_type_id
    left join public.villa_inventory_units u on u.id = b.inventory_unit_id
    where b.inquiry_id = p_inquiry;
  if v_lines is null then raise exception 'No saved bookings found'; end if;
  select id into v_id from public.villa_invoices where inquiry_id = p_inquiry
    and document_type = case when v_final then 'invoice' else 'proforma' end;
  if found then return v_id; end if;
  insert into public.villa_invoices(business_id,inquiry_id,document_type,snapshot,total,created_by)
  values(v_inquiry.business_id,p_inquiry,case when v_final then 'invoice' else 'proforma' end,
    jsonb_build_object('name',v_inquiry.customer_name_snapshot,'phone',v_inquiry.customer_phone_snapshot,
      'email',v_inquiry.customer_email_snapshot,'currency','LKR','lines',v_lines,'source',v_inquiry.source,
      'business_name',(select name from public.businesses where id = v_inquiry.business_id)),v_total,auth.uid()) returning id into v_id;
  insert into public.audit_logs(business_id,actor_id,action,entity_type,entity_id)
  values(v_inquiry.business_id,auth.uid(),'invoice.issued','villa_invoices',v_id);
  return v_id;
end; $$;
revoke all on function public.issue_villa_invoice(uuid) from public,anon;
grant execute on function public.issue_villa_invoice(uuid) to authenticated;

-- Database triggers preserve activity even when writes come through another authorized client.
create function private.log_business_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_logs(business_id,actor_id,action,entity_type,entity_id,details)
  values(new.business_id,auth.uid(),tg_table_name || '.' || lower(tg_op),tg_table_name,new.id,
    case when tg_table_name = 'villa_bookings' then jsonb_build_object('status',to_jsonb(new)->>'status') else '{}'::jsonb end);
  return new;
end; $$;
revoke all on function private.log_business_activity() from public,anon,authenticated;
create trigger log_booking_activity after insert or update on public.villa_bookings for each row execute function private.log_business_activity();
create trigger log_offer_activity after insert or update on public.offers for each row execute function private.log_business_activity();
create trigger log_offer_target_activity after insert or update on public.offer_targets for each row execute function private.log_business_activity();
create trigger log_inventory_activity after insert or update on public.villa_inventory_units for each row execute function private.log_business_activity();
create trigger log_block_activity after insert or update on public.villa_inventory_blocks for each row execute function private.log_business_activity();

-- Business administrators can review only their own business audit rows through RLS.
insert into public.role_permissions(role_id,permission_id)
select r.id,p.id from public.roles r,public.permissions p where r.code = 'business_admin' and p.code = 'audit.read'
on conflict do nothing;

-- Agreed amounts may be saved before a final invoice is issued. Lock the inquiry
-- to serialize this change with invoice issuance and preserve billed snapshots.
create function public.set_villa_booking_amount(p_booking uuid,p_total numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare v_booking public.villa_bookings%rowtype;
begin
  select * into v_booking from public.villa_bookings where id=p_booking;
  if not found or auth.uid() is null or not private.has_permission(v_booking.business_id,'bookings.write')
    or not private.editorial_session_ready() then raise exception 'Not authorized' using errcode='42501'; end if;
  perform 1 from public.inquiries where id=v_booking.inquiry_id for update;
  if p_total is null or p_total < 0 or p_total > 9999999999.99 or round(p_total,2) <> p_total
    then raise exception 'Invalid amount'; end if;
  if exists(select 1 from public.villa_invoices where inquiry_id=v_booking.inquiry_id and document_type='invoice')
    then raise exception 'A final invoice is already issued'; end if;
  update public.villa_bookings set final_agreed_total=p_total where id=p_booking;
end; $$;
revoke all on function public.set_villa_booking_amount(uuid,numeric) from public,anon;
grant execute on function public.set_villa_booking_amount(uuid,numeric) to authenticated;
