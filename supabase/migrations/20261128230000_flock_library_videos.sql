-- Library videos and series (Flock). Admins upload a training video from
-- Manage library straight to Cloudflare Stream; Flock members watch it on the
-- resource page through signed playback. Resources that share a series name
-- show in the Library as one series, with episodes in order.
--
-- Additive for everything the care app uses: no care-app table, policy,
-- trigger or function changes, and the Flock gate (public.flock_enabled()) is
-- not touched. Within the Flock-only library it:
--   * adds three columns to library_resources (video_ref, series_name,
--     episode_number) and one service-role-only table, library_videos;
--   * replaces library_resources_published_complete so a published video
--     needs an uploaded video OR a web link (before: a web link only);
--   * recreates flock_library_search and flock_library_resource with the new
--     fields (a function's columns can't change in place), same arguments and
--     the same SECURITY INVOKER rule, so the table's RLS still decides;
--   * adds flock_library_series, the episodes of one series.
--
-- Who can do what is unchanged: admins create and edit (RLS on the table);
-- members read published rows only when private.can_read_library() is true
-- (the Flock gate AND can_use_flock), so free users and signed-out visitors
-- get nothing. Playback links are signed on the server, for one hour, only
-- for a resource the caller's own RLS lets them read
-- (src/lib/libraryVideo.functions.ts). The video's uid on its own plays
-- nothing: every upload requires signed URLs.


-- 1) Every video an admin's upload created ---------------------------------------------------

-- Written only by createLibraryVideoUpload (service role) before the upload
-- link is handed out, and deleted with the video. No app-user grant: a
-- resource may point only at a uid in here (trigger below), so a library
-- resource can never be made to play a care clip or any other video.
create table if not exists public.library_videos (
  uid        text primary key check (uid ~ '^[A-Za-z0-9]{8,64}$'),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.library_videos enable row level security;
revoke all on public.library_videos from public, anon, authenticated;
grant select, insert, update, delete on public.library_videos to service_role;


-- 2) The new columns ---------------------------------------------------------------------------

alter table public.library_resources
  add column if not exists video_ref text
    check (video_ref is null or video_ref ~ '^cfstream:[A-Za-z0-9]{8,64}$'),
  add column if not exists series_name text
    check (series_name is null or length(series_name) between 1 and 120),
  add column if not exists episode_number integer
    check (episode_number is null or episode_number between 1 and 999);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'library_resources_episode_needs_series') then
    alter table public.library_resources
      add constraint library_resources_episode_needs_series
      check (episode_number is null or series_name is not null);
  end if;
end $$;

-- A published resource can be found and opened: a summary, a topic, and for a
-- video an uploaded video or a web link; for a link, its web link.
alter table public.library_resources drop constraint if exists library_resources_published_complete;
alter table public.library_resources add constraint library_resources_published_complete check (
  status <> 'published'
  or (length(btrim(summary)) > 0
      and cardinality(topics) > 0
      and published_at is not null
      and (resource_type <> 'link' or external_url is not null)
      and (resource_type <> 'video' or external_url is not null or video_ref is not null))
);

-- Two published episodes of one series can't share a number (any spelling of
-- the series name counts as the same series). Drafts may, while being sorted.
create unique index if not exists library_resources_episode_unique
  on public.library_resources (lower(series_name), episode_number)
  where status = 'published' and episode_number is not null;

create index if not exists library_resources_series_idx
  on public.library_resources (lower(series_name)) where status = 'published' and series_name is not null;

-- Series name tidied (trimmed, inner spaces collapsed, empty as none), and a
-- video_ref must be one of the library's own uploads.
create or replace function private.library_resources_video_tidy()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.series_name := nullif(regexp_replace(btrim(coalesce(new.series_name, '')), '[[:space:]]+', ' ', 'g'), '');
  new.video_ref := nullif(btrim(coalesce(new.video_ref, '')), '');
  if new.video_ref is not null
     and (tg_op = 'INSERT' or new.video_ref is distinct from old.video_ref)
     and not exists (select 1 from public.library_videos v where 'cfstream:' || v.uid = new.video_ref) then
    raise exception 'video_ref must be a library upload' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.library_resources_video_tidy() from public, anon;
grant execute on function private.library_resources_video_tidy() to authenticated, service_role;

