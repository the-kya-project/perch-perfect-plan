-- Verification for 20270101170000_flock_beta_codes: who a code works for, what
-- counts as a spot, the last day, one use each, and the date a running trial
-- moves to. Codes here are made up.
--
-- Self-contained: makes its own people and codes, then raises so everything rolls back.
--   "FLOCK BETA CODES CHECKS: n passed, 0 failed"           → all good
--   "FLOCK BETA CODES CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
create or replace function pg_temp.person() returns uuid language plpgsql as $$
declare u uuid := gen_random_uuid();
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', u::text || '@checks.invalid', '{}', '{}', now(), now());
  return u;
end $$;
create or replace function pg_temp.sub(u uuid, st text, ends timestamptz, p text default 'monthly', ending boolean default false) returns text language plpgsql as $$
begin
  perform public.billing_record_stripe_subscription(u, 'cus_' || u, 'sub_' || u, p, st, null, ends, ending, not ending, false, case when st = 'trialing' then ends end);
  return 'sub_' || u;
end $$;
-- Types a code as that person: 'saved', 'used', or the reason it can't.
create or replace function pg_temp.type_code(u uuid, c text) returns text language plpgsql as $$
declare r record;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.flock_beta_save(c);
  reset role;
  return coalesce(r.state, r.reason);
end $$;
create or replace function pg_temp.utc(t timestamptz, m int) returns timestamptz language sql as $$
  select (t at time zone 'UTC' + make_interval(months => m)) at time zone 'UTC';
$$;
create or replace function pg_temp.code(c text, lim int default null, d date default null, p boolean default false) returns uuid language sql as $$
  insert into public.beta_codes (code, use_limit, last_day, paused) values (c, lim, d, p) returning id;
$$;
-- Joins with the saved code, as the server does. False: the spot is gone.
create or replace function pg_temp.join_with(u uuid) returns boolean language plpgsql as $$
begin
  if not public.billing_beta_hold((select id from public.beta_code_uses where user_id = u)) then return false; end if;
  perform pg_temp.sub(u, 'trialing', pg_temp.utc(now(), 12));
  return true;
end $$;

do $$
declare
  passed int := 0; failed text[] := '{}'; ok boolean; st text; r record;
  adm uuid := pg_temp.person(); a uuid; b uuid; c uuid; open_code uuid; two uuid; today date := (now() at time zone 'America/New_York')::date;
  half timestamptz := pg_temp.utc(now(), 6); g uuid; partner uuid;
