-- The one-time link from the iPhone app to our checkout page (backlog 1.25,
-- step 3; design approved by Brittany, Dec 27, 2026).
--
-- Tapping Join in the app makes a random code. The app opens
-- /checkout#<code> in the phone's own browser, the page swaps the code for a
-- pass kept in a cookie, and the pass opens checkout and Your account only,
-- never the rest of the app.
--
--   * One row per tap. The code and the pass are stored scrambled (SHA-256),
--     so nobody reading this table can use either one.
--   * A code works once and for five minutes. Tapping Join again cancels the
--     earlier code. Ten taps an hour at most.
--   * A pass lasts an hour at most.
--   * No name, email, card or payment details. Rows go after a day, and with
--     the account.
--   * Only the server reads or writes it.
--
-- Additive: a new table and new functions, nothing existing is touched.

create table if not exists public.web_signin_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  membership text not null check (membership in ('flock', 'crew')),
  period text not null check (period in ('yearly', 'monthly')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '5 minutes',
  used_at timestamptz,
  pass_hash text unique check (pass_hash ~ '^[0-9a-f]{64}$'),
  pass_expires_at timestamptz,
  check ((used_at is null) = (pass_hash is null)),
  check ((pass_hash is null) = (pass_expires_at is null))
);
create index if not exists web_signin_links_user_idx on public.web_signin_links (user_id, created_at desc);
create index if not exists web_signin_links_created_idx on public.web_signin_links (created_at);

alter table public.web_signin_links enable row level security;
revoke all on table public.web_signin_links from public, anon, authenticated;
grant select, insert, update, delete on table public.web_signin_links to service_role;

-- May this person use the Flock's door right now? The same rule as
-- flock_enabled(), for a person the server names instead of the one signed in.
create or replace function private.flock_enabled_for(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_id is not null and private.flock_ui_on()
    and (coalesce(private.is_admin(p_user_id), false) or private.flock_open_to_members());
$$;
revoke all on function private.flock_enabled_for(uuid) from public, anon, authenticated;
grant execute on function private.flock_enabled_for(uuid) to service_role;

-- 'ok', 'rate_limited' or 'off'.
create or replace function public.web_signin_create(p_user_id uuid, p_code_hash text, p_membership text, p_period text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.flock_enabled_for(p_user_id) then return 'off'; end if;
  -- One at a time per person, so two quick taps can't both leave a live code.
  perform pg_advisory_xact_lock(hashtextextended('web_signin:' || p_user_id::text, 0));
  if (select count(*) from public.web_signin_links where user_id = p_user_id and created_at > now() - interval '1 hour') >= 10 then
    return 'rate_limited';
  end if;
  update public.web_signin_links set expires_at = now()
   where user_id = p_user_id and used_at is null and expires_at > now();
  insert into public.web_signin_links (user_id, code_hash, membership, period)
  values (p_user_id, p_code_hash, p_membership, p_period);
  return 'ok';
end;
$$;

-- Swaps a code for a pass. One statement, so of two tries only the first wins.
create or replace function public.web_signin_use(p_code_hash text, p_pass_hash text)
returns table (user_id uuid, membership text, period text)
language sql
volatile
security definer
set search_path = ''
as $$
  update public.web_signin_links l
     set used_at = now(), pass_hash = p_pass_hash, pass_expires_at = now() + interval '1 hour'
   where l.code_hash = p_code_hash and l.used_at is null and l.expires_at > now()
     and private.flock_enabled_for(l.user_id)
  returning l.user_id, l.membership, l.period;
$$;

-- Whose pass is this? No row once it has ended, or the Flock is off for them.
create or replace function public.web_signin_pass(p_pass_hash text)
returns table (user_id uuid, membership text, period text)
language sql
stable
security definer
set search_path = ''
as $$
  select l.user_id, l.membership, l.period
    from public.web_signin_links l
   where l.pass_hash = p_pass_hash and l.pass_expires_at > now()
     and private.flock_enabled_for(l.user_id);
$$;

-- "Sign out" on Your account: ends the pass at once.
create or replace function public.web_signin_end(p_pass_hash text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.web_signin_links set pass_expires_at = now()
   where pass_hash = p_pass_hash and pass_expires_at > now();
$$;

revoke all on function public.web_signin_create(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.web_signin_use(text, text) from public, anon, authenticated;
revoke all on function public.web_signin_pass(text) from public, anon, authenticated;
revoke all on function public.web_signin_end(text) from public, anon, authenticated;
grant execute on function public.web_signin_create(uuid, text, text, text) to service_role;
grant execute on function public.web_signin_use(text, text) to service_role;
grant execute on function public.web_signin_pass(text) to service_role;
grant execute on function public.web_signin_end(text) to service_role;

-- Rows go after a day. Runs in the database only: no web address, no token.
create or replace function private.web_signin_tidy()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.web_signin_links where created_at < now() - interval '1 day';
$$;
revoke all on function private.web_signin_tidy() from public, anon, authenticated;

do $$
begin
  if to_regclass('cron.job') is null then
    raise notice 'pg_cron not installed; web-signin-tidy-hourly job not scheduled';
    return;
  end if;
  if not exists (select 1 from cron.job where jobname = 'web-signin-tidy-hourly') then
    perform cron.schedule('web-signin-tidy-hourly', '53 * * * *', $cmd$select private.web_signin_tidy()$cmd$);
  end if;
end;
$$;
