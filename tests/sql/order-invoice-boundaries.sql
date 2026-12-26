-- Disposable database only. All fixtures roll back.
begin;
create function pg_temp.assert_true(ok boolean,message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%',message; end if; end; $$;
create function pg_temp.must_fail(command text) returns void language plpgsql as $$
begin begin execute command; exception when others then return; end; raise exception 'Unexpected success: %',command; end; $$;
insert into auth.users(id,email) values
('e0000000-0000-4000-8000-000000000001','food-invoice@example.test'),
('e0000000-0000-4000-8000-000000000002','cosmetics-invoice@example.test');
insert into public.business_memberships(user_id,business_id,role_id,status)
select 'e0000000-0000-4000-8000-000000000001'::uuid,b.id,r.id,'active' from public.businesses b,public.roles r where b.code='restaurant' and r.code='business_admin'
union all select 'e0000000-0000-4000-8000-000000000002'::uuid,b.id,r.id,'active' from public.businesses b,public.roles r where b.code='cosmetics' and r.code='business_admin';
insert into public.customers(business_id,full_name,normalized_phone,source)
select id,'Invoice fixture','+94770000000','admin' from public.businesses where code in ('restaurant','cosmetics');
insert into public.inquiries(business_id,customer_id,reference,inquiry_type,source,customer_name_snapshot,customer_phone_snapshot)
select b.id,c.id,case when b.code='restaurant' then 'YG-RES-TEST0001' else 'YG-COS-TEST0001' end,
  case when b.code='restaurant' then 'restaurant_order' else 'cosmetics_order' end,'admin','Invoice fixture','+94770000000'
from public.businesses b join public.customers c on c.business_id=b.id;
insert into public.orders(business_id,inquiry_id,customer_id,reference,order_type,customer_name_snapshot,customer_phone_snapshot,estimated_subtotal,estimated_discount,estimated_total)
select i.business_id,i.id,i.customer_id,i.reference,b.code,'Invoice fixture','+94770000000',200,20,180
from public.inquiries i join public.businesses b on b.id=i.business_id;
insert into public.order_items(business_id,order_id,item_name_snapshot,quantity,unit_price,discount_amount,line_total)
select business_id,id,'Saved item fixture',2,100,10,190 from public.orders;
create temp table invoice_test as select business_id,id as order_id,order_type from public.orders;
grant select on invoice_test to authenticated;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e0000000-0000-4000-8000-000000000001","app_metadata":{"must_change_password":true}}',true);
select pg_temp.must_fail($q$select public.issue_order_invoice(business_id,order_id) from invoice_test where order_type='restaurant'$q$);
select set_config('request.jwt.claims','{"sub":"e0000000-0000-4000-8000-000000000001"}',true);
select public.issue_order_invoice(business_id,order_id) from invoice_test where order_type='restaurant';
select pg_temp.assert_true((select count(*)=1 and min(total)=180 from public.order_invoices),'Saved restaurant estimate');
select pg_temp.assert_true((select snapshot->>'line_discount'='10.00' and snapshot->>'order_discount'='10.00' from public.order_invoices),'Both discounts preserved');
select public.issue_order_invoice(business_id,order_id) from invoice_test where order_type='restaurant';
select pg_temp.assert_true((select count(*)=1 from public.order_invoices),'Idempotent estimate');
select public.issue_order_invoice(business_id,order_id,175.25) from invoice_test where order_type='restaurant';
select pg_temp.assert_true(exists(select 1 from public.order_invoices where document_type='invoice' and total=175.25 and (snapshot->>'adjustment')::numeric=-4.75),'Final amount reconciles');
select pg_temp.must_fail($q$select public.issue_order_invoice(business_id,order_id,1) from invoice_test where order_type='restaurant'$q$);
select pg_temp.must_fail('update public.orders set final_agreed_total=1');
select pg_temp.must_fail('update public.order_invoices set total=1');
reset role;
update public.order_items set item_name_snapshot='Edited later';
set local role authenticated;
select pg_temp.assert_true((select bool_and(snapshot->'lines'->0->>'name'='Saved item fixture') from public.order_invoices),'Invoice item names immutable');
select pg_temp.must_fail($q$select public.issue_order_invoice(business_id,order_id,10) from invoice_test where order_type='cosmetics'$q$);
select set_config('request.jwt.claims','{"sub":"e0000000-0000-4000-8000-000000000002"}',true);
select pg_temp.assert_true((select count(*)=0 from public.order_invoices),'Cosmetics cannot read restaurant invoices');
select public.issue_order_invoice(business_id,order_id,180) from invoice_test where order_type='cosmetics';
select pg_temp.assert_true((select count(*)=1 and min(total)=180 from public.order_invoices),'Cosmetics invoice saved');
select pg_temp.assert_true((select snapshot->>'business_code'='cosmetics' from public.order_invoices),'Correct business identity');
select pg_temp.must_fail($q$select public.issue_order_invoice((select business_id from invoice_test where order_type='cosmetics'),(select order_id from invoice_test where order_type='restaurant'))$q$);
set local role anon;
select pg_temp.must_fail('select * from public.order_invoices');
select pg_temp.must_fail($q$select public.issue_order_invoice(gen_random_uuid(),gen_random_uuid())$q$);
reset role;
rollback;
