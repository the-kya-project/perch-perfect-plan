-- Chapter events stay when the person who made them deletes their account
-- (Brittany, Jan 1, 2027).
--
-- Before: deleting an account deleted every event that person had created, so
-- people who had said they were going lost it with no word.
--
-- Now: the event stays for the chapter with no name on it. The meeting link,
-- the photo, and any email address, phone number, web link or name of theirs in
-- the title, description or place are taken out; once an event has passed, its
-- street address is too. Suggestions that never reached the calendar still go
-- with the account.
--
--   * flock_events.created_by may now be empty, and empties when the account
--     goes instead of taking the event with it. (The rule on that one column is
--     replaced. No event or other row is removed.)
--   * flock_release_events(user): called by the app while it deletes an account.
--     Does all of the above and returns the coming events that need someone: no
--     host now, or an online one that has lost its link.
--   * A trigger does the same, without the names, if an account is ever deleted
--     some other way.
--   * flock_event_take_host(event): a chapter's lead, or an admin, becomes the
--     host of a coming event that has none.
--
-- Flock only: the care app reads none of this.

alter table public.flock_events alter column created_by drop not null;
alter table public.flock_events drop constraint if exists flock_events_created_by_fkey;
-- A name of its own, so the "Staging record" check can tell this from the old rule.
alter table public.flock_events drop constraint if exists flock_events_creator_fkey;
alter table public.flock_events add constraint flock_events_creator_fkey
  foreign key (created_by) references auth.users(id) on delete set null;

-- Contact details, and the person's names where given, out of a piece of text.
create or replace function private.flock_scrub_event_text(p_text text, p_names text[] default '{}')
returns text
language plpgsql immutable set search_path = ''
as $$
declare v text := p_text; n text;
begin
  if v is null then return null; end if;
  v := regexp_replace(v, '[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}', '', 'g');
  v := regexp_replace(v, '(https?://|www\.)\S+', '', 'gi');
  v := regexp_replace(v, '\m[[:alnum:]-]+(\.[[:alnum:]-]+)*\.(com|org|net|us|io|me|co|nl|gg|ly|link)(/\S*)?\M', '', 'gi');
  -- Ten digits or more: a phone number or a meeting id, never a date or a time.
  v := regexp_replace(v, '\+?\(?(\d[ ().-]*){9,}\d', '', 'g');
  -- Longest first, so a full name goes before the first name inside it.
  for n in select x from unnest(coalesce(p_names, '{}')) x where length(btrim(x)) >= 2 order by length(x) desc loop
    v := regexp_replace(v, '(^|[^[:alnum:]])' || regexp_replace(btrim(n), '([.\\+*?\[\](){}^$|])', '\\\1', 'g') || '(?![[:alnum:]])', '\1the host', 'g');
  end loop;
  v := btrim(regexp_replace(v, '[ \t]{2,}', ' ', 'g'));
  if v like 'the host%' then v := 'The' || substr(v, 4); end if;
  return nullif(v, '');
end;
$$;

-- The account is going: nothing personal stays on the event.
create or replace function private.flock_events_creator_left()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.online_url := null;
  new.photo_path := null;
  new.review_note := null;
  new.title := coalesce(left(private.flock_scrub_event_text(new.title), 120), 'Chapter event');
  new.description := private.flock_scrub_event_text(new.description);
  new.place_name := private.flock_scrub_event_text(new.place_name);
  if coalesce(new.ends_at, new.starts_at) < now() then new.address := null; end if;
  return new;
end;
$$;
drop trigger if exists flock_events_creator_left on public.flock_events;
create trigger flock_events_creator_left
  before update of created_by on public.flock_events
  for each row when (old.created_by is not null and new.created_by is null)
  execute function private.flock_events_creator_left();

-- A suggestion that never reached the calendar isn't the chapter's to keep.
create or replace function private.flock_events_drop_suggestion()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.flock_events e where e.id = new.id;
  return null;
end;
$$;
drop trigger if exists flock_events_drop_suggestion on public.flock_events;
create trigger flock_events_drop_suggestion
  after update of created_by on public.flock_events
  for each row when (old.created_by is not null and new.created_by is null and new.status in ('pending', 'changes_requested', 'declined'))
  execute function private.flock_events_drop_suggestion();

