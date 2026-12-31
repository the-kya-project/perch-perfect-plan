-- Gifts never overlap time someone already has (Brittany, Dec 28, 2026).
--
-- Before: a gift started when the free season ended, whatever the person's own
-- trial or membership was doing, so the two could run at the same time and part
-- of the gift was lost. And a paying member's card was still charged during it.
--
-- Now a gift starts on the day it's redeemed, or later:
--   * on opening day, if the Flock isn't open yet;
--   * when their own free trial, or the time they've paid for, ends;
--   * after an earlier gift.
-- It waits, with no dates yet, while something we can't pause still renews: an
-- Apple or Google membership, a payment Stripe is retrying, or a free membership
-- with no end (a chapter lead). It's placed the moment that ends.
-- A gift that has started never moves. The free season's end no longer matters.
--
-- A website member isn't charged during a gift: the server moves their next
-- Stripe charge to the day the gift ends (src/lib/freeTime.ts). The table here
-- remembers when their own time was due to end. The same job adds a rescue
-- adopter's free months when they'd joined before their code was approved.
--
-- One new table, new functions, one new trigger on entitlements, and new versions
-- of two Flock functions (place_grant, billing_trial_context). The only rows it can change are gifts that
-- haven't started, which take the new rule.

-- ── Website memberships whose next charge a gift has moved ───────────────────
create table if not exists public.billing_gift_holds (
  subscription_id text primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  -- When their own trial or paid time would have ended.
  own_end     timestamptz not null,
  -- The day the next charge was moved to.
  extended_to timestamptz not null,
  -- Rescue months added on top, after the gift.
  added       interval not null default interval '0',
  -- When the free trial they were given at first ended, kept because moving the
  -- charge overwrites it in Stripe. Null: they never had one.
  own_trial_end timestamptz,
  -- The last time Brittany was told a move had failed (at most once a day).
  alerted_at  timestamptz,
  updated_at  timestamptz not null default now()
);
alter table public.billing_gift_holds enable row level security;
revoke all on public.billing_gift_holds from public, anon, authenticated;
grant select, insert, update, delete on public.billing_gift_holds to service_role;
create index if not exists billing_gift_holds_user_idx on public.billing_gift_holds (user_id);
comment on table public.billing_gift_holds is
  'Website memberships whose next Stripe charge was moved past a gift. Server only.';

-- The hold still in force for a membership row, if any. Once Stripe has charged
-- again, the period runs past extended_to and the hold no longer counts.
create or replace function private.gift_hold(p_subscription_id text, p_period_end timestamptz)
returns public.billing_gift_holds
language sql stable security definer set search_path = ''
as $$
  select h from public.billing_gift_holds h
  where h.subscription_id = p_subscription_id and p_period_end <= h.extended_to + interval '1 minute';
$$;

