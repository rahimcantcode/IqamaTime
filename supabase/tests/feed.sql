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
