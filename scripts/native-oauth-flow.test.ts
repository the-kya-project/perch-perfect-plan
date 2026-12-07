/**
 * Native Apple / Google sign-in, the parts that don't need a device: which
 * way a button signs in on a given build (including a build with no
 * SocialLogin plugin), what each error leads to, the 60-second abandon
 * watchdog, and the patched Apple provider (one handler per request).
 *
 *   npm run test:native-oauth-flow
 *
 * Plain asserts, like the other scripts/*.test.ts. Exits non-zero on failure.
 */
import assert from "node:assert/strict";

const F = await import("@/lib/nativeOAuthFlow");

let passed = 0;
async function check(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (e) {
    console.log(`  FAIL ${name}`);
    console.log(`       ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
    process.exitCode = 1;
  }
}

const env = (over: Partial<import("@/lib/nativeOAuthFlow").SignInEnv>) => ({
  native: true, platform: "ios", hasSocialLogin: true, hasBrowser: true, hasApp: true, ...over,
});
function capErr(message: string, code?: string) {
  const e = new Error(message) as Error & { code?: string };
  if (code) e.code = code;
  return e;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

console.log("which way a button signs in");
await check("a browser uses the web redirect", () => {
  assert.equal(F.providerRoute(env({ native: false, platform: "web", hasSocialLogin: false })), "web");
});
await check("an app with the plugin uses the native picker", () => {
  assert.equal(F.providerRoute(env({})), "native");
  assert.equal(F.providerRoute(env({ platform: "android" })), "native");
});
await check("iOS without the plugin (the Nov 5 build) uses the in-app web flow", () => {
  assert.equal(F.providerRoute(env({ hasSocialLogin: false })), "web_fallback");
});
await check("iOS without the plugin or the Browser plugin: unavailable, button hidden", () => {
  assert.equal(F.providerRoute(env({ hasSocialLogin: false, hasBrowser: false })), "unavailable");
  assert.equal(F.providerRoute(env({ hasSocialLogin: false, hasApp: false })), "unavailable");
});
await check("Android without the plugin: unavailable (no custom scheme to come back on)", () => {
  assert.equal(F.providerRoute(env({ platform: "android", hasSocialLogin: false })), "unavailable");
});

console.log("what an error leads to");
const APPLE_1001 = "The operation couldn’t be completed. (com.apple.AuthenticationServices.AuthorizationError error 1001.)";
const NOT_IMPLEMENTED = '"SocialLogin" plugin is not implemented on ios';
await check("USER_CANCELLED is a cancel, never a failure", () => {
  assert.equal(F.nativeErrorOutcome(capErr(APPLE_1001, "USER_CANCELLED"), true), "cancelled");
  assert.equal(F.nativeErrorOutcome(capErr("The user canceled the sign-in flow.", "USER_CANCELLED"), false), "cancelled");
});
await check("Apple 1001 with no code is a cancel", () => {
  assert.equal(F.nativeErrorOutcome(capErr(APPLE_1001), true), "cancelled");
});
await check("UNIMPLEMENTED (the Nov 5 error) falls back to the web flow when it can", () => {
  assert.equal(F.nativeErrorOutcome(capErr(NOT_IMPLEMENTED, "UNIMPLEMENTED"), true), "web_fallback");
  assert.equal(F.nativeErrorOutcome(capErr(NOT_IMPLEMENTED), true), "web_fallback");
});
await check("UNIMPLEMENTED with no web flow is unavailable (email instead)", () => {
  assert.equal(F.nativeErrorOutcome(capErr(NOT_IMPLEMENTED, "UNIMPLEMENTED"), false), "unavailable");
});
await check("anything else is a real failure", () => {
  assert.equal(F.nativeErrorOutcome(capErr("Google Sign-In failed: [16] Account reauth failed."), true), "failed");
  assert.equal(F.nativeErrorOutcome(capErr("The operation couldn’t be completed. (com.apple.AuthenticationServices.AuthorizationError error 1000.)"), true), "failed");
});

console.log("the abandon watchdog");
await check("waits 60 seconds by default", () => {
  assert.equal(F.ABANDON_AFTER_MS, 60_000);
});
await check("no answer in time: abandoned, and the work keeps running", async () => {
  const wd = F.startWatchdog(20);
  let late: unknown = null;
  const work = sleep(60).then(() => "token");
  const res = await F.raceWatchdog(work, wd, (o) => { late = o; });
  assert.deepEqual(res, { abandoned: true });
  assert.equal(wd.didFire, true);
  await sleep(70);
  assert.deepEqual(late, { ok: true, value: "token" });
});
await check("a late failure goes to onLate, never an unhandled rejection", async () => {
  const wd = F.startWatchdog(10);
  let late: { ok: boolean; error?: unknown } | null = null;
  const work = sleep(30).then(() => { throw capErr(APPLE_1001, "USER_CANCELLED"); });
  const res = await F.raceWatchdog(work, wd, (o) => { late = o; });
  assert.equal(res.abandoned, true);
  await sleep(40);
  assert.equal(late?.ok, false);
  assert.equal(F.nativeErrorOutcome(late?.error, true), "cancelled");
});
await check("an answer in time wins and stops the watchdog", async () => {
  const wd = F.startWatchdog(30);
  const res = await F.raceWatchdog(sleep(5).then(() => 1), wd, () => { throw new Error("no late call"); });
  assert.deepEqual(res, { abandoned: false, value: 1 });
  await sleep(40);
  assert.equal(wd.didFire, false);
});
await check("an error in time is thrown (cancel or failure handled by the caller)", async () => {
  const wd = F.startWatchdog(30);
  await assert.rejects(F.raceWatchdog(Promise.reject(capErr("boom")), wd, () => {}), /boom/);
  await sleep(40);
  assert.equal(wd.didFire, false);
});
await check("a token stops the clock: a slow exchange after it is not abandoned", async () => {
  // nativeApple / nativeGoogle call stop() the moment the token arrives.
  const wd = F.startWatchdog(20);
  const work = sleep(5).then(() => { wd.stop(); return sleep(40); }).then(() => "exchanged");
  const res = await F.raceWatchdog(work, wd, () => { throw new Error("no late call"); });
  assert.deepEqual(res, { abandoned: false, value: "exchanged" });
  assert.equal(wd.didFire, false);
});

console.log("owner_signup's mode, kept across the round trip");
const M = await import("@/lib/oauthMode");
const NOW = 1_800_000_000_000;
const stored = (mode: unknown, at: unknown) => JSON.stringify({ mode, provider: "apple", at });
await check("a fresh signin or signup comes back as stored", () => {
  assert.equal(M.parseOAuthMode(stored("signin", NOW - 1000), NOW), "signin");
  assert.equal(M.parseOAuthMode(stored("signup", NOW - 29 * 60_000), NOW), "signup");
});
await check("older than 30 minutes, from the future, or malformed: nothing", () => {
  assert.equal(M.parseOAuthMode(stored("signup", NOW - 31 * 60_000), NOW), null);
  assert.equal(M.parseOAuthMode(stored("signup", NOW + 60_000), NOW), null);
  assert.equal(M.parseOAuthMode(stored("login", NOW), NOW), null);
  assert.equal(M.parseOAuthMode(stored("signup", "yesterday"), NOW), null);
  assert.equal(M.parseOAuthMode("not json", NOW), null);
  assert.equal(M.parseOAuthMode(null, NOW), null);
});
await check("the 30 minutes match applyOAuthAttribution's fresh sign-up window", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync("src/lib/attribution.ts", "utf8");
  assert.ok(src.includes("const FRESH_SIGNUP_WINDOW_MS = 30 * 60 * 1000"), "attribution's window changed: change OAUTH_MODE_MAX_AGE_MS too");
  assert.equal(M.OAUTH_MODE_MAX_AGE_MS, 30 * 60 * 1000);
  assert.ok(/const mode = takeOAuthMode\(\);[\s\S]{0,400}track\("owner_signup"/.test(src), "owner_signup reads the mode");
  assert.ok(readFileSync("src/lib/nativeOAuth.ts", "utf8").includes("rememberOAuthMode(a.mode, provider)"), "sign-in remembers the mode");
});

// Sign in with Apple, two requests at once (backlog 2.12). The fix is in the
// plugin's Swift (patches/@capgo+capacitor-social-login+<version>.patch), which
// can't run here (Linux, no Xcode), so these read the patched source that
// patch-package leaves in node_modules: each login() keeps its own handler, and
// each Apple callback settles only the call that started its controller, once.
await check("Apple sign-in: the patch is keyed to the installed plugin version", async () => {
  const { readFileSync, readdirSync } = await import("node:fs");
  const version = JSON.parse(readFileSync("node_modules/@capgo/capacitor-social-login/package.json", "utf8")).version;
  // One patch, or a numbered sequence (+001+…, +002+…) applied in order.
  const patches = readdirSync("patches").filter((f) => f.startsWith("@capgo+capacitor-social-login+"));
  assert.ok(patches.length > 0, "the Apple fix patch is missing");
  const keyed = new RegExp(`^@capgo\\+capacitor-social-login\\+${version.replace(/\./g, "\\.")}(\\+\\d{3}\\+[\\w-]+)?\\.patch$`);
  for (const p of patches) assert.ok(keyed.test(p), `${p}: carry the Apple fix over to plugin ${version} (CLAUDE.md, iOS native shell)`);
});

await check("Apple sign-in: one handler per request, settled once by its own controller", async () => {
  const { readFileSync } = await import("node:fs");
  const swift = readFileSync("node_modules/@capgo/capacitor-social-login/ios/Sources/SocialLoginPlugin/AppleProvider.swift", "utf8");
  assert.ok(swift.includes("private var pendingRequests: [ObjectIdentifier: PendingAppleRequest]"), "patch not applied: run npx patch-package");
  assert.ok(!/var completion: \(\(Result<AppleProviderResponse/.test(swift), "no shared completion property");
  assert.ok(!/\bcompletion\?\(/.test(swift), "nothing settles through a shared completion");

  const login = swift.slice(swift.indexOf("func login(payload"), swift.indexOf("func logout("));
  const register = login.indexOf("self.pendingRequests[ObjectIdentifier(authorizationController)] = PendingAppleRequest(controller: authorizationController, completion: completion)");
  assert.ok(register > 0, "login() registers its own completion under its controller");
  assert.ok(register < login.indexOf("authorizationController.performRequests()"), "registered before the sheet opens");
  assert.ok(login.includes("pendingRequests.removeValue(forKey: ObjectIdentifier(controller))?.completion"), "taking a handler removes it, so it runs once");

  const success = swift.slice(swift.indexOf("didCompleteWithAuthorization"), swift.indexOf("func sendRequest("));
  assert.ok(/didCompleteWithAuthorization authorization: ASAuthorization\) \{\s*guard let completion = takeCompletion\(for: controller\) else \{ return \}/.test(success), "success settles only its own request, and ignores one it no longer tracks");
  assert.ok(success.includes("completion(.failure(AppleProviderError.unknownError))"), "a credential that isn't an Apple ID still settles the call");
  assert.ok(/didCompleteWithError error: Error\) \{\s*takeCompletion\(for: controller\)\?\(\.failure\(error\)\)/.test(swift), "an error (including the cancelled first sheet) settles only its own request");
});

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
