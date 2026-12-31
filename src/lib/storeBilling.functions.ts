// Flock membership in the apps (backlog 1.22): the server functions the
// native purchase screen calls. Switched off: unless IAP_ENABLED and
// BILLING_ENABLED are both "true" (and the caller passes flock_enabled()),
// each returns "off" before reading anything. While purchases are sandbox only,
// Production also answers "off" to everyone but one test account on an iPhone
// (storeTestAccess.ts).
//
// None of these sells anything: the purchase happens in Apple's or Google's
// own sheet through RevenueCat's SDK, and rows are written only from what
// RevenueCat says (syncMyPurchases here, and the webhook).

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { membershipChannel, purchaseHold, storeBillingEnabled, type MembershipRow, type PurchaseHold, type StoreSource } from "./storeBilling";
import { mayUseStoreBilling } from "./storeTestAccess";
import { DEFAULT_JOIN_LAYOUT, joinLayout, NO_TRIALS, trialOfferFor, type JoinLayout, type JoinTrials } from "./joinSettings";
import { trialSettingsFrom } from "./billingTrials";

type Ctx = { supabase: any; userId: string };

async function allowed(ctx: Ctx, platform?: string): Promise<boolean> {
  if (!storeBillingEnabled(process.env)) return false;
  const { getRequestHeader } = await import("@tanstack/react-start/server");
  if (!mayUseStoreBilling(process.env, { userId: ctx.userId, platform, userAgent: getRequestHeader("user-agent") })) return false;
  const { data, error } = await ctx.supabase.rpc("flock_enabled");
  return !error && data === true;
}

/** The account's paid membership rows (web and stores), read as the server. */
export async function membershipRows(userId: string): Promise<MembershipRow[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await (supabaseAdmin as any)
    .from("entitlements")
    .select("source, status, current_period_end")
    .eq("user_id", userId)
    .in("source", ["stripe", "apple", "google"])
    .order("created_at", { ascending: false });
  if (error) throw new Error("Couldn't read billing.");
  return (data ?? []) as MembershipRow[];
}

/** What decides whether this account may be offered a membership (purchaseHold),
 *  for the apps and for our checkout page alike. A failed lookup is kept as one. */
export async function purchaseFacts(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const failed = (error: unknown) => ({ data: null, error: error ?? true });
  const [rows, trialContext, gifts, trialConfig, rescues] = await Promise.all([
    membershipRows(userId).catch(() => null),
    (supabaseAdmin as any).rpc("billing_trial_context", { p_user_id: userId }).then((r: any) => r, failed),
    (supabaseAdmin as any).from("entitlements").select("plan, status, starts_at, current_period_end")
      .eq("user_id", userId).eq("source", "gift").then((r: any) => r, failed),
    (supabaseAdmin as any).rpc("billing_trial_config").then((r: any) => r, failed),
    (supabaseAdmin as any).from("rescue_redemptions").select("id").eq("user_id", userId).eq("status", "pending").then((r: any) => r, failed),
  ]);
  return { rows, trialContext, gifts, trialConfig, rescues };
}

export type StoreBillingState =
  | { enabled: false }
  | {
      enabled: true;
      /** RevenueCat's public SDK key for this platform (safe in an app; never a secret key). */
      sdkKey: string | null;
      /** The Supabase user id, used as RevenueCat's app user id. */
      appUserId: string;
      channel: "stripe" | StoreSource | null;
      /** Set when this account must not be offered a purchase (purchaseHold). */
      hold: PurchaseHold | null;
      /** For the membership cards (backlog 1.25). A trial is null when this
       *  account has had one, or when we couldn't check. */
      join: { trials: JoinTrials; layout: JoinLayout };
    };

export const getStoreBillingState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { platform: string }) => z.object({ platform: z.enum(["ios", "android"]) }).parse(d))
  .handler(async ({ data, context }): Promise<StoreBillingState> => {
    const ctx = context as Ctx;
    if (!(await allowed(ctx, data.platform))) return { enabled: false };
    const { rows, trialContext, gifts, trialConfig, rescues } = await purchaseFacts(ctx.userId);
    const hold = purchaseHold({ rowsFailed: rows === null, context: trialContext, gifts, rescues });
    if (hold?.kind === "unchecked") console.error("[store billing] couldn't check the account; no purchase offered");
    return {
      enabled: true,
      sdkKey: (data.platform === "ios" ? process.env.REVENUECAT_IOS_KEY : process.env.REVENUECAT_ANDROID_KEY) ?? null,
      appUserId: ctx.userId,
      channel: membershipChannel(rows ?? []),
      hold,
      join: data.platform === "ios"
        ? { trials: hold ? NO_TRIALS : joinTrials(rows, trialContext, trialConfig), layout: joinLayout(process.env) }
        : { trials: NO_TRIALS, layout: DEFAULT_JOIN_LAYOUT },
    };
  });

/** The free trial each membership would start with, from our own records. Any
 *  earlier paid membership (web or store) means it's been used; a failed or
 *  empty lookup promises nothing. */
function joinTrials(rows: MembershipRow[] | null, context: { data: any; error: unknown }, config: { data: any; error: unknown }): JoinTrials {
  const one = (d: any) => (Array.isArray(d) ? d[0] : d);
  const c = one(config.data);
  const x = one(context.data);
  if (!rows || rows.length > 0 || context.error || config.error || !c || !x) return NO_TRIALS;
  const settings = trialSettingsFrom(c);
  const offer = (plan: "annual" | "crew_annual") => trialOfferFor({ plan, settings, rescueMonths: x.rescue_months ?? null, coveredUntil: x.covered_until ?? null });
  return { flock: offer("annual"), crew: offer("crew_annual") };
}

export type SyncResult = { ok: true; channel: "stripe" | StoreSource | null } | { ok: false; reason: "off" | "error" };

/** After a purchase or Restore purchases: re-read RevenueCat and write the rows
 *  now, so the member is in before the webhook arrives. */
export const syncMyPurchases = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SyncResult> => {
    const ctx = context as Ctx;
    if (!(await allowed(ctx))) return { ok: false, reason: "off" };
    try {
      const { storeDeps } = await import("./storeWebhook.server");
      const { syncAccount } = await import("./storeWebhook");
      await syncAccount(ctx.userId, await storeDeps());
      return { ok: true, channel: membershipChannel(await membershipRows(ctx.userId)) };
    } catch (err) {
      console.error("[store billing] sync failed", err instanceof Error ? err.message : err);
      return { ok: false, reason: "error" };
    }
  });
