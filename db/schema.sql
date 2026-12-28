-- Portfolio storage. Apply once to the Neon database before the first deploy.
-- Safe to run again: nothing here drops or rewrites data.

create table if not exists visitors (
  id          uuid primary key,
  serial      integer not null unique check (serial > 0),
  -- HMAC-SHA-256 of the address and browser string. The raw values are never stored.
  device_hash text not null unique check (length(device_hash) = 64),
  city        text check (length(city) <= 80),
  country     text check (length(country) = 2),
  first_seen  timestamptz not null default now()
);

create table if not exists messages (
  id          uuid primary key,
  name        text not null check (length(name) between 1 and 80),
  contact     text not null check (length(contact) between 1 and 254),
  details     text not null check (length(details) between 1 and 4000),
  intent      text not null,
  source      text not null,
  sender_hash text not null check (length(sender_hash) = 64),
  created_at  timestamptz not null default now(),
  emailed_at  timestamptz
);

create index if not exists messages_sender_recent on messages (sender_hash, created_at desc);
create index if not exists messages_recent on messages (created_at desc);
