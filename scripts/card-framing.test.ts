/**
 * Framing the share card's picture (share card customization, PR 2).
 *
 *   npm run test:card-framing
 *
 * Pins src/lib/cardFraming.ts: with no framing chosen the card crops exactly
 * as before; at any zoom and position the picture still covers the whole
 * frame (no gaps); a drag moves the picture with the finger and stops at the
 * edges; zoom stays between 1× and 4×.
 *
 * Plain asserts, since the repo carries no test runner. Exits non-zero on failure.
 */
import assert from "node:assert/strict";
import { DEFAULT_FRAMING, MAX_ZOOM, MIN_ZOOM, clampFraming, dragFraming, isDefaultFraming, placePicture, setZoom, zoomFraming, type Box } from "@/lib/cardFraming";

let passed = 0;
function check(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { console.error(`  FAIL ${name}`); console.error(e); process.exitCode = 1; }
}

const frame: Box = { x: 62, y: 62, w: 956, h: 900 };
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const covers = (p: Box, f: Box) => p.x <= f.x + 1e-6 && p.y <= f.y + 1e-6 && p.x + p.w >= f.x + f.w - 1e-6 && p.y + p.h >= f.y + f.h - 1e-6;

/** The crop cards used before framing existed (journeyCard.ts drawPhoto, Nov 2026). */
function oldCrop(imgW: number, imgH: number, r: Box): Box {
  const scale = Math.max(r.w / imgW, r.h / imgH);
  const w = imgW * scale, h = imgH * scale;
  const y = h > r.h ? r.y - (h - r.h) * 0.35 : r.y + (r.h - h) / 2;
  return { x: r.x + (r.w - w) / 2, y, w, h };
}

check("no framing chosen: exactly the old crop, for tall, wide and square pictures", () => {
  for (const [w, h] of [[1080, 1920], [1920, 1080], [1000, 1000], [3024, 4032]]) {
    const a = placePicture(w, h, frame), b = oldCrop(w, h, frame);
    for (const k of ["x", "y", "w", "h"] as const) assert.ok(near(a[k], b[k]), `${w}x${h} ${k}: ${a[k]} vs ${b[k]}`);
  }
});
check("the picture always covers the frame, at every zoom and position", () => {
  for (const [w, h] of [[1080, 1920], [1920, 1080], [500, 500]]) {
    for (const zoom of [1, 1.5, 2.7, 4]) for (const x of [-1, -0.4, 0, 1]) for (const y of [-1, 0.3, 1]) {
      assert.ok(covers(placePicture(w, h, frame, { zoom, x, y }), frame), `${w}x${h} z${zoom} ${x},${y}`);
    }
  }
});
check("the edges: x=-1 shows the left edge, x=1 the right; y=-1 the top, y=1 the bottom", () => {
  const p1 = placePicture(1920, 1080, frame, { zoom: 2, x: -1, y: -1 });
  assert.ok(near(p1.x, frame.x) && near(p1.y, frame.y));
  const p2 = placePicture(1920, 1080, frame, { zoom: 2, x: 1, y: 1 });
  assert.ok(near(p2.x + p2.w, frame.x + frame.w) && near(p2.y + p2.h, frame.y + frame.h));
});
check("a drag moves the picture with the finger", () => {
  const start = { zoom: 2, x: 0, y: 0 };
  const before = placePicture(1080, 1080, frame, start);
  const after = placePicture(1080, 1080, frame, dragFraming(start, 50, -30, 1080, 1080, frame));
  assert.ok(near(after.x - before.x, 50), `x moved ${after.x - before.x}`);
  assert.ok(near(after.y - before.y, -30), `y moved ${after.y - before.y}`);
});
check("a drag stops at the edge, and an axis with nothing beyond the frame doesn't move", () => {
  const far = dragFraming({ zoom: 1.2, x: 0, y: 0 }, 5000, 5000, 1080, 1080, frame);
  assert.equal(far.x, -1);
  assert.equal(far.y, -1);
  // A wide picture at zoom 1 fills the height exactly: up and down do nothing.
  const wide = dragFraming({ zoom: 1, x: 0, y: 0.2 }, 0, 80, 4000, 900, frame);
  assert.equal(wide.y, 0.2);
});
check("zoom stays between 1x and 4x; NaN goes back to the default", () => {
  assert.equal(zoomFraming(DEFAULT_FRAMING, 10).zoom, MAX_ZOOM);
  assert.equal(zoomFraming(DEFAULT_FRAMING, 0.1).zoom, MIN_ZOOM);
  assert.equal(setZoom(DEFAULT_FRAMING, 2.5).zoom, 2.5);
  assert.deepEqual(clampFraming({ zoom: NaN, x: NaN, y: 9 }), { zoom: 1, x: 0, y: 1 });
});
check("isDefaultFraming", () => {
  assert.ok(isDefaultFraming(DEFAULT_FRAMING));
  assert.ok(!isDefaultFraming({ ...DEFAULT_FRAMING, zoom: 1.01 }));
});

console.log(`\n${passed} passed`);
