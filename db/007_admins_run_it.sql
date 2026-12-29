-- A deleted item leaves the site, but its row stays, because what people won stays theirs.
alter table items add column deleted boolean not null default false;
