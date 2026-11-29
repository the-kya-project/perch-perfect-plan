-- Verification for 20261129160000_flock_library_cover_focus.
--
-- Self-contained and leaves nothing behind: an admin, a Flock member and a
-- free user; a series with a chapter and an episode, each with a cover and a
-- focus point. Checks the 0–100 range, that only admins set a focus, that
-- every member read carries it (search, the Library list, one resource, a
-- series page), that null means the middle (left to the app), and that who
-- reads what is unchanged. Then rolls back.
--   "FLOCK LIBRARY COVER FOCUS CHECKS: n passed, 0 failed"           → all good
--   "FLOCK LIBRARY COVER FOCUS CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
do $$
declare
  ad uuid := gen_random_uuid();
  mb uuid := gen_random_uuid();
  fr uuid := gen_random_uuid();
  s1 uuid; c1 uuid; e1 uuid; e2 uuid;
  passed int := 0; failed text[] := '{}';
  ok boolean; n int; denied boolean; r record; j jsonb;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', x, 'authenticated', 'authenticated', x::text || '@checks.invalid', '{}', '{}', now(), now()
  from unnest(array[ad, mb, fr]) as x;
  insert into public.user_roles (user_id, role) values (ad, 'admin');
  insert into public.entitlements (user_id, plan, status, source, starts_at) values (mb, 'comp', 'active', 'manual', now() - interval '1 day');
  update public.flock_settings set ui_enabled = true where id;
  delete from public.library_resources;
  delete from public.library_series;

  -- 1) An admin sets focus points on a series, a chapter and an episode.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.library_series (title, cover_path, cover_focus_x, cover_focus_y, sort_order)
  values ('Kya''s journey', 'covers/' || gen_random_uuid() || '.jpg', 50, 20, 1) returning id into s1;
  insert into public.library_chapters (series_id, title, cover_path, cover_focus_x, cover_focus_y, sort_order)
  values (s1, 'Fearful bird', 'covers/' || gen_random_uuid() || '.jpg', 30, 70, 1) returning id into c1;
  insert into public.library_resources (title, summary, resource_type, topics, chapter_id, episode_number, cover_path, cover_focus_x, cover_focus_y, status)
  values ('Fear of the dark', 'Night light.', 'guide', array['training'], c1, 1, 'covers/' || gen_random_uuid() || '.jpg', 10, 90, 'published') returning id into e1;
  -- No focus: null, which the app reads as the middle.
  insert into public.library_resources (title, summary, resource_type, topics, status)
  values ('A plain guide', 'No series.', 'guide', array['diet'], 'published') returning id into e2;
  reset role;
  ok := ok and (select cover_focus_y from public.library_series where id = s1) = 20;
  ok := ok and (select cover_focus_x is null and cover_focus_y is null from public.library_resources where id = e2);
  if ok then passed := passed + 1; else failed := array_append(failed, 'admin sets focus; none is null'); end if;

  -- 2) Only 0–100.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  set local role authenticated;
  denied := false; begin update public.library_series set cover_focus_x = 101 where id = s1; exception when check_violation then denied := true; end; ok := ok and denied;
  denied := false; begin update public.library_chapters set cover_focus_y = -1 where id = c1; exception when check_violation then denied := true; end; ok := ok and denied;
  denied := false; begin update public.library_resources set cover_focus_x = 200 where id = e1; exception when check_violation then denied := true; end; ok := ok and denied;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'focus is 0 to 100'); end if;

  -- 3) An admin's reads carry every focus point.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.flock_library_search_many(null, null, null, 'newest') where id = e1;
  ok := ok and r.cover_focus_x = 10 and r.cover_focus_y = 90 and r.series_cover_focus_x = 50 and r.series_cover_focus_y = 20
         and r.series_first_chapter_cover_focus_x = 30 and r.series_first_chapter_cover_focus_y = 70
         and r.series_first_episode_cover_focus_x = 10 and r.series_first_episode_cover_focus_y = 90;
  select * into r from public.flock_library_search(null, null, null, 100) where id = e1;
  ok := ok and r.cover_focus_x = 10 and r.series_cover_focus_y = 20;
  select * into r from public.flock_library_search(null, null, null, 100) where id = e2;
  ok := ok and r.cover_focus_x is null and r.series_cover_focus_x is null;
  select * into r from public.flock_library_resource(e1);
  ok := ok and r.cover_focus_x = 10 and r.cover_focus_y = 90;
  j := public.flock_library_series_detail(s1);
  ok := ok and (j->>'cover_focus_y')::int = 20 and (j->'chapters'->0->>'cover_focus_x')::int = 30
         and (j->'episodes'->0->>'cover_focus_y')::int = 90;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'every read carries the focus'); end if;

  -- 4) A free user, and a member before opening: no rows, can't set a focus.
  ok := true;
  for i in 1..2 loop
    perform set_config('request.jwt.claims', json_build_object('sub', case when i = 1 then fr else mb end, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into n from public.flock_library_search_many(null, null, null, 'newest'); ok := ok and n = 0;
    ok := ok and public.flock_library_series_detail(s1) is null;
    update public.library_series set cover_focus_x = 0 where id = s1; get diagnostics n = row_count; ok := ok and n = 0;
    update public.library_resources set cover_focus_x = 0 where id = e1; get diagnostics n = row_count; ok := ok and n = 0;
    reset role;
  end loop;
  ok := ok and (select cover_focus_x from public.library_series where id = s1) = 50;
  if ok then passed := passed + 1; else failed := array_append(failed, 'free user and pre-opening member: nothing'); end if;

  -- 5) Once the gate opens to members (simulated, rolled back): a member reads
  --    the focus points and still can't change them.
  create or replace function public.flock_enabled()
  returns boolean language sql stable security invoker set search_path = ''
  as $f$ select private.can_use_flock(auth.uid()) and private.flock_ui_on(); $f$;
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', mb, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.flock_library_search_many(null, null, null, 'newest') where id = e1;
  ok := ok and r.series_cover_focus_y = 20 and r.series_first_chapter_cover_focus_x = 30;
  j := public.flock_library_series_detail(s1);
  ok := ok and (j->'chapters'->0->>'cover_focus_y')::int = 70;
  update public.library_chapters set cover_focus_x = 0 where id = c1; get diagnostics n = row_count; ok := ok and n = 0;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'gate open to members: read only'); end if;

  raise exception 'FLOCK LIBRARY COVER FOCUS CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, ', ') else '' end;
end $$;
