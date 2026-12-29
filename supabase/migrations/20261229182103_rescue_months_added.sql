-- An approved rescue adoption adds the partner's months to the free trial
-- (Brittany, Dec 29, 2026).
--
-- Before: the months were counted from the day someone joined, less the trial
-- they'd been given, so six months on a six-month trial added nothing.
--
-- Now:
--   * joining with an approved adoption: the regular trial plus the partner's
--     months (trialEndFor in src/lib/billingTrials.ts); someone who has been a
--     member before gets the partner's months only;
--   * already a website member, on a trial or paying: the months go after the
--     day their next charge is due, gifts included, with nothing charged;
--   * a membership that's set to end, or a payment being retried, waits;
--   * a founder can't use a code, even one approved before they claimed.
-- Each approved adoption is counted once: it's tied to one subscription, and
-- the subscription itself carries the adoption's id (src/lib/freeTime.ts).
--
-- Also: admins see the adopter's email, to check the adoption with the rescue.
--
-- One new column and new versions of Flock functions. No stored date moves here,
-- and adoptions already tied to a subscription aren't touched.

alter table public.rescue_redemptions add column if not exists added_to text check (added_to in ('trial', 'membership'));
comment on column public.rescue_redemptions.added_to is
  'What the months were added to when it was approved: their free trial, or a membership they pay for or had before. Null: approved before Dec 29, 2026.';

-- Someone new, or still on their first trial: the free trial. Anyone who pays
-- now or has been a member before: their membership.
create or replace function private.rescue_adds_to(p_user_id uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select case when exists (
    select 1 from public.entitlements e
    where e.user_id = p_user_id and e.source in ('stripe', 'apple', 'google')
      and not (e.source = 'stripe' and e.status = 'trialing' and e.current_period_end > now()
               -- A paying member whose charge a gift moved looks like a trial too.
               and not exists (select 1 from public.billing_gift_holds h
                               where h.subscription_id = e.external_ref and h.own_trial_end is distinct from h.own_end))
  ) then 'membership' else 'trial' end;
$$;
revoke all on function private.rescue_adds_to(uuid) from public, anon, authenticated;
grant execute on function private.rescue_adds_to(uuid) to service_role;

-- As before, but a founder's adoption is never offered.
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
      and not private.rescue_has_founding(p_user_id)
    order by x.reviewed_at desc limit 1
  ) r on true
  left join public.rescue_partners p on p.id = r.partner_id;
$$;

-- Website members whose approved months haven't been added yet: the whole of
-- them, after the day their next charge is due. Stripe holds a charge for two
-- years at most. When a gift already moved the charge, it goes as far as it can
-- and billing_gift_holds_due takes it the rest of the way; otherwise the months
-- wait until all of them fit, so none are lost.
create or replace function public.billing_rescue_time_due(p_user_id uuid default null)
returns table (user_id uuid, redemption_id uuid, subscription_id text, period_end timestamptz, move_to timestamptz, own_end timestamptz, added interval)
language sql stable security definer set search_path = ''
as $$
  select e.user_id, r.id, e.external_ref, e.current_period_end,
         least(e.current_period_end + m.months, greatest(e.current_period_end, now() + interval '725 days')),
         (h).own_end, m.months
  from public.rescue_redemptions r
  join public.rescue_partners p on p.id = r.partner_id
  join public.entitlements e on e.user_id = r.user_id and e.source = 'stripe' and e.status in ('trialing', 'active')
    and e.cancel_at_period_end is not true and e.will_renew is distinct from false and e.current_period_end > now()
  cross join lateral private.gift_hold(e.external_ref, e.current_period_end) h
  cross join lateral (select make_interval(months => p.trial_months) as months) m
  where r.status = 'approved' and r.subscription_id is null
    and not private.rescue_has_founding(r.user_id)
    and ((h).subscription_id is not null or e.current_period_end + m.months <= now() + interval '725 days')
    and (p_user_id is null or r.user_id = p_user_id);
$$;

