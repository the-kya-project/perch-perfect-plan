-- Library series and chapters as real records (Flock library only).
--
-- Before: a series was a free-text series_name on each resource plus an
-- episode number (20261129003000_flock_library_videos). Now:
--   * library_series: title, summary, optional description, optional cover,
--     display order.
--   * library_chapters: optional, inside a series: title, optional summary,
--     optional cover, order within the series.
--   * library_resources gains series_id, chapter_id and video_thumb_seconds
--     (the moment of an uploaded video used as its picture; null = 3 s).
--     episode_number is now the episode's order within its chapter, or within
--     the series when it has no chapters.
--
-- Additive for everything the care app uses: no care-app table, policy,
-- trigger or function changes, and the Flock gate (public.flock_enabled()) is
-- not touched. Within the Flock-only library it also:
--   * keeps series_name as a mirror of the series' title (so search by series
--     name and old ?name= links keep working), set by triggers;
--   * narrows library_resources_episode_unique to resources with no series
--     record (two chapters may each have an episode 1) and adds a unique index
--     per series and chapter;
--   * recreates flock_library_search, flock_library_search_many (the Library
--     list since 20261129073000_flock_library_search_many) and
--     flock_library_resource with the new fields, same arguments, sorting and
--     SECURITY INVOKER (RLS decides);
--   * adds flock_library_series_detail(series id);
--   * replaces private.library_file_readable so a series or chapter cover is
--     readable by exactly the people who can see that series or chapter;
--   * moves existing content: one series record per existing series name,
--     then "Kya's story" becomes "Kya's journey", with its episode "Kya's fear
--     of the dark" in a new chapter "Fearful bird" (episode 2). Nothing is
--     unpublished and no file moves.
--
-- Who can do what: admins create, edit and delete series and chapters (RLS);
-- library readers (private.can_read_library(): the Flock gate AND
-- can_use_flock) see a series or chapter only once it has a published
-- episode. Free users and signed-out visitors get nothing.


-- 1) Tables --------------------------------------------------------------------------------

