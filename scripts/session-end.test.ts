/**
 * The session ending on an open screen (src/lib/sessionEnd.ts, backlog 2.6).
 *
 *   npm run test:session-end
 *
 * Plain asserts, since the repo carries no test runner. Exits non-zero on
 * failure. The whole flow, from a dashboard with a dead login to sign-in and
 * back, is checked in a browser by e2e/session-end.spec.ts.
 */
import assert from "node:assert/strict";
import {
  ON_PURPOSE_MS,
  noteSignOutOnPurpose,
  sessionEndRedirect,
  signInHref,
  signOutWasOnPurpose,
  type SessionEndInput,
} from "@/lib/sessionEnd";

let passed = 0;
function check(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) {
    console.log(`  FAIL ${name}\n       ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
    process.exitCode = 1;
  }
}

const dead: SessionEndInput = { trigger: "signed_out", live: false, stored: false, onPurpose: false, here: "/dashboard" };

check("a session that's really gone goes to sign-in with the place kept", () => {
  assert.equal(sessionEndRedirect(dead), "/auth?mode=signin&redirect=%2Fdashboard");
  assert.equal(sessionEndRedirect({ ...dead, trigger: "check" }), "/auth?mode=signin&redirect=%2Fdashboard");
});
check("the query string and hash come along", () => {
  const here = "/birds/new?next=weight#top";
  assert.equal(sessionEndRedirect({ ...dead, here }), signInHref(here));
  assert.equal(new URLSearchParams(signInHref(here).split("?")[1]).get("redirect"), here);
});
check("a saved login that couldn't refresh (offline) is left alone", () => {
  assert.equal(sessionEndRedirect({ ...dead, stored: true }), null);
  assert.equal(sessionEndRedirect({ ...dead, trigger: "check", stored: true }), null);
});
check("a live session is left alone", () => {
  assert.equal(sessionEndRedirect({ ...dead, live: true }), null);
});
check("a sign-out the person asked for goes where its own screen sends it", () => {
  assert.equal(sessionEndRedirect({ ...dead, onPurpose: true }), null);
});
check("never from sign-in to sign-in", () => {
  assert.equal(sessionEndRedirect({ ...dead, here: "/auth?mode=signin" }), null);
});
check("an asked-for sign-out counts for ON_PURPOSE_MS, then stops", () => {
  const t = 1_000_000;
  assert.equal(signOutWasOnPurpose(t), false);
  noteSignOutOnPurpose(t);
  assert.equal(signOutWasOnPurpose(t + 1), true);
  assert.equal(signOutWasOnPurpose(t + ON_PURPOSE_MS - 1), true);
  assert.equal(signOutWasOnPurpose(t + ON_PURPOSE_MS), false);
});

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
