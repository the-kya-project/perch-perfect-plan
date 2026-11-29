-- Verification for 20261129040000_flock_story_row (backlog CR4).
--
-- Self-contained and leaves nothing behind: members A (looking at the Feed),
-- B, C and D, and a free user. A has an open Recall journey; A blocks D.
-- Raises at the end so everything rolls back.
--   "FLOCK STORY ROW CHECKS: n passed, 0 failed"           → all good
--   "FLOCK STORY ROW CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
do $$
declare
  a  uuid := gen_random_uuid();
  b  uuid := gen_random_uuid();
  c  uuid := gen_random_uuid();
  d  uuid := gen_random_uuid();
  fr uuid := gen_random_uuid();
  ba uuid := gen_random_uuid();
  bb uuid := gen_random_uuid();
  bc uuid := gen_random_uuid();
  bd uuid := gen_random_uuid();
  ja uuid; jb uuid; jc uuid; jc2 uuid; jp uuid; jd uuid;
  u2 uuid;
  ids uuid[];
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

  insert into public.birds (id, owner_id, name, species) values
    (ba, a, 'Kiwi', 'Budgie'), (bb, b, 'Mango', 'Sun conure'), (bc, c, 'Pepper', 'Cockatiel'), (bd, d, 'Rio', 'Quaker');
  insert into public.clip_assets (uid, bird_id) values
    ('storyclip0001', ba), ('storyclip0002', bb), ('storyclip0003', bc), ('storyclip0004', bc),
    ('storyclip0005', bb), ('storyclip0006', bd);

  -- A blocks D.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.flock_block(d, true);
  ja := public.journey_start(ba, 'recall', null, null, null, 'most_days', 'community', null);
  perform public.journey_post_update(ja, 'cfstream:storyclip0001', 'all_in', 'Kiwi came over.', false);
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  jb := public.journey_start(bb, 'recall', null, null, null, 'most_days', 'community', null);
  perform public.journey_post_update(jb, 'cfstream:storyclip0002', 'all_in', 'First recall!', false);
  jp := public.journey_start(bb, 'step-up', null, null, null, 'most_days', 'private', null);
  perform public.journey_post_update(jp, 'cfstream:storyclip0005', 'all_in', 'Just for us.', false);
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  jc := public.journey_start(bc, 'step-up', null, null, null, 'most_days', 'community', null);
  perform public.journey_post_update(jc, 'cfstream:storyclip0003', 'all_in', 'Stepped up.', false);
  jc2 := public.journey_start(bc, 'recall', null, null, null, 'most_days', 'community', null);
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role', 'authenticated')::text, true);
  set local role authenticated;
  jd := public.journey_start(bd, 'recall', null, null, null, 'most_days', 'community', null);
  perform public.journey_post_update(jd, 'cfstream:storyclip0006', 'all_in', 'Rio flew over.', false);
  reset role;

  -- 1) Following nothing: community journeys with a clip, a skill A is working
  --    on (Recall) first. Never A's own, a "Just me" one, one without a clip,
  --    or a blocked member's. Both have unseen clips.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select array_agg(s.journey_id) into ids from public.journey_story_row(12) s;
  ok := ids = array[jb, jc];
  ok := ok and (select bool_and(s.unseen and s.source = 'community' and s.latest_update_id is not null) from public.journey_story_row(12) s);
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'community fill: visible, with a clip, your skills first (got ' || coalesce(ids::text, 'none') || ')'); end if;

  -- 2) Journeys you follow come first, even without a clip.
  set local role authenticated;
  perform public.journey_follow(jc, true);
  perform public.journey_follow(jc2, true);
  select array_agg(s.journey_id) into ids from public.journey_story_row(12) s where s.source = 'following';
  ok := ids is not null and array_length(ids, 1) = 2 and jc = any (ids) and jc2 = any (ids);
  select array_agg(s.journey_id) into ids from public.journey_story_row(12) s;
  ok := ok and ids[3] = jb and array_length(ids, 1) = 3;
  select * into r from public.journey_story_row(12) s where s.journey_id = jc2;
  ok := ok and r.latest_update_id is null and not r.unseen;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'followed journeys first (got ' || coalesce(ids::text, 'none') || ')'); end if;

  -- 3) Opening the stories clears the ring; a newer clip brings it back.
  set local role authenticated;
  perform public.journey_story_mark_seen(jc);
  select * into r from public.journey_story_row(12) s where s.journey_id = jc;
  ok := not r.unseen;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  u2 := public.journey_post_update(jc, 'cfstream:storyclip0004', 'all_in', 'Again!', false);
  reset role;
  update public.journey_updates set created_at = now() + interval '1 minute' where id = u2;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.journey_story_row(12) s where s.journey_id = jc;
  ok := ok and r.unseen and r.latest_update_id = u2;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'journey_story_mark_seen clears the ring until a newer clip'); end if;

  -- 4) The limit holds.
  set local role authenticated;
  ok := (select count(*) from public.journey_story_row(1)) = 1;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'the limit holds'); end if;

  -- 5) A "Just me" journey outside the household and a blocked member's can't
  --    be marked, and the table is own rows only with no direct writes.
  set local role authenticated;
  denied := false; begin perform public.journey_story_mark_seen(jp); exception when no_data_found then denied := true; end; ok := denied;
  denied := false; begin perform public.journey_story_mark_seen(jd); exception when no_data_found then denied := true; end; ok := ok and denied;
  denied := false; begin insert into public.journey_story_seen (user_id, journey_id) values (a, jb); exception when insufficient_privilege then denied := true; end;
  ok := ok and denied;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := ok and not exists (select 1 from public.journey_story_seen where user_id = a);
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'marking needs a visible journey; own rows only, no direct writes'); end if;

  -- 6) A free account and a signed-out visitor are refused.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', fr, 'role', 'authenticated')::text, true);
  set local role authenticated;
  denied := false; begin perform 1 from public.journey_story_row(12); exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  denied := false; begin perform public.journey_story_mark_seen(jb); exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
  denied := false; begin perform 1 from public.journey_story_row(12); exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  denied := false; begin perform public.journey_story_mark_seen(jb); exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'free accounts and signed-out visitors refused'); end if;

  raise exception 'FLOCK STORY ROW CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, ', ') else '' end;
end $$;
