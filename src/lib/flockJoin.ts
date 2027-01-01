// Joining the Flock (payments plan build C). Flock code only: the /flock
// layout, the join screen and the guidelines page import this; shared code
// never does.
//
// The database decides everything (20261122100000_flock_open_to_members.sql):
// flock_enabled() says whether the door is open to you, flock_my_access()
// where you stand, flock_agree() records your chapter and "I'm 18 or older"
// (the guidelines themselves are agreed in the walk-through, src/flock/guidelines/), and flock_join() answers 'member' (you can use the
// Flock now) or 'trial_needed'. Then the join step shows the memberships,
// and the Stripe trial (no card) starts only from its confirmation
// (JoinConfirm.tsx). There are no free-season rows any more.
import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getLocalUser } from "@/integrations/supabase/currentUser";
import { FLOCK_GUIDELINES_VERSION } from "./flockGuidelines";
import { joinSource, trackFlockJoined, type JoinSource } from "./flockAnalytics";

const sb = supabase as any;

export type FlockAccess = {
  member_now: boolean;
  has_membership: boolean;
  agreed: boolean;
  is_admin: boolean;
  guidelines_version: string;
  opens_at: string | null;
  season_ends_at: string | null;
};

/** Called only once flock_enabled() is true (the /flock layout's guard), so
 *  free users with the members switch off never make this call. */
export const FLOCK_ACCESS_QUERY = {
  queryKey: ["flock", "access"] as const,
  staleTime: 60_000,
  queryFn: readAccess,
};

async function readAccess(): Promise<FlockAccess | null> {
  const { data, error } = await sb.rpc("flock_my_access");
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as FlockAccess | undefined;
  return row ?? null;
}

/** Have they chosen a chapter, asked right before a membership is offered? A
 *  read that fails is "failed", never a yes, and isn't kept: trying again asks
 *  again. */
export async function checkChapter(qc: QueryClient): Promise<"chosen" | "needed" | "failed"> {
  const settled = (a: FlockAccess | null | undefined) => !!a && (a.agreed || a.is_admin);
  if (settled(qc.getQueryData<FlockAccess | null>(FLOCK_ACCESS_QUERY.queryKey))) return "chosen";
  const access = await readAccess().catch(() => null);
  if (!access) return "failed";
  qc.setQueryData(FLOCK_ACCESS_QUERY.queryKey, access);
  return settled(access) ? "chosen" : "needed";
}

/** Has this person been through the join step (chapter and 18+)? Not the same as
 *  access.agreed, which is also false for a member who has new guidelines to
 *  agree to. */
export const JOIN_RECORD_QUERY = {
  queryKey: ["flock", "join-record"] as const,
  staleTime: 60_000,
  queryFn: async (): Promise<boolean> => {
    const { data: u } = await getLocalUser();
    if (!u.user) return false;
    const { data, error } = await sb.from("flock_agreements").select("guidelines_version")
      .eq("user_id", u.user.id).eq("guidelines_version", FLOCK_GUIDELINES_VERSION).limit(1);
    if (error) throw error;
    return (data ?? []).length > 0;
  },
};

/** The region chosen with a founding spot, so the join step doesn't ask again. */
export const FOUNDING_REGION_QUERY = {
  queryKey: ["flock", "founding-region"] as const,
  staleTime: 60_000,
  queryFn: async (): Promise<string | null> => {
    const { data: u } = await getLocalUser();
    if (!u.user) return null;
    const { data, error } = await sb.from("founding_claims").select("region_slug").eq("user_id", u.user.id).maybeSingle();
    if (error) throw error;
    return (data?.region_slug as string | undefined) ?? null;
  },
};

/** Nothing to join, because memberships are switched off: the join step's "The
 *  Flock isn't open to new members yet." A read that failed isn't a no. */
export function membershipsClosed(billing: { enabled: boolean } | null | undefined): boolean {
  return billing?.enabled === false;
}

/** What a founder's confirmation page offers: "member" goes in, "open" joins,
 *  "closed" waits for our email. By the join step's own rule, so the button
 *  never says one thing and that page another: anyone the Flock is open to
 *  (flock_my_access() answers only for them) may join, whatever opening day
 *  says, unless they've joined and are waiting for it (JoinWaiting) or there's
 *  no membership to start. */
export function foundingDoor(access: FlockAccess | null | undefined, billing: { enabled: boolean } | null | undefined, now: Date = new Date()): "member" | "open" | "closed" {
  if (!access) return "closed";
  if (access.agreed && access.member_now) return "member";
  if (isWaitingForOpening(access, now)) return "closed";
  return !access.has_membership && membershipsClosed(billing) ? "closed" : "open";
}

/** Where the guidelines walk-through goes back to: the rescue code form, or a
 *  join link that carries something (?source=, ?plan=, ?promo=). Anything else
 *  goes where joinRedirect says. Kept in the walk-through's address (?next=), so
 *  only these two paths are ever accepted. */
