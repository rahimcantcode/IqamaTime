-- A request can only target the owner of a live session with a matching PIN.
-- The existing foreign keys remove sessions, preferences and check-ins atomically.
create or replace function public.delete_own_profile(
  p_user_id uuid, p_session_token text, p_pin_hash text
) returns boolean
language plpgsql security definer
set search_path = pg_catalog, pg_temp
as $$
begin
  if p_pin_hash is null or p_pin_hash !~ '^[0-9a-f]{64}$'
     or public.validate_private_session(p_user_id, p_session_token) is not true then
    return false;
  end if;
  delete from public.app_users
    where id = p_user_id and pin_hash = p_pin_hash;
  return found;
end;
$$;

revoke all on function public.delete_own_profile(uuid,text,text) from public, anon, authenticated, service_role;
grant execute on function public.delete_own_profile(uuid,text,text) to anon, authenticated;
