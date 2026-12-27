// The Flock library (20261118120000_flock_library.sql). Flock code only:
// imported by the Library screens and /admin/library, never by shared code.
//
// Members read through flock_library_search_many / flock_library_resource
// (SECURITY INVOKER, so the table's RLS decides); admins read and write the
// table directly, which RLS allows only for admins. Files live in the private
// 'flock-library' bucket; storage signs a one-hour link only for someone its
// read policy lets see the file (admins, or a reader for a published resource).
import { flockRefused } from "@/lib/flockRefusal";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AvatarError, reencodeJpeg } from "@/lib/flockAvatar";
import { LIBRARY_RESOURCE_TYPES, LIBRARY_SUBJECTS, type LibraryResourceType, type LibrarySort, type LibrarySubject } from "@/lib/flockNav";
import { getLibraryUploadStatus, getLibraryVideos, type LibraryVideo } from "@/lib/libraryVideo.functions";
export {
  normalizeUrl, publishProblems, speciesFromText, episodeFromText, videoFileProblem, groupLibraryResults, nextEpisode, sortEpisodes,
  LIBRARY_VIDEO_MAX_BYTES, LIBRARY_VIDEO_MAX_SECONDS, type PublishProblem, type VideoFileProblem, type LibraryListItem,
  groupLibraryList, seriesSections, readingOrder, nextInSeries, firstPicture, byDisplayOrder, moveInOrder, nextSortOrder,
  thumbnailAt, thumbSeconds, clockTime, LIBRARY_THUMB_DEFAULT_SECONDS, type LibraryListEntry, type SeriesSection,
  focusPosition, pic, firstPic, focusFromPoint, nudgeFocus, type LibraryPic,
} from "@/lib/flockLibraryRules";
import { moveInOrder as moveInOrderRule, nextSortOrder as nextSortOrderRule } from "@/lib/flockLibraryRules";
export type { LibraryVideo } from "@/lib/libraryVideo.functions";

const sb = supabase as any;
const BUCKET = "flock-library";
function must<T>(r: { data: T; error: unknown }): T {
  if (r.error) throw flockRefused(r.error);
  return r.data;
}
const asArray = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export type LibraryStatus = "draft" | "published";

/** One row in the Library list. */
export type LibraryCard = {
  id: string; title: string; summary: string; resource_type: LibraryResourceType;
  topics: LibrarySubject[]; species: string[]; cover_path: string | null;
  has_attachment: boolean; vet_reviewed: boolean; published_at: string | null;
  /** An uploaded video (20261129003000_flock_library_videos). */
  has_video: boolean; series_name: string | null; episode_number: number | null;
  /** Published episodes in its series (search results only). */
  series_count?: number | null;
  /** Its series record and chapter (20261129120000_flock_library_series_chapters). */
  series_id?: string | null; chapter_id?: string | null;
  /** Search results only: the series' title, cover, display order, and the
   *  pictures its card falls back to. */
  series_title?: string | null; series_cover_path?: string | null; series_sort_order?: number | null;
  series_first_chapter_cover_path?: string | null; series_first_episode_id?: string | null;
  series_first_episode_cover_path?: string | null; series_first_episode_has_video?: boolean;
  /** Cover focus points, 0–100 across and down; null = the middle
   *  (20261129160000_flock_library_cover_focus). */
  cover_focus_x?: number | null; cover_focus_y?: number | null;
  series_cover_focus_x?: number | null; series_cover_focus_y?: number | null;
  series_first_chapter_cover_focus_x?: number | null; series_first_chapter_cover_focus_y?: number | null;
  series_first_episode_cover_focus_x?: number | null; series_first_episode_cover_focus_y?: number | null;
};

/** A series record. */
export type LibrarySeries = { id: string; title: string; summary: string; description: string; cover_path: string | null; sort_order: number; cover_focus_x: number | null; cover_focus_y: number | null };
/** A chapter of a series. */
export type LibraryChapter = { id: string; series_id: string; title: string; summary: string; cover_path: string | null; sort_order: number; cover_focus_x: number | null; cover_focus_y: number | null };
/** A series page: the series, its chapters (readers get only those with a
 *  published episode), and its published episodes. */
