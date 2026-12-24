/**
 * A clip that's gone is a normal answer, not an error (Dec 23, 2026: a clip
 * replaced seconds after its upload was polled for 2.5 minutes, and every poll
 * was reported as a "Not found." error).
 *
 *   npm run test:clip-status
 *
 * Runs the real getClipStatus code, Supabase client and error reporter with
 * only the network stubbed. Pins:
 * - unknown, not-allowed and deleted-at-Cloudflare give exactly the same answer;
 * - a database or Cloudflare failure still throws and is still reported;
 * - "gone" stops the recorder's polling, and the preview asks for no link.
 *
 * Plain asserts, since the repo carries no test runner. Exits non-zero on failure.
 */
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { clipStatusWith } from "@/lib/clips.functions";
import { checkClipPreview, waitForClipReady, type ClipStatus } from "@/lib/clipStatus";
import { captureServerException } from "@/lib/errorTelemetry";

let passed = 0;
async function check(name: string, fn: () => void | Promise<void>) {
  try { await fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { console.error(`  FAIL ${name}`); console.log(e); process.exitCode = 1; }
}

const UID = "0123456789abcdef0123456789abcdef";
const BIRD = "11111111-1111-4111-8111-111111111111";
const DB = "https://db.example.test";
process.env.SUPABASE_URL = DB;
process.env.SUPABASE_SECRET_KEY = "service-key";
process.env.CLOUDFLARE_ACCOUNT_ID = "acct";
process.env.CLOUDFLARE_STREAM_TOKEN = "token";
(globalThis as Record<string, unknown>).__KYA_FORCE_ERROR_TELEMETRY__ = true;
console.error = () => {}; // the code under test logs its failures

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const dbDown = () => json({ message: "connection refused", code: "XX000", details: null, hint: null }, 500);
const cfError = (status: number, code: number) => json({ success: false, errors: [{ code, message: "cf says no" }] }, status);

/** What each service answers in a test. The defaults are a healthy, ready clip. */
type Net = { asset?: () => Response; bird?: () => Response; cloudflare?: () => Response };
async function run(net: Net) {
  const calls = { cloudflare: 0, reports: [] as string[] };
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url.startsWith(`${DB}/rest/v1/clip_assets`)) return (net.asset ?? (() => json([{ bird_id: BIRD }])))();
    if (url.startsWith(`${DB}/rest/v1/birds`)) return (net.bird ?? (() => json([{ id: BIRD }])))();
    if (url.startsWith("https://api.cloudflare.com/")) {
      calls.cloudflare++;
      return (net.cloudflare ?? (() => json({ success: true, result: { readyToStream: true, status: { state: "ready" }, duration: 12 } })))();
    }
    if (url.startsWith("https://us.i.posthog.com/")) { calls.reports.push(String(init?.body)); return json({}); }
    throw new Error(`unexpected request: ${url}`);
  }) as typeof fetch;
  const caller = createClient(DB, "publishable-key", { auth: { persistSession: false, autoRefreshToken: false } });
  // The same steps as captureServerFnErrors: report what's thrown, and rethrow.
  let answer: ClipStatus | undefined;
  let thrown: Error | undefined;
  try { answer = await clipStatusWith(caller, UID); }
  catch (e) {
    thrown = e as Error;
    await captureServerException(e, { route: "serverfn:getClipStatus", mechanism: "server_fn_middleware" });
  }
  return { answer, thrown, ...calls };
}

