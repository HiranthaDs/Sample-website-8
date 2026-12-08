-- Password sign-in is sufficient for an active administrator session.
-- Business permissions and protected temporary-password checks remain in force.
create or replace function private.editorial_session_ready()
returns boolean
language sql
stable
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and coalesce((select auth.jwt())->'app_metadata'->>'must_change_password', '') <> 'true';
$$;
