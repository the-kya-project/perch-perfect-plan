-- Photos and PDFs are erased from storage once their record is gone.
--
-- Removing or replacing a photo or PDF, or deleting the record it's on, used to
-- change only the row: the file stayed in storage. Now the database puts the
-- file on a to-erase list in the same step, and a job
-- (/api/public/hooks/photo-erase, every 15 minutes) erases it at least 24 hours
-- later, after checking that nothing uses it. Rules: src/lib/photoErase.ts.
-- Pinned by supabase/checks/photo_erase_checks.sql.
--
--   1. photo_erase_list: the files waiting. No app user can read or change it.
--   2. Triggers on every care table that holds a photo or PDF. Row-level, so
--      they see each row a cascade deletes too, and they follow the row's own
--      access rules: a file is listed only because someone who may change or
--      delete its record did.
--   3. private.photo_in_use: does anything still point at a file? Every column
--      in REFERENCE_COLUMNS (src/lib/storageOrphans.ts).
--   4. The job's functions, for the server only.
--   5. The pause switch:
--        select public.admin_set_photo_erasing(false);   -- pause
--        select public.admin_set_photo_erasing(true);    -- start again
--        select * from public.photo_erasing_settings;    -- state, who, when
--        select * from public.photo_erase_list;          -- what's waiting
--      While paused, files still go on the list and none is erased.
--   6. Storage: nobody overwrites these files, and a person directly erases
--      only a file they uploaded that no record uses.
--
-- Deleting a whole bird or account still erases its files at once
-- (birdMedia.functions.ts, accountMedia.ts), before the rows go. The triggers
-- skip a file that's already gone, so those deletions add nothing here, except
-- a file that failed to erase, which now gets tried again.
--
-- Nothing already in storage is listed by this migration.

-- 1. The list ----------------------------------------------------------------

create table if not exists public.photo_erase_list (
  id              uuid primary key default gen_random_uuid(),
  bucket          text not null check (bucket in ('bird-photos', 'journal-photos', 'scan-photos', 'journal-attachments')),
  path            text not null,
  -- "table.column" the file was last on.
  source          text not null,
  -- The latest time a record let go of it: the 24 hours count from here.
  added_at        timestamptz not null default now(),
  -- True when the file isn't in its bird's or owner's folder, so it can't be
  -- shown to be theirs. Never erased by the job; someone looks at it.
  held            boolean not null default false,
  tries           integer not null default 0,
  last_tried_at   timestamptz,
  first_failed_at timestamptz,
  last_error      text,
  unique (bucket, path)
);
create index if not exists photo_erase_list_added_idx on public.photo_erase_list (added_at);

alter table public.photo_erase_list enable row level security;
revoke all on public.photo_erase_list from public, anon, authenticated;
grant select, insert, update, delete on public.photo_erase_list to service_role;

create table if not exists public.photo_erasing_settings (
  id                 boolean primary key default true check (id),
  paused             boolean not null default false,
  updated_at         timestamptz not null default now(),
  updated_by         uuid references auth.users (id) on delete set null,
  -- When each alert last went out (at most one a day of each).
  failing_alerted_at timestamptz,
  burst_alerted_at   timestamptz
);
insert into public.photo_erasing_settings (id) values (true) on conflict (id) do nothing;

alter table public.photo_erasing_settings enable row level security;
revoke all on public.photo_erasing_settings from public, anon, authenticated;
grant select, insert, update, delete on public.photo_erasing_settings to service_role;

create or replace function private.photo_erasing_paused()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- A missing row reads as paused: when in doubt, keep the files.
  select coalesce((select paused from public.photo_erasing_settings where id), true);
$$;

create or replace function public.admin_set_photo_erasing(p_on boolean)
returns public.photo_erasing_settings
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_row public.photo_erasing_settings;
begin
  if p_on is null then
    raise exception 'p_on must be true or false' using errcode = '22004';
  end if;
  -- Admin, the service role, or the database owner (SQL editor).
  perform private.assert_entitlement_admin();
  insert into public.photo_erasing_settings (id, paused, updated_at, updated_by)
  values (true, not p_on, now(), auth.uid())
  on conflict (id) do update
    set paused = excluded.paused, updated_at = excluded.updated_at, updated_by = excluded.updated_by
  returning * into v_row;
  return v_row;
end;
$$;

