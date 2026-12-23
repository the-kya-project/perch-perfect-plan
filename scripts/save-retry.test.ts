// Saves survive a brief connection drop (saveNewRow.ts): one retry with the
// same id, never a second row, and only for a request that got no answer.
//
// The real Supabase client and the app's own save functions run here against a
// stand-in for the database: a table that refuses an id it already has, and a
// connection that drops before the row is saved, or after (the reply is lost).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

process.env.SUPABASE_URL = "https://db.test";
process.env.SUPABASE_PUBLISHABLE_KEY = "test";

type Row = Record<string, any>;
type Fault = "ok" | "lost_request" | "lost_reply" | "refused";
const tables: Record<string, Map<string, Row>> = {};
const calls: string[] = [];
let faults: Fault[] = [];
const waits: number[] = [];

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

globalThis.fetch = (async (input: any, init: any = {}) => {
  const url = new URL(typeof input === "string" ? input : input.url ?? String(input));
  const table = url.pathname.split("/").pop()!;
  const method = init.method ?? "GET";
  const body = init.body ? JSON.parse(init.body) : null;
  calls.push(`${method} ${table}`);
  const fault = faults.shift() ?? "ok";
  if (fault === "lost_request") throw new TypeError("Load failed");
  if (fault === "refused") return json(403, { code: "42501", message: `new row violates row-level security policy for table "${table}"`, details: null, hint: null });
  const rows = (tables[table] ??= new Map());
  let res: Response;
  if (method === "POST") {
    if (rows.has(body.id)) res = json(409, { code: "23505", message: `duplicate key value violates unique constraint "${table}_pkey"`, details: null, hint: null });
    else { rows.set(body.id, body); res = new Response(null, { status: 201 }); }
  } else {
    const id = url.searchParams.get("id")!.replace(/^eq\./, "");
    if (rows.has(id)) rows.set(id, { ...rows.get(id), ...body });
    res = json(200, { id });
  }
  if (fault === "lost_reply") throw new TypeError("Failed to fetch");
  return res;
}) as typeof fetch;

// The one-second pause, noted and skipped.
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = ((fn: () => void, ms?: number, ...rest: unknown[]) => {
  if (ms === 1000) { waits.push(ms); return realSetTimeout(fn, 0); }
  return realSetTimeout(fn, ms, ...(rest as []));
}) as typeof setTimeout;

const { supabase } = await import("@/integrations/supabase/client");
const { newRowDraft, saveNewRow } = await import("@/lib/saveNewRow");
const { newCheckDraft, saveDailyCheck, saveWeight } = await import("@/lib/dailyCheck");
const { allNormalAnswers, answersWithChanges } = await import("@/lib/dailyLog");
const { friendlyError } = await import("@/lib/errorMessage");
const { noteSaveError, saveErrorSignature, setSaveErrorRecorder } = await import("@/lib/saveErrors");

const recorded: string[] = [];
setSaveErrorRecorder((s) => recorded.push(saveErrorSignature(s)));
const t = ((_key: string, fallback: string) => fallback) as unknown as Parameters<typeof friendlyError>[2];
const REACH = "We couldn't reach Kya & Co. Check your connection and try again.";

let failed = 0;
async function check(name: string, fn: () => Promise<void>) {
  for (const k of Object.keys(tables)) delete tables[k];
  calls.length = 0; waits.length = 0; recorded.length = 0; faults = [];
  try { await fn(); console.log(`ok - ${name}`); } catch (e) { failed++; console.error(`not ok - ${name}\n`, e); }
}
const rowsOf = (table: string) => [...(tables[table]?.values() ?? [])];

// The journal screen's save, with its own insert and update.
const journal = (draft: ReturnType<typeof newRowDraft>, title: string, over: Row = {}) => saveNewRow({
  table: "journal_entries", draft,
  row: { bird_id: "b1", kind: "note", title, body: null, occurred_on: "2026-12-23", photo_path: null, logged_by: "u1", ...over },
  insert: (r) => supabase.from("journal_entries").insert(r as any),
  update: (id, changes) => supabase.from("journal_entries").update(changes as any).eq("id", id).select("id").single(),
});
const weigh = (draft: ReturnType<typeof newRowDraft>, grams: number, meal: "before_meal" | null = null) =>
  saveWeight({ birdId: "b1", grams, meal, source: "owner", sitId: null, loggedBy: "u1", draft });
