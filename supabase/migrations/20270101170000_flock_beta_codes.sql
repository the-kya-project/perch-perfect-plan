-- Beta invite codes, website only (Brittany, Jan 1, 2027).
--
-- A code makes someone's free trial 12 months from the day they join, in place
-- of the regular one (never added to it). Rescue months and gifts still go on
-- top, and founders keep their price. Flock plans only, not Kya's Crew.
--
--   * saved:   typed in or opened from a link. Not counted.
--   * holding: their membership is being created in Stripe right now. Counted
--              for up to an hour, so two people can't both take the last spot.
--   * used:    they've joined with it. Counted for good, even if the account is
--              deleted later (the row stays, with nobody on it).
-- Someone already on their first free trial uses it at once: the server then
-- moves their first charge to 12 months after the day they joined
-- (billing_beta_time_due, src/lib/freeTime.ts).
--
-- New tables and functions, and one new trigger on entitlements that only ever
-- writes to the new table. The real codes are made in /admin/codes, never here.

create table if not exists public.beta_codes (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[A-Z0-9]{4,30}$'),
  use_limit   integer check (use_limit between 1 and 100000),
  -- The last day it works, through 11:59 pm Eastern. Null: no last day.
  last_day    date,
  paused      boolean not null default false,
  free_months integer not null default 12 check (free_months between 1 and 23),
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.beta_code_uses (
  id              uuid primary key default gen_random_uuid(),
  code_id         uuid not null references public.beta_codes(id) on delete restrict,
  user_id         uuid unique references auth.users(id) on delete set null,
  status          text not null default 'saved' check (status in ('saved', 'holding', 'used')),
  held_at         timestamptz,
  used_at         timestamptz,
  -- join: their membership started with it. trial: added to the one they had.
  added_to        text check (added_to in ('join', 'trial')),
  subscription_id text,
  -- For 'trial': when Stripe's date was moved.
  moved_at        timestamptz,
  -- When Brittany was last told that moving it failed.
  alerted_at      timestamptz,
  created_at      timestamptz not null default now()
);
create index if not exists beta_code_uses_code_idx on public.beta_code_uses (code_id, status);

create table if not exists public.beta_code_attempts (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists beta_code_attempts_user_idx on public.beta_code_attempts (user_id, created_at);

do $$
declare t text;
begin
  foreach t in array array['beta_codes', 'beta_code_uses', 'beta_code_attempts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

create or replace function private.beta_code_clean(p_code text)
returns text language sql immutable set search_path = ''
as $$ select nullif(regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g'), ''); $$;

-- Spots taken: everyone who has joined, and anyone joining this minute.
create or replace function private.beta_code_taken(p_code_id uuid, p_except uuid default null)
returns integer language sql stable security definer set search_path = ''
as $$
  select count(*)::integer from public.beta_code_uses u
  where u.code_id = p_code_id and (p_except is null or u.user_id is distinct from p_except)
    and (u.status = 'used' or (u.status = 'holding' and u.held_at > now() - interval '1 hour'));
$$;

-- Why a code can't be used now, or null. 'full' looks past the person's own row.
create or replace function private.beta_code_problem(p_code public.beta_codes, p_user_id uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select case
    when (p_code).id is null then 'invalid'
    when (p_code).last_day is not null and now() >= (((p_code).last_day + 1)::timestamp at time zone 'America/New_York') then 'ended'
    when (p_code).paused then 'paused'
    when (p_code).use_limit is not null and private.beta_code_taken((p_code).id, p_user_id) >= (p_code).use_limit then 'full'
  end;
$$;

-- Where someone stands. new: no membership yet. trial: on their first free
-- trial, which a code can lengthen. Anything else is the reason it can't.
create or replace function private.beta_standing(p_user_id uuid, out standing text, out subscription_id text)
language plpgsql stable security definer set search_path = ''
as $$
declare e public.entitlements;
begin
  if not exists (select 1 from public.entitlements x where x.user_id = p_user_id and x.source in ('stripe', 'apple', 'google')) then
    standing := 'new'; return;
  end if;
  select * into e from public.entitlements x
  where x.user_id = p_user_id and x.source = 'stripe' and x.status = 'trialing' and x.current_period_end > now()
  order by x.created_at desc limit 1;
  -- rescue_adds_to says 'trial' only for someone on a first trial, with no
  -- membership before it and nothing paid.
  if e.id is null or private.rescue_adds_to(p_user_id) <> 'trial' then standing := 'member'; return; end if;
  if e.plan like 'crew%' then standing := 'crew'; return; end if;
  if e.cancel_at_period_end is true or e.will_renew is false then standing := 'ending'; return; end if;
  standing := 'trial'; subscription_id := e.external_ref;
end;
$$;

-- Saves a code for the signed-in person, or, for someone on their first trial,
-- uses it now. One row per account, for good once it's used.
create or replace function private.flock_beta_save(p_code text)
returns table (ok boolean, state text, reason text, months integer)
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.assert_rescue_open();
  c public.beta_codes;
  s record;
  v_reason text;
begin
  v_reason := private.flock_check_door(v_user);
  if v_reason is not null then return query select false, null::text, v_reason, null::integer; return; end if;
  -- One request at a time for each person.
  perform pg_advisory_xact_lock(hashtextextended('beta:' || v_user::text, 0));
  if exists (select 1 from public.beta_code_uses u where u.user_id = v_user and u.status = 'used') then
    return query select false, null::text, 'already_used'::text, null::integer; return;
  end if;
  delete from public.beta_code_attempts a where a.user_id = v_user and a.created_at < now() - interval '1 hour';
  if (select count(*) from public.beta_code_attempts a where a.user_id = v_user) >= 10 then
    return query select false, null::text, 'rate_limited'::text, null::integer; return;
  end if;
  -- Locked, so the last spot goes to one person.
  select * into c from public.beta_codes x where x.code = private.beta_code_clean(p_code) for update;
  v_reason := private.beta_code_problem(c, v_user);
  if v_reason is not null then
    if v_reason = 'invalid' then insert into public.beta_code_attempts (user_id) values (v_user); end if;
    return query select false, null::text, v_reason, null::integer; return;
  end if;
  select * into s from private.beta_standing(v_user);
  if s.standing not in ('new', 'trial') then
    return query select false, null::text, s.standing, null::integer; return;
  end if;
  if s.standing = 'trial' then
    insert into public.beta_code_uses as u (code_id, user_id, status, used_at, added_to, subscription_id)
    values (c.id, v_user, 'used', now(), 'trial', s.subscription_id)
    on conflict (user_id) do update set code_id = excluded.code_id, status = 'used', used_at = now(), added_to = 'trial',
      subscription_id = excluded.subscription_id, held_at = null;
    return query select true, 'used'::text, null::text, c.free_months; return;
  end if;
  insert into public.beta_code_uses as u (code_id, user_id) values (c.id, v_user)
  on conflict (user_id) do update set code_id = excluded.code_id where u.status <> 'used';
  return query select true, 'saved'::text, null::text, c.free_months;
end;
$$;
create or replace function public.flock_beta_save(p_code text)
returns table (ok boolean, state text, reason text, months integer)
language sql security invoker set search_path = ''
as $$ select * from private.flock_beta_save(p_code); $$;

-- ---- The server, while someone joins -------------------------------------------------

-- The code they've saved, and why it can't be used if it can't ('already_used'
-- once it has been).
create or replace function public.billing_beta_context(p_user_id uuid)
returns table (use_id uuid, months integer, problem text)
language sql stable security definer set search_path = ''
as $$
  select u.id, c.free_months, case when u.status = 'used' then 'already_used' else private.beta_code_problem(c, p_user_id) end
  from public.beta_code_uses u join public.beta_codes c on c.id = u.code_id
  where u.user_id = p_user_id;
$$;

-- Takes a spot just before the membership is created. False: it's gone.
create or replace function public.billing_beta_hold(p_use_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare u public.beta_code_uses; c public.beta_codes;
begin
  select * into u from public.beta_code_uses x where x.id = p_use_id;
  if u.id is null or u.user_id is null or u.status = 'used' then return false; end if;
  select * into c from public.beta_codes x where x.id = u.code_id for update;
  if private.beta_code_problem(c, u.user_id) is not null then return false; end if;
  update public.beta_code_uses x set status = 'holding', held_at = now() where x.id = u.id and x.status <> 'used';
  return found;
end;
$$;

-- Nothing was created: the spot goes back.
create or replace function public.billing_beta_release(p_use_id uuid)
returns void language sql security definer set search_path = ''
as $$ update public.beta_code_uses set status = 'saved', held_at = null where id = p_use_id and status = 'holding'; $$;

-- Counted when the membership is written down, whichever gets there first: the
-- page that started it, or Stripe's message.
create or replace function private.beta_code_joined()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.source = 'stripe' and new.status = 'trialing' and new.plan not like 'crew%' then
    update public.beta_code_uses u
    set status = 'used', used_at = now(), added_to = 'join', subscription_id = new.external_ref, held_at = null
    where u.user_id = new.user_id and u.status = 'holding' and u.held_at > now() - interval '1 hour';
  end if;
  return null;
end;
$$;
drop trigger if exists entitlements_beta_code_joined on public.entitlements;
create trigger entitlements_beta_code_joined
  after insert on public.entitlements
  for each row execute function private.beta_code_joined();

-- ---- Someone already on their trial ---------------------------------------------------

-- Trials a code was added to whose date hasn't been moved in Stripe yet. Their
-- own free time becomes the code's months from the day they joined (or from the
-- end of a gift they had then), plus any rescue months already in it, and never
-- gets shorter. A gift waiting behind it moves along by the same amount.
create or replace function public.billing_beta_time_due(p_user_id uuid default null)
returns table (user_id uuid, use_id uuid, subscription_id text, period_end timestamptz, move_to timestamptz,
               held boolean, own_end timestamptz, added interval, new_own_end timestamptz, new_added interval)
language sql stable security definer set search_path = ''
as $$
  with s as (
    select u.id as use_id, e.user_id, e.external_ref, e.current_period_end as cpe, e.starts_at, c.free_months,
           (h).subscription_id is not null as held, coalesce((h).own_end, e.current_period_end) as own, coalesce((h).added, interval '0') as added,
           (select coalesce(sum(p.trial_months), 0)::integer from public.rescue_redemptions r join public.rescue_partners p on p.id = r.partner_id
             where r.user_id = e.user_id and r.subscription_id = e.external_ref) as rescue,
           (select max(g.current_period_end) from public.entitlements g
             where g.user_id = e.user_id and g.source in ('gift', 'manual', 'chapter_lead') and g.plan <> 'app_premium' and g.status <> 'canceled'
               and g.starts_at < e.starts_at and g.current_period_end > e.starts_at) as covered
    from public.beta_code_uses u
    join public.beta_codes c on c.id = u.code_id
    join public.entitlements e on e.source = 'stripe' and e.external_ref = u.subscription_id and e.user_id = u.user_id
    cross join lateral private.gift_hold(e.external_ref, e.current_period_end) h
    where u.status = 'used' and u.added_to = 'trial' and u.moved_at is null
      and e.status in ('trialing', 'active') and e.cancel_at_period_end is not true and e.will_renew is distinct from false
      and e.current_period_end > now() and (p_user_id is null or u.user_id = p_user_id)
  ), t as (
    select s.*, greatest(s.own, (greatest(s.starts_at, s.covered) at time zone 'UTC' + make_interval(months => s.free_months + s.rescue)) at time zone 'UTC') as target
    from s
  )
  select t.user_id, t.use_id, t.external_ref, t.cpe, least(t.cpe + (t.target - t.own), greatest(t.cpe, now() + interval '725 days')),
         t.held, t.own, t.added,
         case when t.own > now() then t.target else t.own end,
         case when t.own > now() then t.added else t.added + (t.target - t.own) end
  from t;
$$;

create or replace function public.billing_beta_moved(p_use_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  update public.beta_code_uses set moved_at = now() where id = p_use_id and moved_at is null;
  -- It's still their first trial, only longer, so nothing should read it as paid.
  update public.billing_gift_holds h set own_trial_end = h.own_end
  from public.beta_code_uses u
  where u.id = p_use_id and h.subscription_id = u.subscription_id and h.own_end > now();
end;
$$;

-- ---- Admins -------------------------------------------------------------------------

create or replace function private.admin_beta_codes()
returns table (code_id uuid, code text, use_limit integer, last_day date, paused boolean, months integer, used integer, ended boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_flock_admin();
  return query
    select c.id, c.code, c.use_limit, c.last_day, c.paused, c.free_months,
           (select count(*)::integer from public.beta_code_uses u where u.code_id = c.id and u.status = 'used'),
           c.last_day is not null and now() >= ((c.last_day + 1)::timestamp at time zone 'America/New_York'), c.created_at
    from public.beta_codes c order by c.created_at desc, c.id;
end;
$$;
create or replace function public.admin_beta_codes()
returns table (code_id uuid, code text, use_limit integer, last_day date, paused boolean, months integer, used integer, ended boolean, created_at timestamptz)
language sql stable security invoker set search_path = ''
as $$ select * from private.admin_beta_codes(); $$;

-- A code's letters never change once it's made: people may already have it.
create or replace function private.admin_beta_code_save(p_id uuid, p_code text, p_use_limit integer, p_last_day date, p_paused boolean)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_code text := private.beta_code_clean(p_code); v_id uuid;
begin
  perform private.assert_flock_admin();
  if p_use_limit is not null and p_use_limit not between 1 and 100000 then raise exception 'use_limit' using errcode = '22023'; end if;
  if p_id is not null then
    update public.beta_codes c set use_limit = p_use_limit, last_day = p_last_day, paused = coalesce(p_paused, c.paused), updated_at = now()
    where c.id = p_id returning c.id into v_id;
    if v_id is null then raise exception 'not found' using errcode = 'P0002'; end if;
    return v_id;
  end if;
  if v_code is null or v_code !~ '^[A-Z0-9]{4,30}$' then raise exception 'code' using errcode = '22023'; end if;
  insert into public.beta_codes (code, use_limit, last_day, paused, created_by)
  values (v_code, p_use_limit, p_last_day, coalesce(p_paused, false), auth.uid())
  on conflict (code) do nothing returning id into v_id;
  if v_id is null then raise exception 'code_taken' using errcode = 'P0001'; end if;
  return v_id;
end;
$$;
create or replace function public.admin_beta_code_save(p_id uuid, p_code text, p_use_limit integer, p_last_day date, p_paused boolean)
returns uuid language sql security invoker set search_path = ''
as $$ select private.admin_beta_code_save(p_id, p_code, p_use_limit, p_last_day, p_paused); $$;

create or replace function private.admin_beta_code_uses(p_code_id uuid)
returns table (use_id uuid, account_name text, account_email text, used_at timestamptz, added_to text, free_until timestamptz, founder boolean, deleted boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_flock_admin();
  return query
    select u.id, coalesce(nullif(btrim(p.full_name), ''), nullif(btrim(p.first_name), '')), a.email::text, u.used_at, u.added_to,
           coalesce(e.trial_end, e.current_period_end), coalesce(e.plan = 'founding', false), u.user_id is null
    from public.beta_code_uses u
    left join auth.users a on a.id = u.user_id
    left join public.profiles p on p.id = u.user_id
    left join public.entitlements e on e.source = 'stripe' and e.external_ref = u.subscription_id and e.user_id = u.user_id
    where u.code_id = p_code_id and u.status = 'used'
    order by u.used_at desc, u.id limit 1000;
end;
$$;
create or replace function public.admin_beta_code_uses(p_code_id uuid)
returns table (use_id uuid, account_name text, account_email text, used_at timestamptz, added_to text, free_until timestamptz, founder boolean, deleted boolean)
language sql stable security invoker set search_path = ''
as $$ select * from private.admin_beta_code_uses(p_code_id); $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname as name, n.nspname as ns from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('private', 'public') and p.proname ~ '(^|_)beta_' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    -- Signed-in people call these; each checks who's asking.
    if f.name in ('flock_beta_save', 'admin_beta_codes', 'admin_beta_code_save', 'admin_beta_code_uses') then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;
