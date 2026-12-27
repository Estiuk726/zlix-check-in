-- Private storage for the Zlix server. It is not reachable through Supabase's public API.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;
create schema if not exists zlix;
revoke all on schema zlix from public, anon, authenticated;
create table zlix.conf(id int primary key default 1 check(id=1), cron_key text not null default encode(extensions.gen_random_bytes(32),'hex'), vapid_pub text, vapid_key text);
insert into zlix.conf default values;
create table zlix.conn(id int primary key default 1 check(id=1), email text not null, refresh text, access text, access_until bigint not null default 0, primed boolean not null default false, checked_at bigint not null default 0, seen_at bigint not null default 0);
create table zlix.codes(hash text primary key, kind text not null, challenge text not null, expires bigint not null);
create table zlix.sessions(hash text primary key, created bigint not null, used bigint not null);
create table zlix.push(endpoint text primary key, session text not null references zlix.sessions(hash) on delete cascade);
create table zlix.notes(id text primary key, kind text not null, ref text, day text, title text not null default '', body text not null default '', at bigint not null);
create index on zlix.notes(at desc);
create index on zlix.push(session);
alter table zlix.conf enable row level security;
alter table zlix.conn enable row level security;
alter table zlix.codes enable row level security;
alter table zlix.sessions enable row level security;
alter table zlix.push enable row level security;
alter table zlix.notes enable row level security;
revoke all on all tables in schema zlix from public, anon, authenticated;
-- Look for new emails every minute, but only while Gmail is connected
select cron.schedule('zlix-check','* * * * *',$$select net.http_post(url:='https://hfwpyegajbniuwraddly.supabase.co/functions/v1/zlix/cron',headers:=jsonb_build_object('x-cron',c.cron_key),body:='{}'::jsonb,timeout_milliseconds:=20000) from zlix.conf c where exists(select 1 from zlix.conn where refresh is not null)$$);
select cron.schedule('zlix-tidy','17 3 * * *',$$delete from cron.job_run_details where end_time < now() - interval '2 days'$$);
