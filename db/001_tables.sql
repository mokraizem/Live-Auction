-- One row per browser session. The browser holds the secret; only its hash is kept here.
create table guests (
  id uuid primary key default gen_random_uuid(),
  secret_hash bytea not null unique,
  expires_at timestamptz not null,
  name text,
  paddle integer unique check (paddle between 1 and 999),
  check ((name is null) = (paddle is null))
);

-- The objects. Each one is sold again and again; every sale is a row in lots.
create table items (
  slug text primary key,
  title text not null,
  kind text not null,
  made text not null,
  condition text not null,
  start_cents integer not null check (start_cents > 0),
  step_cents integer not null check (step_cents > 0),
  run_seconds integer not null check (run_seconds > 0)
);

create table lots (
  id integer primary key generated always as identity,
  item text not null references items,
  open boolean not null default true,
  ends_at timestamptz not null,
  price_cents integer,                                    -- null until the first bid
  leader uuid references guests on delete set null,
  version integer not null default 1                      -- goes up with every change
);
create unique index one_open_lot_per_item on lots (item) where open;
create index lots_by_item on lots (item, id desc);

create table bids (
  id uuid primary key,                                    -- made by the browser, so a retry is recognised
  lot integer not null references lots,
  guest uuid references guests on delete set null,
  name text not null,                                     -- as the room saw it, kept after the guest is gone
  paddle integer not null,
  cents integer not null,
  at timestamptz not null default clock_timestamp()
);
create unique index one_bid_per_price on bids (lot, cents);
create index bids_by_guest on bids (guest);
create index lots_by_leader on lots (leader);
