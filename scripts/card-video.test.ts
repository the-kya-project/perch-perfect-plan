/**
 * The share card as a video (share card customization, PR 3): the pure rules.
 *
 *   npm run test:card-video
 *
 * Pins src/lib/cardVideo.ts: at most 30 seconds from "Start at" (clamped so a
 * long clip still gives a full 30); the size ladder (largest first, even
 * numbers, the card's shape); Baseline H.264 first; bitrates; and .mp4 names.
 * Making the video itself needs a browser: e2e/flock.shell.ts "@video" runs it
 * in WebKit with a real MP4.
 *
 * Plain asserts, since the repo carries no test runner. Exits non-zero on failure.
 */
import assert from "node:assert/strict";
import { AVC_CODECS, CardVideoError, MAX_SECONDS, SIZE_LADDER, bitrateFor, clipWindow, clockTime, retryReadingClip } from "@/lib/cardVideo";
import { CARD_SIZES, cardFileName } from "@/lib/journeyCard";

let passed = 0;
function check(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { console.error(`  FAIL ${name}`); console.error(e); process.exitCode = 1; }
}

check("a short clip is used whole", () => {
  assert.deepEqual(clipWindow(12), { start: 0, end: 12 });
  assert.deepEqual(clipWindow(12, 5), { start: 0, end: 12 });
});
check("a long clip gives 30 seconds from Start at, clamped to the end", () => {
  assert.equal(MAX_SECONDS, 30);
  assert.deepEqual(clipWindow(95, 10), { start: 10, end: 40 });
  assert.deepEqual(clipWindow(95, 80), { start: 65, end: 95 });
  assert.deepEqual(clipWindow(95, -4), { start: 0, end: 30 });
});
check("odd input doesn't break it", () => {
  assert.deepEqual(clipWindow(NaN, 3), { start: 0, end: 0 });
  assert.deepEqual(clipWindow(40, NaN), { start: 0, end: 30 });
});
check("Start at reads as minutes:seconds", () => {
  assert.equal(clockTime(0), "0:00");
  assert.equal(clockTime(4.9), "0:04");
  assert.equal(clockTime(83), "1:23");
});
check("sizes: largest first, even numbers, the card's shape", () => {
  for (const size of ["post", "story"] as const) {
    const ladder = SIZE_LADDER[size];
    assert.deepEqual(ladder[0], [CARD_SIZES[size].w, CARD_SIZES[size].h]);
    for (let i = 0; i < ladder.length; i++) {
      const [w, h] = ladder[i];
      assert.equal(w % 2, 0); assert.equal(h % 2, 0);
      assert.ok(Math.abs(w / h - CARD_SIZES[size].w / CARD_SIZES[size].h) < 0.005, `${size} ${w}x${h} keeps the shape`);
      if (i) assert.ok(w < ladder[i - 1][0]);
    }
  }
});
check("a dropped read is tried twice more; a clip the phone can't read isn't", () => {
  assert.equal(retryReadingClip(0, new TypeError("Failed to fetch")), true);
  assert.equal(retryReadingClip(1, new TypeError("Failed to fetch")), true);
  assert.equal(retryReadingClip(2, new TypeError("Failed to fetch")), false);
  assert.equal(retryReadingClip(0, new CardVideoError("unreadable")), false);
});
check("Baseline H.264 is tried first", () => {
  assert.ok(AVC_CODECS[0].startsWith("avc1.42"));
});
check("bitrate: ~6 Mbps for a 1080x1920 story, less for smaller sizes", () => {
  assert.equal(bitrateFor(1080, 1920), 6_000_000);
  assert.ok(bitrateFor(720, 1280) < bitrateFor(1080, 1350));
});
check("video files end in .mp4", () => {
  assert.equal(cardFileName(["Echo", "Step up"], "story", "mp4"), "echo-step-up-story.mp4");
  assert.equal(cardFileName(["Echo", "Step up"], "post"), "echo-step-up-post.png");
});

console.log(`\n${passed} passed`);
