-- Community names: never made from an email address, and never blank.
--
-- Cause (Dec 29, 2026): claim_founding_spot() creates the founder's community
-- profile so they have a chapter at launch. With no name on their care
-- profile it used the part of their email before the @, and joining later
-- (flock_agree) only ever changed the chapter, so that stayed as the name
-- other members see. Everyone else without a name became "Member".
--
-- Now:
--   * the claim uses a real name or the placeholder "Founding member";
--   * flock_agree refuses to join someone who has no name ('name_required');
--   * flock_name_needed() tells the app to ask before letting them in, and
--     flock_set_name() saves the answer;
--   * the founding members page shows "Founding member" in place of a name
--     made from an email.
--
-- No stored name is changed here. flock_profiles.name_chosen_at is empty on
-- every existing row; it only matters for a name that is a placeholder or
-- exactly the email's first part. Those people are asked once, and picking the
-- same name on purpose keeps it. "Exactly" includes capitals, as in
-- src/lib/personName.ts: the old fallbacks copied it as written, so "Ana" for
-- ana@… is a real name.

alter table public.flock_profiles add column if not exists name_chosen_at timestamptz;
comment on column public.flock_profiles.name_chosen_at is
  'When the member picked display_name themself. Null: set for them, or from before Dec 29, 2026.';

-- Not a name: blank, one of our placeholders, or a whole email address.
create or replace function private.flock_name_blank(p_name text)
returns boolean language sql immutable set search_path = ''
as $$
  select coalesce(p_name, '') ~ '^\s*$'
      or lower(btrim(p_name)) in ('member', 'founding member')
      or p_name ~ '[^\s@]+@[^\s@]+';
$$;

-- Exactly the part of their address before the @ (cut to 50, as it was stored).
create or replace function private.flock_name_from_email(p_user_id uuid, p_name text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from auth.users u
                 where u.id = p_user_id and split_part(u.email, '@', 1) <> ''
                   and btrim(p_name) in (split_part(u.email, '@', 1), btrim(left(split_part(u.email, '@', 1), 50))));
$$;