console.log("getClipStatus");
await check("a clip the caller can see gives its real status", async () => {
  const r = await run({});
  assert.ok(r.answer && !r.answer.gone && r.answer.readyToStream);
});
await check("unknown and not-allowed are identical, and neither reaches Cloudflare or a report", async () => {
  const unknown = await run({ asset: () => json([]) });
  const notAllowed = await run({ bird: () => json([]) });
  assert.equal(JSON.stringify(unknown.answer), '{"gone":true}');
  assert.equal(JSON.stringify(notAllowed.answer), JSON.stringify(unknown.answer));
  for (const r of [unknown, notAllowed]) {
    assert.equal(r.thrown, undefined);
    assert.equal(r.cloudflare, 0);
    assert.deepEqual(r.reports, []);
  }
});
await check("deleted at Cloudflare is the same answer", async () => {
  for (const cloudflare of [() => cfError(404, 10003), () => cfError(400, 10007), () => new Response("", { status: 404 })]) {
    const r = await run({ cloudflare });
    assert.equal(JSON.stringify(r.answer), '{"gone":true}');
    assert.deepEqual(r.reports, []);
  }
});
await check("a failed database read throws and is reported, with the same words for both reads", async () => {
  const asset = await run({ asset: dbDown });
  const bird = await run({ bird: dbDown });
  for (const r of [asset, bird]) {
    assert.equal(r.answer, undefined);
    assert.ok(r.thrown && !/not found/i.test(r.thrown.message));
    assert.equal(r.reports.length, 1);
    assert.equal(r.cloudflare, 0);
  }
  assert.equal(asset.thrown!.message, bird.thrown!.message);
});
await check("a Cloudflare failure throws and is reported, whatever its HTTP status", async () => {
  for (const status of [401, 403, 429, 500, 503]) {
    const r = await run({ cloudflare: () => cfError(status, 10000) });
    assert.equal(r.answer, undefined, `HTTP ${status}`);
    assert.ok(r.thrown, `HTTP ${status}`);
    assert.equal(r.reports.length, 1, `HTTP ${status}`);
  }
});

console.log("The recorder's wait");
const status = (over: Partial<Extract<ClipStatus, { uid: string }>> = {}): ClipStatus =>
  ({ uid: UID, readyToStream: false, state: "inprogress", errorReason: undefined, thumbnail: undefined, duration: undefined, width: undefined, height: undefined, ...over });
/** Answers in order (the last one repeats) on a clock that only sleeping moves. */
function polling(...answers: (ClipStatus | Error)[]) {
  let now = 0;
  const p = { polls: 0, result: null as unknown as ReturnType<typeof waitForClipReady> };
  p.result = waitForClipReady(async () => {
    const a = answers[Math.min(p.polls++, answers.length - 1)];
    if (a instanceof Error) throw a;
    return a;
  }, { now: () => now, sleep: async (ms) => { now += ms; } });
  return p;
}
await check("gone stops the polling at once", async () => {
  const first = polling({ gone: true });
  assert.equal(await first.result, "gone");
  assert.equal(first.polls, 1);
  const later = polling(status(), status(), { gone: true });
  assert.equal(await later.result, "gone");
  assert.equal(later.polls, 3);
});
await check("a failed check is tried again; ready, too slow and unprocessable end as before", async () => {
  const p = polling(new Error("offline"), status(), status({ readyToStream: true }));
  assert.equal(await p.result, "ready");
  assert.equal(p.polls, 3);
  assert.equal(await polling(status()).result, "timeout");
  await assert.rejects(polling(status({ state: "error" })).result, /couldn't be processed/);
});

console.log("The owner's preview");
async function preview(answer: ClipStatus | Error, over: { past?: boolean; cancelled?: boolean } = {}) {
  let links = 0;
  const result = await checkClipPreview({
    getStatus: async () => { if (answer instanceof Error) throw answer; return answer; },
    resolveUrl: async () => { links++; return "https://player"; },
    pastDeadline: () => !!over.past,
    cancelled: () => !!over.cancelled,
  });
  return { result, links };
}
await check("gone is no clip, and no playback link is asked for", async () => {
  assert.deepEqual(await preview({ gone: true }), { result: { status: "none", url: null }, links: 0 });
  assert.deepEqual(await preview({ gone: true }, { past: true }), { result: { status: "none", url: null }, links: 0 });
});
await check("ready, processing, past the wait, status unknown and closed screens work as before", async () => {
  assert.deepEqual(await preview(status({ readyToStream: true, duration: 12 })), { result: { status: "ready", url: "https://player", duration: 12 }, links: 1 });
  assert.deepEqual(await preview(status()), { result: null, links: 0 });
  assert.equal((await preview(status(), { past: true })).result?.status, "ready");
  assert.equal((await preview(new Error("offline"))).result?.status, "ready");
  assert.equal((await preview(status({ readyToStream: true }), { cancelled: true })).links, 0);
});

console.log(`\n${passed} passed`);