drop trigger if exists library_resources_video_tidy on public.library_resources;
create trigger library_resources_video_tidy before insert or update on public.library_resources
  for each row execute function private.library_resources_video_tidy();


-- 3) Member reads, recreated with the new fields (SECURITY INVOKER: RLS decides) --------------

drop function if exists public.flock_library_search(text, text, text, integer);
drop function if exists public.flock_library_resource(uuid);

-- Published resources, newest first. p_q: every word must appear in the
-- title, summary, body, series name or a species tag (case-insensitive; % and
-- _ are literal). p_type / p_topic: one type and one topic, or null for any.
-- series_count: how many published episodes the resource's series has.
create or replace function public.flock_library_search(
  p_q text default null, p_type text default null, p_topic text default null, p_limit integer default 100
)
returns table (
  id uuid, title text, summary text, resource_type text, topics text[], species text[],
  cover_path text, has_attachment boolean, vet_reviewed boolean, published_at timestamptz,
  has_video boolean, series_name text, episode_number integer, series_count integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select r.id, r.title, r.summary, r.resource_type, r.topics, r.species,
         r.cover_path, r.attachment_path is not null, r.vet_reviewed, r.published_at,
         r.video_ref is not null, r.series_name, r.episode_number,
         case when r.series_name is null then null else (
           select count(*)::integer from public.library_resources s
           where s.status = 'published' and lower(s.series_name) = lower(r.series_name)
         ) end
  from public.library_resources r
  where r.status = 'published'
    and (p_type is null or r.resource_type = p_type)
    and (p_topic is null or p_topic = any (r.topics))
    and not exists (
      select 1
      from regexp_split_to_table(btrim(coalesce(left(p_q, 100), '')), '[[:space:]]+') as w(word)
      where w.word <> ''
        and not (
          concat_ws(' ', r.title, r.summary, r.body, r.series_name, array_to_string(r.species, ' '))
          ilike '%' || replace(replace(replace(w.word, '\', '\\'), '%', '\%'), '_', '\_') || '%'
        )
    )
  order by r.published_at desc, r.id
  limit least(greatest(coalesce(p_limit, 100), 1), 200);
$$;

-- One published resource, in full. No row when it doesn't exist, isn't
-- published, or the caller may not read the library.
create or replace function public.flock_library_resource(p_id uuid)
returns table (
  id uuid, title text, summary text, body text, resource_type text, topics text[], species text[],
  cover_path text, external_url text, attachment_path text,
  vet_reviewed boolean, vet_reviewer text, vet_reviewed_on date, published_at timestamptz, updated_at timestamptz,
  has_video boolean, series_name text, episode_number integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select r.id, r.title, r.summary, r.body, r.resource_type, r.topics, r.species,
         r.cover_path, r.external_url, r.attachment_path,
         r.vet_reviewed, r.vet_reviewer, r.vet_reviewed_on, r.published_at, r.updated_at,
         r.video_ref is not null, r.series_name, r.episode_number
  from public.library_resources r
  where r.id = p_id and r.status = 'published';
$$;

-- The published episodes of one series (any spelling of its name), in order:
-- by episode number, then unnumbered ones by when they went live.
create or replace function public.flock_library_series(p_name text)
returns table (
  id uuid, title text, summary text, resource_type text, topics text[], species text[],
  cover_path text, has_attachment boolean, vet_reviewed boolean, published_at timestamptz,
  has_video boolean, series_name text, episode_number integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select r.id, r.title, r.summary, r.resource_type, r.topics, r.species,
         r.cover_path, r.attachment_path is not null, r.vet_reviewed, r.published_at,
         r.video_ref is not null, r.series_name, r.episode_number
  from public.library_resources r
  where r.status = 'published'
    and r.series_name is not null
    and lower(r.series_name) = lower(regexp_replace(btrim(coalesce(left(p_name, 120), '')), '[[:space:]]+', ' ', 'g'))
  order by r.episode_number nulls last, r.published_at, r.id
  limit 200;
$$;

revoke all on function public.flock_library_search(text, text, text, integer) from public, anon;
revoke all on function public.flock_library_resource(uuid) from public, anon;
revoke all on function public.flock_library_series(text) from public, anon;
grant execute on function public.flock_library_search(text, text, text, integer) to authenticated, service_role;
grant execute on function public.flock_library_resource(uuid) to authenticated, service_role;
grant execute on function public.flock_library_series(text) to authenticated, service_role;
