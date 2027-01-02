-- Post an update no longer asks "How into it was [bird]?" (Brittany, Jan 2, 2027),
-- so an update can be posted without an answer. This is the live function with
-- one condition changed: no answer is accepted; an answer that isn't one of the
-- three is still refused. Screens opened before the release still send one, and
-- it's still saved. Answers already given stay on journey_updates.engagement.

create or replace function private.journey_post_update(p_journey_id uuid, p_clip_ref text, p_engagement text, p_caption text, p_big_moment boolean)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  j public.journeys;
  l public.journey_limits;
  v_used integer;
  v_caption text := nullif(btrim(coalesce(p_caption, '')), '');
  v_next integer;
  v_id uuid;
begin
  j := private.journey_for_member(p_journey_id);
  if j.status <> 'active' then
    raise exception 'this journey isn''t active' using errcode = '22023';
  end if;
  if p_engagement is not null and p_engagement not in ('all_in', 'distracted', 'not_today') then
    raise exception 'how into it was your bird?' using errcode = '22023';
  end if;
  if v_caption is not null and length(v_caption) > 1000 then
    raise exception 'keep it under 1,000 characters' using errcode = '22023';
  end if;
  if p_clip_ref is null or p_clip_ref !~ '^cfstream:[A-Za-z0-9]{8,64}$' or not exists (
    select 1 from public.clip_assets c where c.uid = substring(p_clip_ref from 10) and c.bird_id = j.bird_id
  ) then
    raise exception 'that clip is not for this bird' using errcode = '42501';
  end if;

  l := private.journey_limits_for(auth.uid());
  select count(*)::integer into v_used from public.journey_updates u where u.journey_id = j.id and u.clip_ref is not null;
  if l.max_clips_per_journey is not null and v_used >= l.max_clips_per_journey then
    raise exception 'this journey has reached its clip limit' using errcode = '42501';
  end if;

  -- Journeys that still have milestone rows (history) keep recording which one was next.
  select min(m.position) into v_next from public.journey_milestones m where m.journey_id = j.id and m.state = 'todo';

  insert into public.journey_updates (journey_id, bird_id, author_id, clip_ref, engagement, caption, is_question, milestone_position, is_big_moment)
  values (j.id, j.bird_id, auth.uid(), p_clip_ref, p_engagement, v_caption, coalesce(v_caption like '%?%', false), v_next, coalesce(p_big_moment, false))
  returning id into v_id;
  update public.journeys set updated_at = now() where id = j.id;
  return v_id;
end;
$$;

revoke all on function private.journey_post_update(uuid, text, text, text, boolean) from public, anon;
grant execute on function private.journey_post_update(uuid, text, text, text, boolean) to authenticated, service_role;
