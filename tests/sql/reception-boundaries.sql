-- Disposable database only. Fixtures roll back; execute as a database owner.
begin;
create function pg_temp.assert_true(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%',message; end if; end; $$;
create function pg_temp.must_fail(command text) returns void language plpgsql as $$
begin
  begin execute command; exception when others then return; end;
  raise exception 'Unexpected successful operation: %',command;
end; $$;
insert into auth.users(id,email) values
('b0000000-0000-4000-8000-000000000001','reception@example.test'),
('b0000000-0000-4000-8000-000000000002','food@example.test');
insert into public.business_memberships(user_id,business_id,role_id,status)
select 'b0000000-0000-4000-8000-000000000001'::uuid,b.id,r.id,'active' from public.businesses b,public.roles r where b.code='villa' and r.code='business_admin'
union all select 'b0000000-0000-4000-8000-000000000002'::uuid,b.id,r.id,'active' from public.businesses b,public.roles r where b.code='restaurant' and r.code='business_admin';
insert into public.villa_room_types(id,business_id,slug,name,regular_nightly_rate,max_guests,max_adults,max_children,publication_status)
select 'b0000000-0000-4000-8000-000000000010',id,'reception-fixture','Non-production test room',100,3,2,1,'published' from public.businesses where code='villa';
insert into public.villa_inventory_units(id,business_id,room_type_id,code,name)
select ('b0000000-0000-4000-8000-00000000002'||n)::uuid,b.id,'b0000000-0000-4000-8000-000000000010','TEST-'||n,'Test unit '||n from public.businesses b,generate_series(1,5) n where b.code='villa';
create temp table reception_test(request jsonb,key uuid,inquiry uuid,invoice uuid);
grant all on reception_test to authenticated;
insert into reception_test(request,key) values ('{"name":"Test Guest","phone":"+94770000000","email":"","country":"","check_in":"2027-01-10","check_out":"2027-01-12","requests":"","rooms":[{"unit":"b0000000-0000-4000-8000-000000000021","adults":2,"children":0,"agreed_total":"180.00"},{"unit":"b0000000-0000-4000-8000-000000000022","adults":1,"children":1,"agreed_total":"190.00"}]}','b0000000-0000-4000-8000-000000000030');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-000000000002"}',true);
select pg_temp.must_fail($q$select public.create_admin_villa_booking(request,key) from reception_test$q$);
select set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-000000000001","app_metadata":{"must_change_password":true}}',true);
select pg_temp.must_fail($q$select public.create_admin_villa_booking(request,key) from reception_test$q$);
select set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-000000000001"}',true);
update reception_test set inquiry=public.create_admin_villa_booking(request,key);
select pg_temp.assert_true((select count(*)=2 from public.villa_bookings where inquiry_id=(select inquiry from reception_test)),'Both rooms saved');
select pg_temp.assert_true((select public.create_admin_villa_booking(request,key)=inquiry from reception_test),'Retry returns same booking');
select pg_temp.must_fail($q$select public.create_admin_villa_booking(jsonb_set(request,'{name}','"Changed name"'),key) from reception_test$q$);
-- One available room plus one conflicting room must roll back the whole group.
select pg_temp.must_fail($q$select public.create_admin_villa_booking(jsonb_set(request,'{rooms,0,unit}','"b0000000-0000-4000-8000-000000000023"'),gen_random_uuid()) from reception_test$q$);
select pg_temp.assert_true((select count(*)=2 from public.villa_bookings),'No partial booking after conflict');
select pg_temp.assert_true((select count(*)=1 from public.inquiries),'No orphan inquiry after conflict');
update reception_test set invoice=public.issue_villa_invoice(inquiry);
select pg_temp.assert_true((select total=370 and document_type='invoice' and jsonb_array_length(snapshot->'lines')=2 from public.villa_invoices),'Grouped invoice preserves agreed totals');
select pg_temp.assert_true((select public.issue_villa_invoice(inquiry)=invoice from reception_test),'Invoice retries do not duplicate');
select pg_temp.must_fail($q$update public.villa_invoices set total=1$q$);
select pg_temp.must_fail($q$delete from public.audit_logs$q$);
select pg_temp.assert_true((select count(*)>0 from public.audit_logs),'Scoped admin reads activity');
select pg_temp.assert_true(not exists(select 1 from public.audit_logs where details::text like '%Test Guest%'),'Audit avoids customer details');
select pg_temp.must_fail($q$select public.create_admin_villa_booking(jsonb_set(request,'{rooms,0,adults}','5'),gen_random_uuid()) from reception_test$q$);
-- Adjacent half-open ranges are allowed.
select public.create_admin_villa_booking(request || '{"check_in":"2027-01-12","check_out":"2027-01-13"}',gen_random_uuid()) from reception_test;
select pg_temp.assert_true((select count(*)=4 from public.villa_bookings),'Checkout date can be reused');
select set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-000000000002"}',true);
select pg_temp.assert_true((select count(*)=0 from public.villa_invoices),'Other business cannot read invoice');
select pg_temp.assert_true((select count(*)=0 from public.audit_logs),'Other business cannot read activity');
select pg_temp.must_fail($q$select public.issue_villa_invoice(inquiry) from reception_test$q$);
-- Website bookings use the same invoice workflow with a clearly marked estimate.
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select public.submit_villa_stay('{"room_id":"b0000000-0000-4000-8000-000000000010","name":"Website Fixture","phone":"+94770000001","email":"","check_in":"2027-02-01","check_out":"2027-02-03","adults":1,"children":0}',gen_random_uuid(),repeat('a',64),repeat('b',64));
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-000000000001"}',true);
select public.issue_villa_invoice(inquiry_id) from public.villa_bookings where customer_name_snapshot='Website Fixture';
select pg_temp.assert_true(exists(select 1 from public.villa_invoices where document_type='proforma' and total=200 and snapshot->>'source'='website'),'Website request produces a saved estimate');
select public.set_villa_booking_amount(id,175.25) from public.villa_bookings where customer_name_snapshot='Website Fixture';
select public.issue_villa_invoice(inquiry_id) from public.villa_bookings where customer_name_snapshot='Website Fixture';
select pg_temp.assert_true((select count(*)=2 from public.villa_invoices where snapshot->>'source'='website'),'Final invoice preserves earlier pro forma');
select pg_temp.assert_true(exists(select 1 from public.villa_invoices where document_type='invoice' and total=175.25),'Final invoice uses agreed amount');
select pg_temp.must_fail($q$select public.set_villa_booking_amount(id,1) from public.villa_bookings where customer_name_snapshot='Website Fixture'$q$);

set local role anon;
select pg_temp.must_fail($q$select * from public.villa_invoices$q$);
select pg_temp.must_fail($q$select public.issue_villa_invoice('b0000000-0000-4000-8000-000000000030')$q$);
reset role;
select set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-000000000001","aal":"aal1"}',true);
do $$
declare payload jsonb; unit uuid;
begin
 select request || '{"check_in":"2027-04-01","check_out":"2027-04-02"}' into payload from reception_test;
 for unit in select id from public.villa_inventory_units where room_type_id='b0000000-0000-4000-8000-000000000010' loop
   payload:=jsonb_set(payload,'{rooms}',jsonb_build_array(jsonb_build_object('unit',unit,'adults',1,'children',0)));
   perform public.create_admin_villa_booking(payload,gen_random_uuid());
 end loop;
 if (select count(*) from public.villa_bookings where check_in='2027-04-01')<>5 then raise exception 'Expected five occupied rooms'; end if;
 begin
   perform public.create_admin_villa_booking(payload,gen_random_uuid());
   raise exception 'Sixth reservation succeeded';
 exception when exclusion_violation then null;
 end;
end;
$$;
rollback;