export type LibrarySeriesDetail = { series: LibrarySeries; chapters: LibraryChapter[]; episodes: LibraryCard[] };

/** A whole resource, as the detail page shows it. */
export type LibraryResource = {
  id: string; title: string; summary: string; body: string; resource_type: LibraryResourceType;
  topics: LibrarySubject[]; species: string[]; cover_path: string | null; external_url: string | null;
  attachment_path: string | null; vet_reviewed: boolean; vet_reviewer: string | null; vet_reviewed_on: string | null;
  published_at: string | null; updated_at: string | null;
  has_video: boolean; series_name: string | null; episode_number: number | null;
  series_id: string | null; chapter_id: string | null; chapter_title: string | null;
  cover_focus_x: number | null; cover_focus_y: number | null;
};

/** What the admin editor holds; also previewed with the member view. */
export type ResourceDraft = Omit<LibraryResource, "id" | "published_at" | "updated_at" | "has_video" | "chapter_title"> & {
  id: string | null; status: LibraryStatus; published_at: string | null; updated_at: string | null;
  /** "cfstream:<uid>" of an uploaded video, admins only. */
  video_ref: string | null;
  /** Seconds into the uploaded video its picture comes from; null = 3 s. */
  video_thumb_seconds: number | null;
};

export const libraryKeys = {
  all: ["flock", "library"] as const,
  search: (q: string, types: string, topics: string, sort: string) => ["flock", "library", "search", q, types, topics, sort] as const,
  resource: (id: string) => ["flock", "library", "resource", id] as const,
  files: (paths: string[]) => ["flock", "library", "files", ...paths] as const,
  series: (name: string) => ["flock", "library", "series", name.toLowerCase()] as const,
  seriesDetail: (id: string) => ["flock", "library", "seriesDetail", id] as const,
  seriesByName: (name: string) => ["flock", "library", "seriesByName", name.toLowerCase()] as const,
  adminSeries: ["flock", "library", "admin", "series"] as const,
  videos: (ids: string[]) => ["flock", "library", "videos", ...ids] as const,
  upload: (uid: string) => ["flock", "library", "upload", uid] as const,
  admin: ["flock", "library", "admin"] as const,
  adminOne: (id: string) => ["flock", "library", "admin", id] as const,
};

const cleanTopics = (v: unknown): LibrarySubject[] => asArray<string>(v).filter((t): t is LibrarySubject => (LIBRARY_SUBJECTS as string[]).includes(t));
const cleanType = (v: unknown): LibraryResourceType => ((LIBRARY_RESOURCE_TYPES as unknown[]).includes(v) ? (v as LibraryResourceType) : "guide");
const cleanCard = (r: any): LibraryCard => ({
  ...r, resource_type: cleanType(r.resource_type), topics: cleanTopics(r.topics), species: asArray<string>(r.species),
  has_video: r.has_video === true, series_name: typeof r.series_name === "string" && r.series_name.trim() ? r.series_name : null,
  episode_number: Number.isInteger(r.episode_number) ? r.episode_number : null,
  series_count: Number.isInteger(r.series_count) ? r.series_count : null,
  series_id: typeof r.series_id === "string" ? r.series_id : null,
  chapter_id: typeof r.chapter_id === "string" ? r.chapter_id : null,
  series_sort_order: Number.isInteger(r.series_sort_order) ? r.series_sort_order : null,
  series_first_episode_has_video: r.series_first_episode_has_video === true,
});
const focus = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const cleanSeries = (r: any): LibrarySeries => ({
  id: r.id, title: r.title ?? "", summary: r.summary ?? "", description: r.description ?? "",
  cover_path: r.cover_path ?? null, sort_order: Number.isInteger(r.sort_order) ? r.sort_order : 0,
  cover_focus_x: focus(r.cover_focus_x), cover_focus_y: focus(r.cover_focus_y),
});
const cleanChapter = (r: any, seriesId: string): LibraryChapter => ({
  id: r.id, series_id: r.series_id ?? seriesId, title: r.title ?? "", summary: r.summary ?? "",
  cover_path: r.cover_path ?? null, sort_order: Number.isInteger(r.sort_order) ? r.sort_order : 0,
  cover_focus_x: focus(r.cover_focus_x), cover_focus_y: focus(r.cover_focus_y),
});

