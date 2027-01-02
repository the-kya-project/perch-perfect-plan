-- Verification for 20261224210000_flock_pause_remove (backlog 2.14).
--
-- Self-contained and leaves nothing behind. M is the person paused and removed;
-- O and P are other members, H a co-carer in the Flock on M's bird, G a co-carer
-- who isn't, AD and AD2 admins, L a chapter lead who isn't an admin.
--
-- The same list of writes runs as M three times: in good standing (each must
-- work), paused (each must be refused as flock_paused) and removed (refused).
-- Every Flock read runs as the removed M and must answer nothing. And the list
-- is checked against the database: a new Flock function an app user can call,
-- or a new table members write to, fails here until it's added below.
--   "FLOCK PAUSE REMOVE CHECKS: n passed, 0 failed"           → all good
--   "FLOCK PAUSE REMOVE CHECKS: n passed, k failed: <names>"  → which ones broke
do $$
declare
  ad uuid := gen_random_uuid(); ad2 uuid := gen_random_uuid(); l uuid := gen_random_uuid();
  m uuid := gen_random_uuid(); o uuid := gen_random_uuid(); p uuid := gen_random_uuid();
  h uuid := gen_random_uuid(); g uuid := gen_random_uuid(); nw uuid := gen_random_uuid(); buyer uuid := gen_random_uuid();
  bm uuid := gen_random_uuid(); bo uuid := gen_random_uuid(); bh uuid := gen_random_uuid();
  po uuid; pm uuid; cm uuid; co uuid; cr uuid; cj uuid; jm uuid; jp uuid; jo uuid; jh uuid; um uuid; uh uuid; ev uuid; evh uuid; evp uuid;
  vote uuid; c1 uuid; c2 uuid; ch uuid; idea uuid; tpl uuid; pod uuid; part uuid; red uuid; gift uuid := gen_random_uuid(); em uuid; sugg uuid; plc uuid;
  mail text; f record; r text; j jsonb; n int; ok boolean; args text;
  rem1 uuid; rem2 uuid; hist uuid[]; again uuid := gen_random_uuid();
  passed int := 0; failed text[] := '{}';

  -- Writes a member can do that count as taking part: {name, statement}.
  writes text[][];
  -- What a paused member can still do.
  allowed text[][];
