-- How often somebody tried something lately, such as signing in. Here and not in memory, so it holds across all servers and after a restart.
create table tries (
  key text primary key,
  count integer not null,
  until timestamptz not null
);
alter table tries enable row level security;
