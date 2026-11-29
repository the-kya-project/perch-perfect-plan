-- Backlog CR3: the side menu's badges and the lime dot on the header's menu
-- tile (spec docs/specs/community-navigation-redesign.md §3, "Counts").
-- Additive only: one new table and three new functions. Nothing the care app
-- uses changes.
--
--   flock_seen: when you last opened each menu area (start / learn / good,
--     journeys, chapter). Own rows readable; written only by flock_mark_seen.
--   flock_mark_seen(area): set when you open that space on the Feed,
--     Journeys, the story viewer or your chapter.
--   flock_menu_counts(): what's new in each area since you last looked:
--     start, learn, good: live posts in that space;
--     journeys: updates on journeys you follow;
--     chapter: posts in your chapter, and its events that went live.
--   Everything is counted through the same visibility rules as the screens
--   (flock_post_visible, journey_viewable, the moderation and block filters
--   of journey_view_updates), so blocks either way, Do good review, chapter
--   audiences and hidden content all hold. Your own posts, updates and events
--   never count. An area you've never opened counts the last 7 days. Each
--   count stops at 10: the menu shows "9+" past nine.
-- Flock users only (assert_can_use_flock), so it's admins only while the Flock
-- is closed. Pinned by supabase/checks/flock_menu_counts_checks.sql.

create table if not exists public.flock_seen (
  user_id uuid not null references auth.users(id) on delete cascade,
  area    text not null check (area in ('start', 'learn', 'good', 'journeys', 'chapter')),
  seen_at timestamptz not null default now(),
  primary key (user_id, area)
);

alter table public.flock_seen enable row level security;

drop policy if exists "flock seen own rows" on public.flock_seen;
create policy "flock seen own rows" on public.flock_seen
  for select to authenticated using (user_id = auth.uid());

revoke all on public.flock_seen from public, anon, authenticated;
grant select on public.flock_seen to authenticated;
grant all on public.flock_seen to service_role;

create or replace function private.flock_mark_seen(p_area text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.assert_can_use_flock();
  if p_area is null or p_area not in ('start', 'learn', 'good', 'journeys', 'chapter') then
    raise exception 'unknown area' using errcode = '22023';
  end if;
  insert into public.flock_seen (user_id, area, seen_at)
  values (auth.uid(), p_area, now())
  on conflict (user_id, area) do update set seen_at = excluded.seen_at;
end;
$$;

revoke all on function private.flock_mark_seen(text) from public, anon;
grant execute on function private.flock_mark_seen(text) to authenticated, service_role;

create or replace function public.flock_mark_seen(p_area text)
returns void
language sql volatile security invoker set search_path = ''
as $$ select private.flock_mark_seen(p_area); $$;

revoke all on function public.flock_mark_seen(text) from public, anon;
grant execute on function public.flock_mark_seen(text) to authenticated, service_role;

create or replace function private.flock_menu_counts()
returns table (start integer, learn integer, good integer, journeys integer, chapter integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_me uuid := auth.uid();
  v_region text;
  v_default timestamptz := now() - interval '7 days';
  v_start timestamptz; v_learn timestamptz; v_good timestamptz; v_journeys timestamptz; v_chapter timestamptz;
begin
  perform private.assert_can_use_flock();
  select fp.region_slug into v_region from public.flock_profiles fp where fp.user_id = v_me;
  if v_region = 'other' then v_region := null; end if;
  select coalesce(max(s.seen_at) filter (where s.area = 'start'), v_default),
         coalesce(max(s.seen_at) filter (where s.area = 'learn'), v_default),
         coalesce(max(s.seen_at) filter (where s.area = 'good'), v_default),
         coalesce(max(s.seen_at) filter (where s.area = 'journeys'), v_default),
         coalesce(max(s.seen_at) filter (where s.area = 'chapter'), v_default)
    into v_start, v_learn, v_good, v_journeys, v_chapter
  from public.flock_seen s where s.user_id = v_me;

  return query select
    (select count(*)::integer from (
       select 1 from public.flock_posts p
       where p.space = 'start' and p.status = 'live' and p.author_id <> v_me and p.created_at > v_start
         and private.flock_post_visible(v_me, p.id)
       limit 10) x),
    (select count(*)::integer from (
       select 1 from public.flock_posts p
       where p.space = 'learn' and p.status = 'live' and p.author_id <> v_me and p.created_at > v_learn
         and private.flock_post_visible(v_me, p.id)
       limit 10) x),
    (select count(*)::integer from (
       select 1 from public.flock_posts p
       where p.space = 'good' and p.status = 'live' and p.author_id <> v_me and p.created_at > v_good
         and private.flock_post_visible(v_me, p.id)
       limit 10) x),
    (select count(*)::integer from (
       select 1 from public.journey_follows f
       join public.journey_updates u on u.journey_id = f.journey_id
       where f.user_id = v_me and u.author_id <> v_me and u.created_at > v_journeys
         and private.can_use_journeys(v_me)
         and private.journey_viewable(v_me, u.journey_id)
         -- journey_view_updates' moderation and block filters.
         and (not private.flock_is_hidden('journey_update', u.id) or private.has_bird_access(u.bird_id, v_me) is not null)
         and (not private.flock_blocked(v_me, u.author_id) or private.has_bird_access(u.bird_id, v_me) is not null)
       limit 10) x),
    case when v_region is null then 0 else
      (select count(*)::integer from (
         select 1 from public.flock_posts p
         where p.space = 'chapter' and p.region_slug = v_region and p.status = 'live' and p.author_id <> v_me
           and p.created_at > v_chapter and private.flock_post_visible(v_me, p.id)
         union all
         select 1 from public.flock_events e
         where e.region_slug = v_region and e.status = 'live' and e.created_by <> v_me
           and e.starts_at > now() and coalesce(e.reviewed_at, e.created_at) > v_chapter
           and private.flock_event_visible(v_me, e.id)
         limit 10) x)
    end;
end;
$$;

revoke all on function private.flock_menu_counts() from public, anon;
grant execute on function private.flock_menu_counts() to authenticated, service_role;

create or replace function public.flock_menu_counts()
returns table (start integer, learn integer, good integer, journeys integer, chapter integer)
language sql stable security invoker set search_path = ''
as $$ select * from private.flock_menu_counts(); $$;

revoke all on function public.flock_menu_counts() from public, anon;
grant execute on function public.flock_menu_counts() to authenticated, service_role;
