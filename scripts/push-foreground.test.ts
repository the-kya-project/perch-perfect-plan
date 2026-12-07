/**
 * Pushes that arrive while the app is open (backlog 2.10).
 *
 *   npm run test:push-foreground
 *
 * iOS and Android show nothing for a push that lands while Kya & Co. is open,
 * so the app shows it as a toast. This pins src/lib/pushForeground.ts (what
 * shows, where a tap goes, never twice) and that pushNative.ts wires it to
 * Capacitor's `pushNotificationReceived` next to the tap listener.
 *
 * Plain asserts, since the repo carries no test runner. Exits non-zero on
 * failure so it can gate a merge.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  SAME_PUSH_WINDOW_MS, createSeenPushes, foregroundPush, inAppPushUrl,
} from "@/lib/pushForeground";

let passed = 0;
function check(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) {
    console.log(`  FAIL ${name}\n       ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
    process.exitCode = 1;
  }
}

const T0 = 1_800_000_000_000;

check("shows the notification's own title and body, with its link", () => {
  const p = foregroundPush(
    { id: "a1", title: "Time to weigh Kiwi", body: "A quick weigh-in keeps the trend honest.", data: { url: "/birds/b1/weight" } },
    createSeenPushes(), T0,
  );
  assert.deepEqual(p, {
    key: "push:a1", title: "Time to weigh Kiwi", body: "A quick weigh-in keeps the trend honest.", url: "/birds/b1/weight",
  });
});

check("reads the url the way iOS (userInfo) and Android (data) hand it over", () => {
  // iOS: data is the whole userInfo, aps included. Android: the FCM data map.
  assert.equal(inAppPushUrl({ aps: { alert: { title: "x" } }, url: "/home" }), "/home");
  assert.equal(inAppPushUrl({ url: "/sits", tag: "" }), "/sits");
});

check("follows only in-app paths, for the toast and the tap alike", () => {
  assert.equal(inAppPushUrl({ url: "https://evil.example/x" }), null);
  assert.equal(inAppPushUrl({ url: "//evil.example/x" }), null);
  assert.equal(inAppPushUrl({ url: "/\\evil.example" }), null);
  assert.equal(inAppPushUrl({ url: "" }), null);
  assert.equal(inAppPushUrl({ url: 42 }), null);
  assert.equal(inAppPushUrl(undefined), null);
  assert.equal(inAppPushUrl("not an object"), null);
});

check("a push with no link still shows, with nowhere to go", () => {
  const p = foregroundPush({ id: "a2", title: "Hello", body: "There", data: {} }, createSeenPushes(), T0);
  assert.equal(p?.url, null);
  assert.equal(p?.title, "Hello");
});

check("a push with no words shows nothing", () => {
  assert.equal(foregroundPush({ id: "a3", title: "", body: "  " }, createSeenPushes(), T0), null);
  assert.equal(foregroundPush({ id: "a4" }, createSeenPushes(), T0), null);
});

check("a push with only a body uses it as the title", () => {
  const p = foregroundPush({ id: "a5", body: "Only words" }, createSeenPushes(), T0);
  assert.equal(p?.title, "Only words");
  assert.equal(p?.body, "");
});

check("the same push (same id) never shows twice, however late", () => {
  const seen = createSeenPushes();
  const push = { id: "dup", title: "Once", body: "Only once" };
  assert.ok(foregroundPush(push, seen, T0));
  assert.equal(foregroundPush(push, seen, T0 + 1), null);
  assert.equal(foregroundPush(push, seen, T0 + 24 * 3600_000), null);
});

check("different ids with the same words both show", () => {
  const seen = createSeenPushes();
  assert.ok(foregroundPush({ id: "d1", title: "Weigh day" }, seen, T0));
  assert.ok(foregroundPush({ id: "d2", title: "Weigh day" }, seen, T0 + 1));
});

check("with no id, the same words and link count as one push for a short while only", () => {
  const seen = createSeenPushes();
  const push = { title: "Weigh day", body: "b", data: { url: "/home" } };
  assert.ok(foregroundPush(push, seen, T0));
  assert.equal(foregroundPush(push, seen, T0 + SAME_PUSH_WINDOW_MS - 1), null);
  assert.ok(foregroundPush(push, seen, T0 + SAME_PUSH_WINDOW_MS + 1));
  assert.ok(foregroundPush({ ...push, data: { url: "/sits" } }, seen, T0 + SAME_PUSH_WINDOW_MS + 2));
});

check("the memory stays small and forgets the oldest first", () => {
  const seen = createSeenPushes();
  for (let i = 0; i < 150; i++) assert.ok(foregroundPush({ id: `m${i}`, title: "t" }, seen, T0 + i));
  assert.ok(foregroundPush({ id: "m0", title: "t" }, seen, T0 + 200), "the oldest should have been forgotten");
  assert.equal(foregroundPush({ id: "m149", title: "t" }, seen, T0 + 201), null);
});

check("the toast's key is its sonner id, so one push is one toast", () => {
  const toastSrc = readFileSync("src/lib/foregroundPushToast.tsx", "utf8");
  assert.match(toastSrc, /id: key/);
  assert.match(toastSrc, /navigate\(url\)/);
});

check("pushNative.ts listens for pushes received in the app, beside the tap listener", () => {
  const src = readFileSync("src/lib/pushNative.ts", "utf8");
  assert.match(src, /addListener\("pushNotificationActionPerformed"/);
  assert.match(src, /addListener\("pushNotificationReceived"/);
  assert.match(src, /inAppPushUrl\(action\.notification\.data\)/, "the tap uses the same url rule");
  assert.match(src, /seenPushes \?\?= createSeenPushes\(\)/, "one memory across listeners");
  // Native only: the web path never loads any of it.
  assert.match(src, /export async function attachNativePushHandlers[\s\S]*?if \(!isNativeApp\(\)\) return;/);
  assert.doesNotMatch(src, /^import (?!type ).*from "\.\/(pushForeground|foregroundPushToast)"/m, "must stay a dynamic import");
});

check("the OS still shows nothing in the foreground, so the toast is the only copy", () => {
  const cfg = readFileSync("capacitor.config.ts", "utf8");
  assert.doesNotMatch(cfg, /presentationOptions/);
});

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
