begin;
-- Qualify conflict targets against table columns, not output parameters.
create or replace function public.upsert_private_prayer_checkin(
  p_user_id uuid,
  p_session_token text,
  p_prayer_date date,
  p_prayer text,
  p_prayer_label text,
  p_adhan_time text default ''
)
returns table(
  id uuid,
  prayer_date date,
  prayer text,
  prayer_label text,
  adhan_time text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
#variable_conflict use_column
begin
  if not public.validate_private_session(p_user_id, p_session_token) then
    raise exception 'Not authenticated.';
  end if;

  return query
  insert into public.user_prayer_checkins(user_id, prayer_date, prayer, prayer_label, adhan_time)
  values (p_user_id, p_prayer_date, lower(p_prayer), p_prayer_label, coalesce(p_adhan_time, ''))
  on conflict (user_id, prayer_date, prayer)
  do update set prayer_label = excluded.prayer_label, adhan_time = excluded.adhan_time, updated_at = now()
  returning user_prayer_checkins.id, user_prayer_checkins.prayer_date, user_prayer_checkins.prayer, user_prayer_checkins.prayer_label, user_prayer_checkins.adhan_time, user_prayer_checkins.created_at, user_prayer_checkins.updated_at;
end;
$$;

create or replace function public.save_private_prayer_checkin_v2(
  p_user_id uuid,
  p_session_token text,
  p_prayer_date date,
  p_prayer text,
  p_prayer_label text,
  p_adhan_time text default ''
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
begin
  perform public.upsert_private_prayer_checkin(p_user_id,p_session_token,p_prayer_date,
    p_prayer,p_prayer_label,p_adhan_time);
  return true;
end;
$$;

-- App profiles use a separate session, not Supabase Auth. Keep only the
-- published entry points callable by the publishable client. All relations
-- and non-system function references in these bodies are schema-qualified.
do $$
declare
  signature text;
  fn regprocedure;
  internal boolean;
begin
  foreach signature in array array[
    'public.normalize_app_username(text)',
    'public.keep_mas_dallas_events_active()',
    'public.create_private_session(uuid)',
    'public.validate_private_session(uuid,text)',
    'public.create_app_user(text,text)',
    'public.login_app_user(text,text)',
    'public.get_private_user_settings(uuid,text)',
    'public.save_private_user_settings(uuid,text,text[])',
    'public.get_private_prayer_checkins(uuid,text,date,date)',
    'public.upsert_private_prayer_checkin(uuid,text,date,text,text,text)',
    'public.save_private_prayer_checkin_v2(uuid,text,date,text,text,text)',
    'public.delete_private_prayer_checkin(uuid,text,date,text)'
  ] loop
    fn := to_regprocedure(signature);
    -- The hosted trigger is absent from new databases.
    if fn is null and signature = 'public.keep_mas_dallas_events_active()' then continue; end if;
    if fn is null then raise exception 'Missing function %',signature; end if;
    internal := signature in ('public.normalize_app_username(text)',
      'public.keep_mas_dallas_events_active()', 'public.create_private_session(uuid)',
      'public.validate_private_session(uuid,text)');
    execute format('alter function %s set search_path = pg_catalog, pg_temp',fn);
    execute format('revoke execute on function %s from public, anon, authenticated',fn);
    if not internal then
      execute format('grant execute on function %s to anon',fn);
    end if;
    if has_function_privilege('authenticated',fn,'execute') or
       has_function_privilege('anon',fn,'execute') = internal then
      raise exception 'Unexpected inherited grant for %',signature;
    end if;
  end loop;
end $$;
commit;
