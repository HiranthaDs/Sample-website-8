-- Read-only checks for the live request functions after the two migrations.
-- Every assertion returns 1, and any failure raises division_by_zero.
begin read only;

select 1 / case when
  (select relrowsecurity from pg_catalog.pg_class where oid = 'public.villa_stay_rate_events'::regclass)
  and (select relrowsecurity from pg_catalog.pg_class where oid = 'public.restaurant_order_rate_events'::regclass)
  then 1 else 0 end as request_rate_tables_have_rls;

set local role anon;
select 1 / case when
  not has_function_privilege('public.submit_villa_stay(jsonb,uuid,text,text)', 'execute')
  and not has_function_privilege('public.submit_restaurant_order(jsonb,uuid,text,text)', 'execute')
  and not has_table_privilege('public.villa_stay_rate_events', 'select')
  and not has_table_privilege('public.restaurant_order_rate_events', 'select')
  then 1 else 0 end as anonymous_request_boundary;
select 1 / case when
  not has_table_privilege('public.villa_bookings', 'select')
  and not has_table_privilege('public.orders', 'select')
  and not has_table_privilege('public.inquiries', 'select')
  then 1 else 0 end as anonymous_customer_records_hidden;

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000000"}', true);
select 1 / case when
  not has_function_privilege('public.submit_villa_stay(jsonb,uuid,text,text)', 'execute')
  and not has_function_privilege('public.submit_restaurant_order(jsonb,uuid,text,text)', 'execute')
  then 1 else 0 end as unscoped_user_request_boundary;
select 1 / case when
  (select count(*) from public.villa_bookings) = 0
  and (select count(*) from public.orders) = 0
  and (select count(*) from public.inquiries) = 0
  then 1 else 0 end as unscoped_user_customer_records_hidden;

set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select 1 / case when
  has_function_privilege('public.submit_villa_stay(jsonb,uuid,text,text)', 'execute')
  and has_function_privilege('public.submit_restaurant_order(jsonb,uuid,text,text)', 'execute')
  then 1 else 0 end as server_request_functions_available;

rollback;
