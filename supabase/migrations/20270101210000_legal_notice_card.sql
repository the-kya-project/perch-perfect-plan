-- The one-time notice on Home that the terms and privacy policy have changed
-- (backlog 1.5; src/components/LegalNotice.tsx). Closing it is kept in
-- closed_cards like the other cards, so that list of names gets one more. No
-- rows change, and the two names already there keep working.
-- Pinned by supabase/checks/closed_cards_checks.sql.

alter table public.closed_cards drop constraint if exists closed_cards_card_check;
alter table public.closed_cards drop constraint if exists closed_cards_card_known;
-- A new name, so the staging record check can tell this from the first rule.
alter table public.closed_cards add constraint closed_cards_card_known
  check (card in ('home_flock', 'feed_add_bird', 'legal_2027'));

comment on table public.closed_cards is
  'Cards each person closed for good: home_flock (Home, "Meet other bird people"), feed_add_bird (the Feed, "Add your bird") and legal_2027 (Home, the updated terms and privacy policy). See src/lib/closedCards.ts.';
