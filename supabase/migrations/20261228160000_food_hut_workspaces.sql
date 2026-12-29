create sequence private.food_hut_order_numbers;
-- Accepted online requests keep snapshots even after a catalogue item is removed.
alter table public.dining_order_items alter column catalog_item_id drop not null;
alter table public.dining_order_items drop constraint dining_order_items_note_check;
alter table public.dining_order_items add constraint dining_order_items_note_check check(note is null or length(note)<=1600);
alter table public.dining_sessions add column order_number bigint not null default nextval('private.food_hut_order_numbers'),
 add column source text not null default 'dine_in' check(source in ('dine_in','online')),
 add column origin_order uuid unique references public.orders(id), add column previous_table text;
alter table public.dining_sessions add constraint dining_order_number_unique unique(order_number);
alter table public.dining_order_rounds add column round_number integer;
with numbered as (select id,row_number() over(partition by session_id order by submitted_at,id) n from public.dining_order_rounds)
update public.dining_order_rounds r set round_number=n.n from numbered n where n.id=r.id;
create function private.number_dining_round() returns trigger language plpgsql set search_path='' as $$
begin
 perform 1 from public.dining_sessions where id=new.session_id for update;
 select coalesce(max(round_number),0)+1 into new.round_number from public.dining_order_rounds where session_id=new.session_id;
 return new;
end; $$;
create trigger dining_round_number before insert on public.dining_order_rounds for each row execute function private.number_dining_round();
revoke all on function private.number_dining_round() from public,anon,authenticated;

insert into public.roles(code,name,description,scope,is_super_admin) values
('restaurant_kitchen','Kitchen staff','Food Hut kitchen tickets only.','business',false),
('restaurant_cashier','Cashier','Food Hut table service and order billing.','business',false);
insert into public.permissions(code,name) values('dining.kitchen','Prepare Food Hut dishes');
insert into public.role_permissions(role_id,permission_id)
select r.id,p.id from public.roles r cross join public.permissions p where
(r.code='restaurant_kitchen' and p.code='dining.kitchen') or
(r.code='restaurant_cashier' and p.code in ('dining.serve','dining.kitchen','orders.read','orders.write','customers.read','catalog.read')) or
(r.code in ('operations_staff','business_admin') and p.code='dining.kitchen');

alter table public.dining_order_items add column preparation text not null default 'submitted'
 check(preparation in ('submitted','preparing','ready','served','cancelled')),
 add column started_at timestamptz,add column ready_at timestamptz,add column picked_up_at timestamptz;
update public.dining_order_items i set preparation=r.status,ready_at=r.cooked_at,picked_up_at=r.collected_at
from public.dining_order_rounds r where r.id=i.round_id and r.status in ('ready','served','cancelled');

-- Kitchen receives a restricted projection through this function.
create function public.kitchen_tickets() returns jsonb language plpgsql security definer set search_path='' as $$
declare b uuid:=(select id from public.businesses where code='restaurant');
begin
 if not private.has_permission(b,'dining.kitchen') then raise exception 'Kitchen permission required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(row_to_json(t) order by t.submitted_at) from (
 select r.id,r.round_number,r.submitted_at,r.waiter_name,r.status,s.order_number,s.previous_table,t.number as table_number,
 (select jsonb_agg(jsonb_build_object('id',i.id,'catalog_item_id',i.catalog_item_id,'name',i.name_snapshot,'quantity',i.quantity,'note',i.note,'status',i.preparation,'started_at',i.started_at,'ready_at',i.ready_at)) from public.dining_order_items i where i.round_id=r.id) as items
 from public.dining_order_rounds r join public.dining_sessions s on s.id=r.session_id join public.restaurant_tables t on t.id=s.table_id
 where r.business_id=b and r.status<>'cancelled' and (r.status<>'served' or r.collected_at>now()-interval '1 day')
 )t),'[]'::jsonb);
end; $$;
revoke all on function public.kitchen_tickets() from public,anon;
grant execute on function public.kitchen_tickets() to authenticated;

create function public.dining_line_status(line_id uuid,next_status text) returns void language plpgsql security definer set search_path='' as $$
declare i public.dining_order_items; r public.dining_order_rounds; s public.dining_sessions;
 b uuid:=(select id from public.businesses where code='restaurant'); next_round text;
