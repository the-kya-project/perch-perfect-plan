-- A gift never uses up someone's own free trial (Brittany, Dec 23, 2026).
--
-- Before: a gift redeemed by someone who had never joined started that day, and
-- joining was then skipped because the gift already let them in. They never got
-- their free trial, or got less of it, depending on which they did first.
--
-- Now: until someone has joined (their first free trial or membership, on the
-- website or through a store), a gift they've redeemed is saved with no dates.
-- When they join they get their whole free trial (the regular one, a founder's,
-- a beta code's, or one with rescue months added), and the gift is placed after
-- it by the same rules as before. Someone who has already had their trial starts
-- the gift when they redeem it, as before.
--
-- One function changes: private.own_time, which only the gift code reads. No
-- table, column or row is removed. A gift that has already started never moves;
-- one that hasn't takes the new rule.

-- When someone's own time ends (null: they have none), and whether a gift has
-- to wait because we can't tell yet, or because they haven't joined.
create or replace function private.own_time(p_user_id uuid, out waits boolean, out until timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare
  o      public.entitlements;
  h      public.billing_gift_holds;
  ending boolean;
begin
  -- Their free trial is still ahead of them: the gift waits for it.
  waits := not exists (
    select 1 from public.entitlements e
    where e.user_id = p_user_id and e.source in ('stripe', 'apple', 'google') and e.plan <> 'app_premium');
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
revoke all on function private.own_time(uuid) from public, anon, authenticated;
grant execute on function private.own_time(uuid) to service_role;

-- Gifts that haven't started take the new rule.
select private.place_gifts(u.user_id) from (
  select distinct e.user_id from public.entitlements e where e.source = 'gift' and e.status <> 'canceled'
) u;
