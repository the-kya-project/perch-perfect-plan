-- Verification for 20270102140000_flock_admins_no_hourly_limit.
--
-- Self-contained and leaves nothing behind: a member, a founder, a chapter
-- lead, an admin, a former admin and an admin who hasn't agreed to the
-- guidelines. Runs at the saved numbers (5 posts, 30 comments and 20 photos an
-- hour), through the same functions the app calls, then rolls back.
--   "FLOCK ADMIN LIMITS CHECKS: n passed, 0 failed"           → all good
--   "FLOCK ADMIN LIMITS CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
do $$
declare
  me uuid := gen_random_uuid();  -- an ordinary member
  fo uuid := gen_random_uuid();  -- a founder
  ld uuid := gen_random_uuid();  -- a chapter lead
  ad uuid := gen_random_uuid();  -- an admin
  ex uuid := gen_random_uuid();  -- a member who used to be an admin
  na uuid := gen_random_uuid();  -- an admin who hasn't agreed to the guidelines
  p0 uuid := gen_random_uuid();  -- the post everyone comments on
  who uuid; label text; ph text[]; i int;
  n_posts int; n_comments int; n_photos int; v_status text;
  passed int := 0; failed text[] := '{}';
  ok boolean; code text; msg text; det text;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', x, 'authenticated', 'authenticated', x::text || '@checks.invalid', '{}', '{}', now(), now()
  from unnest(array[me, fo, ld, ad, ex, na]) as x;
  insert into public.flock_guideline_agreements (user_id, version)
  select x, public.current_guidelines_version() from unnest(array[me, fo, ld, ad, ex]) as x
  on conflict do nothing;
  insert into public.user_roles (user_id, role) values (ad, 'admin'), (na, 'admin'), (ex, 'admin');
  insert into public.entitlements (user_id, plan, status, source, starts_at)
  select x, 'comp', 'active', 'manual', now() - interval '1 day' from unnest(array[me, fo, ex]) as x;
  insert into public.founding_claims (user_id, spot_number, region_slug)
  values (fo, (select coalesce(max(spot_number), 0) + 1 from public.founding_claims), 'great-lakes');
  insert into public.flock_profiles (user_id, display_name, region_slug, setup_completed_at) values
    (me, 'Alex R.', 'great-lakes', now()), (fo, 'Blake S.', 'great-lakes', now()), (ld, 'Priya S.', 'great-lakes', now()),
    (ad, 'Kya team', 'great-lakes', now()), (ex, 'Jo K.', 'great-lakes', now()), (na, 'Sky T.', 'great-lakes', now())
  on conflict (user_id) do update set display_name = excluded.display_name, region_slug = excluded.region_slug, setup_completed_at = now();
  -- Five photos each.
  insert into storage.objects (bucket_id, name)
  select 'flock-posts', x::text || '/' || gen_random_uuid()::text || '.jpg'
  from unnest(array[me, fo, ld, ad, ex, na]) as x, generate_series(1, 5);
  -- Posted two hours ago, so it counts toward nobody's hour.
  insert into public.flock_posts (id, author_id, space, body, status, created_at)
  values (p0, me, 'learn', 'A small win.', 'live', now() - interval '2 hours');
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.admin_set_chapter_lead(ld, true);
  reset role;
  delete from public.user_roles where user_id = ex;

  -- 1) The saved numbers are the ones everyone has today.
  ok := (select jsonb_object_agg(l.kind, l.per_hour) from public.flock_community_limits l)
        = '{"posts": 5, "comments": 30, "photos": 20}'::jsonb;
  if ok then passed := passed + 1; else failed := array_append(failed, 'the saved numbers are unchanged'); end if;

  -- 2) A member, a founder, a chapter lead and a former admin each get the full
  --    number and are stopped at the next one, with the same error (the app
  --    picks its message from the kind in DETAIL).
  for i in 1..4 loop
    who := (array[me, fo, ld, ex])[i];
    label := (array['member', 'founder', 'chapter lead', 'former admin'])[i];
    select array_agg(o.name) into ph from storage.objects o where o.bucket_id = 'flock-posts' and o.name like who::text || '/%';
    perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true);
    set local role authenticated;

    -- Five posts of four photos: the fifth post and the twentieth photo.
    for n in 1..5 loop
      perform * from public.flock_post_create('learn', null, 'Post ' || n, ph[1:4], null, false);
    end loop;
    code := null; msg := null; det := null;
    begin perform * from public.flock_post_create('learn', null, 'One more', '{}', null, false);
    exception when others then get stacked diagnostics code = returned_sqlstate, msg = message_text, det = pg_exception_detail; end;
    ok := (code = 'P0001' and msg = 'rate_limited' and det = 'posts') is true;
    if ok then passed := passed + 1; else failed := array_append(failed, label || ' stops at 5 posts'); end if;

    code := null; msg := null; det := null;
    begin perform public.flock_comment_create('post', p0, null, 'With a photo', ph[5], false);
    exception when others then get stacked diagnostics code = returned_sqlstate, msg = message_text, det = pg_exception_detail; end;
    ok := (code = 'P0001' and msg = 'rate_limited' and det = 'photos') is true;
    if ok then passed := passed + 1; else failed := array_append(failed, label || ' stops at 20 photos'); end if;

    for n in 1..30 loop
      perform public.flock_comment_create('post', p0, null, 'Comment ' || n, null, false);
    end loop;
    code := null; msg := null; det := null;
    begin perform public.flock_comment_create('post', p0, null, 'One more', null, false);
    exception when others then get stacked diagnostics code = returned_sqlstate, msg = message_text, det = pg_exception_detail; end;
    ok := (code = 'P0001' and msg = 'rate_limited' and det = 'comments') is true;
    if ok then passed := passed + 1; else failed := array_append(failed, label || ' stops at 30 comments'); end if;
    reset role;
  end loop;

  -- 3) An admin goes past each one: 8 posts and 35 comments, then more photos.
  select array_agg(o.name) into ph from storage.objects o where o.bucket_id = 'flock-posts' and o.name like ad::text || '/%';
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  set local role authenticated;
  code := null;
  begin
    for n in 1..8 loop
      perform * from public.flock_post_create('learn', null, 'Post ' || n, '{}', null, false);
    end loop;
  exception when others then get stacked diagnostics code = returned_sqlstate; end;
  reset role;
  select count(*) into n_posts from public.flock_posts where author_id = ad;
  if code is null and n_posts = 8 then passed := passed + 1; else failed := array_append(failed, 'an admin goes past 5 posts'); end if;

  set local role authenticated;
  code := null;
  begin
    for n in 1..35 loop
      perform public.flock_comment_create('post', p0, null, 'Comment ' || n, null, false);
    end loop;
  exception when others then get stacked diagnostics code = returned_sqlstate; end;
  reset role;
  select count(*) into n_comments from public.flock_comments where author_id = ad;
  if code is null and n_comments = 35 then passed := passed + 1; else failed := array_append(failed, 'an admin goes past 30 comments'); end if;

  -- Seven posts of four photos, and one on a comment: 29.
  set local role authenticated;
  code := null;
  begin
    for n in 1..7 loop
      perform * from public.flock_post_create('learn', null, 'Photos ' || n, ph[1:4], null, false);
    end loop;
    perform public.flock_comment_create('post', p0, null, 'With a photo', ph[5], false);
  exception when others then get stacked diagnostics code = returned_sqlstate; end;
  reset role;
  select coalesce(sum(cardinality(p.photo_paths)), 0) + (select count(*) from public.flock_comments c where c.author_id = ad and c.photo_path is not null)
    into n_photos from public.flock_posts p where p.author_id = ad;
  if code is null and n_photos = 29 then passed := passed + 1; else failed := array_append(failed, 'an admin goes past 20 photos'); end if;

  -- 4) Every other rule still holds for an admin.
  set local role authenticated;
  code := null; msg := null;
  begin perform * from public.flock_post_create('learn', null, 'Five photos', ph[1:5], null, false);
  exception when others then get stacked diagnostics code = returned_sqlstate, msg = message_text; end;
  ok := (code = '22023' and msg = 'up to four photos') is true;
  if ok then passed := passed + 1; else failed := array_append(failed, 'an admin is still held to four photos a post'); end if;

  v_status := null;
  select c.status into v_status from public.flock_post_create('good', null, 'The rescue needs pellets.', '{}', null, false) c;
  if v_status = 'pending' then passed := passed + 1; else failed := array_append(failed, 'an admin''s Do good post still waits for review'); end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', na, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := true;
  code := null; msg := null;
  begin perform * from public.flock_post_create('learn', null, 'Hello', '{}', null, false);
  exception when others then get stacked diagnostics code = returned_sqlstate, msg = message_text; end;
  ok := ok and (code = '42501' and msg = 'guidelines_required') is true;
  code := null; msg := null;
  begin perform public.flock_comment_create('post', p0, null, 'Hello', null, false);
  exception when others then get stacked diagnostics code = returned_sqlstate, msg = message_text; end;
  ok := ok and (code = '42501' and msg = 'guidelines_required') is true;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'an admin still has to agree to the guidelines'); end if;

  -- 5) App users still can't call the limit check themselves.
  ok := not has_function_privilege('authenticated', 'private.flock_check_rate(uuid, text, integer)', 'execute')
    and not has_function_privilege('anon', 'private.flock_check_rate(uuid, text, integer)', 'execute');
  if ok then passed := passed + 1; else failed := array_append(failed, 'app users cannot call the limit check'); end if;

  raise exception 'FLOCK ADMIN LIMITS CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, ', ') else '' end;
end $$;
