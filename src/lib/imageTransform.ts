// Supabase image-transform options for "this image, about this wide, whole".
//
// Never send `width` on its own. Supabase maps a width-only request to
// imgproxy's `fill` with no height, and production answers it by keeping the
// ORIGINAL height and cropping the width: an 803×1280 bird photo asked for at
// width 160 came back 160×1280, a thin vertical strip through the middle of
// the photo. In a small circle that strip, cropped again by object-fit: cover,
// is a patch of feathers or a flat block of colour (Nov 29, 2026). Large widths
// hid it (800 of 803 is nearly everything), which is why heroes looked fine and
// avatars didn't.
//
// `contain` inside a box `width` wide and as tall as Supabase allows keeps the
// whole image at its own shape, `width` pixels wide (never enlarged), so the
// display can crop it with object-fit / object-position as it likes. Measured:
// width 160 → 160×255, width 800 → 800×1275 for that photo.

/** Supabase's largest allowed width or height. */
export const TRANSFORM_MAX_EDGE = 2500;

export type WholeImageTransform = { width: number; height: number; resize: "contain"; quality: number };

export function wholeImageAtWidth(width: number, quality: number): WholeImageTransform {
  const w = Math.max(1, Math.min(TRANSFORM_MAX_EDGE, Math.round(width)));
  return { width: w, height: TRANSFORM_MAX_EDGE, resize: "contain", quality };
}
