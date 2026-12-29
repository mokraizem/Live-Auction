-- A guest is a person now: for seven days, or for good once they have an account. Browsers have rows of their own.
create table pictures (
  id uuid primary key default gen_random_uuid(),          -- a new picture gets a new id, so browsers may keep the old one
  type text not null,
  bytes bytea not null
);

create table sessions (
  secret_hash bytea primary key,
  guest uuid not null references guests on delete cascade,
  expires_at timestamptz not null
);
create index sessions_by_guest on sessions (guest);
insert into sessions select secret_hash, id, expires_at from guests where expires_at < 'infinity';

alter table guests
  drop column secret_hash,
  add column email text unique check (email = lower(email)),
  add column password_hash text,
  add column role text not null default 'customer' check (role in ('customer', 'admin')),
  add column blocked boolean not null default false,
  add column photo uuid references pictures on delete set null,
  add column joined_at timestamptz not null default now(),
  add check ((email is null) = (password_hash is null)),
  add check (email is null or (name is not null and expires_at = 'infinity')),
  add check (role = 'customer' or email is not null);

create table password_links (
  secret_hash bytea primary key,
  guest uuid not null references guests on delete cascade,
  expires_at timestamptz not null
);
create index password_links_by_guest on password_links (guest);

-- A guest who wins has until claim_until to sign in. Then the lot goes to the next highest bidder.
alter table lots
  add column claim_until timestamptz,
  add column settled_at timestamptz,                      -- when it was final who gets it, or that nobody does
  add check (not open or (claim_until is null and settled_at is null)),
  add check (claim_until is null or settled_at is null);
update lots set settled_at = ends_at where not open;

alter table items
  add column on_sale boolean not null default true,
  add column on_sale_at timestamptz not null default now(), -- the last time it was put on sale
  add column again boolean not null default true,         -- back on sale after it sold
  add column picture text;                                -- its address on the site
update items set picture = '/lots/' || slug || '.webp';
alter table items add check (not on_sale or picture is not null);
