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
select 'b0000000-0000-4000-8000-000000000001', id, 'restaurant_item',
  'sql-test-dish', 'SQL test dish', 125.50, 'published'
from public.businesses where code = 'restaurant';

select pg_temp.assert_true(
  public.submit_restaurant_order(
    '{"items":[{"item_id":"b0000000-0000-4000-8000-000000000001","variant_id":"","quantity":2,"instructions":""}],"fulfillment":"collection","requested_for":"","name":"SQL Test Guest","phone":"+94711111111","email":"","address":"","latitude":null,"longitude":null,"maps_url":"","instructions":""}'::jsonb,
    'b0000000-0000-4000-8000-000000000002', repeat('a',64), repeat('b',64)
  ) = public.submit_restaurant_order(
    '{"items":[{"item_id":"b0000000-0000-4000-8000-000000000001","variant_id":"","quantity":2,"instructions":""}],"fulfillment":"collection","requested_for":"","name":"SQL Test Guest","phone":"+94711111111","email":"","address":"","latitude":null,"longitude":null,"maps_url":"","instructions":""}'::jsonb,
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
  select public.submit_restaurant_order('{}'::jsonb, gen_random_uuid(), repeat('a',64), repeat('b',64))
$test$, '42501');

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"b0000000-0000-4000-8000-000000000003"}', true);
select pg_temp.assert_true((select count(*) from public.orders) = 0, 'Unscoped administrator saw an order');
select pg_temp.expect_state($test$
  select public.submit_restaurant_order('{}'::jsonb, gen_random_uuid(), repeat('a',64), repeat('b',64))
$test$, '42501');


reset role;
insert into auth.users(id,email) values('c0000000-0000-4000-8000-000000000091','online-cashier@example.test');
insert into public.business_memberships(user_id,business_id,role_id,status)
select 'c0000000-0000-4000-8000-000000000091',b.id,r.id,'active' from public.businesses b,public.roles r where b.code='restaurant' and r.code='restaurant_cashier';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"c0000000-0000-4000-8000-000000000091"}',true);
update public.orders set status='confirmed' where customer_phone_snapshot='+94711111111';
select pg_temp.assert_true((select count(*)=1 from public.dining_sessions where source='online'),'Online acceptance created no kitchen visit');
select pg_temp.assert_true((select sum(unit_price*quantity)=251 from public.dining_order_items),'Online kitchen pricing lost snapshot');
update public.orders set status='confirmed' where customer_phone_snapshot='+94711111111';
select pg_temp.assert_true((select count(*)=1 from public.dining_sessions where source='online'),'Online acceptance duplicated a ticket');
rollback;
