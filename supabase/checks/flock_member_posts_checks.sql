-- Verification for 20261128230000_flock_member_posts (backlog CR2).
--
-- Self-contained and leaves nothing behind: members A and B in Great Lakes,
-- C in Texas, and a free user. A has a Flock talk post, a chapter post and a
-- Do good post still waiting for review. Raises at the end so everything
-- rolls back.
--   "FLOCK MEMBER POSTS CHECKS: n passed, 0 failed"           → all good
--   "FLOCK MEMBER POSTS CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
do $$
declare
  a  uuid := gen_random_uuid();
  b  uuid := gen_random_uuid();
  c  uuid := gen_random_uuid();
  fr uuid := gen_random_uuid();
  p_learn uuid := gen_random_uuid();
  p_chapter uuid := gen_random_uuid();
  p_good uuid := gen_random_uuid();
  passed int := 0; failed text[] := '{}';
  ok boolean; denied boolean;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', x, 'authenticated', 'authenticated', x::text || '@checks.invalid', '{}', '{}', now(), now()
  from unnest(array[a, b, c, fr]) as x;
  insert into public.flock_guideline_agreements (user_id, version)
  select u.id, public.current_guidelines_version() from auth.users u where u.email like '%@checks.invalid'
  on conflict do nothing;
  insert into public.entitlements (user_id, plan, status, source, starts_at)
  select x, 'comp', 'active', 'manual', now() - interval '1 day' from unnest(array[a, b, c]) as x;
  insert into public.flock_profiles (user_id, display_name, region_slug, setup_completed_at) values
    (a, 'Alex R.', 'great-lakes', now()), (b, 'Blake S.', 'great-lakes', now()), (c, 'Casey T.', 'texas', now());
  insert into public.flock_posts (id, author_id, space, region_slug, body, status, created_at) values
    (p_learn, a, 'learn', null, 'Kiwi stepped up today.', 'live', now() - interval '3 hours'),
    (p_chapter, a, 'chapter', 'great-lakes', 'Anyone near Ann Arbor?', 'live', now() - interval '2 hours'),
    (p_good, a, 'good', null, 'Our rescue needs pellets.', 'pending', now() - interval '1 hour');

  -- 1) The author sees all three, newest first, their pending post included.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := (select array_agg(post_id order by created_at desc) from public.flock_member_posts(a)) = array[p_good, p_chapter, p_learn];
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'your own posts, pending included'); end if;

  -- 2) A member of the same chapter sees the live ones, not the pending one.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := (select array_agg(post_id) from public.flock_member_posts(a)) = array[p_chapter, p_learn];
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'others see live posts only'); end if;

  -- 3) A member of another chapter doesn't see the chapter post.
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := (select array_agg(post_id) from public.flock_member_posts(a)) = array[p_learn];
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'chapter posts stay in the chapter'); end if;

  -- 4) Paging: a limit and p_before.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := (select array_agg(post_id) from public.flock_member_posts(a, null, 1)) = array[p_good]
    and (select array_agg(post_id) from public.flock_member_posts(a, now() - interval '90 minutes', 20)) = array[p_chapter, p_learn];
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'pages newest first'); end if;

  -- 5) Blocking, both ways: B blocks A. B sees none of A's posts, and A sees
  --    none of B's.
  insert into public.flock_posts (author_id, space, body) values (b, 'learn', 'Mango learned to wave.');
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.flock_block(a, true);
  ok := not exists (select 1 from public.flock_member_posts(a));
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := ok and not exists (select 1 from public.flock_member_posts(b));
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'blocking hides posts both ways'); end if;

  -- 6) A free account and a signed-out visitor are refused.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', fr, 'role', 'authenticated')::text, true);
  set local role authenticated;
  denied := false; begin perform 1 from public.flock_member_posts(a); exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
  denied := false; begin perform 1 from public.flock_member_posts(a); exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'free accounts and signed-out visitors refused'); end if;

  -- 7) The same fields as the Feed, so the app reads both the same way.
  ok := pg_get_function_result('public.flock_member_posts(uuid, timestamptz, integer)'::regprocedure)
          = pg_get_function_result('public.flock_feed(text, timestamptz, integer)'::regprocedure);
  if ok then passed := passed + 1; else failed := array_append(failed, 'same fields as flock_feed'); end if;

  raise exception 'FLOCK MEMBER POSTS CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, ', ') else '' end;
end $$;
