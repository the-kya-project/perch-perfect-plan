import {
  CARE_PLAN_CLIP_COLUMNS, CF_CLIP_RE, HEALTH_JOURNAL_KINDS, inBirdFolder, inOwnerFolder, itemKey,
  type ShareCardSource,
} from "@/lib/shareCardMedia";

// Server-only half of the share card picker (shareCardMedia.functions.ts
// explains the rules). Split out so the browser bundle never carries it, and
// so scripts/share-card-media.test.ts can run the list against a fake client.

export const TTL = 3600;

export type Raw = { key: string; kind: "photo" | "clip"; source: ShareCardSource; at: string; skill?: string | null;
  /** Server-only: where the file is. Never sent to the browser. */
  file: { bucket: "bird-photos" | "journal-photos" | "journal-attachments"; path: string } | { cf: string } };

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Everything the card may use for this bird, read as the caller. Throws
 *  "Not found." when the caller can't see the bird. */
export async function listShareCardItems(sb: any, birdId: string): Promise<Raw[]> {
  const { data: bird, error: birdError } = await sb.from("birds").select("id, owner_id, photo_url, created_at").eq("id", birdId).maybeSingle();
  if (birdError || !bird) throw new Error("Not found.");
  const out: Raw[] = [];

  if (inOwnerFolder(bird.photo_url, bird.owner_id)) {
    out.push({ key: itemKey("profile", "photo"), kind: "photo", source: "profile", at: bird.created_at, file: { bucket: "bird-photos", path: bird.photo_url } });
  }

  const [anchors, moments, journal, attachments, plans, journeys, updates] = await Promise.all([
    sb.from("anchor_photos").select("id, photo_path, created_at").eq("bird_id", birdId),
    sb.from("moments").select("id, photo_path, created_at").eq("bird_id", birdId).not("photo_path", "is", null),
    sb.from("journal_entries").select("id, kind, photo_path, created_at").eq("bird_id", birdId).not("photo_path", "is", null),
    sb.from("journal_attachments").select("id, storage_path, mime_type, journal_entry_id, created_at").eq("bird_id", birdId).like("mime_type", "image/%"),
    sb.from("care_plans").select(["updated_at", ...CARE_PLAN_CLIP_COLUMNS].join(", ")).eq("bird_id", birdId),
    sb.from("journeys").select("id, custom_name, template:journey_templates(name)").eq("bird_id", birdId),
    sb.from("journey_updates").select("id, journey_id, clip_ref, created_at").eq("bird_id", birdId).not("clip_ref", "is", null),
  ]);

  for (const r of anchors.data ?? []) if (inBirdFolder(r.photo_path, birdId)) out.push({ key: itemKey("anchor", r.id), kind: "photo", source: "anchor", at: r.created_at, file: { bucket: "journal-photos", path: r.photo_path } });
  for (const r of moments.data ?? []) if (inBirdFolder(r.photo_path, birdId)) out.push({ key: itemKey("moment", r.id), kind: "photo", source: "moment", at: r.created_at, file: { bucket: "journal-photos", path: r.photo_path } });
  const healthEntries = new Set<string>();
  for (const r of journal.data ?? []) {
    if ((HEALTH_JOURNAL_KINDS as readonly string[]).includes(r.kind)) { healthEntries.add(r.id); continue; }
    if (inBirdFolder(r.photo_path, birdId)) out.push({ key: itemKey("journal", r.id), kind: "photo", source: "journal", at: r.created_at, file: { bucket: "journal-photos", path: r.photo_path } });
  }
  if ((attachments.data ?? []).length) {
    // An attachment belongs to a journal entry; leave out those on vet or meds entries.
    const { data: kinds } = await sb.from("journal_entries").select("id, kind").eq("bird_id", birdId).in("kind", [...HEALTH_JOURNAL_KINDS]);
    for (const k of kinds ?? []) healthEntries.add(k.id);
    for (const r of attachments.data ?? []) {
      if (healthEntries.has(r.journal_entry_id)) continue;
      if (inBirdFolder(r.storage_path, birdId)) out.push({ key: itemKey("attachment", r.id), kind: "photo", source: "attachment", at: r.created_at, file: { bucket: "journal-attachments", path: r.storage_path } });
    }
  }
  for (const plan of plans.data ?? []) {
    for (const col of CARE_PLAN_CLIP_COLUMNS) {
      const m = CF_CLIP_RE.exec(plan[col] ?? "");
      if (m) out.push({ key: itemKey("care_plan", col), kind: "clip", source: "care_plan", at: plan.updated_at, file: { cf: m[1] } });
    }
  }
  const skillOf = new Map<string, string | null>((journeys.data ?? []).map((j: any) => [j.id, j.template?.name ?? j.custom_name ?? null]));
  for (const u of updates.data ?? []) {
    const m = CF_CLIP_RE.exec(u.clip_ref ?? "");
    if (m && skillOf.has(u.journey_id)) out.push({ key: itemKey("journey", u.id), kind: "clip", source: "journey", at: u.created_at, skill: skillOf.get(u.journey_id), file: { cf: m[1] } });
  }
  return out;
}

/** The clip ids clip_assets binds to this bird (service role: the table has no app-user access). */
export async function boundClips(birdId: string, uids: string[]): Promise<Set<string>> {
  if (!uids.length) return new Set();
  const { data } = await (await admin()).from("clip_assets").select("uid").eq("bird_id", birdId).in("uid", uids);
  return new Set(((data ?? []) as { uid: string }[]).map((r) => r.uid));
}

export async function signPhoto(file: { bucket: string; path: string }): Promise<string | null> {
  const { data } = await (await admin()).storage.from(file.bucket).createSignedUrl(file.path, TTL);
  return data?.signedUrl ?? null;
}

export async function clipToken(uid: string): Promise<string | null> {
  try {
    const { signPlaybackToken } = await import("@/lib/cloudflareStream.server");
    return await signPlaybackToken(uid, TTL);
  } catch (e: any) {
    // No Cloudflare credentials (previews) or Stream unreachable: no picture.
    console.error(`[shareCardMedia] clip ${uid}: ${e?.message ?? e}`);
    return null;
  }
}

