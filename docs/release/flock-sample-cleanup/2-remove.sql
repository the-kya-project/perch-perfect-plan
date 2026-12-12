-- STEP 2 of 2: REMOVE. Permanent. Run 1-preview.sql first and read its list.
--
-- Removes the eight sample Community members, everything they made, and the
-- "Test voting" vote. All or nothing: if any safety check fails it stops and
-- removes nothing.
-- Run in the Supabase SQL editor on production (koyqdyamazuuwvqbttnj).
--
-- CLAUDE.md says to delete accounts through the app, because SQL leaves files
-- behind. These accounts have no files, and this stops if any has one.

do $$
declare
  v_ids uuid[];
  v_posts uuid[];
  v_comments uuid[];
  v_votes uuid[];
  v_accounts_before int;
  v_accounts_after int;
  n int;
begin
  create temporary table sample_members on commit drop as
  select * from (values
    ('f1a6ed00-0000-4000-8000-000000000001'::uuid, 'Maya R.'),
    ('f1a6ed00-0000-4000-8000-000000000002'::uuid, 'Daniel K.'),
    ('f1a6ed00-0000-4000-8000-000000000003'::uuid, 'Priya S.'),
    ('f1a6ed00-0000-4000-8000-000000000004'::uuid, 'Luis G.'),
    ('f1a6ed00-0000-4000-8000-000000000005'::uuid, 'Hannah W.'),
    ('f1a6ed00-0000-4000-8000-000000000006'::uuid, 'Jordan T.'),
    ('f1a6ed00-0000-4000-8000-000000000007'::uuid, 'Erin C.'),
    ('f1a6ed00-0000-4000-8000-000000000008'::uuid, 'Sophie V.')
  ) as t (id, name);

  select coalesce(array_agg(u.id), '{}') into v_ids from auth.users u join sample_members s on s.id = u.id;
  select count(*) into v_accounts_before from auth.users;

  -- Safety checks ---------------------------------------------------------
  select count(*) into n from public.flock_profiles p join sample_members s on s.id = p.user_id where p.display_name <> s.name;
  if n > 0 then raise exception 'Stopped, nothing removed: % sample account(s) have a different name than expected.', n; end if;

  select count(*) into n from public.birds where owner_id = any (v_ids);
  if n > 0 then raise exception 'Stopped, nothing removed: a sample account owns a bird.'; end if;

  select count(*) into n from public.journeys where created_by = any (v_ids);
  if n > 0 then raise exception 'Stopped, nothing removed: a sample account started a journey.'; end if;

  select count(*) into n from public.entitlements where user_id = any (v_ids) and source <> 'manual';
  if n > 0 then raise exception 'Stopped, nothing removed: a sample account has a real membership.'; end if;

  select count(*) into n from public.founding_claims where user_id = any (v_ids);
  if n > 0 then raise exception 'Stopped, nothing removed: a sample account holds a founding spot.'; end if;

  select count(*) into n from storage.objects o where split_part(o.name, '/', 1) in (select i::text from unnest(v_ids) i);
  if n > 0 then raise exception 'Stopped, nothing removed: a sample account has % uploaded file(s), which SQL would leave behind.', n; end if;

  select coalesce(array_agg(id), '{}') into v_votes from public.flock_votes where lower(btrim(question)) = 'test voting';
  if cardinality(v_votes) > 1 then raise exception 'Stopped, nothing removed: more than one vote is called "Test voting".'; end if;

  -- Remove ----------------------------------------------------------------
  select coalesce(array_agg(id), '{}') into v_posts from public.flock_posts where author_id = any (v_ids);
  select coalesce(array_agg(id), '{}') into v_comments from public.flock_comments
  where author_id = any (v_ids) or (subject_type = 'post' and subject_id = any (v_posts))
     or parent_id in (select c.id from public.flock_comments c where c.author_id = any (v_ids));

  -- Flags and review decisions about their posts and comments aren't linked to
  -- them in the database, so they're cleared here.
  delete from public.flock_reports r
  where (r.subject_type = 'post' and r.subject_id = any (v_posts)) or (r.subject_type = 'comment' and r.subject_id = any (v_comments));
  delete from public.flock_moderation m
  where (m.subject_type = 'post' and m.subject_id = any (v_posts)) or (m.subject_type = 'comment' and m.subject_id = any (v_comments));

  -- Comments, reactions and notifications on a post go with it (triggers).
  delete from public.flock_posts where id = any (v_posts);
  delete from public.flock_votes where id = any (v_votes);
  -- Profiles, memberships, comments, reactions, ballots and the rest go with the account.
  delete from auth.users where id = any (v_ids);

  select count(*) into v_accounts_after from auth.users;
  if v_accounts_before - v_accounts_after <> cardinality(v_ids) then
    raise exception 'Stopped, nothing removed: more accounts would have gone than the samples.';
  end if;
end $$;

-- What's left. Every "left" number should be 0.
select
  (select count(*) from auth.users where id::text like 'f1a6ed00-0000-4000-8000-00000000000_') as "sample accounts left",
  (select count(*) from public.flock_posts where author_id::text like 'f1a6ed00-%') as "sample posts left",
  (select count(*) from public.flock_comments where author_id::text like 'f1a6ed00-%') as "sample comments left",
  (select count(*) from public.flock_votes where lower(btrim(question)) = 'test voting') as "test votes left",
  (select string_agg(display_name, ', ' order by created_at) from public.flock_profiles) as "members still here";