// ---- Members ----------------------------------------------------------------

/** Published resources matching the search, any of the types and any of the
 *  subjects (empty = any), in the chosen order (flock_library_search_many,
 *  backlog CR9). The Library and its Filters sheet's live count both ask. */
export function useLibrarySearch(input: { q?: string; types: LibraryResourceType[]; topics: LibrarySubject[]; sort: LibrarySort }) {
  const q = input.q?.trim() ?? "";
  const types = [...input.types].sort();
  const topics = [...input.topics].sort();
  return useQuery({
    queryKey: libraryKeys.search(q, types.join(","), topics.join(","), input.sort),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
    queryFn: async (): Promise<LibraryCard[]> => asArray<LibraryCard>(must(await sb.rpc("flock_library_search_many", {
      p_q: q || null, p_types: types.length ? types : null, p_topics: topics.length ? topics : null, p_sort: input.sort,
    }))).map(cleanCard),
  });
}

/** The published episodes of one series, in order (flock_library_series). */
export function useLibrarySeries(name: string | null | undefined) {
  const n = (name ?? "").trim();
  return useQuery({
    queryKey: libraryKeys.series(n),
    enabled: n.length > 0,
    staleTime: 60_000,
    queryFn: async (): Promise<LibraryCard[]> => asArray<any>(must(await sb.rpc("flock_library_series", { p_name: n }))).map(cleanCard),
  });
}

/** One series page (flock_library_series_detail). null: not visible. */
export function useLibrarySeriesDetail(id: string | null | undefined) {
  return useQuery({
    queryKey: libraryKeys.seriesDetail(id ?? ""),
    enabled: !!id,
    staleTime: 60_000,
    queryFn: async (): Promise<LibrarySeriesDetail | null> => {
      const j = must(await sb.rpc("flock_library_series_detail", { p_id: id }));
      if (!j || typeof j !== "object") return null;
      const series = cleanSeries(j);
      return {
        series,
        chapters: asArray<any>((j as any).chapters).map((c) => cleanChapter(c, series.id)),
        episodes: asArray<any>((j as any).episodes).map(cleanCard),
      };
    },
  });
}

/** An old series link's name (?name=) to its series record, or null. */
export function useLibrarySeriesIdByName(name: string | null | undefined) {
  const n = (name ?? "").trim();
  return useQuery({
    queryKey: libraryKeys.seriesByName(n),
    enabled: n.length > 0,
    staleTime: 60_000,
    queryFn: async (): Promise<string | null> => {
      const v = must(await sb.rpc("flock_library_series_id", { p_name: n }));
      return typeof v === "string" ? v : null;
    },
  });
}

const hasProcessing = (v: LibraryVideo[] | undefined) => (v ?? []).some((x) => x.status === "processing");

/** Signed playback for resources' uploaded videos, keyed by resource id. The
 *  server reads the resources as the caller, so a resource they may not read
 *  has no entry. Asked again every 10 s while one is still processing. */
export function useLibraryVideos(ids: (string | null | undefined)[]) {
  const list = [...new Set(ids.filter((p): p is string => !!p))].sort();
  return useQuery({
    queryKey: libraryKeys.videos(list),
    enabled: list.length > 0,
    staleTime: 50 * 60_000,
    refetchInterval: (q) => (hasProcessing(q.state.data as LibraryVideo[] | undefined) ? 10_000 : false),
    queryFn: async (): Promise<LibraryVideo[]> => getLibraryVideos({ data: { ids: list } }),
    select: (rows): Record<string, LibraryVideo> => Object.fromEntries(rows.map((v) => [v.id, v])),
  });
}

