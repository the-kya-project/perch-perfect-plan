// Photos of other members' birds in the Community. The bird-photos bucket is
// private and only owners (and their household) can sign their own. For other
// members we sign here, for shown birds only:
//   1. ask the database, as the caller, which of these birds they may see
//      (flock_visible_birds: caller can use the Flock, bird shown, owner a
//      member, bird not passed) — anything else is dropped;
//   2. read those birds' photo paths with the service role, and get each one's
//      cleaned copy (src/lib/flockBirdPhoto.server.ts: no location or camera
//      details; a photo that can't be cleaned isn't shown);
//   3. sign the copy, never the original (one hour), and a version resized to
//      `width`, so a small circle doesn't download a full-size photo.
// The caller never sees a storage path, only short-lived URLs.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { BirdRow } from "@/lib/flockBirdPhoto.server";
import { wholeImageAtWidth } from "@/lib/imageTransform";

export type FlockPhoto = { url: string; original: string };

export const getFlockBirdPhotos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { birdIds: string[]; width?: number }) =>
    z.object({ birdIds: z.array(z.string().uuid()).max(200), width: z.number().int().min(32).max(1200).optional() }).parse(d))
  .handler(async ({ data, context }): Promise<Record<string, FlockPhoto | null>> => {
    if (data.birdIds.length === 0) return {};
    const { data: visible, error } = await (context.supabase as any)
      .rpc("flock_visible_birds", { p_owner_ids: null, p_bird_ids: data.birdIds });
    if (error) throw new Error("Couldn't load these photos.");
    const allowed = ((visible ?? []) as { bird_id: string; has_photo: boolean }[]).filter((b) => b.has_photo).map((b) => b.bird_id);
    const out: Record<string, FlockPhoto | null> = Object.fromEntries(data.birdIds.map((id) => [id, null]));
    if (allowed.length === 0) return out;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { FLOCK_BIRDS_BUCKET, safeBirdPhotos } = await import("@/lib/flockBirdPhoto.server");
    const { data: birds } = await (supabaseAdmin as any)
      .from("birds").select("id, owner_id, photo_url").in("id", allowed);
    const safe = await safeBirdPhotos(supabaseAdmin, (birds ?? []) as BirdRow[]);
    await Promise.all([...safe].map(async ([id, p]) => {
      if (p?.state !== "clean") return;
      if ("inline" in p) { out[id] = { url: p.inline, original: p.inline }; return; }
      const copies = (supabaseAdmin as any).storage.from(FLOCK_BIRDS_BUCKET);
      const { data: full } = await copies.createSignedUrl(p.path, 3600);
      if (!full?.signedUrl) return;
      const sized = data.width ? (await copies.createSignedUrl(p.path, 3600, { transform: wholeImageAtWidth(data.width, 70) })).data : null;
      out[id] = { url: sized?.signedUrl ?? full.signedUrl, original: full.signedUrl };
    }));
    return out;
  });

/** Your own shown birds whose photo we couldn't clean, so members don't see it. */
export const getMyPhotoProblems = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ id: string; name: string }[]> => {
    const { data: mine, error } = await (context.supabase as any)
      .rpc("flock_visible_birds", { p_owner_ids: [context.userId], p_bird_ids: null });
    if (error) throw new Error("Couldn't check your photos.");
    const ids = ((mine ?? []) as { bird_id: string; has_photo: boolean }[]).filter((b) => b.has_photo).map((b) => b.bird_id);
    if (!ids.length) return [];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { safeBirdPhotos } = await import("@/lib/flockBirdPhoto.server");
    const { data: birds } = await (supabaseAdmin as any).from("birds").select("id, name, owner_id, photo_url").in("id", ids).eq("owner_id", context.userId);
    const safe = await safeBirdPhotos(supabaseAdmin, (birds ?? []) as BirdRow[]);
    return ((birds ?? []) as (BirdRow & { name: string })[]).filter((b) => safe.get(b.id)?.state === "problem").map((b) => ({ id: b.id, name: b.name }));
  });
