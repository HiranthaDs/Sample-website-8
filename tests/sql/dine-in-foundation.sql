begin;
create function pg_temp.expect_state(command text, expected text)
returns void language plpgsql as $$
begin
  execute command;
  raise exception 'Expected SQLSTATE %', expected;
exception when others then
  if sqlstate <> expected then raise; end if;
end;
$$;
insert into auth.users(id,email) values
('a0000000-0000-4000-8000-000000000090','waiter@example.test');
insert into public.business_memberships(user_id,business_id,role_id,status)
select 'a0000000-0000-4000-8000-000000000090', b.id, r.id, 'active'
from public.businesses b, public.roles r
where b.code='restaurant' and r.code='restaurant_waiter';
insert into public.restaurant_tables(business_id,number)
select id,'TEST-01' from public.businesses where code='restaurant';
set local role authenticated;
select set_config('request.jwt.claims',
'{"sub":"a0000000-0000-4000-8000-000000000090","aal":"aal1"}',true);
select pg_temp.expect_state($cmd$
insert into public.dining_sessions(business_id,table_id,waiter_id)
select business_id,id,'a0000000-0000-4000-8000-000000000090'
from public.restaurant_tables where number='TEST-01'
$cmd$,'42501');
select pg_temp.expect_state($cmd$
insert into public.restaurant_tables(business_id,number)
select id,'TEST-02' from public.businesses where code='restaurant'
$cmd$,'42501');
select pg_temp.expect_state($cmd$
insert into public.restaurant_tables(business_id,number)
select id,'TEST-VILLA' from public.businesses where code='villa'
$cmd$,'42501');
rollback;
