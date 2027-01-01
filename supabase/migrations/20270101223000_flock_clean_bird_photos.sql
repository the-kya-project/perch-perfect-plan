-- Bird photos in the Flock (Brittany, Jan 1, 2027): other members only ever see
-- a cleaned copy, with no location or camera details. The owner's own photo is
-- never changed. Additive: one private bucket for the copies and one table that
-- remembers, per bird, whether its current photo could be cleaned. Both are for
-- the server only: no app user can read or write either.
-- Code: src/lib/flockBirdPhoto.server.ts.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('flock-birds', 'flock-birds', false, 15728640, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create table if not exists public.flock_bird_photos (
  bird_id uuid primary key references public.birds (id) on delete cascade,
  source_path text not null,
  problem boolean not null default false,
  checked_at timestamptz not null default now()
);
comment on table public.flock_bird_photos is
  'Whether each bird''s current photo has a cleaned copy in flock-birds (same path), or couldn''t be cleaned (problem: never shown to other members, and the owner is told).';
alter table public.flock_bird_photos enable row level security;
revoke all on public.flock_bird_photos from anon, authenticated;
grant all on public.flock_bird_photos to service_role;