-- When someone's own time ends (null: they have none), and whether a gift has
-- to wait because we can't tell yet.
create or replace function private.own_time(p_user_id uuid, out waits boolean, out until timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare
  o      public.entitlements;
  h      public.billing_gift_holds;
  ending boolean;
begin
  waits := false;
  for o in
    select e.* from public.entitlements e
    where e.user_id = p_user_id and e.source not in ('gift', 'free_season') and e.plan <> 'app_premium'
      and e.starts_at is not null
  loop
    ending := o.cancel_at_period_end is true or o.will_renew is false;
    if o.status = 'canceled' then
      if o.current_period_end > now() then until := greatest(until, o.current_period_end); end if;
    elsif o.status = 'past_due' then
      waits := true;
    elsif o.status in ('trialing', 'active') then
      h := null;
      if o.source = 'stripe' then h := private.gift_hold(o.external_ref, o.current_period_end); end if;
      if h.subscription_id is not null then
        until := greatest(until, h.own_end);
      elsif o.source in ('apple', 'google') and not ending then
        waits := true;
      elsif o.current_period_end is null then
        waits := true;
      elsif o.current_period_end > now() then
        until := greatest(until, o.current_period_end);
      elsif o.source = 'stripe' and not ending then
        -- Just renewed, and Stripe hasn't told us the new period yet.
        waits := true;
      end if;
    end if;
    -- Paused and unpaid memberships give no access, so nothing to wait for.
  end loop;
end;
$$;

-- Dates for one gift that hasn't started. One that has been waiting starts when
-- the wait ends, never back on the day it was redeemed.
create or replace function private.place_gift(p_entitlement_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  e       public.entitlements;
  g       public.gift_purchases;
  v_opens timestamptz := private.flock_opens_at();
  v_own   record;
  v_first record;
  v_start timestamptz;
  v_end   timestamptz;
  v_len   interval;
begin
  select * into e from public.entitlements where id = p_entitlement_id for update;
  if e.id is null or e.source <> 'gift' or e.status = 'canceled' or e.plan = 'app_premium' then return; end if;
  if e.starts_at is not null and e.starts_at <= now() then return; end if;
  select * into g from public.gift_purchases where id = e.gift_purchase_id;
  if g.id is null or not private.gift_grants_membership(g.status) then return; end if;
  v_len := case g.plan when 'flock_half_year' then interval '6 months' else interval '1 year' end;

  select * into v_own from private.own_time(e.user_id);
  -- Gifts redeemed earlier go first.
  select max(o.current_period_end) as until, coalesce(bool_or(o.starts_at is null), false) as waits into v_first
  from public.entitlements o
  join public.gift_purchases og on og.id = o.gift_purchase_id
  where o.user_id = e.user_id and o.id <> e.id and o.source = 'gift' and o.status <> 'canceled' and o.plan <> 'app_premium'
    and private.grant_order('gift', og.redeemed_at, o.id) < private.grant_order('gift', g.redeemed_at, e.id);

  if v_opens is not null and not v_own.waits and not v_first.waits then
    v_start := greatest(g.redeemed_at, v_opens, v_own.until, v_first.until,
                        case when e.created_at < now() then now() end);
    -- Counted on the Flock's calendar (Eastern), so a daylight-saving change
    -- doesn't move the end by an hour.
    v_end := ((v_start at time zone 'America/New_York') + v_len) at time zone 'America/New_York';
  end if;

  update public.entitlements
  set starts_at = v_start, current_period_end = v_end, status = 'active'
  where id = e.id and (starts_at, current_period_end, status) is distinct from (v_start, v_end, 'active');
end;
$$;

-- place_grant keeps its founding half (retired, kept for old rows) and hands
-- gifts to place_gift.
create or replace function private.place_grant(p_entitlement_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  e       public.entitlements;
  v_opens timestamptz := private.flock_opens_at();
  v_free  timestamptz;
begin
  select * into e from public.entitlements where id = p_entitlement_id for update;
  if e.id is null or e.status = 'canceled' then return; end if;
  if e.source = 'gift' then perform private.place_gift(e.id); return; end if;
  if e.source <> 'founding' or (e.starts_at is not null and e.starts_at <= now()) then return; end if;
  -- No opening day yet: no dates. Otherwise free until the free season ends.
  v_free := case when v_opens is null then null else private.free_season_ends_at() end;
  update public.entitlements
  set starts_at = v_opens, free_until = v_free, current_period_end = v_free, status = 'trialing'
  where id = e.id;
end;
$$;

-- One person's gifts that haven't started, oldest first.
create or replace function private.place_gifts(p_user_id uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare r record; n integer := 0;
begin
  for r in
    select e.id from public.entitlements e
    join public.gift_purchases g on g.id = e.gift_purchase_id
    where e.user_id = p_user_id and e.source = 'gift' and e.status <> 'canceled' and e.plan <> 'app_premium'
      and (e.starts_at is null or e.starts_at > now())
    order by private.grant_order('gift', g.redeemed_at, e.id)
  loop
    perform private.place_gift(r.id);
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- A trial or membership that starts, renews, is canceled or ends moves that
-- person's gifts that haven't started.
create or replace function private.entitlements_place_gifts()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare r public.entitlements := case when tg_op = 'DELETE' then old else new end;
begin
  if r.source <> 'gift' then perform private.place_gifts(r.user_id); end if;
  return null;
end;
$$;
drop trigger if exists entitlements_place_gifts on public.entitlements;
create trigger entitlements_place_gifts
  after insert or update or delete on public.entitlements
  for each row execute function private.entitlements_place_gifts();

-- A free trial started during a gift is counted from the day that gift ends. Only
-- gifts already running count: a later one goes after the trial. (The rest of this
-- function is unchanged.)
create or replace function private.billing_trial_context(p_user_id uuid)
returns table (founding_price_open boolean, founding_taken integer, rescue_redemption_id uuid, rescue_months integer, covered_until timestamptz)
language sql stable security definer set search_path = ''
as $$
  select
    private.billing_founding_price_open(p_user_id),
    (select count(distinct e.user_id)::integer from public.entitlements e
      where e.source = 'stripe' and e.plan = 'founding' and e.status <> 'canceled'),
    r.id,
    p.trial_months,
    (select max(e.current_period_end) from public.entitlements e
      where e.user_id = p_user_id and e.source in ('gift', 'manual', 'chapter_lead')
        and e.plan <> 'app_premium' and (e.source <> 'gift' or e.starts_at <= now())
        and private.entitlement_grants_now(least(e.starts_at, now()), e.status, e.current_period_end))
  from (select 1) one
  left join lateral (
    select x.id, x.partner_id from public.rescue_redemptions x
    where x.user_id = p_user_id and x.status = 'approved' and x.subscription_id is null
    order by x.reviewed_at desc limit 1
  ) r on true
  left join public.rescue_partners p on p.id = r.partner_id;
$$;

-- ── What the server has to do in Stripe ──────────────────────────────────────
-- Website memberships whose next charge has to move: later, past a gift, or back
-- when a gift was refunded (never sooner than 8 days away, so the "before we
-- charge you" email still goes out first). Stripe holds a charge for two years at
-- most, so a longer wait is moved on again as time passes.
create or replace function public.billing_gift_holds_due(p_user_id uuid default null)
returns table (user_id uuid, subscription_id text, own_end timestamptz, period_end timestamptz, move_to timestamptz, added interval, kind text)
language sql stable security definer set search_path = ''
as $$
  with s as (
    select e.user_id, e.external_ref, e.current_period_end as cpe, (h).subscription_id as held, (h).own_end as held_end,
           coalesce((h).added, interval '0') as added,
           (select max(g.current_period_end) from public.entitlements g
             where g.user_id = e.user_id and g.source = 'gift' and g.status <> 'canceled' and g.plan <> 'app_premium'
               and g.starts_at is not null and g.current_period_end > now()) as gift_end
    from public.entitlements e
    cross join lateral private.gift_hold(e.external_ref, e.current_period_end) h
    where e.source = 'stripe' and e.status in ('trialing', 'active')
      and e.cancel_at_period_end is not true and e.will_renew is distinct from false
      and e.current_period_end > now()
      and (p_user_id is null or e.user_id = p_user_id)
  ), t as (
    select s.*, case
      when gift_end is not null and gift_end + added > cpe + interval '1 minute' then least(gift_end + added, now() + interval '725 days')
      when held is not null and greatest(gift_end, held_end) + added < cpe - interval '1 minute'
        then greatest(greatest(gift_end, held_end) + added, now() + interval '8 days')
    end as target
    from s
  )
  select t.user_id, t.external_ref,
         -- No gift left: from here on, the moved day is their own.
         case when t.gift_end is null then t.target else coalesce(t.held_end, t.cpe) end, t.cpe, t.target, t.added,
         case when t.target > t.cpe then 'later' else 'back' end
  from t
  where (t.target > t.cpe + interval '1 minute' and (t.gift_end + t.added <= t.target or t.target > t.cpe + interval '30 days'))
     or t.target < t.cpe - interval '1 minute';
$$;

create or replace function public.billing_gift_hold_save(p_user_id uuid, p_subscription_id text, p_own_end timestamptz, p_extended_to timestamptz, p_added interval default interval '0')
returns void
language sql security definer set search_path = ''
as $$
  insert into public.billing_gift_holds as h (subscription_id, user_id, own_end, extended_to, added, own_trial_end)
  values (p_subscription_id, p_user_id, p_own_end, p_extended_to, p_added,
          (select coalesce((private.gift_hold(e.external_ref, e.current_period_end)).own_trial_end,
                           case when (private.gift_hold(e.external_ref, e.current_period_end)).subscription_id is null then e.trial_end end)
             from public.entitlements e where e.source = 'stripe' and e.external_ref = p_subscription_id))
  on conflict (subscription_id) do update set own_end = excluded.own_end, extended_to = excluded.extended_to, added = excluded.added,
    own_trial_end = excluded.own_trial_end, updated_at = now()
  where h.user_id = excluded.user_id;
$$;

-- Adopters approved after they'd already joined on the website: how much of the
-- rescue's free time they haven't had. (Someone who joins after approval gets it
-- at the start, as before.)
create or replace function public.billing_rescue_time_due(p_user_id uuid default null)
returns table (user_id uuid, redemption_id uuid, subscription_id text, period_end timestamptz, move_to timestamptz, own_end timestamptz, added interval)
language sql stable security definer set search_path = ''
as $$
  select e.user_id, r.id, e.external_ref, e.current_period_end,
         e.current_period_end + greatest(o.owed, interval '0'),
         (h).own_end, greatest(o.owed, interval '0')
  from public.rescue_redemptions r
  join public.rescue_partners p on p.id = r.partner_id
  join public.entitlements e on e.user_id = r.user_id and e.source = 'stripe' and e.status in ('trialing', 'active')
    and e.cancel_at_period_end is not true and e.will_renew is distinct from false and e.current_period_end > now()
  cross join lateral private.gift_hold(e.external_ref, e.current_period_end) h
  -- The rescue's months from the day they joined, less the trial they were given.
  cross join lateral (select (e.starts_at + make_interval(months => p.trial_months))
    - coalesce(case when (h).subscription_id is null then e.trial_end else (h).own_trial_end end, e.starts_at) as owed) o
  where r.status = 'approved' and r.subscription_id is null
    and (p_user_id is null or r.user_id = p_user_id);
$$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'private' and p.proname in ('gift_hold', 'own_time', 'place_gift', 'place_gifts', 'place_grant', 'entitlements_place_gifts'))
       or (n.nspname = 'public' and p.proname in ('billing_gift_holds_due', 'billing_gift_hold_save', 'billing_rescue_time_due'))
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- ── Gifts already waiting take the new rule (none have started) ──────────────
select private.place_gifts(u.user_id) from (
  select distinct e.user_id from public.entitlements e where e.source = 'gift' and e.status <> 'canceled'
) u;

-- Every 15 minutes, as a safety net: the app also does this the moment a gift is
-- redeemed or a rescue code is approved. Production only, like the others.
do $$
begin
  if to_regclass('cron.job') is null or not exists (select 1 from cron.job where jobname = 'onboarding-emails-daily') then
    raise notice 'not production; billing-free-time-15min not scheduled';
    return;
  end if;
  if not exists (select 1 from cron.job where jobname = 'billing-free-time-15min') then
    perform cron.schedule('billing-free-time-15min', '9,24,39,54 * * * *',
      $cmd$select private.call_cron_hook('/api/public/hooks/billing-free-time', '{}'::jsonb)$cmd$);
  end if;
end;
$$;
