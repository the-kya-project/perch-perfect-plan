// The Community (Flock) navigation and filters: which tab a URL is, and what
// each screen's chips and sub-tabs are. Pure, so scripts/flock-shell.test.ts
// can pin it. Flock code only: shared care code must never import this file
// (CLAUDE.md, Flock safety rules); it imports only the gate in lib/flock.ts.

import type { TFunction } from "i18next";
import { chapterName } from "./chapterNames";

export { CHAPTER_NAMES, chapterName } from "./chapterNames";
export type FlockTab = "feed" | "journeys" | "library";
/** The Community's tab destinations. "care" (My birds) is last, in the slot
 *  the Community button holds on the care tab bar. Chapter isn't a tab: it
 *  moves into the side menu (backlog CR1, CR2). */
export type FlockDest = FlockTab | "care";

export const FLOCK_DESTS: { key: FlockDest; to: string }[] = [
  { key: "feed", to: "/flock" },
  { key: "journeys", to: "/flock/journeys" },
  { key: "library", to: "/flock/library" },
  { key: "care", to: "/dashboard" },
];

/** The bar and the column, left to right: "add" is the raised gold Add
 *  something button in the middle, a button rather than a tab. */
export type FlockBarItem = FlockDest | "add";
export const FLOCK_BAR: FlockBarItem[] = ["feed", "journeys", "add", "library", "care"];

/** The tab a /flock path belongs to. Chapter, events, members, You and
 *  members' birds light none. Unknown children read as Feed. */
export function destForPath(pathname: string): FlockTab | null {
  if (pathname.startsWith("/flock/journeys")) return "journeys";
  if (pathname.startsWith("/flock/library")) return "library";
  if (pathname.startsWith("/flock/chapter") || pathname.startsWith("/flock/events") || pathname.startsWith("/flock/members")
    || pathname.startsWith("/flock/you") || pathname.startsWith("/flock/birds/")) return null;
  return "feed";
}

/** The desktop frame for every Community screen that isn't the Feed,
 *  Journeys or the Library (backlog CD8): in a desktop window (the `desk:`
 *  variant, lib/duo.ts) the header and body are 672px, the Feed column's
 *  width with its padding, beside the column or sidebar. Nothing else
 *  matches `desk:`, so phones, the Duo and iPads keep their own widths. */
export const FLOCK_DESK_PAGE = "desk:max-w-2xl";

/** The same 672px column for a full-width screen with no frame of its own
 *  (the guidelines walk-through, "learned it!"): padding that keeps its
 *  content inside the middle 672px of a desktop window, and its own padding
 *  (at least 22px) anywhere narrower. `!` because those screens set their
 *  padding inline. */
export const FLOCK_DESK_GUTTER = "desk:px-[max(22px,50%_-_336px)]!";

/** The full screens you read rather than write (a post with its comments, a
 *  comment thread, who reacted): in a desktop window they keep the column or
 *  sidebar beside them (backlog CD8). Writing or editing a post isn't one. */
export function isFlockReadingPath(pathname: string): boolean {
  if (/^\/flock\/post\/(new|[^/]+\/edit)\/?$/.test(pathname)) return false;
  return /^\/flock\/(post|comments|reactions)\/[^/]/.test(pathname);
}

/** Full screens with no tab bar and no column tabs: welcome and setup, and the
 *  start-a-journey flow (pick, set up, known skills), which ends in its own
 *  footer button. */
export function isFlockOnboardingPath(pathname: string): boolean {
  return pathname.startsWith("/flock/welcome") || pathname.startsWith("/flock/setup")
    || pathname.startsWith("/flock/journeys/start") || pathname.startsWith("/flock/journeys/setup")
    || pathname.startsWith("/flock/journeys/known")
    || /^\/flock\/journeys\/[^/]+\/(post|milestone|finished|story|card)(\/|$)/.test(pathname);
}

/** Full screens with no tab bar that still need a finished setup: writing or
 *  editing a post, a post with its comments, a comment thread, who reacted. */
export function isFlockFullScreenPath(pathname: string): boolean {
  return /^\/flock\/(post|comments|reactions)(\/|$)/.test(pathname);
}

/** The tasks that open as a centered dialog in a desktop window (backlog CD5,
 *  components/flock/DeskTask.tsx): writing or editing a post, a pod check-in,
 *  a challenge entry, Post an update, and starting a journey (pick a skill,
 *  what the bird already knows, setup). Everywhere else they stay full screens. */