-- As before, and it notes what the months are added to.
create or replace function private.admin_rescue_review(p_id uuid, p_decision text)
returns void
language plpgsql security definer set search_path = ''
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
  if private.flock_check_door(r.user_id) is not null then
    raise exception 'flock_removed' using errcode = 'P0001';
  end if;
  if private.rescue_has_founding(r.user_id) then
    raise exception 'founder' using errcode = 'P0001';
  end if;
  update public.rescue_redemptions x
  set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(), added_to = private.rescue_adds_to(r.user_id)
  where x.id = r.id;
end;
$$;

-- Two reads with new columns at the end, so they're dropped and made again.
drop function if exists public.flock_rescue_status();
drop function if exists private.flock_rescue_status();
create function private.flock_rescue_status()
returns table (redemption_id uuid, status text, partner_name text, bird_name text, species text, adopted_on date, created_at timestamptz,
               starts_at timestamptz, ends_at timestamptz, seen boolean, has_founding boolean, months integer, added_to text)
language plpgsql stable security definer set search_path = ''
as $$
declare v_user uuid := private.assert_rescue_open();
begin
  return query
    select r.id, r.status, p.name, r.bird_name, r.species, r.adopted_on, r.created_at,
           e.starts_at, coalesce(e.trial_end, e.current_period_end), r.seen_at is not null, private.rescue_has_founding(v_user),
           p.trial_months, case when r.status = 'approved' then coalesce(r.added_to, 'trial') else private.rescue_adds_to(v_user) end
    from public.rescue_redemptions r
    join public.rescue_partners p on p.id = r.partner_id
    left join public.entitlements e on e.source = 'stripe' and e.external_ref = r.subscription_id
    where r.user_id = v_user
    order by (r.status <> 'declined') desc, r.created_at desc
    limit 1;
  if not found then
    return query select null::uuid, null::text, null::text, null::text, null::text, null::date,
                        null::timestamptz, null::timestamptz, null::timestamptz, false, private.rescue_has_founding(v_user), null::integer, null::text;
  end if;
end;
$$;
create function public.flock_rescue_status()
returns table (redemption_id uuid, status text, partner_name text, bird_name text, species text, adopted_on date, created_at timestamptz,
               starts_at timestamptz, ends_at timestamptz, seen boolean, has_founding boolean, months integer, added_to text)
language sql stable security invoker set search_path = ''
as $$ select * from private.flock_rescue_status(); $$;

drop function if exists public.admin_rescue_redemptions(text);
drop function if exists private.admin_rescue_redemptions(text);
create function private.admin_rescue_redemptions(p_status text)
returns table (redemption_id uuid, partner_id uuid, partner_name text, bird_name text, species text, adopted_on date, account_name text,
               status text, created_at timestamptz, reviewed_at timestamptz, has_founding boolean, account_email text, months integer, added_to text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_flock_admin();
  if coalesce(p_status, '') not in ('pending', 'approved', 'declined') then
    raise exception 'pending, approved or declined' using errcode = '22023';
  end if;
  return query
    select r.id, p.id, p.name, r.bird_name, r.species, r.adopted_on,
           coalesce(nullif(btrim(pr.full_name), ''), nullif(btrim(pr.first_name), '')),
           r.status, r.created_at, r.reviewed_at, private.rescue_has_founding(r.user_id),
           u.email::text, p.trial_months, case when r.status = 'approved' then coalesce(r.added_to, 'trial') else private.rescue_adds_to(r.user_id) end
    from public.rescue_redemptions r
    join public.rescue_partners p on p.id = r.partner_id
    join auth.users u on u.id = r.user_id
    left join public.profiles pr on pr.id = r.user_id
    where r.status = p_status
    order by case when p_status = 'pending' then r.created_at end asc,
             r.reviewed_at desc nulls last, r.created_at desc
    limit 200;
end;
$$;
create function public.admin_rescue_redemptions(p_status text default 'pending')
returns table (redemption_id uuid, partner_id uuid, partner_name text, bird_name text, species text, adopted_on date, account_name text,
               status text, created_at timestamptz, reviewed_at timestamptz, has_founding boolean, account_email text, months integer, added_to text)
language sql stable security invoker set search_path = ''
as $$ select * from private.admin_rescue_redemptions(p_status); $$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('private', 'public') and p.proname in ('flock_rescue_status', 'admin_rescue_redemptions')
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;