/** The editor's own upload, saved or not, by uid. Asked again every 5 s while
 *  Cloudflare is preparing it. */
export function useLibraryUploadStatus(videoRef: string | null) {
  const uid = videoRef?.startsWith("cfstream:") ? videoRef.slice("cfstream:".length) : null;
  return useQuery({
    queryKey: libraryKeys.upload(uid ?? ""),
    enabled: !!uid,
    staleTime: 50 * 60_000,
    refetchInterval: (q) => ((q.state.data as LibraryVideo | undefined)?.status === "processing" ? 5_000 : false),
    queryFn: async (): Promise<LibraryVideo> => getLibraryUploadStatus({ data: { uid: uid! } }),
  });
}

export function useLibraryResource(id: string) {
  return useQuery({
    queryKey: libraryKeys.resource(id),
    staleTime: 60_000,
    queryFn: async (): Promise<LibraryResource | null> => {
      const row = asArray<LibraryResource>(must(await sb.rpc("flock_library_resource", { p_id: id })))[0];
      if (!row) return null;
      const { has_video, series_name, episode_number, resource_type, topics, species, series_id, chapter_id } = cleanCard(row);
      return {
        ...row, body: row.body ?? "", has_video, series_name, episode_number, resource_type, topics, species,
        series_id: series_id ?? null, chapter_id: chapter_id ?? null, chapter_title: (row as any).chapter_title ?? null,
        cover_focus_x: focus((row as any).cover_focus_x), cover_focus_y: focus((row as any).cover_focus_y),
      };
    },
  });
}

/** One-hour signed links for covers and PDFs, keyed by path. A path the
 *  caller may not read simply has no link. */
export function useLibraryFileUrls(paths: (string | null | undefined)[]) {
  const list = [...new Set(paths.filter((p): p is string => !!p))].sort();
  return useQuery({
    queryKey: libraryKeys.files(list),
    enabled: list.length > 0,
    staleTime: 50 * 60_000,
    queryFn: async (): Promise<Record<string, string>> => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(list, 3600);
      if (error) return {};
      const out: Record<string, string> = {};
      for (const d of data ?? []) if (d.path && d.signedUrl && !d.error) out[d.path] = d.signedUrl;
      return out;
    },
  });
}

// ---- Checklist ticks (this device only) ----------------------------------------------

const TICKS = (id: string) => `kya_library_ticks:${id}`;
export function loadTicks(id: string): number[] {
  try { return asArray<number>(JSON.parse(localStorage.getItem(TICKS(id)) ?? "[]")).filter((n) => Number.isInteger(n)); } catch { return []; }
}
export function saveTicks(id: string, ticks: number[]): void {
  try { localStorage.setItem(TICKS(id), JSON.stringify(ticks)); } catch { /* private mode etc. */ }
}

// ---- Admin --------------------------------------------------------------------------

const ADMIN_COLUMNS = "id, title, summary, body, resource_type, topics, species, cover_path, external_url, attachment_path, status, vet_reviewed, vet_reviewer, vet_reviewed_on, published_at, updated_at, video_ref, series_name, episode_number, series_id, chapter_id, video_thumb_seconds, cover_focus_x, cover_focus_y";

const toDraft = (r: any): ResourceDraft => ({
  ...r, summary: r.summary ?? "", body: r.body ?? "", resource_type: cleanType(r.resource_type),
  topics: cleanTopics(r.topics), species: asArray<string>(r.species), status: r.status === "published" ? "published" : "draft",
  video_ref: r.video_ref ?? null, series_name: r.series_name ?? null, episode_number: Number.isInteger(r.episode_number) ? r.episode_number : null,
  series_id: r.series_id ?? null, chapter_id: r.chapter_id ?? null,
  video_thumb_seconds: r.video_thumb_seconds == null ? null : Number(r.video_thumb_seconds),
  cover_focus_x: focus(r.cover_focus_x), cover_focus_y: focus(r.cover_focus_y),
});

