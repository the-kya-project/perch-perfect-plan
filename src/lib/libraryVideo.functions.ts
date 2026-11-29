// Library videos (20261129003000_flock_library_videos.sql). Flock code only.
//
// Upload: admins only (is_admin, and the Flock gate, asked as the caller). The
// server makes a resumable (tus) direct upload on Cloudflare Stream with the
// library's own limits (15 minutes, 2 GB; journal and journey clip limits are
// separate and unchanged), registers the uid in library_videos before handing
// the link out, and the browser uploads the file straight to Cloudflare. A
// resource may point only at a registered uid (trigger on library_resources).
//
// Playback: the resources are read as the caller, so RLS decides: admins see
// drafts (the editor's preview), members see published resources only while
// private.can_read_library() is true, free users and signed-out visitors get
// nothing. Only then does the server sign one-hour Cloudflare tokens. Nobody
// gets an unsigned link; every upload requires signed URLs.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { LIBRARY_VIDEO_MAX_BYTES, LIBRARY_VIDEO_MAX_SECONDS, thumbnailAt, thumbSeconds } from "@/lib/flockLibraryRules";

/** A library video for the screen. `ready`: signed player, thumbnail and HLS
 *  links, and its shape when known. `processing`: Cloudflare is still
 *  preparing it. `failed`: it can't be played. */
export type LibraryVideo =
  | { id: string; status: "ready"; player: string; thumbnail: string; hls: string; width: number | null; height: number | null; seconds: number | null }
  | { id: string; status: "processing" | "failed" };

const TTL = 3600;
const REF_RE = /^cfstream:([A-Za-z0-9]{8,64})$/;
const UID_RE = /^[A-Za-z0-9]{8,64}$/;

async function assertAdmin(callerSb: any): Promise<void> {
  const [{ data: admin }, { data: enabled }] = await Promise.all([callerSb.rpc("is_admin"), callerSb.rpc("flock_enabled")]);
  if (admin !== true || enabled !== true) throw new Error("Not found.");
}

/** One video's state, signed when it's ready. `id` is whatever the caller
 *  keys it by (a resource id, or the uid for an unsaved upload). The picture
 *  comes from `thumbAt` seconds in (the admin's choice, else 3 s), never past
 *  the end. */
async function describe(id: string, uid: string, thumbAt: number | null = null): Promise<LibraryVideo> {
  const { getVideoStatus, signPlaybackToken, signedClipUrls } = await import("@/lib/cloudflareStream.server");
  let width: number | null = null, height: number | null = null, seconds: number | null = null;
  try {
    const st = await getVideoStatus(uid);
    if (st.state === "error") {
      console.error(`[libraryVideo] ${uid} failed processing: ${st.errorReason ?? "unknown"}`);
      return { id, status: "failed" };
    }
    if (!st.readyToStream) return { id, status: "processing" };
    width = st.width ?? null; height = st.height ?? null; seconds = st.duration ?? null;
  } catch (e: any) {
    // Status unknown: try to play it rather than trap it in "processing".
    console.error(`[libraryVideo] status ${uid}: ${e?.message ?? e}`);
  }
  try {
    const token = await signPlaybackToken(uid, TTL);
    const urls = signedClipUrls(token);
    const thumbnail = thumbnailAt(urls.thumbnail.replace("height=480", "height=720"), thumbSeconds(thumbAt, seconds));
    return { id, status: "ready", ...urls, thumbnail, width, height, seconds };
  } catch (e: any) {
    console.error(`[libraryVideo] sign ${uid}: ${e?.message ?? e}`);
    return { id, status: "failed" };
  }
}

/** Start an upload: a tus link the browser sends the file to, and the uid. */
export const createLibraryVideoUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { uploadLength: number }) =>
    z.object({ uploadLength: z.number().int().positive() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin((context as any).supabase);
    if (data.uploadLength > LIBRARY_VIDEO_MAX_BYTES) throw new Error("That video is over 2 GB.");
    const { createTusDirectUpload } = await import("@/lib/cloudflareStream.server");
    const upload = await createTusDirectUpload({
      uploadLength: data.uploadLength,
      maxDurationSeconds: LIBRARY_VIDEO_MAX_SECONDS,
      creator: (context as any).userId,
    });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any).from("library_videos").insert({ uid: upload.uid, created_by: (context as any).userId });
    if (error) {
      console.error(`[createLibraryVideoUpload] library_videos insert failed uid=${upload.uid}: ${error.message}`);
      throw new Error("Couldn't start the upload. Please try again.");
    }
    return upload;
  });

/** Videos for resources the caller may read (RLS on library_resources). */
export const getLibraryVideos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { ids: string[] }) => z.object({ ids: z.array(z.string().uuid()).min(1).max(200) }).parse(d))
  .handler(async ({ data, context }): Promise<LibraryVideo[]> => {
    const { data: rows, error } = await (context as any).supabase
      .from("library_resources").select("id, video_ref, video_thumb_seconds").in("id", data.ids).not("video_ref", "is", null);
    if (error) throw new Error("Not found.");
    const refs = ((rows ?? []) as { id: string; video_ref: string; video_thumb_seconds: number | string | null }[])
      .map((r) => ({ id: r.id, uid: REF_RE.exec(r.video_ref)?.[1], at: r.video_thumb_seconds == null ? null : Number(r.video_thumb_seconds) }))
      .filter((r): r is { id: string; uid: string; at: number | null } => !!r.uid);
    return Promise.all(refs.map((r) => describe(r.id, r.uid, r.at)));
  });

/** An admin's own upload that may not be saved on a resource yet (the
 *  editor, right after uploading). Only uids the library registered. */
export const getLibraryUploadStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { uid: string }) => z.object({ uid: z.string().regex(UID_RE) }).parse(d))
  .handler(async ({ data, context }): Promise<LibraryVideo> => {
    await assertAdmin((context as any).supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await (supabaseAdmin as any).from("library_videos").select("uid").eq("uid", data.uid).maybeSingle();
    if (!row) throw new Error("Not found.");
    return describe(data.uid, data.uid);
  });

/** Delete a library video no resource points at any more (replaced, removed,
 *  or its resource deleted). Admins only, registered uids only; a video a
 *  resource still uses is left alone. */
export const deleteLibraryVideo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { uid: string }) => z.object({ uid: z.string().regex(UID_RE) }).parse(d))
  .handler(async ({ data, context }): Promise<{ deleted: boolean }> => {
    await assertAdmin((context as any).supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    const { data: row } = await sb.from("library_videos").select("uid").eq("uid", data.uid).maybeSingle();
    if (!row) return { deleted: false };
    const { count } = await sb.from("library_resources").select("id", { count: "exact", head: true }).eq("video_ref", `cfstream:${data.uid}`);
    if ((count ?? 0) > 0) return { deleted: false };
    const { deleteVideo } = await import("@/lib/cloudflareStream.server");
    await deleteVideo(data.uid);
    await sb.from("library_videos").delete().eq("uid", data.uid);
    return { deleted: true };
  });
