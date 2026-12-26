create table public.order_invoices (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  order_id uuid not null,
  number text not null unique,
  document_type text not null check(document_type in ('invoice','proforma')),
  snapshot jsonb not null check(jsonb_typeof(snapshot)='object'),
  total numeric(12,2) not null check(total >= 0),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique(order_id,document_type),
  foreign key(order_id,business_id) references public.orders(id,business_id)
);
create index order_invoices_business_created_idx on public.order_invoices(business_id,created_at);
create index order_invoices_created_by_idx on public.order_invoices(created_by);
alter table public.order_invoices enable row level security;
revoke all on public.order_invoices from public,anon,authenticated;
grant select on public.order_invoices to authenticated;
create policy order_invoices_read on public.order_invoices for select to authenticated
using(private.has_permission(business_id,'orders.read'));

create function public.issue_order_invoice(p_business uuid,p_order uuid,p_total numeric default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_order public.orders%rowtype; v_id uuid; v_kind text; v_lines jsonb;
  v_subtotal numeric(12,2); v_line_discount numeric(12,2); v_discount numeric(12,2);
  v_total numeric(12,2); v_seller jsonb; v_number text;
begin
  if auth.uid() is null or not private.has_permission(p_business,'orders.write')
    or not private.editorial_session_ready() then raise exception 'Not authorized' using errcode='42501'; end if;
  select * into v_order from public.orders where id=p_order and business_id=p_business for update;
  if not found then raise exception 'Order unavailable' using errcode='42501'; end if;
  select id into v_id from public.order_invoices where order_id=p_order and document_type='invoice';
  if found then
    if p_total is not null and p_total <> v_order.final_agreed_total then raise exception 'A final invoice is already issued'; end if;
    return v_id;
  end if;
  if v_order.status in ('cancelled','rejected') then raise exception 'Cannot invoice a cancelled or rejected order'; end if;
  if p_total is not null then
    if p_total < 0 or p_total > 9999999999.99 or round(p_total,2)<>p_total then raise exception 'Invalid agreed amount'; end if;
    update public.orders set final_agreed_total=p_total where id=p_order;
    v_order.final_agreed_total:=p_total;
  end if;
  v_kind:=case when v_order.final_agreed_total is null then 'proforma' else 'invoice' end;
  select id into v_id from public.order_invoices where order_id=p_order and document_type=v_kind;
  if found then return v_id; end if;
  select jsonb_agg(jsonb_build_object('id',id,'name',item_name_snapshot,'variant',variant_name_snapshot,
    'sku',sku_snapshot,'quantity',quantity,'unit_price',unit_price,'discount',discount_amount,'amount',line_total) order by created_at,id),
    sum(unit_price*quantity),sum(discount_amount) into v_lines,v_subtotal,v_line_discount
    from public.order_items where order_id=p_order and business_id=p_business;
  if v_lines is null then raise exception 'No saved order items'; end if;
  v_discount:=v_subtotal-v_line_discount-v_order.estimated_total;
  if v_subtotal <> v_order.estimated_subtotal or v_discount < 0 then raise exception 'Saved order totals do not match item snapshots'; end if;
  v_total:=coalesce(v_order.final_agreed_total,v_order.estimated_total);
  select jsonb_strip_nulls(jsonb_build_object('name',(select name from public.businesses where id=p_business),
    'address',nullif(concat_ws(', ',l.address_line_1,l.address_line_2,l.city,l.postal_code),''),'phone',l.phone,'email',l.email))
  into v_seller from (select 1) seed left join lateral (
    select * from public.business_locations where business_id=p_business and is_primary and publication_status='published' limit 1
  ) l on true;
  v_number:='YG-'||case when v_order.order_type='restaurant' then 'RES' else 'COS' end||'-INV-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  insert into public.order_invoices(business_id,order_id,number,document_type,snapshot,total,created_by)
  values(p_business,p_order,v_number,v_kind,jsonb_strip_nulls(jsonb_build_object(
    'business_code',v_order.order_type,'business_name',v_seller->>'name','seller',v_seller,
    'name',v_order.customer_name_snapshot,'phone',v_order.customer_phone_snapshot,'email',v_order.customer_email_snapshot,
    'reference',v_order.reference,'currency',v_order.currency,'fulfillment',v_order.fulfillment_type,
    'requested_for',v_order.requested_for,'delivery_address',to_jsonb(v_order)->>'delivery_address',
    'lines',v_lines,'subtotal',v_subtotal,'line_discount',v_line_discount,'order_discount',v_discount,
    'adjustment',v_total-v_order.estimated_total,'total',v_total)),v_total,auth.uid()) returning id into v_id;
  insert into public.audit_logs(business_id,actor_id,action,entity_type,entity_id)
  values(p_business,auth.uid(),'invoice.issued','order_invoices',v_id);
  return v_id;
end; $$;
revoke all on function public.issue_order_invoice(uuid,uuid,numeric) from public,anon;
grant execute on function public.issue_order_invoice(uuid,uuid,numeric) to authenticated;

create function private.protect_invoiced_order_amount() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.final_agreed_total is distinct from old.final_agreed_total and exists(
    select 1 from public.order_invoices where order_id=old.id and document_type='invoice'
  ) then raise exception 'A final invoice is already issued'; end if;
  return new;
end; $$;
revoke all on function private.protect_invoiced_order_amount() from public,anon,authenticated;
create trigger protect_invoiced_order_amount before update of final_agreed_total on public.orders
for each row execute function private.protect_invoiced_order_amount();
