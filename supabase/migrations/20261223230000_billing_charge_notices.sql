-- Emails before a charge (Brittany, Dec 23, 2026): a yearly renewal 30 days
-- ahead, and a trial with a card saved 7 days ahead. Rules:
-- src/lib/billingNotices.ts, run by the existing daily hook
-- /api/public/hooks/trial-reminders (no new job). New table and functions
-- only; nothing existing changes, and nothing calls them while billing is off.

-- One row per subscription, kind and charge date, so each email goes once.
-- outcome is null while one is being sent.
create table if not exists public.billing_charge_notices (
  id              bigint generated always as identity primary key,
  user_id         uuid not null references auth.users (id) on delete cascade,
  subscription_id text not null,
  kind            text not null check (kind in ('yearly_renewal', 'trial_card')),
  charge_on       timestamptz not null,
  outcome         text check (outcome in ('sent', 'alerted')),
  claimed_at      timestamptz not null default now(),
  done_at         timestamptz,
  unique (subscription_id, kind, charge_on)
);
create index if not exists billing_charge_notices_user_idx on public.billing_charge_notices (user_id);
alter table public.billing_charge_notices enable row level security;
revoke all on public.billing_charge_notices from anon, authenticated;
grant select on public.billing_charge_notices to authenticated;
grant select, insert, update, delete on public.billing_charge_notices to service_role;
drop policy if exists "charge notices admin read" on public.billing_charge_notices;
create policy "charge notices admin read" on public.billing_charge_notices
  for select to authenticated using (private.is_admin((select auth.uid())));

-- Website (Stripe) memberships with a charge coming up that hasn't been dealt
-- with. Store, gift, rescue and comp rows have another source. Cancellations
-- are checked against Stripe, not here.
create or replace function public.billing_charges_upcoming()
returns table (user_id uuid, subscription_id text, kind text, charge_on timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select u.user_id, u.subscription_id, u.kind, u.charge_on
  from (
    select e.user_id, e.external_ref as subscription_id, 'yearly_renewal'::text as kind, e.current_period_end as charge_on
    from public.entitlements e
    where e.source = 'stripe' and e.status = 'active' and e.plan in ('annual', 'crew_annual')
      and e.current_period_end > now() and e.current_period_end <= now() + interval '32 days'
    union all
    select e.user_id, e.external_ref, 'trial_card'::text, e.trial_end
    from public.entitlements e
    where e.source = 'stripe' and e.status = 'trialing' and e.has_payment_method
      and e.trial_end > now() and e.trial_end <= now() + interval '9 days'
  ) u
  where not exists (
    select 1 from public.billing_charge_notices n
    where n.subscription_id = u.subscription_id and n.kind = u.kind and n.charge_on = u.charge_on and n.outcome is not null
  );
$$;
revoke all on function public.billing_charges_upcoming() from public, anon, authenticated;
grant execute on function public.billing_charges_upcoming() to service_role;

-- Reserves one. False when it's done, or another run is on it. A run that
-- died partway holds it for an hour at most, so it's never lost.
create or replace function public.billing_claim_charge_notice(
  p_user_id uuid, p_subscription_id text, p_kind text, p_charge_on timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
begin
  insert into public.billing_charge_notices as n (user_id, subscription_id, kind, charge_on)
  values (p_user_id, p_subscription_id, p_kind, p_charge_on)
  on conflict (subscription_id, kind, charge_on) do update set claimed_at = now()
    where n.outcome is null and n.claimed_at < now() - interval '1 hour'
  returning n.id into v_id;
  return v_id is not null;
end;
$$;
revoke all on function public.billing_claim_charge_notice(uuid, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.billing_claim_charge_notice(uuid, text, text, timestamptz) to service_role;
