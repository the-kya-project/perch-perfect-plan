import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clipStillUrl, parseItemKey, sortItems, type ShareCardItem } from "@/lib/shareCardMedia";
import { boundClips, clipToken, listShareCardItems, signPhoto } from "@/lib/shareCardMedia.server";

// The share card's photo and clip picker (share card customization, PR 1).
//
// Who can see what: every list read runs as the signed-in person, so the care
// app's own row-level security decides (the bird's owner or household). No
// database change: no new table, column, function or policy.
//
// Why files are checked again before signing: the path or clip id on a row is
// written by the household, so it proves nothing on its own (the same reason
// as mediaSigning.server.ts). A photo is signed only from that bird's own
// folder (journal-photos, journal-attachments: "<bird id>/…") or the owner's
// folder (bird-photos: "<owner id>/…"), and a Cloudflare clip only when
// clip_assets binds it to this bird. Signing uses the service role, after
// those checks; anything else comes back without a picture.
//
// Never: health check or droppings photos (photo_logs, the care plan's
// droppings baseline), vet or meds journal entries, or journal PDFs.

/** The sheet's list: the bird's photos and clips, newest first, each with a small signed picture. */
export const getShareCardMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { shareCardBirdId: string }) => z.object({ shareCardBirdId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<ShareCardItem[]> => {
    const sb = (context as any).supabase;
    const birdId = data.shareCardBirdId;
    const raw = await listShareCardItems(sb, birdId);
    const sorted = sortItems(raw.map((r) => ({ key: r.key, kind: r.kind, source: r.source, at: r.at, skill: r.skill ?? null, thumb: null })));
    const byKey = new Map(raw.map((r) => [r.key, r]));
    const uids = sorted.map((i) => byKey.get(i.key)!.file).filter((f): f is { cf: string } => "cf" in f).map((f) => f.cf);
    const bound = await boundClips(birdId, uids);
    return (await Promise.all(sorted.map(async (item): Promise<ShareCardItem | null> => {
      const file = byKey.get(item.key)!.file;
      if ("cf" in file) {
        if (!bound.has(file.cf)) return null; // not this bird's clip: left out
        const token = await clipToken(file.cf);
        return { ...item, thumb: token ? clipStillUrl(token, 360) : null };
      }
      return { ...item, thumb: await signPhoto(file) };
    }))).filter((i): i is ShareCardItem => !!i);
  });

/** The picture the card draws for one item: a signed link for a photo, or a
 *  still from the clip as a data URL (so the card's canvas can draw it).
 *  The key is looked up again here, so the browser never names a file. */
export const getShareCardStill = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { shareCardBirdId: string; shareCardItem: string }) =>
    z.object({ shareCardBirdId: z.string().uuid(), shareCardItem: z.string().max(80) }).parse(d),
  )
  .handler(async ({ data, context }): Promise<{ url: string } | null> => {
    if (!parseItemKey(data.shareCardItem)) return null;
    const sb = (context as any).supabase;
    const item = (await listShareCardItems(sb, data.shareCardBirdId)).find((r) => r.key === data.shareCardItem);
    if (!item) return null;
    if (!("cf" in item.file)) {
      const url = await signPhoto(item.file);
      return url ? { url } : null;
    }
    if (!(await boundClips(data.shareCardBirdId, [item.file.cf])).has(item.file.cf)) return null;
    const token = await clipToken(item.file.cf);
    if (!token) return null;
    try {
      const resp = await fetch(clipStillUrl(token, 1080));
      if (!resp.ok) throw new Error(`thumbnail ${resp.status}`);
      return { url: `data:image/jpeg;base64,${Buffer.from(await resp.arrayBuffer()).toString("base64")}` };
    } catch (e: any) {
      console.error(`[getShareCardStill] ${data.shareCardItem}: ${e?.message ?? e}`);
      return null;
    }
  });

/** The clip itself, for the card's video export (PR 3): a signed MP4 the phone
 *  reads directly from Cloudflare. A clip's first MP4 takes Cloudflare a
 *  little while to make, so this answers "preparing" with how far along it
 *  is, and the screen asks again. Same checks as the stills: the key is looked
 *  up again as the caller, and the clip must be bound to this bird. */
export type ShareCardClip = { status: "ready"; url: string } | { status: "preparing"; percent: number } | { status: "unavailable" };
export const getShareCardClip = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { shareCardBirdId: string; shareCardClip: string }) =>
    z.object({ shareCardBirdId: z.string().uuid(), shareCardClip: z.string().max(80) }).parse(d),
  )
  .handler(async ({ data, context }): Promise<ShareCardClip> => {
    if (!parseItemKey(data.shareCardClip)) return { status: "unavailable" };
    const sb = (context as any).supabase;
    const item = (await listShareCardItems(sb, data.shareCardBirdId)).find((r) => r.key === data.shareCardClip);
    if (!item || !("cf" in item.file)) return { status: "unavailable" };
    const uid = item.file.cf;
    if (!(await boundClips(data.shareCardBirdId, [uid])).has(uid)) return { status: "unavailable" };
    try {
      const { ensureMp4Download, signedMp4Url, signPlaybackToken } = await import("@/lib/cloudflareStream.server");
      const dl = await ensureMp4Download(uid);
      if (dl.status === "error") return { status: "unavailable" };
      if (dl.status !== "ready") return { status: "preparing", percent: dl.percent };
      return { status: "ready", url: signedMp4Url(await signPlaybackToken(uid, 3600, { downloadable: true })) };
    } catch (e: any) {
      console.error(`[getShareCardClip] ${data.shareCardClip}: ${e?.message ?? e}`);
      return { status: "unavailable" };
    }
  });
