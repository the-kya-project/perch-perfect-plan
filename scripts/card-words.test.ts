/**
 * The share card's own words (share card customization, PR 4): the pure rules.
 *
 *   npm run test:card-words
 *
 * Pins src/lib/cardWords.ts: at most 60 characters (an emoji counts as one and
 * is never cut in half), no line breaks, and an empty or untouched field shows
 * the card's own title. How a long title wraps on the card (wrapTitle in
 * journeyCard.ts) needs a canvas: e2e/flock.shell.ts covers it.
 *
 * Plain asserts, since the repo carries no test runner. Exits non-zero on failure.
 */
import assert from "node:assert/strict";
import { TITLE_MAX, cardTitle, limitTitle, titleLength } from "@/lib/cardWords";

let passed = 0;
function check(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { console.error(`  FAIL ${name}`); console.error(e); process.exitCode = 1; }
}

check("the limit is 60 characters", () => {
  assert.equal(TITLE_MAX, 60);
  assert.equal(titleLength(limitTitle("a".repeat(80))), 60);
  assert.equal(limitTitle("Echo finally stepped up for Dad!"), "Echo finally stepped up for Dad!");
});
check("an emoji counts as one and is never cut in half", () => {
  assert.equal(titleLength("Echo 🦜"), 6);
  const cut = limitTitle("a".repeat(59) + "🦜🦜");
  assert.equal(cut, "a".repeat(59) + "🦜");
});
check("line breaks become spaces; control characters go", () => {
  assert.equal(limitTitle("Step\nup\tday"), "Step up day");
  assert.equal(limitTitle("Hi\u0007 there"), "Hi there");
});
check("spaces stay as typed in the field", () => {
  assert.equal(limitTitle("Echo "), "Echo ");
});
check("untouched, empty or only spaces: the card's own title", () => {
  assert.equal(cardTitle(null, "A big moment for Echo!"), "A big moment for Echo!");
  assert.equal(cardTitle("", "A big moment for Echo!"), "A big moment for Echo!");
  assert.equal(cardTitle("   ", "A big moment for Echo!"), "A big moment for Echo!");
});
check("the member's title, tidied", () => {
  assert.equal(cardTitle("  Echo   stepped up!  ", "x"), "Echo stepped up!");
  assert.equal(titleLength(cardTitle("b".repeat(70), "x")), 60);
});

console.log(`\n${passed} passed`);