const dailyCheck = (draft: ReturnType<typeof newCheckDraft>, grams: number | null, answers = allNormalAnswers()) =>
  saveDailyCheck({ birdId: "b1", answers, notes: null, grams, meal: null, source: "owner", sitId: null, draft });

const kinds: Array<[string, string, () => Promise<unknown>]> = [
  ["journal entry", "journal_entries", async () => (await journal(newRowDraft(), "Molt")).error],
  ["weight", "weight_entries", () => weigh(newRowDraft(), 95)],
  ["health check", "daily_logs", () => dailyCheck(newCheckDraft(), null).then(() => null, (e) => e)],
];
for (const [name, table, save] of kinds) {
  await check(`${name}: a drop, then the retry saves it once`, async () => {
    faults = ["lost_request"];
    assert.equal(await save(), null);
    assert.equal(rowsOf(table).length, 1);
    assert.deepEqual(waits, [1000]);
    assert.deepEqual(recorded, []);
  });
  await check(`${name}: saved but the reply was lost: exactly one row, and it counts as saved`, async () => {
    faults = ["lost_reply"];
    assert.equal(await save(), null);
    assert.equal(rowsOf(table).length, 1);
    assert.equal(calls.filter((c) => c === `POST ${table}`).length, 2);
  });
  await check(`${name}: two failures in a row stop there, with the clear message and the table recorded`, async () => {
    faults = ["lost_request", "lost_request"];
    const err = await save();
    assert.equal(calls.length, 2);
    assert.equal(rowsOf(table).length, 0);
    assert.equal(friendlyError(err, "Couldn't save.", t), REACH);
    assert.deepEqual(recorded, [`network|-|${table}|write`]);
  });
  await check(`${name}: a permission error is never retried`, async () => {
    faults = ["refused"];
    const err = await save();
    assert.equal(calls.length, 1);
    assert.deepEqual(waits, []);
    assert.equal(friendlyError(err, undefined, t), "You don't have permission to do that.");
    assert.deepEqual(recorded, [`permission|42501|${table}|write`]);
  });
}

