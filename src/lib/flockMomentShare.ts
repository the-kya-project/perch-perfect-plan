// "Also share with the community" on the care app's Add a milestone sheet
// (backlog CR10; spec docs/specs/community-navigation-redesign.md §8).
//
// After a new custom moment saves, an owner who can use the Flock may post it
// to Flock talk: the moment's title as the post's title, "[Bird]'s [title]" as
// its text, the moment's photo copied into flock-posts (shareMomentToFlock,
// flockMomentShare.functions.ts) and the bird attached. Offered only while
// flock_enabled() is true, to a member or admin, for a bird they own and show
// in the Flock; never when editing, and never for the yearly anchors.
//
// Pure and dependency-free, so scripts/flock-shell.test.ts can run it. The
// moments page never imports this file: only the lazy-loaded switch does.

import { possessive } from "./journeys";

/** The space a shared moment posts to: Flock talk (slug `learn`). */
export const MOMENT_SHARE_SPACE = "learn" as const;

/** Whether the sheet shows the switch. `access` is flock_my_access(); it's
 *  asked for only after the gate says yes. */
export function offersMomentShare(p: {
  gateOn: boolean | undefined;
  access: { is_admin: boolean; member_now: boolean } | null | undefined;
  editing: boolean;
  birdId: string;
  ownBirdIds: Iterable<string>;
  shown: ReadonlyMap<string, boolean> | null | undefined;
}): boolean {
  if (p.gateOn !== true || p.editing || !p.access) return false;
  if (!p.access.is_admin && !p.access.member_now) return false;
  if (p.shown?.get(p.birdId) !== true) return false;
  for (const id of p.ownBirdIds) if (id === p.birdId) return true;
  return false;
}

/** The post's text: "Echo's First flight" ("Max' Eerste vlucht" in Dutch). */
export function momentShareBody(birdName: string, title: string, lang = "en"): string {
  return `${possessive(birdName, lang)} ${title.replace(/\s+/g, " ").trim()}`;
}

/** A JPEG with its metadata segments (APP1–APP15: EXIF, GPS, XMP, ICC; and
 *  comments) left out, so a copied photo carries no location. APP0 (JFIF) and
 *  everything from the start of the image data on are kept byte for byte.
 *  Returns null for anything that isn't a well-formed JPEG. */
export function stripJpegMetadata(bytes: Uint8Array): Uint8Array | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const keep: Uint8Array[] = [bytes.subarray(0, 2)];
  let i = 2;
  while (i + 3 < bytes.length) {
    if (bytes[i] !== 0xff) return null;
    const marker = bytes[i + 1];
    if (marker === 0xff) { i++; continue; }
    // Start of scan: the rest is image data (and later markers inside it).
    if (marker === 0xda) { keep.push(bytes.subarray(i)); return concat(keep); }
    if (marker === 0xd9) { keep.push(bytes.subarray(i, i + 2)); return concat(keep); }
    const len = (bytes[i + 2] << 8) | bytes[i + 3];
    if (len < 2 || i + 2 + len > bytes.length) return null;
    const metadata = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!metadata) keep.push(bytes.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  return null;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
