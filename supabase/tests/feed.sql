-- For a disposable, empty PostgreSQL CI instance only. No external connection.
\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema extensions;
create extension pgcrypto with schema extensions;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
\ir ../migrations/001_initial_schema.sql
\ir ../migrations/002_community_events.sql
\ir ../migrations/003_dedupe_iant_events.sql
\ir ../migrations/003_private_profiles.sql
\ir ../migrations/004_masjids_unique_name.sql
\ir ../migrations/005_prayer_times_jummah3.sql
\ir ../migrations/006_public_feed_permissions.sql
\ir ../migrations/006_public_feed_permissions.sql

set role service_role;
insert into masjids(name,city) values ('Fixture','Dallas');
insert into prayer_times(masjid_id,date) select id,current_date from masjids;
update prayer_times set fajr='6:30 AM';
insert into scrape_logs(success) values(true);
insert into community_events(title,source_url,source_name,content_hash,active)
values ('Private draft','https://example.org','Fixture','fixture',false);
reset role;
set role anon;
do $$
begin
  if (select count(*) from prayer_times where fajr='6:30 AM') <> 1
    or exists(select 1 from community_events) then
    raise exception 'Public visibility check failed';
  end if;
  perform public.create_app_user('demo_test','fixture');
  perform public.get_private_user_settings(s.out_user_id,s.out_session_token)
    from public.login_app_user('demo_test','fixture') s;
end $$;
reset role;

-- Test the hosted trigger signature and a second application of the ACL changes.
create function public.keep_mas_dallas_events_active() returns trigger
language plpgsql as $$ begin return new; end $$;
\ir ../migrations/007_function_permissions.sql
\ir ../migrations/007_function_permissions.sql
set role anon;
do $$
declare
  session_row record;
  other_row record;
  denied boolean := false;
begin
  select * into session_row from public.login_app_user('demo_test','fixture');
  select * into other_row from public.create_app_user('other_test','different');
  perform public.save_private_user_settings(session_row.out_user_id,session_row.out_session_token,array['one']);
  perform public.get_private_user_settings(session_row.out_user_id,session_row.out_session_token);
  perform public.upsert_private_prayer_checkin(session_row.out_user_id,session_row.out_session_token,current_date,'fajr','Fajr','');
  perform public.save_private_prayer_checkin_v2(session_row.out_user_id,session_row.out_session_token,current_date,'fajr','Fajr','');
  if (select count(*) from public.get_private_prayer_checkins(session_row.out_user_id,
      session_row.out_session_token,current_date,current_date)) <> 1 then raise exception 'Check-in missing'; end if;
  perform public.delete_private_prayer_checkin(session_row.out_user_id,session_row.out_session_token,current_date,'fajr');
  begin
    perform public.get_private_user_settings(other_row.out_user_id,session_row.out_session_token);
  exception when raise_exception then
    denied := sqlerrm = 'Not authenticated.';
  end;
  if not denied then raise exception 'Cross-account read was not denied'; end if;
end $$;
reset role;

\ir ../migrations/008_delete_own_profile.sql
\ir ../migrations/008_delete_own_profile.sql
set role anon;
do $$
declare
  a record;
  b record;
  secret text := repeat('f',64);
begin
  select * into a from public.create_app_user('delete_fixture',secret);
  select * into b from public.create_app_user('keep_fixture',secret);
  perform public.login_app_user('delete_fixture',secret);
  perform public.save_private_prayer_checkin_v2(a.out_user_id,a.out_session_token,current_date,'fajr','Fajr','');
  if public.delete_own_profile(a.out_user_id,b.out_session_token,secret)
     or public.delete_own_profile(a.out_user_id,a.out_session_token,repeat('a',64))
     or public.delete_own_profile(a.out_user_id,null,secret)
     or public.delete_own_profile(a.out_user_id,a.out_session_token,null) then
    raise exception 'Profile deletion authorization failed';
  end if;
  if public.delete_own_profile(a.out_user_id,a.out_session_token,secret) is not true
     or public.delete_own_profile(a.out_user_id,a.out_session_token,secret) is not false then
    raise exception 'Expected only one successful deletion';
  end if;
  perform public.get_private_user_settings(b.out_user_id,b.out_session_token);
  perform set_config('iqama.deleted_id',a.out_user_id::text,false);
end $$;
reset role;
do $$
declare
  removed uuid := current_setting('iqama.deleted_id')::uuid;
begin
  if exists (select from public.app_users where id=removed)
    or exists (select from public.user_settings where user_id=removed)
    or exists (select from public.app_user_sessions where user_id=removed)
    or exists (select from public.user_prayer_checkins where user_id=removed) then
    raise exception 'Profile data remained after deletion';
  end if;
end $$;

\ir limits.sql
