/**
 * The ways into the Flock from outside (src/lib/entrance.ts): which places are
 * kept through signing in, which address the confirmation email uses, and codes
 * never in a query string, a log or analytics.
 *
 *   npm run test:entrance
 */
import assert from "node:assert/strict";
import { accountCode, arrivalFor, cleanEntranceCode, codeFromLink, emailPlace, entrancePath, inviteLink, isGiftShaped, placeInside } from "@/lib/entrance";
import { appVerifyUrl } from "@/lib/authEmailHook.server";
import { isUniversalLinkPath } from "@/lib/appLinks";
import { sanitizeAnalyticsProperties } from "@/lib/urlScrub";

let passed = 0;
function check(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ok   ${name}`); } catch (e) {
    console.log(`  FAIL ${name}\n       ${e instanceof Error ? e.message : String(e)}`);
    process.exitCode = 1;
  }
}
const APP = "https://app.thekyaproject.com";

check("only our own invite, gift, founding and Flock pages are kept", () => {
  for (const p of ["/join", "/join?go=1", "/redeem?go=1", "/founding?src=email&claim=1", "/flock", "/flock/join?source=website"]) assert.equal(entrancePath(p), p);
  for (const p of ["https://example.com/join", "//example.com/join", "/\\example.com/join", "/\t/example.com", "/dashboard", "/joiner", "/flock/../admin/codes", "/invite/tok", "javascript:alert(1)", "", null]) assert.equal(entrancePath(p), null, String(p));
});
check("a code never rides in a place", () => {
  assert.equal(entrancePath("/redeem?code=KYA-TEST-CODE&go=1"), "/redeem?go=1");
  assert.equal(entrancePath("/join?go=1#MADEUP1"), "/join?go=1");
});
check("which account screen", () => {
  assert.deepEqual(["/join?go=1", "/redeem?go=1", "/founding?claim=1", "/flock", "/dashboard"].map(arrivalFor), ["invite", "gift", "founding", null, null]);
});
check("the confirmation email opens the website for these, and the app as before for everyone else", () => {
  const to = APP + emailPlace("/welcome", "/join?go=1");
  assert.equal(placeInside("/welcome?next=%2Fjoin%3Fgo%3D1"), "/join?go=1");
  const link = new URL(appVerifyUrl("h", "signup", to));
  assert.equal(link.pathname, "/confirm");
  assert.equal(link.searchParams.get("next"), "/welcome?next=%2Fjoin%3Fgo%3D1");
  assert.equal(isUniversalLinkPath("/confirm"), false);
  for (const p of ["/join", "/redeem", "/founding", "/flock/join"]) assert.equal(isUniversalLinkPath(p), false, p);
  assert.equal(new URL(appVerifyUrl("h", "signup", APP + emailPlace("/welcome", null))).pathname, "/verify");
  assert.equal(new URL(appVerifyUrl("h", "recovery", APP + emailPlace("/reset-password", "/redeem?go=1"))).pathname, "/confirm");
  assert.equal(new URL(appVerifyUrl("h", "signup", `${APP}/welcome?next=https%3A%2F%2Fexample.com`)).pathname, "/verify");
});
check("codes: from a link, tidied, and gift codes told apart", () => {
  assert.equal(codeFromLink("#made%20up1"), "MADEUP1");
  assert.equal(codeFromLink("#access_token=abc"), null);
  assert.equal(codeFromLink(""), null);
  assert.equal(new URL(inviteLink("MADEUP1")).search, "");
  assert.equal(cleanEntranceCode("<script>"), null);
  assert.ok(isGiftShaped("KYA-TEST-CODE") && !isGiftShaped("MADEUP1"));
  assert.equal(accountCode("invite", { user_metadata: { flock_invite: "madeup1" } }), "MADEUP1");
  assert.equal(accountCode("gift", { user_metadata: { flock_invite: "madeup1" } }), null);
});
check("analytics never see a code", () => {
  const out = JSON.stringify(sanitizeAnalyticsProperties({ $current_url: `${APP}/join#MADEUP1`, a: `see ${APP}/redeem#KYA-TEST-CODE now`, b: "/auth?redirect=%2Fjoin%23MADEUP1", c: `${APP}/redeem?code=KYA-TEST-CODE` }));
  assert.ok(!out.includes("MADEUP1") && !out.includes("KYA-TEST-CODE"), out);
});
console.log(`\n${passed} passed`);