begin
  insert into public.user_roles (user_id, role) values (adm, 'admin');
  update public.flock_settings set ui_enabled = true, members_open = true, flock_opens_at = now() - interval '1 day', free_season_ends_at = now() + interval '200 days' where id;
  open_code := pg_temp.code('CHECKOPEN'); two := pg_temp.code('CHECKTWO', 2);
  perform pg_temp.code('CHECKPAUSED', null, null, true), pg_temp.code('CHECKTODAY', null, today), pg_temp.code('CHECKENDED', null, today - 1);

  -- 1) Typed any way; each refusal names its reason; the last day itself works.
  a := pg_temp.person();
  ok := pg_temp.type_code(a, 'nothing-here') = 'invalid' and pg_temp.type_code(a, '') = 'invalid' and pg_temp.type_code(a, 'CHECKPAUSED') = 'paused'
    and pg_temp.type_code(a, 'CHECKENDED') = 'ended' and pg_temp.type_code(a, 'CHECKTODAY') = 'saved' and pg_temp.type_code(a, ' check-open ') = 'saved';
  ok := ok and (select count(*) = 1 and bool_and(code_id = open_code and status = 'saved') from public.beta_code_uses where user_id = a);
  if ok then passed := passed + 1; else failed := array_append(failed, 'typing a code'); end if;

  -- 2) The last day ends at midnight Eastern, and not a second before.
  ok := (select private.beta_code_problem(row(c2.id, c2.code, null, today - 1, false, 12, null, now(), now())::public.beta_codes, a) = 'ended'
           and private.beta_code_problem(row(c2.id, c2.code, null, today, false, 12, null, now(), now())::public.beta_codes, a) is null
         from public.beta_codes c2 where c2.id = open_code)
    and ((date '2027-01-31' + 1)::timestamp at time zone 'America/New_York') = timestamptz '2027-02-01 05:00:00+00';
  if ok then passed := passed + 1; else failed := array_append(failed, 'last day, Eastern'); end if;

  -- 3) Saving isn't counted; joining is; the last spot goes to one person.
  a := pg_temp.person(); b := pg_temp.person(); c := pg_temp.person();
  ok := pg_temp.type_code(a, 'CHECKTWO') = 'saved' and pg_temp.type_code(b, 'CHECKTWO') = 'saved' and pg_temp.type_code(c, 'CHECKTWO') = 'saved'
    and private.beta_code_taken(two) = 0;
  ok := ok and pg_temp.join_with(a) and public.billing_beta_hold((select id from public.beta_code_uses where user_id = b))
    and not pg_temp.join_with(c);
  ok := ok and (select problem = 'full' from public.billing_beta_context(c));
  -- b's didn't go through: the spot is c's.
  perform public.billing_beta_release((select id from public.beta_code_uses where user_id = b));
  ok := ok and pg_temp.join_with(c);
  ok := ok and not pg_temp.join_with(b) and pg_temp.type_code(pg_temp.person(), 'CHECKTWO') = 'full';
  ok := ok and (select count(*) = 2 from public.beta_code_uses where code_id = two and status = 'used' and added_to = 'join' and subscription_id is not null);
  if ok then passed := passed + 1; else failed := array_append(failed, 'spots'); end if;

  -- 4) Once each, for good; and a deleted account keeps its spot taken.
  ok := pg_temp.type_code(a, 'CHECKTWO') = 'already_used' and pg_temp.type_code(a, 'CHECKOPEN') = 'already_used';
  delete from auth.users where id = a;
  ok := ok and private.beta_code_taken(two) = 2 and exists (select 1 from public.beta_code_uses where code_id = two and user_id is null);
  if ok then passed := passed + 1; else failed := array_append(failed, 'one use each'); end if;

  -- 5) A hold nobody finished stops counting after an hour; Kya's Crew never counts.
  a := pg_temp.person(); perform pg_temp.type_code(a, 'CHECKOPEN');
  perform public.billing_beta_hold((select id from public.beta_code_uses where user_id = a));
  ok := private.beta_code_taken(open_code) = 1;
  update public.beta_code_uses set held_at = now() - interval '61 minutes' where user_id = a;
  ok := ok and private.beta_code_taken(open_code) = 0;
  update public.beta_code_uses set held_at = now() where user_id = a;
  perform pg_temp.sub(a, 'trialing', half, 'crew_monthly');
  ok := ok and (select status <> 'used' from public.beta_code_uses where user_id = a);
  if ok then passed := passed + 1; else failed := array_append(failed, 'holds'); end if;

  -- 6) On the six-month trial: used at once, twelve months from the day they
  --    joined, asked for once. Not for a paying member, one that's ending,
  --    Kya's Crew, or someone who's been a member before.
  a := pg_temp.person(); perform pg_temp.sub(a, 'trialing', half);
  ok := pg_temp.type_code(a, 'CHECKOPEN') = 'used';
  select * into r from public.billing_beta_time_due(a);
  ok := ok and r.move_to = pg_temp.utc(now(), 12) and not r.held and r.period_end = half;
  perform public.billing_beta_moved(r.use_id);
  ok := ok and not exists (select 1 from public.billing_beta_time_due(a)) and pg_temp.type_code(a, 'CHECKOPEN') = 'already_used';
  b := pg_temp.person(); perform pg_temp.sub(b, 'active', half); ok := ok and pg_temp.type_code(b, 'CHECKOPEN') = 'member';
  b := pg_temp.person(); perform pg_temp.sub(b, 'trialing', half, 'monthly', true); ok := ok and pg_temp.type_code(b, 'CHECKOPEN') = 'ending';
  b := pg_temp.person(); perform pg_temp.sub(b, 'trialing', half, 'crew_annual'); ok := ok and pg_temp.type_code(b, 'CHECKOPEN') = 'crew';
  b := pg_temp.person(); perform pg_temp.sub(b, 'canceled', now()); ok := ok and pg_temp.type_code(b, 'CHECKOPEN') = 'member';
  if ok then passed := passed + 1; else failed := array_append(failed, 'already on a trial'); end if;

  -- 7) With six rescue months already in the trial: eighteen, not twelve.
  a := pg_temp.person(); st := pg_temp.sub(a, 'trialing', pg_temp.utc(now(), 12));
  insert into public.rescue_partners (name, code) values ('Checks', 'CHECKSRESCUE') returning id into partner;
  insert into public.rescue_redemptions (user_id, partner_id, bird_name, species, adopted_on, status, subscription_id) values (a, partner, 'K', 'K', today, 'approved', st);
  perform pg_temp.type_code(a, 'CHECKOPEN');
  ok := (select move_to = pg_temp.utc(now(), 18) from public.billing_beta_time_due(a));
  if ok then passed := passed + 1; else failed := array_append(failed, 'rescue months stay on top'); end if;

  -- 8) With a gift waiting behind the trial: the gift still starts after all
  --    twelve months, in full, and nothing is left to move.
  a := pg_temp.person(); st := pg_temp.sub(a, 'trialing', half);
  insert into public.gift_purchases (plan, buyer_email, recipient_name, amount_paid_cents, stripe_checkout_session_id, gift_code)
  values ('flock_half_year', 'b@checks.invalid', 'G', 15000, 'cs_' || gen_random_uuid(), private.new_gift_code()) returning id into g;
  update public.gift_purchases set status = 'redeemed', redeemed_by = a, redeemed_at = now() where id = g;
  select * into r from public.billing_gift_holds_due(a);
  perform public.billing_gift_hold_save(a, st, r.own_end, r.move_to, r.added);
  perform pg_temp.sub(a, 'trialing', r.move_to);
  ok := pg_temp.type_code(a, 'CHECKOPEN') = 'used';
  select * into r from public.billing_beta_time_due(a);
  ok := ok and r.held and r.new_own_end = pg_temp.utc(now(), 12);
  perform public.billing_gift_hold_save(a, st, r.new_own_end, r.move_to, r.new_added);
  perform pg_temp.sub(a, 'trialing', r.move_to);
  perform public.billing_beta_moved(r.use_id);
  ok := ok and (select starts_at = pg_temp.utc(now(), 12) from public.entitlements where gift_purchase_id = g)
    and private.rescue_adds_to(a) = 'trial';
  select max(abs(extract(epoch from (move_to - period_end)))) into r from public.billing_gift_holds_due(a);
  -- A month's last days and the clocks can differ by a day or two between the two ways of counting.
  ok := ok and coalesce(r.max, 0) < 3 * 86400;
  if ok then passed := passed + 1; else failed := array_append(failed, 'a gift behind the trial'); end if;

  -- 9) Ten wrong tries an hour. A full, paused or ended code isn't a wrong try.
  a := pg_temp.person();
  for i in 1..10 loop perform pg_temp.type_code(a, 'WRONG' || i); end loop;
  ok := pg_temp.type_code(a, 'CHECKOPEN') = 'rate_limited';
  b := pg_temp.person(); for i in 1..12 loop perform pg_temp.type_code(b, 'CHECKTWO'); end loop;
  ok := ok and pg_temp.type_code(b, 'CHECKOPEN') = 'saved';
  if ok then passed := passed + 1; else failed := array_append(failed, 'wrong tries'); end if;

  -- 10) Admins only: make, limit, pause, and see who used it. The letters never change.
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  g := public.admin_beta_code_save(null, 'check-new', 100, today, false);
  st := null; begin perform public.admin_beta_code_save(null, 'CHECKNEW', null, null, false); exception when others then st := sqlerrm; end;
  ok := st = 'code_taken';
  perform public.admin_beta_code_save(g, 'OTHER', 50, null, true);
  ok := ok and (select code = 'CHECKNEW' and use_limit = 50 and last_day is null and paused and used = 0 from public.admin_beta_codes() where code_id = g)
    and (select count(*) = 2 and bool_or(deleted) from public.admin_beta_code_uses(two));
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  st := ''; begin perform * from public.admin_beta_codes(); exception when others then st := st || sqlstate; end;
  begin perform public.admin_beta_code_save(null, 'MINE', null, null, false); exception when others then st := st || sqlstate; end;
  begin perform * from public.admin_beta_code_uses(two); exception when others then st := st || sqlstate; end;
  begin perform 1 from public.beta_codes; exception when others then st := st || sqlstate; end;
  begin perform public.billing_beta_hold(two); exception when others then st := st || sqlstate; end;
  reset role;
  ok := ok and st = '4250142501425014250142501';
  if ok then passed := passed + 1; else failed := array_append(failed, 'admins only ' || st); end if;

  -- 11) While the Flock is closed to them, a code does nothing.
  update public.flock_settings set members_open = false where id;
  st := null; begin perform pg_temp.type_code(pg_temp.person(), 'CHECKOPEN'); exception when others then st := sqlstate; end;
  reset role;
  if st = '42501' then passed := passed + 1; else failed := array_append(failed, 'Flock closed'); end if;

  if cardinality(failed) = 0 then
    raise exception 'FLOCK BETA CODES CHECKS: % passed, 0 failed', passed;
  else
    raise exception 'FLOCK BETA CODES CHECKS: % passed, % failed: %', passed, cardinality(failed), array_to_string(failed, '; ');
  end if;
end $$;