await check("Save again unchanged after two lost replies: the same row, not written over", async () => {
  const draft = newRowDraft();
  // The retry's reply is lost too.
  faults = ["lost_reply", "lost_reply"];
  assert.ok((await journal(draft, "Molt")).error);
  const again = await journal(draft, "Molt");
  assert.equal(again.error, null);
  assert.equal(again.edited, false);
  assert.equal(rowsOf("journal_entries").length, 1);
  assert.ok(!calls.includes("PATCH journal_entries"));
});
await check("an edit between a failure and the next Save is what's kept, in one row", async () => {
  const draft = newRowDraft();
  faults = ["lost_reply", "lost_request"];
  assert.ok((await journal(draft, "Molt")).error);
  const again = await journal(draft, "Started wing molt", { body: "Left side" });
  assert.equal(again.error, null);
  assert.equal(again.edited, true);
  assert.deepEqual(rowsOf("journal_entries").map((r) => [r.id, r.title, r.body, r.logged_by]), [[again.id, "Started wing molt", "Left side", "u1"]]);
});
await check("the same edit when nothing had been saved: a plain new row", async () => {
  const draft = newRowDraft();
  faults = ["lost_request", "lost_request"];
  await journal(draft, "Molt");
  const again = await journal(draft, "Started wing molt");
  assert.equal(again.edited, false);
  assert.deepEqual(rowsOf("journal_entries").map((r) => r.title), ["Started wing molt"]);
});
await check("edited, failed again, then changed back: the last version wins", async () => {
  const draft = newRowDraft();
  faults = ["lost_reply", "lost_request"];
  await journal(draft, "A");
  faults = ["ok", "lost_reply", "lost_request"]; // "already exists", then the edit drops twice
  assert.ok((await journal(draft, "B")).error);
  assert.equal((await journal(draft, "A")).error, null);
  assert.deepEqual(rowsOf("journal_entries").map((r) => r.title), ["A"]);
});
await check("the edit itself gets the one retry; a refused edit is not retried or called saved", async () => {
  const draft = newRowDraft();
  faults = ["lost_reply", "lost_request"];
  await journal(draft, "A");
  faults = ["ok", "refused"];
  assert.equal(((await journal(draft, "B")).error as Row).code, "42501");
  faults = ["ok", "lost_request"];
  assert.equal((await journal(draft, "B")).error, null);
  assert.deepEqual(rowsOf("journal_entries").map((r) => r.title), ["B"]);
});
await check("weight: grams corrected and the meal cleared after a lost reply", async () => {
  const draft = newRowDraft();
  faults = ["lost_reply", "lost_request"];
  await weigh(draft, 950, "before_meal");
  assert.equal(await weigh(draft, 95), null);
  assert.deepEqual(rowsOf("weight_entries").map((r) => [r.grams, r.meal_relation]), [[95, null]]);
});
await check("health check: an answer changed back to normal after a lost reply", async () => {
  const draft = newCheckDraft();
  faults = ["lost_reply", "lost_request"];
  await assert.rejects(dailyCheck(draft, null, answersWithChanges({ vomiting: "concerning" })));
  await dailyCheck(draft, null);
  assert.deepEqual(rowsOf("daily_logs").map((r) => [r.triage_status, r.vomiting_status]), [["green", "normal"]]);
});
await check("a refusal on the retry is shown, not taken for saved", async () => {
  faults = ["lost_request", "refused"];
  assert.equal(((await journal(newRowDraft(), "Molt")).error as Row).code, "42501");
  assert.equal(calls.length, 2);
});
await check("'already exists' without a drop before it is an error, not a save", async () => {
  const draft = newRowDraft();
  tables.journal_entries = new Map([[draft.id, { id: draft.id, title: "Someone else's" }]]);
  assert.equal(((await journal(draft, "Molt")).error as Row).code, "23505");
});
await check("two entries saved from the same form are two rows", async () => {
  const draft = newRowDraft();
  await weigh(draft, 95);
  await weigh(draft, 95);
  assert.equal(rowsOf("weight_entries").length, 2);
});
await check("health check saved, weight dropped twice: recorded once with its table, and Save again adds one weight", async () => {
  const draft = newCheckDraft();
  faults = ["ok", "ok", "lost_reply", "lost_request"]; // check, its vomiting follow-up, weight, weight
  const r = await dailyCheck(draft, 95);
  assert.equal(r.weightSaved, false);
  noteSaveError(r.weightError);
  noteSaveError(r.weightError);
  assert.deepEqual(recorded, ["network|-|weight_entries|write"]);
  assert.equal(await weigh(draft.weight, 95), null);
  assert.equal(rowsOf("daily_logs").length, 1);
  assert.equal(rowsOf("weight_entries").length, 1);
});

// ---- The screens use it ----------------------------------------------------------

const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
await check("both health check screens record a weight that didn't save, once", async () => {
  const card = src("components/DailyCheckCard.tsx");
  const scan = src("routes/_authenticated/birds/$birdId.scan.tsx");
  assert.equal(card.match(/noteSaveError\(/g)?.length, 1);
  assert.match(card, /if \(g != null && !r\.weightSaved\) \{\s*noteSaveError\(r\.weightError\);/);
  assert.equal(scan.match(/noteSaveError\(/g)?.length, 1);
  assert.match(scan, /if \(err\) \{\s*noteSaveError\(err\);\s*toast\.error\(t\("fullCheck\.weightFailed"/);
});
await check("no screen inserts into the three tables without the retry", async () => {
  for (const p of ["components/DailyCheckCard.tsx", "routes/_authenticated/birds/$birdId.scan.tsx", "routes/_authenticated/birds/$birdId.weight.tsx"]) {
    assert.doesNotMatch(src(p), /from\("(daily_logs|weight_entries)"\)\s*\.insert/);
  }
  const j = src("routes/_authenticated/birds/$birdId.journal.tsx");
  assert.match(j, /saveNewRow\(\{\s*table: "journal_entries", draft,/);
  assert.equal(j.match(/from\("journal_entries"\)\s*\.insert/g)?.length, 1);
});

if (failed) { console.error(`${failed} failed`); process.exit(1); }
console.log("all passed");
process.exit(0);
