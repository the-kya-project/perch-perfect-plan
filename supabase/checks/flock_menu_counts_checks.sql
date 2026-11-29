-- Verification for 20261129013000_flock_menu_counts (backlog CR3).
--
-- Self-contained and leaves nothing behind: members A, B and D in Great Lakes,
-- C in Texas, and a free user. A is the one looking at the menu; A blocks D.
-- Raises at the end so everything rolls back.
--   "FLOCK MENU COUNTS CHECKS: n passed, 0 failed"           → all good
--   "FLOCK MENU COUNTS CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
do $$
declare
  a  uuid := gen_random_uuid();
  b  uuid := gen_random_uuid();
  c  uuid := gen_random_uuid();
  d  uuid := gen_random_uuid();
  fr uuid := gen_random_uuid();
  bb uuid := gen_random_uuid();
  j  uuid;
  r  record;
  passed int := 0; failed text[] := '{}';
  ok boolean; denied boolean;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', x, 'authenticated', 'authenticated', x::text || '@checks.invalid', '{}', '{}', now(), now()
  from unnest(array[a, b, c, d, fr]) as x;
  insert into public.flock_guideline_agreements (user_id, version)
  select u.id, public.current_guidelines_version() from auth.users u where u.email like '%@checks.invalid'
  on conflict do nothing;
  insert into public.entitlements (user_id, plan, status, source, starts_at)
  select x, 'comp', 'active', 'manual', now() - interval '1 day' from unnest(array[a, b, c, d]) as x;
  insert into public.flock_profiles (user_id, display_name, region_slug, setup_completed_at) values
    (a, 'Alex R.', 'great-lakes', now()), (b, 'Blake S.', 'great-lakes', now()),
    (c, 'Casey T.', 'texas', now()), (d, 'Dana W.', 'great-lakes', now());
  update public.journey_settings set audience = 'everyone';

  -- A blocks D before anything is posted.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.flock_block(d, true);
  reset role;

  insert into public.flock_posts (author_id, space, region_slug, body, status, created_at) values
    (b, 'start', null, 'Hi, I''m Blake and this is Mango.', 'live', now() - interval '2 hours'),
    (b, 'learn', null, 'Mango learned to wave.', 'live', now() - interval '2 hours'),
    (a, 'learn', null, 'Kiwi stepped up today.', 'live', now() - interval '2 hours'),
    (d, 'learn', null, 'Pepper rang the bell.', 'live', now() - interval '2 hours'),
    (b, 'learn', null, 'An old one.', 'live', now() - interval '8 days'),
    (b, 'good', null, 'Our rescue needs pellets.', 'live', now() - interval '2 hours'),
    (b, 'good', null, 'Still waiting for review.', 'pending', now() - interval '2 hours'),
    (b, 'chapter', 'great-lakes', 'Anyone near Ann Arbor?', 'live', now() - interval '2 hours'),
    (c, 'chapter', 'texas', 'Anyone near Austin?', 'live', now() - interval '2 hours');
  insert into public.flock_events (region_slug, title, starts_at, mode, status, created_by, created_at) values
    ('great-lakes', 'Saturday meetup', now() + interval '3 days', 'online', 'live', b, now() - interval '1 hour'),
    ('great-lakes', 'Suggested meetup', now() + interval '4 days', 'online', 'pending', b, now() - interval '1 hour'),
    ('great-lakes', 'Last month''s meetup', now() - interval '1 day', 'online', 'live', b, now() - interval '2 hours');

  -- 1) Nothing opened yet: the last 7 days, others' live posts only. Your own,
  --    a blocked member's, a pending Do good post and an 8-day-old post don't
  --    count; another chapter's post doesn't; the chapter counts its post and
  --    its upcoming live event.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.flock_menu_counts();
  reset role;
  ok := r.start = 1 and r.learn = 1 and r.good = 1 and r.journeys = 0 and r.chapter = 2;
  if ok then passed := passed + 1; else failed := array_append(failed, 'counts others'' visible posts only (got ' || row(r.*)::text || ')'); end if;

  -- 2) Blocking works both ways: D, whom A blocked, counts B's post but not A's.
  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.flock_menu_counts();
  reset role;
  ok := r.learn = 1;
  if ok then passed := passed + 1; else failed := array_append(failed, 'blocks hide posts both ways (got ' || row(r.*)::text || ')'); end if;

  -- 3) Opening a space clears it; only later posts count again.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.flock_mark_seen('learn');
  perform public.flock_mark_seen('chapter');
  select * into r from public.flock_menu_counts();
  ok := r.learn = 0 and r.chapter = 0 and r.start = 1;
  reset role;
  insert into public.flock_posts (author_id, space, body, status, created_at)
    values (b, 'learn', 'Mango tried the foraging box.', 'live', now() + interval '1 minute');
  set local role authenticated;
  select * into r from public.flock_menu_counts();
  ok := ok and r.learn = 1;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'flock_mark_seen clears an area (got ' || row(r.*)::text || ')'); end if;

  -- 4) Counts stop at 10 (the menu shows "9+").
  insert into public.flock_posts (author_id, space, body, status, created_at)
  select b, 'start', 'Hello ' || g, 'live', now() - interval '1 hour' from generate_series(1, 12) g;
  set local role authenticated;
  select * into r from public.flock_menu_counts();
  reset role;
  ok := r.start = 10;
  if ok then passed := passed + 1; else failed := array_append(failed, 'counts stop at 10 (got ' || r.start || ')'); end if;

  -- 5) Journeys: updates on journeys you follow, while they're visible to you.
  insert into public.birds (id, owner_id, name, species) values (bb, b, 'Mango', 'Sun conure');
  insert into public.clip_assets (uid, bird_id) values ('menuclip0001', bb), ('menuclip0002', bb);
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  j := public.journey_start(bb, 'recall', null, null, null, 'most_days', 'community', null);
  perform public.journey_post_update(j, 'cfstream:menuclip0001', 'all_in', 'First recall!', false);
  perform public.journey_post_update(j, 'cfstream:menuclip0002', 'all_in', 'Across the room.', false);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.flock_menu_counts();
  ok := r.journeys = 0; -- not following yet
  perform public.journey_follow(j, true);
  select * into r from public.flock_menu_counts();
  ok := ok and r.journeys = 2;
  reset role;
  -- The journey turns "Just me": nothing of it is counted outside the household.
  update public.journeys set visibility = 'private' where id = j;
  set local role authenticated;
  select * into r from public.flock_menu_counts();
  ok := ok and r.journeys = 0;
  reset role;
  update public.journeys set visibility = 'community' where id = j;
  set local role authenticated;
  perform public.flock_mark_seen('journeys');
  select * into r from public.flock_menu_counts();
  ok := ok and r.journeys = 0;
  reset role;
  -- B's own counts never include B's updates.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.journey_follow(j, true);
  select * into r from public.flock_menu_counts();
  ok := ok and r.journeys = 0;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'journeys count followed, visible updates (got ' || row(r.*)::text || ')'); end if;

  -- 6) flock_seen: own rows only, and no direct writes.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := not exists (select 1 from public.flock_seen where user_id = a);
  denied := false;
  begin insert into public.flock_seen (user_id, area) values (b, 'start'); exception when insufficient_privilege then denied := true; end;
  ok := ok and denied;
  denied := false;
  begin perform public.flock_mark_seen('everything'); exception when invalid_parameter_value then denied := true; end;
  ok := ok and denied;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'flock_seen own rows, written only through flock_mark_seen'); end if;

  -- 7) A free account and a signed-out visitor are refused.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', fr, 'role', 'authenticated')::text, true);
  set local role authenticated;
  denied := false; begin perform 1 from public.flock_menu_counts(); exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  denied := false; begin perform public.flock_mark_seen('learn'); exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
  denied := false; begin perform 1 from public.flock_menu_counts(); exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  denied := false; begin perform public.flock_mark_seen('learn'); exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'free accounts and signed-out visitors refused'); end if;

  raise exception 'FLOCK MENU COUNTS CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, ', ') else '' end;
end $$;
