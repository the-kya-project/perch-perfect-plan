// Bird profile photos live in the private `bird-photos` Storage bucket. We store
// the object PATH in birds.photo_url (e.g. "<ownerId>/<uuid>.jpg") and resolve it
// to a short-lived signed URL for display. This keeps the megabyte-sized image
// bytes OUT of Postgres rows, so list queries (the dashboard) stay tiny and the
// browser/CDN can cache the actual image.
//
// Backward compatibility: older birds stored the image inline as a base64
// `data:` URL. `isStoragePath` returns false for those, and the resolvers pass
// them through unchanged, so legacy birds keep rendering until backfilled.

import i18next from "i18next";
import { supabase } from "@/integrations/supabase/client";
import { wholeImageAtWidth } from "@/lib/imageTransform";

/** True when `photo_url` is a Storage object path (not a legacy data: URL or absolute URL). */
export function isStoragePath(value: string | null | undefined): value is string {
  return !!value && !value.startsWith("data:") && !value.startsWith("http");
}

/** Convert a base64 data URL into a Blob for upload. */
function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(",");
  const header = dataUrl.slice(0, comma);
  const body = dataUrl.slice(comma + 1);
  const mime = /data:([^;]+)/.exec(header)?.[1] ?? "image/jpeg";
  const bytes = atob(body);
  const arr = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

/**
 * Upload a compressed bird photo (provided as a data URL — the same value the
 * editor uses for its live preview) to the private bucket and return the stored
 * object path. The first path segment MUST be the owner id to satisfy the
 * bucket's RLS policies.
 */
export async function uploadBirdPhoto(ownerId: string, dataUrl: string): Promise<string> {
  return uploadBlob(ownerId, dataUrlToBlob(dataUrl));
}

/** Upload one blob under a fresh random path. Never collides, so it is safe to retry. */
async function uploadBlob(ownerId: string, blob: Blob): Promise<string> {
  const path = `${ownerId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from("bird-photos")
    .upload(path, blob, { contentType: blob.type || "image/jpeg", upsert: false });
  if (error) throw error;
  return path;
}

/**
 * Given a bird's `photo_url`, return the value to persist in the DB. If it's a
 * fresh data: URL (a newly picked photo), upload it and return the Storage path;
 * if it's already a path or empty, return it unchanged.
 *
 * This used to swallow upload failures and persist the data URL instead, so the
 * save "succeeded". That was worse than failing: the base64 string goes into the
 * `birds.photo_url` text column, which every bird list query selects, and
 * `compressImageToDataUrl` passes the ORIGINAL file through when the browser
 * can't decode it (HEIC on a non-Safari browser) — up to the 10 MB limit, which
 * is ~13 MB of base64 in one row. Nobody was told, so it would never be fixed.
 *
 * Instead: retry once, then throw a message fit to show someone. Every caller
 * either reports it or degrades deliberately.
 */
export async function persistBirdPhoto(
  ownerId: string,
  photoUrl: string | null | undefined,
): Promise<string | null> {
  if (!photoUrl) return null;
  if (!photoUrl.startsWith("data:")) return photoUrl; // already a path/URL

  const blob = dataUrlToBlob(photoUrl);
  try {
    return await uploadBlob(ownerId, blob);
  } catch (first) {
    // These uploads happen on phones, mid-save. A dropped connection is by far
    // the likeliest cause, and a second attempt a moment later usually works.
    await new Promise((r) => setTimeout(r, 750));
    try {
      return await uploadBlob(ownerId, blob);
    } catch (second) {
      console.error("[birdPhoto] upload failed twice", first, second);
      throw new Error(i18next.t("photoUpload.failed", "We couldn't upload that photo. Check your connection and try again."));
    }
  }
}

/** Resolve one bird photo value to a displayable URL (owner client, RLS-signed). */
export async function signBirdPhoto(value: string | null | undefined): Promise<string | null> {
  if (!value) return null;
  if (!isStoragePath(value)) return value; // legacy data: URL or absolute URL
  const { data } = await supabase.storage.from("bird-photos").createSignedUrl(value, 3600);
  return data?.signedUrl ?? null;
}

/** A display URL plus the full-size original to fall back to if it fails to load. */
export type SignedPhoto = { url: string; original: string };

/**
 * Batch-resolve many bird photo values for display. When `width` is given, the
 * `url` is a Supabase image-transform URL sized for the display slot (much
 * smaller bytes); `original` is the untransformed signed URL kept as an onError
 * fallback. Without `width`, both are the plain signed URL.
 *
 * Returns a map keyed by the ORIGINAL value. Legacy data:/absolute URLs are
 * echoed back unchanged.
 */
export async function signBirdPhotos(
  values: Array<string | null | undefined>,
  opts?: { width?: number; quality?: number },
): Promise<Map<string, SignedPhoto>> {
  const out = new Map<string, SignedPhoto>();
  const paths: string[] = [];
  for (const v of values) {
    if (!v) continue;
    if (isStoragePath(v)) paths.push(v);
    else out.set(v, { url: v, original: v }); // passthrough (legacy data: URL)
  }
  if (!paths.length) return out;

  // Originals in one batched round-trip (the fallback source).
  const originals = new Map<string, string>();
  const { data: batch } = await supabase.storage.from("bird-photos").createSignedUrls(paths, 3600);
  for (const row of batch ?? []) {
    if (row.path && row.signedUrl) originals.set(row.path, row.signedUrl);
  }

  const width = opts?.width;
  const quality = opts?.quality ?? 60;
  await Promise.all(
    paths.map(async (p) => {
      const original = originals.get(p) ?? "";
      let url = original;
      if (width) {
        // createSignedUrls (batch) doesn't accept transforms, so sign per-path
        // with the transform. These are tiny (no image bytes) and cached.
        const { data } = await supabase.storage
          .from("bird-photos")
          .createSignedUrl(p, 3600, { transform: wholeImageAtWidth(width, quality) });
        if (data?.signedUrl) url = data.signedUrl;
      }
      if (url) out.set(p, { url, original: original || url });
    }),
  );
  return out;
}
