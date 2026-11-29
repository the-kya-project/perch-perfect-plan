// The share card's picture (share card customization, PR 1): which of a
// bird's photos and clips the card can use, in what order, and which one it
// starts with. Pure, so scripts/share-card-media.test.ts pins it. The server
// half (listing and signing) is shareCardMedia.functions.ts.
//
// Plan: docs/share-card-customization.md, section 2.

/** Where an item comes from. Each one is an existing record the bird's
 *  household can already read; nothing new is shared. */
export type ShareCardSource = "profile" | "moment" | "anchor" | "journal" | "attachment" | "journey" | "care_plan";

export type ShareCardItem = {
  /** Opaque key the server resolves again from the database: never a file
   *  path the browser chose. "journey:<update id>", "journal:<entry id>", … */
  key: string;
  kind: "photo" | "clip";
  source: ShareCardSource;
  /** When it was taken or added (ISO), for "newest first". */
  at: string;
  /** A small signed picture for the sheet (an hour). */
  thumb: string | null;
  /** The journey's skill, for "Step up · Nov 27". */
  skill?: string | null;
};

/** Journal entries that are health records stay off share cards. */
export const HEALTH_JOURNAL_KINDS = ["vet", "meds"] as const;

/** At most this many items come back (newest first); the sheet shows 12 at a time. */
export const MAX_ITEMS = 60;
export const PAGE_SIZE = 12;

const KEY_RE = /^(profile|moment|anchor|journal|attachment|journey|care_plan):([A-Za-z0-9_-]{1,64})$/;

/** Split an item key, or null if it isn't one we make. */
export function parseItemKey(key: string): { source: ShareCardSource; id: string } | null {
  const m = KEY_RE.exec(key);
  return m ? { source: m[1] as ShareCardSource, id: m[2] } : null;
}

export function itemKey(source: ShareCardSource, id: string): string {
  return `${source}:${id}`;
}

/** Newest first; ties keep a stable order by key. Capped at MAX_ITEMS. */
export function sortItems(items: ShareCardItem[]): ShareCardItem[] {
  return [...items]
    .sort((a, b) => (a.at === b.at ? a.key.localeCompare(b.key) : b.at.localeCompare(a.at)))
    .slice(0, MAX_ITEMS);
}

/** The card's starting picture (Brittany, Nov 29):
 *  - a big moment card starts with that moment's own clip (a journey update has a clip, never a photo);
 *  - otherwise, and when the moment has none, the bird's newest photo or clip;
 *  - nothing at all: null (the screen falls back to the profile photo, as before). */
export function pickStartingItem(items: ShareCardItem[], o: { kind: "moment" | "finished" | "compare"; momentUpdateId?: string | null }): ShareCardItem | null {
  if (o.kind === "moment" && o.momentUpdateId) {
    const own = items.find((i) => i.key === itemKey("journey", o.momentUpdateId!));
    if (own) return own;
  }
  return sortItems(items)[0] ?? null;
}

/** Which small label an item gets in the sheet (the words are in
 *  ShareCardImagePicker, provisional copy, section 7). Journey clips show
 *  their skill instead. */
export type SourceLabel = "journal" | "moment" | "care_plan" | "profile";
export function sourceLabel(source: ShareCardSource): SourceLabel | null {
  switch (source) {
    case "journal":
    case "attachment":
      return "journal";
    case "moment":
    case "anchor":
      return "moment";
    case "care_plan":
      return "care_plan";
    case "profile":
      return "profile";
    default:
      return null;
  }
}

/** Only these care plan columns hold clips (clipRef.ts CLIP_COLUMNS, restated
 *  so this file stays free of server imports). */
export const CARE_PLAN_CLIP_COLUMNS = [
  "baseline_clip_path", "clip_step_up_path", "clip_food_water_path", "clip_locations_path", "clip_bedtime_path",
  "clip_food_prep_path", "clip_toys_foraging_path", "clip_targeting_path", "clip_anything_else_path",
] as const;

/** A file in a bird-keyed bucket (journal-photos, journal-attachments) must
 *  sit in that bird's own folder: the path on a row is user-written, so the
 *  folder is what proves the file is the bird's. */
export function inBirdFolder(path: string | null | undefined, birdId: string): path is string {
  return !!path && path.split("/")[0] === birdId && !path.includes("..") && !path.startsWith("data:") && !path.startsWith("http");
}

/** The same for the owner-keyed bird-photos bucket. */
export function inOwnerFolder(path: string | null | undefined, ownerId: string | null | undefined): path is string {
  return !!path && !!ownerId && path.split("/")[0] === ownerId && !path.includes("..") && !path.startsWith("data:") && !path.startsWith("http");
}

export const CF_CLIP_RE = /^cfstream:([A-Za-z0-9]{8,64})$/;

/** A still from a Cloudflare clip one second in, through a signed token: 360
 *  tall for the sheet, 1080 for the card. scripts/clip-playback-check.ts loads
 *  exactly these against a real clip. */
export function clipStillUrl(token: string, height: 360 | 1080): string {
  return `https://videodelivery.net/${token}/thumbnails/thumbnail.jpg?time=1s&height=${height}`;
}
