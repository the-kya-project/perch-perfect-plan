/**
 * The share card's photo and clip picker (share card customization, PR 1).
 *
 *   npm run test:share-card-media
 *
 * Pins src/lib/shareCardMedia.ts (order, the starting picture, keys, folders)
 * and src/lib/shareCardMedia.server.ts (what the list includes) against a fake
 * Supabase client:
 * - the card starts with the big moment's own clip, else the newest item;
 * - health check and droppings photos never appear (photo_logs isn't read),
 *   and neither do vet or meds journal entries, their attachments, PDFs or old
 *   Storage clips;
 * - a file outside the bird's (or owner's) folder is left out, because the
 *   path on a row is user-written;
 * - someone who can't see the bird gets "Not found.".
 *
 * Plain asserts, since the repo carries no test runner. Exits non-zero on failure.
 */
import assert from "node:assert/strict";
import {
  HEALTH_JOURNAL_KINDS, MAX_ITEMS, inBirdFolder, inOwnerFolder, itemKey, parseItemKey, pickStartingItem, sortItems, sourceLabel,
  type ShareCardItem,
} from "@/lib/shareCardMedia";
import { listShareCardItems } from "@/lib/shareCardMedia.server";

let passed = 0;
async function check(name: string, fn: () => void | Promise<void>) {
  try { await fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { console.error(`  FAIL ${name}`); console.error(e); process.exitCode = 1; }
}

const BIRD = "11111111-1111-4111-8111-111111111111";
const OTHER_BIRD = "22222222-2222-4222-8222-222222222222";
const OWNER = "33333333-3333-4333-8333-333333333333";
const item = (key: string, at: string, kind: "photo" | "clip" = "photo"): ShareCardItem =>
  ({ key, kind, source: parseItemKey(key)!.source, at, thumb: null });

console.log("Order and the starting picture");
await check("newest first, capped", () => {
  const items = Array.from({ length: MAX_ITEMS + 5 }, (_, i) => item(itemKey("journal", `e${i}`), `2026-11-${String((i % 28) + 1).padStart(2, "0")}T10:00:00Z`));
  const sorted = sortItems(items);
  assert.equal(sorted.length, MAX_ITEMS);
  for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i - 1].at >= sorted[i].at);
});
await check("a big moment card starts with that moment's own clip, even when something is newer", () => {
  const items = [item("journal:new", "2026-11-28T10:00:00Z"), item("journey:moment1", "2026-11-20T10:00:00Z", "clip"), item("profile:photo", "2026-01-01T10:00:00Z")];
  assert.equal(pickStartingItem(items, { kind: "moment", momentUpdateId: "moment1" })?.key, "journey:moment1");
});
await check("a moment with no clip of its own starts with the newest item, not the profile photo", () => {
  const items = [item("profile:photo", "2026-11-29T10:00:00Z"), item("journal:new", "2026-11-28T10:00:00Z")];
  assert.equal(pickStartingItem([item("journal:new", "2026-11-28T10:00:00Z"), item("profile:photo", "2026-01-01T10:00:00Z")], { kind: "moment", momentUpdateId: "missing" })?.key, "journal:new");
  // The profile photo only starts when it really is the newest item.
  assert.equal(pickStartingItem(items, { kind: "moment", momentUpdateId: "missing" })?.key, "profile:photo");
});
await check("a finished card starts with the newest item; nothing at all gives null (profile photo fallback)", () => {
  assert.equal(pickStartingItem([item("moment:a", "2026-10-01T00:00:00Z"), item("journey:b", "2026-11-01T00:00:00Z", "clip")], { kind: "finished" })?.key, "journey:b");
  assert.equal(pickStartingItem([], { kind: "finished" }), null);
});

