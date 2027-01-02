-- Pinned posts at the top of a space (asked for by Brittany, Jan 1, 2027).
--
-- Additive only: one new table, one trigger on flock_posts that touches only
-- that table, and new functions. No existing table, column, policy or function
-- changes, and nothing outside the Flock reads any of it.
--
--   * Start here, Flock talk and Do good only; never a chapter, pod or challenge.
--   * Only admins pin and unpin; the functions check it, and app users have no
--     grant on the table.
--   * At most two pins in a space (private.flock_pin_limit). A pinned post
--     that is waiting for review still counts.
--   * Only a live post can be pinned. Deleting it takes the pin with it
--     (foreign key); removing or declining it unpins it (the trigger).
--   * Editing keeps the pin. A Do good post goes back to review after an edit:
--     its pin stays, flock_pinned_posts leaves it out until it's live again,
--     and it comes back in the same place. The same goes for a post hidden
--     while its reports are looked at.
--   * The pin isn't on flock_posts, so pinning never marks a post as edited,
--     notifies anyone or counts as new activity (flock_menu_counts).
--
-- Pinned by supabase/checks/flock_post_pins_checks.sql.

create table if not exists public.flock_post_pins (
  post_id   uuid primary key references public.flock_posts(id) on delete cascade,
  space     text not null check (space in ('start', 'learn', 'good')),
  pinned_at timestamptz not null default clock_timestamp(),
  pinned_by uuid references auth.users(id) on delete set null
);
create index if not exists flock_post_pins_space_idx on public.flock_post_pins (space, pinned_at desc);
create index if not exists flock_post_pins_pinned_by_idx on public.flock_post_pins (pinned_by);

alter table public.flock_post_pins enable row level security;
revoke all on public.flock_post_pins from anon, authenticated;
grant select, insert, update, delete on public.flock_post_pins to service_role;
-- Read and written only through the functions below.
drop policy if exists "flock_post_pins no direct access" on public.flock_post_pins;
create policy "flock_post_pins no direct access" on public.flock_post_pins for select to authenticated using (false);

create or replace function private.flock_pin_limit()
returns integer language sql immutable set search_path = ''
as $$ select 2; $$;

-- A removed or declined post loses its pin. Waiting for review (pending, or
-- changes asked for) keeps it.
create or replace function private.flock_post_unpin_on_status()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.flock_post_pins x where x.post_id = new.id;
  return null;
end;
$$;
drop trigger if exists flock_posts_unpin on public.flock_posts;
create trigger flock_posts_unpin after update of status on public.flock_posts
  for each row when (new.status in ('removed', 'declined') and old.status is distinct from new.status)
  execute function private.flock_post_unpin_on_status();

-- Pin or unpin. Errors: pin_space (not one of the three spaces), pin_not_live,
-- pin_limit (two already; unpin one first). Pinning a pinned post changes nothing.
create or replace function private.admin_flock_post_pin(p_post_id uuid, p_on boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_space text;
  v_status text;
begin
  perform private.assert_can_use_flock();
  perform private.assert_flock_admin();
  if p_on is not true then
    delete from public.flock_post_pins x where x.post_id = p_post_id;
    return;
  end if;
  -- Held until the pin is saved, so a review decision can't slip in between.
  select p.space, p.status into v_space, v_status from public.flock_posts p where p.id = p_post_id for share;
  if v_space is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if v_space not in ('start', 'learn', 'good') then
    raise exception 'pin_space' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.flock_post_pins x where x.post_id = p_post_id) then
    return;
  end if;
  if v_status <> 'live' or private.flock_is_hidden('post', p_post_id) then
    raise exception 'pin_not_live' using errcode = 'P0001';
  end if;
  -- One at a time per space, so two admins can't both take the last place.
  perform pg_advisory_xact_lock(hashtext('flock_post_pins'), hashtext(v_space));
  if (select count(*) from public.flock_post_pins x where x.space = v_space) >= private.flock_pin_limit() then
    raise exception 'pin_limit' using errcode = 'P0001';
  end if;
  insert into public.flock_post_pins (post_id, space, pinned_by) values (p_post_id, v_space, auth.uid())
  on conflict (post_id) do nothing;
