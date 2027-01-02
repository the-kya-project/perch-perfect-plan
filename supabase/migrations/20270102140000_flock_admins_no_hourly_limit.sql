-- Admins have no hourly limit in the Flock (Brittany, Jan 2, 2027).
--
-- private.flock_check_rate is the one place that checks the hourly limits on
-- posts, comments and photos, for every kind of post and comment, so this is
-- the only thing that changes. It now answers straight away for an admin,
-- using private.is_admin, the same check pinning uses.
--
-- Everyone else (members, founders, chapter leads) gets exactly what they had:
-- the rest of the function is word for word the version from
-- 20261108100000_flock_posts.sql, which is what production runs. The saved
-- numbers (flock_community_limits), every table, everyone's data and who may
-- call the function are untouched. Four photos per post, the guidelines
-- agreement and review for Do good posts are checked elsewhere and still apply
-- to admins.
--
-- Pinned by supabase/checks/flock_admin_limits_checks.sql and
-- supabase/checks/flock_posts_checks.sql.

create or replace function private.flock_check_rate(p_user_id uuid, p_kind text, p_photos integer)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit integer;
  v_used integer;
begin
  -- Admins have no hourly limit.
  if private.is_admin(p_user_id) then
    return;
  end if;
  select l.per_hour into v_limit from public.flock_community_limits l where l.kind = p_kind;
  if p_kind = 'posts' then
    select count(*) into v_used from public.flock_posts p where p.author_id = p_user_id and p.created_at > now() - interval '1 hour';
  else
    select count(*) into v_used from public.flock_comments c where c.author_id = p_user_id and c.created_at > now() - interval '1 hour';
  end if;
  if v_limit is not null and v_used >= v_limit then
    raise exception 'rate_limited' using errcode = 'P0001', detail = p_kind;
  end if;
  if coalesce(p_photos, 0) > 0 then
    select l.per_hour into v_limit from public.flock_community_limits l where l.kind = 'photos';
    select coalesce((select sum(cardinality(p.photo_paths)) from public.flock_posts p
                     where p.author_id = p_user_id and p.created_at > now() - interval '1 hour'), 0)
         + (select count(*) from public.flock_comments c
            where c.author_id = p_user_id and c.photo_path is not null and c.created_at > now() - interval '1 hour')
      into v_used;
    if v_limit is not null and v_used + p_photos > v_limit then
      raise exception 'rate_limited' using errcode = 'P0001', detail = 'photos';
    end if;
  end if;
end;
$$;