-- The first real name on the care profile, or null.
create or replace function private.flock_care_name(p_user_id uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select btrim(left(btrim(n.name), 50))
  from public.profiles p,
       lateral (values (1, p.first_name), (2, p.display_name), (3, p.full_name)) as n(pos, name)
  where p.id = p_user_id
    and not private.flock_name_blank(n.name)
    and not private.flock_name_from_email(p_user_id, n.name)
  order by n.pos limit 1;
$$;

-- Do we have to ask this person for a name? A paused member isn't asked: they
-- can't change their profile until the pause ends.
create or replace function private.flock_name_needed(p_user_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select case
    when p_user_id is null or private.flock_on_hold(p_user_id) then false
    else coalesce(
      (select fp.name_chosen_at is null
              and (private.flock_name_blank(fp.display_name) or private.flock_name_from_email(p_user_id, fp.display_name))
       from public.flock_profiles fp where fp.user_id = p_user_id),
      private.flock_care_name(p_user_id) is null)
  end;
$$;

-- Only ever about yourself.
create or replace function private.flock_my_name_needed()
returns boolean language sql stable security definer set search_path = ''
as $$ select private.flock_name_needed(auth.uid()); $$;

create or replace function private.flock_set_name(p_name text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_name text := btrim(left(btrim(coalesce(p_name, '')), 50));
begin
  if v_user is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not coalesce(public.flock_enabled(), false) then
    raise exception 'the Flock isn''t open to you yet' using errcode = '42501';
  end if;
  perform private.flock_assert_door(v_user);
  perform private.assert_can_use_flock();
  if private.flock_name_blank(v_name) then
    raise exception 'name_required' using errcode = '22023';
  end if;
  update public.flock_profiles set display_name = v_name, name_chosen_at = now() where user_id = v_user;
  if not found then
    -- An admin or a comp member with no profile yet; setup asks for the chapter.
    insert into public.flock_profiles (user_id, display_name, region_slug, name_chosen_at)
    values (v_user, v_name,
            coalesce((select c.region_slug from public.founding_claims c where c.user_id = v_user), 'other'), now());
  end if;
end;
$$;

create or replace function public.flock_name_needed()
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.flock_my_name_needed(); $$;
create or replace function public.flock_set_name(p_name text)
returns void language sql security invoker set search_path = ''
as $$ select private.flock_set_name(p_name); $$;

revoke all on function private.flock_name_blank(text) from public, anon;
revoke all on function private.flock_name_from_email(uuid, text) from public, anon, authenticated;
revoke all on function private.flock_care_name(uuid) from public, anon, authenticated;
revoke all on function private.flock_name_needed(uuid) from public, anon, authenticated;
revoke all on function private.flock_my_name_needed() from public, anon;
revoke all on function private.flock_set_name(text) from public, anon;
revoke all on function public.flock_name_needed() from public, anon;
revoke all on function public.flock_set_name(text) from public, anon;
grant execute on function private.flock_name_blank(text) to authenticated, service_role;
grant execute on function private.flock_name_from_email(uuid, text) to service_role;
grant execute on function private.flock_care_name(uuid) to service_role;
grant execute on function private.flock_name_needed(uuid) to service_role;
grant execute on function private.flock_my_name_needed() to authenticated, service_role;
grant execute on function private.flock_set_name(text) to authenticated, service_role;
grant execute on function public.flock_name_needed() to authenticated, service_role;
grant execute on function public.flock_set_name(text) to authenticated, service_role;

-- Edit profile and setup write the table directly. A name they change is one
-- they picked; it can't be changed to a blank or a placeholder. A change made
-- for them (an admin, a cleanup) counts as not picked. Runs as the caller, so
-- current_user tells a direct write from one inside a function.
create or replace function private.flock_profiles_name()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if current_user = 'authenticated' then
      if private.flock_name_blank(new.display_name) then
        raise exception 'name_required' using errcode = '22023';
      end if;
      new.name_chosen_at := now();
    end if;
  elsif new.display_name is distinct from old.display_name then
    if auth.uid() is not distinct from new.user_id then
      if private.flock_name_blank(new.display_name) then
        raise exception 'name_required' using errcode = '22023';
      end if;
      new.name_chosen_at := now();
    elsif new.name_chosen_at is not distinct from old.name_chosen_at then
      new.name_chosen_at := null;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists flock_profiles_name on public.flock_profiles;
create trigger flock_profiles_name before insert or update on public.flock_profiles
  for each row execute function private.flock_profiles_name();

-- The claim, from its live definition; only the name lookup changes.
create or replace function private.claim_founding_spot(p_region_slug text, p_source text default null)
returns public.founding_claims
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_source  text := nullif(left(lower(btrim(coalesce(p_source, ''))), 40), '');
  v_spot    smallint;
  v_row     public.founding_claims;
begin
  if v_user_id is null then
    raise exception 'founding_not_signed_in' using errcode = '42501';
  end if;

  perform private.flock_assert_door(v_user_id);

  if not exists (select 1 from public.regions where slug = p_region_slug) then
    raise exception 'founding_invalid_region' using errcode = '22023';
  end if;

  if v_source is not null and v_source !~ '^[a-z0-9][a-z0-9_-]{0,39}$' then
    v_source := null;
  end if;

  -- One claim at a time, across every session. Everything below (the checks,
  -- picking the spot, the insert) runs while holding this lock, and the lock
  -- is released only at commit, so the next claimant's checks see this row.
  -- The unique constraints on user_id and spot_number are the backstop.
  perform pg_advisory_xact_lock(hashtext('public.founding_claims'));

  if now() >= private.founding_deadline() then
    raise exception 'founding_closed' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.founding_claims where user_id = v_user_id) then
    raise exception 'founding_already_claimed' using errcode = 'P0001';
  end if;

  -- Lowest free number, so a spot freed by a deleted account is reused and the
  -- total can never pass the cap.
  select s::smallint into v_spot
  from generate_series(1, private.founding_cap()) as s
  where not exists (select 1 from public.founding_claims c where c.spot_number = s)
  order by s
  limit 1;

  if v_spot is null then
    raise exception 'founding_full' using errcode = 'P0001';
  end if;

  insert into public.founding_claims (user_id, spot_number, region_slug, source)
  values (v_user_id, v_spot, p_region_slug, v_source)
  returning * into v_row;

  -- Place them in their chapter for launch. flock_profiles' own policies only
  -- let members write, which a founder is not yet, hence doing it here. An
  -- existing row keeps its name and bio and takes the new region. With no real
  -- name they get the placeholder, never part of their email, and are asked
  -- for a name before they enter the community (flock_name_needed).
  insert into public.flock_profiles (user_id, display_name, region_slug)
  values (v_user_id, coalesce(private.flock_care_name(v_user_id), 'Founding member'), p_region_slug)
  on conflict (user_id) do update set region_slug = excluded.region_slug;

  return v_row;
end;
$$;

-- Joining, from its live definition; only the name changes.
create or replace function private.flock_agree(p_region text, p_display_name text, p_adult boolean, p_guidelines_version text, p_source text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_name text := btrim(left(btrim(coalesce(p_display_name, '')), 50));
  v_source text := case when p_source in ('care_app', 'email', 'website', 'founding', 'gift') then p_source else 'care_app' end;
  v_chosen timestamptz := now();
  v_keep boolean;
begin
  if v_user is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not coalesce(public.flock_enabled(), false) then
    raise exception 'the Flock isn''t open to you yet' using errcode = '42501';
  end if;
  perform private.flock_assert_door(v_user);
  if p_adult is distinct from true then
    raise exception 'adult_required' using errcode = '22023';
  end if;
  if p_guidelines_version is distinct from private.flock_guidelines_version() then
    raise exception 'guidelines_outdated' using errcode = '22023';
  end if;
  if not exists (select 1 from public.regions r where r.slug = p_region) then
    raise exception 'unknown_region' using errcode = '22023';
  end if;

  -- A profile with a real name keeps it. Otherwise it takes the name sent, or
  -- the care profile's; with neither, they have to give one first.
  v_keep := exists (select 1 from public.flock_profiles fp where fp.user_id = v_user)
            and not private.flock_name_needed(v_user);
  if not v_keep and private.flock_name_blank(v_name) then
    v_name := private.flock_care_name(v_user);
    v_chosen := null;
    if v_name is null then raise exception 'name_required' using errcode = '22023'; end if;
  end if;

  insert into public.flock_agreements (user_id, adult_confirmed_at, guidelines_version, agreed_at, join_source)
  values (v_user, now(), p_guidelines_version, now(), v_source)
  on conflict (user_id) do update
    set adult_confirmed_at = excluded.adult_confirmed_at,
        guidelines_version = excluded.guidelines_version,
        agreed_at = excluded.agreed_at;
    -- join_source keeps where they first came from.

  -- Your chapter. A new profile still shows the welcome and setup; an existing
  -- one moves chapter, and gets a name only if it had none.
  if v_keep then
    update public.flock_profiles set region_slug = p_region where user_id = v_user;
  else
    insert into public.flock_profiles (user_id, display_name, region_slug, name_chosen_at)
    values (v_user, v_name, p_region, v_chosen)
    on conflict (user_id) do update
      set region_slug = excluded.region_slug, display_name = excluded.display_name, name_chosen_at = excluded.name_chosen_at;
  end if;

  return private.flock_guidelines_version();
end;
$$;

-- The founding members page, from its live definition. Opting in happens on
-- the public /founding page, before anyone is asked for a name.
create or replace function private.flock_founders()
returns table (display_name text, photo_path text, chapter_name text, spot_number integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_can_use_flock();
  return query
    select case when fp.name_chosen_at is null
                 and (private.flock_name_blank(fp.display_name) or private.flock_name_from_email(fp.user_id, fp.display_name))
                then 'Founding member' else fp.display_name end,
           fp.photo_path, r.name, fc.spot_number::integer
    from public.founding_claims fc
    join public.flock_profiles fp on fp.user_id = fc.user_id
    left join public.regions r on r.slug = fp.region_slug
    where fc.show_on_founders_page
      and not private.flock_blocked(auth.uid(), fc.user_id)
    order by fc.spot_number;
end;
$$;
