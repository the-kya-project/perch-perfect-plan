-- Deleting a sit keeps its health checks.
--
-- daily_logs.sit_id was ON DELETE CASCADE from the first schema
-- (20260615003502), so deleting a sit deleted every check logged during it,
-- and through photo_logs.daily_log_id any photo on those checks. The app has
-- always said they're "kept but no longer tied to the sit". photo_logs,
-- weight_logs, weight_entries and journal_entries already SET NULL; this makes
-- daily_logs the same. sit_id is already nullable, and every check an owner
-- logs has none. No row changes when this runs.
--
-- Pinned by supabase/checks/sit_delete_checks.sql.
alter table public.daily_logs
  drop constraint if exists daily_logs_sit_id_fkey,
  add constraint daily_logs_sit_id_fkey
    foreign key (sit_id) references public.sits(id) on delete set null;
