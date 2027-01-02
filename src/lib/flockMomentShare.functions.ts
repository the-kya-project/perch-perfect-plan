// Share a new moment with the community (backlog CR10; rules in
// src/lib/flockMomentShare.ts).
//
// Runs after the moment is saved, and never undoes it: any failure here is
// reported to the sheet, which says "Your moment is saved. We couldn't share it
// with the community." and records a save_errors row.
//
//   1. The moment is read AS THE CALLER (the care app's own policies decide
//      whether they can see it); only a custom moment, never an automatic one.
//   2. The service role checks the caller owns the bird. Only then is the
//      moment's photo copied, by the service role, from the bird's
//      journal-photos folder into the caller's own flock-posts folder, with its
//      metadata segments left out (cleanPhoto) and its size stored the
//      way uploadPostPhoto stores it.
//   3. The post is created AS THE CALLER through flock_post_create, so every
//      Flock rule holds: the gate, the profile, the guidelines agreement, a
//      bird you own and show, the hourly limits. If it's refused, the copied
//      photo is removed again.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanPhoto } from "@/lib/photoClean";
import { MOMENT_SHARE_SPACE } from "@/lib/flockMomentShare";
import { jpegSize } from "@/lib/flockPhotos";

export type SharedMoment = { postId: string; status: string };

export const shareMomentToFlock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { momentId: string; body: string; vetNudged: boolean }) =>
    z.object({ momentId: z.string().uuid(), body: z.string().min(1).max(5000), vetNudged: z.boolean() }).parse(d))
  .handler(async ({ data, context }): Promise<SharedMoment> => {
    const userId = context.userId as string;
    const caller = context.supabase as any;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;

    const { data: moment, error: momentError } = await caller.from("moments")
      .select("id, bird_id, kind, auto_generated, title, photo_path")
      .eq("id", data.momentId).maybeSingle();
    if (momentError) throw new Error("Couldn't read this moment.");
    if (!moment || moment.kind !== "custom" || moment.auto_generated || !moment.title) {
      throw new Error("This moment can't be shared.");
    }
    const birdId = moment.bird_id as string;

    const { data: bird, error: birdError } = await admin.from("birds")
      .select("id, owner_id, passed_at").eq("id", birdId).maybeSingle();
    if (birdError) throw new Error("Couldn't read this bird.");
    if (!bird || bird.owner_id !== userId || bird.passed_at) throw new Error("Only the bird's owner can share its moments.");

    let photoPath: string | null = null;
    const source = moment.photo_path as string | null;
    if (source && source.startsWith(`${birdId}/`)) {
      const { data: file, error: dlError } = await admin.storage.from("journal-photos").download(source);
      if (dlError || !file) throw new Error("Couldn't copy the moment's photo.");
      const cleaned = cleanPhoto(new Uint8Array(await file.arrayBuffer()));
      const clean = cleaned?.type === "image/jpeg" ? cleaned.bytes : null;
      if (!clean) throw new Error("Couldn't copy the moment's photo.");
      const size = jpegSize(clean);
      const path = `${userId}/${crypto.randomUUID()}.jpg`;
      const { error: upError } = await admin.storage.from("flock-posts").upload(path, clean, {
        contentType: "image/jpeg", upsert: false, ...(size ? { metadata: { width: size.width, height: size.height } } : {}),
      });
      if (upError) throw new Error("Couldn't copy the moment's photo.");
      photoPath = path;
    }

    const { data: rows, error: postError } = await caller.rpc("flock_post_create", {
      p_space: MOMENT_SHARE_SPACE, p_title: moment.title, p_body: data.body, p_photo_paths: photoPath ? [photoPath] : [],
      p_bird_id: birdId, p_vet_nudged: data.vetNudged,
    });
    const row = (Array.isArray(rows) ? rows[0] : rows) as { post_id?: string; status?: string } | undefined;
    if (postError || !row?.post_id) {
      if (photoPath) await admin.storage.from("flock-posts").remove([photoPath]);
      throw new Error(postError?.message === "rate_limited" ? "rate_limited" : "Couldn't share this moment.");
    }
    return { postId: row.post_id, status: row.status ?? "live" };
  });
