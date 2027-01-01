-- The Flock in the iPhone and Android apps: its own switch.
--
-- The apps load the live site, so opening the Flock to members
-- (admin_set_flock_members_open) would show it inside them too, where nobody
-- can join yet. Until phone payments are live it stays closed there, except to
-- admins and the in-app purchase test account (IAP_TEST_ACCOUNT_ID, checked by
-- the app's server: src/lib/flockApps.functions.ts).
--
--   select public.admin_set_flock_in_apps(true);    -- open in the apps too
--   select public.admin_set_flock_in_apps(false);   -- closed in the apps again
--   select open_in_apps from public.flock_settings;
--
-- It takes effect within five minutes, with no app release. It can only ever
-- narrow: with the Flock closed to members, or the kill switch off, this opens
-- nothing. Browsers, phone browsers included, never ask it.
--
-- Additive only: three new columns and two new functions.

alter table public.flock_settings
  add column if not exists open_in_apps boolean not null default false,
  add column if not exists open_in_apps_changed_at timestamptz,
  add column if not exists open_in_apps_changed_by uuid references auth.users (id) on delete set null;

create or replace function private.flock_apps_on()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- A missing row reads as closed.
  select coalesce((select s.open_in_apps from public.flock_settings s where s.id), false);
$$;
revoke all on function private.flock_apps_on() from public, anon;
grant execute on function private.flock_apps_on() to authenticated, service_role;

-- May the person signed in use the Flock inside the apps?
create or replace function public.flock_open_in_apps()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select public.flock_enabled()
    and (coalesce(private.is_admin(auth.uid()), false) or private.flock_apps_on());
$$;
revoke all on function public.flock_open_in_apps() from public, anon;
grant execute on function public.flock_open_in_apps() to authenticated, service_role;

create or replace function public.admin_set_flock_in_apps(p_open boolean)
returns public.flock_settings
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_row public.flock_settings;
begin
  if p_open is null then
    raise exception 'p_open must be true or false' using errcode = '22004';
  end if;
  perform private.assert_entitlement_admin();
  update public.flock_settings
  set open_in_apps = p_open, open_in_apps_changed_at = now(), open_in_apps_changed_by = auth.uid()
  where id
  returning * into v_row;
  if v_row.id is null then raise exception 'flock_settings row missing' using errcode = 'P0002'; end if;
  return v_row;
end;
$$;
revoke all on function public.admin_set_flock_in_apps(boolean) from public, anon;
grant execute on function public.admin_set_flock_in_apps(boolean) to authenticated, service_role;