begin
  create function pg_temp.try_as(p_user uuid, p_sql text, p_keep boolean) returns text language plpgsql as $f$
  declare v text := 'ok';
  begin
    begin
      perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
      set local role authenticated;
      execute p_sql;
      if not p_keep then raise exception using errcode = 'ZZ001', message = 'undo'; end if;
      reset role;
    exception when others then
      v := case when sqlstate = 'ZZ001' then 'ok' else sqlerrm end;
      reset role;
    end;
    perform set_config('request.jwt.claims', '', true);
    return v;
  end $f$;
  create function pg_temp.read_as(p_user uuid, p_sql text) returns text language plpgsql as $f$
  declare v text;
  begin
    begin
      perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
      set local role authenticated;
      execute p_sql into v;
      reset role;
    exception when others then v := 'error: ' || sqlerrm; reset role;
    end;
    perform set_config('request.jwt.claims', '', true);
    return v;
  end $f$;

  -- Every table in the app's two schemas that holds this address's code, in any column.
  create function pg_temp.code_in(p_email text) returns text language plpgsql as $f$
  declare t record; v boolean; found_in text := '';
  begin
    for t in select c.oid::regclass as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
             where n.nspname in ('public', 'private') and c.relkind in ('r', 'p') order by n.nspname, c.relname loop
      execute format('select exists (select 1 from %s x where strpos(x::text, $1) > 0)', t.name) into v using private.flock_email_code(p_email);
      if v then found_in := found_in || t.name || ' '; end if;
    end loop;
    return btrim(found_in);
  end $f$;

  mail := m::text || '@checks.invalid';
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', x, 'authenticated', 'authenticated', x::text || '@checks.invalid', '{}', '{}', now(), now()
  from unnest(array[ad, ad2, l, m, o, p, h, g, buyer]) x;
  insert into public.user_roles (user_id, role) values (ad, 'admin'), (ad2, 'admin');
  insert into public.flock_guideline_agreements (user_id, version) select x, public.current_guidelines_version() from unnest(array[ad, ad2, l, m, o, p, h]) x;
  insert into public.entitlements (user_id, plan, status, source, starts_at)
  select x, 'comp', 'active', 'manual', now() - interval '1 day' from unnest(array[l, m, o, p, h]) x;
  insert into public.birds (id, owner_id, name, species) values (bm, m, 'Pepper', 'Conure'), (bo, o, 'Kiwi', 'Budgie'), (bh, h, 'Mango', 'Conure');
  insert into public.bird_members (bird_id, user_id, role) values (bm, h, 'household'), (bm, g, 'household'), (bh, m, 'household') on conflict do nothing;
  insert into public.flock_profiles (user_id, display_name, region_slug, photo_path, setup_completed_at)
  select x, 'Member ' || left(x::text, 4), 'great-lakes', x::text || '/a.jpg', now() from unnest(array[ad, ad2, l, m, o, p, h]) x;
  insert into public.flock_shown_birds (user_id, bird_id, shown) values (m, bm, false), (o, bo, true);
  insert into public.clip_assets (uid, bird_id) values ('prclip000001', bm), ('prclip000002', bm), ('prclip000003', bo), ('prclip000004', bh), ('prclip000005', bh);
  insert into storage.objects (bucket_id, name) values ('flock-avatars', m::text || '/a.jpg');
  update public.flock_settings set ui_enabled = true, members_open = true, free_season_ends_at = now() + interval '60 days', flock_opens_at = now() - interval '1 day' where id;
  update public.flock_chapter_settings set in_person_min_members = 1;
  update public.flock_community_limits set per_hour = 1000;
  insert into public.flock_chapter_leads (user_id, region_slug) values (l, 'great-lakes');
  insert into public.founding_claims (user_id, spot_number, region_slug, show_on_founders_page)
  values (m, (select s from generate_series(1, 50) s where s not in (select spot_number from public.founding_claims) order by s limit 1), 'great-lakes', true);

  -- Something of everything.
  select id into tpl from public.journey_templates where slug = 'step-up';
  insert into public.flock_posts (author_id, space, body, status) values (o, 'learn', 'From O', 'live') returning id into po;
  insert into public.flock_posts (author_id, space, body, status, photo_paths) values (m, 'learn', 'From M', 'live', array[m::text || '/' || gen_random_uuid() || '.jpg']) returning id into pm;
  insert into public.flock_comments (subject_type, subject_id, author_id, body) values ('post', po, m, 'M says') returning id into cm;
  insert into public.flock_comments (subject_type, subject_id, author_id, body, parent_id, reply_to_user) values ('post', po, o, 'reply to M', cm, m) returning id into cr;
  insert into public.flock_reactions (subject_type, subject_id, user_id, kind) values ('post', po, m, 'love_this'), ('post', po, p, 'love_this');
  insert into public.journeys (bird_id, created_by, template_id, visibility, rhythm) values (bm, m, tpl, 'community', 'most_days') returning id into jm;
  insert into public.journeys (bird_id, created_by, custom_name, visibility, rhythm) values (bm, m, 'Spin', 'private', 'most_days') returning id into jp;
  insert into public.journeys (bird_id, created_by, template_id, visibility, rhythm) values (bo, o, tpl, 'community', 'most_days') returning id into jo;
  insert into public.journeys (bird_id, created_by, template_id, visibility, rhythm) values (bh, h, tpl, 'community', 'most_days') returning id into jh;
  insert into public.journey_updates (journey_id, bird_id, author_id, clip_ref, is_day_one) values (jm, bm, m, 'cfstream:prclip000001', true) returning id into um;
  insert into public.journey_updates (journey_id, bird_id, author_id, clip_ref, is_day_one) values (jo, bo, o, 'cfstream:prclip000003', true);
  insert into public.journey_updates (journey_id, bird_id, author_id, clip_ref, is_day_one) values (jh, bh, h, 'cfstream:prclip000005', true);
  insert into public.journey_updates (journey_id, bird_id, author_id, clip_ref) values (jh, bh, m, 'cfstream:prclip000004') returning id into uh;
  insert into public.flock_comments (subject_type, subject_id, author_id, body) values ('journey_update', um, o, 'Go Pepper') returning id into cj;
  insert into public.flock_reactions (subject_type, subject_id, user_id, kind) values ('journey_update', um, o, 'great_job'), ('journey_update', um, h, 'great_job');
  insert into public.journey_follows (journey_id, user_id) values (jm, o), (jo, m);
  insert into public.flock_events (region_slug, title, starts_at, mode, place_name, status, host_id, created_by)
  values ('great-lakes', 'By L', now() + interval '3 days', 'in_person', 'Library', 'live', l, l) returning id into ev;
  insert into public.flock_events (region_slug, title, starts_at, mode, place_name, status, host_id, created_by)
  values ('great-lakes', 'By M', now() + interval '4 days', 'in_person', 'Library', 'live', m, m) returning id into evh;
  insert into public.flock_events (region_slug, title, starts_at, mode, place_name, status, host_id, created_by)
  values ('great-lakes', 'Past, by M', now() - interval '4 days', 'in_person', 'Library', 'live', m, m) returning id into evp;
  insert into public.flock_events (region_slug, title, starts_at, mode, place_name, status, host_id, created_by)
  values ('great-lakes', 'Suggested', now() + interval '9 days', 'in_person', 'Library', 'pending', m, m) returning id into sugg;
  insert into public.flock_event_rsvps (event_id, user_id, answer) values (ev, m, 'maybe'), (evh, o, 'going'), (evp, m, 'going'), (evp, o, 'going');
  insert into public.flock_places (region_slug, kind, name, status, created_by) values ('great-lakes', 'vet', 'Pending vet', 'pending', m) returning id into plc;
  insert into public.flock_places (region_slug, kind, name, status, created_by) values ('great-lakes', 'vet', 'Listed vet', 'live', m);
  insert into public.flock_votes (question, audience, status, closes_at, opened_at) values ('Where to?', 'members', 'open', now() + interval '5 days', now()) returning id into vote;
  insert into public.flock_vote_choices (vote_id, position, name) values (vote, 1, 'One') returning id into c1;
  insert into public.flock_vote_choices (vote_id, position, name) values (vote, 2, 'Two') returning id into c2;
  delete from public.flock_ideas i where i.scheduled_on = private.flock_today();
  insert into public.flock_ideas (title, category, body, status, scheduled_on) values ('Try foraging', 'enrichment', 'Hide a treat', 'ready', private.flock_today()) returning id into idea;
  insert into public.flock_challenges (kind, title, starts_on, ends_on, status, region_slug) values ('standalone', 'Wave week', private.flock_today() - 1, private.flock_today() + 5, 'scheduled', null) returning id into ch;
  insert into public.flock_challenge_prompts (challenge_id, position, body) values (ch, 1, 'Day one'), (ch, 2, 'Day two');
  insert into public.flock_challenge_members (challenge_id, user_id, bird_id, feature_ok) values (ch, m, bm, true), (ch, o, bo, true);
  insert into public.flock_posts (author_id, space, body, status, challenge_id, challenge_prompt) values (m, 'challenge', 'entry', 'live', ch, 1) returning id into em;
  update public.flock_challenges set pinned_post_id = em, featured_post_ids = array[em] where id = ch;
  insert into public.flock_pods (kind, template_id) values ('journey', tpl) returning id into pod;
  insert into public.flock_pod_members (pod_id, user_id, journey_id) values (pod, m, jm), (pod, o, jo), (pod, h, jh);
  insert into public.rescue_partners (name, code) values ('Checks Rescue', 'CHECKSRESCUE1') returning id into part;
  insert into public.gift_purchases (id, plan, buyer_email, recipient_name, amount_paid_cents, stripe_checkout_session_id, giving_rate, gift_code, status, purchased_at)
  values (gift, 'flock_year', 'buyer@checks.invalid', 'Riley', 10000, 'cs_checks_' || gift, 0.2, 'KYA-PRCH-ECK2', 'paid', now());

  writes := array[
    ['flock_set_name', $q$select public.flock_set_name('Another name')$q$],
    ['flock_post_create', format($q$select * from public.flock_post_create('learn', null, 'Hi all', '{}', null, false)$q$)],
    ['flock_post_edit', format($q$select public.flock_post_edit(%L, null, 'Changed')$q$, pm)],
    ['flock_comment_create', format($q$select public.flock_comment_create('post', %L, null, 'Nice', null, false)$q$, po)],
    ['flock_comment_edit', format($q$select public.flock_comment_edit(%L, 'Changed')$q$, cm)],
    ['flock_react', format($q$select public.flock_react('post', %L, 'great_job', true)$q$, po)],
    ['journey_react', format($q$select public.journey_react('journey_update', (select u.update_id from public.journey_view_updates(%L) u limit 1), 'been_there', true)$q$, jo)],
    ['flock_event_rsvp', format($q$select public.flock_event_rsvp(%L, 'going')$q$, ev)],
    ['flock_event_suggest', $q$select public.flock_event_suggest(null, 'meetup', 'Mine', now() + interval '6 days', null, 'online', null, null, 'https://x.invalid', null, false)$q$],
    ['flock_place_suggest', $q$select public.flock_place_suggest('vet', 'Dr. New', 'Ann Arbor', 'Great')$q$],
    ['flock_vote_cast', format($q$select public.flock_vote_cast(%L, %L)$q$, vote, c1)],
    ['flock_idea_try', format($q$select public.flock_idea_try(%L, 'loved', null, null)$q$, idea)],
    ['flock_challenge_entry_create', format($q$select public.flock_challenge_entry_create(%L, 2, 'Day two', '{}', null, false)$q$, ch)],
    ['flock_challenge_join', format($q$select public.flock_challenge_join(%L, %L, true)$q$, ch, bm)],
    ['flock_pod_post_create', format($q$select public.flock_pod_post_create(%L, null, 'Hello pod', '{}', null, false)$q$, pod)],
    ['flock_pod_wait', format($q$select public.flock_pod_wait(%L)$q$, 'JWAIT')],
    ['journey_set_visibility', format($q$select public.journey_set_visibility(%L, 'community')$q$, jp)],
    ['journey_start', format($q$select public.journey_start(%L, null, 'Bow', null, null, 'most_days', 'community', null, null)$q$, bm)],
    ['journey_post_update', format($q$select public.journey_post_update(%L, 'cfstream:prclip000002', 'all_in', null, false)$q$, jm)],
    ['journey_save_finisher_tip', format($q$select public.journey_save_finisher_tip(%L, 'Go slowly')$q$, 'JDONE')],
    ['name', format($q$update public.flock_profiles set display_name = 'New name' where user_id = %L$q$, m)],
    ['bio', format($q$update public.flock_profiles set bio = 'New bio' where user_id = %L$q$, m)],
    ['photo', format($q$update public.flock_profiles set photo_path = %L where user_id = %L$q$, m::text || '/b.jpg', m)],
    ['show a bird', format($q$insert into public.flock_shown_birds (user_id, bird_id, shown) values (%L, %L, true) on conflict (bird_id) do update set shown = excluded.shown$q$, m, bm)],
    ['upload a post photo', format($q$insert into storage.objects (bucket_id, name) values ('flock-posts', %L)$q$, m::text || '/x.jpg')],
    ['upload a profile photo', format($q$insert into storage.objects (bucket_id, name) values ('flock-avatars', %L)$q$, m::text || '/x.jpg')]];
  -- A journey that can wait for a pod, and a finished one that can have a tip.
  declare jw uuid; jd uuid; t2 uuid; t3 uuid; i int;
  begin
    select id into t2 from public.journey_templates where slug = 'recall';
    -- Hidden until a vet approves it (20270102130000); this only needs a finished journey.
    update public.health_features set audience = 'everyone' where feature = 'nail_trims';
    select id into t3 from public.journey_templates where slug = 'nail-trims';
    if t3 is null then select id into t3 from public.journey_templates where slug not in ('recall', 'step-up') and category <> 'food' limit 1; end if;
    insert into public.journeys (bird_id, created_by, template_id, visibility, rhythm) values (bm, m, t2, 'private', 'most_days') returning id into jw;
    insert into public.journeys (bird_id, created_by, template_id, visibility, rhythm, status, finished_at) values (bm, m, t3, 'private', 'most_days', 'finished', now()) returning id into jd;
    for i in 1 .. array_length(writes, 1) loop
      writes[i][2] := replace(replace(writes[i][2], 'JWAIT', jw::text), 'JDONE', jd::text);
    end loop;
  end;
  allowed := array[
    ['flock_post_delete', format($q$select * from public.flock_post_delete(%L)$q$, pm)],
    ['flock_comment_delete', format($q$select * from public.flock_comment_delete(%L)$q$, cm)],
    ['take back a reaction', format($q$select public.flock_react('post', %L, 'love_this', false)$q$, po)],
    ['withdraw an RSVP', format($q$select public.flock_event_rsvp(%L, null)$q$, ev)],
    ['stop sharing a journey', format($q$select public.journey_set_visibility(%L, 'private')$q$, jm)],
    ['flock_pod_leave', format($q$select public.flock_pod_leave(%L)$q$, pod)],
    ['flock_report', format($q$select public.flock_report('post', %L, 'spam', null)$q$, po)],
    ['flock_block', format($q$select public.flock_block(%L, true)$q$, p)],
    ['journey_follow', format($q$select public.journey_follow(%L, true)$q$, jh)],
    ['a "Just me" journey', format($q$select public.journey_start(%L, null, 'Bow', null, null, 'most_days', 'private', null, null)$q$, bm)],
    ['update a "Just me" journey', format($q$select public.journey_post_update(%L, 'cfstream:prclip000002', 'all_in', null, false)$q$, jp)],
    ['hide a bird', format($q$update public.flock_shown_birds set shown = false where bird_id = %L$q$, bm)],
    ['clear the bio and photo', format($q$update public.flock_profiles set bio = null, photo_path = null where user_id = %L$q$, m)],
    ['change chapter', format($q$update public.flock_profiles set region_slug = 'california' where user_id = %L$q$, m)],
    ['agree again', $q$select public.flock_agree('great-lakes', 'Another name', true, private.flock_guidelines_version(), 'care_app')$q$],
    ['take back being featured', format($q$select public.flock_challenge_set_feature(%L, false)$q$, ch)],
    ['read the Feed', $q$select 1 / count(*) from public.flock_feed('everything', null, 20)$q$],
    ['read an event', format($q$select 1 / count(*) from public.flock_event(%L)$q$, ev)]];

  -- 1) Who can pause and remove.
  ok := pg_temp.try_as(o, format($q$select public.admin_flock_pause(%L, 'x')$q$, m), false) = 'admins only'
    and pg_temp.try_as(l, format($q$select public.admin_flock_pause(%L, 'x')$q$, m), false) = 'admins only'
    and pg_temp.try_as(l, format($q$select public.admin_flock_remove(%L, 'x')$q$, m), false) = 'admins only'
    and pg_temp.try_as(o, $q$select * from public.admin_flock_standing_list()$q$, false) = 'admins only'
    and pg_temp.try_as(o, $q$select * from public.admin_flock_standing_history()$q$, false) = 'admins only'
    and pg_temp.try_as(o, format($q$select public.admin_flock_person(%L)$q$, m), false) = 'admins only'
    and pg_temp.try_as(o, format($q$select * from public.admin_flock_find_email(%L)$q$, mail), false) = 'admins only';
  if ok then passed := passed + 1; else failed := array_append(failed, 'only admins, never leads or members'); end if;
  ok := pg_temp.try_as(ad, format($q$select public.admin_flock_remove(%L, 'x')$q$, ad), false) = 'standing_self'
    and pg_temp.try_as(ad, format($q$select public.admin_flock_remove(%L, 'x')$q$, ad2), false) = 'standing_admin'
    and pg_temp.try_as(ad, format($q$select public.admin_flock_pause(%L, '  ')$q$, m), false) = 'reason_required';
  if ok then passed := passed + 1; else failed := array_append(failed, 'not yourself, not another admin, and a reason'); end if;
  ok := true;
  foreach r in array array['flock_standing', 'flock_standing_history', 'flock_journey_holds', 'flock_membership_ends', 'flock_removal_alerts'] loop
    ok := ok and not has_table_privilege('authenticated', 'public.' || r, 'select,insert,update,delete') and not has_table_privilege('anon', 'public.' || r, 'select,insert,update,delete');
  end loop;
  foreach r in array array['flock_door(uuid,text)', 'flock_removal_facts(uuid)', 'flock_membership_end_result(uuid,boolean,text,jsonb,integer)', 'flock_removed_member_purge(uuid)', 'flock_removed_members_due()'] loop
    ok := ok and not has_function_privilege('authenticated', 'public.' || r, 'execute') and not has_function_privilege('anon', 'public.' || r, 'execute');
  end loop;
  ok := ok and not has_function_privilege('authenticated', 'private.flock_email_code(text)', 'execute');
  if ok then passed := passed + 1; else failed := array_append(failed, 'app users can''t reach the tables or the server''s functions'); end if;

  -- 2) Good standing: every write in the list works, so a refusal below means something.
  n := 1;
  while n <= array_length(writes, 1) loop
    r := pg_temp.try_as(m, writes[n][2], false);
    if r = 'ok' then passed := passed + 1; else failed := array_append(failed, 'in good standing, ' || writes[n][1] || ': ' || r); end if;
    n := n + 1;
  end loop;

  -- 3) Paused.
  r := pg_temp.try_as(ad, format($q$select public.admin_flock_pause(%L, 'Please keep promotions out.', 'Third flag')$q$, m), true);
  ok := r = 'ok' and (select s.ends_at between now() + interval '29 days 23 hours' and now() + interval '30 days 1 hour' from public.flock_standing s where s.user_id = m);
  if ok then passed := passed + 1; else failed := array_append(failed, 'pause for 30 days: ' || r); end if;
  j := pg_temp.read_as(m, 'select public.flock_my_standing()')::jsonb;
  ok := j ->> 'state' = 'paused' and j ->> 'reason' = 'Please keep promotions out.' and not j ? 'note' and position('Third flag' in j::text) = 0;
  if ok then passed := passed + 1; else failed := array_append(failed, 'they read the reason, never the private note'); end if;
  n := 1;
  while n <= array_length(writes, 1) loop
    r := pg_temp.try_as(m, writes[n][2], false);
    if r = 'flock_paused' or (writes[n][1] like 'upload%' and r like '%row-level security%') then passed := passed + 1;
    else failed := array_append(failed, 'paused, ' || writes[n][1] || ': ' || r); end if;
    n := n + 1;
  end loop;
  n := 1;
  while n <= array_length(allowed, 1) loop
    r := pg_temp.try_as(m, allowed[n][2], false);
    if r = 'ok' then passed := passed + 1; else failed := array_append(failed, 'paused can still: ' || allowed[n][1] || ': ' || r); end if;
    n := n + 1;
  end loop;
  ok := pg_temp.read_as(o, format($q$select count(*)::text from public.flock_post(%L)$q$, pm)) = '1'
    and pg_temp.read_as(o, format($q$select count(*)::text from public.flock_member_profile(%L)$q$, m)) = '1'
    and pg_temp.read_as(o, format($q$select count(*)::text from public.journey_view(%L)$q$, jm)) = '1';
  if ok then passed := passed + 1; else failed := array_append(failed, 'their things stay up while paused'); end if;
  -- A pod never takes them; a paused lead does no lead work, and nothing shows it.
  insert into public.flock_pod_waitlist (user_id, journey_id, template_id, region_slug) select m, x.id, x.template_id, 'great-lakes' from public.journeys x where x.created_by = m and x.status = 'active' and x.template_id is not null and x.id <> jm limit 1;
  perform private.flock_pods_tick();
  ok := exists (select 1 from public.flock_pod_waitlist x where x.user_id = m);
  if ok then passed := passed + 1; else failed := array_append(failed, 'the pods job leaves a paused member waiting'); end if;
  delete from public.flock_pod_waitlist x where x.user_id = m;
  r := pg_temp.try_as(ad, format($q$select public.admin_flock_pause(%L, 'Lead')$q$, l), true);
  ok := pg_temp.try_as(l, format($q$select public.flock_event_cancel(%L, null)$q$, ev), false) like 'only the chapter%'
    and pg_temp.try_as(l, format($q$select public.flock_place_save(null, 'great-lakes', 'vet', 'X', null, null, null, null)$q$), false) <> 'ok'
    and pg_temp.read_as(o, format($q$select public.flock_chapter_lead_of(%L)$q$, l)) = 'great-lakes';
  r := pg_temp.try_as(ad, format($q$select public.admin_flock_end_pause(%L)$q$, l), true);
  ok := ok and r = 'ok' and pg_temp.try_as(l, format($q$select public.flock_event_cancel(%L, null)$q$, ev), false) = 'ok';
  if ok then passed := passed + 1; else failed := array_append(failed, 'a paused lead''s work stops, and comes back when it ends: ' || r); end if;
  -- It ends by its own end time, and early.
  update public.flock_standing s set ends_at = now() - interval '1 second' where s.user_id = m;
  ok := pg_temp.try_as(m, writes[1][2], false) = 'ok' and pg_temp.read_as(m, 'select public.flock_my_standing() ->> ''state''') = 'ok';
  if ok then passed := passed + 1; else failed := array_append(failed, 'a pause ends by itself'); end if;
  r := pg_temp.try_as(ad, format($q$select public.admin_flock_pause(%L, 'Again')$q$, m), true);
  ok := r = 'ok' and pg_temp.try_as(m, writes[1][2], false) = 'flock_paused';
  r := pg_temp.try_as(ad, format($q$select public.admin_flock_end_pause(%L, 'They wrote in')$q$, m), true);
  ok := ok and r = 'ok' and pg_temp.try_as(m, writes[1][2], false) = 'ok';
  if ok then passed := passed + 1; else failed := array_append(failed, 'an admin can end it early: ' || r); end if;
  -- Money keeps working: a gift can be redeemed while paused.
  r := pg_temp.try_as(ad, format($q$select public.admin_flock_pause(%L, 'Again')$q$, m), true);
  ok := pg_temp.read_as(m, $q$select reason from public.redeem_gift('KYA-NOPE-NOPE')$q$) = 'invalid';
  if ok then passed := passed + 1; else failed := array_append(failed, 'a paused member can redeem'); end if;

  -- 4) Removed (straight from paused).
  insert into public.billing_customers (user_id, stripe_customer_id) values (m, 'cus_prchecks');
  perform public.billing_record_stripe_subscription(m, 'cus_prchecks', 'sub_prchecks', 'founding', 'active', 'prod', now() + interval '20 days', false, true, true, null);
  insert into public.rescue_redemptions (user_id, partner_id, bird_name, species, adopted_on) values (m, part, 'Pepper', 'Conure', current_date - 3) returning id into red;
  insert into public.flock_reviewers (user_id) values (m);
  insert into public.journey_finisher_tips (journey_id, template_id, author_id, body)
  select x.id, x.template_id, m, 'Tip from M' from public.journeys x where x.created_by = m and x.status = 'finished';
  j := pg_temp.read_as(ad, format($q$select public.admin_flock_person(%L)$q$, m))::jsonb;
  ok := jsonb_array_length(j -> 'events') = 1 and (j -> 'events' -> 0 ->> 'going')::int = 1 and (j ->> 'web')::boolean and (j ->> 'shared_journeys')::int = 1;
  if ok then passed := passed + 1; else failed := array_append(failed, 'the remove form lists the event, the membership and the journeys: ' || j::text); end if;
  r := pg_temp.try_as(ad, format($q$select public.admin_flock_remove(%L, 'Selling birds.', 'Screenshots saved')$q$, m), true);
  ok := r = 'ok' and (select s.state = 'removed' and s.content_due_at between now() + interval '179 days' and now() + interval '181 days' from public.flock_standing s where s.user_id = m);
  if ok then passed := passed + 1; else failed := array_append(failed, 'remove: ' || r); end if;
  ok := not private.is_flock_member(m) and not private.can_use_flock(m) and exists (select 1 from public.entitlements e where e.user_id = m and e.status = 'active');
  if ok then passed := passed + 1; else failed := array_append(failed, 'no access, whatever memberships they hold'); end if;

  n := 1;
  while n <= array_length(writes, 1) loop
    r := pg_temp.try_as(m, writes[n][2], false);
    -- Their once-shared journey is "Just me" now, so posting to it is care. And
    -- an update of their own profile that changes no row is as good as refused.
    if writes[n][1] = 'journey_post_update' then ok := r = 'ok'; else ok := r <> 'ok'; end if;
    if ok then passed := passed + 1; else failed := array_append(failed, 'removed, ' || writes[n][1] || ': ' || r); end if;
    n := n + 1;
  end loop;

  -- Every read an app user can call, with their own real ids where it takes one.
  for f in
    select q.oid, q.proname, pg_get_function_arguments(q.oid) as sig, q.pronargs, q.proargtypes::oid[] as types, q.proargnames as names, q.proretset, q.provolatile
    from pg_proc q join pg_namespace ns on ns.oid = q.pronamespace
    where ns.nspname = 'public' and has_function_privilege('authenticated', q.oid, 'execute') and q.prorettype <> 'trigger'::regtype
      and (q.proname ~ '^(flock|journey|founding|redeem|claim|admin_flock)' or q.proname in ('is_flock_member', 'journeys_enabled'))
  loop
    if f.provolatile = 'v' then
      if not (f.proname = any (array(select writes[x][1] from generate_series(1, array_length(writes, 1)) x)
            || array(select allowed[x][1] from generate_series(1, array_length(allowed, 1)) x)
            -- Changes nothing others see, or only undoes, or checks leads/reviewers/admins, or is a door tested below.
            || array['flock_agree', 'flock_badges_seen', 'flock_beta_save', 'flock_challenge_set_feature', 'flock_event_cancel', 'flock_event_save', 'flock_event_take_host', 'flock_join', 'flock_mark_seen',
                 'flock_my_badges', 'flock_my_standing', 'flock_note_attempt', 'flock_notifications_mark_read', 'flock_place_move', 'flock_place_remove',
                 'flock_place_review', 'flock_place_save', 'flock_pod_finished_seen', 'flock_pod_unwait', 'flock_rescue_check', 'flock_rescue_redeem',
                 'flock_remove_reported', 'flock_rescue_seen', 'flock_resolve_report', 'flock_review_event', 'flock_review_post', 'flock_set_badges_shown', 'claim_founding_spot',
                 'founding_set_show', 'redeem_gift', 'journey_delete', 'journey_finish', 'journey_reach_milestone', 'journey_resume_after_vet', 'journey_set_status',
                 'journey_set_vet_check', 'journey_share_milestone', 'journey_start_member_skill', 'journey_story_mark_seen', 'journey_weight_check',
                 'admin_flock_pause', 'admin_flock_end_pause', 'admin_flock_remove', 'admin_flock_let_back_in', 'admin_flock_let_back_in_email',
                 'admin_flock_post_pin'])) then
        failed := array_append(failed, 'NEW WRITE not covered here: ' || f.proname);
      end if;
      continue;
    end if;
    -- Reads that answer about themselves, the switch or public facts.
    continue when f.proname in ('flock_enabled', 'journeys_enabled', 'founding_status', 'flock_my_access', 'is_flock_member', 'flock_rescue_status', 'journey_my_access',
      'flock_can_review', 'journey_vet_sign_tiers', 'journey_clip_allowance', 'journey_weigh_reminders', 'flock_library_series_id', 'admin_flock_person');
    select string_agg(case
        when f.types[x - 1] = 'uuid'::regtype then quote_literal(case
          when f.proname ~ 'journey_|journeys' and f.proname <> 'flock_pod_for_journey' then jo when f.proname ~ 'event' then ev when f.proname ~ 'pod' then pod when f.proname ~ 'vote' then vote
          when f.proname ~ 'challenge' then ch when f.proname ~ 'idea' then idea when f.proname ~ 'comments_for|reactors|post' and f.proname <> 'flock_member_posts' then po else o end)
        when f.types[x - 1] = 'uuid[]'::regtype then quote_literal(array[po]::text)
        when f.names[x] = 'p_subject_type' then '''post'''
        when f.names[x] = 'p_space' then '''everything''' when f.names[x] = 'p_when' then '''upcoming''' when f.names[x] ~ 'region' then '''great-lakes'''
        when f.names[x] = 'p_filter' then case when f.proname = 'journey_feed' then '''for_you''' else '''all''' end
        when f.names[x] = 'p_template_slug' then '''step-up'''
        else 'null' end || '::' || format_type(f.types[x - 1], null), ', ' order by x) into args
    from generate_series(1, f.pronargs) x;
    r := pg_temp.read_as(m, format('select count(*)::text from public.%I(%s) z where %s', f.proname, coalesce(args, ''),
      case when f.proretset and f.proname = 'journey_story_row' then 'true'
           -- Journeys of a bird they help care for are the household's, not the Flock's.
           when f.proname in ('journey_feed', 'journey_skill_journeys', 'journey_following', 'journey_following_latest', 'journey_moment_cards', 'journey_milestone_cards') then format('z.journey_id not in (%L, %L)', jh, jm)
           when f.proretset then 'true' else 'coalesce(z::text, ''false'') not in (''false'', ''f'', ''0'')' end));
    if r like 'error:%' or r = '0' then passed := passed + 1;
    else failed := array_append(failed, 'removed can read ' || f.proname || ' (' || r || ' rows)'); end if;
  end loop;

  -- Tables a member writes to all have the rule. A new one goes in the trigger
  -- list of the migration, or in this list with a reason.
  for f in
    select distinct c.table_name::text as t from information_schema.columns c
    where c.table_schema = 'public' and c.table_name ~ '^(flock|journey)' and c.column_name in ('user_id', 'author_id', 'created_by', 'host_id', 'member_id')
  loop
    ok := exists (select 1 from pg_trigger tg where tg.tgrelid = ('public.' || f.t)::regclass and tg.tgfoid = 'private.require_good_standing'::regproc)
      or f.t in ('flock_agreements', 'flock_guideline_agreements',                       -- the doors
        'flock_badge_awards', 'flock_badge_settings', 'flock_seen', 'flock_notifications', 'journey_story_seen', -- private to them
        'flock_blocks', 'flock_reports', 'journey_follows',                               -- allowed while paused
        'flock_challenges', 'flock_votes', 'flock_chapter_leads', 'flock_reviewers',     -- admins only
        'flock_deleted_items', 'flock_journey_holds', 'flock_membership_ends', 'flock_removal_alerts', 'flock_standing', 'flock_standing_history');
    if ok then passed := passed + 1; else failed := array_append(failed, 'NEW TABLE without the good standing rule: ' || f.t); end if;
  end loop;

  -- What they see.
  j := pg_temp.read_as(m, 'select public.flock_my_standing()')::jsonb;
  ok := j ->> 'state' = 'removed' and j ->> 'reason' = 'Selling birds.' and (j ->> 'has_journeys')::boolean and j -> 'web' ->> 'status' = 'pending' and position('Screenshots' in j::text) = 0
    and not (j -> 'web' ->> 'was_trial')::boolean;
  if ok then passed := passed + 1; else failed := array_append(failed, 'the removed screen''s facts: ' || j::text); end if;

  -- 5) Their content is gone for everyone else, co-carers included.
  ok := pg_temp.read_as(o, format($q$select count(*)::text from public.flock_post(%L)$q$, pm)) = '0'
    and pg_temp.read_as(o, format($q$select count(*)::text from public.flock_comments_for('post', %L)$q$, po)) = '0'
    and pg_temp.read_as(o, format($q$select comment_count || '/' || love_this from public.flock_post(%L)$q$, po)) = '0/1'
    and pg_temp.read_as(o, format($q$select comment_count::text from public.flock_comment_counts('post', array[%L]::uuid[])$q$, po)) = '0'
    and pg_temp.read_as(o, format($q$select count(*)::text from public.flock_reactors('post', %L)$q$, po)) = '1';
  if ok then passed := passed + 1; else failed := array_append(failed, 'posts, comments, reactions and their counts'); end if;
  ok := pg_temp.read_as(o, format($q$select count(*)::text from public.flock_member_profile(%L)$q$, m)) = '0'
    and pg_temp.read_as(o, format($q$select count(*)::text from public.flock_profiles where user_id = %L$q$, m)) = '0'
    and pg_temp.read_as(o, format($q$select count(*)::text from storage.objects where bucket_id = 'flock-avatars' and name like %L$q$, m::text || '%')) = '0'
    and pg_temp.read_as(o, format($q$select count(*)::text from public.flock_chapter_roster('great-lakes') where user_id = %L$q$, m)) = '0'
    and pg_temp.read_as(o, format($q$select count(*)::text from public.flock_founders() where display_name = %L$q$, 'Member ' || left(m::text, 4))) = '0'
    and pg_temp.read_as(o, format($q$select count(*)::text from public.flock_visible_birds(array[%L]::uuid[], null)$q$, m)) = '0';
  if ok then passed := passed + 1; else failed := array_append(failed, 'profile, photo, roster, founders page and birds'); end if;
  ok := pg_temp.read_as(o, format($q$select count(*)::text from public.journey_view(%L)$q$, jm)) = '0'
    and pg_temp.read_as(ad, format($q$select count(*)::text from public.journey_view(%L)$q$, jm)) = '0'
    and pg_temp.read_as(o, format($q$select count(*)::text from public.journey_view_updates(%L) where update_id = %L$q$, jh, uh)) = '0'
    and pg_temp.read_as(o, format($q$select count(*)::text from public.journey_clip_refs(%L, null) where update_id = %L$q$, jh, uh)) = '0'
    and pg_temp.read_as(h, format($q$select count(*)::text from public.journey_view_updates(%L) where update_id = %L$q$, jh, uh)) = '1'
    and pg_temp.read_as(o, $q$select count(*)::text from public.journey_finisher_tips_for('nail-trims') where body = 'Tip from M'$q$) = '0';
  if ok then passed := passed + 1; else failed := array_append(failed, 'their journeys, their updates on someone else''s, and tips'); end if;
  -- Their own shared journey: open to them and the household as "Just me".
  ok := (select visibility from public.journeys where id = jm) = 'private'
    and pg_temp.read_as(m, format($q$select count(*)::text from public.journey_view(%L)$q$, jm)) = '1'
    and pg_temp.read_as(m, format($q$select count(*)::text from public.journey_view_updates(%L)$q$, jm)) = '1'
    and pg_temp.read_as(m, format($q$select count(*)::text from public.journey_clip_refs(%L, null)$q$, jm)) = '1'
    and pg_temp.read_as(h, format($q$select count(*)::text from public.journey_view_updates(%L)$q$, jm)) = '1'
    and pg_temp.read_as(m, format($q$select count(*)::text from public.journeys where id = %L$q$, jm)) = '1';
  if ok then passed := passed + 1; else failed := array_append(failed, 'their own shared journeys open as "Just me" at once'); end if;
  ok := true;
  if pg_temp.read_as(h, format($q$select sum(great_job)::text from public.journey_view_updates(%L)$q$, jm)) <> '0'
     or pg_temp.read_as(m, format($q$select sum(great_job)::text from public.journey_view_updates(%L)$q$, jm)) <> '0'
     or pg_temp.read_as(h, format($q$select count(*)::text from public.flock_comments_for('journey_update', %L)$q$, um)) not like 'error:%'
     or pg_temp.read_as(m, format($q$select count(*)::text from public.flock_comments_for('journey_update', %L)$q$, um)) not like 'error:%'
     or pg_temp.read_as(h, format($q$select count(*)::text from public.flock_comment_counts('journey_update', array[%L]::uuid[])$q$, um)) <> '0'
     or pg_temp.read_as(h, format($q$select followers::text from public.journey_view(%L)$q$, jm)) <> '0'
     or pg_temp.try_as(h, format($q$select public.journey_react('journey_update', %L, 'love_this', true)$q$, um), false) = 'ok'
     or pg_temp.read_as(h, format($q$select public.flock_journey_is_held(%L)::text$q$, jm)) <> 'true' then ok := false; end if;
  if ok then passed := passed + 1; else failed := array_append(failed, 'others'' comments and reactions on it are hidden from the household too'); end if;
  ok := pg_temp.try_as(h, format($q$select public.journey_set_visibility(%L, 'community')$q$, jm), false) = 'flock_journey_not_shareable'
    and pg_temp.try_as(h, format($q$select public.journey_set_visibility(%L, 'community')$q$, jp), false) = 'flock_journey_not_shareable';
  if ok then passed := passed + 1; else failed := array_append(failed, 'nobody in the household can share it again'); end if;
  -- A removed co-carer reads no Flock comments on someone else's shared journey, but can still log.
  ok := pg_temp.read_as(m, format($q$select count(*)::text from public.flock_comments_for('journey_update', %L)$q$, uh)) like 'error:%'
    and pg_temp.try_as(m, format($q$select public.journey_post_update(%L, 'cfstream:prclip000004', 'all_in', null, false)$q$, jh), false) = 'ok';
  if ok then passed := passed + 1; else failed := array_append(failed, 'a removed co-carer: updates save, no Flock comments'); end if;

  -- 6) Events, suggestions, pods, challenges, votes, roles.
  ok := (select status from public.flock_events where id = evh) = 'cancelled'
    and exists (select 1 from public.flock_notifications x where x.user_id = o and x.subject_id = evh and x.detail = 'cancelled' and x.note is null)
    and (select status from public.flock_events where id = sugg) = 'declined'
    and not exists (select 1 from public.flock_places where id = plc)
    and exists (select 1 from public.flock_places where name = 'Listed vet' and created_by = m)
    and not exists (select 1 from public.flock_event_rsvps where event_id = ev and user_id = m)
    and pg_temp.read_as(o, format($q$select going || '/' || coalesce(host_name, '-') || '/' || coalesce(host_id::text, '-') from public.flock_event(%L)$q$, evp)) = '1/-/-';
  if ok then passed := passed + 1; else failed := array_append(failed, 'events and suggestions'); end if;
  ok := (select left_at is not null from public.flock_pod_members where pod_id = pod and user_id = m)
    and pg_temp.read_as(o, format($q$select count(*)::text from public.flock_pod_members(%L)$q$, pod)) = '2'
    and (select pinned_post_id is null and featured_post_ids = '{}' from public.flock_challenges where id = ch)
    and pg_temp.read_as(o, format($q$select member_count::text from public.flock_challenge(%L)$q$, ch)) = '1'
    and pg_temp.read_as(o, format($q$select count(*)::text from public.flock_challenge_entries(%L, null, 20)$q$, ch)) = '0';
  if ok then passed := passed + 1; else failed := array_append(failed, 'pods and challenges'); end if;
  ok := not exists (select 1 from public.flock_reviewers where user_id = m) and (select status from public.rescue_redemptions where id = red) = 'declined';
  if ok then passed := passed + 1; else failed := array_append(failed, 'the reviewer role ends and a waiting rescue request is closed'); end if;

  -- 7) The doors.
  ok := pg_temp.try_as(m, $q$select public.flock_agree('great-lakes', 'M', true, private.flock_guidelines_version(), 'care_app')$q$, false) = 'flock_removed'
    and pg_temp.try_as(m, 'select * from public.flock_join()', false) = 'flock_removed'
    and pg_temp.try_as(m, 'select public.founding_set_show(true)', false) = 'flock_removed'
    and pg_temp.try_as(m, format('insert into public.flock_guideline_agreements (user_id, version) values (%L, 2)', m), false) = 'flock_removed'
    and pg_temp.read_as(m, $q$select reason from public.redeem_gift('KYA-PRCH-ECK2')$q$) = 'removed'
    and (select status from public.gift_purchases where id = gift) = 'paid'
    and pg_temp.read_as(m, $q$select reason from public.flock_rescue_check('CHECKSRESCUE1')$q$) = 'removed'
    and pg_temp.read_as(m, $q$select reason from public.flock_rescue_redeem('CHECKSRESCUE1', 'Pepper', 'Conure', current_date - 3)$q$) = 'removed'
    and (select count(*) from public.rescue_redemptions where user_id = m) = 1
    and pg_temp.read_as(m, $q$select reason from public.flock_beta_save('CHECKSBETA1')$q$) = 'removed'
    and public.flock_door(m) = 'removed';
  if ok then passed := passed + 1; else failed := array_append(failed, 'joining, agreeing, gift, rescue and founding are refused before anything is used'); end if;
  ok := (select count(*) from public.flock_standing_history x where x.user_id = m and x.action = 'blocked_attempt' and x.detail ->> 'door' = 'gift') = 1;
  if ok then passed := passed + 1; else failed := array_append(failed, 'a stopped attempt is in the history'); end if;
  ok := (select founding_price_open is false from public.billing_trial_context(m));
  perform public.billing_record_stripe_subscription(m, 'cus_prchecks', 'sub_prchecks', 'founding', 'canceled', 'prod', now(), false, false, true, null);
  ok := ok and (select forfeited_at is null from public.founding_claims where user_id = m);
  -- A payment that finished in the same moment is written down and gives no access.
  perform public.billing_record_stripe_subscription(m, 'cus_prchecks', 'sub_prrace', 'annual', 'active', 'prod', now() + interval '1 year', false, true, true, null);
  perform public.billing_record_store_subscription(m, 'apple', m::text || ':kya_flock_annual', 'annual', 'active', 'kya_flock_annual', now() + interval '1 year', false, true, null);
  ok := ok and not private.is_flock_member(m) and pg_temp.read_as(m, 'select public.flock_my_standing() ->> ''store''') = 'apple';
  if ok then passed := passed + 1; else failed := array_append(failed, 'founding price held but unusable, and no paid row gives access'); end if;

  -- 8) The cancellation's record.
  ok := exists (select 1 from public.flock_membership_ends_pending() x where x.user_id = m);
  j := public.flock_membership_end_result(m, false, 'api_error', null, 0);
  ok := ok and exists (select 1 from public.flock_membership_ends_pending() x where x.user_id = m);
  j := public.flock_membership_end_result(m, true, null, '[{"invoice_id": "in_1", "amount_cents": 25151, "currency": "usd", "why": "part"}]', 1);
  ok := ok and jsonb_array_length(j) = 1 and not exists (select 1 from public.flock_membership_ends_pending() x where x.user_id = m);
  j := public.flock_membership_end_result(m, true, null, '[{"invoice_id": "in_1", "amount_cents": 0, "currency": "usd", "why": "part"}, {"invoice_id": "in_2", "amount_cents": 1500, "currency": "usd", "why": "late"}]', 1);
  ok := ok and jsonb_array_length(j) = 1 and (select jsonb_array_length(refunds) = 2 and (refunds -> 0 ->> 'amount_cents') = '25151' from public.flock_membership_ends where user_id = m);
  if ok then passed := passed + 1; else failed := array_append(failed, 'refund amounts are written once and only added to'); end if;

  -- 9) A new account with the same address (the first one changed theirs).
  update auth.users set email = 'moved-' || mail where id = m;
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', nw, 'authenticated', 'authenticated', upper(mail), '{}', '{}', now(), now());
  ok := pg_temp.read_as(nw, 'select public.flock_my_standing()::text') like '%email_blocked%'
    and pg_temp.read_as(nw, 'select public.flock_my_standing()::text') not like '%Selling%'
    and pg_temp.try_as(nw, $q$select public.flock_agree('great-lakes', 'N', true, private.flock_guidelines_version(), 'care_app')$q$, false) = 'flock_email_blocked'
    and pg_temp.try_as(nw, $q$select public.claim_founding_spot('great-lakes')$q$, false) = 'flock_email_blocked'
    and pg_temp.read_as(nw, $q$select reason from public.redeem_gift('KYA-PRCH-ECK2')$q$) = 'email_blocked'
    and public.flock_door(nw) = 'email_blocked';
  insert into public.entitlements (user_id, plan, status, source, starts_at) values (nw, 'annual', 'active', 'manual', now() - interval '1 day');
  ok := ok and not private.is_flock_member(nw) and not private.can_use_flock(nw);
  if ok then passed := passed + 1; else failed := array_append(failed, 'a new account with the same address is stopped at every door'); end if;
  ok := public.flock_door(o) is null and private.is_flock_member(o);
  if ok then passed := passed + 1; else failed := array_append(failed, 'nobody else is affected'); end if;

  -- 10) Let back in, within 180 days.
  select removal_id into rem1 from public.flock_standing where user_id = m;
  ok := pg_temp.code_in(mail) = 'private.flock_blocked_accounts private.flock_removed_emails';
  if ok then passed := passed + 1; else failed := array_append(failed, 'while removed, the coded email is only on the two private lists: ' || pg_temp.code_in(mail)); end if;
  r := pg_temp.try_as(ad, format($q$select public.admin_flock_let_back_in(%L, 'They wrote in')$q$, m), true);
  ok := r = 'ok' and private.is_flock_member(m) and private.is_flock_member(nw) is not null and public.flock_door(nw) is null and private.is_flock_member(nw)
    and not exists (select 1 from private.flock_removed_emails x where x.user_id = m)
    and pg_temp.read_as(o, format($q$select count(*)::text from public.flock_post(%L)$q$, pm)) = '1'
    and pg_temp.read_as(o, format($q$select count(*)::text from public.flock_comments_for('post', %L)$q$, po)) = '2';
  if ok then passed := passed + 1; else failed := array_append(failed, 'let back in: posts and comments return, the coded email is gone: ' || r); end if;
  ok := pg_temp.code_in(mail) = '' and pg_temp.code_in('moved-' || mail) = '';
  if ok then passed := passed + 1; else failed := array_append(failed, 'let back in with an account: no table holds the coded email: ' || pg_temp.code_in(mail)); end if;
  ok := (select visibility from public.journeys where id = jm) = 'private'
    and pg_temp.read_as(m, $q$select count(*)::text from public.flock_journeys_to_share_again()$q$) = '1'
    and pg_temp.read_as(m, format($q$select count(*)::text from public.flock_comments_for('journey_update', %L)$q$, um)) like 'error:%';
  r := pg_temp.try_as(m, format($q$select public.journey_set_visibility(%L, 'community')$q$, jm), true);
  ok := ok and r = 'ok' and pg_temp.read_as(o, format($q$select sum(great_job)::text from public.journey_view_updates(%L)$q$, jm)) = '2'
    and pg_temp.read_as(o, format($q$select count(*)::text from public.flock_comments_for('journey_update', %L)$q$, um)) = '1'
    and pg_temp.read_as(m, $q$select count(*)::text from public.flock_journeys_to_share_again()$q$) = '0';
  if ok then passed := passed + 1; else failed := array_append(failed, 'journeys stay "Just me" until they share again, which brings everything back: ' || r); end if;
  perform public.billing_record_stripe_subscription(m, 'cus_prchecks', 'sub_prchecks', 'founding', 'canceled', 'prod', now(), false, false, true, null);
  ok := (select forfeited_at is null from public.founding_claims where user_id = m) and (select founding_price_open from public.billing_trial_context(m));
  if ok then passed := passed + 1; else failed := array_append(failed, 'the founding price is open again'); end if;

  -- 11) Removed for 180 days.
  r := pg_temp.try_as(ad, format($q$select public.admin_flock_remove(%L, 'Again')$q$, m), true);
  ok := not exists (select 1 from public.flock_removed_members_due() x where x.user_id = m) and public.flock_removed_member_purge(m) is null and exists (select 1 from public.flock_posts where id = pm);
  if ok then passed := passed + 1; else failed := array_append(failed, 'nothing is deleted early'); end if;
  update public.flock_standing set content_due_at = now() - interval '1 minute' where user_id = m;
  ok := exists (select 1 from public.flock_removed_members_due() x where x.user_id = m);
  j := public.flock_removed_member_purge(m);
  ok := ok and (j ->> 'posts')::int = 2
    and not exists (select 1 from public.flock_posts where author_id = m) and not exists (select 1 from public.flock_comments where author_id = m or id in (cj, cr))
    and not exists (select 1 from public.flock_reactions where user_id = m or subject_id = um)
    and not exists (select 1 from public.journey_finisher_tips where author_id = m)
    and exists (select 1 from public.flock_posts where id = po)
    and exists (select 1 from public.flock_deleted_items d where d.original_id = pm and d.purge_after <= now() and cardinality(d.photo_paths) = 1)
    and exists (select 1 from public.journeys where id = jm and visibility = 'private') and exists (select 1 from public.journey_updates where id = um and clip_ref is not null)
    and exists (select 1 from public.birds where id = bm)
    and (select forfeited_at is not null from public.founding_claims where user_id = m)
    and private.flock_removed(m) and public.flock_removed_member_purge(m) is null;
  if ok then passed := passed + 1; else failed := array_append(failed, 'after 180 days: the Flock side goes, the journey, its clips and the bird stay: ' || coalesce(j::text, 'null')); end if;

  -- 12) The history, and an account that's deleted (straight from auth.users, the least careful way).
  ok := false;
  begin update public.flock_standing_history set reason = 'edited' where user_id = m; exception when insufficient_privilege then ok := true; end;
  begin delete from public.flock_standing_history where user_id = m; ok := false; exception when insufficient_privilege then null; end;
  if ok then passed := passed + 1; else failed := array_append(failed, 'the history can''t be edited or deleted'); end if;
  select removal_id into rem2 from public.flock_standing where user_id = m;
  select array_agg(id) into hist from public.flock_standing_history where user_id = m;
  -- They change their address once more before deleting: this removal now has two codes.
  update auth.users set email = 'later-' || mail where id = m;
  delete from auth.users where id = nw;
  delete from auth.users where id = m;
  ok := cardinality(hist) > 5 and rem1 <> rem2
    and (select count(*) = cardinality(hist) and bool_and(x.user_id is null and x.reason is null and x.note is null and x.detail = '{}')
         from public.flock_standing_history x where x.id = any(hist))
    and (select count(*) = 2 and count(distinct x.removal_id) = 2 and bool_and(x.acted_by = ad)
         from public.flock_standing_history x where x.action = 'removed' and x.removal_id in (rem1, rem2))
    and exists (select 1 from public.flock_standing_history x where x.action = 'let_back_in' and x.removal_id = rem1)
    and exists (select 1 from public.flock_standing_history x where x.action = 'content_deleted' and x.removal_id = rem2);
  if ok then passed := passed + 1; else failed := array_append(failed, 'a deleted account: the reason, note and person are erased; the dates, action and admin stay, linked by removal'); end if;
  ok := pg_temp.code_in('moved-' || mail) = 'private.flock_removed_emails' and pg_temp.code_in('later-' || mail) = 'private.flock_removed_emails';
  if ok then passed := passed + 1; else failed := array_append(failed, 'a deleted account: the coded email is only on the private list: ' || pg_temp.code_in('moved-' || mail)); end if;
  ok := pg_temp.read_as(ad, format($q$select removal_id::text from public.admin_flock_find_email(%L)$q$, ' ' || upper('moved-' || mail))) = rem2::text
    and pg_temp.read_as(ad, format($q$select removal_id::text from public.admin_flock_find_email(%L)$q$, 'later-' || mail)) = rem2::text;
  if ok then passed := passed + 1; else failed := array_append(failed, 'a deleted account is found by either address'); end if;
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', nw, 'authenticated', 'authenticated', 'moved-' || mail, '{}', '{}', now(), now());
  ok := public.flock_door(nw) = 'email_blocked';
  r := pg_temp.try_as(ad, format($q$select public.admin_flock_let_back_in_email(%L)$q$, 'moved-' || mail), true);
  ok := ok and r = 'ok' and public.flock_door(nw) is null
    and (select count(*) = 1 and bool_and(x.acted_by = ad) from public.flock_standing_history x where x.action = 'let_back_in' and x.removal_id = rem2);
  if ok then passed := passed + 1; else failed := array_append(failed, 'the address stays blocked after the account is gone, until an admin lets it back: ' || r); end if;
  ok := pg_temp.code_in('moved-' || mail) = '' and pg_temp.code_in('later-' || mail) = '';
  if ok then passed := passed + 1; else failed := array_append(failed, 'let back in after the account was deleted: no table holds the coded email: ' || pg_temp.code_in('moved-' || mail)); end if;

  -- 13) Removed, account deleted, signed up again with the same address and removed
  -- again: letting the new account back in clears the old removal too.
  r := pg_temp.try_as(ad, format($q$select public.admin_flock_remove(%L, 'First')$q$, nw), true);
  select removal_id into rem1 from public.flock_standing where user_id = nw;
  delete from auth.users where id = nw;
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', again, 'authenticated', 'authenticated', 'moved-' || mail, '{}', '{}', now(), now());
  r := r || ' ' || pg_temp.try_as(ad, format($q$select public.admin_flock_remove(%L, 'Second')$q$, again), true);
  r := r || ' ' || pg_temp.try_as(ad, format($q$select public.admin_flock_let_back_in(%L)$q$, again), true);
  ok := r = 'ok ok ok' and public.flock_door(again) is null and pg_temp.code_in('moved-' || mail) = ''
    and (select count(*) = 1 from public.flock_standing_history x where x.action = 'let_back_in' and x.removal_id = rem1);
  if ok then passed := passed + 1; else failed := array_append(failed, 'letting a second account back in clears the address''s earlier removal: ' || r || ', door ' || coalesce(public.flock_door(again), 'open') || ', ' || pg_temp.code_in('moved-' || mail)); end if;

  raise exception 'FLOCK PAUSE REMOVE CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, '; ') else '' end;
end $$;
