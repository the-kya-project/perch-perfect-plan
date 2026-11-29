import i18next from "i18next";
import { wrap } from "@/lib/momentCard";
import { DEFAULT_FRAMING, placePicture, type Framing } from "@/lib/cardFraming";

// Journey share cards (backlog 1.7): a big moment, a finished journey,
// or day one vs. now, drawn on a canvas as a PNG for Instagram or anywhere
// else. The Moments card's approach (momentCard.ts) in the Flock's colors:
// a forest card, the photo in a rounded frame, a lime eyebrow, a Newsreader
// title and the "Kya & Co. · thekyaproject.com" mark at the bottom.
//
// Photos are decoded to bitmaps and redrawn, and the card is a fresh PNG, so
// nothing from the original files (EXIF, GPS, camera details) reaches it.

export type CardSize = "post" | "story";
export const CARD_SIZES: Record<CardSize, { w: number; h: number }> = {
  post: { w: 1080, h: 1350 },
  story: { w: 1080, h: 1920 },
};
export const CARD_MARK = "Kya & Co. · thekyaproject.com";
/** "moment": a "This was a big moment" update (it replaced milestone cards in 1.20b). */
export type CardKind = "moment" | "finished" | "compare";

/** Who may make a card: only the bird's household (`is_mine`), never anyone
 *  else, so a "Just me" journey's card is only ever made inside it. Day one vs.
 *  now also needs both clips' pictures. */
export function canMakeJourneyCard(o: { kind: CardKind; isMine: boolean; comparePhotos?: number }): boolean {
  if (!o.isMine) return false;
  return o.kind !== "compare" || (o.comparePhotos ?? 0) >= 2;
}

/** "echo-step-up-post.png": the bird (when shown) and the journey, letters and digits only. */
export function cardFileName(parts: (string | null | undefined)[], size: CardSize, ext: "png" | "mp4" = "png"): string {
  const slug = parts.filter(Boolean).join(" ").normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return `${slug || "journey"}-${size}.${ext}`;
}

export type CardText = {
  eyebrow: string;
  title: string;
  /** "Nov 22" (big moment), "Finished Nov 22"; none for day one vs. now. */
  date?: string | null;
  /** The member's own name, only when they turned it on. */
  member?: string | null;
  /** Day one vs. now: the date under each photo. */
  photoDates?: [string, string];
};

// Sizes at 1080 wide: the mockup's 280-wide card times 3.86.
const P = 62;
const GAP = 34;
const EYEBROW = 40;
const TITLE = 84;
const TITLE_LH = 96;
const SMALL = 38;
const SMALL_LH = 48;
const RADIUS = 44;
// Room between the title and the date under it: enough that letters hanging
// below the title line (g, y, p) never touch the date.
const DATE_GAP = 24;

export type Rect = { x: number; y: number; w: number; h: number };
export type CardLayout = {
  photos: Rect[];
  eyebrowY: number;
  titleY: number;
  dateY: number | null;
  photoDatesY: number | null;
  memberY: number | null;
  markY: number;
};

/** Where everything goes, top to bottom (baselines for text). A single photo
 *  fills what the text leaves; day one vs. now puts the text first and two
 *  9:16-or-shorter photos side by side under it. Pure, so it's tested. */
export function layoutJourneyCard(o: { kind: CardKind; size: CardSize; titleLines: number; hasDate: boolean; hasMember: boolean }): CardLayout {
  const { w: W, h: H } = CARD_SIZES[o.size];
  const titleH = Math.max(1, o.titleLines) * TITLE_LH;
  const markY = H - P;
  const memberY = o.hasMember ? markY - SMALL_LH : null;
  const bottomTop = (memberY ?? markY) - SMALL; // top of the lowest text block
  if (o.kind === "compare") {
    const eyebrowY = P + EYEBROW;
    const titleY = eyebrowY + GAP + TITLE;
    const top = titleY + (titleH - TITLE_LH) + GAP + 18;
    const each = (W - P * 2 - GAP / 2) / 2;
    const room = bottomTop - GAP - SMALL_LH - GAP - top;
    const h = Math.max(200, Math.min(room, Math.round(each * 16 / 9)));
    return {
      photos: [{ x: P, y: top, w: each, h }, { x: P + each + GAP / 2, y: top, w: each, h }],
      eyebrowY, titleY, dateY: null, photoDatesY: top + h + SMALL_LH, memberY, markY,
    };
  }
  // One photo on top, then eyebrow, title and date, then the mark.
  const textH = EYEBROW + GAP + titleH + (o.hasDate ? SMALL_LH + DATE_GAP : 0);
  const photoH = bottomTop - GAP * 2 - textH - P;
  const eyebrowY = P + photoH + GAP + EYEBROW;
  const titleY = eyebrowY + GAP + TITLE;
  const dateY = o.hasDate ? titleY + (titleH - TITLE_LH) + SMALL_LH + DATE_GAP : null;
  return { photos: [{ x: P, y: P, w: W - P * 2, h: photoH }], eyebrowY, titleY, dateY, photoDatesY: null, memberY, markY };
}

