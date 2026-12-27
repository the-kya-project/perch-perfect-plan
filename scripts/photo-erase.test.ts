/**
 * Erasing photo and PDF files whose record is gone.
 *
 *   npm run test:photo-erase
 *
 * Runs src/lib/photoErase.ts against a fake list and bucket: a failed erase
 * stays for the next run, a "still used?" check that fails keeps the file, and
 * the alerts. Also checks the "still used?" SQL covers every column that can
 * hold a file, and that the app no longer erases these files itself. Who can
 * list or erase a file, and every kind of delete, are pinned in the database by
 * supabase/checks/photo_erase_checks.sql.
 *
 * Plain asserts, since the repo carries no test runner. Exits non-zero on failure.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { alertsDue, buildAlert, BURST_LIMIT, runPhotoErase, type AlertEmail, type AlertKind, type EraseCheck, type EraseDeps, type EraseStatus } from "@/lib/photoErase";
import { leftoversSql, PHOTO_BUCKETS } from "@/lib/photoLeftovers";
import { REFERENCE_COLUMNS } from "@/lib/storageOrphans";

let passed = 0;
async function check(name: string, fn: () => void | Promise<void>) {
  try { await fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) {
    console.log(`  FAIL ${name}\n       ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
    process.exitCode = 1;
  }
}

const STATUS: EraseStatus = { paused: false, waiting: 0, held: 0, added_last_hour: 0, failing_a_day: 0, failing_alert_due: true, burst_alert_due: true, held_a_day: 0, held_alert_due: true };

function fake(files: string[], o: { status?: Partial<EraseStatus>; answer?: (id: string) => EraseCheck; removeFails?: string[]; silentlyKept?: string[]; doneFails?: boolean; failedFails?: boolean; alertFails?: boolean; time?: number } = {}) {
  const list = new Set(files);
  const bucket = new Set(files);
  const errors = new Map<string, string>();
  const sent: AlertEmail[] = [];
  const alerted: AlertKind[] = [];
  let left = o.time ?? Infinity;
  const deps: EraseDeps = {
    status: async () => ({ ...STATUS, ...o.status }),
    due: async (n) => (o.status?.paused ? [] : [...list].slice(0, n).map((id) => ({ id, bucket: "journal-photos", path: id }))),
    check: async (id) => {
      const a = o.answer ? o.answer(id) : "erase";
      if (a === "kept") list.delete(id);
      return a;
    },
    remove: async (_b, path) => {
      if (o.removeFails?.includes(path)) throw new Error("storage: down");
      if (!o.silentlyKept?.includes(path)) bucket.delete(path);
    },
    done: async (id) => {
      if (o.doneFails) throw new Error("photo_erase_done: down");
      if (bucket.has(id)) return false;
      list.delete(id);
      return true;
    },
    failed: async (id, e) => { if (o.failedFails) throw new Error("down"); errors.set(id, e); },
    alert: async (e) => { if (o.alertFails) throw new Error("no email"); sent.push(e); },
    alerted: async (k) => { alerted.push(k); },
    hasTime: () => left-- > 0,
  };
  return { deps, list, bucket, errors, sent, alerted };
}

await check("erases what's due, then takes it off the list", async () => {
  const f = fake(["a", "b"]);
  const r = await runPhotoErase(f.deps);
  assert.deepEqual([r.erased, r.failed, f.bucket.size, f.list.size], [2, 0, 0, 0]);
});

await check("a failed erase stays on the list, is noted, and doesn't stop the others", async () => {
  const f = fake(["a", "b", "c"], { removeFails: ["b"] });
  const r = await runPhotoErase(f.deps);
  assert.deepEqual([r.erased, r.failed], [2, 1]);
  assert.deepEqual([...f.list], ["b"]);
  assert.equal(f.errors.get("b"), "storage: down");
  const again = fake([...f.list]);
  assert.equal((await runPhotoErase(again.deps)).erased, 1);
  assert.equal(again.list.size, 0);
});

await check("a file storage quietly kept isn't counted as erased", async () => {
  const f = fake(["a"], { silentlyKept: ["a"] });
  const r = await runPhotoErase(f.deps);
  assert.deepEqual([r.erased, r.failed, f.list.has("a")], [0, 1, true]);
});

await check("a \"still used?\" check that fails keeps the file for the next run", async () => {
  const f = fake(["a", "b"], { answer: (id) => { if (id === "a") throw new Error("timeout"); return "erase"; } });
  const r = await runPhotoErase(f.deps);
  assert.deepEqual([r.erased, r.failed], [1, 1]);
  assert.ok(f.bucket.has("a") && f.list.has("a"));
  assert.equal(f.errors.get("a"), "timeout");
});

await check("a file used again, not due, or answered oddly is never removed", async () => {
  for (const a of ["kept", "wait", "gone", null, "true"] as unknown as EraseCheck[]) {
    const f = fake(["a"], { answer: () => a });
    const r = await runPhotoErase(f.deps);
    assert.equal(r.erased, 0, String(a));
    assert.ok(f.bucket.has("a"), String(a));
    assert.equal(r.kept, a === "kept" ? 1 : 0);
  }
});

await check("a crash after the erase leaves it listed, and the next run finishes", async () => {
  const f = fake(["a"], { doneFails: true, failedFails: true });
  assert.equal((await runPhotoErase(f.deps)).failed, 1);
  assert.ok(f.list.has("a") && !f.bucket.has("a"));
  const r = await runPhotoErase({ ...f.deps, done: async (id) => f.list.delete(id) });
  assert.deepEqual([r.erased, f.list.size], [1, 0]);
});

await check("paused: nothing is erased, and a burst still alerts", async () => {
  const f = fake(["a"], { status: { paused: true, added_last_hour: BURST_LIMIT + 1, failing_a_day: 2 } });
  const r = await runPhotoErase(f.deps);
  assert.deepEqual([r.paused, r.erased, f.bucket.has("a")], [true, 0, true]);
  assert.deepEqual(f.alerted, ["burst"]);
  assert.match(f.sent[0].text, /already paused/);
});

await check("stops starting files when time is up", async () => {
  const f = fake(["a", "b", "c"], { time: 1 });
  assert.equal((await runPhotoErase(f.deps)).erased, 1);
  assert.equal(f.list.size, 2);
});

await check("alerts: a full day of failing, or MORE than 50 in an hour, once a day each", () => {
  const due = (s: Partial<EraseStatus>) => alertsDue({ ...STATUS, ...s });
  assert.deepEqual(due({}), []);
  assert.deepEqual(due({ failing_a_day: 1 }), ["failing"]);
  assert.deepEqual(due({ failing_a_day: 1, failing_alert_due: false }), []);
  assert.deepEqual(due({ added_last_hour: 50 }), []);
  assert.deepEqual(due({ added_last_hour: 51 }), ["burst"]);
  assert.deepEqual(due({ added_last_hour: 51, burst_alert_due: false }), []);
});

await check("held files: an alert once one has been held for a day, once a day, paused or not", async () => {
  const due = (s: Partial<EraseStatus>) => alertsDue({ ...STATUS, ...s });
  assert.deepEqual(due({ held: 3 }), []); // held, but not for a day yet
  assert.deepEqual(due({ held_a_day: 1 }), ["held"]);
  assert.deepEqual(due({ held_a_day: 1, held_alert_due: false }), []);
  assert.deepEqual(due({ held_a_day: 1, paused: true }), ["held"]);
  const f = fake([], { status: { held: 2, held_a_day: 2 } });
  const r = await runPhotoErase(f.deps);
  assert.deepEqual([r.alerts, f.alerted, r.erased], [["held"], ["held"], 0]);
  assert.match(f.sent[0].subject, /2 files set aside/);
  for (const part of [f.sent[0].text, f.sent[0].html]) assert.ok(part.includes("from public.photo_erase_list where held"));
});

await check("a database that doesn't answer about held files yet sends no held alert", () => {
  const { held_a_day: _a, held_alert_due: _b, ...before } = STATUS;
  assert.deepEqual(alertsDue(before as EraseStatus), []);
});

await check("an alert that couldn't be sent isn't marked as sent, so it's tried again", async () => {
  const f = fake([], { status: { failing_a_day: 1 }, alertFails: true });
  const r = await runPhotoErase(f.deps);
  assert.deepEqual([r.alertFailed, r.alerts, f.alerted], [true, [], []]);
});

await check("alert emails name no file and say how to pause", () => {
  const e = buildAlert("burst", { ...STATUS, added_last_hour: 60 });
  assert.match(e.subject, /60 files/);
  assert.ok(e.text.includes("admin_set_photo_erasing(false)") && e.html.includes("admin_set_photo_erasing(false)"));
  assert.match(buildAlert("failing", { ...STATUS, failing_a_day: 1 }).subject, /1 file couldn't/);
});

const MIGRATION = readFileSync("supabase/migrations/20261224010000_photo_erase_list.sql", "utf8");

await check("the \"still used?\" check reads every column that can hold a file", () => {
  const body = MIGRATION.slice(MIGRATION.indexOf("function private.photo_in_use"), MIGRATION.indexOf(") refs"));
  for (const { table, column } of REFERENCE_COLUMNS) {
    const alias = new RegExp(`public\\.${table} (\\w+)`).exec(body)?.[1];
    assert.ok(alias, `${table} is missing`);
    assert.match(body, new RegExp(`\\b${alias}\\.${column}\\b`), `${table}.${column} is missing`);
  }
});

await check("every care column with a file has a trigger", () => {
  const triggers = MIGRATION.slice(MIGRATION.indexOf("birds_list_photo"), MIGRATION.indexOf("-- 4. The job's functions"));
  const care = ["birds", "anchor_photos", "photo_logs", "journal_entries", "journal_attachments", "moments", "care_plans"];
  for (const { table, column } of REFERENCE_COLUMNS.filter((c) => care.includes(c.table))) {
    const t = triggers.split("create trigger").find((x) => x.includes(`on public.${table}\n`));
    assert.ok(t, `${table} has no trigger`);
    assert.equal(t!.split(column).length - 1, 2, `${table}.${column}: watched and passed on`);
  }
});

await check("the app never erases these files itself, except an upload whose record didn't save", () => {
  assert.doesNotMatch(readFileSync("src/lib/clipReplace.ts", "utf8"), /\.remove\(/);
  assert.doesNotMatch(readFileSync("src/lib/journalPhoto.ts", "utf8"), /\.remove\(/);
  assert.equal(readFileSync("src/lib/journalAttachment.ts", "utf8").split(".remove(").length - 1, 1);
});

await check("the leftover count only reads, covers every column, and the saved copy is current", () => {
  for (const sql of [leftoversSql(), leftoversSql({ list: true })]) {
    assert.doesNotMatch(sql.replace(/--.*/g, ""), /\b(delete|update|insert|drop|alter|truncate|perform)\b/i);
    for (const { table, column } of REFERENCE_COLUMNS) assert.ok(sql.includes(`${column}) as v from public.${table}`) || sql.includes(`${column} as v from public.${table}`));
    for (const b of PHOTO_BUCKETS) assert.ok(sql.includes(`'${b}'`));
  }
  assert.equal(readFileSync("docs/reports/photo-leftovers.sql", "utf8"), leftoversSql());
});

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
