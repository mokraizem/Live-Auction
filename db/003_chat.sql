create table messages (
  id uuid primary key,                                    -- made by the browser, so a retry is recognised
  item text not null references items,                    -- the chat goes on when the item is sold again
  guest uuid references guests on delete set null,
  name text not null,                                     -- as the room saw it, kept after the guest is gone
  paddle integer not null,
  text text not null,
  reply uuid references messages on delete set null,
  at timestamptz not null default clock_timestamp()
);
create index messages_by_item on messages (item, at desc);
create index messages_by_guest on messages (guest);
create index messages_by_reply on messages (reply);

create table reactions (
  message uuid not null references messages on delete cascade,
  guest uuid not null references guests on delete cascade,
  reaction text not null,
  primary key (message, guest, reaction)
);
create index reactions_by_guest on reactions (guest);
