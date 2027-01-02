-- When a reviewer removes something from the Flock, the person who posted it is
-- always told, in the app, that it was removed and why (Brittany, Jan 1, 2027).
--
-- Before: they were only told if the reviewer wrote a note, which was optional.
--
--   * flock_moderation.reason: why it was removed (empty for everything removed
--     before this, and for things only hidden until someone looks).
--   * flock_remove_reported(type, id, reason, note): removes it and tells the
--     person. The reason is one of the four people choose from when they flag
--     something; "other" needs a note, because on its own it doesn't say why.
--   * flock_resolve_report's "remove" now asks for a reason through the function
--     above. "Keep" and "message" are unchanged.
--
-- Nothing is removed from the database. Flock only: the care app reads none of it.

alter table public.flock_moderation add column if not exists reason text
  check (reason is null or reason in ('harmful', 'care_standards', 'spam', 'other'));

create or replace function private.flock_remove_reported(p_subject_type text, p_subject_id uuid, p_reason text, p_note text)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_author uuid := private.flock_subject_owner(p_subject_type, p_subject_id);
  v_note text := nullif(left(btrim(coalesce(p_note, '')), 1000), '');
begin
  perform private.assert_can_review();
  if v_author is null or p_subject_type not in ('post', 'comment', 'journey_update', 'journey')
     or not private.reviewer_covers(auth.uid(), v_author)
     or not exists (select 1 from public.flock_reports r where r.subject_type = p_subject_type and r.subject_id = p_subject_id) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if coalesce(p_reason, '') not in ('harmful', 'care_standards', 'spam', 'other') then
    raise exception 'choose a reason' using errcode = '22023';
  end if;
  if p_reason = 'other' and v_note is null then
    raise exception 'say why' using errcode = '22023';
  end if;
  insert into public.flock_moderation (subject_type, subject_id, state, reason, updated_by)
  values (p_subject_type, p_subject_id, 'removed', p_reason, auth.uid())
  on conflict (subject_type, subject_id) do update
    set state = 'removed', reason = excluded.reason, updated_at = now(), updated_by = auth.uid();
  if p_subject_type = 'post' then update public.flock_posts x set status = 'removed' where x.id = p_subject_id; end if;
  if p_subject_type = 'comment' then update public.flock_comments x set status = 'removed' where x.id = p_subject_id; end if;
  update public.flock_reports r set resolved_at = now(), resolution = 'removed'
  where r.subject_type = p_subject_type and r.subject_id = p_subject_id and r.resolved_at is null;
  insert into public.flock_notifications (user_id, kind, subject_type, subject_id, detail, note)
  values (v_author, 'notice', p_subject_type, p_subject_id, 'removed:' || p_reason, v_note);
end;
$$;
create or replace function public.flock_remove_reported(p_subject_type text, p_subject_id uuid, p_reason text, p_note text default null)
returns void language sql volatile security invoker set search_path = ''
as $$ select private.flock_remove_reported(p_subject_type, p_subject_id, p_reason, p_note); $$;
revoke all on function private.flock_remove_reported(text, uuid, text, text) from public, anon;
revoke all on function public.flock_remove_reported(text, uuid, text, text) from public, anon;
grant execute on function private.flock_remove_reported(text, uuid, text, text) to authenticated, service_role;
grant execute on function public.flock_remove_reported(text, uuid, text, text) to authenticated, service_role;

-- The old way in can no longer remove something without a reason. Changed from
-- the live definition, so everything else in it stays as it is.
do $$
declare
  v_def text := pg_get_functiondef('private.flock_resolve_report(text, uuid, text, text)'::regprocedure);
  v_old text := 'if p_action = ''remove'' then';
  v_new text := 'if p_action = ''remove'' then
    raise exception ''choose a reason'' using errcode = ''22023'';';
begin
  if position('choose a reason' in v_def) > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
    raise exception 'flock_resolve_report isn''t what this migration expects';
  end if;
  execute replace(v_def, v_old, v_new);
end $$;
