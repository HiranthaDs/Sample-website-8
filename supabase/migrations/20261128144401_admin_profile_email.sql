alter table public.profiles
add column email text
check (email is null or email = lower(email));

create unique index profiles_email_uidx
on public.profiles(email)
where email is not null;

update public.profiles p
set email = lower(u.email)
from auth.users u
where u.id = p.id and u.email is not null;

create or replace function private.handle_auth_user_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name, status)
  values (
    new.id,
    lower(new.email),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), ''),
    'active'
  )
  on conflict (id) do update set
    email = excluded.email,
    display_name = coalesce(public.profiles.display_name, excluded.display_name),
    updated_at = statement_timestamp();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_profile_sync
after insert or update of email, raw_user_meta_data on auth.users
for each row execute function private.handle_auth_user_profile();

drop function private.handle_new_auth_user();
