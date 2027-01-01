-- Verification for 20270101150000_flock_in_apps.
--
-- Self-contained and leaves nothing behind: its own admin and member, every
-- switch moved both ways, then it raises so everything rolls back.
--   "FLOCK IN APPS CHECKS: n passed, 0 failed"           → all good
--   "FLOCK IN APPS CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
do $$
declare
  adm uuid := gen_random_uuid();
  mem uuid := gen_random_uuid();
  passed int := 0; failed text[] := '{}';
  ok boolean; st text; r record;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', x, 'authenticated', 'authenticated', x::text || '@checks.invalid', '{}', '{}', now(), now()
  from unnest(array[adm, mem]) as x;
  insert into public.user_roles (user_id, role) values (adm, 'admin');

  -- 1) It merges closed.
  ok := (select column_default from information_schema.columns
         where table_schema = 'public' and table_name = 'flock_settings' and column_name = 'open_in_apps') = 'false';
  if ok then passed := passed + 1; else failed := array_append(failed, 'default: closed in the apps'); end if;

  -- 2) Every combination: what the website says, and what the apps say.
  for r in select * from (values
    -- ui,    members, apps,  member on the web, member in the apps, admin in the apps
    (true,  true,  false, true,  false, true),
    (true,  true,  true,  true,  true,  true),
    (true,  false, true,  false, false, true),
    (true,  false, false, false, false, true),
    (false, true,  true,  false, false, false)
  ) as v(ui, members, apps, web_member, app_member, app_admin) loop
    update public.flock_settings set ui_enabled = r.ui, members_open = r.members, open_in_apps = r.apps,
      free_season_ends_at = now() + interval '200 days', flock_opens_at = now() - interval '1 hour' where id;
    perform set_config('request.jwt.claims', json_build_object('sub', mem, 'role', 'authenticated')::text, true);
    set local role authenticated;
    ok := public.flock_enabled() = r.web_member and public.flock_open_in_apps() = r.app_member;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
    set local role authenticated;
    ok := ok and public.flock_open_in_apps() = r.app_admin;
    reset role;
    if ok then passed := passed + 1; else failed := array_append(failed, format('ui %s, members %s, apps %s', r.ui, r.members, r.apps)); end if;
  end loop;

  -- 3) Only an admin moves it, and who did is kept. Nothing else changes.
  update public.flock_settings set ui_enabled = true, members_open = false, open_in_apps = false where id;
  perform set_config('request.jwt.claims', json_build_object('sub', mem, 'role', 'authenticated')::text, true);
  set local role authenticated;
  st := null; begin perform public.admin_set_flock_in_apps(true); exception when others then st := sqlstate; end;
  reset role;
  ok := st = '42501' and not (select open_in_apps from public.flock_settings where id);
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.admin_set_flock_in_apps(true);
  reset role;
  ok := ok and (select open_in_apps and open_in_apps_changed_by = adm and not members_open and ui_enabled from public.flock_settings where id);
  if ok then passed := passed + 1; else failed := array_append(failed, 'admins only'); end if;

  -- 4) Signed out: no answer at all.
  ok := not has_function_privilege('anon', 'public.flock_open_in_apps()', 'execute')
    and not has_function_privilege('anon', 'public.admin_set_flock_in_apps(boolean)', 'execute');
  if ok then passed := passed + 1; else failed := array_append(failed, 'signed out'); end if;

  if cardinality(failed) = 0 then
    raise exception 'FLOCK IN APPS CHECKS: % passed, 0 failed', passed;
  else
    raise exception 'FLOCK IN APPS CHECKS: % passed, % failed: %', passed, cardinality(failed), array_to_string(failed, '; ');
  end if;
end $$;
