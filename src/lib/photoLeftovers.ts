// Counting photo and PDF files that nothing uses any more. Read-only: this
// builds one SELECT and nothing here, or in the script that prints it, erases a
// file. The clean-up plan is docs/photo-leftovers-cleanup.md.
//
// Unlike storageOrphans.ts, which only looks for files of deleted accounts and
// birds, this covers files whose owner is still here: an old profile photo, or
// one uploaded and never saved. A file counts as a leftover when ALL hold:
//   1. no column that can hold a file's location contains its path
//      (REFERENCE_COLUMNS, the same loose match),
//   2. it isn't on the to-erase list, which the job already handles, and
//   3. it was uploaded more than 24 hours ago, so a form still open isn't one.
import { REFERENCE_COLUMNS } from "@/lib/storageOrphans";

export const PHOTO_BUCKETS = ["bird-photos", "journal-photos", "scan-photos", "journal-attachments"] as const;

export function leftoversSql(opts: { list?: boolean } = {}): string {
  const refs = REFERENCE_COLUMNS.map((c) =>
    c.array ? `select unnest(${c.column}) as v from public.${c.table}` : `select ${c.column} as v from public.${c.table}`,
  ).join("\n  union all ");
  const buckets = PHOTO_BUCKETS.map((b) => `'${b}'`).join(", ");
  return `-- Read-only: changes and erases nothing. Paste into the Supabase SQL editor.
-- Made by \`npm run storage:leftovers\` (src/lib/photoLeftovers.ts); don't edit by hand.
with refs as (
  select v from (
  ${refs}
  ) r where v is not null and v <> '' and v not like 'data:%'
),
files as (
  select o.bucket_id as bucket, o.name as path, o.created_at,
         coalesce((o.metadata->>'size')::bigint, 0) as size,
         exists (select 1 from refs where strpos(refs.v, o.name) > 0) as used,
         exists (select 1 from public.photo_erase_list l where l.bucket = o.bucket_id and l.path = o.name) as listed
  from storage.objects o
  where o.bucket_id in (${buckets})
)
${opts.list
    ? `select bucket, path, size, created_at
from files
where not used and not listed and created_at < now() - interval '24 hours'
order by bucket, created_at;`
    : `select bucket,
       count(*) as files,
       count(*) filter (where used) as used,
       count(*) filter (where not used and listed) as waiting_to_be_erased,
       count(*) filter (where not used and not listed and created_at >= now() - interval '24 hours') as too_new_to_say,
       count(*) filter (where not used and not listed and created_at < now() - interval '24 hours') as leftover,
       pg_size_pretty(coalesce(sum(size) filter (where not used and not listed and created_at < now() - interval '24 hours'), 0)) as leftover_size
from files
group by bucket
order by bucket;`}
`;
}
