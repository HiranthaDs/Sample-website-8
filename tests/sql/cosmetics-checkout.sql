-- Run against a disposable database after all migrations. All writes roll back.
begin;

create function pg_temp.assert_true(ok boolean, message text)
returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception '%', message; end if;
end;
$$;

create function pg_temp.expect_state(command text, expected text)
returns void language plpgsql as $$
begin
  execute command;
  raise exception 'Expected SQLSTATE %', expected;
exception when others then
  if sqlstate <> expected then raise; end if;
end;
$$;

set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
insert into public.catalog_items
  (id, business_id, item_type, slug, name, regular_price, publication_status)
select 'b0000000-0000-4000-8000-000000000001', id, 'cosmetics_product',
  'sql-test-dish', 'SQL test dish', 125.50, 'published'
from public.businesses where code = 'cosmetics';

select pg_temp.assert_true(
  public.submit_cosmetics_order(
    '{"items":[{"item_id":"b0000000-0000-4000-8000-000000000001","variant_id":"","quantity":2,"instructions":""}],"fulfillment":"delivery","payment_method":"cod","phone2":"+94712222222","requested_for":"","name":"SQL Test Guest","phone":"+94711111111","email":"","address":"Test address","latitude":null,"longitude":null,"maps_url":"","instructions":""}'::jsonb,
    'b0000000-0000-4000-8000-000000000002', repeat('a',64), repeat('b',64)
  ) = public.submit_cosmetics_order(
    '{"items":[{"item_id":"b0000000-0000-4000-8000-000000000001","variant_id":"","quantity":2,"instructions":""}],"fulfillment":"delivery","payment_method":"cod","phone2":"+94712222222","requested_for":"","name":"SQL Test Guest","phone":"+94711111111","email":"","address":"Test address","latitude":null,"longitude":null,"maps_url":"","instructions":""}'::jsonb,
    'b0000000-0000-4000-8000-000000000002', repeat('a',64), repeat('b',64)
  ), 'Idempotent retry created a different reference'
);
select pg_temp.assert_true(
  (select estimated_total from public.orders where customer_phone_snapshot = '+94711111111') = 251.00,
  'Server-calculated total was not saved'
);
select pg_temp.assert_true(
  (select count(*) from public.order_items where item_name_snapshot = 'SQL test dish') = 1,
  'Order item snapshot was not saved exactly once'
);

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
-- Anonymous roles have no SELECT grant; denial is stronger than an empty result.
select pg_temp.expect_state('select * from public.orders', '42501');
select pg_temp.expect_state('select * from public.order_items', '42501');
select pg_temp.expect_state('select * from public.inquiries', '42501');
select pg_temp.expect_state($test$
  select public.submit_cosmetics_order('{}'::jsonb, gen_random_uuid(), repeat('a',64), repeat('b',64))
$test$, '42501');

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"b0000000-0000-4000-8000-000000000003"}', true);
select pg_temp.assert_true((select count(*) from public.orders) = 0, 'Unscoped administrator saw an order');
select pg_temp.expect_state($test$
  select public.submit_cosmetics_order('{}'::jsonb, gen_random_uuid(), repeat('a',64), repeat('b',64))
$test$, '42501');

select pg_temp.expect_state($test$ select public.set_cosmetics_payment((select id from public.orders limit 1),'paid') $test$,'42501');
reset role;
select pg_temp.assert_true((select payment_status='cod' and secondary_phone='+94712222222' from public.orders where customer_phone_snapshot='+94711111111'),'Checkout contact and payment details missing');
insert into auth.users(id,email) values('c0000000-0000-4000-8000-000000000071','cos-admin@example.test');
insert into public.business_memberships(user_id,business_id,role_id,status)
select 'c0000000-0000-4000-8000-000000000071',b.id,r.id,'active' from public.businesses b,public.roles r where b.code='cosmetics' and r.code='business_admin';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"c0000000-0000-4000-8000-000000000071"}',true);
select public.set_cosmetics_payment(id,'paid') from public.orders;
select pg_temp.assert_true((select payment_status='paid' from public.orders),'Authorized payment update failed');
select public.issue_order_invoice(business_id,id,estimated_total) from public.orders;
select pg_temp.assert_true((select count(*)=1 from public.order_invoices),'Cosmetics invoice missing');
reset role;
rollback;