export function walkthroughNext(pathname: string, searchStr: string): string | undefined {
  return cleanWalkthroughNext(pathname === "/flock/join" && !searchStr ? undefined : `${pathname}${searchStr}`);
}
export function cleanWalkthroughNext(v: unknown): string | undefined {
  return typeof v === "string" && v.length <= 300 && /^\/flock\/(rescue|join)(\?[^#\s]*)?$/.test(v) ? v : undefined;
}

/** Do they still have to give a name? True for a founder or member with no name,
 *  or whose stored one was made from their email (20261229173431). */
export const FLOCK_NAME_QUERY = {
  queryKey: ["flock", "name-needed"] as const,
  staleTime: Infinity,
  retry: false,
  queryFn: async (): Promise<boolean> => {
    const { data, error } = await sb.rpc("flock_name_needed");
    if (error) throw error;
    return data === true;
  },
};

/** The name members see, picked by the person. */
export async function saveMemberName(name: string): Promise<void> {
  const { error } = await sb.rpc("flock_set_name", { p_name: name.trim() });
  if (error) throw error;
}

/** Paths a person who hasn't finished joining may open inside /flock: the
 *  join step, the guidelines, the rescue code form (backlog 1.16) and
 *  Membership and billing. */
export function isJoinPath(pathname: string): boolean {
  // Membership and billing too: a paused membership (trial ended with no card)
  // adds its card there (trial-first billing, Nov 30, 2026).
  return pathname === "/flock/you/membership" || pathname === "/flock/join" || pathname.startsWith("/flock/join/") || pathname === "/flock/guidelines" || isRescuePath(pathname);
}

/** The rescue code form, which always renders without the member chrome. */
export function isRescuePath(pathname: string): boolean {
  return pathname === "/flock/rescue" || pathname.startsWith("/flock/rescue/");
}

/** Where the layout sends someone: null to let them in. Admins are never
 *  held at the door (they use the Flock before opening day). */
export function joinRedirect(access: FlockAccess | null, pathname: string): "/flock/join" | "/dashboard" | null {
  if (!access) return "/dashboard";
  if (access.is_admin) return null;
  if (access.agreed && access.member_now) return null;
  return isJoinPath(pathname) ? null : "/flock/join";
}

/** Joined before opening day, with a membership that hasn't started. A paused,
 *  unpaid or ended one isn't this: flock_my_access() gives those
 *  has_membership false. Nor is a gift that starts later still (at the free
 *  season's end) once the Flock is open: that person can join like anyone. */
export function isWaitingForOpening(access: FlockAccess | null | undefined, now: Date = new Date()): boolean {
  if (!access || !access.agreed || !access.has_membership || access.member_now) return false;
  return !access.opens_at || new Date(access.opens_at) > now;
}

/** Where the join step goes once joining is done: null to stay and show "The
 *  Flock opens on …"; Membership and billing for someone with no membership
 *  that counts (paused: they add a card there). */
export function afterJoin(access: FlockAccess | null | undefined, now: Date = new Date()): "/flock" | "/flock/you/membership" | null {
  if (access?.member_now) return "/flock";
  return isWaitingForOpening(access, now) ? null : "/flock/you/membership";
}

export type JoinResult = "member" | "trial_needed";

export type JoinError = "adult_required" | "guidelines_outdated" | "unknown_region" | "not_open" | "name_required" | "closed" | "other";

export function joinErrorKind(e: unknown): JoinError {
  const msg = String((e as { message?: string })?.message ?? "");
  for (const k of ["adult_required", "guidelines_outdated", "unknown_region", "not_open", "name_required"] as const) {
    if (msg.includes(k)) return k;
  }
  if ((e as { code?: string })?.code === "42501") return "closed";
  return "other";
}

/** Agree, then join. Starts no membership: "trial_needed" means they choose one
 *  next. Where they came from is recorded once they're a member (trackJoined). */
export async function agreeAndJoin(input: {
  region: string;
  displayName: string;
  adult: boolean;
  source: JoinSource | string | undefined;
}): Promise<JoinResult> {
  if (!input.adult) throw new Error("adult_required");
  const source = joinSource(input.source);
  const a = await sb.rpc("flock_agree", {
    p_region: input.region,
    p_display_name: input.displayName,
    p_adult: true,
    p_guidelines_version: FLOCK_GUIDELINES_VERSION,
    p_source: source,
  });
  if (a.error) throw a.error;
  const j = await sb.rpc("flock_join");
  if (j.error) throw j.error;
  const row = (Array.isArray(j.data) ? j.data[0] : j.data) as { result: JoinResult } | undefined;
  if (row?.result === "member") trackJoined(source);
  return row?.result ?? "trial_needed";
}

/** `flock_joined`, once they have a membership. */
export function trackJoined(source: string | undefined): void {
  void trackFlockJoined(joinSource(source));
}

/** Their chapter is saved and they've no membership yet, so the join step shows
 *  the memberships. Leaving and coming back brings them here again. */
export function isChoosing(access: FlockAccess | null | undefined): boolean {
  return !!access && access.agreed && !access.has_membership && !(access.member_now && !access.is_admin);
}
