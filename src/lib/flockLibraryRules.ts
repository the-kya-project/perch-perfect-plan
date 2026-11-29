// The library's editing rules, pure so scripts/flock-shell.test.ts pins them.
// The database enforces the same publish rules (library_resources_published_complete).
import type { LibraryResourceType } from "@/lib/flockNav";

/** "Sun conure, caique" → ["Sun conure", "caique"]: comma- or line-separated,
 *  trimmed, blanks and repeats (any case) dropped, at most 12. */
export function speciesFromText(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/[,\n]/)) {
    const s = raw.trim().replace(/\s+/g, " ").slice(0, 60);
    if (!s || seen.has(s.toLowerCase())) continue;
    seen.add(s.toLowerCase());
    out.push(s);
  }
  return out.slice(0, 12);
}

/** A web address, or null when the box is empty. "example.com" gains https://. */
export function normalizeUrl(text: string): string | null {
  const t = text.trim();
  if (!t) return null;
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

export type PublishProblem = "title" | "summary" | "topics" | "url" | "video" | "processing" | "chapter";

/** What still stops a draft from being published (the database checks the
 *  same rules, except "processing", which only the editor knows). Empty means
 *  it can go live. A video needs an uploaded video or a web link; an uploaded
 *  one must have finished processing (`videoReady` false = not yet). */
export function publishProblems(
  d: { title: string; summary: string; topics: readonly string[]; resource_type: LibraryResourceType; external_url: string | null; video_ref?: string | null; chapter_id?: string | null },
  opts: { videoReady?: boolean; needsChapter?: boolean } = {},
): PublishProblem[] {
  const out: PublishProblem[] = [];
  if (!d.title.trim()) out.push("title");
  if (!d.summary.trim()) out.push("summary");
  if (d.topics.length === 0) out.push("topics");
  if (d.resource_type === "link" && !d.external_url?.trim()) out.push("url");
  if (d.resource_type === "video" && !d.external_url?.trim() && !d.video_ref) out.push("video");
  if (d.video_ref && opts.videoReady === false) out.push("processing");
  // A series with chapters files every episode under one (the editor knows).
  if (opts.needsChapter && !d.chapter_id) out.push("chapter");
  return out;
}

// ---- Library videos -----------------------------------------------------------------

/** Library videos are longer than journal and journey clips, and only admins
 *  upload them. These limits are the library's own; clip limits don't change. */
export const LIBRARY_VIDEO_MAX_SECONDS = 15 * 60;
export const LIBRARY_VIDEO_MAX_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB

export type VideoFileProblem = "type" | "size" | "length";

/** Why a chosen file can't be a library video, or null. `seconds` is null when
 *  the browser can't read the length; Cloudflare still refuses anything over
 *  the limit (maxDurationSeconds), so that isn't a reason to stop here. */
export function videoFileProblem(f: { type: string; name: string; size: number; seconds: number | null }): VideoFileProblem | null {
  const isVideo = f.type.startsWith("video/") || /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(f.name);
  if (!isVideo) return "type";
  if (f.size <= 0 || f.size > LIBRARY_VIDEO_MAX_BYTES) return "size";
  if (f.seconds != null && f.seconds > LIBRARY_VIDEO_MAX_SECONDS + 1) return "length";
  return null;
}

// ---- Series --------------------------------------------------------------------------

/** "  Kya's  story " and "kya's story" are the same series (as the database's
 *  lower(series_name) sees it). */
export function seriesKey(name: string | null | undefined): string | null {
  const s = (name ?? "").trim().replace(/\s+/g, " ");
  return s ? s.toLowerCase() : null;
}

/** "2" → 2; blank or anything outside 1–999 → null. */
export function episodeFromText(text: string): number | null {
  const t = text.trim();
  if (!/^\d{1,3}$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 && n <= 999 ? n : null;
}

/** Episodes in series order: by number, then unnumbered by when they went
 *  live (flock_library_series sorts the same way). */
export function sortEpisodes<T extends { id: string; episode_number: number | null; published_at: string | null }>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => {
    if (a.episode_number != null && b.episode_number != null && a.episode_number !== b.episode_number) return a.episode_number - b.episode_number;
    if (a.episode_number != null && b.episode_number == null) return -1;
    if (a.episode_number == null && b.episode_number != null) return 1;
    const at = a.published_at ?? "", bt = b.published_at ?? "";
    if (at !== bt) return at < bt ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/** The episode after `id` in a series, or null for the last one. */
export function nextEpisode<T extends { id: string; episode_number: number | null; published_at: string | null }>(episodes: readonly T[], id: string): T | null {
  const sorted = sortEpisodes(episodes);
  const i = sorted.findIndex((e) => e.id === id);
  return i >= 0 && i < sorted.length - 1 ? sorted[i + 1] : null;
}

export type LibraryListItem<T> =
  | { kind: "resource"; resource: T }
  | { kind: "series"; key: string; name: string; count: number; episodes: T[] };

/** The Library list with each series folded into one card, placed where its
 *  newest episode would have been, named as its first episode spells it. `count` is the whole series' published
 *  episodes (series_count), or the episodes in the list when that's unknown. */
export function groupLibraryResults<T extends { id: string; series_name?: string | null; series_count?: number | null; episode_number: number | null; published_at: string | null }>(list: readonly T[]): LibraryListItem<T>[] {
  const out: LibraryListItem<T>[] = [];
  const series = new Map<string, Extract<LibraryListItem<T>, { kind: "series" }>>();
  for (const r of list) {
    const key = seriesKey(r.series_name);
    if (!key) { out.push({ kind: "resource", resource: r }); continue; }
    const have = series.get(key);
    if (have) {
      have.episodes.push(r);
      have.count = Math.max(have.count, r.series_count ?? have.episodes.length);
      continue;
    }
    const item = { kind: "series" as const, key, name: (r.series_name ?? "").trim().replace(/\s+/g, " "), count: r.series_count ?? 1, episodes: [r] };
    series.set(key, item);
    out.push(item);
  }
  // Named as its first episode spells it (the series page does the same).
  for (const s of series.values()) {
    s.episodes = sortEpisodes(s.episodes);
    s.name = (s.episodes[0].series_name ?? s.name).trim().replace(/\s+/g, " ");
  }
  return out;
}

// ---- Series records and chapters (20261129120000_flock_library_series_chapters) --------

/** An uploaded video's picture comes from this many seconds in unless an
 *  admin picks another moment (many clips open on a dark shot). */
export const LIBRARY_THUMB_DEFAULT_SECONDS = 3;

/** The moment to take a video's picture from: the admin's choice or the
 *  default, never past the end of the video when its length is known. */
export function thumbSeconds(chosen: number | null | undefined, duration: number | null | undefined): number {
  const want = chosen != null && Number.isFinite(chosen) && chosen >= 0 ? chosen : LIBRARY_THUMB_DEFAULT_SECONDS;
  const max = duration != null && Number.isFinite(duration) && duration > 0 ? Math.max(0, Math.floor((duration - 0.1) * 10) / 10) : Infinity;
  return Math.round(Math.min(want, max) * 10) / 10;
}

/** The same signed Cloudflare thumbnail at another moment (the token is in
 *  the path, so only the time changes). */
export function thumbnailAt(url: string, seconds: number): string {
  const t = `time=${Math.max(0, Math.round(seconds * 10) / 10)}s`;
  return /([?&])time=[^&]*/.test(url) ? url.replace(/([?&])time=[^&]*/, `$1${t}`) : `${url}${url.includes("?") ? "&" : "?"}${t}`;
}

/** "1:05" for 65 seconds. */
export function clockTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

type Ordered = { id: string; sort_order: number };
type Episode = { id: string; chapter_id?: string | null; episode_number: number | null; published_at: string | null };

/** Series or chapters in their display order (ties: as given). */
export function byDisplayOrder<T extends Ordered>(list: readonly T[]): T[] {
  return list.map((x, i) => ({ x, i })).sort((a, b) => a.x.sort_order - b.x.sort_order || a.i - b.i).map((p) => p.x);
}

export type SeriesSection<C, E> = { chapter: C | null; episodes: E[] };

/** A series page's sections: each chapter (in order) that has episodes, with
 *  its episodes in order; then any episodes without a chapter. A series with
 *  no chapters is one section with chapter null. */
export function seriesSections<C extends Ordered, E extends Episode>(chapters: readonly C[], episodes: readonly E[]): SeriesSection<C, E>[] {
  const known = new Set(chapters.map((c) => c.id));
  const out: SeriesSection<C, E>[] = [];
  for (const c of byDisplayOrder(chapters)) {
    const eps = sortEpisodes(episodes.filter((e) => e.chapter_id === c.id));
    if (eps.length) out.push({ chapter: c, episodes: eps });
  }
  const loose = sortEpisodes(episodes.filter((e) => !e.chapter_id || !known.has(e.chapter_id)));
  if (loose.length) out.push({ chapter: null, episodes: loose });
  return out;
}

/** Every episode in reading order, across chapters. */
export function readingOrder<C extends Ordered, E extends Episode>(chapters: readonly C[], episodes: readonly E[]): E[] {
  return seriesSections(chapters, episodes).flatMap((s) => s.episodes);
}

/** The episode after `id` in reading order (the next chapter's first when
 *  `id` ends a chapter), or null for the last. */
export function nextInSeries<C extends Ordered, E extends Episode>(chapters: readonly C[], episodes: readonly E[], id: string): E | null {
  const all = readingOrder(chapters, episodes);
  const i = all.findIndex((e) => e.id === id);
  return i >= 0 && i < all.length - 1 ? all[i + 1] : null;
}

/** Picture fallbacks. Each argument is a picture already resolved to a URL
 *  (or nothing); the first one there wins.
 *  Episode: its cover, then its video's picture.
 *  Chapter: its cover, then its first episode's picture.
 *  Series: its cover, then its first chapter's picture, then its first episode's. */
export function firstPicture(...urls: (string | null | undefined)[]): string | undefined {
  return urls.find((u): u is string => typeof u === "string" && u.length > 0);
}

export type LibraryListEntry<T> =
  | { kind: "resource"; resource: T }
  | { kind: "series"; key: string; seriesId: string | null; name: string; count: number; sortOrder: number; episodes: T[]; first: T };

type Groupable = Episode & { series_id?: string | null; series_title?: string | null; series_name?: string | null; series_count?: number | null; series_sort_order?: number | null };

/** The Library list: one card per series, first and in display order, then
 *  every other resource as it came (newest first). Resources from before
 *  series records (a typed name only) group by name, after the series. */
export function groupLibraryList<T extends Groupable>(list: readonly T[]): LibraryListEntry<T>[] {
  const series = new Map<string, Extract<LibraryListEntry<T>, { kind: "series" }>>();
  const rest: LibraryListEntry<T>[] = [];
  for (const r of list) {
    const key = r.series_id ? `id:${r.series_id}` : seriesKey(r.series_name) ? `name:${seriesKey(r.series_name)}` : null;
    if (!key) { rest.push({ kind: "resource", resource: r }); continue; }
    const have = series.get(key);
    if (have) {
      have.episodes.push(r);
      have.count = Math.max(have.count, r.series_count ?? have.episodes.length);
      continue;
    }
    series.set(key, {
      kind: "series", key, seriesId: r.series_id ?? null,
      name: (r.series_title ?? r.series_name ?? "").trim().replace(/\s+/g, " "),
      count: r.series_count ?? 1, sortOrder: r.series_id ? (r.series_sort_order ?? 0) : Number.MAX_SAFE_INTEGER,
      episodes: [r], first: r,
    });
  }
  const cards = [...series.values()];
  for (const s of cards) { s.episodes = sortEpisodes(s.episodes); s.first = s.episodes[0]; }
  const ordered = cards.map((x, i) => ({ x, i })).sort((a, b) => a.x.sortOrder - b.x.sortOrder || a.i - b.i).map((p) => p.x);
  return [...ordered, ...rest];
}

/** Display orders after moving one item up or down: the item and its
 *  neighbour swap places, and every item gets a distinct order 1, 2, 3…
 *  Returns only the items whose order changes, or [] at either end. */
export function moveInOrder<T extends Ordered>(list: readonly T[], id: string, dir: -1 | 1): { id: string; sort_order: number }[] {
  const sorted = byDisplayOrder(list);
  const i = sorted.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= sorted.length) return [];
  const next = [...sorted];
  [next[i], next[j]] = [next[j], next[i]];
  return next.map((x, k) => ({ id: x.id, sort_order: k + 1 })).filter((x, k) => next[k].sort_order !== x.sort_order);
}

/** The display order for a new series or chapter: after the last one. */
export function nextSortOrder(list: readonly { sort_order: number }[]): number {
  return list.reduce((m, x) => Math.max(m, x.sort_order), 0) + 1;
}

// ---- Cover focus points (20261129160000_flock_library_cover_focus) -----------------------

/** A picture to show, with the spot to keep in view when it's cropped: x, y
 *  0–100 (50, 50 = the middle), and the plain CSS position to start from
 *  before the photo's size is known (FocusImg then centres the spot). */
export type LibraryPic = { url: string; position: string; x: number; y: number };

const clampPct = (v: number) => Math.min(100, Math.max(0, Math.round(v)));

/** "50% 20%" for a focus point; the middle when it isn't set. */
export function focusPosition(x?: number | null, y?: number | null): string {
  const ok = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
  return `${ok(x) ? clampPct(x) : 50}% ${ok(y) ? clampPct(y) : 50}%`;
}

/** A picture from a signed URL and its focus point (none: nothing). */
export function pic(url: string | null | undefined, x?: number | null, y?: number | null): LibraryPic | undefined {
  const ok = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
  return url ? { url, position: focusPosition(x, y), x: ok(x) ? clampPct(x) : 50, y: ok(y) ? clampPct(y) : 50 } : undefined;
}

/** The CSS object-position that puts a focus point in the middle of a frame
 *  the photo fills (object-cover), stopping at the photo's edges so the frame
 *  never shows past them. Plain CSS percentages instead line the point up at
 *  the same relative place in the frame, which in a short, wide frame (the
 *  Library's tiles) pushes a face near the top against the edge and cuts it.
 *  Sizes in any unit; unknown sizes give the plain position. */
export function centredPosition(x: number | null | undefined, y: number | null | undefined, imgW: number, imgH: number, boxW: number, boxH: number): string {
  if (!(imgW > 0 && imgH > 0 && boxW > 0 && boxH > 0)) return focusPosition(x, y);
  const scale = Math.max(boxW / imgW, boxH / imgH);
  const axis = (f: number | null | undefined, size: number, box: number) => {
    const spare = size * scale - box;
    if (spare < 0.5) return 50;
    const want = ((typeof f === "number" && Number.isFinite(f) ? clampPct(f) : 50) / 100) * size * scale - box / 2;
    return (Math.min(spare, Math.max(0, want)) / spare) * 100;
  };
  const r = (v: number) => Math.round(v * 10) / 10;
  return `${r(axis(x, imgW, boxW))}% ${r(axis(y, imgH, boxH))}%`;
}

/** The first picture there is (the fallbacks, in order). */
export function firstPic(...pics: (LibraryPic | null | undefined)[]): LibraryPic | undefined {
  return pics.find((p): p is LibraryPic => !!p && p.url.length > 0);
}

/** Where a tap landed on the photo, as a focus point (0–100 across and down). */
export function focusFromPoint(rect: { left: number; top: number; width: number; height: number }, clientX: number, clientY: number): { x: number; y: number } {
  return {
    x: rect.width > 0 ? clampPct(((clientX - rect.left) / rect.width) * 100) : 50,
    y: rect.height > 0 ? clampPct(((clientY - rect.top) / rect.height) * 100) : 50,
  };
}

/** An arrow key's nudge: 5 points (1 with Shift), never past an edge. */
export function nudgeFocus(v: number | null | undefined, delta: number): number {
  return clampPct((typeof v === "number" ? v : 50) + delta);
}
