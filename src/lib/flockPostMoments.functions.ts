// Save a Flock post to its bird's moments (backlog CR8; rules in
// src/lib/flockPostMoments.ts).
//
// Runs after the post is created, and never undoes it: any failure here is
// reported to the composer, which says "Your post is up. We couldn't save it to
// [bird]'s moments." and records a save_errors row.
//
//   1. The service role reads the post and checks the caller wrote it, it has
//      a bird, and it isn't a challenge entry or a pod check-in.
//   2. A moment already linked to the post is returned as it is (a second save
//      never happens; the unique index on moments.flock_post_id backs this up).
//   3. The post's first photo is copied, by the service role, from the private
//      flock-posts bucket into the bird's journal-photos folder (where moment
//      photos live), so the moment never depends on a Flock file the 180-day
//      purge may remove.
//   4. The moment is inserted AS THE CALLER, so the care app's own owner-only
//      "moments insert" policy decides: a co-carer or anyone else is refused,
//      and the copied photo is removed again.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MOMENT_POST_SPACES, momentTitleFor } from "@/lib/flockPostMoments";
import { resolveToday } from "@/lib/localDay";

const POST_PHOTO = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/;

export type SavedMoment = { momentId: string; already: boolean };

export const saveFlockPostToMoments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { postId: string; day?: string }) =>
    z.object({ postId: z.string().uuid(), day: z.string().max(10).optional() }).parse(d))
  .handler(async ({ data, context }): Promise<SavedMoment> => {
    const userId = context.userId as string;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;

    const { data: post, error: postError } = await admin.from("flock_posts")
      .select("id, author_id, space, title, body, bird_id, photo_paths, pod_id, challenge_id")
      .eq("id", data.postId).maybeSingle();
    if (postError) throw new Error("Couldn't read this post.");
    if (!post || post.author_id !== userId) throw new Error("Only the post's author can save it to moments.");
    if (!post.bird_id || !MOMENT_POST_SPACES.has(post.space) || post.pod_id || post.challenge_id) {
      throw new Error("This post can't be saved to moments.");
    }
    const birdId = post.bird_id as string;

    const caller = context.supabase as any;
    const { data: existing } = await caller.from("moments").select("id").eq("flock_post_id", post.id).maybeSingle();
    if (existing?.id) return { momentId: existing.id as string, already: true };

    let photoPath: string | null = null;
    const first = ((post.photo_paths ?? []) as string[])[0];
    if (first && POST_PHOTO.test(first)) {
      const { data: file, error: dlError } = await admin.storage.from("flock-posts").download(first);
      if (dlError || !file) throw new Error("Couldn't copy the post's photo.");
      const path = `${birdId}/${crypto.randomUUID()}.jpg`;
      const { error: upError } = await admin.storage.from("journal-photos")
        .upload(path, file, { contentType: "image/jpeg", upsert: false });
      if (upError) throw new Error("Couldn't copy the post's photo.");
      photoPath = path;
    }

    const { data: row, error: insertError } = await caller.from("moments").insert({
      bird_id: birdId, kind: "custom", title: momentTitleFor(post.title, post.body), on_date: resolveToday(data.day),
      recurs: false, auto_generated: false, photo_path: photoPath, flock_post_id: post.id,
    }).select("id").single();
    if (insertError || !row?.id) {
      if (photoPath) await admin.storage.from("journal-photos").remove([photoPath]);
      // Saved meanwhile by a second tap: the unique index refused this one.
      if (insertError?.code === "23505") {
        const { data: again } = await caller.from("moments").select("id").eq("flock_post_id", post.id).maybeSingle();
        if (again?.id) return { momentId: again.id as string, already: true };
      }
      throw new Error("Couldn't save this post to moments.");
    }
    return { momentId: row.id as string, already: false };
  });