export function emptyDraft(): ResourceDraft {
  return {
    id: null, title: "", summary: "", body: "", resource_type: "guide", topics: [], species: [], cover_path: null, external_url: null,
    attachment_path: null, status: "draft", vet_reviewed: false, vet_reviewer: null, vet_reviewed_on: null, published_at: null, updated_at: null,
    video_ref: null, series_name: null, episode_number: null, series_id: null, chapter_id: null, video_thumb_seconds: null,
    cover_focus_x: null, cover_focus_y: null,
  };
}

export function useAdminLibrary(enabled: boolean) {
  return useQuery({
    queryKey: libraryKeys.admin,
    enabled,
    queryFn: async (): Promise<ResourceDraft[]> =>
      asArray<any>(must(await sb.from("library_resources").select(ADMIN_COLUMNS).order("updated_at", { ascending: false }))).map(toDraft),
  });
}

export function useAdminResource(id: string | null, enabled: boolean) {
  return useQuery({
    queryKey: libraryKeys.adminOne(id ?? "new"),
    enabled: enabled && !!id,
    queryFn: async (): Promise<ResourceDraft | null> => {
      const row = asArray<any>(must(await sb.from("library_resources").select(ADMIN_COLUMNS).eq("id", id)))[0];
      return row ? toDraft(row) : null;
    },
  });
}

export function useInvalidateLibrary() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: libraryKeys.all });
}

/** Create (no id) or update a resource. Returns its id. */
export async function saveResource(d: ResourceDraft): Promise<string> {
  const row = {
    title: d.title.trim(), summary: d.summary.trim(), body: d.body, resource_type: d.resource_type, topics: d.topics, species: d.species,
    cover_path: d.cover_path, external_url: d.external_url?.trim() || null,
    cover_focus_x: d.cover_path ? d.cover_focus_x : null, cover_focus_y: d.cover_path ? d.cover_focus_y : null, attachment_path: d.attachment_path, status: d.status,
    vet_reviewed: d.vet_reviewed, vet_reviewer: d.vet_reviewer?.trim() || null, vet_reviewed_on: d.vet_reviewed_on || null,
    video_ref: d.video_ref, video_thumb_seconds: d.video_ref ? d.video_thumb_seconds : null,
    // The series record decides the series name (a trigger mirrors its title).
    series_id: d.series_id, chapter_id: d.series_id ? d.chapter_id : null,
    series_name: d.series_id ? d.series_name : null, episode_number: d.series_id ? d.episode_number : null,
  };
  if (d.id) {
    must(await sb.from("library_resources").update(row).eq("id", d.id));
    return d.id;
  }
  const created = asArray<{ id: string }>(must(await sb.from("library_resources").insert(row).select("id")))[0];
  if (!created) throw new Error("not saved");
  return created.id;
}

export async function deleteResource(d: Pick<ResourceDraft, "id" | "cover_path" | "attachment_path" | "video_ref">): Promise<void> {
  if (!d.id) return;
  must(await sb.from("library_resources").delete().eq("id", d.id));
  await removeLibraryFiles([d.cover_path, d.attachment_path]);
  await removeLibraryVideos([d.video_ref]);
}

/** Videos no resource points at any more. Best effort: the server leaves
 *  alone any video a resource still uses. */
export async function removeLibraryVideos(refs: (string | null | undefined)[]): Promise<void> {
  const { deleteLibraryVideo } = await import("@/lib/libraryVideo.functions");
  await Promise.all(refs
    .filter((r): r is string => !!r && r.startsWith("cfstream:"))
    .map((r) => deleteLibraryVideo({ data: { uid: r.slice("cfstream:".length) } }).catch(() => undefined)));
}

