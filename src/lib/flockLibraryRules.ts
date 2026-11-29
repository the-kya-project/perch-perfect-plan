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

export type PublishProblem = "title" | "summary" | "topics" | "url" | "video" | "processing";

/** What still stops a draft from being published (the database checks the
 *  same rules, except "processing", which only the editor knows). Empty means
 *  it can go live. A video needs an uploaded video or a web link; an uploaded
 *  one must have finished processing (`videoReady` false = not yet). */
export function publishProblems(
  d: { title: string; summary: string; topics: readonly string[]; resource_type: LibraryResourceType; external_url: string | null; video_ref?: string | null },
  opts: { videoReady?: boolean } = {},
): PublishProblem[] {
  const out: PublishProblem[] = [];
  if (!d.title.trim()) out.push("title");
  if (!d.summary.trim()) out.push("summary");
  if (d.topics.length === 0) out.push("topics");
  if (d.resource_type === "link" && !d.external_url?.trim()) out.push("url");
  if (d.resource_type === "video" && !d.external_url?.trim() && !d.video_ref) out.push("video");
  if (d.video_ref && opts.videoReady === false) out.push("processing");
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
