// Pausing and removing Flock members (backlog 2.14,
// docs/flock/specs/removing-members.md): where the signed-in person stands,
// and what the admin pages read. Flock code only.
//
// The database decides and enforces all of it (20261224210000): these only
// choose which screen explains it. FLOCK_STANDING_QUERY is asked once
// flock_enabled() has said yes, so free users never make this call while the
// Flock is closed. If it can't be read, the app carries on as usual and the
// database still refuses.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { RemovalRefund, WebEnd } from "./removalRefund";

const sb = supabase as any;

export type StoreSource = "apple" | "google";
export type Removed = {
  state: "removed"; reason: string; since: string; content_due_at: string; content_deleted: boolean;
  birds: number; has_journeys: boolean; web: WebEnd | null; store: StoreSource | null;
};
export type Paused = { state: "paused"; reason: string; ends_at: string };
export type EmailBlocked = { state: "email_blocked"; store: StoreSource | null };
export type FlockStanding = { state: "ok" } | Paused | Removed | EmailBlocked;

export const FLOCK_STANDING_QUERY = {
  queryKey: ["flock", "standing"] as const,
  staleTime: 60_000,
  refetchOnWindowFocus: true,
  queryFn: async (): Promise<FlockStanding | null> => {
    const { data, error } = await sb.rpc("flock_my_standing");
    return error || !data?.state ? null : (data as FlockStanding);
  },
};

/** Paused right now. The end is worked out from the time, so an open page
 *  stops saying "paused" once it passes. */
export function pausedNow(s: FlockStanding | null | undefined, now: Date = new Date()): Paused | null {
  return s?.state === "paused" && new Date(s.ends_at) > now ? s : null;
}

export function barredNow(s: FlockStanding | null | undefined): Removed | EmailBlocked | null {
  return s?.state === "removed" || s?.state === "email_blocked" ? s : null;
}

/** What a removed person may still open inside /flock: their own household's
 *  journeys. "list" is "Open my journeys"; null is the removed screen. */
export function removedPath(pathname: string): "list" | "journey" | null {
  const p = pathname.replace(/\/+$/, "");
  if (p === "/flock/journeys") return "list";
  const m = p.match(/^\/flock\/journeys\/([^/]+)(\/(post|story|compare|finished|card))?$/);
  return m && !["start", "setup", "known", "skills"].includes(m[1]) ? "journey" : null;
}

/** The door someone was at when the "can't join" screen showed, for the
 *  private history (private.flock_log_attempt keeps one a day per door). */
export function doorFor(pathname: string): "join" | "rescue" | null {
  if (pathname.startsWith("/flock/rescue")) return "rescue";
  return pathname.startsWith("/flock/join") || pathname.startsWith("/flock/agree") ? "join" : null;
}

export async function noteAttempt(door: "join" | "rescue"): Promise<void> {
  await sb.rpc("flock_note_attempt", { p_door: door });
}

// ---- Dates, in the Flock's time zone -----------------------------------------------

const EASTERN = "America/New_York";
/** "January 23", or "June 22, 2027" with `year`. */
export function standingDay(iso: string, lang: string, year = false): string {
  return new Date(iso).toLocaleDateString(lang, { month: "long", day: "numeric", ...(year ? { year: "numeric" } : {}), timeZone: EASTERN });
}
/** "2:10 PM". */
export function standingTime(iso: string, lang: string): string {
  return new Date(iso).toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit", timeZone: EASTERN });
}
export const PAUSE_DAYS = 30;
export const CONTENT_DAYS = 180;
export function daysFrom(now: Date, days: number): string {
  return new Date(now.getTime() + days * 86_400_000).toISOString();
}

// ---- Sharing journeys again, once let back in ---------------------------------------

export type HeldJourney = { journey_id: string; bird_name: string; skill: string };
export function useJourneysToShareAgain(enabled = true) {
  return useQuery({
    queryKey: ["flock", "journeys", "share-again"],
    enabled,
    staleTime: 60_000,
    queryFn: async (): Promise<HeldJourney[]> => {
      const { data, error } = await sb.rpc("flock_journeys_to_share_again");
      if (error) throw error;
      return (data ?? []) as HeldJourney[];
    },
  });
}

/** Your household's journey whose comments and reactions are hidden because the
 *  person who shared it was removed: no comment or cheer buttons on it. */
