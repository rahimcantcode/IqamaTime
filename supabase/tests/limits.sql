-- Run only in the disposable CI database after the existing account tests.
\ir ../migrations/009_profile_limits.sql
\ir ../migrations/009_profile_limits.sql
set role anon;
do $$
declare
  s record;
  pin text := repeat('a',64);
  wrong text := repeat('b',64);
begin
  if has_schema_privilege('anon','iqama_guard','usage')
     or has_function_privilege('anon','public.iqama_security_totals()','execute')
     or has_function_privilege('authenticated','public.login_app_user(text,text)','execute')
    then raise exception 'Unexpected public access'; end if;
  perform set_config('request.headers','{"cf-connecting-ip":"2001:db8::3"}',true);
  select * into strict s from public.create_app_user('limit_test',pin);
  if exists(select from public.create_app_user('limit_test',pin))
    or exists(select from public.create_app_user('invalid_pin','')) then raise exception 'Invalid signup'; end if;
  for i in 1..4 loop
    perform 1 from public.create_app_user('fixture_'||i,pin);
    if not found then raise exception 'Early signup limit'; end if;
  end loop;
  perform set_config('request.headers','{"cf-connecting-ip":"2001:db8::4"}',true);
  if exists(select from public.create_app_user('limited',pin)) or
    current_setting('response.status',true) is distinct from '429' then raise exception 'Missing signup limit'; end if;
  perform set_config('request.headers','{"x-forwarded-for":"192.0.2.8, 192.0.2.9"}',true);
  perform 1 from public.create_app_user('other_network',pin);
  if not found then raise exception 'Unrelated network blocked'; end if;
  perform 1 from public.login_app_user('LIMIT_test',wrong);
  select * into strict s from public.login_app_user('limit_test',pin);
  for i in 1..5 loop
    perform set_config('response.status','200',true);
    if exists(select from public.login_app_user('LIMIT_TEST',wrong))
       or current_setting('response.status') <> '200' then raise exception 'Failure accounting'; end if;
  end loop;
  perform set_config('request.headers','{"cf-connecting-ip":"192.0.2.18"}',true);
  if exists(select from public.login_app_user('limit_test',pin)) or
     current_setting('response.status',true) is distinct from '429' then raise exception 'Missing account limit'; end if;
  perform public.get_private_user_settings(s.out_user_id,s.out_session_token);
  perform public.save_private_prayer_checkin_v2(s.out_user_id,s.out_session_token,current_date,'fajr','Fajr','');
  perform 1 from public.login_app_user('other_network',pin);
  if not found then raise exception 'Other account blocked'; end if;
end $$;
reset role;
do $$
begin
  if (select hits from iqama_guard.counters where kind='signup_total') <> 7
     then raise exception 'Rejected source consumed site allowance'; end if;
end $$;
update iqama_guard.counters set expires=now()-interval '1 second' where kind='login_user';
set role anon;
do $$
begin
  perform 1 from public.login_app_user('limit_test',repeat('a',64));
  if not found then raise exception 'Expired lockout persisted'; end if;
end $$;
reset role;
set role service_role;
do $$
declare report jsonb := public.iqama_security_totals();
begin
  if (report->>'blocked')::int < 2 or (report->>'failed')::int < 6
    then raise exception 'Counters incomplete'; end if;
end $$;
reset role;
