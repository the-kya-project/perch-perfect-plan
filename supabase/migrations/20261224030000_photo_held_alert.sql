-- Tell Brittany about files held on the to-erase list.
--
-- A file outside its own bird's or owner's folder is held: the job never erases
-- it, and nobody was told. The job now emails her, at most once a day, while a
-- file has been held for more than a day (src/lib/photoErase.ts). Held files are
-- still never erased by the job.
--
-- Adds one column and two answers from photo_erase_status(). The function is
-- dropped and made again because what it returns changes; the app version that's
-- live while this applies ignores the extra answers.
-- Pinned by supabase/checks/photo_erase_checks.sql.

alter table public.photo_erasing_settings add column if not exists held_alerted_at timestamptz;

drop function if exists public.photo_erase_status();
create function public.photo_erase_status()
returns table (paused boolean, waiting integer, held integer, added_last_hour integer, failing_a_day integer,
               failing_alert_due boolean, burst_alert_due boolean, held_a_day integer, held_alert_due boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select private.photo_erasing_paused(),
         count(l.id) filter (where not l.held)::int,
         count(l.id) filter (where l.held)::int,
         count(l.id) filter (where l.added_at > now() - interval '1 hour')::int,
         count(l.id) filter (where l.first_failed_at <= now() - interval '24 hours')::int,
         coalesce(max(s.failing_alerted_at), '-infinity') <= now() - interval '24 hours',
         coalesce(max(s.burst_alerted_at), '-infinity') <= now() - interval '24 hours',
         count(l.id) filter (where l.held and l.added_at <= now() - interval '24 hours')::int,
         coalesce(max(s.held_alerted_at), '-infinity') <= now() - interval '24 hours'
  from (select 1) one
  left join public.photo_erasing_settings s on s.id
  left join public.photo_erase_list l on true;
$$;

create or replace function public.photo_erase_alerted(p_kind text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.photo_erasing_settings s
  set failing_alerted_at = case when p_kind = 'failing' then now() else s.failing_alerted_at end,
      burst_alerted_at = case when p_kind = 'burst' then now() else s.burst_alerted_at end,
      held_alerted_at = case when p_kind = 'held' then now() else s.held_alerted_at end
  where s.id;
$$;

revoke all on function public.photo_erase_status() from public, anon, authenticated;
grant execute on function public.photo_erase_status() to service_role;
revoke all on function public.photo_erase_alerted(text) from public, anon, authenticated;
grant execute on function public.photo_erase_alerted(text) to service_role;
