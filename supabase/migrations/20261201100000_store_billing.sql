-- Flock membership in the iPhone and Android apps (backlog 1.22): Apple and
-- Google in-app purchase through RevenueCat, alongside Stripe on the web.
-- Switched off with IAP_ENABLED and BILLING_ENABLED, sandbox only in code.
--
-- One membership per person: a store subscription is the same kind of
-- entitlements row the Stripe webhook writes, with source 'apple' or 'google'
-- (both already allowed by entitlements_source_check), keyed on
-- (source, external_ref = '<user id>:<product id>'), so is_flock_member()
-- and Flock access work the same whichever way someone paid. Store members
-- always have the store's payment method, so has_payment_method is true and
-- the trial reminders (billing_trials_ending: source 'stripe' only) and the
-- "Add a card" screens never reach them.
--
-- Additive only: one new service-role function. Nothing existing changes.
-- Pinned by supabase/checks/store_billing_checks.sql and npm run test:store-billing.

create or replace function public.billing_record_store_subscription(
  p_user_id              uuid,
  p_source               text,
  p_external_ref         text,
  p_plan                 text,
  p_status               text,
  p_product_id           text,
  p_current_period_end   timestamptz,
  p_cancel_at_period_end boolean,
  p_will_renew           boolean,
  p_trial_end            timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    uuid;
  v_owner uuid;
begin
  if p_user_id is null or coalesce(p_external_ref, '') = '' then
    raise exception 'store billing: user and subscription are required';
  end if;
  if p_source is null or p_source not in ('apple', 'google') then
    raise exception 'store billing: unknown store %', p_source;
  end if;
  -- The apps sell the regular Flock and Kya's Crew only; founding stays on the web.
  if p_plan is null or p_plan not in ('monthly', 'annual', 'crew_monthly', 'crew_annual') then
    raise exception 'store billing: unknown plan %', p_plan;
  end if;
  if p_status is null or p_status not in ('active', 'trialing', 'past_due', 'canceled', 'paused', 'unpaid') then
    raise exception 'store billing: unknown status %', p_status;
  end if;
  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'store billing: no such account';
  end if;
  if p_external_ref not like p_user_id::text || ':%' then
    raise exception 'store billing: subscription belongs to another account';
  end if;

  select user_id into v_owner from public.entitlements
  where source = p_source and external_ref = p_external_ref;
  if v_owner is not null and v_owner <> p_user_id then
    raise exception 'store billing: subscription belongs to another account';
  end if;

  insert into public.entitlements as e
    (user_id, plan, status, source, external_ref, current_period_end, product_id,
     cancel_at_period_end, will_renew, starts_at, giving_rate, has_payment_method, trial_end)
  values
    (p_user_id, p_plan, p_status, p_source, p_external_ref, p_current_period_end, p_product_id,
     coalesce(p_cancel_at_period_end, false), p_will_renew, now(), private.membership_giving_rate(p_plan),
     true, p_trial_end)
  on conflict (source, external_ref) where external_ref is not null do update set
    plan                 = excluded.plan,
    status               = excluded.status,
    current_period_end   = excluded.current_period_end,
    product_id           = excluded.product_id,
    cancel_at_period_end = excluded.cancel_at_period_end,
    will_renew           = excluded.will_renew,
    giving_rate          = excluded.giving_rate,
    has_payment_method   = true,
    trial_end            = excluded.trial_end
  returning e.id into v_id;
  return v_id;
end;
$$;
revoke all on function public.billing_record_store_subscription(uuid, text, text, text, text, text, timestamptz, boolean, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.billing_record_store_subscription(uuid, text, text, text, text, text, timestamptz, boolean, boolean, timestamptz) to service_role;