export function isFlockDialogPath(pathname: string): boolean {
  return /^\/flock\/post\/(new|[^/]+\/edit)\/?$/.test(pathname)
    || /^\/flock\/journeys\/(start|setup|known)\/?$/.test(pathname)
    || /^\/flock\/journeys\/[^/]+\/post\/?$/.test(pathname)
    || /^\/flock\/pods\/[^/]+\/post\/?$/.test(pathname)
    || /^\/flock\/challenges\/[^/]+\/entry\/?$/.test(pathname);
}

/** Old placeholder URLs and where they go now, so nothing 404s. */
export const FLOCK_REDIRECTS = {
  "/flock/spaces": "/flock",
  "/flock/learn": "/flock/library",
} as const;

// ---- Spaces and the Feed's chips -----------------------------------------
// The Feed is one feed for everything; a space narrows it. "everything" is the
// default and is never written to the URL.
export type FlockSpace = "start" | "learn" | "good";
export type TodayFilter = "everything" | FlockSpace;
/** The sheet's order. */
export const FLOCK_SPACES: FlockSpace[] = ["start", "learn", "good"];
/** Today's chips, left to right. */
export const TODAY_FILTERS: TodayFilter[] = ["everything", "learn", "good", "start"];

// ---- Journeys ------------------------------------------------------------
export type JourneysFilter = "for-you" | "following" | "tricks" | "basics";
export const JOURNEYS_FILTERS: JourneysFilter[] = ["for-you", "following", "tricks", "basics"];

// ---- Chapter -------------------------------------------------------------
export type ChapterTab = "posts" | "events" | "resources" | "members";
export const CHAPTER_TABS: ChapterTab[] = ["posts", "events", "resources", "members"];

// ---- Library -------------------------------------------------------------
// The type chips are the library's four resource types (library_resources.
// resource_type); the subject chips are its topics, the same list the
// database allows (20261118120000_flock_library.sql). Keep them in step.
export type LibraryType = "all" | "guides" | "checklists" | "videos" | "links";
export const LIBRARY_TYPES: LibraryType[] = ["all", "guides", "checklists", "videos", "links"];
export type LibraryResourceType = "guide" | "checklist" | "video" | "link";
export const LIBRARY_RESOURCE_TYPES: LibraryResourceType[] = ["guide", "checklist", "video", "link"];
/** A type chip's resource type; "all" is none. */
export function resourceTypeFor(type: LibraryType): LibraryResourceType | null {
  return type === "all" ? null : (type.slice(0, -1) as LibraryResourceType);
}
export type LibrarySubject = "foraging" | "diet" | "training" | "hormones" | "conservation";
export const LIBRARY_SUBJECTS: LibrarySubject[] = ["foraging", "diet", "training", "hormones", "conservation"];
/** The Filters sheet's types (backlog CR9): every type chip but "all". */
export type LibraryFilterType = Exclude<LibraryType, "all">;
export const LIBRARY_FILTER_TYPES: LibraryFilterType[] = ["guides", "checklists", "videos", "links"];
/** The Library's sorts (flock_library_search_many's p_sort). */
export type LibrarySort = "newest" | "oldest" | "az";
export const LIBRARY_SORTS: LibrarySort[] = ["newest", "oldest", "az"];

/** Several allowed values from one URL param ("guides,videos"), in the list's
 *  own order with repeats and unknown values dropped. An old single value
 *  ("?type=videos") reads as a list of one; nothing allowed is undefined. */
export function pickList<T extends string>(value: unknown, allowed: readonly T[]): T[] | undefined {
  const parts = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : [];
  const have = new Set(parts.filter((p): p is string => typeof p === "string").map((p) => p.trim()));
  const out = allowed.filter((a) => have.has(a));
  return out.length > 0 ? out : undefined;
}

/** A list back into one URL param, or nothing when it's empty. */
export function listParam<T extends string>(values: readonly T[] | undefined): string | undefined {
  return values && values.length > 0 ? values.join(",") : undefined;
}

/** One allowed value from a URL search param, else the default (bad or old
 *  links never break a screen). */
export function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** Like pick, but "no subject" is a real state. */
export function pickOptional<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}

/** A search box's text from the URL: trimmed to 100 characters, never a crash. */
export function pickQuery(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const q = value.slice(0, 100);
  return q.trim() ? q : undefined;
}

/** "Great Lakes · IL · IN · MI · OH"; just the name when there are no states.
 *  With `t`, the name is in the reader's language (state codes stay as they are). */
export function chapterLine(name: string, states: readonly string[] | null | undefined, t?: TFunction): string {
  return [t ? chapterName(t, name) : name, ...(states ?? [])].join(" · ");
}
