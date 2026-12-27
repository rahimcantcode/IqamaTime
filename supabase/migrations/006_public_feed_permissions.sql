-- Run with a migration owner. Roll back if inherited privileges defeat the boundary.
begin;
revoke all on public.masjids, public.prayer_times, public.community_events, public.scrape_logs,
  public.app_users, public.app_user_sessions, public.user_settings, public.user_prayer_checkins
  from public, anon, authenticated;
grant select on public.masjids, public.prayer_times, public.community_events to anon, authenticated;
grant select, insert, update on public.masjids, public.prayer_times, public.community_events to service_role;
grant insert on public.scrape_logs to service_role;
grant select on public.app_users, public.user_settings, public.user_prayer_checkins to service_role;

-- Service role bypasses RLS. Remove legacy write policies that defaulted to PUBLIC.
drop policy if exists "service insert prayer_times" on public.prayer_times;
drop policy if exists "service update prayer_times" on public.prayer_times;
drop policy if exists "service insert masjids" on public.masjids;
drop policy if exists "service update masjids" on public.masjids;
drop policy if exists "service insert community_events" on public.community_events;
drop policy if exists "service update community_events" on public.community_events;
drop policy if exists "service insert scrape_logs" on public.scrape_logs;

-- Only the owning SECURITY DEFINER routines should call these internal helpers.
revoke execute on function public.create_private_session(uuid),
  public.validate_private_session(uuid,text) from public, anon, authenticated;

do $$
declare
  client text;
  rel regclass;
begin
  foreach client in array array['anon','authenticated'] loop
    foreach rel in array array['public.masjids'::regclass,'public.prayer_times'::regclass,
      'public.community_events'::regclass,'public.scrape_logs'::regclass,
      'public.app_users'::regclass,'public.app_user_sessions'::regclass,
      'public.user_settings'::regclass,'public.user_prayer_checkins'::regclass] loop
      if has_any_column_privilege(client,rel,'INSERT,UPDATE')
          or has_table_privilege(client,rel,'DELETE,TRUNCATE')
          or not (select relrowsecurity from pg_class where oid=rel) then
        raise exception 'Unexpected privileges or RLS state for % on %', client,rel;
      end if;
      if rel not in ('public.masjids'::regclass,'public.prayer_times'::regclass,
                     'public.community_events'::regclass) and has_any_column_privilege(client,rel,'SELECT') then
        raise exception 'Unexpected private read for % on %',client,rel;
      end if;
    end loop;
    if has_function_privilege(client,'public.create_private_session(uuid)','EXECUTE')
        or has_function_privilege(client,'public.validate_private_session(uuid,text)','EXECUTE') then
      raise exception 'Unexpected session helper access';
    end if;
  end loop;
  if not exists (select 1 from pg_roles where rolname='service_role' and rolbypassrls) then
    raise exception 'Expected Supabase service role to bypass RLS';
  end if;
end $$;
commit;
