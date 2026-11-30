-- Trial-first billing: every Flock member is a Stripe subscription from the
-- moment they join (Brittany, Nov 30, 2026). Switched off with billing
-- (BILLING_ENABLED) and Stripe test mode only, like everything since 1.14.
--
-- The model:
--   * Joining creates a Stripe customer and a subscription at once, trialing,
--     with no card (payment_method_collection "if_required" in API terms:
--     no default payment method), trial_settings.end_behavior
--     .missing_payment_method = 'pause'.
--   * A trial that ends with no card PAUSES (never cancels), so adding a card
--     later resumes the same subscription.
--   * Flock access from billing comes only from the Stripe status the webhook
--     writes here: trialing / active = access; past_due = access until the
--     period's end while Stripe retries; paused, unpaid, canceled = none.
--   * The trial's length is configuration (billing_trial_settings), not code.
--
-- What this retires (the "free now, bill later" path), so there's one path:
--   * flock_join() no longer creates a free-season row ('free_season'); it
--     answers 'member' or 'trial_needed', and the app starts the Stripe trial.
--   * A founding claim no longer creates an undated 'founding' row: the claim
--     reserves the $15 price, and the founder's trial is a Stripe subscription
--     on that price. The one undated founding row in production (it never
--     granted anything: starts_at is null) is deleted below.
--   * Approving a rescue code no longer creates a 'rescue' row: it records the
--     approval, and the app starts a Stripe trial of the partner's length on
--     the regular Flock plan.
--   Free-season and rescue rows don't exist in production (checked read-only,
--   Nov 30, 2026), so nothing else needs migrating. The source values stay in
--   the source check for history; nothing writes them any more, and a trigger
--   refuses new ones. Gifts, comps and chapter leads are not billing and keep
--   granting access exactly as before.
--
-- Changes to existing objects (Brittany asked for them in this prompt; the
-- care app reads none of them):
--   * entitlements.status gains 'paused' and 'unpaid' (neither grants access:
--     private.entitlement_grants_now only lets active/trialing/past_due/canceled
--     through, so it doesn't change);
--   * entitlements gains has_payment_method and trial_end (nullable);
--   * rescue_partners gains trial_months (default 6);
--   * rescue_redemptions gains subscription_id;
--   * billing_record_stripe_subscription gets two more arguments, both
--     defaulting to null so a nine-argument call still works (the old
--     signature is dropped; only the billing webhook called it);
--   * private.join_flock, private.admin_rescue_review, private.flock_rescue_status
--     get new bodies with the same signatures;
--   * the founding_claims_grant trigger and its two functions are dropped;
--   * billing_customers, billing_events: members read their own customer row,
--     admins read both (until now nobody but the service role could).
--
-- Pinned by supabase/checks/billing_trials_checks.sql and npm run test:billing.

-- ── 1) Statuses and new columns ────────────────────────────────────────────
alter table public.entitlements drop constraint if exists entitlements_status_check;
alter table public.entitlements
  add constraint entitlements_status_check
  check (status in ('active', 'trialing', 'past_due', 'canceled', 'paused', 'unpaid'));

-- Whether the subscription has a card (a default payment method on the
-- subscription or the customer), as the webhook last read it. Null on rows
-- the webhook doesn't write.
alter table public.entitlements add column if not exists has_payment_method boolean;
-- The trial's end, as Stripe holds it, for the reminders and the trial screen.
alter table public.entitlements add column if not exists trial_end timestamptz;

alter table public.rescue_partners add column if not exists trial_months integer not null default 6
  check (trial_months between 1 and 24);
alter table public.rescue_redemptions add column if not exists subscription_id text;

