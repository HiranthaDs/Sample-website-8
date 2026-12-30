begin;
insert into auth.users(id,email) values ('a0000000-0000-4000-8000-000000000091','table-service@example.test'),('a0000000-0000-4000-8000-000000000092','cashier-test@example.test');
insert into public.business_memberships(user_id,business_id,role_id,status)
select u.id,b.id,r.id,'active' from auth.users u,public.businesses b,public.roles r where b.code='restaurant' and
((u.email='table-service@example.test' and r.code='restaurant_waiter') or (u.email='cashier-test@example.test' and r.code='business_admin'));
insert into public.catalog_items(id,business_id,item_type,name,slug,regular_price,publication_status)
select 'b0000000-0000-4000-8000-000000000091',id,'restaurant_item','Test dish','fixture-dining-item',250,'published' from public.businesses where code='restaurant';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-000000000091"}',true);
do $$
declare visit uuid:=gen_random_uuid(); key uuid:=gen_random_uuid(); ticket uuid;
lines jsonb:='[{"id":"b0000000-0000-4000-8000-000000000091","quantity":2}]';
begin
perform public.dining_command('round',visit,key,0,'1','0771234567',lines);
perform public.dining_command('round',visit,key,0,'1','0771234567',lines);
if (select count(*) from public.dining_order_rounds where session_id=visit)<>1 then raise exception 'Duplicate round'; end if;
perform public.dining_command('move',visit,gen_random_uuid(),2,'2');
perform public.dining_command('round',visit,gen_random_uuid(),3,null,null,lines);
select id into strict ticket from public.dining_order_rounds where submission_key=key;
begin
perform public.dining_ticket_status(ticket,'ready');
raise exception 'Waiter marked a ticket cooked';
exception when insufficient_privilege then null; end;
perform set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-000000000092"}',true);
perform public.dining_ticket_status(ticket,'ready');
perform public.dining_ticket_status(ticket,'ready');
perform set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-000000000091"}',true);
perform public.dining_ticket_status(ticket,'served');
if not exists(select from public.dining_order_rounds where id=ticket and status='served' and cooked_at is not null and collected_at is not null) then raise exception 'Collection failed'; end if;
perform set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-000000000091"}',true);
perform public.dining_command('close',visit,gen_random_uuid(),4);
perform public.dining_command('close',visit,gen_random_uuid(),4);
if not exists(select from public.dining_sessions where id=visit and customer_id is not null and total=1000 and receipt_number is not null and status='closed') then raise exception 'Invoice mismatch'; end if;
visit:=gen_random_uuid();
perform public.dining_command('round',visit,gen_random_uuid(),0,'2',null,lines);
key:=gen_random_uuid();
begin perform public.dining_command('void',visit,key,2);raise exception 'Direct void allowed';exception when insufficient_privilege then null;end;
begin perform public.confirm_dining_void(auth.uid(),visit,key,2);raise exception 'Direct confirmation allowed';exception when insufficient_privilege then null;end;
set local role service_role;
perform public.confirm_dining_void('a0000000-0000-4000-8000-000000000091',visit,key,2);
perform public.confirm_dining_void('a0000000-0000-4000-8000-000000000091',visit,key,2);
set local role authenticated;
if not exists(select from public.dining_sessions where id=visit and status='void' and receipt_number is null) or exists(select from public.dining_order_rounds where session_id=visit and status<>'cancelled') then raise exception 'Voiding did not cancel outstanding tickets'; end if;
visit:=gen_random_uuid();
perform public.dining_command('round',visit,gen_random_uuid(),0,'3',null,lines||lines);
select id into ticket from public.dining_order_rounds where session_id=visit;
declare item uuid; begin
 select id into item from public.dining_order_items where round_id=ticket order by id limit 1;
 begin perform public.dining_line_status(item,'ready');raise exception 'Waiter cooked a line';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-000000000092"}',true);
 perform public.dining_line_status(item,'preparing');
 perform public.dining_line_status(item,'ready');
 if (select status from public.dining_order_rounds where id=ticket)<>'submitted' then raise exception 'Partial round marked ready'; end if;
 perform set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-000000000091"}',true);
 perform public.dining_line_status(item,'served');
 if (select count(*) from public.dining_order_items where round_id=ticket and preparation='served')<>1 then raise exception 'Collected wrong portions';end if;
 perform set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-000000000092"}',true);
 if public.kitchen_tickets()::text like '%customer_phone%' or public.kitchen_tickets()::text like '%unit_price%' then raise exception 'Kitchen exposed private customer or billing data';end if;
end;
end;
$$;
rollback;
