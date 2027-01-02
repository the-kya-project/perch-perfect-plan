// The copy of a bird's photo that other members see: no location or camera
// details (src/lib/photoClean.ts). The owner's own file in bird-photos is only
// ever read. Copies sit in the private flock-birds bucket at the SAME path as
// the original, so whatever deletes the original deletes the copy too
// (removeFlockCopies). public.flock_bird_photos remembers each bird's result, so
// a photo is cleaned once; a new photo has a new path and is cleaned again.
//   clean   → the copy may be shown
//   problem → it couldn't be cleaned: never shown, and its owner is told
//   null    → we couldn't tell just now: not shown this time, tried again later
import { cleanPhoto, type CleanPhoto } from "./photoClean";
import { wholeImageAtWidth } from "./imageTransform";

export const FLOCK_BIRDS_BUCKET = "flock-birds";
type Known = { source_path: string; problem: boolean; checked_at: string };
/** A photo that couldn't be cleaned gets another try after a day. */
const RETRY_MS = 24 * 60 * 60 * 1000;
export type BirdRow = { id: string; owner_id: string; photo_url: string | null };
export type SafePhoto = { state: "clean"; path: string } | { state: "clean"; inline: string } | { state: "problem" } | null;

async function download(sb: any, path: string, transform?: unknown): Promise<Uint8Array | null> {
  const { data, error } = await sb.storage.from("bird-photos").download(path, transform ? { transform } : undefined);
  return error || !data ? null : new Uint8Array(await data.arrayBuffer());
}

export async function safeBirdPhoto(sb: any, bird: BirdRow, known?: Known): Promise<SafePhoto> {
  const value = bird.photo_url;
  if (!value) return null;
  // Oldest photos are saved inside the row itself.
  if (value.startsWith("data:")) {
    const at = value.indexOf(";base64,");
    const clean = at > 0 ? cleanPhoto(new Uint8Array(Buffer.from(value.slice(at + 8), "base64"))) : null;
    return clean ? { state: "clean", inline: `data:${clean.type};base64,${Buffer.from(clean.bytes).toString("base64")}` } : { state: "problem" };
  }
  // A photo on someone else's site isn't ours to clean.
  if (value.startsWith("http")) return { state: "problem" };
  if (value.split("/")[0] !== bird.owner_id || value.includes("..")) return null;
  if (known?.source_path === value) {
    if (!known.problem) return { state: "clean", path: value };
    if (Date.now() - new Date(known.checked_at).getTime() < RETRY_MS) return { state: "problem" };
  }

  const original = await download(sb, value);
  if (!original) return null;
  let clean: CleanPhoto | null = cleanPhoto(original);
  if (!clean) {
    // A kind we can't read (HEIC): Storage can redraw it as one we can.
    const redrawn = await download(sb, value, wholeImageAtWidth(1600, 85));
    clean = redrawn && cleanPhoto(redrawn);
  }
  if (clean) {
    const { error } = await sb.storage.from(FLOCK_BIRDS_BUCKET).upload(value, clean.bytes, { contentType: clean.type, upsert: true });
    if (error) { console.error(`[flock-birds] bird=${bird.id}: copy not saved: ${error.message}`); return null; }
  }
  const { error } = await sb.from("flock_bird_photos").upsert({ bird_id: bird.id, source_path: value, problem: !clean, checked_at: new Date().toISOString() });
  if (error) { console.error(`[flock-birds] bird=${bird.id}: result not saved: ${error.message}`); return null; }
  return clean ? { state: "clean", path: value } : { state: "problem" };
}

/** Every bird's safe photo, a few at a time. */
export async function safeBirdPhotos(sb: any, birds: BirdRow[]): Promise<Map<string, SafePhoto>> {
  const out = new Map<string, SafePhoto>();
  const { data, error } = await sb.from("flock_bird_photos").select("bird_id, source_path, problem, checked_at").in("bird_id", birds.map((b) => b.id));
  if (error) throw new Error("Couldn't load these photos.");
  const known = new Map(((data ?? []) as (Known & { bird_id: string })[]).map((k) => [k.bird_id, k]));
  const queue = [...birds];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let b = queue.shift(); b; b = queue.shift()) {
      const bird = b;
      out.set(bird.id, await safeBirdPhoto(sb, bird, known.get(bird.id)).catch(() => null));
    }
  }));
  return out;
}

/** Delete the copies of photos whose originals are being deleted or moved. */
export async function removeFlockCopies(sb: any, paths: string[]): Promise<void> {
  if (!paths.length) return;
  const { error } = await sb.storage.from(FLOCK_BIRDS_BUCKET).remove(paths);
  if (error) throw new Error(`storage.remove failed for ${FLOCK_BIRDS_BUCKET}: ${error.message}`);
}
