// Typing in a beta invite code on the website (Brittany, Jan 1, 2027). The
// database decides (flock_beta_save, 20270101170000_flock_beta_codes.sql): a code
// is saved until they join, or used now for someone already on their free trial,
// whose first charge then moves in Stripe (freeTime.ts). Codes are never logged.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { BetaReason } from "./flockBeta";
import type { TrialOffer } from "./joinSettings";

export type BetaCodeResult =
  /** Saved: the free year starts the day they join. */
  | { ok: true; state: "saved" }
  /** On their trial already. `freeUntil` is null when Stripe hasn't confirmed the new day yet. */
  | { ok: true; state: "used"; freeUntil: string | null }
  /** `regular`: the free trial they'd get without it, or null when they have a membership or have had one. */
  | { ok: false; reason: BetaReason; regular: TrialOffer | null };

export const submitBetaCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { code: string }) => z.object({ code: z.string().min(1).max(60) }).parse(d))
  .handler(async ({ data, context }): Promise<BetaCodeResult> => {
    const ctx = context as { supabase: any; userId: string };
    const { data: rows, error } = await ctx.supabase.rpc("flock_beta_save", { p_code: data.code });
    const row = Array.isArray(rows) ? rows[0] : rows;
    if (error || !row) return { ok: false, reason: error?.code === "42501" ? "closed" : "error", regular: null };
    const { trialContext, stripeRows } = await import("./billing.functions");
    if (row.ok && row.state === "used") {
      const before = (await stripeRows(ctx.userId).catch(() => []))[0]?.trial_end ?? null;
      const { settleFreeTimeQuietly } = await import("./freeTime.server");
      await settleFreeTimeQuietly(ctx.userId);
      const after = (await stripeRows(ctx.userId).catch(() => []))[0]?.trial_end ?? null;
      return { ok: true, state: "used", freeUntil: after && after !== before ? after : null };
    }
    if (row.ok) return { ok: true, state: "saved" };
    let regular: TrialOffer | null = null;
    if (["invalid", "full", "ended", "paused"].includes(row.reason)) {
      const tc = await trialContext(ctx.userId).catch(() => null);
      const { trialOfferFor } = await import("./joinSettings");
      if (tc && !tc.returning) regular = trialOfferFor({ plan: "monthly", settings: tc.settings, rescueMonths: tc.rescueMonths, coveredUntil: tc.coveredUntil });
    }
    return { ok: false, reason: row.reason, regular };
  });
