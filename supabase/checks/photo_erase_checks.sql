-- Erasing photo and PDF files whose record is gone (20261224010000_photo_erase_list.sql).
--
-- Self-contained: it makes its own people, birds and files, then raises so the
-- whole block rolls back.
--   "PHOTO ERASE CHECKS: n passed, 0 failed"          → all good
--   "PHOTO ERASE CHECKS: n passed, k failed: <names>" → which broke
--
-- People: O owns Kiwi and Mango. H is household and may record health, not
-- delete. V is household and may only view. N is given Mango. X is a stranger.
-- now() doesn't move inside the block, so "a day later" is done by moving
-- added_at back 25 hours.
do $$
declare
  o uuid := gen_random_uuid(); h uuid := gen_random_uuid(); v uuid := gen_random_uuid();
  nw uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  kiwi uuid; mango uuid; stray uuid; plan uuid; e1 uuid; e2 uuid; m1 uuid; l1 uuid; p1 uuid; a1 uuid; hand uuid; post uuid; item uuid;
  f text; g text; k text; r text;
  passed int := 0; failed text[] := '{}';
  n int; m int; ok boolean; s record; b text;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', u::text || '@checks.invalid', '{}', '{}', now(), now()
  from unnest(array[o, h, v, nw, x]) u;
  insert into storage.buckets (id, name, public)
  select id, id, false from unnest(array['bird-photos', 'journal-photos', 'scan-photos', 'journal-attachments']) id on conflict (id) do nothing;
  perform set_config('storage.allow_delete_query', 'true', true); -- what the Storage API sets
  -- What app users already have in production; a fresh database can lack some.
  -- Rolled back with the rest. The row rules are what's being checked.
  grant select, insert, update, delete on public.birds, public.journal_entries, public.journal_attachments,
    public.moments, public.anchor_photos, public.daily_logs, public.photo_logs, public.care_plans to authenticated;

  -- A file in storage (returns its path), and whether it's on the list.
  create function pg_temp.put(p_bucket text, p_folder uuid, p_by uuid) returns text language sql as
    $f$ insert into storage.objects (bucket_id, name, owner, owner_id)
        values (p_bucket, p_folder || '/' || gen_random_uuid() || '.jpg', p_by, p_by::text) returning name $f$;
  create function pg_temp.listed(p_path text) returns boolean language sql as
    $f$ select exists (select 1 from public.photo_erase_list where path = p_path and not held) $f$;
  create function pg_temp.person(p uuid) returns void language plpgsql as
    $f$ begin
      perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
      execute 'set local role authenticated';
    end $f$;

  insert into public.birds (owner_id, name) values (o, 'Kiwi') returning id into kiwi;
  insert into public.birds (owner_id, name) values (o, 'Mango') returning id into mango;
  insert into public.bird_members (bird_id, user_id, role) values (kiwi, h, 'household'), (kiwi, v, 'household');
  insert into public.household_member_permissions (owner_id, member_user_id, capabilities, preset) values
    (o, h, array['log_daily_care', 'record_health'], 'caregiver'), (o, v, '{}', 'viewer');

  -- 1) Bird profile photo: replacing lists the old one only; moving the crop
  --    or saving the same photo lists nothing; removing lists it.
  f := pg_temp.put('bird-photos', o, o); g := pg_temp.put('bird-photos', o, o);
  update public.birds set photo_url = f where id = kiwi;
  perform pg_temp.person(o);
  update public.birds set photo_url = f, photo_position = '50% 20%' where id = kiwi;
  reset role;
  ok := not pg_temp.listed(f);
  perform pg_temp.person(o);
  update public.birds set photo_url = g where id = kiwi;
  reset role;
  ok := ok and pg_temp.listed(f) and not pg_temp.listed(g);
  perform pg_temp.person(o);
  update public.birds set photo_url = null where id = kiwi;
  reset role;
  ok := ok and pg_temp.listed(g);
  f := pg_temp.put('bird-photos', h, h); -- a co-owner's upload, in their folder
  update public.birds set photo_url = f where id = kiwi;
  perform pg_temp.person(o);
  update public.birds set photo_url = null where id = kiwi;
  reset role;
  if ok and pg_temp.listed(f) then passed := passed + 1; else failed := array_append(failed, 'bird photo'::text); end if;

  -- 2) Journal: replacing the photo, then deleting the entry with its photo and two PDFs.
  f := pg_temp.put('journal-photos', kiwi, o); g := pg_temp.put('journal-photos', kiwi, o);
  k := pg_temp.put('journal-attachments', kiwi, o); r := pg_temp.put('journal-attachments', kiwi, h);
  insert into public.journal_entries (bird_id, kind, occurred_on, photo_path) values (kiwi, 'vet', current_date, f) returning id into e1;
  insert into public.journal_attachments (journal_entry_id, bird_id, storage_path, file_name, mime_type, size_bytes)
  values (e1, kiwi, k, 'a.pdf', 'application/pdf', 1), (e1, kiwi, r, 'b.pdf', 'application/pdf', 1);
  perform pg_temp.person(o);
  update public.journal_entries set photo_path = g where id = e1;
  reset role;
  ok := pg_temp.listed(f) and not pg_temp.listed(g) and not pg_temp.listed(k);
  perform pg_temp.person(o);
  delete from public.journal_entries where id = e1;
  reset role;
  if ok and pg_temp.listed(g) and pg_temp.listed(k) and pg_temp.listed(r) then passed := passed + 1; else failed := array_append(failed, 'journal entry, photo and PDFs'::text); end if;

  -- 3) One PDF on its own.
  f := pg_temp.put('journal-attachments', kiwi, o); g := pg_temp.put('journal-attachments', kiwi, o);
  insert into public.journal_entries (bird_id, kind, occurred_on) values (kiwi, 'vet', current_date) returning id into e1;
  insert into public.journal_attachments (journal_entry_id, bird_id, storage_path, file_name, mime_type, size_bytes)
  values (e1, kiwi, f, 'a.pdf', 'application/pdf', 1) returning id into a1;
  insert into public.journal_attachments (journal_entry_id, bird_id, storage_path, file_name, mime_type, size_bytes)
  values (e1, kiwi, g, 'b.pdf', 'application/pdf', 1);
  perform pg_temp.person(o);
  delete from public.journal_attachments where id = a1;
  reset role;
  if pg_temp.listed(f) and not pg_temp.listed(g) then passed := passed + 1; else failed := array_append(failed, 'one PDF'::text); end if;

  -- 4) Milestones and yearly photos: replaced, then deleted.
  f := pg_temp.put('journal-photos', kiwi, o); g := pg_temp.put('journal-photos', kiwi, o);
  k := pg_temp.put('journal-photos', kiwi, o); r := pg_temp.put('journal-photos', kiwi, o);
  perform pg_temp.person(o);
  insert into public.moments (bird_id, kind, title, on_date, recurs, auto_generated, photo_path) values (kiwi, 'custom', 'First', current_date, false, false, f) returning id into m1;
  update public.moments set photo_path = g where id = m1;
  insert into public.anchor_photos (bird_id, anchor, year, photo_path) values (kiwi, 'hatch_day', 2026, k);
  insert into public.anchor_photos (bird_id, anchor, year, photo_path) values (kiwi, 'hatch_day', 2026, r)
    on conflict (bird_id, anchor, year) do update set photo_path = excluded.photo_path;
  reset role;
  ok := pg_temp.listed(f) and not pg_temp.listed(g) and pg_temp.listed(k) and not pg_temp.listed(r);
  perform pg_temp.person(o);
  delete from public.moments where id = m1;
  delete from public.anchor_photos where bird_id = kiwi;
  reset role;
  if ok and pg_temp.listed(g) and pg_temp.listed(r) then passed := passed + 1; else failed := array_append(failed, 'milestones'::text); end if;

  -- 5) Deleting a health check lists its photo; an inline picture is left out.
  f := pg_temp.put('scan-photos', kiwi, o);
  insert into public.daily_logs (bird_id, source, run_by) values (kiwi, 'owner', o) returning id into l1;
  insert into public.photo_logs (bird_id, daily_log_id, photo_type, photo_url) values (kiwi, l1, 'other', f), (kiwi, l1, 'other', 'data:image/jpeg;base64,AAAA');
  select count(*) into n from public.photo_erase_list;
  perform pg_temp.person(o);
  delete from public.daily_logs where id = l1;
  reset role;
  select count(*) - n into m from public.photo_erase_list;
  if pg_temp.listed(f) and m = 1 then passed := passed + 1; else failed := array_append(failed, 'health check'::text); end if;

  -- 6) Care plan files: cleared or replaced. A Cloudflare clip isn't a file here.
  f := pg_temp.put('bird-photos', o, o); g := pg_temp.put('bird-photos', o, o);
  insert into public.care_plans (bird_id, baseline_droppings_path, clip_step_up_path, clip_bedtime_path) values (kiwi, f, g, 'cfstream:abc') returning id into plan;
  select count(*) into n from public.photo_erase_list;
  perform pg_temp.person(o);
  update public.care_plans set baseline_droppings_path = null, clip_step_up_path = 'cfstream:def', clip_bedtime_path = null where id = plan;
  reset role;
  select count(*) - n into m from public.photo_erase_list;
  if pg_temp.listed(f) and pg_temp.listed(g) and m = 2 then passed := passed + 1; else failed := array_append(failed, 'care plan files'::text); end if;

  -- 7) Nothing is due for 24 hours; then it is, and it stays listed until storage no longer has it.
  select id into item from public.photo_erase_list where path = f;
  select count(*) into n from public.photo_erase_due(200) d where d.id = item;
  ok := n = 0 and public.photo_erase_check(item) = 'wait';
  update public.photo_erase_list set added_at = now() - interval '23 hours 59 minutes' where id = item;
  ok := ok and public.photo_erase_check(item) = 'wait';
  update public.photo_erase_list set added_at = now() - interval '25 hours' where id = item;
  select count(*) into n from public.photo_erase_due(200) d where d.id = item;
  ok := ok and n = 1 and public.photo_erase_check(item) = 'erase' and not public.photo_erase_done(item) and pg_temp.listed(f);
  delete from storage.objects where name = f;
  ok := ok and public.photo_erase_done(item) and not pg_temp.listed(f) and public.photo_erase_check(item) = 'gone';
  if ok then passed := passed + 1; else failed := array_append(failed, 'waits 24 hours, then erases'::text); end if;

  -- 8) A file in two places is kept until the last one lets go of it, with a new 24 hours.
  f := pg_temp.put('journal-photos', kiwi, o);
  insert into public.journal_entries (bird_id, kind, occurred_on, photo_path) values (kiwi, 'note', current_date, f) returning id into e1;
  insert into public.moments (bird_id, kind, title, photo_path) values (kiwi, 'custom', 'Same photo', f) returning id into m1;
  delete from public.journal_entries where id = e1;
  update public.photo_erase_list set added_at = now() - interval '25 hours' where path = f returning id into item;
  ok := public.photo_erase_check(item) = 'kept' and not pg_temp.listed(f);
  delete from public.moments where id = m1;
  select id into item from public.photo_erase_list where path = f;
  ok := ok and pg_temp.listed(f) and public.photo_erase_check(item) = 'wait';
  if ok then passed := passed + 1; else failed := array_append(failed, 'file in two places'::text); end if;

  -- 9) Used again during the wait, by another bird, a past bird (inside a full
  --    link), a care plan or a Flock post: kept each time.
  perform set_config('request.jwt.claims', '', true); -- as the server
  ok := true;
  foreach b in array array['bird', 'past', 'plan', 'post'] loop
    f := pg_temp.put('journal-photos', kiwi, o);
    insert into public.journal_entries (bird_id, kind, occurred_on, photo_path) values (kiwi, 'note', current_date, f) returning id into e1;
    delete from public.journal_entries where id = e1;
    update public.photo_erase_list set added_at = now() - interval '25 hours' where path = f returning id into item;
    if b = 'bird' then update public.birds set photo_url = f where id = mango;
    elsif b = 'past' then insert into public.past_birds (original_owner_id, bird_name, departed_on, mode, photo_thumb) values (o, 'Old', current_date, 'pdf', 'https://x.invalid/sign/' || f || '?token=1');
    elsif b = 'plan' then update public.care_plans set baseline_droppings_path = f where id = plan;
    else insert into public.flock_posts (author_id, space, body, photo_paths) values (o, 'learn', 'Hello', array[f]) returning id into post;
    end if;
    if public.photo_erase_check(item) <> 'kept' then ok := false; failed := array_append(failed, ('used by ' || b)::text); end if;
  end loop;
  update public.birds set photo_url = null where id = mango;
  if ok then passed := passed + 1; end if;

  -- 10) When the "still used?" check can't finish, the file stays listed.
  f := pg_temp.put('journal-photos', kiwi, o);
  insert into public.journal_entries (bird_id, kind, occurred_on, photo_path) values (kiwi, 'note', current_date, f) returning id into e1;
  delete from public.journal_entries where id = e1;
  update public.photo_erase_list set added_at = now() - interval '25 hours' where path = f returning id into item;
  ok := false;
  begin
    execute $f$ create or replace function private.photo_in_use(p_path text) returns boolean language plpgsql
      stable security definer set search_path = '' as
      $b$ begin raise exception 'timed out' using errcode = '57014'; end $b$ $f$;
    perform public.photo_erase_check(item);
  exception when query_canceled then ok := true; -- and the real function is back
  end;
  if ok and pg_temp.listed(f) then passed := passed + 1; else failed := array_append(failed, 'check that fails keeps the file'::text); end if;

  -- 11) Household: H may edit an entry, so replacing its photo lists it. H can't
  --     delete the entry, PDF or milestone, and V can't change anything: nothing listed.
  f := pg_temp.put('journal-photos', kiwi, o); g := pg_temp.put('journal-photos', kiwi, h);
  k := pg_temp.put('journal-attachments', kiwi, h); r := pg_temp.put('journal-photos', kiwi, o);
  insert into public.journal_entries (bird_id, kind, occurred_on, photo_path) values (kiwi, 'note', current_date, f) returning id into e2;
  insert into public.journal_attachments (journal_entry_id, bird_id, storage_path, file_name, mime_type, size_bytes) values (e2, kiwi, k, 'a.pdf', 'application/pdf', 1);
  insert into public.moments (bird_id, kind, title, photo_path) values (kiwi, 'custom', 'M', r) returning id into m1;
  perform pg_temp.person(v);
  update public.journal_entries set photo_path = null where id = e2;
  delete from public.journal_entries where id = e2;
  reset role;
  perform pg_temp.person(h);
  delete from public.journal_entries where id = e2;
  delete from public.journal_attachments where journal_entry_id = e2;
  delete from public.moments where id = m1;
  update public.moments set photo_path = null where id = m1;
  reset role;
  ok := not pg_temp.listed(f) and not pg_temp.listed(k) and not pg_temp.listed(r);
  perform pg_temp.person(h);
  update public.journal_entries set photo_path = g where id = e2;
  reset role;
  if ok and pg_temp.listed(f) and not pg_temp.listed(g) then passed := passed + 1; else failed := array_append(failed, 'household members'::text); end if;

  -- 12) Straight to storage: nobody erases a file in use (their own upload
  --     included), one on the list, or one someone else uploaded.
  n := 0;
  foreach p1 in array array[o, h, v, x] loop
    perform pg_temp.person(p1);
    delete from storage.objects where name in (f, g, k, r);
    get diagnostics m = row_count;
    reset role;
    n := n + m;
  end loop;
  f := pg_temp.put('journal-photos', kiwi, o); -- never saved to a record
  perform pg_temp.person(h);
  delete from storage.objects where name = f;
  get diagnostics m = row_count;
  reset role;
  if n = 0 and m = 0 then passed := passed + 1; else failed := array_append(failed, format('direct erase refused (%s, %s)', n, m)::text); end if;

  -- 13) …but an upload whose record didn't save can be tidied up by whoever uploaded it, in every bucket.
  ok := true;
  foreach b in array array['bird-photos', 'journal-photos', 'scan-photos', 'journal-attachments'] loop
    p1 := case when b = 'bird-photos' then o else h end;
    f := pg_temp.put(b, case when b = 'bird-photos' then o else kiwi end, p1);
    perform pg_temp.person(p1);
    delete from storage.objects where name = f;
    get diagnostics m = row_count;
    reset role;
    ok := ok and m = 1;
  end loop;
  if ok then passed := passed + 1; else failed := array_append(failed, 'own unsaved upload'::text); end if;

  -- 14) Nobody overwrites or moves a file directly; uploading and reading still work.
  ok := true;
  foreach b in array array['bird-photos', 'journal-photos', 'scan-photos', 'journal-attachments'] loop
    f := pg_temp.put(b, case when b = 'bird-photos' then o else kiwi end, o);
    g := case when b = 'bird-photos' then o else kiwi end || '/' || gen_random_uuid() || '.jpg';
    perform pg_temp.person(o);
    update storage.objects set metadata = '{"size": 1}' where name = f;
    get diagnostics n = row_count;
    insert into storage.objects (bucket_id, name, owner, owner_id) values (b, g, o, o::text);
    select count(*) into m from storage.objects where name in (f, g);
    reset role;
    ok := ok and n = 0 and m = 2;
  end loop;
  if ok then passed := passed + 1; else failed := array_append(failed, 'no overwriting; uploads work'::text); end if;

  -- 15) A transferred bird whose photo is still in the previous owner's folder:
  --     the previous owner can't erase it or let go of it; the new owner can.
  f := pg_temp.put('bird-photos', o, o); g := pg_temp.put('journal-photos', mango, o);
  update public.birds set photo_url = f where id = mango;
  insert into public.journal_entries (bird_id, kind, occurred_on, photo_path) values (mango, 'note', current_date, g) returning id into e1;
  insert into public.handoffs (bird_id, sender_user_id, mode, recipient_email, status) values (mango, o, 'app', 'n@checks.invalid', 'pending') returning id into hand;
  perform public.handoff_accept_transfer(hand, nw, null);
  ok := not pg_temp.listed(f) and not pg_temp.listed(g);
  perform pg_temp.person(o);
  delete from storage.objects where name in (f, g);
  get diagnostics n = row_count;
  update public.birds set photo_url = null where id = mango;
  delete from public.journal_entries where id = e1;
  reset role;
  ok := ok and n = 0 and not pg_temp.listed(f) and not pg_temp.listed(g);
  perform pg_temp.person(nw);
  update public.birds set photo_url = null where id = mango;
  delete from public.journal_entries where id = e1;
  reset role;
  if ok and pg_temp.listed(f) and pg_temp.listed(g) then passed := passed + 1; else failed := array_append(failed, 'transferred bird'::text); end if;

  -- 16) Pointing your own bird at someone else's file and letting go of it: held, never erased.
  f := pg_temp.put('bird-photos', o, o); g := pg_temp.put('journal-photos', kiwi, o);
  insert into public.birds (owner_id, name) values (x, 'Stray') returning id into stray;
  perform pg_temp.person(x);
  update public.birds set photo_url = f where id = stray;
  update public.birds set photo_url = null where id = stray;
  insert into public.journal_entries (bird_id, kind, occurred_on, photo_path, logged_by) values (stray, 'note', current_date, g, x) returning id into e1;
  delete from public.journal_entries where id = e1;
  reset role;
  update public.photo_erase_list set added_at = now() - interval '9 days' where path in (f, g);
  select count(*) into n from public.photo_erase_list where path in (f, g) and held;
  select count(*) into m from public.photo_erase_due(200) d where d.path in (f, g);
  select id into item from public.photo_erase_list where path = f;
  if n = 2 and m = 0 and public.photo_erase_check(item) = 'wait' then passed := passed + 1; else failed := array_append(failed, 'someone else''s file is held'::text); end if;

  -- 16b) Held files are counted once it's been a day, and the alert goes once a day.
  update public.photo_erase_list set added_at = now() where path in (f, g);
  select held_a_day into n from public.photo_erase_status();
  update public.photo_erase_list set added_at = now() - interval '25 hours' where path in (f, g);
  select * into s from public.photo_erase_status();
  ok := n = 0 and s.held_a_day = 2 and s.held_alert_due;
  perform public.photo_erase_alerted('held');
  select * into s from public.photo_erase_status();
  ok := ok and s.held_a_day = 2 and not s.held_alert_due and s.failing_alert_due and s.burst_alert_due;
  select count(*) into m from public.photo_erase_due(200) d where d.path in (f, g);
  if ok and m = 0 then passed := passed + 1; else failed := array_append(failed, 'held alert'::text); end if;

  -- 17) App users can't read or change the list or the switch, or run the job's steps.
  perform pg_temp.person(o);
  n := 0;
  foreach b in array array[
    'select 1 from public.photo_erase_list', 'delete from public.photo_erase_list',
    'insert into public.photo_erase_list (bucket, path, source) values (''bird-photos'', ''x'', ''x'')',
    'select 1 from public.photo_erasing_settings', 'update public.photo_erasing_settings set paused = false',
    'select public.admin_set_photo_erasing(false)', 'select * from public.photo_erase_due(1)',
    'select public.photo_erase_check(gen_random_uuid())', 'select public.photo_erase_done(gen_random_uuid())',
    'select public.photo_erase_failed(gen_random_uuid(), '''')', 'select * from public.photo_erase_status()',
    'select public.photo_erase_alerted(''burst'')'] loop
    begin
      execute b;
    exception when insufficient_privilege then n := n + 1;
    end;
  end loop;
  reset role;
  if n = 12 then passed := passed + 1; else failed := array_append(failed, format('app users kept out (%s of 12)', n)::text); end if;

  -- 18) Paused: files still go on the list, none is due, and one already picked up isn't erased.
  perform set_config('request.jwt.claims', '{"role": "service_role"}', true);
  perform public.admin_set_photo_erasing(false);
  f := pg_temp.put('journal-photos', kiwi, o);
  insert into public.journal_entries (bird_id, kind, occurred_on, photo_path) values (kiwi, 'note', current_date, f) returning id into e1;
  delete from public.journal_entries where id = e1;
  update public.photo_erase_list set added_at = now() - interval '25 hours' where path = f returning id into item;
  select count(*) into n from public.photo_erase_due(200);
  ok := item is not null and n = 0 and public.photo_erase_check(item) = 'wait';
  perform public.admin_set_photo_erasing(true);
  if ok and public.photo_erase_check(item) = 'erase' then passed := passed + 1; else failed := array_append(failed, 'pause'::text); end if;

  -- 19) Failing: counted once it's been a full day; one that fails goes behind the others.
  update public.photo_erase_list set first_failed_at = null;
  perform public.photo_erase_failed(item, 'storage down');
  select failing_a_day into n from public.photo_erase_status();
  update public.photo_erase_list set first_failed_at = now() - interval '25 hours' where id = item;
  perform public.photo_erase_failed(item, 'storage still down');
  select * into s from public.photo_erase_status();
  ok := n = 0 and s.failing_a_day = 1 and s.failing_alert_due;
  perform public.photo_erase_alerted('failing');
  select * into s from public.photo_erase_status();
  ok := ok and not s.failing_alert_due and s.burst_alert_due;
  select tries into n from public.photo_erase_list where id = item and last_error = 'storage still down';
  if ok and n = 2 then passed := passed + 1; else failed := array_append(failed, 'failing for a day'::text); end if;

  -- 20) A burst is counted.
  select added_last_hour into m from public.photo_erase_status();
  for i in 1 .. 51 loop
    f := pg_temp.put('journal-photos', kiwi, o);
    insert into public.journal_entries (bird_id, kind, occurred_on, photo_path) values (kiwi, 'molt', current_date, f);
  end loop;
  delete from public.journal_entries where bird_id = kiwi and kind = 'molt';
  select added_last_hour - m into n from public.photo_erase_status();
  if n = 51 then passed := passed + 1; else failed := array_append(failed, format('burst (%s)', n)::text); end if;

  -- 21) A whole bird: files the app already erased aren't listed; one it couldn't is.
  f := pg_temp.put('bird-photos', nw, nw); g := pg_temp.put('scan-photos', mango, nw); k := pg_temp.put('journal-attachments', mango, nw);
  update public.birds set photo_url = f where id = mango;
  insert into public.daily_logs (bird_id, source) values (mango, 'owner') returning id into l1;
  insert into public.photo_logs (bird_id, daily_log_id, photo_type, photo_url) values (mango, l1, 'other', g);
  insert into public.journal_entries (bird_id, kind, occurred_on) values (mango, 'vet', current_date) returning id into e1;
  insert into public.journal_attachments (journal_entry_id, bird_id, storage_path, file_name, mime_type, size_bytes) values (e1, mango, k, 'a.pdf', 'application/pdf', 1);
  delete from storage.objects where name in (f, g);
  r := pg_temp.put('bird-photos', nw, nw);
  insert into public.care_plans (bird_id, baseline_droppings_path) values (mango, r);
  perform pg_temp.person(nw);
  delete from public.birds where id = mango;
  get diagnostics n = row_count;
  reset role;
  if n = 1 and not pg_temp.listed(f) and not pg_temp.listed(g) and pg_temp.listed(k) and pg_temp.listed(r) then passed := passed + 1; else failed := array_append(failed, 'whole bird'::text); end if;

  -- 22) A whole account, straight through the database: its bird's files are all listed.
  perform set_config('request.jwt.claims', '', true); -- as the server
  f := pg_temp.put('bird-photos', o, o); g := pg_temp.put('journal-photos', kiwi, o);
  update public.birds set photo_url = f where id = kiwi;
  insert into public.journal_entries (bird_id, kind, occurred_on, photo_path) values (kiwi, 'note', current_date, g);
  delete from public.flock_posts where id = post;
  delete from auth.users where id = o;
  select count(*) into n from public.birds where id = kiwi;
  if n = 0 and pg_temp.listed(f) and pg_temp.listed(g) then passed := passed + 1; else failed := array_append(failed, 'whole account'::text); end if;

  raise exception 'PHOTO ERASE CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when failed <> '{}' then ': ' || array_to_string(failed, ', ') else '' end;
end $$;
