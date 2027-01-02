-- Nail trims stays hidden until an avian vet approves it
-- (20270102130000_nail_trims_hidden.sql), and the other 12 skills don't.
--
-- Self-contained and leaves nothing behind: it raises at the end so the whole
-- block rolls back. The exception message IS the result:
--   "NAIL TRIMS HIDDEN CHECKS: n passed, 0 failed"
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
do $$
declare
  passed integer := 0;
  failed text[] := '{}';
  ok boolean;
  denied boolean;
  n integer;
  s text;
  adm uuid := gen_random_uuid();
  bird uuid := gen_random_uuid();
  bird2 uuid := gen_random_uuid();
  j uuid;
  twelve constant text[] := array(select slug from public.journey_templates where slug not in ('nail-trims', 'diet-conversion') order by slug);
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', adm, 'authenticated', 'authenticated', adm::text || '@checks.invalid', '{}', '{}', now(), now());
  insert into public.user_roles (user_id, role) values (adm, 'admin');
  insert into public.birds (id, owner_id, name, species) values (bird, adm, 'Checks', 'Congo grey'), (bird2, adm, 'Checks two', 'Congo grey');
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);

  -- 1) As shipped: off, and exactly the other 12 can be seen, admins included.
  set local role authenticated;
  ok := array(select slug from public.journey_templates order by slug) = twelve and array_length(twelve, 1) = 12;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'the other 12 are the list'); end if;

  -- 2) It can't be started, even by naming it directly.
  denied := false;
  set local role authenticated;
  begin perform public.journey_start(bird, 'nail-trims', null, null, null, 'most_days', 'private', null);
  exception when no_data_found then denied := true; end;
  reset role;
  if denied then passed := passed + 1; else failed := array_append(failed, 'could be started'); end if;

  -- 3) Every one of the other 12 can be started.
  n := 0;
  foreach s in array twelve loop
    set local role authenticated;
    begin j := public.journey_start(bird, s, null, null, null, 'most_days', 'private', null);
    exception when others then j := null; failed := array_append(failed, s || ': ' || sqlerrm); end;
    reset role;
    if j is not null then n := n + 1; end if;
  end loop;
  if n = 12 then passed := passed + 1; else failed := array_append(failed, 'starting the other 12 (' || n || ')'); end if;

  -- 4) Each switch moves only its own journey.
  perform public.admin_set_health_feature('diet_conversion', 'everyone');
  set local role authenticated;
  ok := exists (select 1 from public.journey_templates where slug = 'diet-conversion')
        and not exists (select 1 from public.journey_templates where slug = 'nail-trims');
  reset role;
  perform public.admin_set_health_feature('diet_conversion', 'off');
  perform public.admin_set_health_feature('nail_trims', 'everyone');
  set local role authenticated;
  ok := ok and exists (select 1 from public.journey_templates where slug = 'nail-trims')
        and not exists (select 1 from public.journey_templates where slug = 'diet-conversion');
  j := public.journey_start(bird2, 'nail-trims', null, null, null, 'most_days', 'private', null);
  reset role;
  if ok and j is not null then passed := passed + 1; else failed := array_append(failed, 'the two switches'); end if;

  -- 5) Switched off again, one that's already going can still be finished.
  perform public.admin_set_health_feature('nail_trims', 'off');
  set local role authenticated;
  perform public.journey_finish(j, 'learned');
  reset role;
  if (select status from public.journeys where id = j) = 'finished' then passed := passed + 1;
  else failed := array_append(failed, 'a journey already going'); end if;

  raise exception 'NAIL TRIMS HIDDEN CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when failed = '{}' then '' else ': ' || array_to_string(failed, ', ') end;
end $$;