console.log("Keys and folders");
await check("only keys we make parse; file paths never do", () => {
  assert.deepEqual(parseItemKey("journey:0e2d"), { source: "journey", id: "0e2d" });
  assert.deepEqual(parseItemKey("care_plan:clip_step_up_path"), { source: "care_plan", id: "clip_step_up_path" });
  for (const bad of ["bird-photos/x.jpg", "journal:../x", "photo_logs:1", "journal:", "journal:a/b", "x".repeat(90)]) assert.equal(parseItemKey(bad), null, bad);
});
await check("a file must sit in the bird's (or owner's) own folder", () => {
  assert.ok(inBirdFolder(`${BIRD}/a.jpg`, BIRD));
  assert.ok(!inBirdFolder(`${OTHER_BIRD}/a.jpg`, BIRD));
  assert.ok(!inBirdFolder(`${BIRD}/../${OTHER_BIRD}/a.jpg`, BIRD));
  assert.ok(!inBirdFolder("https://example.com/a.jpg", BIRD));
  assert.ok(inOwnerFolder(`${OWNER}/a.jpg`, OWNER));
  assert.ok(!inOwnerFolder(`${OTHER_BIRD}/a.jpg`, OWNER));
  assert.ok(!inOwnerFolder(`${OWNER}/a.jpg`, null));
});
await check("labels", () => {
  assert.equal(sourceLabel("attachment"), "journal");
  assert.equal(sourceLabel("anchor"), "moment");
  assert.equal(sourceLabel("care_plan"), "care_plan");
  assert.equal(sourceLabel("journey"), null);
  assert.deepEqual([...HEALTH_JOURNAL_KINDS], ["vet", "meds"]);
});

console.log("What the list includes (fake Supabase client)");
// A tiny stand-in for the query builder: from(table).select().eq().not().like().in()…
// resolves to the fixture rows for that table, filtered the way the real
// filters would be. Records which tables were read.
function fakeClient(tables: Record<string, any[]>, opts: { birdVisible?: boolean } = {}) {
  const read: string[] = [];
  const from = (table: string) => {
    read.push(table);
    let rows = [...(tables[table] ?? [])];
    let single = false;
    const q: any = {
      select: () => q,
      eq: (col: string, v: unknown) => { rows = rows.filter((r) => r[col] === v); return q; },
      not: (col: string, _op: string, _v: unknown) => { rows = rows.filter((r) => r[col] != null); return q; },
      like: (col: string, pat: string) => { const p = pat.replace("%", ""); rows = rows.filter((r) => String(r[col]).startsWith(p)); return q; },
      in: (col: string, vs: unknown[]) => { rows = rows.filter((r) => vs.includes(r[col])); return q; },
      maybeSingle: () => { single = true; return q; },
      then: (res: (v: unknown) => void) => res(single ? { data: rows[0] ?? null, error: null } : { data: rows, error: null }),
    };
    if (table === "birds" && opts.birdVisible === false) rows = [];
    return q;
  };
  return { client: { from }, read };
}