export function useJourneyHeld(journeyId: string, enabled: boolean): boolean {
  const { data } = useQuery({
    queryKey: ["flock", "journeys", "held", journeyId],
    enabled: enabled && !!journeyId,
    staleTime: 60_000,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await sb.rpc("flock_journey_is_held", { p_journey_id: journeyId });
      return !error && data === true;
    },
  });
  return data === true;
}

// ---- Admins ----------------------------------------------------------------------------

export type StandingEvent = { id: string; title: string; starts_at: string; going: number };
export type StandingPerson = {
  user_id: string; name: string | null; can_act: boolean;
  standing: { state: "paused" | "removed"; since: string; ends_at: string | null } | null;
  shared_journeys: number; events: StandingEvent[]; web: boolean;
  store: { source: StoreSource; plan: string; renews_at: string | null; will_renew: boolean } | null;
  gift_until: string | null; is_founder: boolean;
};
export type StandingRow = {
  user_id: string; name: string | null; state: "paused" | "removed"; since: string; ends_at: string | null; reason: string; note: string | null;
  acted_by_name: string | null; content_due_at: string | null; content_deleted_at: string | null;
  membership: { status: "pending" | "confirmed"; refunds: RemovalRefund[]; was_trial: boolean; had_membership: boolean; last_tried_at: string | null; customer_id: string | null } | null;
  store: { source: StoreSource } | null; message_emailed: boolean;
};
export type HistoryAction = "paused" | "pause_ended" | "removed" | "let_back_in" | "blocked_attempt" | "membership_canceled"
  | "membership_unconfirmed" | "late_charge" | "store_charge" | "content_deleted";
export type HistoryRow = {
  id: string; user_id: string | null; name: string | null; action: HistoryAction; acted_by_name: string | null;
  reason: string | null; note: string | null; detail: Record<string, any> | null; created_at: string;
};

const rows = <T,>(r: { data: unknown; error: unknown }): T[] => {
  if (r.error) throw r.error;
  return Array.isArray(r.data) ? (r.data as T[]) : [];
};

export function useStandingPerson(userId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["flock", "standing-admin", "person", userId],
    enabled,
    staleTime: 10_000,
    queryFn: async (): Promise<StandingPerson | null> => {
      const { data, error } = await sb.rpc("admin_flock_person", { p_user_id: userId });
      if (error) throw error;
      return data as StandingPerson | null;
    },
  });
}

export function useStandingList(enabled: boolean) {
  return useQuery({
    queryKey: ["flock", "standing-admin", "list"],
    enabled,
    staleTime: 10_000,
    queryFn: async (): Promise<StandingRow[]> => rows<StandingRow>(await sb.rpc("admin_flock_standing_list")),
  });
}

const HISTORY_PAGE = 200;
export function useStandingHistory(enabled: boolean) {
  return useQuery({
    queryKey: ["flock", "standing-admin", "history"],
    enabled,
    staleTime: 10_000,
    queryFn: async (): Promise<HistoryRow[]> => rows<HistoryRow>(await sb.rpc("admin_flock_standing_history", { p_before: null, p_limit: HISTORY_PAGE })),
  });
}
/** Older entries, before the last one shown. */
export async function olderHistory(before: string): Promise<HistoryRow[]> {
  return rows<HistoryRow>(await sb.rpc("admin_flock_standing_history", { p_before: before, p_limit: HISTORY_PAGE }));
}
export const historyHasMore = (n: number) => n > 0 && n % HISTORY_PAGE === 0;

export type FoundEmail = { removal_id: string; user_id: string | null; removed_at: string };
export async function findRemovedEmail(email: string): Promise<FoundEmail[]> {
  return rows<FoundEmail>(await sb.rpc("admin_flock_find_email", { p_email: email.trim() }));
}
export async function letEmailBackIn(email: string): Promise<"ok" | "account_exists" | "error"> {
  const { error } = await sb.rpc("admin_flock_let_back_in_email", { p_email: email.trim() });
  if (!error) return "ok";
  return /account_exists/.test(error.message ?? "") ? "account_exists" : "error";
}

/** Every Flock read depends on who's in it, so all of them reload. */
export function useInvalidateStanding() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["flock"] });
}

export function refundTotal(refunds: RemovalRefund[] | null | undefined): { cents: number; currency: string } | null {
  if (!refunds?.length) return null;
  return { cents: refunds.reduce((n, r) => n + r.amount_cents, 0), currency: refunds[0].currency };
}
