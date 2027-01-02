-- Diet conversion stays hidden until an avian vet approves it
-- (20270102030000_diet_conversion_hidden.sql).
--
-- Self-contained and leaves nothing behind: it raises at the end so the whole
-- block rolls back. The exception message IS the result:
--   "DIET HIDDEN CHECKS: n passed, 0 failed"
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
do $$
declare
  passed integer := 0;
  failed text[] := '{}';
  ok boolean;
  denied boolean;
  n integer;
  adm uuid := gen_random_uuid();
  bird uuid := gen_random_uuid();
  j uuid;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', adm, 'authenticated', 'authenticated', adm::text || '@checks.invalid', '{}', '{}', now(), now());
  insert into public.user_roles (user_id, role) values (adm, 'admin');
  insert into public.birds (id, owner_id, name, species) values (bird, adm, 'Checks', 'Congo grey');

  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);

  -- 1) As shipped: off, and not even an admin is handed it. The other skills are there
  --    (Nail trims has its own switch: nail_trims_hidden_checks.sql).
  set local role authenticated;
  select count(*) into n from public.journey_templates;
  ok := n = 12 and not exists (select 1 from public.journey_templates where slug = 'diet-conversion' or category = 'food');
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'hidden from the list (' || n || ')'); end if;

  -- 2) It can't be started, even by naming it directly.
  denied := false;
  set local role authenticated;
  begin perform public.journey_start(bird, 'diet-conversion', null, null, null, 'most_days', 'private', null);
  exception when no_data_found then denied := true; end;
  reset role;
  if denied then passed := passed + 1; else failed := array_append(failed, 'could be started'); end if;

  -- 3) Approving the others doesn't bring it back.
  update public.journey_templates set review_status = 'approved';
  set local role authenticated;
  ok := (select count(*) from public.journey_templates where review_status = 'approved') = 12
        and not exists (select 1 from public.journey_templates where slug = 'diet-conversion');
  j := public.journey_start(bird, 'step-up', null, null, null, 'most_days', 'private', null);
  reset role;
  if ok and j is not null then passed := passed + 1; else failed := array_append(failed, 'approving the others'); end if;

  -- 4) Switched on for everyone, it's back and can be started.
  perform public.admin_set_health_feature('diet_conversion', 'everyone');
  set local role authenticated;
  ok := (select count(*) from public.journey_templates) = 13;
  j := public.journey_start(bird, 'diet-conversion', null, null, null, 'most_days', 'private', null);
  reset role;
  if ok and j is not null then passed := passed + 1; else failed := array_append(failed, 'switched on'); end if;

  -- 5) Switched off again, one that's going keeps its weight safeguard.
  perform public.admin_set_health_feature('diet_conversion', 'off');
  set local role authenticated;
  ok := (select count(*) from public.journey_weight_check(j)) = 1;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'a journey already going'); end if;

  raise exception 'DIET HIDDEN CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when failed = '{}' then '' else ': ' || array_to_string(failed, ', ') end;
end $$;