begin
 select * into strict i from public.dining_order_items where id=line_id and business_id=b;
 select * into strict s from public.dining_sessions where id=(select session_id from public.dining_order_rounds where id=i.round_id) for update;
 select * into strict r from public.dining_order_rounds where id=i.round_id for update;
 select * into strict i from public.dining_order_items where id=line_id for update;
 if not private.editorial_session_ready() or r.status='cancelled' then raise exception 'Ticket unavailable' using errcode='42501'; end if;
 if next_status in ('preparing','ready') then
   if not private.has_permission(b,'dining.kitchen') then raise exception 'Kitchen access required' using errcode='42501'; end if;
 elsif next_status='served' then
   if not private.has_permission(b,'dining.serve') or (s.waiter_id<>auth.uid() and not private.has_permission(b,'orders.write')) then raise exception 'Collection access required' using errcode='42501'; end if;
 else raise exception 'Invalid transition'; end if;
 if i.preparation=next_status or i.preparation='served' then return; end if;
 if (next_status='preparing' and i.preparation<>'submitted') or (next_status='ready' and i.preparation not in ('submitted','preparing')) or (next_status='served' and i.preparation<>'ready') then raise exception 'Refresh this ticket'; end if;
 update public.dining_order_items set preparation=next_status,
 started_at=case when next_status='preparing' then now() else started_at end,
 ready_at=case when next_status='ready' then now() else ready_at end,
 picked_up_at=case when next_status='served' then now() else picked_up_at end where id=line_id;
 select case when bool_and(preparation='served') then 'served'
 when bool_and(preparation in ('ready','served')) then 'ready' else 'submitted' end into next_round
 from public.dining_order_items where round_id=r.id;
 update public.dining_order_rounds set status=next_round,cooked_at=case when next_round in ('ready','served') then coalesce(cooked_at,now()) else cooked_at end,
 collected_at=case when next_round='served' then now() else collected_at end where id=r.id;
 if s.origin_order is not null then
   update public.orders set status=case when exists(select from public.dining_order_items i join public.dining_order_rounds t on t.id=i.round_id where t.session_id=s.id and i.preparation in ('submitted','preparing')) then 'preparing' else 'ready' end
   where id=s.origin_order and status not in ('completed','cancelled','rejected');
 end if;
end; $$;
revoke all on function public.dining_line_status(uuid,text) from public,anon;
grant execute on function public.dining_line_status(uuid,text) to authenticated;


create function private.dining_table_history() returns trigger language plpgsql set search_path='' as $$
begin if new.table_id<>old.table_id then select number into new.previous_table from public.restaurant_tables where id=old.table_id; end if; return new; end; $$;
revoke all on function private.dining_table_history() from public,anon,authenticated;
create trigger dining_table_history before update of table_id on public.dining_sessions for each row execute function private.dining_table_history();

create function private.accept_online_kitchen() returns trigger language plpgsql security definer set search_path='' as $$
declare visit uuid; t uuid; ticket uuid;
begin
 if new.order_type<>'restaurant' then return new; end if;
 if new.status in ('cancelled','rejected') then
   update public.dining_sessions set status='void',revision=revision+1 where origin_order=new.id and status='open';
   update public.dining_order_rounds set status='cancelled' where session_id in(select id from public.dining_sessions where origin_order=new.id and status='void');
   return new;
 end if;
 if new.status<>'confirmed' or exists(select from public.dining_sessions where origin_order=new.id) then return new; end if;
 insert into public.restaurant_tables(business_id,number) values(new.business_id,'WEB-'||right(new.reference,8)) on conflict(business_id,number) do update set active=true returning id into t;
 insert into public.dining_sessions(business_id,table_id,waiter_id,waiter_name,customer_phone,customer_id,origin_order,source)
 values(new.business_id,t,auth.uid(),'Online',new.customer_phone_snapshot,new.customer_id,new.id,'online') returning id into visit;
 insert into public.dining_order_rounds(business_id,session_id,waiter_id,submission_key,waiter_name)
 values(new.business_id,visit,auth.uid(),gen_random_uuid(),'Online') returning id into ticket;
 insert into public.dining_order_items(business_id,round_id,catalog_item_id,name_snapshot,quantity,unit_price,note)
 select new.business_id,ticket,catalog_item_id,item_name_snapshot,quantity,round(line_total/quantity,2),concat_ws(' · ',variant_name_snapshot,instructions) from public.order_items where order_id=new.id;
 return new;
end; $$;
revoke all on function private.accept_online_kitchen() from public,anon,authenticated;
create trigger online_order_kitchen after update of status on public.orders for each row execute function private.accept_online_kitchen();

create function private.sync_round_lines() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status='cancelled' then update public.dining_order_items set preparation='cancelled' where round_id=new.id;
 elsif new.status='served' then update public.dining_order_items set preparation='served',picked_up_at=coalesce(picked_up_at,now()) where round_id=new.id;
 elsif new.status='ready' then update public.dining_order_items set preparation='ready',ready_at=coalesce(ready_at,now()) where round_id=new.id and preparation not in ('served','ready'); end if;
 return new;
end; $$;
revoke all on function private.sync_round_lines() from public,anon,authenticated;
create trigger sync_round_lines after update of status on public.dining_order_rounds for each row when(old.status is distinct from new.status) execute function private.sync_round_lines();

create function private.sync_online_bill() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.origin_order is not null and new.status='closed' then update public.orders set status='completed' where id=new.origin_order; end if;
 return new;
end; $$;
revoke all on function private.sync_online_bill() from public,anon,authenticated;
create trigger dining_online_closed after update of status on public.dining_sessions for each row when(old.status is distinct from new.status) execute function private.sync_online_bill();