end;
$$;

-- A space's pinned posts, the most recent pin first: exactly the Feed's rows
-- and visibility (flock_post_rows), live posts only.
create or replace function private.flock_pinned_posts(p_space text)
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
    join public.flock_post_pins x on x.post_id = r.post_id
    where x.space = p_space and r.space = p_space and r.status = 'live'
      and not private.flock_is_hidden('post', r.post_id)
    order by x.pinned_at desc, r.post_id;
end;
$$;

-- Every pin, for admins: which posts the menu offers to unpin, and what's in
-- the way when a space is full, including a post nobody sees at the top now.
-- shown: it's at the top of its space for members.
create or replace function private.admin_flock_pins()
returns table (post_id uuid, space text, author_name text, title text, excerpt text, status text, shown boolean, pinned_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform private.assert_can_use_flock();
  perform private.assert_flock_admin();
  return query
    select p.id, x.space, fp.display_name, p.title, left(p.body, 140), p.status,
           p.status = 'live' and private.can_use_flock(p.author_id) and not private.flock_is_hidden('post', p.id),
           x.pinned_at
    from public.flock_post_pins x
    join public.flock_posts p on p.id = x.post_id
    left join public.flock_profiles fp on fp.user_id = p.author_id
    order by x.space, x.pinned_at desc, p.id;
end;
$$;

create or replace function public.admin_flock_post_pin(p_post_id uuid, p_on boolean)
returns void language sql volatile security invoker set search_path = ''
as $$ select private.admin_flock_post_pin(p_post_id, p_on); $$;

create or replace function public.flock_pinned_posts(p_space text)
returns table (
  post_id uuid, author_id uuid, author_name text, author_region text, author_photo_path text, author_is_founder boolean,
  space text, region_slug text, region_name text, title text, body text, photo_count integer,
  bird_id uuid, bird_name text, bird_has_photo boolean, status text, review_note text,
  created_at timestamptz, edited_at timestamptz, is_mine boolean, comment_count integer,
  great_job integer, been_there integer, rooting_for_you integer, love_this integer, mine text[]
) language sql stable security invoker set search_path = ''
as $$ select * from private.flock_pinned_posts(p_space); $$;

create or replace function public.admin_flock_pins()
returns table (post_id uuid, space text, author_name text, title text, excerpt text, status text, shown boolean, pinned_at timestamptz)
language sql stable security invoker set search_path = ''
as $$ select * from private.admin_flock_pins(); $$;

revoke all on function private.flock_pin_limit() from public, anon;
revoke all on function private.flock_post_unpin_on_status() from public, anon, authenticated;
revoke all on function private.admin_flock_post_pin(uuid, boolean) from public, anon;
revoke all on function private.flock_pinned_posts(text) from public, anon;
revoke all on function private.admin_flock_pins() from public, anon;
revoke all on function public.admin_flock_post_pin(uuid, boolean) from public, anon;
revoke all on function public.flock_pinned_posts(text) from public, anon;
revoke all on function public.admin_flock_pins() from public, anon;
grant execute on function private.flock_pin_limit() to authenticated, service_role;
grant execute on function private.admin_flock_post_pin(uuid, boolean) to authenticated, service_role;
grant execute on function private.flock_pinned_posts(text) to authenticated, service_role;
grant execute on function private.admin_flock_pins() to authenticated, service_role;
grant execute on function public.admin_flock_post_pin(uuid, boolean) to authenticated, service_role;
grant execute on function public.flock_pinned_posts(text) to authenticated, service_role;
grant execute on function public.admin_flock_pins() to authenticated, service_role;
