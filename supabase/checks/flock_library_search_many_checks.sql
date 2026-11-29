-- Verification for 20261129073000_flock_library_search_many (backlog CR9).
--
-- Self-contained and leaves nothing behind: an admin, a Flock member, a free
-- user, and signed-out access; four published resources and a draft. Checks
-- several types and subjects at once, empty lists meaning "any", the three
-- sorts, search words, that drafts never show, that the old one-type
-- function still answers the same, and who reads it (the gate decides; free
-- users and signed-out visitors never). Then rolls back.
--   "FLOCK LIBRARY SEARCH MANY CHECKS: n passed, 0 failed"           → all good
--   "FLOCK LIBRARY SEARCH MANY CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
do $$
declare
  ad uuid := gen_random_uuid();
  mb uuid := gen_random_uuid();
  fr uuid := gen_random_uuid();
  ga uuid; gb uuid; ck uuid; ln uuid; dr uuid;
  passed int := 0; failed text[] := '{}';
  ok boolean; n int; denied boolean; ids uuid[];
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', x, 'authenticated', 'authenticated', x::text || '@checks.invalid', '{}', '{}', now(), now()
  from unnest(array[ad, mb, fr]) as x;
  insert into public.user_roles (user_id, role) values (ad, 'admin');
  insert into public.entitlements (user_id, plan, status, source, starts_at) values (mb, 'comp', 'active', 'manual', now() - interval '1 day');
  update public.flock_settings set ui_enabled = true where id;
  delete from public.library_resources;

  -- Published oldest to newest: ck, ga, ln, gb. Titles A to Z: ga, gb, ck, ln.
  insert into public.library_resources (title, summary, body, resource_type, topics, species, status)
  values ('Hormone season checklist', 'Spring changes.', 'Shorten the day.', 'checklist', array['hormones'], '{}', 'published') returning id into ck;
  insert into public.library_resources (title, summary, body, resource_type, topics, species, status)
  values ('Foraging for beginners', 'Paper cups first.', 'Wrap a treat.', 'guide', array['foraging', 'diet'], array['Caique'], 'published') returning id into ga;
  insert into public.library_resources (title, summary, body, resource_type, topics, external_url, status)
  values ('Rescue partners near you', 'Ways to help.', '', 'link', array['conservation'], 'https://example.com/rescue', 'published') returning id into ln;
  insert into public.library_resources (title, summary, body, resource_type, topics, status)
  values ('Getting started with training', 'Short sessions.', 'A target stick.', 'guide', array['training'], 'published') returning id into gb;
  insert into public.library_resources (title, summary, resource_type, topics, status)
  values ('An unfinished guide', 'Soon.', 'guide', array['training'], 'draft') returning id into dr;
  update public.library_resources set published_at = now() - interval '4 days' where id = ck;
  update public.library_resources set published_at = now() - interval '3 days' where id = ga;
  update public.library_resources set published_at = now() - interval '2 days' where id = ln;
  update public.library_resources set published_at = now() - interval '1 day' where id = gb;

  -- 1) Signed out: no grant.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
  denied := false; begin perform * from public.flock_library_search_many(null, null, null, 'newest'); exception when insufficient_privilege then denied := true; end; ok := ok and denied;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'signed out: no grant'); end if;

  -- 2) A free user: nothing, whatever the filters.
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', fr, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.flock_library_search_many(null, null, null, 'newest'); ok := ok and n = 0;
  select count(*) into n from public.flock_library_search_many(null, array['guide'], array['training'], 'az'); ok := ok and n = 0;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'free user: nothing'); end if;

  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- 3) No filters (null or empty lists): every published resource, newest
  --    first; never the draft.
  ok := true;
  ids := array(select x.id from public.flock_library_search_many(null, null, null, 'newest') x); ok := ok and ids = array[gb, ln, ga, ck];
  ids := array(select x.id from public.flock_library_search_many('', '{}', '{}', null) x); ok := ok and ids = array[gb, ln, ga, ck];
  ok := ok and not (dr = any (ids));
  if ok then passed := passed + 1; else failed := array_append(failed, 'no filters: all published, newest first'); end if;

  -- 4) Several types: any of them.
  ok := true;
  ids := array(select x.id from public.flock_library_search_many(null, array['guide', 'link'], null, 'newest') x); ok := ok and ids = array[gb, ln, ga];
  ids := array(select x.id from public.flock_library_search_many(null, array['video'], null, 'newest') x); ok := ok and cardinality(ids) = 0;
  if ok then passed := passed + 1; else failed := array_append(failed, 'several types: any of them'); end if;

  -- 5) Several subjects: a resource with any of them; with types too, both must hold.
  ok := true;
  ids := array(select x.id from public.flock_library_search_many(null, null, array['diet', 'hormones'], 'newest') x); ok := ok and ids = array[ga, ck];
  ids := array(select x.id from public.flock_library_search_many(null, array['guide'], array['training', 'hormones'], 'newest') x); ok := ok and ids = array[gb];
  if ok then passed := passed + 1; else failed := array_append(failed, 'several subjects, and with types'); end if;

  -- 6) The sorts: oldest first, A to Z, and anything unknown reads as newest.
  ok := true;
  ids := array(select x.id from public.flock_library_search_many(null, null, null, 'oldest') x); ok := ok and ids = array[ck, ga, ln, gb];
  ids := array(select x.id from public.flock_library_search_many(null, null, null, 'az') x); ok := ok and ids = array[ga, gb, ck, ln];
  ids := array(select x.id from public.flock_library_search_many(null, null, null, 'nonsense') x); ok := ok and ids = array[gb, ln, ga, ck];
  if ok then passed := passed + 1; else failed := array_append(failed, 'sorts'); end if;

  -- 7) Search words work as before (species tags too; % is literal).
  ok := true;
  ids := array(select x.id from public.flock_library_search_many('caique', null, null, 'newest') x); ok := ok and ids = array[ga];
  ids := array(select x.id from public.flock_library_search_many('  target   stick ', array['guide'], null, 'newest') x); ok := ok and ids = array[gb];
  select count(*) into n from public.flock_library_search_many('%', null, null, 'newest'); ok := ok and n = 0;
  if ok then passed := passed + 1; else failed := array_append(failed, 'search words'); end if;

  -- 8) The old function is still there and agrees for one type and one topic.
  ok := true;
  ok := ok and array(select x.id from public.flock_library_search(null, 'guide', 'training', 100) x)
             = array(select x.id from public.flock_library_search_many(null, array['guide'], array['training'], 'newest') x);
  ok := ok and array(select x.id from public.flock_library_search(null, null, null, 100) x)
             = array(select x.id from public.flock_library_search_many(null, null, null, 'newest') x);
  if ok then passed := passed + 1; else failed := array_append(failed, 'old function kept and agrees'); end if;
  reset role;

  -- 9) Once the gate opens to members (simulated, rolled back): a member reads
  --    the published resources; a free user still reads nothing.
  create or replace function public.flock_enabled()
  returns boolean language sql stable security invoker set search_path = ''
  as $f$ select private.can_use_flock(auth.uid()) and private.flock_ui_on(); $f$;
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', mb, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.flock_library_search_many(null, null, null, 'newest'); ok := ok and n = 4;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', fr, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.flock_library_search_many(null, null, null, 'newest'); ok := ok and n = 0;
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'gate open to members: members read, free users never'); end if;

  raise exception 'FLOCK LIBRARY SEARCH MANY CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, ', ') else '' end;
end $$;