create or replace function public.flock_release_events(p_user_id uuid)
returns table (event_id uuid, title text, starts_at timestamptz, region_name text, online boolean, going integer, has_host boolean)
language plpgsql security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  v_names text[];
  v_kept  uuid[];
begin
  select array_agg(distinct x.n) into v_names from (
    select btrim(fp.display_name) as n from public.flock_profiles fp where fp.user_id = p_user_id
    union all select btrim(p.full_name) from public.profiles p where p.id = p_user_id
    union all select btrim(p.display_name) from public.profiles p where p.id = p_user_id
    union all select btrim(p.first_name) from public.profiles p where p.id = p_user_id
    union all select split_part(btrim(fp.display_name), ' ', 1) from public.flock_profiles fp where fp.user_id = p_user_id
  ) x
  -- First names that are also everyday words would damage the sentence.
  where coalesce(x.n, '') <> ''
    and lower(x.n) not in ('the', 'will', 'may', 'april', 'june', 'august', 'summer', 'autumn', 'hope', 'joy', 'grace', 'mark', 'bill', 'rose',
                           'robin', 'jay', 'finch', 'wren', 'kiwi', 'parrot', 'bird', 'birds', 'flock', 'kya');

  with mine as (
    update public.flock_events e
    set title = coalesce(left(private.flock_scrub_event_text(e.title, v_names), 120), 'Chapter event'),
        description = private.flock_scrub_event_text(e.description, v_names),
        place_name = left(private.flock_scrub_event_text(e.place_name, v_names), 160),
        address = private.flock_scrub_event_text(e.address, v_names),
        -- A link for an event they host is theirs, whoever added the event.
        online_url = null,
        host_id = case when e.host_id = p_user_id then null else e.host_id end,
        created_by = case when e.created_by = p_user_id then null else e.created_by end
    where e.created_by = p_user_id or e.host_id = p_user_id
    returning e.id
  )
  select array_agg(mine.id) into v_kept from mine;

  return query
    select e.id, e.title, e.starts_at, rg.name, e.mode = 'online',
           (select count(*)::integer from public.flock_event_rsvps r where r.event_id = e.id and r.answer = 'going' and r.user_id <> p_user_id),
           e.host_id is not null
    from public.flock_events e
    left join public.regions rg on rg.slug = e.region_slug
    where e.id = any (v_kept) and e.status = 'live' and coalesce(e.ends_at, e.starts_at + interval '3 hours') > now()
      -- Someone else still hosts an in-person one: there's nothing to do.
      and (e.host_id is null or e.mode = 'online')
    order by e.starts_at;
end;
$$;

-- Someone has to run it: the chapter's lead, or an admin.
create or replace function private.flock_event_take_host(p_event_id uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare e public.flock_events;
begin
  perform private.assert_can_use_flock();
  select * into e from public.flock_events x where x.id = p_event_id for update;
  if e.id is null or not private.can_manage_chapter(auth.uid(), e.region_slug) then
    raise exception 'only the chapter''s lead or an admin can do that' using errcode = '42501';
  end if;
  if e.status <> 'live' or e.host_id is not null then
    raise exception 'has_host' using errcode = 'P0001';
  end if;
  update public.flock_events x set host_id = auth.uid() where x.id = e.id;
end;
$$;
create or replace function public.flock_event_take_host(p_event_id uuid)
returns void language sql volatile security invoker set search_path = ''
as $$ select private.flock_event_take_host(p_event_id); $$;

revoke all on function private.flock_scrub_event_text(text, text[]) from public, anon, authenticated;
revoke all on function private.flock_events_creator_left() from public, anon, authenticated;
revoke all on function private.flock_events_drop_suggestion() from public, anon, authenticated;
revoke all on function public.flock_release_events(uuid) from public, anon, authenticated;
grant execute on function private.flock_scrub_event_text(text, text[]) to service_role;
grant execute on function public.flock_release_events(uuid) to service_role;
revoke all on function private.flock_event_take_host(uuid) from public, anon;
revoke all on function public.flock_event_take_host(uuid) from public, anon;
grant execute on function private.flock_event_take_host(uuid) to authenticated, service_role;
grant execute on function public.flock_event_take_host(uuid) to authenticated, service_role;
