-- Verification for 20261130150000_billing_trial_first (trial-first billing).
--
-- Self-contained and leaves nothing behind: its own admin, members and a
-- founder; it writes Stripe rows the way the server and webhook do, then
-- raises so the whole block rolls back.
--   "BILLING TRIALS CHECKS: n passed, 0 failed"           → all good
--   "BILLING TRIALS CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
do $$
declare
  adm uuid := gen_random_uuid();  -- admin
  m1  uuid := gen_random_uuid();  -- member on a trial
  m2  uuid := gen_random_uuid();  -- another member
  fdr uuid := gen_random_uuid();  -- founder
  tag text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  passed int := 0; failed text[] := '{}';
  ok boolean; n int; st text; r record;
  cfg public.billing_trial_settings;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', u::text || '@checks.invalid', '{}', '{}', now(), now()
  from unnest(array[adm, m1, m2, fdr]) as u;
  insert into public.flock_guideline_agreements (user_id, version)
  select u, public.current_guidelines_version() from unnest(array[adm, m1, m2, fdr]) u on conflict do nothing;
  insert into public.user_roles (user_id, role) values (adm, 'admin');
  insert into public.founding_claims (user_id, spot_number, region_slug)
  values (fdr, (select min(x) from generate_series(1, 50) x where x not in (select spot_number from public.founding_claims)), 'great-lakes');

  -- 1) Default trial settings: rolling, 6 months for the opening season, 14
  --    days after it, Kya's Crew in the season; dates fall back to the free
  --    season's end.
  update public.flock_settings set free_season_ends_at = now() + interval '90 days' where id;
  select * into cfg from public.billing_trial_settings where id;
  select * into r from public.billing_trial_config();
  if cfg.trial_mode = 'rolling' and cfg.season_trial_months = 6 and cfg.standard_trial_days = 14 and cfg.crew_in_season
     and r.season_joins_until = private.free_season_ends_at() and r.season_fixed_end = private.free_season_ends_at()
  then passed := passed + 1; else failed := array_append(failed, 'default trial settings'); end if;

  -- 2) Admins change them (fixed mode, a date, Crew off); others can't.
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.admin_set_billing_trials(jsonb_build_object('trial_mode', 'fixed', 'season_fixed_end', (now() + interval '120 days')::text, 'crew_in_season', false, 'standard_trial_days', 21));
  reset role;
  select * into cfg from public.billing_trial_settings where id;
  ok := cfg.trial_mode = 'fixed' and cfg.season_fixed_end > now() + interval '119 days' and not cfg.crew_in_season and cfg.standard_trial_days = 21;
  perform set_config('request.jwt.claims', json_build_object('sub', m1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  st := null; begin perform public.admin_set_billing_trials('{"trial_mode": "rolling"}'::jsonb); exception when others then st := sqlstate; end;
  ok := ok and st is not null;
  ok := ok and (select count(*) from public.billing_trial_settings) = 0;  -- members can't read them
  reset role;
  st := null;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform public.admin_set_billing_trials('{"trial_length": 3}'::jsonb); exception when others then st := sqlstate; end;
  ok := ok and st = '22023';
  begin perform public.admin_set_billing_trials('{"trial_mode": "weekly"}'::jsonb); st := 'none'; exception when others then st := sqlstate; end;
  ok := ok and st = '23514';
  perform public.admin_set_billing_trials('{"trial_mode": "rolling", "season_fixed_end": null, "crew_in_season": true, "standard_trial_days": 14}'::jsonb);
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'admins set the trial settings; others can''t'); end if;

  -- 3) Joining creates nothing: flock_join() asks for the Stripe trial.
  update public.flock_settings set members_open = true, flock_opens_at = coalesce(flock_opens_at, now() - interval '1 day') where id;
  insert into public.flock_agreements (user_id, adult_confirmed_at, guidelines_version)
  values (m1, now(), private.flock_guidelines_version()) on conflict (user_id) do nothing;
  perform set_config('request.jwt.claims', json_build_object('sub', m1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.flock_join();
  reset role;
  if r.result = 'trial_needed' and not exists (select 1 from public.entitlements where user_id = m1)
  then passed := passed + 1; else failed := array_append(failed, 'join asks for the trial, writes nothing'); end if;

  -- 4) A no-card trial gives access; the member is in.
  perform public.billing_record_stripe_subscription(m1, 'cus_m1_' || tag, 'sub_m1_' || tag, 'monthly', 'trialing', null,
    now() + interval '20 days', false, true, false, now() + interval '20 days');
  ok := private.is_flock_member(m1)
    and (select has_payment_method = false and trial_end > now() from public.entitlements where external_ref = 'sub_m1_' || tag);
  perform set_config('request.jwt.claims', json_build_object('sub', m1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.flock_join();
  reset role;
  if ok and r.result = 'member' then passed := passed + 1; else failed := array_append(failed, 'trialing: access'); end if;

  -- 5) The trial ends with no card: paused, no access. A card: active, access again.
  perform public.billing_record_stripe_subscription(m1, 'cus_m1_' || tag, 'sub_m1_' || tag, 'monthly', 'paused', null,
    now() - interval '1 minute', false, false, false, now() - interval '1 minute');
  ok := not private.is_flock_member(m1);
  perform public.billing_record_stripe_subscription(m1, 'cus_m1_' || tag, 'sub_m1_' || tag, 'monthly', 'active', null,
    now() + interval '1 month', false, true, true, null);
  ok := ok and private.is_flock_member(m1) and (select count(*) from public.entitlements where user_id = m1) = 1;
  if ok then passed := passed + 1; else failed := array_append(failed, 'paused: no access; resumed: access, same row'); end if;

  -- 6) unpaid: no access; past_due: access until the period's end.
  perform public.billing_record_stripe_subscription(m1, 'cus_m1_' || tag, 'sub_m1_' || tag, 'monthly', 'past_due', null,
    now() + interval '5 days', false, true, true, null);
  ok := private.is_flock_member(m1);
  perform public.billing_record_stripe_subscription(m1, 'cus_m1_' || tag, 'sub_m1_' || tag, 'monthly', 'unpaid', null,
    now() + interval '5 days', false, false, true, null);
  ok := ok and not private.is_flock_member(m1);
  if ok then passed := passed + 1; else failed := array_append(failed, 'past_due keeps access; unpaid doesn''t'); end if;

  -- 7) Founding: a paused founding membership keeps the price; only canceled forfeits it.
  perform public.billing_record_stripe_subscription(fdr, 'cus_f_' || tag, 'sub_f_' || tag, 'founding', 'trialing', null,
    now() + interval '30 days', false, true, false, now() + interval '30 days');
  perform public.billing_record_stripe_subscription(fdr, 'cus_f_' || tag, 'sub_f_' || tag, 'founding', 'paused', null,
    now() - interval '1 minute', false, false, false, now() - interval '1 minute');
  ok := public.billing_founding_price_open(fdr) and not private.is_flock_member(fdr);
  perform public.billing_record_stripe_subscription(fdr, 'cus_f_' || tag, 'sub_f_' || tag, 'founding', 'canceled', null,
    now() - interval '1 minute', false, false, false, null);
  ok := ok and not public.billing_founding_price_open(fdr);
  if ok then passed := passed + 1; else failed := array_append(failed, 'founding: paused keeps the price, canceled forfeits'); end if;

  -- 7b) A refund cancels partway through a paid month (webhook, charge.refunded):
  --     access ends that moment, and the member's birds are untouched.
  insert into public.birds (owner_id, name) values (m2, 'Kiwi');
  perform public.billing_record_stripe_subscription(m2, 'cus_m2_' || tag, 'sub_r_' || tag, 'monthly', 'active', null,
    now() + interval '20 days', false, true, true, null);
  ok := private.is_flock_member(m2);
  perform public.billing_record_stripe_subscription(m2, 'cus_m2_' || tag, 'sub_r_' || tag, 'monthly', 'canceled', null,
    now(), false, false, true, null);
  ok := ok and not private.is_flock_member(m2) and (select count(*) from public.birds where owner_id = m2) = 1;
  if ok then passed := passed + 1; else failed := array_append(failed, 'refund: access ends at once, birds stay'); end if;

  -- 8) A forfeited founding price can't start again, and claims stop at 50.
  begin
    perform public.billing_record_stripe_subscription(fdr, 'cus_f_' || tag, 'sub_f2_' || tag, 'founding', 'trialing', null,
      now() + interval '30 days', false, true, false, now() + interval '30 days');
    ok := false;
  exception when others then ok := sqlerrm like '%no longer open%';
  end;
  begin
    insert into public.founding_claims (user_id, spot_number, region_slug) values (m2, 51, 'great-lakes');
    ok := false;
  exception when others then null;
  end;
  if ok then passed := passed + 1; else failed := array_append(failed, 'forfeited price refused; 50 spots only'); end if;

  -- 9) The server's view of an account: founding price, rescue trial, gifts.
  select * into r from public.billing_trial_context(m2);
  if r.founding_price_open = false and r.rescue_redemption_id is null and r.covered_until is null and r.founding_taken >= 0
  then passed := passed + 1; else failed := array_append(failed, 'trial context'); end if;

  -- 10) Retired rows: nothing writes free-season, founding or rescue rows.
  n := 0;
  begin insert into public.entitlements (user_id, plan, status, source) values (m2, 'comp', 'active', 'free_season'); exception when others then if sqlerrm like '%retired%' then n := n + 1; end if; end;
  begin insert into public.entitlements (user_id, plan, status, source) values (m2, 'founding', 'trialing', 'founding'); exception when others then if sqlerrm like '%retired%' then n := n + 1; end if; end;
  begin insert into public.entitlements (user_id, plan, status, source) values (m2, 'comp', 'active', 'rescue'); exception when others then if sqlerrm like '%retired%' then n := n + 1; end if; end;
  insert into public.entitlements (user_id, plan, status, source, starts_at) values (m2, 'comp', 'active', 'manual', now());
  if n = 3 and not exists (select 1 from pg_trigger where tgname = 'founding_claims_grant')
  then passed := passed + 1; else failed := array_append(failed, 'retired sources refused; comps still work'); end if;

  -- 11) Reminders: trials ending within 31 days with no card are listed; a
  --     card or a later end leaves a trial out.
  perform public.billing_record_stripe_subscription(m2, 'cus_m2_' || tag, 'sub_m2_' || tag, 'annual', 'trialing', null,
    now() + interval '25 days', false, true, false, now() + interval '25 days');
  select count(*) into n from public.billing_trials_ending(31) x where x.subscription_id = 'sub_m2_' || tag;
  perform public.billing_record_stripe_subscription(m2, 'cus_m2_' || tag, 'sub_m2_' || tag, 'annual', 'trialing', null,
    now() + interval '25 days', false, true, true, now() + interval '25 days');
  select n + 10 * count(*) into n from public.billing_trials_ending(31) x where x.subscription_id = 'sub_m2_' || tag;
  if n = 1 then passed := passed + 1; else failed := array_append(failed, 'trials ending, no card'); end if;
  insert into public.billing_trial_reminders (user_id, subscription_id, kind, trial_end) values (m2, 'sub_m2_' || tag, '30_day', now() + interval '25 days');
  insert into public.billing_founding_alerts (invoice_id, user_id, subscription_id) values ('in_' || tag, fdr, 'sub_f_' || tag);
  insert into public.billing_refund_alerts (refund_id, user_id, subscription_id, charge_id) values ('re_' || tag, m1, 'sub_m1_' || tag, 'ch_' || tag);

  -- 12) Billing data: the member reads their own, admins read all, nobody writes.
  perform set_config('request.jwt.claims', json_build_object('sub', m1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := (select count(*) from public.billing_customers) = 1
    and (select count(*) from public.billing_customers where user_id <> m1) = 0
    and (select count(*) from public.billing_trial_reminders) = 0
    and (select count(*) from public.billing_founding_alerts) = 0
    and (select count(*) from public.billing_refund_alerts) = 0
    and (select count(*) from public.billing_events) = 0;
  st := null; begin insert into public.billing_trial_reminders (user_id, subscription_id, kind, trial_end) values (m1, 'x', '7_day', now()); exception when others then st := sqlstate; end;
  ok := ok and st = '42501';
  st := null; begin insert into public.billing_refund_alerts (refund_id) values ('x'); exception when others then st := sqlstate; end;
  ok := ok and st = '42501';
  st := null; begin perform * from public.billing_trials_ending(31); exception when others then st := sqlstate; end;
  ok := ok and st = '42501';
  st := null; begin perform * from public.billing_trial_context(m1); exception when others then st := sqlstate; end;
  ok := ok and st = '42501';
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', m2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := ok and (select count(*) from public.billing_trial_reminders) = 1;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := ok and (select count(*) from public.billing_customers where user_id in (m1, m2, fdr)) = 3
    and (select count(*) from public.billing_founding_alerts where invoice_id = 'in_' || tag) = 1
    and (select count(*) from public.billing_refund_alerts where refund_id = 're_' || tag) = 1
    and (select count(*) from public.billing_trial_settings) = 1;
  reset role;
  set local role anon;
  st := null; begin perform 1 from public.billing_customers; exception when others then st := sqlstate; end;
  ok := ok and st = '42501';
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'billing data: own rows, admins, nobody writes'); end if;

  -- 13) The member's own entitlement rows stay readable only to them (no admin policy on entitlements).
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.entitlements where user_id in (m1, m2, fdr);
  reset role;
  if n = 0 then passed := passed + 1; else failed := array_append(failed, 'entitlements stay own-rows only'); end if;

  -- 13b) Emails before a charge: only website memberships that will be charged
  --      soon are listed, each is claimed once, and app users can't write or
  --      call any of it. m2 is a yearly trial with a card (section 11).
  delete from public.billing_charge_notices;
  perform public.billing_record_stripe_subscription(m2, 'cus_m2_' || tag, 'sub_m2_' || tag, 'annual', 'trialing', null,
    now() + interval '7 days', false, true, true, now() + interval '7 days');
  select count(*) into n from public.billing_charges_upcoming() x where x.subscription_id = 'sub_m2_' || tag and x.kind = 'trial_card';
  perform public.billing_record_stripe_subscription(m2, 'cus_m2_' || tag, 'sub_m2_' || tag, 'annual', 'trialing', null,
    now() + interval '7 days', false, true, false, now() + interval '7 days');
  select n + 10 * count(*) into n from public.billing_charges_upcoming() x where x.subscription_id = 'sub_m2_' || tag; -- no card
  perform public.billing_record_stripe_subscription(m2, 'cus_m2_' || tag, 'sub_m2_' || tag, 'monthly', 'active', null,
    now() + interval '30 days', false, true, true, null);
  select n + 100 * count(*) into n from public.billing_charges_upcoming() x where x.subscription_id = 'sub_m2_' || tag; -- monthly renewal
  perform public.billing_record_stripe_subscription(m2, 'cus_m2_' || tag, 'sub_m2_' || tag, 'crew_annual', 'active', null,
    now() + interval '30 days', false, true, true, null);
  select n + 1000 * count(*) into n from public.billing_charges_upcoming() x where x.subscription_id = 'sub_m2_' || tag and x.kind = 'yearly_renewal';
  update public.entitlements set source = 'apple' where external_ref = 'sub_m2_' || tag;
  select n + 10000 * count(*) into n from public.billing_charges_upcoming() x where x.subscription_id = 'sub_m2_' || tag; -- a store member
  update public.entitlements set source = 'stripe' where external_ref = 'sub_m2_' || tag;
  if n = 1001 then passed := passed + 1; else failed := array_append(failed, 'charges upcoming: who is listed ' || n); end if;

  ok := public.billing_claim_charge_notice(m2, 'sub_m2_' || tag, 'yearly_renewal', now() + interval '30 days')
    and not public.billing_claim_charge_notice(m2, 'sub_m2_' || tag, 'yearly_renewal', now() + interval '30 days');
  update public.billing_charge_notices set claimed_at = now() - interval '2 hours' where subscription_id = 'sub_m2_' || tag;
  ok := ok and public.billing_claim_charge_notice(m2, 'sub_m2_' || tag, 'yearly_renewal', now() + interval '30 days'); -- a run that died
  update public.billing_charge_notices set claimed_at = now() - interval '2 hours', outcome = 'sent', done_at = now() where subscription_id = 'sub_m2_' || tag;
  ok := ok and not public.billing_claim_charge_notice(m2, 'sub_m2_' || tag, 'yearly_renewal', now() + interval '30 days')
    and not exists (select 1 from public.billing_charges_upcoming() x where x.subscription_id = 'sub_m2_' || tag);
  if ok then passed := passed + 1; else failed := array_append(failed, 'charge notices: claimed once'); end if;

  perform set_config('request.jwt.claims', json_build_object('sub', m2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := (select count(*) from public.billing_charge_notices) = 0;
  st := null; begin insert into public.billing_charge_notices (user_id, subscription_id, kind, charge_on) values (m2, 'x', 'trial_card', now()); exception when others then st := sqlstate; end;
  ok := ok and st = '42501';
  st := null; begin perform * from public.billing_charges_upcoming(); exception when others then st := sqlstate; end;
  ok := ok and st = '42501';
  st := null; begin perform public.billing_claim_charge_notice(m2, 'x', 'trial_card', now()); exception when others then st := sqlstate; end;
  ok := ok and st = '42501';
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := ok and (select count(*) from public.billing_charge_notices) = 1;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'charge notices: admins read, nobody else'); end if;

  -- 14) Deleting an account removes its reminders.
  delete from auth.users where id = m2;
  if not exists (select 1 from public.billing_trial_reminders where user_id = m2) and not exists (select 1 from public.billing_charge_notices where user_id = m2) then passed := passed + 1; else failed := array_append(failed, 'account deletion cascades'); end if;

  raise exception 'BILLING TRIALS CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, '; ') else '' end;
end $$;
