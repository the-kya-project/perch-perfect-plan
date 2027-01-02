-- Verification for 20270102120000_flock_post_pins.
--
-- Self-contained and leaves nothing behind: an admin, members A and B, and a
-- free user. Raises at the end so everything rolls back.
--   "FLOCK POST PINS CHECKS: n passed, 0 failed"           → all good
--   "FLOCK POST PINS CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
do $$
declare
  ad uuid := gen_random_uuid();
  a  uuid := gen_random_uuid();
  b  uuid := gen_random_uuid();
  fr uuid := gen_random_uuid();
  s1 uuid := gen_random_uuid(); s2 uuid := gen_random_uuid(); s3 uuid := gen_random_uuid();
  l1 uuid := gen_random_uuid(); ch uuid := gen_random_uuid();
  g1 uuid := gen_random_uuid(); g2 uuid := gen_random_uuid(); g3 uuid := gen_random_uuid();
  gp uuid := gen_random_uuid();
  passed int := 0; failed text[] := '{}';
  ok boolean; msg text; n_before int; r record;
  as_admin text; as_a text; as_b text; as_free text;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', u::text || '@checks.invalid', '{}', '{}', now(), now()
  from unnest(array[ad, a, b, fr]) as u;
  insert into public.user_roles (user_id, role) values (ad, 'admin');
  insert into public.flock_guideline_agreements (user_id, version)
  select u.id, public.current_guidelines_version() from auth.users u where u.email like '%@checks.invalid'
  on conflict do nothing;
  insert into public.entitlements (user_id, plan, status, source, starts_at)
  select u, 'comp', 'active', 'manual', now() - interval '1 day' from unnest(array[a, b]) as u;
  insert into public.flock_profiles (user_id, display_name, region_slug, setup_completed_at) values
    (ad, 'Kya team', 'great-lakes', now()), (a, 'Alex R.', 'great-lakes', now()), (b, 'Blake S.', 'great-lakes', now());
  insert into public.flock_posts (id, author_id, space, region_slug, body, status, created_at) values
    (s1, a, 'start', null, 'Hello from Kiwi.', 'live', now() - interval '9 hours'),
    (s2, a, 'start', null, 'Hello from Mango.', 'live', now() - interval '8 hours'),
    (s3, b, 'start', null, 'Hello from Echo.', 'live', now() - interval '7 hours'),
    (l1, b, 'learn', null, 'A small win.', 'live', now() - interval '6 hours'),
    (ch, a, 'chapter', 'great-lakes', 'Near Ann Arbor?', 'live', now() - interval '5 hours'),
    (g1, a, 'good', null, 'A rescue needs pellets.', 'live', now() - interval '4 hours'),
    (g2, a, 'good', null, 'Beach cleanup.', 'live', now() - interval '3 hours'),
    (g3, b, 'good', null, 'Nest boxes.', 'live', now() - interval '2 hours'),
    (gp, b, 'good', null, 'Still waiting.', 'pending', now() - interval '1 hour');
  as_admin := json_build_object('sub', ad, 'role', 'authenticated')::text;
  as_a := json_build_object('sub', a, 'role', 'authenticated')::text;
  as_b := json_build_object('sub', b, 'role', 'authenticated')::text;
  as_free := json_build_object('sub', fr, 'role', 'authenticated')::text;

  -- 1) A member, a free account and a visitor can't pin, unpin or list pins,
  --    and nobody writes the table directly.
  perform set_config('request.jwt.claims', as_admin, true);
  set local role authenticated;
  perform public.admin_flock_post_pin(s1, true);
  ok := true;
  foreach msg in array array[as_a, as_free] loop
    perform set_config('request.jwt.claims', msg, true);
    begin perform public.admin_flock_post_pin(s2, true); ok := false; exception when insufficient_privilege then null; end;
    begin perform public.admin_flock_post_pin(s1, false); ok := false; exception when insufficient_privilege then null; end;
    begin perform 1 from public.admin_flock_pins(); ok := false; exception when insufficient_privilege then null; end;
    begin insert into public.flock_post_pins (post_id, space) values (s2, 'start'); ok := false; exception when insufficient_privilege then null; end;
    begin delete from public.flock_post_pins; ok := false; exception when insufficient_privilege then null; end;
  end loop;
  begin perform 1 from public.flock_pinned_posts('start'); ok := false; exception when insufficient_privilege then null; end; -- the free account
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
  begin perform public.admin_flock_post_pin(s2, true); ok := false; exception when insufficient_privilege then null; end;
  begin perform 1 from public.flock_pinned_posts('start'); ok := false; exception when insufficient_privilege then null; end;
  reset role;
  ok := ok and (select array_agg(p.post_id) from public.flock_post_pins p) = array[s1];
  if ok then passed := passed + 1; else failed := array_append(failed, 'only admins pin and unpin'); end if;

  -- 2) The most recent pin comes first, for every member; the post stays in
  --    the whole Feed, once. Pinning again changes nothing.
  perform set_config('request.jwt.claims', as_admin, true);
  set local role authenticated;
  perform public.admin_flock_post_pin(s2, true);
  perform public.admin_flock_post_pin(s1, true);
  perform set_config('request.jwt.claims', as_b, true);
  ok := (select array_agg(q.post_id order by q.o) from (select p.post_id, row_number() over () o from public.flock_pinned_posts('start') p) q) = array[s2, s1]
    and not exists (select 1 from public.flock_pinned_posts('learn'))
    and (select count(*) from public.flock_feed('everything', null, 50) f where f.post_id = s1) = 1;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'most recent pin first'); end if;

  -- 3) A third is refused until one is unpinned; other spaces have their own two.
  perform set_config('request.jwt.claims', as_admin, true);
  set local role authenticated;
  msg := null;
  begin perform public.admin_flock_post_pin(s3, true); exception when others then msg := sqlerrm; end;
  ok := msg = 'pin_limit';
  perform public.admin_flock_post_pin(l1, true);
  perform public.admin_flock_post_pin(s1, false);
  perform public.admin_flock_post_pin(s3, true);
  ok := ok and (select array_agg(q.post_id order by q.o) from (select p.post_id, row_number() over () o from public.flock_pinned_posts('start') p) q) = array[s3, s2];
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'two in a space'); end if;

  -- 4) Not a chapter post, not a post waiting for review, not a missing one.
  set local role authenticated;
  ok := true;
  msg := null; begin perform public.admin_flock_post_pin(ch, true); exception when others then msg := sqlerrm; end; ok := ok and msg = 'pin_space';
  msg := null; begin perform public.admin_flock_post_pin(gp, true); exception when others then msg := sqlerrm; end; ok := ok and msg = 'pin_not_live';
  msg := null; begin perform public.admin_flock_post_pin(gen_random_uuid(), true); exception when others then msg := sqlerrm; end; ok := ok and msg = 'not found';
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'only live posts in the three spaces'); end if;

  -- 5) Editing keeps the pin (Flock talk, where a post stays live).
  perform set_config('request.jwt.claims', as_b, true);
  set local role authenticated;
  perform public.flock_post_edit(l1, null, 'A small win, with a typo fixed.');
  ok := (select p.body from public.flock_pinned_posts('learn') p) = 'A small win, with a typo fixed.';
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'an edit keeps the pin'); end if;

  -- 6) Do good: an edit sends it to review. It leaves the top for everyone, its
  --    author included, keeps its place in the two, and comes back in order.
  perform set_config('request.jwt.claims', as_admin, true);
  set local role authenticated;
  perform public.admin_flock_post_pin(g1, true);
  perform public.admin_flock_post_pin(g2, true);
  perform set_config('request.jwt.claims', as_a, true);
  ok := public.flock_post_edit(g2, null, 'Beach cleanup on Sunday.') = 'pending';
  ok := ok and (select array_agg(p.post_id) from public.flock_pinned_posts('good') p) = array[g1];
  perform set_config('request.jwt.claims', as_admin, true);
  msg := null; begin perform public.admin_flock_post_pin(g3, true); exception when others then msg := sqlerrm; end;
  ok := ok and msg = 'pin_limit'
    and exists (select 1 from public.admin_flock_pins() p where p.post_id = g2 and p.status = 'pending' and not p.shown)
    and exists (select 1 from public.admin_flock_pins() p where p.post_id = g1 and p.shown);
  perform public.flock_review_post(g2, 'changes', 'Add the place.');
  ok := ok and exists (select 1 from public.admin_flock_pins() p where p.post_id = g2);
  perform set_config('request.jwt.claims', as_a, true);
  perform public.flock_post_edit(g2, null, 'Beach cleanup on Sunday, at the pier.');
  perform set_config('request.jwt.claims', as_admin, true);
  perform public.flock_review_post(g2, 'approve', null);
  ok := ok and (select array_agg(q.post_id order by q.o) from (select p.post_id, row_number() over () o from public.flock_pinned_posts('good') p) q) = array[g2, g1];
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'a pinned Do good post waits and comes back'); end if;

  -- 7) Declined: unpinned, and its place is free.
  perform set_config('request.jwt.claims', as_a, true);
  set local role authenticated;
  perform public.flock_post_edit(g2, null, 'Something else.');
  perform set_config('request.jwt.claims', as_admin, true);
  perform public.flock_review_post(g2, 'decline', null);
  ok := not exists (select 1 from public.admin_flock_pins() p where p.post_id = g2);
  perform public.admin_flock_post_pin(g3, true);
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'declining unpins'); end if;

  -- 8) Hidden while its reports are looked at: off the top, pin kept. Kept by
  --    the reviewer: back. Removed: unpinned.
  insert into public.flock_moderation (subject_type, subject_id, state) values ('post', s2, 'hidden');
  perform set_config('request.jwt.claims', as_a, true);
  set local role authenticated;
  ok := (select array_agg(p.post_id) from public.flock_pinned_posts('start') p) = array[s3];
  reset role;
  delete from public.flock_moderation m where m.subject_id = s2;
  set local role authenticated;
  ok := ok and exists (select 1 from public.flock_pinned_posts('start') p where p.post_id = s2);
  reset role;
  insert into public.flock_reports (subject_type, subject_id, reporter_id, reason) values ('post', s2, b, 'spam');
  perform set_config('request.jwt.claims', as_admin, true);
  set local role authenticated;
  perform public.flock_remove_reported('post', s2, 'spam');
  ok := ok and not exists (select 1 from public.admin_flock_pins() p where p.post_id = s2);
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'removing unpins'); end if;

  -- 9) Deleting a pinned post takes its pin.
  perform set_config('request.jwt.claims', as_b, true);
  set local role authenticated;
  perform 1 from public.flock_post_delete(s3);
  reset role;
  ok := not exists (select 1 from public.flock_post_pins p where p.space = 'start');
  if ok then passed := passed + 1; else failed := array_append(failed, 'deleting unpins'); end if;

  -- 10) Pinning is silent: no notification, no edited mark, no new activity.
  perform set_config('request.jwt.claims', as_b, true);
  set local role authenticated;
  perform public.flock_mark_seen('start');
  reset role;
  select count(*) into n_before from public.flock_notifications;
  perform set_config('request.jwt.claims', as_admin, true);
  set local role authenticated;
  perform public.admin_flock_post_pin(s1, true);
  perform set_config('request.jwt.claims', as_b, true);
  select * into r from public.flock_menu_counts();
  reset role;
  ok := r.start = 0 and (select count(*) from public.flock_notifications) = n_before
    and (select p.edited_at is null from public.flock_posts p where p.id = s1);
  if ok then passed := passed + 1; else failed := array_append(failed, 'pinning is silent'); end if;

  -- 11) A blocked member's pinned post stays out of sight, both ways.
  perform set_config('request.jwt.claims', as_b, true);
  set local role authenticated;
  perform public.flock_block(a, true);
  ok := not exists (select 1 from public.flock_pinned_posts('start'));
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'blocks hide pinned posts'); end if;

  -- 12) The admin who pinned it deletes their account: the pin stays.
  delete from auth.users u where u.id = ad;
  ok := exists (select 1 from public.flock_post_pins p where p.post_id = s1 and p.pinned_by is null);
  if ok then passed := passed + 1; else failed := array_append(failed, 'a pin outlives the admin'); end if;

  raise exception 'FLOCK POST PINS CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, ', ') else '' end;
end $$;
