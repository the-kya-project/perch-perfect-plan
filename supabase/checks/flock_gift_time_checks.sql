-- Verification for 20261229120000_gift_after_own_time and
-- 20270101220000_gift_after_free_trial: a gift has no dates until the person has
-- joined, so their whole free trial comes first; someone who has had theirs
-- starts it on redemption (or opening day, if later), after the person's own trial or paid
-- time and any earlier gift; waits while something we can't pause renews; and the
-- server is told which Stripe charges to move, and by how much. (Replaces
-- flock_gift_year_checks.sql, which pinned the old free-season rule.)
--
-- Self-contained: makes its own people, moves opening day, then raises so
-- everything rolls back.
--   "FLOCK GIFT TIME CHECKS: n passed, 0 failed"           → all good
--   "FLOCK GIFT TIME CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
create or replace function pg_temp.person() returns uuid language plpgsql as $$
declare u uuid := gen_random_uuid();
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', u::text || '@checks.invalid', '{}', '{}', now(), now());
  return u;
end $$;
-- Buys and redeems a gift; returns its membership row's id.
create or replace function pg_temp.gift(u uuid, p text default 'flock_half_year', at timestamptz default now()) returns uuid language plpgsql as $$
declare g uuid;
begin
  insert into public.gift_purchases (plan, buyer_email, recipient_name, amount_paid_cents, stripe_checkout_session_id, gift_code)
  values (p, 'b@checks.invalid', 'G', 15000, 'cs_' || gen_random_uuid(), private.new_gift_code()) returning id into g;
  update public.gift_purchases set status = 'redeemed', redeemed_by = u, redeemed_at = at where id = g;
  return (select id from public.entitlements where gift_purchase_id = g);
end $$;
-- A website membership as the server records it.
create or replace function pg_temp.sub(u uuid, st text, ends timestamptz, ending boolean default false, trial_end timestamptz default null, p text default 'monthly') returns text language plpgsql as $$
begin
  perform public.billing_record_stripe_subscription(u, 'cus_' || u, 'sub_' || u, p, st, null, ends, ending, not ending, false, trial_end);
  return 'sub_' || u;
end $$;
-- They've had a free trial or membership, and it's over.
create or replace function pg_temp.had(u uuid) returns void language sql as $$
  select pg_temp.sub(u, 'canceled', now() - interval '1 day', true);
$$;
create or replace function pg_temp.store(u uuid, st text, ends timestamptz, ending boolean) returns void language sql as $$
  select public.billing_record_store_subscription(u, 'apple', u || ':kya_flock_monthly', 'monthly', st, null, ends, ending, not ending, null);
$$;
create or replace function pg_temp.plus(t timestamptz, i interval) returns timestamptz language sql as $$
  select ((t at time zone 'America/New_York') + i) at time zone 'America/New_York';
$$;

do $$
declare
  passed int := 0; failed text[] := '{}';
  ok boolean; u uuid; u2 uuid; u3 uuid; g uuid; g2 uuid; g3 uuid; r record; n int; s text;
  e public.entitlements; e2 public.entitlements;
  half interval := '6 months'; t30 timestamptz := now() + interval '30 days';
  adm uuid; partner uuid; red uuid;
