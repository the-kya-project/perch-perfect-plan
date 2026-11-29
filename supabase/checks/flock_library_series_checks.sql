-- Verification for 20261129120000_flock_library_series_chapters.
--
-- Self-contained and leaves nothing behind: an admin, a Flock member, a free
-- user and signed-out access; a series with two chapters (one with nothing
-- published yet), a series without chapters, and covers on each. Checks who
-- reads and writes series and chapters (admins write; readers see only what
-- has a published episode; free users and signed-out visitors nothing), the
-- chapter/series links, the series_name mirror, episode numbers per chapter,
-- the series detail, search fields and cover files, and that a non-empty
-- series or chapter can't be deleted. Then rolls back.
--   "FLOCK LIBRARY SERIES CHECKS: n passed, 0 failed"           → all good
--   "FLOCK LIBRARY SERIES CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
do $$
declare
  ad uuid := gen_random_uuid();
  mb uuid := gen_random_uuid();
  fr uuid := gen_random_uuid();
  s1 uuid; s2 uuid; s3 uuid; c1 uuid; c2 uuid; c3 uuid;
  e1 uuid; e2 uuid; e3 uuid; p1 uuid; d1 uuid;
  cov_s1 text := 'covers/' || gen_random_uuid() || '.jpg';
  cov_c1 text := 'covers/' || gen_random_uuid() || '.jpg';
  cov_c2 text := 'covers/' || gen_random_uuid() || '.jpg';
  cov_c3 text := 'covers/' || gen_random_uuid() || '.jpg';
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

  -- 1) An admin creates series, chapters and episodes through the table.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.library_series (title, summary, cover_path, sort_order) values ('  Kya''s   journey ', 'From fear to flight.', cov_s1, 1) returning id into s1;
  insert into public.library_series (title, summary, sort_order) values ('Three-part guide', 'Short.', 2) returning id into s2;
  insert into public.library_series (title, sort_order) values ('Nothing yet', 3) returning id into s3;
  insert into public.library_chapters (series_id, title, cover_path, sort_order) values (s1, 'Fearful bird', cov_c1, 1) returning id into c1;
  insert into public.library_chapters (series_id, title, cover_path, sort_order) values (s1, 'Targeting', cov_c2, 2) returning id into c2;
  insert into public.library_chapters (series_id, title, sort_order) values (s1, 'Hands', 3) returning id into c3;
  -- A chapter alone fills in its series.
  insert into public.library_resources (title, summary, resource_type, topics, external_url, chapter_id, episode_number, status)
  values ('Fear of the dark', 'Night light.', 'video', array['training'], 'https://example.com/1', c1, 2, 'published') returning id into e1;
  insert into public.library_resources (title, summary, resource_type, topics, external_url, series_id, chapter_id, episode_number, status)
  values ('First target', 'A chopstick.', 'video', array['training'], 'https://example.com/2', s1, c2, 1, 'published') returning id into e2;
  insert into public.library_resources (title, summary, resource_type, topics, series_id, chapter_id, episode_number, status)
  values ('Hands, draft', 'Soon.', 'guide', array['training'], s1, c3, 1, 'draft') returning id into d1;
  insert into public.library_resources (title, summary, resource_type, topics, series_id, episode_number, status)
  values ('Part one', 'Start here.', 'guide', array['diet'], s2, 1, 'published') returning id into p1;
  insert into public.library_resources (title, summary, resource_type, topics, status)
  values ('A plain guide', 'No series.', 'guide', array['diet'], 'published') returning id into e3;
  reset role;
  ok := ok and (select title from public.library_series where id = s1) = 'Kya''s journey';
  ok := ok and (select series_id from public.library_resources where id = e1) = s1;
  ok := ok and (select series_name from public.library_resources where id = e1) = 'Kya''s journey';
  if ok then passed := passed + 1; else failed := array_append(failed, 'admin creates; chapter fills series; name mirrored'); end if;

  -- 2) Links hold: a chapter of another series is refused; a chapter can't
  --    move series; renaming a series renames the mirror.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  set local role authenticated;
  denied := false; begin update public.library_resources set series_id = s2 where id = e1; exception when check_violation then denied := true; end; ok := ok and denied;
  denied := false; begin update public.library_chapters set series_id = s2 where id = c1; exception when check_violation then denied := true; end; ok := ok and denied;
  update public.library_series set title = 'Kya''s Journey' where id = s1;
  ok := ok and (select series_name from public.library_resources where id = e2) = 'Kya''s Journey';
  -- Taken out of its series: no name, no chapter, no episode number.
  update public.library_resources set series_id = null, chapter_id = null where id = p1;
  select series_name, episode_number into r from public.library_resources where id = p1;
  ok := ok and r.series_name is null and r.episode_number is null;
  update public.library_resources set series_id = s2, episode_number = 1 where id = p1;
  ok := ok and (select series_name from public.library_resources where id = p1) = 'Three-part guide';
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'chapter and series links; rename follows'); end if;

  -- 3) Episode numbers are per chapter: episode 1 in two chapters is fine;
  --    two published episode 2s in one chapter aren't.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update public.library_resources set episode_number = 1 where id = e1;
  update public.library_resources set episode_number = 2 where id = e1;
  denied := false; begin
    insert into public.library_resources (title, summary, resource_type, topics, chapter_id, episode_number, status)
    values ('Clash', 'x', 'guide', array['training'], c1, 2, 'published');
  exception when unique_violation then denied := true; end; ok := ok and denied;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'episode numbers per chapter'); end if;

  -- 4) A series or chapter with a resource in it can't be deleted; an empty one can.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  set local role authenticated;
  denied := false; begin delete from public.library_chapters where id = c1; exception when foreign_key_violation then denied := true; end; ok := ok and denied;
  denied := false; begin delete from public.library_series where id = s2; exception when foreign_key_violation then denied := true; end; ok := ok and denied;
  delete from public.library_series where id = s3; get diagnostics n = row_count; ok := ok and n = 1;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'only empty series and chapters delete'); end if;

  -- 5) Signed out: nothing at all.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
  denied := false; begin perform 1 from public.library_series; exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  denied := false; begin perform 1 from public.library_chapters; exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  denied := false; begin perform public.flock_library_series_detail(s1); exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'signed out: nothing'); end if;

  -- 6) A free user, and (while the gate is admins only) a member: no rows, no
  --    detail, no writes, no cover files.
  ok := true;
  for i in 1..2 loop
    perform set_config('request.jwt.claims', json_build_object('sub', case when i = 1 then fr else mb end, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into n from public.library_series; ok := ok and n = 0;
    select count(*) into n from public.library_chapters; ok := ok and n = 0;
    ok := ok and public.flock_library_series_detail(s1) is null;
    ok := ok and not private.library_file_readable(cov_s1);
    denied := false; begin insert into public.library_series (title) values ('Sneaky'); exception when insufficient_privilege then denied := true; end; ok := ok and denied;
    update public.library_series set title = 'Taken' where id = s1; get diagnostics n = row_count; ok := ok and n = 0;
    reset role;
  end loop;
  if ok then passed := passed + 1; else failed := array_append(failed, 'free user and pre-opening member: nothing'); end if;

  -- 7) An admin: the detail lists every chapter (empty ones too) and only
  --    published episodes; search carries the series fields and the picture
  --    fallbacks; old ?name= links find the series.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  set local role authenticated;
  j := public.flock_library_series_detail(s1);
  ok := ok and j->>'title' = 'Kya''s Journey' and jsonb_array_length(j->'chapters') = 3 and jsonb_array_length(j->'episodes') = 2;
  ok := ok and (j->'chapters'->0->>'id')::uuid = c1;
  select * into r from public.flock_library_search(null, null, null, 100) where id = e2;
  ok := ok and r.series_id = s1 and r.chapter_id = c2 and r.series_title = 'Kya''s Journey' and r.series_count = 2
         and r.series_cover_path = cov_s1 and r.series_first_chapter_cover_path = cov_c1 and r.series_first_episode_id = e1;
  select * into r from public.flock_library_search_many(null, null, null, 'newest') where id = e2;
  ok := ok and r.series_id = s1 and r.series_title = 'Kya''s Journey' and r.series_count = 2 and r.series_first_episode_id = e1;
  select * into r from public.flock_library_search(null, null, null, 100) where id = e3;
  ok := ok and r.series_id is null and r.series_count is null;
  select * into r from public.flock_library_resource(e1);
  ok := ok and r.series_id = s1 and r.chapter_id = c1 and r.chapter_title = 'Fearful bird';
  ok := ok and public.flock_library_series_id('  kya''s   journey') = s1;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'admin: detail, search fields, old links'); end if;

  -- 8) Once the gate opens to members (simulated, rolled back): a member sees
  --    the series and chapters with a published episode, not the empty or
  --    draft-only chapter, its covers but not the hidden chapter's, and can't
  --    write. A free user still sees nothing.
  create or replace function public.flock_enabled()
  returns boolean language sql stable security invoker set search_path = ''
  as $f$ select private.can_use_flock(auth.uid()) and private.flock_ui_on(); $f$;
  update public.library_chapters set cover_path = cov_c3 where id = c3;
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', mb, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.library_series; ok := ok and n = 2;
  select count(*) into n from public.library_chapters; ok := ok and n = 2;
  j := public.flock_library_series_detail(s1);
  ok := ok and jsonb_array_length(j->'chapters') = 2 and jsonb_array_length(j->'episodes') = 2;
  ok := ok and private.library_file_readable(cov_s1) and private.library_file_readable(cov_c1);
  ok := ok and not private.library_file_readable(cov_c3);
  update public.library_chapters set title = 'Taken' where id = c1; get diagnostics n = row_count; ok := ok and n = 0;
  delete from public.library_series where id = s1; get diagnostics n = row_count; ok := ok and n = 0;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', fr, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.library_series; ok := ok and n = 0;
  ok := ok and public.flock_library_series_detail(s1) is null;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'gate open to members: live series only, read only'); end if;

  raise exception 'FLOCK LIBRARY SERIES CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, ', ') else '' end;
end $$;
