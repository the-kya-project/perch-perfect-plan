-- Cover focus points (Flock library only). Each cover can say which spot
-- matters most, so every crop (the Library's wide tiles, the series page
-- header, square thumbnails) keeps it in view: cover_focus_x / cover_focus_y,
-- 0–100 across and down the photo; null = the middle (50, 50). Set in Manage
-- library by tapping the photo; the app applies it as CSS object-position.
--
-- Additive for everything the care app uses: no care-app table, policy,
-- trigger or function changes, and the Flock gate is not touched. Within the
-- Flock-only library it adds two columns each to library_series,
-- library_chapters and library_resources (RLS on those tables already decides
-- who reads and writes them: admins write, readers read what's live) and
-- recreates flock_library_search, flock_library_search_many,
-- flock_library_resource and flock_library_series_detail from their
-- definitions in 20261129120000_flock_library_series_chapters.sql, adding the
-- focus fields only: same arguments, filters, sorting and SECURITY INVOKER.


-- 1) Columns -------------------------------------------------------------------------------

alter table public.library_series
  add column if not exists cover_focus_x smallint check (cover_focus_x between 0 and 100),
  add column if not exists cover_focus_y smallint check (cover_focus_y between 0 and 100);
alter table public.library_chapters
  add column if not exists cover_focus_x smallint check (cover_focus_x between 0 and 100),
  add column if not exists cover_focus_y smallint check (cover_focus_y between 0 and 100);
alter table public.library_resources
  add column if not exists cover_focus_x smallint check (cover_focus_x between 0 and 100),
  add column if not exists cover_focus_y smallint check (cover_focus_y between 0 and 100);


-- 2) Member reads, recreated with the focus fields (a function's columns can't change in place) --

drop function if exists public.flock_library_search(text, text, text, integer);
drop function if exists public.flock_library_search_many(text, text[], text[], text);
drop function if exists public.flock_library_resource(uuid);

create or replace function public.flock_library_search(
  p_q text default null, p_type text default null, p_topic text default null, p_limit integer default 100
)
returns table (
  id uuid, title text, summary text, resource_type text, topics text[], species text[],
  cover_path text, has_attachment boolean, vet_reviewed boolean, published_at timestamptz,
  has_video boolean, series_name text, episode_number integer, series_count integer,
  series_id uuid, chapter_id uuid, series_title text, series_cover_path text, series_sort_order integer,
  series_first_chapter_cover_path text, series_first_episode_id uuid,
  series_first_episode_cover_path text, series_first_episode_has_video boolean,
  cover_focus_x smallint, cover_focus_y smallint,
  series_cover_focus_x smallint, series_cover_focus_y smallint,
  series_first_chapter_cover_focus_x smallint, series_first_chapter_cover_focus_y smallint,
  series_first_episode_cover_focus_x smallint, series_first_episode_cover_focus_y smallint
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
         fc.cover_path, fe.id, fe.cover_path, fe.video_ref is not null,
         r.cover_focus_x, r.cover_focus_y, se.cover_focus_x, se.cover_focus_y,
         fc.cover_focus_x, fc.cover_focus_y, fe.cover_focus_x, fe.cover_focus_y
  from public.library_resources r
  left join public.library_series se on se.id = r.series_id
  left join lateral (
    select c.cover_path, c.cover_focus_x, c.cover_focus_y from public.library_chapters c
    where c.series_id = r.series_id
      and exists (select 1 from public.library_resources x where x.chapter_id = c.id and x.status = 'published')
    order by c.sort_order, c.created_at, c.id limit 1
  ) fc on r.series_id is not null
  left join lateral (
    select e.id, e.cover_path, e.video_ref, e.cover_focus_x, e.cover_focus_y from public.library_resources e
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

create or replace function public.flock_library_search_many(
  p_q text default null, p_types text[] default null, p_topics text[] default null, p_sort text default 'newest'
)
returns table (
  id uuid, title text, summary text, resource_type text, topics text[], species text[],
  cover_path text, has_attachment boolean, vet_reviewed boolean, published_at timestamptz,
  has_video boolean, series_name text, episode_number integer, series_count integer,
  series_id uuid, chapter_id uuid, series_title text, series_cover_path text, series_sort_order integer,
  series_first_chapter_cover_path text, series_first_episode_id uuid,
  series_first_episode_cover_path text, series_first_episode_has_video boolean,
  cover_focus_x smallint, cover_focus_y smallint,
  series_cover_focus_x smallint, series_cover_focus_y smallint,
  series_first_chapter_cover_focus_x smallint, series_first_chapter_cover_focus_y smallint,
  series_first_episode_cover_focus_x smallint, series_first_episode_cover_focus_y smallint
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
         fc.cover_path, fe.id, fe.cover_path, fe.video_ref is not null,
         r.cover_focus_x, r.cover_focus_y, se.cover_focus_x, se.cover_focus_y,
         fc.cover_focus_x, fc.cover_focus_y, fe.cover_focus_x, fe.cover_focus_y
  from public.library_resources r
  left join public.library_series se on se.id = r.series_id
  left join lateral (
    select c.cover_path, c.cover_focus_x, c.cover_focus_y from public.library_chapters c
    where c.series_id = r.series_id
      and exists (select 1 from public.library_resources x where x.chapter_id = c.id and x.status = 'published')
    order by c.sort_order, c.created_at, c.id limit 1
  ) fc on r.series_id is not null
  left join lateral (
    select e.id, e.cover_path, e.video_ref, e.cover_focus_x, e.cover_focus_y from public.library_resources e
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
  series_id uuid, chapter_id uuid, chapter_title text,
  cover_focus_x smallint, cover_focus_y smallint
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
         r.series_id, r.chapter_id, c.title,
         r.cover_focus_x, r.cover_focus_y
  from public.library_resources r
  left join public.library_chapters c on c.id = r.chapter_id
  where r.id = p_id and r.status = 'published';
$$;

create or replace function public.flock_library_series_detail(p_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select case when s.id is null then null else jsonb_build_object(
    'id', s.id, 'title', s.title, 'summary', s.summary, 'description', s.description,
    'cover_path', s.cover_path, 'cover_focus_x', s.cover_focus_x, 'cover_focus_y', s.cover_focus_y,
    'chapters', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'summary', c.summary, 'cover_path', c.cover_path, 'cover_focus_x', c.cover_focus_x, 'cover_focus_y', c.cover_focus_y, 'sort_order', c.sort_order)
                       order by c.sort_order, c.created_at, c.id)
      from public.library_chapters c where c.series_id = s.id
    ), '[]'::jsonb),
    'episodes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', r.id, 'title', r.title, 'summary', r.summary, 'resource_type', r.resource_type,
               'topics', r.topics, 'species', r.species, 'cover_path', r.cover_path,
               'cover_focus_x', r.cover_focus_x, 'cover_focus_y', r.cover_focus_y,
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
