-- Every GetYourGuide email is read once and kept here, encrypted. Devices only ask for what is new.
create sequence zlix.mail_seq;
create table zlix.mail(id text primary key, k text not null default 'todo', old boolean not null default false, seq bigint, data text);
create unique index on zlix.mail(seq);
create index on zlix.mail(id desc) where k = 'todo';
alter table zlix.mail enable row level security;
revoke all on zlix.mail from public, anon, authenticated;
revoke all on sequence zlix.mail_seq from public, anon, authenticated;
alter table zlix.conn add listed boolean not null default false, add busy_until bigint not null default 0, add seen jsonb not null default '{}';
