-- (Updated for 20261130150000_billing_trial_first: approval offers a Stripe trial.)
-- Verification for 20261126130000_flock_rescue_codes (backlog 1.16): partner
-- rescue codes, the adopter's form, admin review, and the six months an
-- approved adoption gives.
--
-- Self-contained: its own admin, adopters and a founder; moves opening day and
-- the free season's end; simulates the members switch being on by replacing
-- flock_enabled() inside the transaction; then raises so everything rolls back.
--   "FLOCK RESCUE CODES CHECKS: n passed, 0 failed"           → all good
--   "FLOCK RESCUE CODES CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
do $$
declare
  adm uuid := gen_random_uuid();  -- admin
  a1  uuid := gen_random_uuid();  -- adopter, approved before opening day
  a2  uuid := gen_random_uuid();  -- adopter on the limited code, approved after the free season
  a3  uuid := gen_random_uuid();  -- finds the limited code full
  a4  uuid := gen_random_uuid();  -- guesses codes
  a5  uuid := gen_random_uuid();  -- declined, tries again
  a6  uuid := gen_random_uuid();  -- claims a founding spot while waiting
  fd  uuid := gen_random_uuid();  -- a founder
  tag text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  passed int := 0; failed text[] := '{}';
  ok boolean; denied boolean; msg text; n int; v text;
  bb uuid; lim uuid; r1 uuid; r2 uuid; r5 uuid; r6 uuid; gp uuid;
  season_end timestamptz;
  e public.entitlements; g public.entitlements; s record;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', u::text || '@checks.invalid', '{}', '{}', now(), now()
  from unnest(array[adm, a1, a2, a3, a4, a5, a6, fd]) as u;
  insert into public.user_roles (user_id, role) values (adm, 'admin');
  insert into public.founding_claims (user_id, spot_number, region_slug)
  values (fd, (select min(x) from generate_series(1, 50) x where x not in (select spot_number from public.founding_claims)), 'texas');

  -- Like production today: no opening day; a stored end for the free season.
  update public.flock_settings set flock_opens_at = null, ui_enabled = true, members_open = false,
    free_season_ends_at = timestamp '2027-07-06 00:00:00' at time zone 'America/New_York' where id;
  season_end := (select free_season_ends_at from public.flock_settings where id);

  -- 1) With the members switch off, an adopter can't use a code at all.
  denied := false;
  perform set_config('request.jwt.claims', json_build_object('sub', a1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform public.flock_rescue_check('BIRDSANDBEAKS'); exception when insufficient_privilege then denied := true; end;
  reset role;
  if denied then passed := passed + 1; else failed := array_append(failed, 'switch off: adopters refused'); end if;

  -- 2) Admin adds partners; codes are stored in capitals, letters and digits only.
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  bb := public.admin_rescue_partner_save(null, 'Birds and Beaks', 'birds-and beaks' || tag, null, false);
  lim := public.admin_rescue_partner_save(null, 'Small Wings', 'small' || tag, 1, false);
  msg := null;
  begin perform public.admin_rescue_partner_save(null, 'Copy', 'BIRDS AND BEAKS' || upper(tag), null, false);
  exception when others then msg := sqlerrm; end;
  reset role;
  if (select code from public.rescue_partners where id = bb) = 'BIRDSANDBEAKS' || upper(tag) and msg = 'code_taken'
  then passed := passed + 1; else failed := array_append(failed, 'codes cleaned and unique'); end if;

  -- 3) Non-admins: no admin functions, no direct reads of the tables.
  perform set_config('request.jwt.claims', json_build_object('sub', a1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  n := 0;
  begin perform public.admin_rescue_partners(); exception when insufficient_privilege then n := n + 1; end;
  begin perform public.admin_rescue_review(gen_random_uuid(), 'approve'); exception when insufficient_privilege then n := n + 1; end;
  begin perform public.admin_rescue_partner_save(null, 'X', 'XXXXXX', null, false); exception when insufficient_privilege then n := n + 1; end;
  begin perform 1 from public.rescue_partners; exception when insufficient_privilege then n := n + 1; end;
  begin perform 1 from public.rescue_redemptions; exception when insufficient_privilege then n := n + 1; end;
  reset role;
  if n = 5 then passed := passed + 1; else failed := array_append(failed, 'non-admins: admin functions and tables refused (' || n || '/5)'); end if;

  -- The members switch, simulated on (rolled back).
  create or replace function public.flock_enabled()
  returns boolean language sql stable security invoker set search_path = ''
  as $f$ select auth.uid() is not null and private.flock_ui_on(); $f$;

  -- 4) A code checks out in any spacing or case; wrong and paused codes give the same answer.
  perform set_config('request.jwt.claims', json_build_object('sub', a1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select x.partner_name into v from public.flock_rescue_check('birds and beaks ' || tag) x where x.ok;
  select x.reason into msg from public.flock_rescue_check('NOPE' || tag) x;
  reset role;
  update public.rescue_partners set paused = true where id = bb;
  set local role authenticated;
  ok := v = 'Birds and Beaks' and msg = 'invalid';
  select x.reason into msg from public.flock_rescue_check('BIRDSANDBEAKS' || tag) x;
  reset role;
  update public.rescue_partners set paused = false where id = bb;
  if ok and msg = 'invalid' then passed := passed + 1; else failed := array_append(failed, 'check: right, wrong and paused codes'); end if;

  -- 5) The form: a future adoption date is refused; a good one waits; a second is refused.
  set local role authenticated;
  msg := null;
  begin perform public.flock_rescue_redeem('BIRDSANDBEAKS' || tag, 'Sunny', 'Sun conure', current_date + 5); exception when others then msg := sqlerrm; end;
  ok := msg = 'adopted_on';
  select x.redemption_id into r1 from public.flock_rescue_redeem('BIRDSANDBEAKS' || tag, '  Sunny ', 'Sun conure', current_date - 3) x;
  select x.reason into msg from public.flock_rescue_redeem('BIRDSANDBEAKS' || tag, 'Kiwi', 'Budgie', current_date - 3) x;
  select * into s from public.flock_rescue_status();
  reset role;
  if ok and msg = 'already_redeemed' and s.status = 'pending' and s.partner_name = 'Birds and Beaks' and s.bird_name = 'Sunny'
     and (select status from public.rescue_redemptions where id = r1) = 'pending'
  then passed := passed + 1; else failed := array_append(failed, 'form: date, waits, one per account'); end if;

  -- 6) A founder can't use a code.
  perform set_config('request.jwt.claims', json_build_object('sub', fd, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select x.reason into msg from public.flock_rescue_check('BIRDSANDBEAKS' || tag) x;
  select * into s from public.flock_rescue_status();
  reset role;
  if msg = 'founder' and s.redemption_id is null and s.has_founding then passed := passed + 1;
  else failed := array_append(failed, 'founder refused'); end if;

  -- 7) The use limit: the second adopter on a one-use code finds it full.
  perform set_config('request.jwt.claims', json_build_object('sub', a2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select x.redemption_id into r2 from public.flock_rescue_redeem('SMALL' || tag, 'Pip', 'Cockatiel', current_date - 1) x;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', a3, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select x.reason into msg from public.flock_rescue_redeem('SMALL' || tag, 'Bo', 'Budgie', current_date - 1) x;
  reset role;
  if r2 is not null and msg = 'invalid' then passed := passed + 1; else failed := array_append(failed, 'use limit'); end if;

  -- 8) Guessing: ten wrong codes in an hour, then the limit.
  perform set_config('request.jwt.claims', json_build_object('sub', a4, 'role', 'authenticated')::text, true);
  set local role authenticated;
  for i in 1..10 loop
    perform public.flock_rescue_check('WRONG' || i || tag);
  end loop;
  select x.reason into msg from public.flock_rescue_check('BIRDSANDBEAKS' || tag) x;
  reset role;
  if msg = 'rate_limited' then passed := passed + 1; else failed := array_append(failed, 'rate limit'); end if;

  -- 9) Approval records the decision and creates no row (trial-first billing,
  --    20261130150000): the app starts a Stripe trial of the partner's length
  --    on the regular Flock plan. billing_trial_context offers it to the server.
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  -- With the adopter's email, to check the adoption with the rescue.
  select count(*), string_agg(x.redemption_id || ' ' || x.account_email, ',' order by x.redemption_id) into n, v
  from public.admin_rescue_redemptions('pending') x
  where x.redemption_id in (r1, r2) and x.months = 6 and x.added_to = 'trial';
  -- The name on the card: the account's, else the community name, never a placeholder.
  reset role;
  perform set_config('request.jwt.claims', '', true);
  update public.profiles set full_name = null, first_name = null where id in (a1, a2);
  update public.profiles set full_name = 'Ada Account' where id = a2;
  insert into public.flock_profiles (user_id, display_name, region_slug) values (a1, 'Joan T.', 'texas'), (a2, 'Community A.', 'texas')
  on conflict (user_id) do update set display_name = excluded.display_name;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := (select x.account_name from public.admin_rescue_redemptions('pending') x where x.redemption_id = r1) = 'Joan T.'
    and (select x.account_name from public.admin_rescue_redemptions('pending') x where x.redemption_id = r2) = 'Ada Account';
  reset role;
  perform set_config('request.jwt.claims', '', true);
  update public.flock_profiles set display_name = 'Member' where user_id = a1;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := ok and (select x.account_name is null from public.admin_rescue_redemptions('pending') x where x.redemption_id = r1);
  if ok then passed := passed + 1; else failed := array_append(failed, 'the community name when the account has none'); end if;
  perform public.admin_rescue_review(r1, 'approve');
  msg := null;
  begin perform public.admin_rescue_review(r1, 'decline'); exception when others then msg := sqlerrm; end;
  reset role;
  if n = 2 and msg = 'already_reviewed'
     and v = (select string_agg(rr.id || ' ' || u.email, ',' order by rr.id) from public.rescue_redemptions rr join auth.users u on u.id = rr.user_id where rr.id in (r1, r2))
     and (select status = 'approved' and entitlement_id is null and subscription_id is null and added_to = 'trial' from public.rescue_redemptions where id = r1)
     and not exists (select 1 from public.entitlements where user_id = a1)
     and not private.is_flock_member(a1)
     and (select rescue_redemption_id = r1 and rescue_months = 6 from public.billing_trial_context(a1))
  then passed := passed + 1; else failed := array_append(failed, 'approved: no row, a 6-month trial offered'); end if;

  -- 10) A partner's trial length is configurable (admins only).
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.admin_rescue_partner_trial(bb, 3);
  reset role;
  ok := (select rescue_months = 3 from public.billing_trial_context(a1));
  perform set_config('request.jwt.claims', json_build_object('sub', a2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  msg := null;
  begin perform public.admin_rescue_partner_trial(bb, 12); exception when others then msg := sqlstate; end;
  reset role;
  update public.rescue_partners set trial_months = 6 where id = bb;
  if ok and msg is not null then passed := passed + 1; else failed := array_append(failed, 'per-partner trial length, admins only'); end if;

  -- 11) The trial starts: the Stripe row gives access, and the approval is used once.
  perform public.billing_record_stripe_subscription(a1, 'cus_rsc_' || tag, 'sub_rsc_' || tag, 'monthly', 'trialing', null,
    now() + interval '6 months', false, true, false, now() + interval '6 months');
  perform public.billing_link_rescue_trial(r1, 'sub_rsc_' || tag);
  perform public.billing_link_rescue_trial(r1, 'sub_other_' || tag);
  if private.is_flock_member(a1)
     and (select subscription_id from public.rescue_redemptions where id = r1) = 'sub_rsc_' || tag
     and (select rescue_redemption_id is null from public.billing_trial_context(a1))
  then passed := passed + 1; else failed := array_append(failed, 'trial starts once, from the approval'); end if;

  -- 12) The trial ends with no card: paused, no access, nothing charged.
  perform public.billing_record_stripe_subscription(a1, 'cus_rsc_' || tag, 'sub_rsc_' || tag, 'monthly', 'paused', null,
    now() - interval '1 minute', false, false, false, now() - interval '1 minute');
  if not private.is_flock_member(a1) then passed := passed + 1; else failed := array_append(failed, 'paused rescue trial: no access'); end if;

  -- 13) After the free season, approval works the same way.
  update public.flock_settings set flock_opens_at = now() - interval '200 days', free_season_ends_at = now() - interval '3 days' where id;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.admin_rescue_review(r2, 'approve');
  reset role;
  if not exists (select 1 from public.entitlements where user_id = a2)
     and (select rescue_redemption_id = r2 and rescue_months = 6 from public.billing_trial_context(a2))
  then passed := passed + 1; else failed := array_append(failed, 'after the season: approval offers the trial'); end if;

  -- 15) Declined: no membership, and the adopter may try again.
  perform set_config('request.jwt.claims', json_build_object('sub', a5, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select x.redemption_id into r5 from public.flock_rescue_redeem('BIRDSANDBEAKS' || tag, 'Max', 'Amazon', current_date - 10) x;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.admin_rescue_review(r5, 'decline');
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', a5, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into s from public.flock_rescue_status();
  ok := s.status = 'declined';
  perform public.flock_rescue_seen(r5);
  ok := ok and (select x.ok from public.flock_rescue_redeem('BIRDSANDBEAKS' || tag, 'Max', 'Amazon parrot', current_date - 10) x);
  select * into s from public.flock_rescue_status();
  reset role;
  if ok and s.status = 'pending' and not exists (select 1 from public.entitlements where user_id = a5 and source = 'rescue')
  then passed := passed + 1; else failed := array_append(failed, 'declined: no membership, can try again'); end if;

  -- 16) Claimed a founding spot while waiting: the approval is refused.
  perform set_config('request.jwt.claims', json_build_object('sub', a6, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select x.redemption_id into r6 from public.flock_rescue_redeem('BIRDSANDBEAKS' || tag, 'Lou', 'Lovebird', current_date - 2) x;
  reset role;
  insert into public.founding_claims (user_id, spot_number, region_slug)
  values (a6, (select min(x) from generate_series(1, 50) x where x not in (select spot_number from public.founding_claims)), 'texas');
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  msg := null;
  begin perform public.admin_rescue_review(r6, 'approve'); exception when others then msg := sqlerrm; end;
  reset role;
  if msg = 'founder' and (select status from public.rescue_redemptions where id = r6) = 'pending'
  then passed := passed + 1; else failed := array_append(failed, 'founder since: approval refused'); end if;

  -- 17) The partner list counts approved and waiting; pausing works.
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.admin_rescue_partner_pause(bb, true);
  select count(*) into n from public.admin_rescue_partners() x
  where (x.partner_id = bb and x.approved = 1 and x.pending = 2 and x.paused)
     or (x.partner_id = lim and x.approved = 1 and x.pending = 0 and not x.paused and x.use_limit = 1);
  reset role;
  if n = 2 then passed := passed + 1; else failed := array_append(failed, 'partner counts and pause'); end if;

  -- 18) Rescue rows are retired: nothing can write one, comp or otherwise.
  begin
    insert into public.entitlements (user_id, plan, status, source) values (a3, 'annual', 'active', 'rescue');
    failed := array_append(failed, 'rescue rows refused (annual)');
  exception when others then if sqlerrm like '%retired%' or sqlstate = '23514' then passed := passed + 1; else failed := array_append(failed, 'rescue rows refused (annual): ' || sqlerrm); end if;
  end;
  begin
    insert into public.entitlements (user_id, plan, status, source) values (a3, 'comp', 'active', 'rescue');
    failed := array_append(failed, 'rescue rows refused (comp)');
  exception when others then if sqlerrm like '%retired%' then passed := passed + 1; else failed := array_append(failed, 'rescue rows refused (comp): ' || sqlerrm); end if;
  end;

  raise exception 'FLOCK RESCUE CODES CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, ', ') else '' end;
end $$;
