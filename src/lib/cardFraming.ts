// Framing the share card's picture (share card customization, PR 2): how far
// it's zoomed and which part shows in the card's photo frame. Pure, so
// scripts/card-framing.test.ts pins it; journeyCard.ts draws with it and the
// Adjust framing screen moves it.
//
// zoom: 1 = the picture just covers the frame (as before), up to MAX_ZOOM.
// x, y: where the frame sits over the part of the picture that doesn't fit,
// from -1 (left or top edge) to 1 (right or bottom edge); 0 is the middle.

export type Framing = { zoom: number; x: number; y: number };

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

/** Exactly how cards were cropped before framing existed: centred across,
 *  and 35% of the way down a tall picture's overflow (keeps more of the top,
 *  where a bird's head usually is). */
export const DEFAULT_FRAMING: Framing = { zoom: 1, x: 0, y: -0.3 };

export type Box = { x: number; y: number; w: number; h: number };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Keep a framing inside its limits (and turn NaN into the default). */
export function clampFraming(f: Framing): Framing {
  return {
    zoom: Number.isFinite(f.zoom) ? clamp(f.zoom, MIN_ZOOM, MAX_ZOOM) : DEFAULT_FRAMING.zoom,
    x: Number.isFinite(f.x) ? clamp(f.x, -1, 1) : DEFAULT_FRAMING.x,
    y: Number.isFinite(f.y) ? clamp(f.y, -1, 1) : DEFAULT_FRAMING.y,
  };
}

/** Where to draw a picture of imgW×imgH so it fills `frame` with this framing.
 *  The result always covers the whole frame (no gaps at any zoom or position). */
export function placePicture(imgW: number, imgH: number, frame: Box, framing: Framing = DEFAULT_FRAMING): Box {
  const f = clampFraming(framing);
  const scale = Math.max(frame.w / imgW, frame.h / imgH) * f.zoom;
  const w = imgW * scale;
  const h = imgH * scale;
  return {
    x: frame.x - (w - frame.w) * (f.x + 1) / 2,
    y: frame.y - (h - frame.h) * (f.y + 1) / 2,
    w,
    h,
  };
}

/** Move the picture by a drag of (dx, dy) in the same units as `frame` (the
 *  picture follows the finger). An axis with nothing to show beyond the frame
 *  stays where it is. */
export function dragFraming(f: Framing, dx: number, dy: number, imgW: number, imgH: number, frame: Box): Framing {
  const placed = placePicture(imgW, imgH, frame, f);
  const overX = placed.w - frame.w;
  const overY = placed.h - frame.h;
  return clampFraming({
    zoom: f.zoom,
    x: overX > 0.5 ? f.x - (2 * dx) / overX : f.x,
    y: overY > 0.5 ? f.y - (2 * dy) / overY : f.y,
  });
}

/** Zoom by a factor (a pinch, or the slider as an absolute value via setZoom). */
export function zoomFraming(f: Framing, factor: number): Framing {
  return clampFraming({ ...f, zoom: f.zoom * factor });
}

export function setZoom(f: Framing, zoom: number): Framing {
  return clampFraming({ ...f, zoom });
}

export function isDefaultFraming(f: Framing): boolean {
  const d = DEFAULT_FRAMING;
  return Math.abs(f.zoom - d.zoom) < 1e-3 && Math.abs(f.x - d.x) < 1e-3 && Math.abs(f.y - d.y) < 1e-3;
}
