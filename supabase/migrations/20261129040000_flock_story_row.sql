-- Backlog CR4: the Feed's Journeys row (spec
-- docs/specs/community-navigation-redesign.md §4.1). Additive only: one new
-- table and new functions. Nothing the care app uses changes.
--
--   journey_story_seen: when you last opened each journey's stories. Own rows
--     readable; written only by journey_story_mark_seen.
--   journey_story_mark_seen(journey): set when the story viewer opens a
--     journey you may see.
--   journey_story_row(limit): the circles after "Your journey": journeys you
--     follow first (newest activity first), then community journeys to fill
--     the row, skills you're working on first, then the newest. Community
--     ones are never on a bird you can reach (those are "Your journey") and
--     always have a clip, so the story viewer has something to show. Each row
--     has its latest clip and whether that clip is newer than the last time
--     you opened the journey's stories (the ring).
--   Everything is read through journey_following(), journey_feed() and
--   journey_view_updates() as the caller, so a "Just me" journey, blocks
--   either way, hidden updates and the Flock's audience rules all hold.
-- Flock users only (assert_can_use_journeys and assert_can_use_flock), so it's
-- admins only while the Flock is closed. Pinned by
-- supabase/checks/flock_story_row_checks.sql.

create table if not exists public.journey_story_seen (
  user_id    uuid not null references auth.users(id) on delete cascade,
  journey_id uuid not null references public.journeys(id) on delete cascade,
  seen_at    timestamptz not null default now(),
  primary key (user_id, journey_id)
);

alter table public.journey_story_seen enable row level security;

drop policy if exists "journey story seen own rows" on public.journey_story_seen;
create policy "journey story seen own rows" on public.journey_story_seen
  for select to authenticated using (user_id = auth.uid());

revoke all on public.journey_story_seen from public, anon, authenticated;
grant select on public.journey_story_seen to authenticated;
grant all on public.journey_story_seen to service_role;

create or replace function private.journey_story_mark_seen(p_journey_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.assert_can_use_journeys();
  perform private.assert_can_use_flock();
  if p_journey_id is null or not private.journey_viewable(auth.uid(), p_journey_id) then
    raise exception 'journey not found' using errcode = 'P0002';
  end if;
  insert into public.journey_story_seen (user_id, journey_id, seen_at)
  values (auth.uid(), p_journey_id, now())
  on conflict (user_id, journey_id) do update set seen_at = excluded.seen_at;
end;
$$;

revoke all on function private.journey_story_mark_seen(uuid) from public, anon;
grant execute on function private.journey_story_mark_seen(uuid) to authenticated, service_role;

create or replace function public.journey_story_mark_seen(p_journey_id uuid)
returns void
language sql volatile security invoker set search_path = ''
as $$ select private.journey_story_mark_seen(p_journey_id); $$;

revoke all on function public.journey_story_mark_seen(uuid) from public, anon;
grant execute on function public.journey_story_mark_seen(uuid) to authenticated, service_role;

create or replace function private.journey_story_row(p_limit integer)
returns table (
  journey_id uuid, bird_id uuid, bird_name text, bird_has_photo boolean, skill text, status text, started_at timestamptz,
  is_mine boolean, source text, latest_update_id uuid, unseen boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_me uuid := auth.uid();
  v_limit integer := least(greatest(coalesce(p_limit, 12), 1), 30);
begin
  perform private.assert_can_use_journeys();
  perform private.assert_can_use_flock();
  return query
    with followed as (
      select f.*, 0 as rank_group, 0 as skill_rank from public.journey_following() f
    ),
    -- Skills you're working on (open journeys on birds you can reach).
    my_skills as (
      select distinct t.slug as template_slug from public.journeys j
      join public.journey_templates t on t.id = j.template_id
      where j.status = 'active' and private.has_bird_access(j.bird_id, v_me) is not null
    ),
    community as (
      select c.*, 1 as rank_group,
             case when c.template_slug in (select s.template_slug from my_skills s) then 0 else 1 end as skill_rank
      from public.journey_feed('for_you', 60) c
      where not c.is_mine and c.journey_id not in (select x.journey_id from followed x)
    ),
    candidates as (
      select * from followed
      union all
      select * from community
    ),
    with_clip as (
      select c.*, l.update_id as latest_update_id, l.created_at as latest_at
      from candidates c
      left join lateral (
        select u.update_id, u.created_at from public.journey_view_updates(c.journey_id) u
        where u.has_clip order by u.created_at desc limit 1
      ) l on true
    )
    select w.journey_id, w.bird_id, w.bird_name, w.bird_has_photo, w.skill, w.status, w.started_at, w.is_mine,
           case when w.rank_group = 0 then 'following' else 'community' end,
           w.latest_update_id,
           w.latest_at is not null and w.latest_at > coalesce(
             (select s.seen_at from public.journey_story_seen s where s.user_id = v_me and s.journey_id = w.journey_id),
             '-infinity'::timestamptz)
    from with_clip w
    where w.rank_group = 0 or w.latest_update_id is not null
    order by w.rank_group, w.skill_rank, w.last_activity desc
    limit v_limit;
end;
$$;

revoke all on function private.journey_story_row(integer) from public, anon;
grant execute on function private.journey_story_row(integer) to authenticated, service_role;

create or replace function public.journey_story_row(p_limit integer default 12)
returns table (
  journey_id uuid, bird_id uuid, bird_name text, bird_has_photo boolean, skill text, status text, started_at timestamptz,
  is_mine boolean, source text, latest_update_id uuid, unseen boolean
)
language sql stable security invoker set search_path = ''
as $$ select * from private.journey_story_row(p_limit); $$;

revoke all on function public.journey_story_row(integer) from public, anon;
grant execute on function public.journey_story_row(integer) to authenticated, service_role;
