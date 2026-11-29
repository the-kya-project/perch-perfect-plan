/**
 * Resized photos keep the whole image.
 *
 *   npm run test:image-transform
 *
 * Pins src/lib/imageTransform.ts and that nothing in src/ asks Supabase for a
 * width-only resize. A width-only request came back as a strip of the photo
 * (803×1280 at width 160 → 160×1280), which drew bird avatars as a patch of
 * feathers or a flat block of colour (Nov 29, 2026).
 *
 * Plain asserts, since the repo carries no test runner. Exits non-zero on
 * any failure.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { TRANSFORM_MAX_EDGE, wholeImageAtWidth } from "@/lib/imageTransform";

function check(name: string, fn: () => void) {
  try { fn(); console.log(`ok  ${name}`); } catch (e) { console.error(`FAIL ${name}\n`, e); process.exitCode = 1; }
}

check("contain inside a box as tall as Supabase allows", () => {
  assert.deepEqual(wholeImageAtWidth(160, 60), { width: 160, height: TRANSFORM_MAX_EDGE, resize: "contain", quality: 60 });
  assert.equal(TRANSFORM_MAX_EDGE, 2500);
});

check("width is a whole number within Supabase's limits", () => {
  assert.equal(wholeImageAtWidth(120.6, 70).width, 121);
  assert.equal(wholeImageAtWidth(0, 70).width, 1);
  assert.equal(wholeImageAtWidth(9000, 70).width, TRANSFORM_MAX_EDGE);
});

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
  });
}

check("no width-only Supabase resize anywhere in src/", () => {
  const offenders: string[] = [];
  for (const f of files("src")) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/transform:\s*\{([^}]*)\}/g)) {
      const body = m[1];
      if (/\bwidth\b/.test(body) && !/\bheight\b/.test(body)) offenders.push(`${f}: transform: {${body.trim()}}`);
    }
  }
  assert.deepEqual(offenders, [], "use wholeImageAtWidth(width, quality) instead");
});