/** Files no resource points at any more (replaced or deleted). Best effort. */
export async function removeLibraryFiles(paths: (string | null | undefined)[]): Promise<void> {
  const list = paths.filter((p): p is string => !!p);
  if (list.length) await supabase.storage.from(BUCKET).remove(list).then(() => undefined, () => undefined);
}

export class LibraryFileError extends Error {}
export const PDF_MAX_BYTES = 25 * 1024 * 1024; // the bucket's limit

/** A cover, redrawn as a new JPEG (no EXIF/GPS), at most 1600px and 2 MB. */
export async function uploadCover(file: File): Promise<string> {
  let blob: Blob;
  try { blob = await reencodeJpeg(file, 1600, 2 * 1024 * 1024); }
  catch (e) { throw new LibraryFileError(e instanceof AvatarError ? e.message : "We couldn't read that photo. Try a JPEG or PNG."); }
  const path = `covers/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw new LibraryFileError("We couldn't save that photo. Try again.");
  return path;
}

/** A PDF, uploaded as it is (up to 25 MB). */
export async function uploadPdf(file: File): Promise<string> {
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!isPdf) throw new LibraryFileError("That isn't a PDF. Choose a .pdf file.");
  if (file.size > PDF_MAX_BYTES) throw new LibraryFileError("That PDF is over 25 MB. Try a smaller one.");
  const path = `files/${crypto.randomUUID()}.pdf`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: "application/pdf", upsert: false });
  if (error) throw new LibraryFileError("We couldn't save that PDF. Try again.");
  return path;
}

// ---- Video upload (admins) --------------------------------------------------------------

export class UploadCancelled extends Error {
  constructor() { super("cancelled"); }
}

/** Best-effort read of a video file's length in seconds; null if unreadable. */
export function readVideoSeconds(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    try {
      const url = URL.createObjectURL(file);
      const v = document.createElement("video");
      v.preload = "metadata";
      const done = (n: number | null) => { URL.revokeObjectURL(url); resolve(n); };
      v.onloadedmetadata = () => done(Number.isFinite(v.duration) ? v.duration : null);
      v.onerror = () => done(null);
      window.setTimeout(() => done(null), 8000);
      v.src = url;
    } catch { resolve(null); }
  });
}

/** Upload a library video to Cloudflare Stream through a resumable (tus)
 *  direct upload, as journal clips do, with the library's own limits. Returns
 *  "cfstream:<uid>". `onStart` hands back a cancel. */
export async function uploadLibraryVideo(
  file: File,
  onProgress: (ratio: number) => void,
  onStart?: (cancel: () => void) => void,
): Promise<string> {
  const { createLibraryVideoUpload } = await import("@/lib/libraryVideo.functions");
  const { uploadURL, uid } = await createLibraryVideoUpload({ data: { uploadLength: file.size } });
  // tus loads only when an upload starts.
  const tus = await import("tus-js-client");
  await new Promise<void>((resolve, reject) => {
    const upload = new tus.Upload(file, {
      uploadUrl: uploadURL,
      endpoint: uploadURL,
      // A multiple of 256 KiB (Cloudflare's rule); bigger than clips' 16 MB
      // because library videos run to 2 GB.
      chunkSize: 32 * 1024 * 1024,
      retryDelays: [0, 1000, 3000, 5000, 10000, 20000, 30000],
      removeFingerprintOnSuccess: true,
      onError: (err) => reject(err instanceof Error ? err : new Error(String(err))),
      onProgress: (sent, total) => { if (total > 0) onProgress(sent / total); },
      onSuccess: () => resolve(),
    });
    upload.start();
    onStart?.(() => {
      void upload.abort(true).catch(() => {});
      reject(new UploadCancelled());
    });
  }).catch(async (e) => {
    // Nothing points at a cancelled or failed upload: remove it.
    await removeLibraryVideos([`cfstream:${uid}`]);
    throw e;
  });
  return `cfstream:${uid}`;
}

// ---- Series and chapters (admins) ------------------------------------------------------

/** Every series with all its chapters, in display order (admins: RLS). */
export type AdminSeries = LibrarySeries & { chapters: LibraryChapter[] };

export function useAdminSeries(enabled: boolean) {
  return useQuery({
    queryKey: libraryKeys.adminSeries,
    enabled,
    queryFn: async (): Promise<AdminSeries[]> => {
      const rows = asArray<any>(must(await sb.from("library_series")
        .select("id, title, summary, description, cover_path, cover_focus_x, cover_focus_y, sort_order, library_chapters(id, series_id, title, summary, cover_path, cover_focus_x, cover_focus_y, sort_order, created_at)")
        .order("sort_order").order("created_at")));
      return rows.map((r) => ({
        ...cleanSeries(r),
        chapters: [...asArray<any>(r.library_chapters)]
          .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || String(a.created_at).localeCompare(String(b.created_at)))
          .map((c) => cleanChapter(c, r.id)),
      }));
    },
  });
}

export type SeriesInput = { id: string | null; title: string; summary: string; description: string; cover_path: string | null; cover_focus_x: number | null; cover_focus_y: number | null; sort_order: number };
export type ChapterInput = { id: string | null; series_id: string; title: string; summary: string; cover_path: string | null; cover_focus_x: number | null; cover_focus_y: number | null; sort_order: number };

/** Create (no id) or update a series. Returns its id. */
export async function saveSeries(d: SeriesInput): Promise<string> {
  const row = {
    title: d.title.trim(), summary: d.summary.trim(), description: d.description.trim(), cover_path: d.cover_path, sort_order: d.sort_order,
    cover_focus_x: d.cover_path ? d.cover_focus_x : null, cover_focus_y: d.cover_path ? d.cover_focus_y : null,
  };
  if (d.id) { must(await sb.from("library_series").update(row).eq("id", d.id)); return d.id; }
  const created = asArray<{ id: string }>(must(await sb.from("library_series").insert(row).select("id")))[0];
  if (!created) throw new Error("not saved");
  return created.id;
}

/** Create (no id) or update a chapter. Returns its id. */
export async function saveChapter(d: ChapterInput): Promise<string> {
  const row = {
    title: d.title.trim(), summary: d.summary.trim(), cover_path: d.cover_path, sort_order: d.sort_order,
    cover_focus_x: d.cover_path ? d.cover_focus_x : null, cover_focus_y: d.cover_path ? d.cover_focus_y : null,
  };
  if (d.id) { must(await sb.from("library_chapters").update(row).eq("id", d.id)); return d.id; }
  const created = asArray<{ id: string }>(must(await sb.from("library_chapters").insert({ ...row, series_id: d.series_id }).select("id")))[0];
  if (!created) throw new Error("not saved");
  return created.id;
}

/** Remove an empty series or chapter (the database refuses one with a
 *  resource in it), then its cover. */
export async function deleteSeries(s: { id: string; cover_path: string | null; chapters: { cover_path: string | null }[] }): Promise<void> {
  must(await sb.from("library_series").delete().eq("id", s.id));
  await removeLibraryFiles([s.cover_path, ...s.chapters.map((c) => c.cover_path)]);
}
export async function deleteChapter(c: { id: string; cover_path: string | null }): Promise<void> {
  must(await sb.from("library_chapters").delete().eq("id", c.id));
  await removeLibraryFiles([c.cover_path]);
}

/** Move a series or chapter up (-1) or down (1) among its neighbours. */
export async function moveLibraryItem(table: "library_series" | "library_chapters", list: { id: string; sort_order: number }[], id: string, dir: -1 | 1): Promise<void> {
  for (const u of moveInOrderRule(list, id, dir)) must(await sb.from(table).update({ sort_order: u.sort_order }).eq("id", u.id));
}

export const newSortOrder = nextSortOrderRule;

/** The database's words for a series or chapter that still holds resources. */
export const isStillInUse = (e: unknown) => (e as { code?: string } | null)?.code === "23503";
