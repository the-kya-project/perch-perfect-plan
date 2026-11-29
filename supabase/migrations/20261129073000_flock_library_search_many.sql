-- Library search with several types and subjects, and a sort (backlog CR9,
-- docs/specs/community-navigation-redesign.md §7, mockups Final-06 / Final-07).
--
-- Additive only: one new function. flock_library_search (one type, one topic)
-- is kept as it is, so nothing that calls it changes.
--
-- flock_library_search_many(p_q, p_types, p_topics, p_sort) returns the same
-- columns as flock_library_search, for published resources only:
--   * p_q: every word must appear in the title, summary, body, series name or
--     a species tag (case-insensitive; % and _ are literal), as before;
--   * p_types: resource types ('guide', 'checklist', 'video', 'link'); a
--     resource matches any of them. Null or empty = any type;
--   * p_topics: subjects; a resource matches when it has any of them. Null or
--     empty = any subject;
--   * p_sort: 'newest' (the default, and anything unknown), 'oldest', or 'az'
--     (title, A to Z).
-- At most 200 rows, as the Library asks for today.
--
-- SECURITY INVOKER, so the table's RLS still decides who reads what: admins
-- everything published here, members published rows only while
-- private.can_read_library() is true, free users and signed-out visitors
-- nothing (no grant to anon).

create or replace function public.flock_library_search_many(
  p_q text default null, p_types text[] default null, p_topics text[] default null, p_sort text default 'newest'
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

revoke all on function public.flock_library_search_many(text, text[], text[], text) from public, anon;
grant execute on function public.flock_library_search_many(text, text[], text[], text) to authenticated, service_role;
