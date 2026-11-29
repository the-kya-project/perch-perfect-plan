-- "Save to [bird]'s moments too" (backlog CR8, 20261129060000_moments_flock_post.sql):
-- the new nullable moments.flock_post_id changes nothing for existing moments,
-- a post is saved at most once, and the care app's owner-only moments policy
-- still decides who may add one (the server function inserts as the caller).
--
-- Self-contained: it raises at the end so the whole block rolls back.
--   "MOMENTS FLOCK POST CHECKS: n passed, 0 failed"          → all good
--   "MOMENTS FLOCK POST CHECKS: n passed, k failed: <names>" → which broke
do $$
declare
  o uuid := gen_random_uuid(); h uuid := gen_random_uuid();
  kiwi uuid;
  post uuid := gen_random_uuid();
  passed int := 0; failed text[] := '{}';
  n int;
  denied boolean;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', u::text || '@checks.invalid', '{}', '{}', now(), now()
  from unnest(array[o, h]) u;
  insert into public.birds (owner_id, name) values (o, 'Kiwi') returning id into kiwi;
  insert into public.bird_members (bird_id, user_id, role) values (kiwi, h, 'household');

  -- 1) The column is nullable, and moments without it save as before (two at once).
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.moments (bird_id, kind, title, on_date, recurs, auto_generated)
  values (kiwi, 'custom', 'First flight', '2026-11-01', false, false), (kiwi, 'custom', 'New perch', '2026-11-02', false, false);
  select count(*) into n from public.moments where bird_id = kiwi and flock_post_id is null;
  reset role;
  if n = 2 then passed := passed + 1; else failed := array_append(failed, 'existing moments unchanged'); end if;

  -- 2) The owner saves a post to the bird's moments.
  set local role authenticated;
  insert into public.moments (bird_id, kind, title, on_date, recurs, auto_generated, flock_post_id)
  values (kiwi, 'custom', 'Buzz stepped on the scale!', '2026-11-29', false, false, post);
  select count(*) into n from public.moments where flock_post_id = post;
  reset role;
  if n = 1 then passed := passed + 1; else failed := array_append(failed, 'owner saves'); end if;

  -- 3) The same post is never saved twice.
  denied := false;
  set local role authenticated;
  begin
    insert into public.moments (bird_id, kind, title, on_date, recurs, auto_generated, flock_post_id)
    values (kiwi, 'custom', 'Again', '2026-11-29', false, false, post);
  exception when unique_violation then
    denied := true;
  end;
  reset role;
  if denied then passed := passed + 1; else failed := array_append(failed, 'saved once'); end if;

  -- 4) A household member can't add one (moments stay owner-only to write)...
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  denied := false;
  set local role authenticated;
  begin
    insert into public.moments (bird_id, kind, title, on_date, recurs, auto_generated, flock_post_id)
    values (kiwi, 'custom', 'Not mine', '2026-11-29', false, false, gen_random_uuid());
  exception when insufficient_privilege then
    denied := true;
  end;
  reset role;
  if denied then passed := passed + 1; else failed := array_append(failed, 'household refused'); end if;

  -- 5) ...but reads it, as with every moment.
  set local role authenticated;
  select count(*) into n from public.moments where flock_post_id = post;
  reset role;
  if n = 1 then passed := passed + 1; else failed := array_append(failed, 'household reads'); end if;

  raise exception 'MOMENTS FLOCK POST CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, ', ') else '' end;
end $$;
