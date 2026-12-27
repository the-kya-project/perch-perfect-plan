// Erasing photo and PDF files whose record is gone: the job behind
// /api/public/hooks/photo-erase (every 15 minutes).
//
// The database does the deciding (20261224010000_photo_erase_list.sql): it puts
// a file on the to-erase list in the same step that removes, replaces or
// deletes its record, and answers "still used?". This only runs the steps, one
// file at a time:
//
//   1. due      files let go of at least 24 hours ago (none while paused)
//   2. check    asked right before the erase: does anything use it now?
//   3. remove   through the Storage API
//   4. done     off the list, only once storage no longer has the file
//
// Anything that goes wrong at any step keeps the file on the list for the next
// run, so a file is never erased on a guess and never forgotten. Erasing a file
// that's already gone isn't an error, so running again is always safe.
//
// Alerts go to Brittany, at most one a day of each kind: a file that has been
// failing for a full day, more than 50 files listed within an hour, and a file
// held for more than a day (never erased by the job, so someone has to look).
//
// Pure apart from the calls it's given, so scripts/photo-erase.test.ts pins it.

/** More than this many files listed within an hour sends an alert. */
export const BURST_LIMIT = 50;
export const PHOTO_ERASE_BATCH = 50;

export type DueFile = { id: string; bucket: string; path: string };
export type EraseCheck = "erase" | "kept" | "wait" | "gone";
export type EraseStatus = {
  paused: boolean;
  waiting: number;
  held: number;
  added_last_hour: number;
  failing_a_day: number;
  failing_alert_due: boolean;
  burst_alert_due: boolean;
  held_a_day: number;
  held_alert_due: boolean;
};
export type AlertKind = "failing" | "burst" | "held";
export type AlertEmail = { subject: string; html: string; text: string };

export type EraseDeps = {
  status: () => Promise<EraseStatus>;
  due: (limit: number) => Promise<DueFile[]>;
  check: (id: string) => Promise<EraseCheck>;
  /** Removes one file; throws on failure. */
  remove: (bucket: string, path: string) => Promise<void>;
  /** True once storage no longer has it and it's off the list. */
  done: (id: string) => Promise<boolean>;
  failed: (id: string, error: string) => Promise<void>;
  /** Sends one alert; throws when it couldn't go. */
  alert: (email: AlertEmail) => Promise<void>;
  alerted: (kind: AlertKind) => Promise<void>;
  /** False once the run should stop starting new files. */
  hasTime?: () => boolean;
};

export type EraseResult = {
  paused: boolean;
  erased: number;
  /** Something uses the file again, so it's off the list and stays. */
  kept: number;
  /** Tried and still on the list for the next run. */
  failed: number;
  alerts: AlertKind[];
  alertFailed: boolean;
};

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function runPhotoErase(deps: EraseDeps): Promise<EraseResult> {
  const out: EraseResult = { paused: false, erased: 0, kept: 0, failed: 0, alerts: [], alertFailed: false };

  for (const file of await deps.due(PHOTO_ERASE_BATCH)) {
    if (deps.hasTime && !deps.hasTime()) break;
    try {
      const answer = await deps.check(file.id);
      if (answer === "kept") { out.kept++; continue; }
      // Only a plain "erase" goes on: any other answer keeps the file.
      if (answer !== "erase") continue;
      await deps.remove(file.bucket, file.path);
      if (!(await deps.done(file.id))) throw new Error("storage still has the file");
      out.erased++;
    } catch (e) {
      out.failed++;
      // If even this can't be written down, the file is still on the list.
      await deps.failed(file.id, message(e)).catch(() => undefined);
    }
  }

  const status = await deps.status();
  out.paused = status.paused;
  for (const kind of alertsDue(status)) {
    try {
      await deps.alert(buildAlert(kind, status));
      await deps.alerted(kind);
      out.alerts.push(kind);
    } catch {
      out.alertFailed = true; // not marked as sent, so the next run tries again
    }
  }
  return out;
}

export function alertsDue(s: EraseStatus): AlertKind[] {
  const kinds: AlertKind[] = [];
  if (s.failing_a_day > 0 && s.failing_alert_due && !s.paused) kinds.push("failing");
  if (s.added_last_hour > BURST_LIMIT && s.burst_alert_due) kinds.push("burst");
  // Pausing doesn't change a held file, so this one goes either way.
  if (s.held_a_day > 0 && s.held_alert_due) kinds.push("held");
  return kinds;
}

const PAUSE = "select public.admin_set_photo_erasing(false);";
const HELD = "select * from public.photo_erase_list where held order by added_at;";
const LIST = "select * from public.photo_erase_list order by added_at;";

export function buildAlert(kind: AlertKind, s: EraseStatus): AlertEmail {
  const files = (n: number) => `${n} ${n === 1 ? "file" : "files"}`;
  const [subject, lines] = kind === "held"
    ? [`Kya & Co.: ${files(s.held_a_day)} set aside instead of erased`, [
        `${files(s.held_a_day)} on the to-erase list ${s.held_a_day === 1 ? "has" : "have"} been set aside for more than a day. That happens when a file isn't in its own bird's or owner's folder, so the app can't be sure whose it is. It never erases these on its own.`,
        "To see them:",
        HELD,
      ]]
    : kind === "failing"
    ? [`Kya & Co.: ${files(s.failing_a_day)} couldn't be erased for a full day`, [
        `${files(s.failing_a_day)} that should be erased from storage ${s.failing_a_day === 1 ? "has" : "have"} been failing for at least a day. The person's delete worked, and the app keeps trying every 15 minutes.`,
        "The last_error column says why:",
        LIST,
      ]]
    : [`Kya & Co.: ${files(s.added_last_hour)} lined up to be erased in the last hour`, [
        `${files(s.added_last_hour)} were added to the to-erase list within an hour, more than the usual ${BURST_LIMIT}. Each one waits at least 24 hours from when it was added, so there's time to check.`,
        s.paused ? "Erasing is already paused." : "To pause all erasing while you look:",
        ...(s.paused ? [] : [PAUSE]),
        "To see the list:",
        LIST,
      ]];
  const where = "Run these in the Supabase SQL editor on the production project. You'll get at most one of these emails a day.";
  const isSql = (l: string) => l.startsWith("select ");
  const esc = (l: string) => l.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return {
    subject,
    text: [...lines, where].join("\n\n"),
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1a3d2e;max-width:560px">${
      [...lines, where].map((l) => (isSql(l) ? `<pre style="background:#f1f5f1;padding:10px;white-space:pre-wrap">${esc(l)}</pre>` : `<p>${esc(l)}</p>`)).join("")
    }</div>`,
  };
}
