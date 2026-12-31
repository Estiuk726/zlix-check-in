-- Whether the review emails were looked up once
alter table zlix.conn add reviews boolean not null default false;