const SANS = "'DM Sans', ui-sans-serif, system-ui, -apple-system, sans-serif";
const SERIF_FONT = "'Newsreader', Georgia, serif";
const FOREST = "#1a3d2e";
const LIME = "#cdeab0";

function roundedRect(ctx: CanvasRenderingContext2D, r: Rect, radius: number) {
  const rad = Math.min(radius, r.w / 2, r.h / 2);
  ctx.beginPath();
  ctx.moveTo(r.x + rad, r.y);
  ctx.arcTo(r.x + r.w, r.y, r.x + r.w, r.y + r.h, rad);
  ctx.arcTo(r.x + r.w, r.y + r.h, r.x, r.y + r.h, rad);
  ctx.arcTo(r.x, r.y + r.h, r.x, r.y, rad);
  ctx.arcTo(r.x, r.y, r.x + r.w, r.y, rad);
  ctx.closePath();
}

/** A photo filling its frame. With no framing chosen it's cropped as before
 *  (centred, tall ones keep a bit more of the top: DEFAULT_FRAMING); the
 *  Adjust framing screen can zoom and move it (cardFraming.ts). */
function drawPhoto(ctx: CanvasRenderingContext2D, img: ImageBitmap | null, r: Rect, framing: Framing = DEFAULT_FRAMING) {
  if (img) { drawCardPhoto(ctx, img, img.width, img.height, r, framing); return; }
  ctx.save();
  roundedRect(ctx, r, RADIUS);
  ctx.clip();
  {
    const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
    g.addColorStop(0, "#3b5d4c");
    g.addColorStop(1, "#12291f");
    ctx.fillStyle = g;
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }
  ctx.restore();
}

/** Draw any picture (a photo, or a video frame for the card's video export)
 *  into a photo frame: rounded corners, filled with this framing. */
export function drawCardPhoto(ctx: CanvasRenderingContext2D, src: CanvasImageSource, srcW: number, srcH: number, r: Rect, framing: Framing = DEFAULT_FRAMING) {
  ctx.save();
  roundedRect(ctx, r, RADIUS);
  ctx.clip();
  const placed = placePicture(srcW, srcH, r, framing);
  ctx.drawImage(src, placed.x, placed.y, placed.w, placed.h);
  ctx.restore();
}

/** Load a photo as a bitmap through fetch, so a signed cross-origin link
 *  doesn't taint the canvas. Null when there's none or it won't load. */
async function loadBitmap(url: string | null | undefined): Promise<ImageBitmap | null> {
  if (!url) return null;
  try {
    const resp = await fetch(url);
    if (!resp.ok) return null;
    return await createImageBitmap(await resp.blob());
  } catch { return null; }
}

function letterSpacing(ctx: CanvasRenderingContext2D, v: string) {
  try { (ctx as any).letterSpacing = v; } catch { /* not supported: fine */ }
}

/** Title lines on every card: a member's own title (PR 4) can be 60
 *  characters, which needs three lines at this size. */
const TITLE_LINES = 3;

/** The title in lines that fit: words wrap; a word too wide for a line on its
 *  own is broken by letters; and when the lines run out the last one ends in
 *  "…", so no words go missing without a sign. */
export function wrapTitle(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const fits = (s: string) => ctx.measureText(s).width <= maxWidth;
  const pieces: string[] = [];
  for (const word of text.split(" ").filter(Boolean)) {
    if (fits(word)) { pieces.push(word); continue; }
    let part = "";
    for (const ch of word) {
      if (part && !fits(part + ch)) { pieces.push(part); part = ch; } else part += ch;
    }
    if (part) pieces.push(part);
  }
  const lines = wrap(ctx, pieces.join(" "), maxWidth, Infinity);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last && !fits(`${last}…`)) last = [...last].slice(0, -1).join("").trimEnd();
  kept[maxLines - 1] = `${last}…`;
  return kept;
}