create table if not exists public.library_series (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (length(btrim(title)) between 1 and 120),
  summary     text not null default '' check (length(summary) <= 300),
  description text not null default '' check (length(description) <= 4000),
  cover_path  text check (cover_path is null or cover_path ~ '^covers/[0-9a-f-]{36}\.jpg$'),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.library_chapters (
  id          uuid primary key default gen_random_uuid(),
  series_id   uuid not null references public.library_series (id) on delete cascade,
  title       text not null check (length(btrim(title)) between 1 and 120),
  summary     text not null default '' check (length(summary) <= 300),
  cover_path  text check (cover_path is null or cover_path ~ '^covers/[0-9a-f-]{36}\.jpg$'),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists library_chapters_series_idx on public.library_chapters (series_id, sort_order);

-- A series or chapter can't be deleted while a resource is in it (restrict):
-- the admin screens offer Remove only when it's empty.
alter table public.library_resources
  add column if not exists series_id uuid references public.library_series (id) on delete restrict,
  add column if not exists chapter_id uuid references public.library_chapters (id) on delete restrict,
  add column if not exists video_thumb_seconds numeric(7,1)
    check (video_thumb_seconds is null or (video_thumb_seconds >= 0 and video_thumb_seconds <= 900));

create index if not exists library_resources_series_id_idx on public.library_resources (series_id, chapter_id) where series_id is not null;

-- Episode numbers: unique among published episodes of one chapter (or of a
-- series without chapters). The old name-based rule now covers only
-- resources that aren't in a series record.
drop index if exists public.library_resources_episode_unique;
create unique index library_resources_episode_unique
  on public.library_resources (lower(series_name), episode_number)
  where status = 'published' and episode_number is not null and series_id is null;
create unique index if not exists library_resources_episode_in_series_unique
  on public.library_resources (series_id, coalesce(chapter_id, '00000000-0000-0000-0000-000000000000'::uuid), episode_number)
  where status = 'published' and episode_number is not null and series_id is not null;


-- 2) Tidy rules ---------------------------------------------------------------------------

create or replace function private.library_series_tidy()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.title := regexp_replace(btrim(coalesce(new.title, '')), '[[:space:]]+', ' ', 'g');
  new.summary := btrim(coalesce(new.summary, ''));
  if tg_table_name = 'library_series' then
    new.description := btrim(coalesce(new.description, ''));
  end if;
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

revoke all on function private.library_series_tidy() from public, anon;
grant execute on function private.library_series_tidy() to authenticated, service_role;

drop trigger if exists library_series_tidy on public.library_series;
create trigger library_series_tidy before insert or update on public.library_series
  for each row execute function private.library_series_tidy();
drop trigger if exists library_chapters_tidy on public.library_chapters;
create trigger library_chapters_tidy before insert or update on public.library_chapters
  for each row execute function private.library_series_tidy();

-- A chapter stays in its series (moving one would carry its episodes into a
-- series they weren't filed under).
create or replace function private.library_chapters_keep_series()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.series_id is distinct from old.series_id then
    raise exception 'a chapter stays in its series' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.library_chapters_keep_series() from public, anon;
grant execute on function private.library_chapters_keep_series() to authenticated, service_role;

drop trigger if exists library_chapters_keep_series on public.library_chapters;
create trigger library_chapters_keep_series before update on public.library_chapters
  for each row execute function private.library_chapters_keep_series();

-- A resource's chapter is in its series (a chapter alone fills in the
-- series), no series means no chapter, and series_name mirrors the series'
-- title. Runs after library_resources_video_tidy (trigger names sort), which
-- tidies a typed series_name for resources outside a series record.
create or replace function private.library_resources_series_link()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ch_series uuid;
begin
  if new.chapter_id is not null then
    select c.series_id into ch_series from public.library_chapters c where c.id = new.chapter_id;
    if new.series_id is null then
      new.series_id := ch_series;
    elsif ch_series is distinct from new.series_id then
      raise exception 'that chapter is in another series' using errcode = '23514';
    end if;
  end if;
  if new.series_id is not null then
    select s.title into new.series_name from public.library_series s where s.id = new.series_id;
  elsif tg_op = 'UPDATE' and old.series_id is not null then
    -- Taken out of its series: the mirrored name and its place go too.
    -- (Anything else keeps library_resources_episode_needs_series' refusal.)
    new.series_name := null;
    new.episode_number := null;
  end if;
  return new;
end;
$$;

revoke all on function private.library_resources_series_link() from public, anon;
grant execute on function private.library_resources_series_link() to authenticated, service_role;

drop trigger if exists library_resources_xseries_link on public.library_resources;
create trigger library_resources_xseries_link before insert or update on public.library_resources
  for each row execute function private.library_resources_series_link();

-- Renaming a series renames the mirror on its resources.
create or replace function private.library_series_rename()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.title is distinct from old.title then
    update public.library_resources set series_name = new.title where series_id = new.id;
  end if;
  return null;
end;
$$;

revoke all on function private.library_series_rename() from public, anon;
grant execute on function private.library_series_rename() to authenticated, service_role;

drop trigger if exists library_series_rename on public.library_series;
create trigger library_series_rename after update of title on public.library_series
  for each row execute function private.library_series_rename();


-- 3) Access --------------------------------------------------------------------------------

-- A series or chapter shows to readers once it holds a published episode.
create or replace function private.library_series_visible(p_series uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_series is not null
     and private.can_read_library()
     and exists (select 1 from public.library_resources r where r.series_id = p_series and r.status = 'published');
$$;

create or replace function private.library_chapter_visible(p_chapter uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_chapter is not null
     and private.can_read_library()
     and exists (select 1 from public.library_resources r where r.chapter_id = p_chapter and r.status = 'published');
$$;

revoke all on function private.library_series_visible(uuid) from public, anon;
revoke all on function private.library_chapter_visible(uuid) from public, anon;
grant execute on function private.library_series_visible(uuid) to authenticated, service_role;
grant execute on function private.library_chapter_visible(uuid) to authenticated, service_role;

alter table public.library_series enable row level security;
alter table public.library_chapters enable row level security;
revoke all on public.library_series from public, anon, authenticated;
revoke all on public.library_chapters from public, anon, authenticated;
grant select, insert, update, delete on public.library_series to authenticated, service_role;
grant select, insert, update, delete on public.library_chapters to authenticated, service_role;

drop policy if exists "library_series admins all" on public.library_series;
drop policy if exists "library_series readers see live" on public.library_series;
drop policy if exists "library_chapters admins all" on public.library_chapters;
drop policy if exists "library_chapters readers see live" on public.library_chapters;

create policy "library_series admins all" on public.library_series for all to authenticated
  using (private.is_admin(auth.uid())) with check (private.is_admin(auth.uid()));
create policy "library_series readers see live" on public.library_series for select to authenticated
  using (private.library_series_visible(id));
create policy "library_chapters admins all" on public.library_chapters for all to authenticated
  using (private.is_admin(auth.uid())) with check (private.is_admin(auth.uid()));
create policy "library_chapters readers see live" on public.library_chapters for select to authenticated
  using (private.library_chapter_visible(id));

-- Files: a published resource's cover or PDF (as before), or the cover of a
-- series or chapter the reader can see.
create or replace function private.library_file_readable(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_name is not null
     and private.can_read_library()
     and (
       exists (
         select 1 from public.library_resources r
         where r.status = 'published' and (r.cover_path = p_name or r.attachment_path = p_name)
       )
       or exists (select 1 from public.library_series s where s.cover_path = p_name and private.library_series_visible(s.id))
       or exists (select 1 from public.library_chapters c where c.cover_path = p_name and private.library_chapter_visible(c.id))
     );
$$;


-- 4) Member reads (SECURITY INVOKER: RLS decides) --------------------------------------------

drop function if exists public.flock_library_search(text, text, text, integer);
drop function if exists public.flock_library_search_many(text, text[], text[], text);
drop function if exists public.flock_library_resource(uuid);

-- As before, plus the resource's series record: id, title, cover, display
-- order, and the picture fallbacks for its card (the first chapter's cover
-- and the first episode in reading order: id, cover, video).
create or replace function public.flock_library_search(
  p_q text default null, p_type text default null, p_topic text default null, p_limit integer default 100
)
returns table (
  id uuid, title text, summary text, resource_type text, topics text[], species text[],
  cover_path text, has_attachment boolean, vet_reviewed boolean, published_at timestamptz,
  has_video boolean, series_name text, episode_number integer, series_count integer,
  series_id uuid, chapter_id uuid, series_title text, series_cover_path text, series_sort_order integer,
  series_first_chapter_cover_path text, series_first_episode_id uuid,
  series_first_episode_cover_path text, series_first_episode_has_video boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select r.id, r.title, r.summary, r.resource_type, r.topics, r.species,
         r.cover_path, r.attachment_path is not null, r.vet_reviewed, r.published_at,
         r.video_ref is not null, r.series_name, r.episode_number,
         case
           when r.series_id is not null then (
             select count(*)::integer from public.library_resources s
             where s.status = 'published' and s.series_id = r.series_id)
           when r.series_name is null then null
           else (
             select count(*)::integer from public.library_resources s
             where s.status = 'published' and s.series_id is null and lower(s.series_name) = lower(r.series_name))
         end,
         r.series_id, r.chapter_id, se.title, se.cover_path, se.sort_order,
         fc.cover_path, fe.id, fe.cover_path, fe.video_ref is not null
  from public.library_resources r
  left join public.library_series se on se.id = r.series_id
  left join lateral (
    select c.cover_path from public.library_chapters c
    where c.series_id = r.series_id
      and exists (select 1 from public.library_resources x where x.chapter_id = c.id and x.status = 'published')
    order by c.sort_order, c.created_at, c.id limit 1
  ) fc on r.series_id is not null
  left join lateral (
    select e.id, e.cover_path, e.video_ref from public.library_resources e
    left join public.library_chapters c on c.id = e.chapter_id
    where e.series_id = r.series_id and e.status = 'published'
    order by (c.id is null), c.sort_order, c.created_at, e.episode_number nulls last, e.published_at, e.id limit 1
  ) fe on r.series_id is not null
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

-- The Library list (several types and subjects, and a sort), with the same
-- series fields as flock_library_search. Sorting and filters as in
-- 20261129073000_flock_library_search_many.
create or replace function public.flock_library_search_many(
  p_q text default null, p_types text[] default null, p_topics text[] default null, p_sort text default 'newest'
)
returns table (
  id uuid, title text, summary text, resource_type text, topics text[], species text[],
  cover_path text, has_attachment boolean, vet_reviewed boolean, published_at timestamptz,
  has_video boolean, series_name text, episode_number integer, series_count integer,
  series_id uuid, chapter_id uuid, series_title text, series_cover_path text, series_sort_order integer,
  series_first_chapter_cover_path text, series_first_episode_id uuid,
  series_first_episode_cover_path text, series_first_episode_has_video boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select r.id, r.title, r.summary, r.resource_type, r.topics, r.species,
         r.cover_path, r.attachment_path is not null, r.vet_reviewed, r.published_at,
         r.video_ref is not null, r.series_name, r.episode_number,
         case
           when r.series_id is not null then (
             select count(*)::integer from public.library_resources s
             where s.status = 'published' and s.series_id = r.series_id)
           when r.series_name is null then null
           else (
             select count(*)::integer from public.library_resources s
             where s.status = 'published' and s.series_id is null and lower(s.series_name) = lower(r.series_name))
         end,
         r.series_id, r.chapter_id, se.title, se.cover_path, se.sort_order,
         fc.cover_path, fe.id, fe.cover_path, fe.video_ref is not null
  from public.library_resources r
  left join public.library_series se on se.id = r.series_id
  left join lateral (
    select c.cover_path from public.library_chapters c
    where c.series_id = r.series_id
      and exists (select 1 from public.library_resources x where x.chapter_id = c.id and x.status = 'published')
    order by c.sort_order, c.created_at, c.id limit 1
  ) fc on r.series_id is not null
  left join lateral (
    select e.id, e.cover_path, e.video_ref from public.library_resources e
    left join public.library_chapters c on c.id = e.chapter_id
    where e.series_id = r.series_id and e.status = 'published'
    order by (c.id is null), c.sort_order, c.created_at, e.episode_number nulls last, e.published_at, e.id limit 1
  ) fe on r.series_id is not null
  where r.status = 'published'
    and (coalesce(cardinality(p_types), 0) = 0 or r.resource_type = any (p_types))
    and (coalesce(cardinality(p_topics), 0) = 0 or r.topics && p_topics)
    and not exists (
      select 1
      from regexp_split_to_table(btrim(coalesce(left(p_q, 100), '')), '[[:space:]]+') as w(word)
      where w.word <> ''
        and not (
          concat_ws(' ', r.title, r.summary, r.body, r.series_name, array_to_string(r.species, ' '))
          ilike '%' || replace(replace(replace(w.word, '\', '\\'), '%', '\%'), '_', '\_') || '%'
        )
    )
  order by
    case when p_sort = 'az' then lower(r.title) end asc,
    case when p_sort = 'oldest' then r.published_at end asc,
    case when coalesce(p_sort, 'newest') not in ('az', 'oldest') then r.published_at end desc,
    r.id
  limit 200;
$$;

create or replace function public.flock_library_resource(p_id uuid)
returns table (
  id uuid, title text, summary text, body text, resource_type text, topics text[], species text[],
  cover_path text, external_url text, attachment_path text,
  vet_reviewed boolean, vet_reviewer text, vet_reviewed_on date, published_at timestamptz, updated_at timestamptz,
  has_video boolean, series_name text, episode_number integer,
  series_id uuid, chapter_id uuid, chapter_title text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select r.id, r.title, r.summary, r.body, r.resource_type, r.topics, r.species,
         r.cover_path, r.external_url, r.attachment_path,
         r.vet_reviewed, r.vet_reviewer, r.vet_reviewed_on, r.published_at, r.updated_at,
         r.video_ref is not null, r.series_name, r.episode_number,
         r.series_id, r.chapter_id, c.title
  from public.library_resources r
  left join public.library_chapters c on c.id = r.chapter_id
  where r.id = p_id and r.status = 'published';
$$;

-- One series: the series, its chapters in order, and its published episodes
-- (each with its chapter). Empty when the caller can't see the series. Only
-- chapters with a published episode come back to readers (RLS).
create or replace function public.flock_library_series_detail(p_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select case when s.id is null then null else jsonb_build_object(
    'id', s.id, 'title', s.title, 'summary', s.summary, 'description', s.description,
    'cover_path', s.cover_path,
    'chapters', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'summary', c.summary, 'cover_path', c.cover_path, 'sort_order', c.sort_order)
                       order by c.sort_order, c.created_at, c.id)
      from public.library_chapters c where c.series_id = s.id
    ), '[]'::jsonb),
    'episodes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', r.id, 'title', r.title, 'summary', r.summary, 'resource_type', r.resource_type,
               'topics', r.topics, 'species', r.species, 'cover_path', r.cover_path,
               'has_attachment', r.attachment_path is not null, 'vet_reviewed', r.vet_reviewed,
               'published_at', r.published_at, 'has_video', r.video_ref is not null,
               'series_name', r.series_name, 'episode_number', r.episode_number,
               'series_id', r.series_id, 'chapter_id', r.chapter_id)
             order by r.episode_number nulls last, r.published_at, r.id)
      from public.library_resources r where r.series_id = s.id and r.status = 'published'
    ), '[]'::jsonb)
  ) end
  from (select 1) one
  left join public.library_series s on s.id = p_id;
$$;

revoke all on function public.flock_library_search(text, text, text, integer) from public, anon;
revoke all on function public.flock_library_search_many(text, text[], text[], text) from public, anon;
revoke all on function public.flock_library_resource(uuid) from public, anon;
revoke all on function public.flock_library_series_detail(uuid) from public, anon;
grant execute on function public.flock_library_search(text, text, text, integer) to authenticated, service_role;
grant execute on function public.flock_library_search_many(text, text[], text[], text) to authenticated, service_role;
grant execute on function public.flock_library_resource(uuid) to authenticated, service_role;
grant execute on function public.flock_library_series_detail(uuid) to authenticated, service_role;

-- Old series links (/flock/library/series?name=…) find their series record.
create or replace function public.flock_library_series_id(p_name text)
returns uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select s.id from public.library_series s
  where lower(s.title) = lower(regexp_replace(btrim(coalesce(left(p_name, 120), '')), '[[:space:]]+', ' ', 'g'))
  order by s.sort_order, s.created_at
  limit 1;
$$;

revoke all on function public.flock_library_series_id(text) from public, anon;
grant execute on function public.flock_library_series_id(text) to authenticated, service_role;


-- 5) Move existing content over ------------------------------------------------------------

-- One series record per series name still typed on a resource (any spelling
-- is the same series), named as its earliest episode spells it, in the order
-- the series first went live.
insert into public.library_series (title, sort_order)
select n.title, (row_number() over (order by n.first_at, n.title))::integer
from (
  select distinct on (lower(r.series_name)) r.series_name as title,
         min(r.created_at) over (partition by lower(r.series_name)) as first_at
  from public.library_resources r
  where r.series_id is null and r.series_name is not null
  order by lower(r.series_name), r.episode_number nulls last, r.created_at
) n
where not exists (select 1 from public.library_series s where lower(s.title) = lower(n.title));

update public.library_resources r
set series_id = s.id
from public.library_series s
where r.series_id is null and r.series_name is not null and lower(s.title) = lower(r.series_name);

-- "Kya's story" becomes "Kya's journey" (the mirror on its episodes follows).
update public.library_series
set title = 'Kya''s journey'
where lower(title) = lower('Kya''s story')
  and not exists (select 1 from public.library_series x where lower(x.title) = lower('Kya''s journey'));

-- Its first chapter, "Fearful bird", holding "Kya's fear of the dark" as
-- episode 2 (its number already).
insert into public.library_chapters (series_id, title, sort_order)
select s.id, 'Fearful bird', 1
from public.library_series s
where lower(s.title) = lower('Kya''s journey')
  and not exists (select 1 from public.library_chapters c where c.series_id = s.id and lower(c.title) = lower('Fearful bird'));

update public.library_resources r
set chapter_id = c.id
from public.library_chapters c
join public.library_series s on s.id = c.series_id
where lower(s.title) = lower('Kya''s journey') and lower(c.title) = lower('Fearful bird')
  and r.series_id = s.id and r.chapter_id is null
  and lower(r.title) = lower('Kya''s fear of the dark');
