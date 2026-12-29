begin;
insert into auth.users(id,email) values('d0000000-0000-4000-8000-000000000001','kitchen-role@example.test');
insert into public.business_memberships(user_id,business_id,role_id,status)
select 'd0000000-0000-4000-8000-000000000001',b.id,r.id,'active' from public.businesses b,public.roles r where b.code='restaurant' and r.code='restaurant_kitchen';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d0000000-0000-4000-8000-000000000001"}',true);
do $$ begin
 if not private.has_permission((select id from public.businesses where code='restaurant'),'dining.kitchen') then raise exception 'Kitchen permission absent'; end if;
 if private.has_permission((select id from public.businesses where code='restaurant'),'orders.write') then raise exception 'Cook can close bills'; end if;
 if exists(select from public.dining_sessions) then raise exception 'Cook can see bills';end if;
 perform public.kitchen_tickets();
 begin
 perform public.dining_command('round',gen_random_uuid(),gen_random_uuid(),0,'99',null,'[]');
 raise exception 'Cook can create bills';
 exception when insufficient_privilege then null;end;
end; $$;
rollback;
