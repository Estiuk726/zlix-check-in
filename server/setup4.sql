-- Costs and check-ins now stay when the last device signs out. Before, they were deleted with the Gmail connection.
drop trigger clear_marks on zlix.conn;
drop function zlix.clear_marks();
-- A copy of them every night, kept for 30 days
create table zlix.marks_backup(taken date not null, day text not null, ref text not null, f text not null, at bigint not null, data text not null, primary key(taken, day, ref, f));
alter table zlix.marks_backup enable row level security;
revoke all on zlix.marks_backup from public, anon, authenticated;
insert into zlix.marks_backup select current_date, day, ref, f, at, data from zlix.marks;
select cron.schedule('zlix-backup','41 2 * * *',$$insert into zlix.marks_backup select current_date, day, ref, f, at, data from zlix.marks on conflict do nothing; delete from zlix.marks_backup where taken < current_date - 30$$);
-- Every guest whose tour is done, readable in Supabase: Table Editor, schema zlix, served_guests. It stays when you sign out.
create table zlix.served_guests(tour_date date not null, tour_time text not null, tour text not null, guest text not null, phone text, language text, guests int not null, with_transport int not null, price_eur numeric(10,2), your_share_eur numeric(10,2), checked_in int, no_show boolean not null default false, note text, booking text primary key);
create index on zlix.served_guests(tour_date desc);
alter table zlix.served_guests enable row level security;
revoke all on zlix.served_guests from public, anon, authenticated;
alter table zlix.conf add served_at bigint not null default 0;
