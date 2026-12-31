-- Guides: who they are, which days they may see, and where they are signed in. Passwords are only kept as a hash.
create table zlix.guides(id text primary key, name text not null, pass text not null unique, created bigint not null, seen bigint not null default 0);
create table zlix.guide_days(guide text not null references zlix.guides(id) on delete cascade, day text not null, slots text[] not null default '{}', phones boolean not null default false, primary key(guide, day));
create table zlix.guide_sessions(hash text primary key, guide text not null references zlix.guides(id) on delete cascade, used bigint not null);
create index on zlix.guide_sessions(guide);
alter table zlix.guides enable row level security;
alter table zlix.guide_days enable row level security;
alter table zlix.guide_sessions enable row level security;
revoke all on zlix.guides, zlix.guide_days, zlix.guide_sessions from public, anon, authenticated;
