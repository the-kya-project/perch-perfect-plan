// Beta invite codes: what the screens and /admin/codes read. Every read and
// write goes through database functions that check who's asking
// (20270101170000_flock_beta_codes.sql). Flock code only.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { flockRefused } from "@/lib/flockRefusal";

/** Why a code can't be used. */
export type BetaReason =
  | "invalid" | "full" | "ended" | "paused" | "already_used" | "rate_limited"
  /** They have a membership it can't be added to. */
  | "member" | "crew" | "ending"
  | "removed" | "email_blocked" | "closed" | "error";

export type BetaCode = { code_id: string; code: string; use_limit: number | null; last_day: string | null; paused: boolean; months: number; used: number; ended: boolean; created_at: string };
export type BetaCodeUse = { use_id: string; account_name: string | null; account_email: string | null; used_at: string; added_to: "join" | "trial"; free_until: string | null; founder: boolean; deleted: boolean };

const sb = supabase as any;
function must<T>(r: { data: T; error: unknown }): T {
  if (r.error) throw flockRefused(r.error);
  return r.data;
}
export const BETA_CODES_KEY = ["flock", "beta", "codes"] as const;

/** Spots nobody has taken yet. Null: no limit. */
export const spotsLeft = (c: Pick<BetaCode, "use_limit" | "used">): number | null => (c.use_limit === null ? null : Math.max(0, c.use_limit - c.used));

/** "2027-01-31" → "January 31, 2027". A calendar day, never shifted by a time zone. */
export function lastDayLabel(day: string, locale = "en-US"): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString(locale, { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export function useBetaCodes(enabled: boolean) {
  return useQuery({ queryKey: BETA_CODES_KEY, enabled, staleTime: 10_000, queryFn: async (): Promise<BetaCode[]> => must(await sb.rpc("admin_beta_codes")) ?? [] });
}
export function useBetaCodeUses(codeId: string) {
  return useQuery({ queryKey: ["flock", "beta", "uses", codeId], staleTime: 10_000, queryFn: async (): Promise<BetaCodeUse[]> => must(await sb.rpc("admin_beta_code_uses", { p_code_id: codeId })) ?? [] });
}
export async function saveBetaCode(d: { id: string | null; code: string; useLimit: number | null; lastDay: string | null; paused: boolean }): Promise<void> {
  must(await sb.rpc("admin_beta_code_save", { p_id: d.id, p_code: d.code, p_use_limit: d.useLimit, p_last_day: d.lastDay, p_paused: d.paused }));
}
