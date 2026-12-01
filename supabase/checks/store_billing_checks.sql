-- Verification for 20261201100000_store_billing (backlog 1.22: Flock
-- membership bought in the apps through Apple or Google, via RevenueCat).
--
-- Self-contained and leaves nothing behind: it records store subscriptions
-- the way the RevenueCat webhook does, checks access, accounts, plans, that
-- store members never reach the trial reminders, and that app users can't
-- call the function, then raises so the whole block rolls back.
--   "STORE BILLING CHECKS: n passed, 0 failed"           → all good
--   "STORE BILLING CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
do $$
declare
  a uuid := gen_random_uuid();  -- pays through Apple
  g uuid := gen_random_uuid();  -- pays through Google
  w uuid := gen_random_uuid();  -- pays on the web (Stripe)
  passed int := 0; failed text[] := '{}';
  ok boolean; n int; id1 uuid; id2 uuid;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', u::text || '@checks.invalid', '{}', '{}', now(), now()
  from unnest(array[a, g, w]) u;

  -- 1) An Apple trial: a trialing row with a payment method, and Flock access.
  id1 := public.billing_record_store_subscription(a, 'apple', a::text || ':kya_flock_annual', 'annual', 'trialing', 'kya_flock_annual',
    now() + interval '6 months', false, true, now() + interval '6 months');
  if (select source = 'apple' and plan = 'annual' and status = 'trialing' and has_payment_method and giving_rate = 0.20 from public.entitlements where id = id1)
     and private.is_flock_member(a)
  then passed := passed + 1; else failed := array_append(failed, 'apple trial grants'); end if;

  -- 2) The same subscription again (renewal) updates the one row.
  id2 := public.billing_record_store_subscription(a, 'apple', a::text || ':kya_flock_annual', 'annual', 'active', 'kya_flock_annual',
    now() + interval '1 year', false, true, null);
  if id1 = id2 and (select count(*) from public.entitlements where user_id = a) = 1 and (select status from public.entitlements where id = id1) = 'active'
  then passed := passed + 1; else failed := array_append(failed, 'one row per store subscription'); end if;

  -- 3) Billing retry keeps access through grace; paused, refunded or expired give none.
  perform public.billing_record_store_subscription(a, 'apple', a::text || ':kya_flock_annual', 'annual', 'past_due', 'kya_flock_annual', now() + interval '10 days', false, true, null);
  ok := private.is_flock_member(a);
  perform public.billing_record_store_subscription(a, 'apple', a::text || ':kya_flock_annual', 'annual', 'paused', 'kya_flock_annual', now() - interval '1 day', false, true, null);
  ok := ok and not private.is_flock_member(a);
  perform public.billing_record_store_subscription(a, 'apple', a::text || ':kya_flock_annual', 'annual', 'canceled', 'kya_flock_annual', now() - interval '1 minute', false, false, null);
  ok := ok and not private.is_flock_member(a);
  if ok then passed := passed + 1; else failed := array_append(failed, 'retry, pause, refund and expiry'); end if;

  -- 4) Kya's Crew through Google: 25% giving, access.
  perform public.billing_record_store_subscription(g, 'google', g::text || ':kya_crew_monthly', 'crew_monthly', 'active', 'kya_crew_monthly', now() + interval '1 month', false, true, null);
  if (select giving_rate = 0.25 and source = 'google' from public.entitlements where external_ref = g::text || ':kya_crew_monthly') and private.is_flock_member(g)
  then passed := passed + 1; else failed := array_append(failed, 'crew through google'); end if;

  -- 5) Founding is never sold in the apps; unknown stores and statuses are refused.
  n := 0;
  begin perform public.billing_record_store_subscription(g, 'google', g::text || ':kya_founding', 'founding', 'active', null, now() + interval '1 month', false, true, null); exception when others then if sqlerrm like '%unknown plan%' then n := n + 1; end if; end;
  begin perform public.billing_record_store_subscription(g, 'stripe', g::text || ':x', 'monthly', 'active', null, now() + interval '1 month', false, true, null); exception when others then if sqlerrm like '%unknown store%' then n := n + 1; end if; end;
  begin perform public.billing_record_store_subscription(g, 'google', g::text || ':x', 'monthly', 'incomplete', null, now() + interval '1 month', false, true, null); exception when others then if sqlerrm like '%unknown status%' then n := n + 1; end if; end;
  if n = 3 then passed := passed + 1; else failed := array_append(failed, 'founding, store and status refused'); end if;

  -- 6) A subscription belongs to its own account only.
  n := 0;
  begin perform public.billing_record_store_subscription(w, 'apple', a::text || ':kya_flock_annual', 'annual', 'active', null, now() + interval '1 year', false, true, null); exception when others then if sqlerrm like '%another account%' then n := n + 1; end if; end;
  begin perform public.billing_record_store_subscription(gen_random_uuid(), 'apple', 'x:kya_flock_annual', 'annual', 'active', null, now() + interval '1 year', false, true, null); exception when others then if sqlerrm like '%no such account%' then n := n + 1; end if; end;
  if n = 2 then passed := passed + 1; else failed := array_append(failed, 'own account only'); end if;

  -- 7) Store members never reach the trial reminders (Stripe rows only), even
  --    on a trial ending soon; a Stripe no-card trial does.
  perform public.billing_record_store_subscription(g, 'google', g::text || ':kya_flock_monthly', 'monthly', 'trialing', 'kya_flock_monthly', now() + interval '5 days', false, true, now() + interval '5 days');
  perform public.billing_record_stripe_subscription(w, 'cus_sb_' || w::text, 'sub_sb_' || w::text, 'monthly', 'trialing', null, now() + interval '5 days', false, true, false, now() + interval '5 days');
  select count(*) into n from public.billing_trials_ending(31) x where x.user_id in (a, g, w);
  if n = 1 and exists (select 1 from public.billing_trials_ending(31) x where x.user_id = w)
  then passed := passed + 1; else failed := array_append(failed, 'reminders skip store members'); end if;

  -- 8) App users and visitors can't call it.
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', a)::text, true);
  set local role authenticated;
  ok := false;
  begin perform public.billing_record_store_subscription(a, 'apple', a::text || ':kya_flock_monthly', 'monthly', 'active', null, null, false, true, null);
  exception when insufficient_privilege then ok := true; end;
  reset role;
  set local role anon;
  begin perform public.billing_record_store_subscription(a, 'apple', a::text || ':kya_flock_monthly', 'monthly', 'active', null, null, false, true, null); ok := false;
  exception when insufficient_privilege then null; end;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'app users locked out'); end if;

  raise exception 'STORE BILLING CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, '; ') else '' end;
end $$;
