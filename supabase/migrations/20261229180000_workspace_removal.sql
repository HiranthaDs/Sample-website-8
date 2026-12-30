create function private.guard_removal() returns trigger language plpgsql set search_path='' as $$
begin
 if current_user <> 'service_role' and ((tg_op='INSERT' and new.removed_from_list_by is not null) or (tg_op='UPDATE' and new.removed_from_list_by is distinct from old.removed_from_list_by)) then raise insufficient_privilege; end if;
 return new;
end $$;
revoke all on function private.guard_removal() from public,anon,authenticated;
do $$ declare t text;begin
 foreach t in array array['orders','customers','dining_sessions'] loop
 execute format('alter table public.%I add column removed_from_list_by uuid references public.profiles(id)',t);
 execute format('create trigger protect_removal before insert or update on public.%I for each row execute function private.guard_removal()',t);
 end loop;
end $$;
alter function public.dining_command(text,uuid,uuid,integer,text,text,jsonb) set schema private;
revoke all on function private.dining_command(text,uuid,uuid,integer,text,text,jsonb) from public,anon,authenticated,service_role;
create function public.dining_command(action text,visit uuid,request_id uuid,expected_revision integer,table_number text default null,phone text default null,lines jsonb default '[]')
returns uuid language plpgsql security definer set search_path='' as $$
begin
 if action is null or action not in ('round','move','close') then raise insufficient_privilege;end if;
 return private.dining_command(action,visit,request_id,expected_revision,table_number,phone,lines);
end $$;
revoke all on function public.dining_command(text,uuid,uuid,integer,text,text,jsonb) from public,anon;
grant execute on function public.dining_command(text,uuid,uuid,integer,text,text,jsonb) to authenticated;
create function public.confirm_dining_void(actor uuid,visit uuid,request_id uuid,expected_revision integer)
returns uuid language plpgsql security definer set search_path='' as $$
begin
 perform set_config('request.jwt.claims',jsonb_build_object('sub',actor)::text,true);
 return private.dining_command('void',visit,request_id,expected_revision);
end $$;
revoke all on function public.confirm_dining_void(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.confirm_dining_void(uuid,uuid,uuid,integer) to service_role;
