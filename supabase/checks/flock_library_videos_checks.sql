-- Verification for 20261129003000_flock_library_videos.
--
-- Self-contained and leaves nothing behind: an admin, a Flock member, a free
-- user, and signed-out access; a published two-episode video series and a
-- draft episode. Checks that library_videos is out of every app user's reach,
-- that a resource may point only at a registered upload, the new publish rule
-- (a video needs an upload or a link), series names and episode numbers, the
-- series function and the new search fields, and who reads them (the gate
-- decides; free users and signed-out visitors never). Then rolls back.
--   "FLOCK LIBRARY VIDEO CHECKS: n passed, 0 failed"           → all good
--   "FLOCK LIBRARY VIDEO CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
do $$
declare
  ad uuid := gen_random_uuid();
  mb uuid := gen_random_uuid();
  fr uuid := gen_random_uuid();
  e1 uuid; e2 uuid; e3 uuid; g uuid;
  uid1 text := 'a1' || replace(gen_random_uuid()::text, '-', '');
  uid2 text := 'a2' || replace(gen_random_uuid()::text, '-', '');
  uid3 text := 'a3' || replace(gen_random_uuid()::text, '-', '');
  passed int := 0; failed text[] := '{}';
  ok boolean; n int; denied boolean; r record;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', x, 'authenticated', 'authenticated', x::text || '@checks.invalid', '{}', '{}', now(), now()
  from unnest(array[ad, mb, fr]) as x;
  insert into public.user_roles (user_id, role) values (ad, 'admin');
  insert into public.entitlements (user_id, plan, status, source, starts_at) values (mb, 'comp', 'active', 'manual', now() - interval '1 day');
  update public.flock_settings set ui_enabled = true where id;
  delete from public.library_resources;
  -- What createLibraryVideoUpload writes (service role) before the upload starts.
  insert into public.library_videos (uid, created_by) values (uid1, ad), (uid2, ad), (uid3, ad);

  insert into public.library_resources (title, summary, body, resource_type, topics, video_ref, series_name, episode_number, status)
  values ('Meet Kya', 'Where it started.', 'Kya came home in March.', 'video', array['training'], 'cfstream:' || uid1, '  Kya''s   story ', 1, 'published')
  returning id into e1;
  insert into public.library_resources (title, summary, body, resource_type, topics, video_ref, series_name, episode_number, status)
  values ('Kya''s fear of the dark', 'A night light, and patience.', 'Night frights are common.', 'video', array['training'], 'cfstream:' || uid2, 'kya''s story', 2, 'published')
  returning id into e2;
  insert into public.library_resources (title, summary, resource_type, topics, video_ref, series_name, episode_number, status)
  values ('Episode three, not ready', 'Soon.', 'video', array['training'], 'cfstream:' || uid3, 'Kya''s story', 3, 'draft')
  returning id into e3;
  insert into public.library_resources (title, summary, resource_type, topics, status)
  values ('A plain guide', 'No series.', 'guide', array['diet'], 'published')
  returning id into g;

  -- 1) Signed out: no library_videos, no series function.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
  denied := false; begin perform 1 from public.library_videos; exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  denied := false; begin perform * from public.flock_library_series('Kya''s story'); exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'signed out: nothing'); end if;

  -- 2) A free user: no library_videos, no series, no video refs.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', fr, 'role', 'authenticated')::text, true);
  set local role authenticated;
  denied := false; begin perform 1 from public.library_videos; exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  select count(*) into n from public.flock_library_series('Kya''s story'); ok := ok and n = 0;
  select count(*) into n from public.library_resources where video_ref is not null; ok := ok and n = 0;
  select count(*) into n from public.flock_library_resource(e2); ok := ok and n = 0;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'free user: nothing'); end if;

  -- 3) Even an admin can't read or write library_videos (service role only).
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  set local role authenticated;
  denied := false; begin perform 1 from public.library_videos; exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  denied := false; begin insert into public.library_videos (uid) values ('zz' || replace(gen_random_uuid()::text, '-', '')); exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'library_videos: service role only'); end if;

  -- 4) A resource may point only at a registered upload (never a care clip or
  --    any other video), and the reference has to look like one.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  set local role authenticated;
  denied := false; begin
    update public.library_resources set video_ref = 'cfstream:notregistered0001' where id = g;
  exception when check_violation then denied := true; end; ok := ok and denied;
  denied := false; begin
    update public.library_resources set video_ref = 'https://example.com/v.mp4' where id = g;
  exception when check_violation then denied := true; end; ok := ok and denied;
  -- Saving other fields of a resource keeps its (registered) video.
  update public.library_resources set summary = 'Where it all started.' where id = e1;
  ok := ok and (select video_ref from public.library_resources where id = e1) = 'cfstream:' || uid1;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'video_ref: registered uploads only'); end if;

  -- 5) Publish rules: a video needs an upload or a link; a link needs its link.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  set local role authenticated;
  denied := false; begin insert into public.library_resources (title, summary, topics, resource_type, status) values ('V', 'x', array['training'], 'video', 'published'); exception when check_violation then denied := true; end; ok := ok and denied;
  denied := false; begin insert into public.library_resources (title, summary, topics, resource_type, status) values ('L', 'x', array['training'], 'link', 'published'); exception when check_violation then denied := true; end; ok := ok and denied;
  insert into public.library_resources (title, summary, topics, resource_type, external_url, status) values ('Linked video', 'x', array['training'], 'video', 'https://vimeo.com/1', 'published');
  delete from public.library_resources where title = 'Linked video';
  -- An uploaded video can be saved as a draft with no summary or topic yet.
  insert into public.library_resources (title, resource_type, video_ref) values ('Rough cut', 'video', 'cfstream:' || uid3);
  delete from public.library_resources where title = 'Rough cut';
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'publish rules for videos and links'); end if;

  -- 6) Series names are tidied; an episode number needs a series; two
  --    published episodes of one series (any spelling) can't share a number.
  ok := true;
  ok := ok and (select series_name from public.library_resources where id = e1) = 'Kya''s story';
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  set local role authenticated;
  denied := false; begin update public.library_resources set episode_number = 4 where id = g; exception when check_violation then denied := true; end; ok := ok and denied;
  update public.library_resources set series_name = '   ' where id = g;
  ok := ok and (select series_name from public.library_resources where id = g) is null;
  denied := false; begin update public.library_resources set episode_number = 1000 where id = e1; exception when check_violation then denied := true; end; ok := ok and denied;
  -- A draft may share a number while it's being sorted out; publishing it can't.
  update public.library_resources set episode_number = 2 where id = e3;
  denied := false; begin update public.library_resources set status = 'published' where id = e3; exception when unique_violation then denied := true; end; ok := ok and denied;
  update public.library_resources set episode_number = 3 where id = e3;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'series names and episode numbers'); end if;

  -- 7) The gate decides. Today it's admins only, so a member reads nothing.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', mb, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.flock_library_series('Kya''s story'); ok := ok and n = 0;
  select count(*) into n from public.library_resources where video_ref is not null; ok := ok and n = 0;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'gate still admins only: a member reads nothing'); end if;

  -- 8) An admin: the series function lists published episodes in order, any
  --    spelling; search and the detail carry the new fields; search finds the
  --    series name.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := ok and array(select x.id from public.flock_library_series('  KYA''S   story') x) = array[e1, e2];
  select * into r from public.flock_library_search(null, 'video', null, 100) where id = e2;
  -- Each episode keeps its own spelling (e2 was saved as "kya's story"); any spelling counts as the same series.
  ok := ok and r.has_video and r.series_name = 'kya''s story' and r.episode_number = 2 and r.series_count = 2;
  select * into r from public.flock_library_search(null, 'guide', null, 100) where id = g;
  ok := ok and not r.has_video and r.series_name is null and r.series_count is null;
  select * into r from public.flock_library_resource(e2);
  ok := ok and r.has_video and r.series_name = 'kya''s story' and r.episode_number = 2;
  ok := ok and (select count(*) from public.flock_library_search('kya''s story', null, null, 100)) = 2;
  select count(*) into n from public.flock_library_resource(e3); ok := ok and n = 0;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'series function and search fields'); end if;

  -- 9) Once the gate opens to members (simulated, rolled back): a member reads
  --    the published episodes and their video refs (which play nothing on
  --    their own: every upload requires signed links), never the draft, and
  --    can't write. A free user still reads nothing.
  create or replace function public.flock_enabled()
  returns boolean language sql stable security invoker set search_path = ''
  as $f$ select private.can_use_flock(auth.uid()) and private.flock_ui_on(); $f$;
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', mb, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.flock_library_series('Kya''s story'); ok := ok and n = 2;
  select count(*) into n from public.library_resources where id = e3; ok := ok and n = 0;
  update public.library_resources set video_ref = null where id = e1; get diagnostics n = row_count; ok := ok and n = 0;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', fr, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.flock_library_series('Kya''s story'); ok := ok and n = 0;
  reset role;
  ok := ok and (select video_ref from public.library_resources where id = e1) = 'cfstream:' || uid1;
  if ok then passed := passed + 1; else failed := array_append(failed, 'gate open to members: published episodes only, read only'); end if;

  raise exception 'FLOCK LIBRARY VIDEO CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, ', ') else '' end;
end $$;
