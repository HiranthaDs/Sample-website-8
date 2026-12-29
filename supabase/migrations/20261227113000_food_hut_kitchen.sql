alter table public.dining_order_rounds add column cooked_at timestamptz, add column collected_at timestamptz,
  add column cooked_by uuid references public.profiles, add column collected_by uuid references public.profiles;
create index dining_kitchen_queue_idx on public.dining_order_rounds(business_id,submitted_at) where status in ('submitted','ready');
create function public.dining_ticket_status(ticket uuid, next_status text) returns void
language plpgsql security definer set search_path='' as $$
declare
 business uuid := (select id from public.businesses where code='restaurant');
 actor uuid := auth.uid();
 manager boolean := private.has_permission(business,'orders.write');
 r public.dining_order_rounds;
begin
 if actor is null or not private.has_permission(business,'dining.serve') or not private.editorial_session_ready() then
   raise exception 'Food Hut access required' using errcode='42501';
 end if;
 select * into strict r from public.dining_order_rounds where id=ticket and business_id=business for update;
 if next_status='ready' and manager then
   if r.status in ('ready','served') then return; end if;
   if r.status<>'submitted' then raise exception 'This ticket cannot be cooked'; end if;
   update public.dining_order_rounds set status='ready',cooked_at=now(),cooked_by=actor where id=ticket;
 elsif next_status='served' and (manager or exists(select from public.dining_sessions where id=r.session_id and waiter_id=actor)) then
   if r.status='served' then return; end if;
   if r.status<>'ready' then raise exception 'Wait for the kitchen to mark this order cooked'; end if;
   update public.dining_order_rounds set status='served',collected_at=now(),collected_by=actor where id=ticket;
 else raise exception 'This action requires a different staff role' using errcode='42501';
 end if;
end;
$$;
revoke all on function public.dining_ticket_status(uuid,text) from public,anon;
grant execute on function public.dining_ticket_status(uuid,text) to authenticated;
