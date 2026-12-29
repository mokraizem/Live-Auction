-- For more than one socket server at once.

-- Messages between servers that are too long for NOTIFY, for a minute. Unlogged: losing them in a crash is fine.
create unlogged table relay (
  id bigint generated always as identity primary key,
  body text not null,
  at timestamptz not null default now()
);

-- When a server last closed and opened lots, so only one of them does it each second.
create table beat (at timestamptz not null);
insert into beat values ('-infinity');
