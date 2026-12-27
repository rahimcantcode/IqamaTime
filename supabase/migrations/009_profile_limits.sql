-- One transaction. Preserve the existing public signatures and sessions.
begin;
set local lock_timeout = '4s';
create schema if not exists iqama_guard;
revoke all on schema iqama_guard from public, anon, authenticated, service_role;

create table if not exists iqama_guard.counters (
  kind text not null,
  bucket text not null,
  expires timestamptz not null,
  hits int not null,
  primary key(kind,bucket)
);
create index if not exists counters_expiry on iqama_guard.counters(expires);
create table if not exists iqama_guard.config (
  singleton boolean primary key check(singleton),
  salt uuid not null default gen_random_uuid()
);
insert into iqama_guard.config(singleton) values(true) on conflict do nothing;
revoke all on all tables in schema iqama_guard from public, anon, authenticated, service_role;

-- Never store an address or a username. Group IPv6 addresses within one /64.
-- IP is a secondary signal only. Account and site limits are independent of headers.
create or replace function iqama_guard.source_key() returns text
language plpgsql set search_path = pg_catalog, pg_temp as $$
declare
  h jsonb := coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
  addr inet;
begin
  begin
    addr := coalesce(nullif(h->>'cf-connecting-ip',''),
                     trim(split_part(h->>'x-forwarded-for',',',1)))::inet;
  exception when invalid_text_representation then addr := null;
  end;
  if family(addr)=6 then addr := network(set_masklen(addr,64)); end if;
  -- A fixed number of salted network buckets bounds storage during address churn.
  return (select left(md5(salt::text || coalesce(host(addr),'unknown')),5) from iqama_guard.config);
end $$;

-- The conflict update locks each bucket. Blocked attempts cannot extend a window.
-- Saturate one above the limit so monitoring can distinguish an actual block.
create or replace function iqama_guard.consume(k text, b text, cap int, span interval)
returns boolean language plpgsql set search_path = pg_catalog, pg_temp as $$
declare n int;
begin
  insert into iqama_guard.counters as c(kind,bucket,expires,hits)
    values(k,b,statement_timestamp()+span,1)
  on conflict(kind,bucket) do update set
    expires = case when c.expires <= statement_timestamp() then excluded.expires else c.expires end,
    hits = case when c.expires <= statement_timestamp() then 1 else c.hits+1 end
    where c.expires <= statement_timestamp() or c.hits <= cap
  returning hits into n;
  return coalesce(n <= cap,false);
end $$;

-- Hourly aggregate counts only. Remove stale keys in bounded batches on activity.
create or replace function iqama_guard.record_event(k text) returns void
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  perform iqama_guard.consume(k,floor(extract(epoch from statement_timestamp())/3600)::text,
                              1000,interval '26 hours');
  delete from iqama_guard.counters where ctid in
    (select ctid from iqama_guard.counters where expires <= statement_timestamp()
     order by expires limit 16 for update skip locked);
end $$;
revoke all on all functions in schema iqama_guard from public, anon, authenticated, service_role;

create or replace function public.create_app_user(p_username text,p_pin_hash text)
returns table(out_user_id uuid,out_username text,out_session_token text)
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare u text; uid uuid;
begin
  if coalesce(octet_length(p_username),0) not between 3 and 24
     or coalesce(p_pin_hash,'') !~ '^[a-f0-9]{64}$' then return; end if;
  u := public.normalize_app_username(p_username);
  if length(u) < 3 then return; end if;
  if not iqama_guard.consume('signup_ip',iqama_guard.source_key(),6,'1 hour') then
    perform iqama_guard.record_event('signup_block');
    perform set_config('response.status','429',true);
    return;
  end if;
  if not iqama_guard.consume('signup_total','all',120,'1 hour') then
    perform iqama_guard.record_event('signup_block');
    perform set_config('response.status','429',true);
    return;
  end if;
  insert into public.app_users(username,username_lower,pin_hash,last_login_at)
    values(u,u,p_pin_hash,now()) on conflict(username_lower) do nothing returning id into uid;
  if uid is null then return; end if;
  insert into public.user_settings(user_id) values(uid) on conflict(user_id) do nothing;
  perform iqama_guard.record_event('signup_ok');
  return query select uid,u,public.create_private_session(uid);
end $$;

create or replace function public.login_app_user(p_username text,p_pin_hash text)
returns table(out_user_id uuid,out_username text,out_session_token text)
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare u text; uid uuid; valid boolean; blocked boolean := false;
begin
  if coalesce(octet_length(p_username),0) not between 3 and 24
     or coalesce(p_pin_hash,'') !~ '^[a-f0-9]{64}$' then return; end if;
  u := public.normalize_app_username(p_username);
  if not iqama_guard.consume('login_ip',iqama_guard.source_key(),40,'15 minutes') then
    blocked := true;
  elsif not iqama_guard.consume('login_total','all',1500,'15 minutes') then
    blocked := true;
  else
    select a.id into uid from public.app_users a where a.username_lower=u;
    -- Allocate an account counter only for existing accounts.
    if uid is not null then
      blocked := not iqama_guard.consume('login_user',uid::text,5,'15 minutes');
    end if;
  end if;
  if blocked then
    perform iqama_guard.record_event('login_block');
    perform set_config('response.status','429',true);
    return;
  end if;
  select a.pin_hash=p_pin_hash into valid from public.app_users a where a.id=uid;
  if valid is distinct from true then
    -- Raising here would roll back the failed attempt along with the transaction.
    perform iqama_guard.record_event('login_fail');
    return;
  end if;
  delete from iqama_guard.counters where kind='login_user' and bucket=uid::text;
  update public.app_users set last_login_at=now() where id=uid;
  insert into public.user_settings(user_id) values(uid) on conflict(user_id) do nothing;
  return query select uid,u,public.create_private_session(uid);
end $$;
revoke all on function public.create_app_user(text,text), public.login_app_user(text,text)
  from public,anon,authenticated,service_role;
grant execute on function public.create_app_user(text,text), public.login_app_user(text,text) to anon;

-- No client access. Only coarse totals for the last two hourly buckets.
create or replace function public.iqama_security_totals() returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select jsonb_build_object(
    'database_bytes',pg_database_size(current_database()),
    'registrations',coalesce(sum(hits) filter(where kind='signup_ok'),0),
    'failed',coalesce(sum(hits) filter(where kind='login_fail'),0),
    'blocked',coalesce(sum(hits) filter(where kind in ('signup_block','login_block')),0))
  from iqama_guard.counters where kind in ('signup_ok','signup_block','login_block','login_fail')
  and bucket in (floor(extract(epoch from now())/3600)::text,(floor(extract(epoch from now())/3600)-1)::text)
$$;
revoke all on function public.iqama_security_totals() from public,anon,authenticated;
grant execute on function public.iqama_security_totals() to service_role;
notify pgrst,'reload schema';
commit;