-- 3. Is a file still used? -----------------------------------------------------
-- Loose on purpose, like findOrphans: a value that only CONTAINS the path (a
-- full link) still protects the file. Inline pictures (data:) are skipped: they
-- hold the image itself and can't point at a file.
create or replace function private.photo_in_use(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(p_path, '') = '' or exists (
    select 1 from (
      select b.photo_url as v from public.birds b
      union all select a.photo_path from public.anchor_photos a
      union all select l.photo_url from public.photo_logs l
      union all select j.photo_path from public.journal_entries j
      union all select ja.storage_path from public.journal_attachments ja
      union all select m.photo_path from public.moments m
      union all select pb.photo_thumb from public.past_birds pb
      union all select unnest(array[
          c.baseline_droppings_path, c.baseline_clip_path, c.clip_anything_else_path,
          c.clip_bedtime_path, c.clip_food_prep_path, c.clip_food_water_path,
          c.clip_locations_path, c.clip_step_up_path, c.clip_targeting_path,
          c.clip_toys_foraging_path]) from public.care_plans c
      union all select fp.photo_path from public.flock_profiles fp
      union all select unnest(po.photo_paths) from public.flock_posts po
      union all select fc.photo_path from public.flock_comments fc
      union all select unnest(fd.photo_paths) from public.flock_deleted_items fd
      union all select ft.photo_path from public.flock_idea_tries ft
      union all select fi.photo_path from public.flock_ideas fi
      union all select fe.photo_path from public.flock_events fe
      union all select lr.cover_path from public.library_resources lr
      union all select lr.attachment_path from public.library_resources lr
      union all select vc.photo_path from public.flock_vote_choices vc
    ) refs
    where refs.v is not null and refs.v not like 'data:%' and strpos(refs.v, p_path) > 0
  );
$$;

-- 2. The triggers ----------------------------------------------------------------
-- Is the file still in storage? If that can't be read, say yes: a file listed
-- for nothing costs one empty try, a file left off the list is lost.
create or replace function private.photo_file_exists(p_bucket text, p_path text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return exists (select 1 from storage.objects o where o.bucket_id = p_bucket and o.name = p_path);
exception when others then
  return true;
end;
$$;

-- Arguments: the bucket, then the columns that can hold a file in it.
create or replace function private.list_photo_for_erasing()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_old    jsonb := to_jsonb(old);
  v_new    jsonb := case when tg_op = 'UPDATE' then to_jsonb(new) end;
  v_bucket text := tg_argv[0];
  v_col    text;
  v_path   text;
  v_folder text;
  v_bird   uuid;
  v_owner  uuid;
  v_theirs boolean;
begin
  for i in 1 .. tg_nargs - 1 loop
    v_col := tg_argv[i];
    v_path := v_old ->> v_col;
    -- Only "<id>/<file>": not an inline picture, a web link or a Cloudflare clip.
    continue when v_path is null or v_path !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/.+$';
    continue when tg_op = 'UPDATE' and v_new ->> v_col is not distinct from v_path;
    continue when not private.photo_file_exists(v_bucket, v_path);

    v_folder := lower(split_part(v_path, '/', 1));
    v_bird := (case when tg_table_name = 'birds' then v_old ->> 'id' else v_old ->> 'bird_id' end)::uuid;
    if v_bucket = 'bird-photos' then
      -- Kept by owner. A transferred bird's photo can still be in the previous
      -- owner's folder (when its move failed), so that folder counts too.
      if tg_table_name = 'birds' then
        v_owner := (v_old ->> 'owner_id')::uuid;
      else
        select b.owner_id into v_owner from public.birds b where b.id = v_bird;
        -- The bird went in the same delete: only its owner could have done that.
        v_owner := coalesce(v_owner, auth.uid());
      end if;
      v_theirs := v_folder = v_owner::text or exists (
        select 1 from public.handoffs h
        where h.bird_id = v_bird and h.status = 'accepted' and h.sender_user_id::text = v_folder)
      -- A co-owner uploads the bird's photo into their own folder.
      or exists (
        select 1 from public.bird_members bm where bm.bird_id = v_bird and bm.user_id::text = v_folder);
    else
      v_theirs := v_folder = v_bird::text;
    end if;

    insert into public.photo_erase_list as l (bucket, path, source, held)
    values (v_bucket, v_path, tg_table_name || '.' || v_col, not coalesce(v_theirs, false))
    on conflict (bucket, path) do update
      set added_at = now(), source = excluded.source, held = l.held and excluded.held,
          tries = 0, last_tried_at = null, first_failed_at = null, last_error = null;
  end loop;
  return null;
end;
$$;

revoke all on function private.photo_erasing_paused() from public, anon, authenticated;
revoke all on function private.photo_in_use(text) from public, anon, authenticated;
revoke all on function private.photo_file_exists(text, text) from public, anon, authenticated;
revoke all on function private.list_photo_for_erasing() from public, anon, authenticated;
revoke all on function public.admin_set_photo_erasing(boolean) from public, anon;
grant execute on function public.admin_set_photo_erasing(boolean) to authenticated, service_role;

drop trigger if exists birds_list_photo on public.birds;
create trigger birds_list_photo after delete or update of photo_url on public.birds
  for each row execute function private.list_photo_for_erasing('bird-photos', 'photo_url');

drop trigger if exists journal_entries_list_photo on public.journal_entries;
create trigger journal_entries_list_photo after delete or update of photo_path on public.journal_entries
  for each row execute function private.list_photo_for_erasing('journal-photos', 'photo_path');

drop trigger if exists journal_attachments_list_file on public.journal_attachments;
create trigger journal_attachments_list_file after delete or update of storage_path on public.journal_attachments
  for each row execute function private.list_photo_for_erasing('journal-attachments', 'storage_path');

drop trigger if exists moments_list_photo on public.moments;
create trigger moments_list_photo after delete or update of photo_path on public.moments
  for each row execute function private.list_photo_for_erasing('journal-photos', 'photo_path');

drop trigger if exists anchor_photos_list_photo on public.anchor_photos;
create trigger anchor_photos_list_photo after delete or update of photo_path on public.anchor_photos
  for each row execute function private.list_photo_for_erasing('journal-photos', 'photo_path');

drop trigger if exists photo_logs_list_photo on public.photo_logs;
create trigger photo_logs_list_photo after delete or update of photo_url on public.photo_logs
  for each row execute function private.list_photo_for_erasing('scan-photos', 'photo_url');

-- Care plans: droppings photos, and clips from before Cloudflare, are files in
-- bird-photos. Cloudflare clips (cfstream:…) are retired by clipReplace.ts.
drop trigger if exists care_plans_list_files on public.care_plans;
create trigger care_plans_list_files after delete or update of
    baseline_droppings_path, baseline_clip_path, clip_anything_else_path, clip_bedtime_path,
    clip_food_prep_path, clip_food_water_path, clip_locations_path, clip_step_up_path,
    clip_targeting_path, clip_toys_foraging_path on public.care_plans
  for each row execute function private.list_photo_for_erasing('bird-photos',
    'baseline_droppings_path', 'baseline_clip_path', 'clip_anything_else_path', 'clip_bedtime_path',
    'clip_food_prep_path', 'clip_food_water_path', 'clip_locations_path', 'clip_step_up_path',
    'clip_targeting_path', 'clip_toys_foraging_path');

-- 4. The job's functions (service role only) -----------------------------------

-- Files whose 24 hours are over, the least recently tried first, so one that
-- keeps failing never holds up the rest. None while paused.
create or replace function public.photo_erase_due(p_limit integer default 50)
returns table (id uuid, bucket text, path text)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.bucket, l.path
  from public.photo_erase_list l
  where not l.held and l.added_at <= now() - interval '24 hours'
    and not private.photo_erasing_paused()
  order by l.last_tried_at nulls first, l.added_at
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;

-- Asked right before each file is erased:
--   'erase'  nothing uses it
--   'kept'   something does, so it's off the list (letting go of it again
--            lists it again, with a new 24 hours)
--   'wait'   not due, held, or erasing was paused meanwhile
--   'gone'   no longer on the list
create or replace function public.photo_erase_check(p_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.photo_erase_list;
begin
  select * into v from public.photo_erase_list l where l.id = p_id for update;
  if not found then return 'gone'; end if;
  if v.held or v.added_at > now() - interval '24 hours' or private.photo_erasing_paused() then return 'wait'; end if;
  if private.photo_in_use(v.path) then
    delete from public.photo_erase_list l where l.id = p_id;
    return 'kept';
  end if;
  return 'erase';
end;
$$;

-- After the erase: off the list only once storage no longer has the file.
create or replace function public.photo_erase_done(p_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.photo_erase_list;
begin
  select * into v from public.photo_erase_list l where l.id = p_id for update;
  if not found then return true; end if;
  if exists (select 1 from storage.objects o where o.bucket_id = v.bucket and o.name = v.path) then return false; end if;
  delete from public.photo_erase_list l where l.id = p_id;
  return true;
end;
$$;

create or replace function public.photo_erase_failed(p_id uuid, p_error text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.photo_erase_list l
  set tries = l.tries + 1, last_tried_at = now(),
      first_failed_at = coalesce(l.first_failed_at, now()), last_error = left(p_error, 300)
  where l.id = p_id;
$$;

-- What the alerts go by, and whether each may go out (at most one a day).
create or replace function public.photo_erase_status()
returns table (paused boolean, waiting integer, held integer, added_last_hour integer, failing_a_day integer,
               failing_alert_due boolean, burst_alert_due boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select private.photo_erasing_paused(),
         count(l.id) filter (where not l.held)::int,
         count(l.id) filter (where l.held)::int,
         count(l.id) filter (where l.added_at > now() - interval '1 hour')::int,
         count(l.id) filter (where l.first_failed_at <= now() - interval '24 hours')::int,
         coalesce(max(s.failing_alerted_at), '-infinity') <= now() - interval '24 hours',
         coalesce(max(s.burst_alerted_at), '-infinity') <= now() - interval '24 hours'
  from (select 1) one
  left join public.photo_erasing_settings s on s.id
  left join public.photo_erase_list l on true;
$$;

create or replace function public.photo_erase_alerted(p_kind text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.photo_erasing_settings s
  set failing_alerted_at = case when p_kind = 'failing' then now() else s.failing_alerted_at end,
      burst_alerted_at = case when p_kind = 'burst' then now() else s.burst_alerted_at end
  where s.id;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.photo_erase_due(integer)', 'public.photo_erase_check(uuid)', 'public.photo_erase_done(uuid)',
    'public.photo_erase_failed(uuid, text)', 'public.photo_erase_status()', 'public.photo_erase_alerted(text)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end;
$$;

-- 6. Storage rules ----------------------------------------------------------------
-- Overwriting: no one. The app always uploads under a new random name, and the
-- one move (a transferred bird's photo) is done by the server.
drop policy if exists "bird-photos owner update" on storage.objects;
drop policy if exists "journal-photos member update" on storage.objects;
drop policy if exists "scan-photos member update" on storage.objects;
drop policy if exists "journal-attachments member update" on storage.objects;

-- Erasing directly: only a file you uploaded that no record uses, such as a
-- PDF whose record didn't save. A file on the list waits for the job.
create or replace function private.photo_may_erase(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not private.photo_in_use(p_path)
     and not exists (select 1 from public.photo_erase_list l where l.path = p_path);
$$;
revoke all on function private.photo_may_erase(text) from public, anon;
grant execute on function private.photo_may_erase(text) to authenticated;

drop policy if exists "bird-photos owner delete" on storage.objects;
create policy "bird-photos owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'bird-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
         and owner_id = (select auth.uid())::text and private.photo_may_erase(name));

drop policy if exists "journal-photos member delete" on storage.objects;
create policy "journal-photos member delete" on storage.objects for delete to authenticated
  using (bucket_id = 'journal-photos' and private.has_bird_access(public.safe_uuid((storage.foldername(name))[1]), (select auth.uid())) is not null
         and owner_id = (select auth.uid())::text and private.photo_may_erase(name));

drop policy if exists "scan-photos member delete" on storage.objects;
create policy "scan-photos member delete" on storage.objects for delete to authenticated
  using (bucket_id = 'scan-photos' and private.has_bird_access(public.safe_uuid((storage.foldername(name))[1]), (select auth.uid())) is not null
         and owner_id = (select auth.uid())::text and private.photo_may_erase(name));

drop policy if exists "journal-attachments member delete" on storage.objects;
create policy "journal-attachments member delete" on storage.objects for delete to authenticated
  using (bucket_id = 'journal-attachments' and private.has_bird_access(public.safe_uuid((storage.foldername(name))[1]), (select auth.uid())) is not null
         and owner_id = (select auth.uid())::text and private.photo_may_erase(name));

-- The job ---------------------------------------------------------------------------
-- Production only, where the care app's own jobs run: staging and preview
-- branches would otherwise call production's hook with their own token.
do $$
begin
  if to_regclass('cron.job') is null then
    raise notice 'pg_cron not installed; photo-erase-15min not scheduled';
    return;
  end if;
  if not exists (select 1 from cron.job where jobname = 'onboarding-emails-daily') then
    raise notice 'not production; photo-erase-15min not scheduled';
    return;
  end if;
  if not exists (select 1 from cron.job where jobname = 'photo-erase-15min') then
    perform cron.schedule('photo-erase-15min', '11,26,41,56 * * * *',
      $cmd$select private.call_cron_hook('/api/public/hooks/photo-erase', '{}'::jsonb)$cmd$);
  end if;
end;
$$;
