-- Read-only: changes and erases nothing. Paste into the Supabase SQL editor.
-- Made by `npm run storage:leftovers` (src/lib/photoLeftovers.ts); don't edit by hand.
with refs as (
  select v from (
  select photo_url as v from public.birds
  union all select photo_path as v from public.anchor_photos
  union all select photo_url as v from public.photo_logs
  union all select photo_path as v from public.journal_entries
  union all select storage_path as v from public.journal_attachments
  union all select photo_path as v from public.moments
  union all select photo_thumb as v from public.past_birds
  union all select baseline_droppings_path as v from public.care_plans
  union all select baseline_clip_path as v from public.care_plans
  union all select clip_anything_else_path as v from public.care_plans
  union all select clip_bedtime_path as v from public.care_plans
  union all select clip_food_prep_path as v from public.care_plans
  union all select clip_food_water_path as v from public.care_plans
  union all select clip_locations_path as v from public.care_plans
  union all select clip_step_up_path as v from public.care_plans
  union all select clip_targeting_path as v from public.care_plans
  union all select clip_toys_foraging_path as v from public.care_plans
  union all select photo_path as v from public.flock_profiles
  union all select unnest(photo_paths) as v from public.flock_posts
  union all select photo_path as v from public.flock_comments
  union all select unnest(photo_paths) as v from public.flock_deleted_items
  union all select photo_path as v from public.flock_idea_tries
  union all select photo_path as v from public.flock_ideas
  union all select photo_path as v from public.flock_events
  union all select cover_path as v from public.library_resources
  union all select attachment_path as v from public.library_resources
  union all select photo_path as v from public.flock_vote_choices
  ) r where v is not null and v <> '' and v not like 'data:%'
),
files as (
  select o.bucket_id as bucket, o.name as path, o.created_at,
         coalesce((o.metadata->>'size')::bigint, 0) as size,
         exists (select 1 from refs where strpos(refs.v, o.name) > 0) as used,
         exists (select 1 from public.photo_erase_list l where l.bucket = o.bucket_id and l.path = o.name) as listed
  from storage.objects o
  where o.bucket_id in ('bird-photos', 'journal-photos', 'scan-photos', 'journal-attachments')
)
select bucket,
       count(*) as files,
       count(*) filter (where used) as used,
       count(*) filter (where not used and listed) as waiting_to_be_erased,
       count(*) filter (where not used and not listed and created_at >= now() - interval '24 hours') as too_new_to_say,
       count(*) filter (where not used and not listed and created_at < now() - interval '24 hours') as leftover,
       pg_size_pretty(coalesce(sum(size) filter (where not used and not listed and created_at < now() - interval '24 hours'), 0)) as leftover_size
from files
group by bucket
order by bucket;
