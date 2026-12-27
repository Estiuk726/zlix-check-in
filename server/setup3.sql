-- Check-ins, ticket marks and notes, shared between devices. One row per detail, so two devices never undo each other.
create sequence zlix.marks_seq;
create table zlix.marks(day text not null, ref text not null, f text not null, at bigint not null, seq bigint not null, data text not null, primary key(day, ref, f));
create unique index on zlix.marks(seq);
alter table zlix.marks enable row level security;
revoke all on zlix.marks from public, anon, authenticated;
revoke all on sequence zlix.marks_seq from public, anon, authenticated;
-- When the last device signs out, the connection is deleted, and these go with it
create function zlix.clear_marks() returns trigger language plpgsql set search_path = '' as $$begin delete from zlix.marks; return null; end$$;
revoke all on function zlix.clear_marks() from public, anon, authenticated;
create trigger clear_marks after delete on zlix.conn for each statement execute function zlix.clear_marks();
