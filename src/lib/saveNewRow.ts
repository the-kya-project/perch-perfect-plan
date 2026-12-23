// Saving a new row so a brief connection drop neither loses it nor doubles it.
//
// "Load failed" doesn't say whether the request arrived: the row may be saved
// and only the reply lost. So the app names the row (its id) before sending,
// and every send of the same entry uses that id:
//
//   - the request gets no answer → wait about a second, send it once more;
//   - that says the id already exists → the first one got through: saved;
//   - it still fails → the caller shows the error, and the next Save uses the
//     same id. If the owner changed the entry in between, "already exists"
//     means an older version is in the database, so their edits are written
//     over it.
//
// Any answer from the server (permission, validation, anything else) is final
// and never retried. No client imports, so scripts/save-retry.test.ts runs it.
import { isNetworkError, nameSaveTarget } from "./saveErrors";

const RETRY_DELAY_MS = 1000;

/** One entry on screen that isn't saved yet. Keep it (useRef / useState) for
 *  as long as the form holds that entry; a successful save starts a new one. */
export type NewRowDraft = {
  id: string;
  /** What was sent under this id with no answer, so it may be in the database. */
  unanswered: Set<string>;
};

function newId(): string {
  const c = globalThis.crypto;
  if (typeof c.randomUUID === "function") return c.randomUUID();
  // iOS before 15.4 has no randomUUID.
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function newRowDraft(): NewRowDraft {
  return { id: newId(), unanswered: new Set() };
}

/** Filled in by the app, not typed by the owner. A change in one of these (the
 *  sit loading late, midnight passing) isn't an edit, and an edit leaves them
 *  as first saved. */
const NOT_TYPED = new Set(["id", "bird_id", "sit_id", "source", "run_by", "logged_by", "log_date"]);

type Row = Record<string, unknown>;
type Answer = { error: unknown };

const typedPart = (row: Row): Row => Object.fromEntries(Object.entries(row).filter(([k]) => !NOT_TYPED.has(k)));

function idAlreadyExists(error: unknown, table: string): boolean {
  const e = error as { code?: unknown; message?: unknown } | null;
  return e?.code === "23505" && typeof e.message === "string" && e.message.includes(`"${table}_pkey"`);
}

export type NewRowResult = {
  id: string;
  error: unknown;
  /** The row was already there and now holds the owner's edits. */
  edited: boolean;
};

export async function saveNewRow(p: {
  table: "journal_entries" | "daily_logs" | "weight_entries";
  row: Row;
  draft: NewRowDraft;
  insert: (row: Row) => PromiseLike<Answer>;
  /** Must report an error when no row was changed (`.select("id").single()`). */
  update: (id: string, changes: Row) => PromiseLike<Answer>;
  wait?: (ms: number) => Promise<void>;
}): Promise<NewRowResult> {
  const { table, row, draft } = p;
  const wait = p.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const id = draft.id;
  const typed = typedPart(row);
  const content = JSON.stringify(typed);

  const send = async (run: () => PromiseLike<Answer>): Promise<unknown> => {
    const first = (await run()).error;
    if (!isNetworkError(first)) return first;
    draft.unanswered.add(content);
    await wait(RETRY_DELAY_MS);
    return (await run()).error;
  };

  let edited = false;
  let error = await send(() => p.insert({ ...row, id }));
  if (draft.unanswered.size > 0 && idAlreadyExists(error, table)) {
    error = null;
    // Saved, but as which version? Only write again if it could be an older one.
    if ([...draft.unanswered].some((c) => c !== content)) {
      error = await send(() => p.update(id, typed));
      edited = !error;
    }
  }

  if (error) nameSaveTarget(error, table);
  else Object.assign(draft, newRowDraft()); // the next save from this form is a new row
  return { id, error, edited };
}
