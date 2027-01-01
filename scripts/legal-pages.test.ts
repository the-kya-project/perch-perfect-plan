/**
 * The terms and the privacy policy: every word of the two text files reaches
 * the page, the screens that need them link to both, and who the one-time
 * notice is for.
 *
 *   npm run test:legal-pages
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { UNSUB_COLUMN, unsubSigValid, unsubUrl } from "@/lib/unsubscribe";
import { hadAccountBefore, LEGAL_LIVE_DAY, legalDay, parseLegal, type LegalBlock } from "@/lib/legalText";

let passed = 0;
function check(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ok   ${name}`); } catch (e) {
    console.log(`  FAIL ${name}\n       ${e instanceof Error ? e.message : String(e)}`);
    process.exitCode = 1;
  }
}
const read = (p: string) => readFileSync(p, "utf8");
const terms = read("src/legal/terms.md");
const privacy = read("src/legal/privacy.md");
const words = (b: LegalBlock): string =>
  b.kind === "heading" ? b.text
    : b.kind === "paragraph" ? b.content.map((c) => c.text).join("")
    : b.kind === "list" ? b.items.map((i) => i.map((c) => c.text).join("")).join(" ")
    : [...b.columns, ...b.rows.flat()].join(" ");
const plain = (s: string) => s.replace(/\]\(https:[^)]*\)|\*\*|^### |^- |^\| ?-{3}.*$|[|[]/gm, " ").replace(/\s+/g, "");

check("every word is drawn, and no markup is", () => {
  for (const text of [terms, privacy]) {
    const shown = parseLegal(text).map(words).join(" ");
    assert.equal(shown.replace(/\s+/g, ""), plain(text));
    assert.doesNotMatch(shown, /\*\*|\]\(|^#|\[/);
  }
});
check("tables have every cell, and headings can be linked to", () => {
  const all = [terms, privacy].map(parseLegal);
  const tables = all.flat().filter((b) => b.kind === "table");
  assert.deepEqual(tables.map((b) => b.kind === "table" && [b.columns.length, b.rows.length]), [[3, 2], [3, 13]]);
  for (const b of tables) if (b.kind === "table") for (const r of b.rows) assert.ok(r.length === b.columns.length && r.every(Boolean), r[0]);
  for (const page of all) {
    const ids = page.flatMap((b) => (b.kind === "heading" ? [b.id] : []));
    assert.equal(new Set(ids).size, ids.length);
  }
});
check("no placeholder, and nothing about waiting 7 days for the new text", () => {
  assert.doesNotMatch(terms + privacy, /\[the date|TODO|DECISION NEEDED|7 days (before|after|from)/i);
  assert.match(LEGAL_LIVE_DAY, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(legalDay("2027-01-02"), "January 2, 2027");
});
check("the notice is for accounts that existed by the end of that day, Eastern time", () => {
  assert.equal(hadAccountBefore("2026-06-01T00:00:00Z", "2027-01-02"), true);
  assert.equal(hadAccountBefore("2027-01-03T04:59:00Z", "2027-01-02"), true);
  assert.equal(hadAccountBefore("2027-01-03T05:00:00Z", "2027-01-02"), false);
  assert.equal(hadAccountBefore(undefined), false);
});
check("sign-up, join, checkout and gift screens lead to both pages", () => {
  const footer = read("src/components/frontDoor.tsx");
  for (const p of ["/terms", "/privacy"]) assert.ok(footer.includes(`href="${p}"`), `footer ${p}`);
  for (const f of ["gift.index", "gift.thanks", "redeem", "founding", "join"]) assert.match(read(`src/routes/${f}.tsx`), /<LegalLinks \/>/, f);
  for (const f of ["src/routes/auth.tsx", "src/routes/_authenticated/flock.join.tsx", "src/components/checkout/CheckoutForm.tsx", "src/components/flock/JoinConfirm.tsx", "src/components/flock/MembershipCards.tsx", "src/components/flock/AppleJoin.tsx", "src/components/LegalNotice.tsx"]) {
    const s = read(f);
    for (const p of ["/terms", "/privacy"]) assert.ok(s.includes(`"${p}"`), `${f} ${p}`);
  }
});
check("the getting-started emails and The Flock Report: named in the policy, each with a working unsubscribe link", () => {
  const privacy = readFileSync("src/legal/privacy.md", "utf8");
  assert.ok(privacy.includes("We send promotional emails only if you opt in, for example when you sign up. When you create an account, we also send a short series to help you get started, and The Flock Report, our monthly letter about your birds and the app."));
  assert.ok(privacy.includes("reviewing reports, the getting-started emails, and The Flock Report."));
  process.env.CARE_PLAN_REMINDER_SECRET ||= "test";
  const id = "00000000-0000-4000-8000-000000000001";
  for (const [category, column, files] of [
    ["monthly", "notify_monthly_letter", ["src/routes/api/public/hooks/monthly-letter.ts"]],
    ["onboarding", "notify_onboarding", ["src/routes/api/public/hooks/onboarding-emails.ts", "src/lib/onboardingWelcome.server.ts"]],
  ] as const) {
    const sig = unsubUrl("https://example.com", id, category).split("/").pop()!;
    assert.ok(unsubSigValid(id, category, sig) && !unsubSigValid(id, category === "monthly" ? "onboarding" : "monthly", sig));
    assert.equal(UNSUB_COLUMN[category], column);
    for (const f of files) {
      const code = readFileSync(f, "utf8");
      assert.match(code, new RegExp(`unsubUrl\\(\\w+, [\\w.]+, "${category}"\\)`), `${f}: the link in the email`);
      assert.match(code, new RegExp(`unsubHeaders\\(\\w+, [\\w.]+, "${category}"\\)`), `${f}: the mail app's own button`);
    }
  }
});
check("the lines approved on Jan 1, 2027, and none of the older ones left on either page", () => {
  const removed = "We keep removed posts and comments, and closed reports, for 180 days, then delete them. We don’t delete removed journey updates or skills. A removed update stays visible only to your bird’s household.";
  assert.ok(terms.includes(removed) && privacy.includes(removed));
  for (const line of [
    "Before other members can see a Flock photo, we remove its location and camera details.",
    "| A coded account ID, the screens you use and what you do there, your birds’ species, your chapter and membership type, your device type, your approximate location, and error reports |",
    "what’s in the emails we send (such as bird names, weights, health check alerts, and gift messages), the names and email addresses of people you invite or send a gift to, and which emails you open and tap |",
    "**Gift records** stay with us and Stripe, and **membership payment records** stay with Stripe",
    "payment and gift records for at least 7 years",
    "When we change this policy in a way that matters, we’ll tell you in the app or by email before it applies",
  ]) assert.ok(privacy.includes(line), line);
  assert.doesNotMatch(terms + privacy, /removed content and closed reports|content a reviewer removes|leaves your device|gift records for 7 years|Payment and gift records\*\* stay/);
});
check("no page says every email has an unsubscribe link", () => {
  for (const f of ["src/locales/en.jsonc", "src/legal/privacy.md"]) assert.doesNotMatch(read(f), /unsubscribe link in any of our emails|every email[^.]*unsubscribe/i, f);
  assert.doesNotMatch(read("src/locales/nl.jsonc"), /De afmeldlink in (al )?onze e-mails/i);
});

console.log(`\n${passed} passed`);