const fixture = () => ({
  birds: [{ id: BIRD, owner_id: OWNER, photo_url: `${OWNER}/profile.jpg`, created_at: "2025-01-01T00:00:00Z" }],
  anchor_photos: [{ id: "an1", bird_id: BIRD, photo_path: `${BIRD}/gotcha.jpg`, created_at: "2026-05-01T00:00:00Z" }],
  moments: [
    { id: "m1", bird_id: BIRD, photo_path: `${BIRD}/moment.jpg`, created_at: "2026-06-01T00:00:00Z" },
    { id: "m2", bird_id: BIRD, photo_path: `${OTHER_BIRD}/not-mine.jpg`, created_at: "2026-11-29T00:00:00Z" },
  ],
  journal_entries: [
    { id: "j1", bird_id: BIRD, kind: "behavior", photo_path: `${BIRD}/play.jpg`, created_at: "2026-07-01T00:00:00Z" },
    { id: "j2", bird_id: BIRD, kind: "vet", photo_path: `${BIRD}/vet-visit.jpg`, created_at: "2026-11-20T00:00:00Z" },
    { id: "j3", bird_id: BIRD, kind: "meds", photo_path: `${BIRD}/meds.jpg`, created_at: "2026-11-21T00:00:00Z" },
  ],
  journal_attachments: [
    { id: "at1", bird_id: BIRD, journal_entry_id: "j1", storage_path: `${BIRD}/att.png`, mime_type: "image/png", created_at: "2026-07-02T00:00:00Z" },
    { id: "at2", bird_id: BIRD, journal_entry_id: "j2", storage_path: `${BIRD}/xray.png`, mime_type: "image/png", created_at: "2026-11-20T00:00:00Z" },
    { id: "at3", bird_id: BIRD, journal_entry_id: "j1", storage_path: `${BIRD}/report.pdf`, mime_type: "application/pdf", created_at: "2026-07-03T00:00:00Z" },
  ],
  care_plans: [{ bird_id: BIRD, updated_at: "2026-08-01T00:00:00Z", clip_step_up_path: "cfstream:abcdef0123456789", clip_bedtime_path: `${OWNER}/legacy.mp4`, baseline_clip_path: null }],
  journeys: [{ id: "jr1", bird_id: BIRD, custom_name: null, template: { name: "Step up" } }],
  journey_updates: [
    { id: "u1", bird_id: BIRD, journey_id: "jr1", clip_ref: "cfstream:0123456789abcdef", created_at: "2026-11-27T00:00:00Z" },
    { id: "u2", bird_id: BIRD, journey_id: "jr-unknown", clip_ref: "cfstream:fedcba9876543210", created_at: "2026-11-28T00:00:00Z" },
  ],
  photo_logs: [{ id: "pl1", bird_id: BIRD, photo_type: "droppings", photo_url: `${BIRD}/droppings.jpg`, created_at: "2026-11-29T00:00:00Z" }],
});

await check("includes profile, moments, journal, image attachments, care plan and journey clips", async () => {
  const { client } = fakeClient(fixture());
  const keys = (await listShareCardItems(client, BIRD)).map((r) => r.key).sort();
  assert.deepEqual(keys, ["anchor:an1", "attachment:at1", "care_plan:clip_step_up_path", "journal:j1", "journey:u1", "moment:m1", "profile:photo"].sort());
});
await check("never health check or droppings photos (photo_logs isn't even read)", async () => {
  const { client, read } = fakeClient(fixture());
  const items = await listShareCardItems(client, BIRD);
  assert.ok(!read.includes("photo_logs"));
  assert.ok(!items.some((r) => JSON.stringify(r).includes("droppings")));
});
await check("never vet or meds journal entries, or their attachments", async () => {
  const { client } = fakeClient(fixture());
  const keys = (await listShareCardItems(client, BIRD)).map((r) => r.key);
  for (const k of ["journal:j2", "journal:j3", "attachment:at2"]) assert.ok(!keys.includes(k), k);
});
await check("never PDFs, old Storage clips, another bird's files or clips from a journey it can't see", async () => {
  const { client } = fakeClient(fixture());
  const keys = (await listShareCardItems(client, BIRD)).map((r) => r.key);
  for (const k of ["attachment:at3", "care_plan:clip_bedtime_path", "moment:m2", "journey:u2"]) assert.ok(!keys.includes(k), k);
});
await check("journey clips carry their skill", async () => {
  const { client } = fakeClient(fixture());
  const u1 = (await listShareCardItems(client, BIRD)).find((r) => r.key === "journey:u1");
  assert.equal(u1?.skill, "Step up");
  assert.equal(u1?.kind, "clip");
});
await check("someone who can't see the bird gets Not found", async () => {
  const { client } = fakeClient(fixture(), { birdVisible: false });
  await assert.rejects(() => listShareCardItems(client, BIRD), /Not found/);
});

console.log(`\n${passed} passed`);
