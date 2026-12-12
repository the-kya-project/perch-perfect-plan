-- STEP 1 of 2: LOOK. Deletes nothing, changes nothing.
--
-- Shows what step 2 (2-remove.sql) would remove: the eight sample Community
-- members, everything they made, and the "Test voting" vote.
-- Run in the Supabase SQL editor on production (koyqdyamazuuwvqbttnj).

with sample (id, name) as (
  values
    ('f1a6ed00-0000-4000-8000-000000000001'::uuid, 'Maya R.'),
    ('f1a6ed00-0000-4000-8000-000000000002'::uuid, 'Daniel K.'),
    ('f1a6ed00-0000-4000-8000-000000000003'::uuid, 'Priya S.'),
    ('f1a6ed00-0000-4000-8000-000000000004'::uuid, 'Luis G.'),
    ('f1a6ed00-0000-4000-8000-000000000005'::uuid, 'Hannah W.'),
    ('f1a6ed00-0000-4000-8000-000000000006'::uuid, 'Jordan T.'),
    ('f1a6ed00-0000-4000-8000-000000000007'::uuid, 'Erin C.'),
    ('f1a6ed00-0000-4000-8000-000000000008'::uuid, 'Sophie V.')
),
posts as (select p.* from public.flock_posts p join sample s on s.id = p.author_id),
gone_comments as (
  select c.* from public.flock_comments c
  where c.author_id in (select id from sample)
     or (c.subject_type = 'post' and c.subject_id in (select id from posts))
     or c.parent_id in (select id from public.flock_comments where author_id in (select id from sample))
),
test_vote as (select * from public.flock_votes where lower(btrim(question)) = 'test voting')
select * from (
  select 1 as "order", 'Sample accounts (expect 8)' as "what", count(u.id)::text as "how many",
         coalesce(string_agg(coalesce(p.display_name, '(no name)') || ' <' || u.email || '>', ', ' order by s.id), '') as "details"
  from sample s join auth.users u on u.id = s.id left join public.flock_profiles p on p.user_id = s.id
  union all
  select 2, 'Posts by them', count(*)::text, coalesce(string_agg(coalesce(nullif(title, ''), '(no title)'), ' | ' order by title), '') from posts
  union all
  select 3, 'Comments by them', count(*)::text, '' from gone_comments where author_id in (select id from sample)
  union all
  select 4, 'Comments by OTHER people on their posts or replying to them (go too)', count(*)::text, coalesce(string_agg(left(body, 60), ' | '), '')
  from gone_comments where author_id not in (select id from sample)
  union all
  select 5, 'Reactions by them', count(*)::text, '' from public.flock_reactions where user_id in (select id from sample)
  union all
  select 6, 'The "Test voting" vote (expect 1)', count(*)::text, coalesce(string_agg(question || ', ' || status, ' | '), '') from test_vote
  union all
  select 7, 'Pictures on that vote (stay in storage, unseen)', count(*)::text, ''
  from public.flock_vote_choices where vote_id in (select id from test_vote) and photo_path is not null
  union all
  select 8, 'Sample accounts anyone has signed in with (expect 0)', count(*)::text, coalesce(string_agg(u.email, ', '), '')
  from auth.users u join sample s on s.id = u.id where u.last_sign_in_at is not null
  union all
  select 9, 'STAYS: everyone else in the Community', count(*)::text, coalesce(string_agg(display_name, ', ' order by created_at), '')
  from public.flock_profiles where user_id not in (select id from sample)
) t order by 1;