-- ── 2) Trial settings (one row; changed by Brittany at opening) ───────────
-- trial_mode
--   rolling: a joiner during the opening free season gets season_trial_months
--            from the day they join;
--   fixed:   everyone who joins during it gets a trial to season_fixed_end.
-- The opening free season lasts while season_joins_until (rolling) or
-- season_fixed_end (fixed) is ahead; either falls back to
-- flock_settings.free_season_ends_at when null. After it (or before it's set),
-- joiners get standard_trial_days. Kya's Crew gets the season trial only while
-- crew_in_season is on; otherwise the standard trial.
create table if not exists public.billing_trial_settings (
  id                   boolean primary key default true check (id),
  trial_mode           text not null default 'rolling' check (trial_mode in ('rolling', 'fixed')),
  season_trial_months  integer not null default 6 check (season_trial_months between 1 and 24),
  season_fixed_end     timestamptz,
  season_joins_until   timestamptz,
  standard_trial_days  integer not null default 14 check (standard_trial_days between 1 and 90),
  crew_in_season       boolean not null default true,
  updated_at           timestamptz not null default now(),
  updated_by           uuid references auth.users (id) on delete set null
);
insert into public.billing_trial_settings (id) values (true) on conflict (id) do nothing;

alter table public.billing_trial_settings enable row level security;
revoke all on public.billing_trial_settings from anon, authenticated;
grant select on public.billing_trial_settings to authenticated;
grant select, insert, update, delete on public.billing_trial_settings to service_role;
drop policy if exists "billing trial settings admins read" on public.billing_trial_settings;
create policy "billing trial settings admins read" on public.billing_trial_settings
  for select to authenticated using (private.is_admin((select auth.uid())));

-- The settings with the free season's end filled in, for the server.
create or replace function private.billing_trial_config()
returns table (trial_mode text, season_trial_months integer, season_fixed_end timestamptz,
               season_joins_until timestamptz, standard_trial_days integer, crew_in_season boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select s.trial_mode, s.season_trial_months,
         coalesce(s.season_fixed_end, private.free_season_ends_at()),
         coalesce(s.season_joins_until, private.free_season_ends_at()),
         s.standard_trial_days, s.crew_in_season
  from public.billing_trial_settings s where s.id;
$$;
revoke all on function private.billing_trial_config() from public, anon, authenticated;
grant execute on function private.billing_trial_config() to service_role;

create or replace function public.billing_trial_config()
returns table (trial_mode text, season_trial_months integer, season_fixed_end timestamptz,
               season_joins_until timestamptz, standard_trial_days integer, crew_in_season boolean)
language sql stable security invoker set search_path = ''
as $$ select * from private.billing_trial_config(); $$;
revoke all on function public.billing_trial_config() from public, anon, authenticated;
grant execute on function public.billing_trial_config() to service_role;

-- Admins change any of the settings: keys trial_mode, season_trial_months,
-- season_fixed_end, season_joins_until, standard_trial_days, crew_in_season.
-- A key set to JSON null clears the two dates (back to the free season's end).
-- Changes apply to people who join afterwards; trials already running keep
-- the end Stripe has.
create or replace function private.set_billing_trials(p jsonb)
returns public.billing_trial_settings
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.billing_trial_settings;
  k text;
begin
  perform private.assert_entitlement_admin();
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'pass a JSON object' using errcode = '22023';
  end if;
  for k in select jsonb_object_keys(p) loop
    if k not in ('trial_mode', 'season_trial_months', 'season_fixed_end', 'season_joins_until', 'standard_trial_days', 'crew_in_season') then
      raise exception 'unknown setting %', k using errcode = '22023';
    end if;
  end loop;
  update public.billing_trial_settings s set
    trial_mode          = coalesce(p->>'trial_mode', s.trial_mode),
    season_trial_months = coalesce((p->>'season_trial_months')::integer, s.season_trial_months),
    season_fixed_end    = case when p ? 'season_fixed_end' then (p->>'season_fixed_end')::timestamptz else s.season_fixed_end end,
    season_joins_until  = case when p ? 'season_joins_until' then (p->>'season_joins_until')::timestamptz else s.season_joins_until end,
    standard_trial_days = coalesce((p->>'standard_trial_days')::integer, s.standard_trial_days),
    crew_in_season      = coalesce((p->>'crew_in_season')::boolean, s.crew_in_season),
    updated_at          = now(),
    updated_by          = auth.uid()
  where s.id
  returning * into v;
  return v;
end;
$$;
revoke all on function private.set_billing_trials(jsonb) from public, anon;
grant execute on function private.set_billing_trials(jsonb) to authenticated, service_role;

create or replace function public.admin_set_billing_trials(p jsonb)
returns public.billing_trial_settings
language sql volatile security invoker set search_path = ''
as $$ select private.set_billing_trials(p); $$;
revoke all on function public.admin_set_billing_trials(jsonb) from public, anon;
grant execute on function public.admin_set_billing_trials(jsonb) to authenticated, service_role;

-- A rescue partner's trial length (default 6 months).
create or replace function private.admin_rescue_partner_trial(p_id uuid, p_months integer)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  perform private.assert_flock_admin();
  if p_months is null or p_months not between 1 and 24 then
    raise exception 'months must be 1 to 24' using errcode = '22023';
  end if;
  update public.rescue_partners set trial_months = p_months, updated_at = now() where id = p_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
end;
$$;
revoke all on function private.admin_rescue_partner_trial(uuid, integer) from public, anon;
grant execute on function private.admin_rescue_partner_trial(uuid, integer) to authenticated, service_role;

create or replace function public.admin_rescue_partner_trial(p_id uuid, p_months integer)
returns void language sql volatile security invoker set search_path = ''
as $$ select private.admin_rescue_partner_trial(p_id, p_months); $$;
revoke all on function public.admin_rescue_partner_trial(uuid, integer) from public, anon;
grant execute on function public.admin_rescue_partner_trial(uuid, integer) to authenticated, service_role;

-- ── 3) What the server needs to start a member's trial ────────────────────
-- One row for the account: whether it may have the founding price, the
-- rescue trial waiting for it (an approved redemption with no subscription
-- yet), and the latest end of any non-billing grant still running (a gift or
-- comp), so a trial never ends while a gift is still covering them.
create or replace function private.billing_trial_context(p_user_id uuid)
returns table (founding_price_open boolean, founding_taken integer,
               rescue_redemption_id uuid, rescue_months integer, covered_until timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select
    private.billing_founding_price_open(p_user_id),
    (select count(distinct e.user_id)::integer from public.entitlements e
      where e.source = 'stripe' and e.plan = 'founding' and e.status <> 'canceled'),
    r.id,
    p.trial_months,
    (select max(e.current_period_end) from public.entitlements e
      where e.user_id = p_user_id and e.source in ('gift', 'manual', 'chapter_lead')
        and e.plan <> 'app_premium'
        and private.entitlement_grants_now(least(e.starts_at, now()), e.status, e.current_period_end))
  from (select 1) one
  left join lateral (
    select x.id, x.partner_id from public.rescue_redemptions x
    where x.user_id = p_user_id and x.status = 'approved' and x.subscription_id is null
    order by x.reviewed_at desc limit 1
  ) r on true
  left join public.rescue_partners p on p.id = r.partner_id;
$$;
revoke all on function private.billing_trial_context(uuid) from public, anon, authenticated;
grant execute on function private.billing_trial_context(uuid) to service_role;

create or replace function public.billing_trial_context(p_user_id uuid)
returns table (founding_price_open boolean, founding_taken integer,
               rescue_redemption_id uuid, rescue_months integer, covered_until timestamptz)
language sql stable security invoker set search_path = ''
as $$ select * from private.billing_trial_context(p_user_id); $$;
revoke all on function public.billing_trial_context(uuid) from public, anon, authenticated;
grant execute on function public.billing_trial_context(uuid) to service_role;

-- Links a rescue redemption to the trial it started (once).
create or replace function public.billing_link_rescue_trial(p_redemption_id uuid, p_subscription_id text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.rescue_redemptions
  set subscription_id = p_subscription_id
  where id = p_redemption_id and status = 'approved' and subscription_id is null;
$$;
revoke all on function public.billing_link_rescue_trial(uuid, text) from public, anon, authenticated;
grant execute on function public.billing_link_rescue_trial(uuid, text) to service_role;

-- ── 4) A Stripe subscription → its entitlement row ───────────────────────
-- As before (1.14, 1.15), plus: paused and unpaid statuses; has_payment_method
-- and trial_end; and the founding price only for an open claim, at most 50
-- accounts, when a founding row is first written. A paused founding
-- membership keeps the price (it can resume); only canceled forfeits it.
drop function if exists public.billing_record_stripe_subscription(uuid, text, text, text, text, text, timestamptz, boolean, boolean);

create or replace function public.billing_record_stripe_subscription(
  p_user_id              uuid,
  p_customer_id          text,
  p_subscription_id      text,
  p_plan                 text,
  p_status               text,
  p_product_id           text,
  p_current_period_end   timestamptz,
  p_cancel_at_period_end boolean,
  p_will_renew           boolean,
  p_has_payment_method   boolean default null,
  p_trial_end            timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id     uuid;
  v_claim  uuid;
  v_owner  uuid;
  v_exists boolean;
begin
  if p_user_id is null or coalesce(p_customer_id, '') = '' or coalesce(p_subscription_id, '') = '' then
    raise exception 'billing: user, customer and subscription are required';
  end if;
  if p_plan is null or p_plan not in ('founding', 'monthly', 'annual', 'crew_monthly', 'crew_annual') then
    raise exception 'billing: unknown plan %', p_plan;
  end if;
  if p_status is null or p_status not in ('active', 'trialing', 'past_due', 'canceled', 'paused', 'unpaid') then
    raise exception 'billing: unknown status %', p_status;
  end if;

  select user_id into v_owner from public.billing_customers where stripe_customer_id = p_customer_id;
  if v_owner is null then
    insert into public.billing_customers (user_id, stripe_customer_id) values (p_user_id, p_customer_id);
  elsif v_owner <> p_user_id then
    raise exception 'billing: customer belongs to another account';
  end if;

  select user_id into v_owner from public.entitlements
  where source = 'stripe' and external_ref = p_subscription_id;
  v_exists := v_owner is not null;
  if v_exists and v_owner <> p_user_id then
    raise exception 'billing: subscription belongs to another account';
  end if;

  if p_plan = 'founding' then
    select id into v_claim from public.founding_claims where user_id = p_user_id;
    if v_claim is null then
      raise exception 'billing: founding price without a founding claim';
    end if;
    if not exists (select 1 from public.entitlements where source = 'stripe' and external_ref = p_subscription_id and plan = 'founding') then
      if not private.billing_founding_price_open(p_user_id) then
        raise exception 'billing: founding price no longer open for this account';
      end if;
      if (select count(distinct e.user_id) from public.entitlements e
          where e.source = 'stripe' and e.plan = 'founding' and e.status <> 'canceled' and e.user_id <> p_user_id) >= 50 then
        raise exception 'billing: all 50 founding prices are taken';
      end if;
    end if;
  end if;

  insert into public.entitlements as e
    (user_id, plan, status, source, external_ref, current_period_end, product_id,
     cancel_at_period_end, will_renew, starts_at, giving_rate, has_payment_method, trial_end)
  values
    (p_user_id, p_plan, p_status, 'stripe', p_subscription_id, p_current_period_end, p_product_id,
     coalesce(p_cancel_at_period_end, false), p_will_renew, now(), private.membership_giving_rate(p_plan),
     p_has_payment_method, p_trial_end)
  on conflict (source, external_ref) where external_ref is not null do update set
    plan                 = excluded.plan,
    status               = excluded.status,
    current_period_end   = excluded.current_period_end,
    product_id           = excluded.product_id,
    cancel_at_period_end = excluded.cancel_at_period_end,
    will_renew           = excluded.will_renew,
    giving_rate          = excluded.giving_rate,
    has_payment_method   = excluded.has_payment_method,
    trial_end            = excluded.trial_end
  returning e.id into v_id;

  if p_plan = 'founding' and p_status = 'canceled' then
    update public.founding_claims set forfeited_at = coalesce(forfeited_at, now()) where id = v_claim;
  end if;

  return v_id;
end;
$$;
revoke all on function public.billing_record_stripe_subscription(uuid, text, text, text, text, text, timestamptz, boolean, boolean, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.billing_record_stripe_subscription(uuid, text, text, text, text, text, timestamptz, boolean, boolean, boolean, timestamptz) to service_role;

-- ── 5) Retire the deferred-billing rows ───────────────────────────────────
-- Founding claims reserve the price; they no longer create a row.
drop trigger if exists founding_claims_grant on public.founding_claims;
drop function if exists private.founding_claims_grant_trigger();
drop function if exists private.grant_founding(uuid);

-- The undated founding rows a claim made (production has one). They never
-- granted anything (starts_at is null); a dated one, if any existed, is left.
delete from public.entitlements
where source = 'founding' and starts_at is null and external_ref is null;

-- Nothing writes free-season, founding or rescue rows any more.
create or replace function private.entitlements_refuse_retired_sources()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.source in ('free_season', 'founding', 'rescue') then
    raise exception 'billing: % rows are retired; Flock access comes from Stripe (20261130150000)', new.source
      using errcode = '55000';
  end if;
  return new;
end;
$$;
revoke all on function private.entitlements_refuse_retired_sources() from public, anon, authenticated;

drop trigger if exists entitlements_refuse_retired_sources on public.entitlements;
create trigger entitlements_refuse_retired_sources
  before insert on public.entitlements
  for each row execute function private.entitlements_refuse_retired_sources();

-- Joining: the agreement, then the app starts the Stripe trial. Same
-- signature as before. Results: 'member' (they can use the Flock now: a trial,
-- a paid plan, a gift or a comp) or 'trial_needed'. Refused: signed out or the
-- door closed (42501), no current agreement ('agree_first', 42501).
create or replace function private.join_flock()
returns table (result text, starts_at timestamptz, ends_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  e      public.entitlements;
begin
  if v_user is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not coalesce(public.flock_enabled(), false) then
    raise exception 'the Flock isn''t open to you yet' using errcode = '42501';
  end if;
  if not private.flock_agreed(v_user) then
    raise exception 'agree_first' using errcode = '42501';
  end if;
  select * into e from public.entitlements x
  where x.user_id = v_user and x.plan <> 'app_premium'
    and private.entitlement_grants_now(x.starts_at, x.status, x.current_period_end)
  order by x.current_period_end desc nulls first limit 1;
  if e.id is not null then
    return query select 'member'::text, e.starts_at, e.current_period_end; return;
  end if;
  return query select 'trial_needed'::text, null::timestamptz, null::timestamptz;
end;
$$;
revoke all on function private.join_flock() from public, anon;
grant execute on function private.join_flock() to authenticated, service_role;

-- Rescue approval records the decision; the trial is started by the app.
create or replace function private.admin_rescue_review(p_id uuid, p_decision text)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  r public.rescue_redemptions;
begin
  perform private.assert_flock_admin();
  if coalesce(p_decision, '') not in ('approve', 'decline') then
    raise exception 'approve or decline' using errcode = '22023';
  end if;
  select * into r from public.rescue_redemptions x where x.id = p_id for update;
  if r.id is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if r.status <> 'pending' then
    raise exception 'already_reviewed' using errcode = 'P0001';
  end if;
  if p_decision = 'decline' then
    update public.rescue_redemptions x set status = 'declined', reviewed_by = auth.uid(), reviewed_at = now() where x.id = r.id;
    return;
  end if;
  if private.rescue_has_founding(r.user_id) then
    raise exception 'founder' using errcode = 'P0001';
  end if;
  update public.rescue_redemptions x
  set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now()
  where x.id = r.id;
end;
$$;

-- The adopter's status: dates come from the trial their approval started.
create or replace function private.flock_rescue_status()
returns table (redemption_id uuid, status text, partner_name text, bird_name text, species text,
               adopted_on date, created_at timestamptz, starts_at timestamptz, ends_at timestamptz,
               seen boolean, has_founding boolean)
language plpgsql stable security definer set search_path = ''
as $$
declare v_user uuid := private.assert_rescue_open();
begin
  return query
    select r.id, r.status, p.name, r.bird_name, r.species, r.adopted_on, r.created_at,
           e.starts_at, coalesce(e.trial_end, e.current_period_end), r.seen_at is not null, private.rescue_has_founding(v_user)
    from public.rescue_redemptions r
    join public.rescue_partners p on p.id = r.partner_id
    left join public.entitlements e on e.source = 'stripe' and e.external_ref = r.subscription_id
    where r.user_id = v_user
    order by (r.status <> 'declined') desc, r.created_at desc
    limit 1;
  if not found then
    return query select null::uuid, null::text, null::text, null::text, null::text, null::date,
                        null::timestamptz, null::timestamptz, null::timestamptz, false, private.rescue_has_founding(v_user);
  end if;
end;
$$;

-- ── 6) Billing data: the member and admins only ───────────────────────────
-- entitlements already lets a member read only their own rows. Admins read
-- everyone's through the admin functions, not a table policy: three app reads
-- (flockAnalytics, flockData, redeem) select without a user filter and rely on
-- RLS to return just the caller's rows.

grant select on public.billing_customers to authenticated;
drop policy if exists "billing customers own or admin read" on public.billing_customers;
create policy "billing customers own or admin read" on public.billing_customers
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin((select auth.uid())));

grant select on public.billing_events to authenticated;
drop policy if exists "billing events admin read" on public.billing_events;
create policy "billing events admin read" on public.billing_events
  for select to authenticated using (private.is_admin((select auth.uid())));

-- ── 7) Trial reminders (30 and 7 days before a trial ends, no card) ───────
-- One row per reminder sent, so a reminder goes once per trial end. Written
-- by the reminder hook (service role); the member reads their own.
create table if not exists public.billing_trial_reminders (
  id              bigint generated always as identity primary key,
  user_id         uuid not null references auth.users (id) on delete cascade,
  subscription_id text not null,
  kind            text not null check (kind in ('30_day', '7_day')),
  trial_end       timestamptz not null,
  emailed         boolean not null default false,
  created_at      timestamptz not null default now(),
  unique (subscription_id, kind, trial_end)
);
alter table public.billing_trial_reminders enable row level security;
revoke all on public.billing_trial_reminders from anon, authenticated;
grant select on public.billing_trial_reminders to authenticated;
grant select, insert, update, delete on public.billing_trial_reminders to service_role;
drop policy if exists "trial reminders own or admin read" on public.billing_trial_reminders;
create policy "trial reminders own or admin read" on public.billing_trial_reminders
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin((select auth.uid())));

-- Trials ending within 31 days with no card: the hook decides which reminder
-- each is due (src/lib/billingTrials.ts, reminderDue) and records it.
create or replace function public.billing_trials_ending(p_within_days integer default 31)
returns table (user_id uuid, subscription_id text, plan text, trial_start timestamptz, trial_end timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select e.user_id, e.external_ref, e.plan, e.starts_at, e.trial_end
  from public.entitlements e
  where e.source = 'stripe' and e.status = 'trialing'
    and coalesce(e.has_payment_method, false) = false
    and e.trial_end > now()
    and e.trial_end <= now() + make_interval(days => greatest(1, least(coalesce(p_within_days, 31), 60)));
$$;
revoke all on function public.billing_trials_ending(integer) from public, anon, authenticated;
grant execute on function public.billing_trials_ending(integer) to service_role;

-- ── 8) Failed founding payments: one alert per invoice ────────────────────
create table if not exists public.billing_founding_alerts (
  invoice_id      text primary key,
  user_id         uuid references auth.users (id) on delete set null,
  subscription_id text,
  created_at      timestamptz not null default now(),
  emailed_at      timestamptz
);
alter table public.billing_founding_alerts enable row level security;
revoke all on public.billing_founding_alerts from anon, authenticated;
grant select on public.billing_founding_alerts to authenticated;
grant select, insert, update, delete on public.billing_founding_alerts to service_role;
drop policy if exists "founding alerts admin read" on public.billing_founding_alerts;
create policy "founding alerts admin read" on public.billing_founding_alerts
  for select to authenticated using (private.is_admin((select auth.uid())));

-- ── 9) The daily reminder job, 14:20 UTC (production only) ────────────────
-- The hook does nothing while BILLING_ENABLED is off.
do $$
begin
  if to_regclass('cron.job') is null then
    raise notice 'pg_cron not installed; billing-trial-reminders-daily not scheduled';
    return;
  end if;
  if not exists (select 1 from cron.job where jobname = 'onboarding-emails-daily') then
    raise notice 'not production; billing-trial-reminders-daily not scheduled';
    return;
  end if;
  if not exists (select 1 from cron.job where jobname = 'billing-trial-reminders-daily') then
    perform cron.schedule(
      'billing-trial-reminders-daily',
      '20 14 * * *',
      $cmd$select private.call_cron_hook('/api/public/hooks/trial-reminders', '{}'::jsonb)$cmd$);
  end if;
end;
$$;
