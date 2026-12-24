-- Deleting a sit keeps its health checks (20261224003000_sit_delete_keeps_checks.sql).
--
-- Self-contained: it makes its own people, birds and sits, then raises so the
-- whole block rolls back.
--   "SIT DELETE CHECKS: n passed, 0 failed"          → all good
--   "SIT DELETE CHECKS: n passed, k failed: <names>" → which broke
--
-- Every delete button in the app (SitForm on phones, and useSitDelete for a
-- sit's page and the iPhone Duo) runs the same statement as the signed-in
-- person: delete from sits where id = …. So it's run here as each person.
-- People: O owns Kiwi. C may manage sits. V may only view. G was the household
-- caregiver of one sit. X is a stranger. "anon" is a sitter's browser.
do $$
declare
  o uuid := gen_random_uuid(); c uuid := gen_random_uuid(); v uuid := gen_random_uuid();
  g uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  kiwi uuid;
  s_owner uuid; s_member uuid; s_past uuid; s_care uuid; s_keep uuid;
  l_owner uuid; l_member uuid; l_past uuid; l_care uuid; l_keep uuid; l_own uuid;
  passed int := 0; failed text[] := '{}';
  n int; m int; ok boolean; before jsonb; after jsonb;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', u::text || '@checks.invalid', '{}', '{}', now(), now()
  from unnest(array[o, c, v, g, x]) u;
  insert into public.birds (owner_id, name) values (o, 'Kiwi') returning id into kiwi;
  insert into public.bird_members (bird_id, user_id, role) values
    (kiwi, c, 'household'), (kiwi, v, 'household'), (kiwi, g, 'household');
  insert into public.household_member_permissions (owner_id, member_user_id, capabilities, preset) values
    (o, c, array['log_daily_care', 'record_health', 'edit_care_plans', 'manage_emergency', 'manage_sits'], 'care_manager'),
    (o, v, '{}', 'viewer'),
    (o, g, array['log_daily_care', 'record_health'], 'caregiver');

  insert into public.sits (owner_id, sitter_name, start_date, end_date, invite_token, token_expires_at) values (o, 'Active', current_date, current_date + 3, 't-sd-owner', now() + interval '4 days') returning id into s_owner;
  insert into public.sits (owner_id, sitter_name, start_date, end_date, invite_token, token_expires_at) values (o, 'Member', current_date, current_date + 3, 't-sd-member', now() + interval '4 days') returning id into s_member;
  insert into public.sits (owner_id, sitter_name, start_date, end_date, invite_token, token_expires_at) values (o, 'Past', current_date - 9, current_date - 5, 't-sd-past', now() - interval '4 days') returning id into s_past;
  insert into public.sits (owner_id, sitter_name, start_date, end_date, caregiver_user_id) values (o, 'Care', current_date, current_date + 3, g) returning id into s_care;
  insert into public.sits (owner_id, sitter_name, start_date, end_date, invite_token, token_expires_at) values (o, 'Keep', current_date, current_date + 3, 't-sd-keep', now() + interval '4 days') returning id into s_keep;
  insert into public.sit_birds (sit_id, bird_id) select s, kiwi from unnest(array[s_owner, s_member, s_past, s_care, s_keep]) s;

  -- Two sitter checks on the same day in different sits, so losing both sits
  -- leaves two alike: nothing may refuse that.
  insert into public.daily_logs (sit_id, bird_id, source, notes, triage_status) values (s_owner, kiwi, 'sitter', 'owner', 'yellow') returning id into l_owner;
  insert into public.daily_logs (sit_id, bird_id, source, notes) values (s_member, kiwi, 'sitter', 'member') returning id into l_member;
  insert into public.daily_logs (sit_id, bird_id, source, notes, log_date) values (s_past, kiwi, 'sitter', 'past', current_date - 6) returning id into l_past;
  insert into public.daily_logs (sit_id, bird_id, source, notes, run_by) values (s_care, kiwi, 'household', 'care', g) returning id into l_care;
  insert into public.daily_logs (sit_id, bird_id, source, notes) values (s_keep, kiwi, 'sitter', 'keep') returning id into l_keep;
  insert into public.daily_logs (bird_id, source, notes, run_by) values (kiwi, 'owner', 'own', o) returning id into l_own;
  insert into public.photo_logs (sit_id, bird_id, daily_log_id, photo_type, photo_url)
  select s, kiwi, l, 'other', kiwi || '/' || l || '.jpg'
  from (values (s_owner, l_owner), (s_member, l_member), (s_past, l_past), (s_care, l_care), (s_keep, l_keep)) t(s, l);
  select jsonb_object_agg(id, to_jsonb(d) - 'sit_id') into before from public.daily_logs d where bird_id = kiwi;

  -- 1) A viewer, a caregiver without manage_sits and a stranger delete nothing.
  ok := true;
  for x in select unnest(array[v, g, x]) loop
    perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
    set local role authenticated;
    delete from public.sits where id in (s_owner, s_member, s_past, s_care, s_keep);
    get diagnostics n = row_count;
    reset role;
    ok := ok and n = 0;
  end loop;
  select count(*) into n from public.daily_logs where bird_id = kiwi and sit_id is not null;
  if ok and n = 5 then passed := passed + 1; else failed := array_append(failed, 'who may delete a sit is unchanged'::text); end if;

  -- 2) The owner deletes an active, a past and a household-caregiver sit.
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from public.sits where id = s_owner;
  delete from public.sits where id = s_past;
  delete from public.sits where id = s_care;
  select count(*) into n from public.sits where id in (s_owner, s_past, s_care);
  select count(*) into m from public.daily_logs where id in (l_owner, l_past, l_care) and sit_id is null;
  reset role;
  if n = 0 and m = 3 then passed := passed + 1; else failed := array_append(failed, format('owner deletes, checks stay (%s sits, %s checks)', n, m)::text); end if;

  -- 3) A household member who manages sits deletes one.
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from public.sits where id = s_member;
  get diagnostics n = row_count;
  reset role;
  select count(*) into m from public.daily_logs where id = l_member and sit_id is null;
  if n = 1 and m = 1 then passed := passed + 1; else failed := array_append(failed, 'member deletes, check stays'::text); end if;

  -- 4) Nothing on any check changed but the sit: same answers, result, day,
  --    who ran it and whether it was a sitter.
  select jsonb_object_agg(id, to_jsonb(d) - 'sit_id') into after from public.daily_logs d where bird_id = kiwi;
  if before = after then passed := passed + 1; else failed := array_append(failed, 'checks otherwise unchanged'::text); end if;

  -- 5) The owner and a household viewer still read all six and their photos.
  ok := true;
  for x in select unnest(array[o, v]) loop
    perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into n from public.daily_logs where bird_id = kiwi;
    select count(*) into m from public.photo_logs p join public.daily_logs d on d.id = p.daily_log_id where p.bird_id = kiwi;
    reset role;
    ok := ok and n = 6 and m = 5;
  end loop;
  if ok then passed := passed + 1; else failed := array_append(failed, format('checks and photos readable (%s, %s)', n, m)::text); end if;

  -- 6) The sit that wasn't deleted keeps its check, and only its own: a
  --    sitter's page reads by sit id, so an untied check never joins it.
  select count(*) into n from public.daily_logs where sit_id = s_keep;
  select count(*) into m from public.daily_logs where sit_id = s_keep and id = l_keep;
  if n = 1 and m = 1 then passed := passed + 1; else failed := array_append(failed, 'other sit untouched'::text); end if;

  -- 7) Nobody gained anything: a stranger and a signed-out visitor see none.
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.daily_logs where bird_id = kiwi;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  begin
    set local role anon;
    select count(*) into m from public.daily_logs where bird_id = kiwi;
  exception when insufficient_privilege then m := 0;
  end;
  reset role;
  if n = 0 and m = 0 then passed := passed + 1; else failed := array_append(failed, 'no new access'::text); end if;

  -- 8) The caregiver, once off the bird, loses the checks they ran.
  delete from public.bird_members where bird_id = kiwi and user_id = g;
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.daily_logs where bird_id = kiwi;
  reset role;
  if n = 0 then passed := passed + 1; else failed := array_append(failed, 'former caregiver sees none'::text); end if;

  -- 9) The owner can still delete an untied check, photo row included.
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from public.daily_logs where id = l_owner;
  get diagnostics n = row_count;
  reset role;
  select count(*) into m from public.photo_logs where photo_url = kiwi || '/' || l_owner || '.jpg';
  if n = 1 and m = 0 then passed := passed + 1; else failed := array_append(failed, 'owner deletes an untied check'::text); end if;

  -- 10) Deleting the bird still takes every check with it.
  delete from public.birds where id = kiwi;
  select count(*) into n from public.daily_logs where id in (l_member, l_past, l_care, l_keep, l_own);
  if n = 0 then passed := passed + 1; else failed := array_append(failed, 'bird delete still removes checks'::text); end if;

  raise exception 'SIT DELETE CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when failed <> '{}' then ': ' || array_to_string(failed, ', ') else '' end;
end $$;
