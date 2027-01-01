-- Cards a person has closed for good (the first-time flow, Jan 1, 2027): the
-- Home card about the Flock, and the Feed's "Add your bird". Additive only: one
-- new table; nothing existing changes. One row per person and card, so closing
-- it holds on every device. Deleting an account removes its rows.
-- Read and written by src/lib/closedCards.ts, only where the Flock is open to
-- the person. Pinned by supabase/checks/closed_cards_checks.sql.

create table if not exists public.closed_cards (
  user_id uuid not null references auth.users (id) on delete cascade,
  card text not null check (card in ('home_flock', 'feed_add_bird')),
  closed_at timestamptz not null default now(),
  primary key (user_id, card)
);

comment on table public.closed_cards is
  'Cards each person closed for good: home_flock (Home, "Meet other bird people") and feed_add_bird (the Feed, "Add your bird"). See src/lib/closedCards.ts.';

alter table public.closed_cards enable row level security;
revoke all on public.closed_cards from public, anon, authenticated;
grant select on public.closed_cards to authenticated;
grant insert (user_id, card) on public.closed_cards to authenticated;
grant select, insert, update, delete on public.closed_cards to service_role;

drop policy if exists "closed_cards read own" on public.closed_cards;
create policy "closed_cards read own" on public.closed_cards
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "closed_cards add own" on public.closed_cards;
create policy "closed_cards add own" on public.closed_cards
  for insert to authenticated with check (user_id = (select auth.uid()));
