-- Save a post to the bird's moments (backlog CR8, spec
-- docs/specs/community-navigation-redesign.md §6 "Saving to moments").
--
-- Additive only. A plain, nullable column on the care table `moments`, with no
-- new policy: the existing owner-only insert and member read policies still
-- decide who writes and reads a moment. The column links a custom moment to the
-- Flock post it came from, so the post page can say "Saved to [bird]'s moments"
-- and a post is never saved twice (the unique index). It is deliberately not a
-- foreign key: a deleted post leaves the owner's keepsake exactly as it is.
-- Every existing row keeps flock_post_id null, so the Moments page and every
-- other reader of `moments` sees nothing different.
--
-- BEFORE: moments(id, bird_id, kind, title, on_date, recurs, auto_generated, created_at, photo_path)
-- AFTER:  + moments.flock_post_id uuid (nullable, unique when set)

alter table public.moments
  add column if not exists flock_post_id uuid;

create unique index if not exists moments_flock_post_idx
  on public.moments (flock_post_id) where flock_post_id is not null;

comment on column public.moments.flock_post_id is
  'The Flock post this custom moment was saved from ("Save to [bird]''s moments too", backlog CR8). Null for every other moment. Not a foreign key: deleting the post keeps the moment.';
