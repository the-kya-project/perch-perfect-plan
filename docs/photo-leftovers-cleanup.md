# Clearing out photo and PDF files that nothing uses

A plan only. **Nothing here has been deleted, and nothing will be until Brittany approves it.** The to-erase list doesn't include any of these files.

## What was counted

Read-only, in production, on December 23, 2026:

| Bucket | Files | Seem unused |
|---|---|---|
| bird-photos | 138 | 54 |
| journal-photos | 27 | 7 |
| scan-photos | 5 | 1 |
| journal-attachments | 4 | 0 |
| **Total** | **174** | **62** |

## How we know a file is unused

A file counts as a leftover only when all three are true:

1. No record contains its location. That covers every place the app can store one: birds, past birds, journal entries, PDFs, milestones, yearly photos, health checks, care plans and the Flock (`REFERENCE_COLUMNS` in `src/lib/storageOrphans.ts`).
2. It isn't already on the to-erase list.
3. It was uploaded more than 24 hours ago, so it can't belong to a form someone still has open.

The likely sources are profile photos that were replaced, and uploads whose record never saved. That's a reading of how the app worked, not something the files themselves show.

## Counting again

`npm run storage:leftovers` prints the query, also saved in [`reports/photo-leftovers.sql`](reports/photo-leftovers.sql). Paste it into the Supabase SQL editor. It only reads. Add `-- --list` for the files themselves. It needs the photo-erasing change to be live, because it reads the to-erase list.

The two counts can differ a little: this one leaves out files from the last 24 hours and files on the list.

## Clearing them out, once approved

1. **Wait a week** after the photo-erasing change is live, so its first real erases have been seen to work.
2. **Make the list** with `-- --list` and save it with the date.
3. **Look at a sample.** Open about ten, including the largest and the newest, and check each really is an old or unused photo.
4. **Brittany approves that exact list.** A file not on it isn't touched.
5. **Keep a copy.** Download the listed files to a private folder first. Supabase's database backups don't include stored files, so this copy is the only way back. Delete it after 30 days.
6. **Put the approved files on the to-erase list** in one small, reviewed change. They then get the same treatment as any other file: a 24-hour wait, a fresh "does anything use this?" check right before erasing, retries, and the pause switch. Adding more than 50 in an hour sends the "lots of files" alert, which is expected that day.
7. **Count again** two days later. The leftovers should be close to zero, and any file that turned out to be in use will have been kept.
