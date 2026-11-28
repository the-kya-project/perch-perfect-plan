-- Backlog CR2: a member profile's Posts list ("Your profile and posts" in the
-- side menu opens your own). Additive only: one new read function, built on
-- private.flock_post_rows, so flock_post_visible decides exactly as it does
-- for the Feed (blocks either way, Do good review, chapter, pod and challenge
-- audiences, moderation). The author's own pending posts show only to them.
-- Newest first; p_before pages back. Flock users only.

create or replace function private.flock_member_posts(p_user_id uuid, p_before timestamptz, p_limit integer)
returns table (
  post_id uuid, author_id uuid, author_name text, author_region text, author_photo_path text, author_is_founder boolean,
  space text, region_slug text, region_name text, title text, body text, photo_count integer,
  bird_id uuid, bird_name text, bird_has_photo boolean, status text, review_note text,
  created_at timestamptz, edited_at timestamptz, is_mine boolean, comment_count integer,
  great_job integer, been_there integer, rooting_for_you integer, love_this integer, mine text[]
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform private.assert_can_use_flock();
  return query
    select r.* from private.flock_post_rows(auth.uid()) r
    where r.author_id = p_user_id
      and r.created_at < coalesce(p_before, 'infinity'::timestamptz)
    order by r.created_at desc, r.post_id
    limit least(greatest(coalesce(p_limit, 20), 1), 50);
end;
$$;

revoke all on function private.flock_member_posts(uuid, timestamptz, integer) from public, anon;
grant execute on function private.flock_member_posts(uuid, timestamptz, integer) to authenticated, service_role;

create or replace function public.flock_member_posts(p_user_id uuid, p_before timestamptz default null, p_limit integer default 20)
returns table (
  post_id uuid, author_id uuid, author_name text, author_region text, author_photo_path text, author_is_founder boolean,
  space text, region_slug text, region_name text, title text, body text, photo_count integer,
  bird_id uuid, bird_name text, bird_has_photo boolean, status text, review_note text,
  created_at timestamptz, edited_at timestamptz, is_mine boolean, comment_count integer,
  great_job integer, been_there integer, rooting_for_you integer, love_this integer, mine text[]
) language sql stable security invoker set search_path = ''
as $$
  select * from private.flock_member_posts(p_user_id, p_before, p_limit);
$$;

revoke all on function public.flock_member_posts(uuid, timestamptz, integer) from public, anon;
grant execute on function public.flock_member_posts(uuid, timestamptz, integer) to authenticated, service_role;
