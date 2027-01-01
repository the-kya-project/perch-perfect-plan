-- Cleaned bird photos (20270101223000_flock_clean_bird_photos.sql): the copies
-- and the results are for the server only, and a bird's result goes with it.
--
-- Self-contained: it raises at the end so the whole block rolls back.
--   "FLOCK BIRD PHOTOS CHECKS: n passed, 0 failed"          → all good
--   "FLOCK BIRD PHOTOS CHECKS: n passed, k failed: <names>" → which broke
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  passed int := 0; failed text[] := '{}';
  n int;
  q text;
  denied boolean;
  r text;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', a, 'authenticated', 'authenticated', a || '@example.com', '{}', '{}', now(), now());
  insert into public.birds (id, owner_id, name, species, photo_url) values (b, a, 'Kiwi', 'Budgie', a || '/one.jpg');

  set local role service_role;
  insert into public.flock_bird_photos (bird_id, source_path) values (b, a || '/one.jpg');
  select count(*) into n from public.flock_bird_photos where bird_id = b and not problem;
  reset role;
  if n = 1 then passed := passed + 1; else failed := array_append(failed, 'server writes'); end if;

  -- The bucket is private, for pictures we can clean.
  select count(*) into n from storage.buckets where id = 'flock-birds' and not public and allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];
  if n = 1 then passed := passed + 1; else failed := array_append(failed, 'bucket'); end if;

  -- Nobody using the app, the owner included, can read or write either.
  insert into storage.objects (bucket_id, name) values ('flock-birds', a || '/one.jpg');
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  foreach r in array array['authenticated', 'anon'] loop
    foreach q in array array[
      'select 1 from public.flock_bird_photos',
      'update public.flock_bird_photos set problem = false',
      format('insert into storage.objects (bucket_id, name) values (''flock-birds'', %L)', a || '/two.jpg')]
    loop
      denied := false;
      execute format('set local role %I', r);
      begin execute q; exception when insufficient_privilege then denied := true; end;
      reset role;
      if denied then passed := passed + 1; else failed := array_append(failed, r || ': ' || left(q, 40)); end if;
    end loop;
    execute format('set local role %I', r);
    select count(*) into n from storage.objects where bucket_id = 'flock-birds';
    reset role;
    if n = 0 then passed := passed + 1; else failed := array_append(failed, r || ' sees a copy'); end if;
  end loop;

  delete from public.birds where id = b;
  select count(*) into n from public.flock_bird_photos where bird_id = b;
  if n = 0 then passed := passed + 1; else failed := array_append(failed, 'goes with the bird'); end if;

  raise exception 'FLOCK BIRD PHOTOS CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, ', ') else '' end;
end $$;
