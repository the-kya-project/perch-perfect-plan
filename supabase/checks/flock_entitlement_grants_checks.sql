-- Verification for 20261107120000_flock_entitlement_grants,
-- 20261229120000_gift_after_own_time (a gift starts on redemption, or on opening
-- day if that's later) and
-- 20261119170000_remove_app_premium (no app premium can be sold or granted).
--
-- Self-contained and leaves nothing behind: it makes its own people, claims and
-- gifts, moves the Flock's opening day around, checks who is a member at each
-- step, then raises so the whole block rolls back. The
-- exception message IS the result:
--   "FLOCK GRANTS CHECKS: n passed, 0 failed"           → all good
--   "FLOCK GRANTS CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
do $$
declare
  adm uuid := gen_random_uuid();  -- an admin
  fdr uuid := gen_random_uuid();  -- a founder
  r1  uuid := gen_random_uuid();  -- Flock gift
  r2  uuid := gen_random_uuid();  -- an app premium gift, refused (app premium is gone)
  r3  uuid := gen_random_uuid();  -- Flock gift, then refunded
  r5  uuid := gen_random_uuid();  -- an expired Flock gift
  cmp uuid := gen_random_uuid();  -- comp
  cld uuid := gen_random_uuid();  -- chapter lead
  rev uuid := gen_random_uuid();  -- comp, then revoked
  tag text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  passed int := 0; failed text[] := '{}';
  ok boolean; n int;
  g1 uuid; g3 uuid; g5 uuid; gf uuid;
  opens timestamptz;
  e public.entitlements;
  denied boolean;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', u::text || '@checks.invalid', '{}', '{}', now(), now()
  from unnest(array[adm, fdr, r1, r2, r3, r5, cmp, cld, rev]) as u;
  insert into public.user_roles (user_id, role) values (adm, 'admin');

  -- A fresh start: the Flock has no opening day. There's no stored free-season
  -- end since 20261122120000, so these checks give it a sample one first
  -- (opening day can't be set without it).
  update public.flock_settings set flock_opens_at = null, free_season_ends_at = now() + interval '1 year' where id;

  -- Gifts (paid), each redeemed below.
  insert into public.gift_purchases (plan, buyer_email, recipient_name, amount_paid_cents, stripe_checkout_session_id, gift_code)
  values ('flock_year', 'b@checks.invalid', 'R1', 24900, 'cs_fg1_' || tag, private.new_gift_code()) returning id into g1;
  insert into public.gift_purchases (plan, buyer_email, recipient_name, amount_paid_cents, stripe_checkout_session_id, gift_code)
  values ('flock_year', 'b@checks.invalid', 'R3', 24900, 'cs_fg3_' || tag, private.new_gift_code()) returning id into g3;

  -- 1) A founding claim reserves the $15 price and creates no entitlement row
  --    (trial-first billing, 20261130150000: the founder's access is a Stripe
  --    trial on the founding price).
  insert into public.founding_claims (user_id, spot_number, region_slug)
  values (fdr, (select coalesce(max(spot_number), 0) + 1 from public.founding_claims), 'great-lakes');
  select * into e from public.entitlements where user_id = fdr and source = 'founding';
  if e.id is null and public.billing_founding_price_open(fdr) then passed := passed + 1; else failed := array_append(failed, 'claim reserves the price, no row'); end if;

  -- 2) Founding before the opening day: exists, grants nothing visible.
  if not private.is_flock_member(fdr) then passed := passed + 1; else failed := array_append(failed, 'founding: nothing before opening'); end if;

  -- Redeem the two gifts before any opening day. Both have had their free trial,
  -- so the gift doesn't wait for one (flock_gift_time_checks.sql covers waiting).
  insert into public.entitlements (user_id, plan, status, source, starts_at, current_period_end)
  select x, 'monthly', 'canceled', 'stripe', now() - interval '3 years', now() - interval '35 months' from unnest(array[r1, r3, r5]) x;
  update public.gift_purchases set status = 'redeemed', redeemed_by = r1, redeemed_at = now() where id = g1;
  update public.gift_purchases set status = 'redeemed', redeemed_by = r3, redeemed_at = now() where id = g3;

  -- 3) A redeemed gift grants a row of the right plan, not started.
  select count(*) into n from public.entitlements
  where gift_purchase_id = g1 and plan = 'annual' and user_id = r1 and starts_at is null;
  if n = 1 then passed := passed + 1; else failed := array_append(failed, 'gifts grant rows'); end if;

  -- 4) Gifts before the opening day grant nothing yet.
  if not private.is_flock_member(r1) then passed := passed + 1; else failed := array_append(failed, 'gifts: nothing before opening'); end if;

  -- 5) Only an admin sets the opening day.
  denied := false;
  perform set_config('request.jwt.claims', json_build_object('sub', r1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.admin_set_flock_opens_at(now());
  exception when insufficient_privilege then denied := true;
  end;
  reset role;
  if denied then passed := passed + 1; else failed := array_append(failed, 'non-admin cannot set opening'); end if;

  -- Opening day in a month (as the admin).
  opens := date_trunc('second', now()) + interval '30 days';
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.admin_set_flock_opens_at(opens);
  reset role;
  perform set_config('request.jwt.claims', '', true);

  -- 6) Opening day set but still ahead: still no founding row, not a member.
  if not exists (select 1 from public.entitlements where user_id = fdr and source = 'founding')
     and not private.is_flock_member(fdr)
  then passed := passed + 1; else failed := array_append(failed, 'no founding row before opening'); end if;

  -- 7) A Flock gift redeemed before opening starts on opening day
  --    (20261229120000); the free season's end doesn't matter.
  select * into e from public.entitlements where gift_purchase_id = g1;
  if e.starts_at = opens and e.current_period_end = ((opens at time zone 'America/New_York') + interval '1 year') at time zone 'America/New_York'
     and not private.is_flock_member(r1)
  then passed := passed + 1; else failed := array_append(failed, 'gift not yet started'); end if;

  -- The Flock opened yesterday.
  opens := date_trunc('second', now()) - interval '1 day';
  perform private.set_flock_opens_at(opens);

  -- 8) Founding after opening: no row of its own; access waits for the Stripe trial.
  if not private.is_flock_member(fdr) and not exists (select 1 from public.entitlements where user_id = fdr and source = 'founding')
  then passed := passed + 1; else failed := array_append(failed, 'founding access comes from Stripe'); end if;

  -- 9) App premium can't be granted: a new app_premium entitlement is refused,
  --    and so is switching an existing row to it.
  n := 0;
  begin
    insert into public.entitlements (user_id, plan, status, source) values (r2, 'app_premium', 'active', 'manual');
  exception when others then if sqlerrm = 'app_premium_retired' then n := n + 1; end if;
  end;
  begin
    update public.entitlements set plan = 'app_premium' where gift_purchase_id = g1;
  exception when others then if sqlerrm = 'app_premium_retired' then n := n + 1; end if;
  end;
  if n = 2 and not exists (select 1 from public.entitlements where plan = 'app_premium' and user_id in (r2, r1))
  then passed := passed + 1; else failed := array_append(failed, 'app premium cannot be granted'); end if;

  -- 10) Once the Flock is open that gift runs, from its redemption (now), and
  --     gives the Flock by itself.
  select * into e from public.entitlements where gift_purchase_id = g1;
  if private.is_flock_member(r1) and e.starts_at = now()
     and e.current_period_end = ((e.starts_at at time zone 'America/New_York') + interval '1 year') at time zone 'America/New_York'
  then passed := passed + 1; else failed := array_append(failed, 'flock gift active'); end if;

  -- 11) App premium can't be sold: a new app premium gift is refused, and the
  --     premium check is gone.
  n := 0;
  begin
    insert into public.gift_purchases (plan, buyer_email, recipient_name, amount_paid_cents, stripe_checkout_session_id, gift_code)
    values ('app_premium_year', 'b@checks.invalid', 'R2', 4900, 'cs_fg2_' || tag, private.new_gift_code());
  exception when others then if sqlerrm = 'app_premium_retired' then n := n + 1; end if;
  end;
  if n = 1 and to_regprocedure('private.has_app_premium(uuid)') is null and to_regprocedure('public.has_app_premium(uuid)') is null
  then passed := passed + 1; else failed := array_append(failed, 'app premium cannot be sold'); end if;

  -- 12) A refund after redemption cancels the gift year (here before it has
  --     started; gift_refund_checks.sql covers refunds generally).
  update public.gift_purchases set status = 'refunded', refunded_at = now(), amount_refunded_cents = 24900 where id = g3;
  select * into e from public.entitlements where gift_purchase_id = g3;
  if not private.is_flock_member(r3) and e.status = 'canceled'
  then passed := passed + 1; else failed := array_append(failed, 'refund ends access'); end if;

  -- 13) A founder who hasn't joined yet: the gift waits for their own free trial.
  insert into public.gift_purchases (plan, buyer_email, recipient_name, amount_paid_cents, stripe_checkout_session_id, gift_code)
  values ('flock_year', 'b@checks.invalid', 'F', 24900, 'cs_fgf_' || tag, private.new_gift_code()) returning id into gf;
  update public.gift_purchases set status = 'redeemed', redeemed_by = fdr, redeemed_at = now() where id = gf;
  select * into e from public.entitlements where gift_purchase_id = gf;
  if e.id is not null and e.starts_at is null and not private.is_flock_member(fdr)
  then passed := passed + 1; else failed := array_append(failed, 'founder gift waits for the trial'); end if;

  -- 14) An existing gift can't be switched to the retired app premium plan.
  n := 0;
  begin
    update public.gift_purchases set plan = 'app_premium_year' where id = g1;
  exception when others then if sqlerrm = 'app_premium_retired' then n := n + 1; end if;
  end;
  if n = 1 and (select plan from public.gift_purchases where id = g1) = 'flock_year'
  then passed := passed + 1; else failed := array_append(failed, 'gift cannot become app premium'); end if;

  -- 15) Grants are idempotent: re-granting a gift adds nothing (claims grant nothing).
  perform private.grant_gift(g1);
  select count(*) into n from public.entitlements where user_id in (fdr, r1) and source <> 'stripe';
  if n = 2 then passed := passed + 1; else failed := array_append(failed, 'idempotent grants'); end if;

  -- 16) Expired: a Flock gift whose year ran out. (Opening and the free
  --     season's end long ago, redeemed two years ago.)
  update public.flock_settings set free_season_ends_at = now() - interval '30 months' where id;
  perform private.set_flock_opens_at(now() - interval '3 years');
  insert into public.gift_purchases (plan, buyer_email, recipient_name, amount_paid_cents, stripe_checkout_session_id, gift_code)
  values ('flock_year', 'b@checks.invalid', 'R5', 24900, 'cs_fg5_' || tag, private.new_gift_code()) returning id into g5;
  update public.gift_purchases set status = 'redeemed', redeemed_by = r5, redeemed_at = now() - interval '2 years' where id = g5;
  select * into e from public.entitlements where gift_purchase_id = g5;
  if e.current_period_end < now() and not private.is_flock_member(r5) then passed := passed + 1; else failed := array_append(failed, 'expired gift'); end if;

  -- 17) Moving the opening day never creates a founding row.
  if not exists (select 1 from public.entitlements where user_id = fdr and source = 'founding')
  then passed := passed + 1; else failed := array_append(failed, 'no founding row after opening moves'); end if;

  -- 18) Comp, chapter lead and revoked (admin grants).
  perform private.grant_manual_entitlement(cmp::text || '@checks.invalid', 'comp', null, 'check');
  perform private.grant_manual_entitlement(cld::text || '@checks.invalid', 'chapter_lead', null, 'check');
  perform private.grant_manual_entitlement(rev::text || '@checks.invalid', 'comp', null, 'check');
  perform private.revoke_manual_entitlement(rev::text || '@checks.invalid');
  if private.is_flock_member(cmp) then passed := passed + 1; else failed := array_append(failed, 'comp'); end if;
  if private.is_flock_member(cld) then passed := passed + 1; else failed := array_append(failed, 'chapter lead'); end if;
  if not private.is_flock_member(rev) then passed := passed + 1; else failed := array_append(failed, 'revoked'); end if;

  -- 19) The RPCs answer for yourself as before (the comp member).
  perform set_config('request.jwt.claims', json_build_object('sub', cmp, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := public.is_flock_member();
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'self RPCs'); end if;

  -- 20) A signed-in user can't write entitlements: insert, update, delete.
  perform set_config('request.jwt.claims', json_build_object('sub', r2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  n := 0;
  begin
    insert into public.entitlements (user_id, plan, status, source) values (r2, 'comp', 'active', 'manual');
  exception when insufficient_privilege then n := n + 1;
  end;
  begin
    update public.entitlements set current_period_end = now() + interval '10 years' where user_id = r2;
  exception when insufficient_privilege then n := n + 1;
  end;
  begin
    delete from public.entitlements where user_id = r2;
  exception when insufficient_privilege then n := n + 1;
  end;
  -- ...nor run the grant functions directly.
  begin
    perform private.grant_gift(g1);
  exception when insufficient_privilege then n := n + 1;
  end;
  reset role;
  if n = 4 then passed := passed + 1; else failed := array_append(failed, 'user cannot write entitlements (' || n || '/4)'); end if;

  -- 21) The kill switch still works through its new wrapper, admin only.
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.admin_set_flock_ui(false);
  ok := not public.flock_enabled();
  perform public.admin_set_flock_ui(true);
  ok := ok and public.flock_enabled();
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'kill switch wrapper'); end if;

  -- 22) admin_set_flock_ui is no longer SECURITY DEFINER (the advisor's warning).
  select not prosecdef into ok from pg_proc where oid = 'public.admin_set_flock_ui(boolean)'::regprocedure;
  if ok then passed := passed + 1; else failed := array_append(failed, 'wrapper is invoker'); end if;

  -- 23) Admin views: each claim and gift with its entitlement and dates.
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  -- A claim is listed with no entitlement (trial-first billing).
  select count(*) into n from public.admin_founding_entitlements() f where f.entitlement_id is null;
  select n + count(*) into n from public.admin_gift_entitlements() g where (g.gift_id = g1 and g.starts_at is not null) or (g.gift_id = gf and g.entitlement_id is not null and g.starts_at is null);
  reset role;
  if n >= 3 then passed := passed + 1; else failed := array_append(failed, 'admin views'); end if;

  -- 24) ...and nobody else can read them.
  denied := false;
  perform set_config('request.jwt.claims', json_build_object('sub', r1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform * from public.admin_gift_entitlements();
  exception when insufficient_privilege then denied := true;
  end;
  reset role;
  if denied then passed := passed + 1; else failed := array_append(failed, 'admin views admin only'); end if;

  raise exception 'FLOCK GRANTS CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, ', ') else '' end;
end $$;