/** Where the card's photo frame(s) fall for this text, measured with the same
 *  fonts the card uses. The Adjust framing screen uses it for the frame's shape. */
export async function measureJourneyCard(o: { kind: CardKind; size: CardSize; text: CardText }): Promise<CardLayout> {
  const { w: W } = CARD_SIZES[o.size];
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) throw new Error("Canvas not available.");
  try { await document.fonts?.load(`700 ${TITLE}px Newsreader`); } catch { /* the fallbacks are fine */ }
  ctx.font = `700 ${TITLE}px ${SERIF_FONT}`;
  const titleLines = wrapTitle(ctx, o.text.title, W - P * 2, TITLE_LINES);
  return layoutJourneyCard({ kind: o.kind, size: o.size, titleLines: titleLines.length, hasDate: !!o.text.date, hasMember: !!o.text.member });
}

/** Render the card to a PNG. `photos`: one URL (milestone, finished) or two
 *  (day one vs. now, oldest first); a missing one shows the forest gradient.
 *  `framing` zooms and moves a single photo (day one vs. now ignores it). */
export async function renderJourneyCard(o: { kind: CardKind; size: CardSize; photos: (string | null | undefined)[]; text: CardText; framing?: Framing }): Promise<Blob> {
  const { canvas } = await drawJourneyCard(o);
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error(i18next.t("momentCardImage.renderFailed", "Couldn't render the card.")))), "image/png"),
  );
}

/** The card drawn on a canvas, with where its photo frames are. The video
 *  export draws it once (no photo) and puts each clip frame in the frame. */
export async function drawJourneyCard(o: { kind: CardKind; size: CardSize; photos: (string | null | undefined)[]; text: CardText; framing?: Framing }): Promise<{ canvas: HTMLCanvasElement; layout: CardLayout }> {
  const { w: W, h: H } = CARD_SIZES[o.size];
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not available.");
  try {
    await Promise.all([document.fonts?.load(`700 ${TITLE}px Newsreader`), document.fonts?.load(`700 ${EYEBROW}px 'DM Sans'`)]);
  } catch { /* the fallbacks are fine */ }

  ctx.fillStyle = FOREST;
  ctx.fillRect(0, 0, W, H);

  ctx.font = `700 ${TITLE}px ${SERIF_FONT}`;
  const titleLines = wrapTitle(ctx, o.text.title, W - P * 2, TITLE_LINES);
  const layout = layoutJourneyCard({ kind: o.kind, size: o.size, titleLines: titleLines.length, hasDate: !!o.text.date, hasMember: !!o.text.member });
  const bitmaps = await Promise.all(layout.photos.map((_, i) => loadBitmap(o.photos[i])));
  layout.photos.forEach((r, i) => drawPhoto(ctx, bitmaps[i], r, o.kind !== "compare" && i === 0 ? o.framing : undefined));

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = LIME;
  ctx.font = `700 ${EYEBROW}px ${SANS}`;
  letterSpacing(ctx, "3px");
  ctx.fillText(wrap(ctx, o.text.eyebrow.toUpperCase(), W - P * 2, 1)[0] ?? "", P, layout.eyebrowY);
  letterSpacing(ctx, "0px");

  ctx.fillStyle = "#ffffff";
  ctx.font = `700 ${TITLE}px ${SERIF_FONT}`;
  titleLines.forEach((line, i) => ctx.fillText(line, P, layout.titleY + i * TITLE_LH));

  ctx.fillStyle = LIME;
  ctx.font = `500 ${SMALL}px ${SANS}`;
  if (layout.dateY !== null && o.text.date) ctx.fillText(o.text.date, P, layout.dateY);
  if (layout.photoDatesY !== null && o.text.photoDates) {
    ctx.fillText(o.text.photoDates[0], layout.photos[0].x + 4, layout.photoDatesY);
    ctx.textAlign = "right";
    const r = layout.photos[1];
    ctx.fillText(o.text.photoDates[1], r.x + r.w - 4, layout.photoDatesY);
    ctx.textAlign = "left";
  }
  if (layout.memberY !== null && o.text.member) {
    ctx.fillStyle = "#ffffff";
    ctx.fillText(wrap(ctx, o.text.member, W - P * 2, 1)[0] ?? "", P, layout.memberY);
  }
  ctx.fillStyle = LIME;
  ctx.font = `400 ${SMALL}px ${SANS}`;
  ctx.fillText(CARD_MARK, P, layout.markY);
  return { canvas, layout };
}