begin
  adm := pg_temp.person();
  insert into public.user_roles (user_id, role) values (adm, 'admin');

  -- 1) No opening day: saved, with no dates and no access. Set ahead: someone
  --    who has had their trial starts that day, whatever the free season's end
  --    is; someone who has never joined still has no dates.
  update public.flock_settings set flock_opens_at = null, ui_enabled = true, free_season_ends_at = now() + interval '200 days' where id;
  u := pg_temp.person(); perform pg_temp.had(u); g := pg_temp.gift(u); u2 := pg_temp.person(); perform pg_temp.had(u2); g2 := pg_temp.gift(u2, 'flock_year');
  u3 := pg_temp.person(); g3 := pg_temp.gift(u3);
  ok := (select bool_and(starts_at is null and current_period_end is null) from public.entitlements where id in (g, g2, g3)) and not private.is_flock_member(u);
  update public.flock_settings set flock_opens_at = now() + interval '10 days' where id;
  perform private.reschedule_pending_grants(null);
  select * into e from public.entitlements where id = g; select * into e2 from public.entitlements where id = g2;
  ok := ok and e.starts_at = now() + interval '10 days' and e.current_period_end = pg_temp.plus(e.starts_at, half)
    and e2.starts_at = e.starts_at and e2.current_period_end = pg_temp.plus(e2.starts_at, '1 year') and not private.is_flock_member(u)
    and (select starts_at is null from public.entitlements where id = g3);
  if ok then passed := passed + 1; else failed := array_append(failed, 'before opening: starts on opening day'); end if;

  update public.flock_settings set flock_opens_at = now() - interval '10 days' where id;

  -- 2) Open, and they've had their trial: starts the day it's redeemed.
  u := pg_temp.person(); perform pg_temp.had(u); g := pg_temp.gift(u);
  select * into e from public.entitlements where id = g;
  if e.starts_at = now() and e.current_period_end = pg_temp.plus(now(), half) and private.is_flock_member(u)
  then passed := passed + 1; else failed := array_append(failed, 'starts on redemption'); end if;

  -- 2b) Never joined: saved with no dates, and nothing that skips their trial.
  --     They join: the whole trial, then the whole gift. Redeeming first or
  --     joining first gives the same dates.
  u := pg_temp.person(); g := pg_temp.gift(u);
  ok := (select starts_at is null and current_period_end is null and status = 'active' from public.entitlements where id = g)
    and not private.is_flock_member(u) and (select covered_until is null from public.billing_trial_context(u));
  s := pg_temp.sub(u, 'trialing', t30, false, t30);
  u2 := pg_temp.person(); perform pg_temp.sub(u2, 'trialing', t30, false, t30); g2 := pg_temp.gift(u2);
  select * into e from public.entitlements where id = g; select * into e2 from public.entitlements where id = g2;
  select * into r from public.billing_gift_holds_due(u);
  ok := ok and e.starts_at = t30 and e.current_period_end = pg_temp.plus(t30, half)
    and e2.starts_at = e.starts_at and e2.current_period_end = e.current_period_end
    and r.subscription_id = s and r.own_end = t30 and r.move_to = e.current_period_end;
  if ok then passed := passed + 1; else failed := array_append(failed, 'never joined: trial first, then the gift'); end if;

  -- 2c) The same for a founder, for a beta code's year, for rescue months added
  --     to the trial, and for an Apple trial (which waits until it's ended).
  u := pg_temp.person();
  insert into public.founding_claims (user_id, spot_number, region_slug)
  values (u, (select min(x) from generate_series(1, 50) x where x not in (select spot_number from public.founding_claims)), 'texas');
  g := pg_temp.gift(u);
  ok := (select starts_at is null from public.entitlements where id = g) and public.billing_founding_price_open(u);
  perform pg_temp.sub(u, 'trialing', t30, false, t30, 'founding');
  ok := ok and (select starts_at = t30 from public.entitlements where id = g);
  u := pg_temp.person(); g := pg_temp.gift(u, 'flock_year'); g2 := pg_temp.gift(u, 'flock_half_year', now() + interval '1 second');
  ok := ok and (select bool_and(starts_at is null) from public.entitlements where id in (g, g2));
  perform pg_temp.sub(u, 'trialing', now() + interval '12 months', false, now() + interval '12 months');
  ok := ok and (select starts_at = now() + interval '12 months' from public.entitlements where id = g)
    and (select starts_at = (select current_period_end from public.entitlements where id = g) from public.entitlements where id = g2);
  u := pg_temp.person(); g := pg_temp.gift(u); perform pg_temp.store(u, 'trialing', t30, false);
  ok := ok and (select starts_at is null from public.entitlements where id = g);
  perform pg_temp.store(u, 'trialing', t30, true);
  ok := ok and (select starts_at = t30 from public.entitlements where id = g);
  if ok then passed := passed + 1; else failed := array_append(failed, 'founder, beta year, two gifts, Apple: trial first'); end if;

  -- 2d) Refunded while it waits: nothing is left to place, and joining gives the
  --     ordinary trial. A gift already running before this rule keeps its dates.
  u := pg_temp.person(); g := pg_temp.gift(u);
  update public.gift_purchases set status = 'refunded', refunded_at = now(), amount_refunded_cents = 15000 where id = (select gift_purchase_id from public.entitlements where id = g);
  perform pg_temp.sub(u, 'trialing', t30, false, t30);
  ok := (select status = 'canceled' and starts_at is null from public.entitlements where id = g) and not exists (select 1 from public.billing_gift_holds_due(u));
  u := pg_temp.person(); g := pg_temp.gift(u);
  update public.entitlements set starts_at = now() - interval '5 days', current_period_end = now() + interval '90 days' where id = g;
  perform private.place_gifts(u);
  ok := ok and (select starts_at = now() - interval '5 days' from public.entitlements where id = g);
  if ok then passed := passed + 1; else failed := array_append(failed, 'refunded while waiting; running gifts stay'); end if;

  -- 3) On a free trial: starts when the trial ends, and the server is told to
  --    move the first charge to the gift's end.
  u := pg_temp.person(); s := pg_temp.sub(u, 'trialing', t30, false, t30); g := pg_temp.gift(u);
  select * into e from public.entitlements where id = g;
  select * into r from public.billing_gift_holds_due(u);
  if e.starts_at = t30 and e.current_period_end = pg_temp.plus(t30, half)
     and r.subscription_id = s and r.own_end = t30 and r.move_to = e.current_period_end and r.kind = 'later'
  then passed := passed + 1; else failed := array_append(failed, 'free trial: after it, charge moved'); end if;

  -- 4) Once Stripe has moved the charge: nothing left to do, and the gift
  --    hasn't moved with it.
  perform public.billing_gift_hold_save(u, s, t30, e.current_period_end);
  perform pg_temp.sub(u, 'trialing', e.current_period_end, false, e.current_period_end);
  select * into e2 from public.entitlements where id = g;
  if e2.starts_at = e.starts_at and e2.current_period_end = e.current_period_end and not exists (select 1 from public.billing_gift_holds_due(u))
  then passed := passed + 1; else failed := array_append(failed, 'moving the charge leaves the gift alone'); end if;

  -- 5) A second gift goes after the first, and moves the charge again.
  g2 := pg_temp.gift(u, 'flock_year', now() + interval '1 second');
  select * into e2 from public.entitlements where id = g2;
  select * into r from public.billing_gift_holds_due(u);
  if e2.starts_at = e.current_period_end and e2.current_period_end = pg_temp.plus(e.current_period_end, '1 year')
     and r.own_end = t30 and r.move_to = e2.current_period_end
  then passed := passed + 1; else failed := array_append(failed, 'second gift queues'); end if;

  -- 6) The first is refunded: the second closes the gap.
  update public.gift_purchases set status = 'refunded', refunded_at = now(), amount_refunded_cents = 15000 where id = e.gift_purchase_id;
  select * into e2 from public.entitlements where id = g2;
  if e2.starts_at = t30 and e2.current_period_end = pg_temp.plus(t30, '1 year')
  then passed := passed + 1; else failed := array_append(failed, 'refund closes the gap'); end if;

  -- 7) Every gift refunded: the charge goes back to its own day.
  update public.gift_purchases set status = 'refunded', refunded_at = now(), amount_refunded_cents = 15000 where id = e2.gift_purchase_id;
  select * into r from public.billing_gift_holds_due(u);
  if r.kind = 'back' and r.move_to = t30 then passed := passed + 1; else failed := array_append(failed, 'refund moves the charge back'); end if;

  -- 8) Refunded halfway through: never charged with less than 8 days' notice.
  u := pg_temp.person(); s := pg_temp.sub(u, 'trialing', now() + interval '100 days', false, now() + interval '100 days');
  perform public.billing_gift_hold_save(u, s, now() - interval '80 days', now() + interval '100 days');
  select * into r from public.billing_gift_holds_due(u);
  if r.kind = 'back' and r.move_to = now() + interval '8 days' then passed := passed + 1; else failed := array_append(failed, 'refund halfway: 8 days'); end if;

  -- 9) Already paying: after the time they've paid for, and not charged until
  --    the gift is over. A gift that has started never moves.
  u := pg_temp.person(); s := pg_temp.sub(u, 'active', t30, false, null, 'crew_annual'); g := pg_temp.gift(u);
  select * into e from public.entitlements where id = g;
  select * into r from public.billing_gift_holds_due(u);
  ok := e.starts_at = t30 and r.move_to = pg_temp.plus(t30, half) and r.own_end = t30;
  update public.entitlements set starts_at = now() - interval '5 days', current_period_end = now() + interval '90 days' where id = g;
  perform pg_temp.sub(u, 'active', t30 + interval '5 days', false, null, 'crew_annual');
  ok := ok and (select starts_at = now() - interval '5 days' and current_period_end = now() + interval '90 days' from public.entitlements where id = g);
  if ok then passed := passed + 1; else failed := array_append(failed, 'paying: after paid time, charge moved'); end if;

  -- 10) Canceled but still running: the gift follows it, and Stripe is left alone.
  u := pg_temp.person(); perform pg_temp.sub(u, 'active', t30, true); g := pg_temp.gift(u);
  if (select starts_at = t30 from public.entitlements where id = g) and not exists (select 1 from public.billing_gift_holds_due(u))
  then passed := passed + 1; else failed := array_append(failed, 'canceled: gift follows, no change in Stripe'); end if;

  -- 11) Ended at once (a refund, say): the gift starts now, not later.
  perform pg_temp.sub(u, 'canceled', now(), true);
  if (select starts_at = now() from public.entitlements where id = g) and private.is_flock_member(u)
  then passed := passed + 1; else failed := array_append(failed, 'membership ends early: gift starts now'); end if;

  -- 12) Paused (a trial that ended with no card): starts on redemption.
  u := pg_temp.person(); perform pg_temp.sub(u, 'paused', now() - interval '3 days', false, now() - interval '3 days'); g := pg_temp.gift(u);
  if (select starts_at = now() from public.entitlements where id = g) and not exists (select 1 from public.billing_gift_holds_due(u))
  then passed := passed + 1; else failed := array_append(failed, 'paused: starts now'); end if;

  -- 13) Apple or Google, still renewing: waits with no dates. Canceled there: starts
  --     the day that runs out. A long wait never eats into the gift.
  u := pg_temp.person(); perform pg_temp.store(u, 'active', t30, false); g := pg_temp.gift(u);
  update public.entitlements set created_at = now() - interval '60 days' where id = g;
  update public.gift_purchases set redeemed_at = now() - interval '60 days' where id = (select gift_purchase_id from public.entitlements where id = g);
  perform pg_temp.store(u, 'active', t30 + interval '30 days', false);
  ok := (select starts_at is null and current_period_end is null from public.entitlements where id = g) and not exists (select 1 from public.billing_gift_holds_due(u));
  perform pg_temp.store(u, 'active', t30, true);
  ok := ok and (select starts_at = t30 and current_period_end = pg_temp.plus(t30, half) from public.entitlements where id = g);
  perform pg_temp.store(u, 'canceled', now() - interval '1 hour', true);
  ok := ok and (select starts_at = now() from public.entitlements where id = g);
  if ok then passed := passed + 1; else failed := array_append(failed, 'Apple: waits, then a full gift'); end if;

  -- 14) A payment Stripe is retrying, and a renewal we haven't heard about: wait,
  --     then after the period once it's paid.
  u := pg_temp.person(); perform pg_temp.sub(u, 'past_due', t30); g := pg_temp.gift(u);
  ok := (select starts_at is null from public.entitlements where id = g);
  perform pg_temp.sub(u, 'active', t30);
  ok := ok and (select starts_at = t30 from public.entitlements where id = g);
  u := pg_temp.person(); perform pg_temp.sub(u, 'active', now() - interval '1 minute'); g := pg_temp.gift(u);
  ok := ok and (select starts_at is null from public.entitlements where id = g);
  if ok then passed := passed + 1; else failed := array_append(failed, 'retrying or just renewed: waits'); end if;

  -- 15) A free membership with no end (a comp): the gift is kept for when it ends.
  u := pg_temp.person(); perform pg_temp.had(u); insert into public.entitlements (user_id, plan, status, source, starts_at) values (u, 'comp', 'active', 'manual', now());
  g := pg_temp.gift(u);
  ok := (select starts_at is null from public.entitlements where id = g);
  delete from public.entitlements where user_id = u and source = 'manual';
  ok := ok and (select starts_at = now() from public.entitlements where id = g);
  if ok then passed := passed + 1; else failed := array_append(failed, 'open-ended membership: waits'); end if;

  -- 16) Longer than Stripe can hold a charge: moved as far as it goes, then on.
  u := pg_temp.person(); perform pg_temp.sub(u, 'active', now() + interval '360 days', false, null, 'annual');
  perform pg_temp.gift(u, 'flock_year'); perform pg_temp.gift(u, 'flock_year', now() + interval '1 second');
  select * into r from public.billing_gift_holds_due(u);
  ok := r.move_to = now() + interval '725 days';
  perform public.billing_gift_hold_save(u, 'sub_' || u, r.own_end, r.move_to);
  perform pg_temp.sub(u, 'trialing', r.move_to, false, r.move_to, 'annual');
  ok := ok and not exists (select 1 from public.billing_gift_holds_due(u));
  if ok then passed := passed + 1; else failed := array_append(failed, 'two-year limit'); end if;

  -- 17) An adoption approved while on a free trial: all of the partner's
  --     months go on the end of it (20261229182103); nothing more once linked.
  insert into public.rescue_partners (name, code) values ('Checks Rescue', 'CHECKS' || upper(substr(md5(random()::text), 1, 8))) returning id into partner;
  u := pg_temp.person(); s := pg_temp.sub(u, 'trialing', now() + interval '6 months', false, now() + interval '6 months');
  insert into public.rescue_redemptions (user_id, partner_id, bird_name, species, adopted_on, status) values (u, partner, 'Pip', 'Conure', current_date, 'pending') returning id into red;
  ok := not exists (select 1 from public.billing_rescue_time_due(u)) and private.rescue_adds_to(u) = 'trial';
  update public.rescue_redemptions set status = 'approved', reviewed_at = now(), reviewed_by = adm where id = red;
  select * into r from public.billing_rescue_time_due(u);
  ok := ok and r.redemption_id = red and r.subscription_id = s and r.period_end = now() + interval '6 months'
    and r.move_to = now() + interval '6 months' + interval '6 months' and r.added = interval '6 months';
  update public.rescue_partners set trial_months = 3 where id = partner;
  ok := ok and (select move_to = now() + interval '6 months' + interval '3 months' from public.billing_rescue_time_due(u));
  update public.rescue_partners set trial_months = 6 where id = partner;
  perform public.billing_link_rescue_trial(red, s);
  ok := ok and not exists (select 1 from public.billing_rescue_time_due(u));
  if ok then passed := passed + 1; else failed := array_append(failed, 'rescue approved on a trial: months added once'); end if;

  -- 17b) Set to end, or a payment being retried: they wait, and are added once
  --      it's kept or settled. Paused: nothing to move.
  u := pg_temp.person(); perform pg_temp.sub(u, 'trialing', t30, true, t30);
  insert into public.rescue_redemptions (user_id, partner_id, bird_name, species, adopted_on, status, reviewed_at, reviewed_by) values (u, partner, 'Pip', 'Conure', current_date, 'approved', now(), adm);
  ok := not exists (select 1 from public.billing_rescue_time_due(u));
  perform pg_temp.sub(u, 'trialing', t30, false, t30);
  ok := ok and (select move_to = t30 + interval '6 months' from public.billing_rescue_time_due(u));
  perform pg_temp.sub(u, 'past_due', t30, false, t30);
  ok := ok and not exists (select 1 from public.billing_rescue_time_due(u));
  perform pg_temp.sub(u, 'paused', t30, false, t30);
  ok := ok and not exists (select 1 from public.billing_rescue_time_due(u)) and private.rescue_adds_to(u) = 'membership'
    and (select rescue_months = 6 from public.billing_trial_context(u));
  if ok then passed := passed + 1; else failed := array_append(failed, 'rescue: ending or retrying waits'); end if;

  -- 17c) A founder can't use a code, even one approved before they claimed:
  --      nothing moves, and nothing is offered.
  perform pg_temp.sub(u, 'trialing', t30, false, t30);
  insert into public.founding_claims (user_id, spot_number, region_slug)
  values (u, (select min(x) from generate_series(1, 50) x where x not in (select spot_number from public.founding_claims)), 'texas');
  ok := not exists (select 1 from public.billing_rescue_time_due(u)) and (select rescue_redemption_id is null and rescue_months is null from public.billing_trial_context(u));
  update public.founding_claims set forfeited_at = now() where user_id = u;
  ok := ok and (select move_to = t30 + interval '6 months' from public.billing_rescue_time_due(u));
  if ok then passed := passed + 1; else failed := array_append(failed, 'rescue: a founder is never moved'); end if;

  -- 17d) More than Stripe's two years, with no gift: waits rather than losing any.
  update public.rescue_partners set trial_months = 24 where id = partner;
  u := pg_temp.person(); perform pg_temp.sub(u, 'trialing', t30, false, t30);
  insert into public.rescue_redemptions (user_id, partner_id, bird_name, species, adopted_on, status, reviewed_at, reviewed_by) values (u, partner, 'Pip', 'Conure', current_date, 'approved', now(), adm);
  ok := not exists (select 1 from public.billing_rescue_time_due(u));
  update public.rescue_partners set trial_months = 6 where id = partner;
  if ok then passed := passed + 1; else failed := array_append(failed, 'rescue: two-year limit'); end if;

  -- 18) Someone already paying: all of the months after the time they've paid for.
  u := pg_temp.person(); perform pg_temp.sub(u, 'active', t30, false, now() + interval '14 days');
  ok := private.rescue_adds_to(u) = 'membership';
  insert into public.rescue_redemptions (user_id, partner_id, bird_name, species, adopted_on, status, reviewed_at, reviewed_by) values (u, partner, 'Pip', 'Conure', current_date, 'approved', now(), adm);
  select * into r from public.billing_rescue_time_due(u);
  if ok and r.move_to = t30 + interval '6 months' then passed := passed + 1; else failed := array_append(failed, 'rescue approved while paying'); end if;

  -- 18b) A gift has already moved that charge: the months go after the gift, the
  --      gift keeps its dates, and nothing is owed twice.
  s := 'sub_' || u; g := pg_temp.gift(u);
  select * into e from public.entitlements where id = g;
  perform public.billing_gift_hold_save(u, s, t30, e.current_period_end);
  perform pg_temp.sub(u, 'trialing', e.current_period_end, false, e.current_period_end);
  ok := private.rescue_adds_to(u) = 'membership';
  select * into r from public.billing_rescue_time_due(u);
  ok := ok and r.added = interval '6 months' and r.own_end = t30 and r.move_to = e.current_period_end + interval '6 months';
  perform public.billing_gift_hold_save(u, s, r.own_end, r.move_to, r.added);
  perform pg_temp.sub(u, 'trialing', r.move_to, false, r.move_to);
  perform public.billing_link_rescue_trial(r.redemption_id, s);
  ok := ok and not exists (select 1 from public.billing_gift_holds_due(u)) and not exists (select 1 from public.billing_rescue_time_due(u))
    and (select starts_at = t30 and current_period_end = e.current_period_end from public.entitlements where id = g);
  if ok then passed := passed + 1; else failed := array_append(failed, 'rescue and gift together'); end if;

  -- 18b2) The same for a gift on a free trial, which is still a free trial.
  u := pg_temp.person(); s := pg_temp.sub(u, 'trialing', t30, false, t30); g := pg_temp.gift(u);
  select * into e from public.entitlements where id = g;
  perform public.billing_gift_hold_save(u, s, t30, e.current_period_end);
  perform pg_temp.sub(u, 'trialing', e.current_period_end, false, e.current_period_end);
  insert into public.rescue_redemptions (user_id, partner_id, bird_name, species, adopted_on, status, reviewed_at, reviewed_by) values (u, partner, 'Pip', 'Conure', current_date, 'approved', now(), adm);
  if private.rescue_adds_to(u) = 'trial' and (select move_to = e.current_period_end + interval '6 months' from public.billing_rescue_time_due(u))
  then passed := passed + 1; else failed := array_append(failed, 'rescue, trial and gift'); end if;

  -- 18c) Joining during a gift: covered until the running gift ends, not the
  --      one queued after it.
  u := pg_temp.person(); perform pg_temp.had(u); g := pg_temp.gift(u); g2 := pg_temp.gift(u, 'flock_year', now() + interval '1 second');
  if (select covered_until from public.billing_trial_context(u)) = (select current_period_end from public.entitlements where id = g)
  then passed := passed + 1; else failed := array_append(failed, 'covered until the running gift ends'); end if;

  -- 19) App users can't read or call any of it.
  n := 0;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform 1 from public.billing_gift_holds; exception when insufficient_privilege then n := n + 1; end;
  begin perform public.billing_gift_holds_due(null); exception when insufficient_privilege then n := n + 1; end;
  begin perform public.billing_gift_hold_save(u, 'x', now(), now()); exception when insufficient_privilege then n := n + 1; end;
  begin perform public.billing_rescue_time_due(null); exception when insufficient_privilege then n := n + 1; end;
  begin perform private.place_gifts(u); exception when insufficient_privilege then n := n + 1; end;
  reset role;
  if n = 5 then passed := passed + 1; else failed := array_append(failed, 'server only'); end if;

  -- 20) Deleting an account with a gift and a moved charge still works.
  delete from auth.users where id = u2;
  u := pg_temp.person(); perform pg_temp.sub(u, 'trialing', t30, false, t30); perform pg_temp.gift(u); perform public.billing_gift_hold_save(u, 'sub_' || u, t30, t30);
  delete from auth.users where id = u;
  if not exists (select 1 from public.billing_gift_holds where user_id = u) and not exists (select 1 from public.entitlements where user_id = u)
  then passed := passed + 1; else failed := array_append(failed, 'account deletion'); end if;

  raise exception 'FLOCK GIFT TIME CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, ', ') else '' end;
end $$;
