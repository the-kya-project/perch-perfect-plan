/**
 * Starting a member's Stripe trial when they join (trial-first billing, #628),
 * with everything it touches passed in, so npm run test:billing can run the
 * whole billing-on join path without Stripe or a database. The server function
 * (startMembershipTrial in billing.functions.ts) wires the real Stripe and
 * Supabase calls; the join screen's side is finishJoin in flockJoin.ts.
 */
import { liveSubscription, type BillingSubscription, type PaidPlan, type SubscriptionLike } from "./billing";
import { foundingAvailable, promoAllowedFor, trialEndFor, trialPlan, trialSubscriptionParams, type TrialSettings } from "./billingTrials";

export type TrialResult =
  | { ok: true; status: "trialing"; trialEnd: string; plan: PaidPlan; promoApplied: boolean }
  | { ok: false; reason: "off" | "removed" | "rescue_pending" | "on_file" | "store_member" | "trial_used" | "unavailable" | "bad_promo" | "error" };

export type TrialContext = {
  settings: TrialSettings;
  foundingOpen: boolean;
  foundingTaken: number;
  rescueRedemptionId: string | null;
  rescueMonths: number | null;
  /** They sent a rescue code that hasn't been reviewed yet. */
  rescuePending: boolean;
  coveredUntil: string | null;
};

export type StartTrialDeps = {
  /** BILLING_ENABLED is on and the caller passes flock_enabled(). */
  allowed(): Promise<boolean>;
  /** Removed from the Flock, or using a removed person's address: stopped before Stripe (backlog 2.14). */
  barred(): Promise<boolean>;
  /** Already pays through Apple or Google (backlog 1.22): never a second, web membership. */
  storeMember(): Promise<boolean>;
  /** The account's Stripe entitlement rows, newest first. */
  stripeRows(): Promise<Pick<BillingSubscription, "status" | "current_period_end">[]>;
  trialContext(): Promise<TrialContext>;
  /** A live Stripe promotion code by what the member typed, or null. */
  findPromotionCode(code: string): Promise<string | null>;
  /** The plan's Stripe price id, or null when it isn't set in this deployment. */
  priceId(plan: PaidPlan): string | null;
  /** The account's Stripe customer, created once. */
  customerFor(): Promise<string>;
  /** The customer's subscriptions as Stripe holds them (the webhook may not have written a row yet). */
  customerSubscriptions(customerId: string): Promise<{ id: string; status: string }[]>;
  /** Ends a paused membership an adopter's free months replace. */
  cancelSubscription(id: string): Promise<void>;
  createSubscription(params: ReturnType<typeof trialSubscriptionParams>, idempotencyKey: string): Promise<SubscriptionLike>;
  /** Writes the entitlement row from the new subscription (billing_record_stripe_subscription). */
  recordRow(sub: SubscriptionLike): Promise<void>;
  linkRescue(redemptionId: string, subscriptionId: string): Promise<void>;
  now(): Date;
};

/** Gives no access and charges nothing, so an adopter's free months can replace it. */
const IDLE = new Set(["paused", "unpaid", "incomplete"]);

/** An adopter whose code is waiting for review starts nothing yet, so all of
 *  their free months are still ahead of them once it's approved. An approved one
 *  gets those months even if they've had a trial or membership before. */
export async function runMembershipTrial(
  deps: StartTrialDeps,
  input: { userId: string; choice: PaidPlan; promo?: string },
): Promise<TrialResult> {
  if (!(await deps.allowed())) return { ok: false, reason: "off" };
  try {
    if (await deps.barred()) return { ok: false, reason: "removed" };
    if (await deps.storeMember()) return { ok: false, reason: "store_member" };
    const rows = await deps.stripeRows();
    const live = liveSubscription(rows);
    if (live && !IDLE.has(live.status)) return { ok: false, reason: "on_file" };
    const tc = await deps.trialContext();
    if (tc.rescuePending) return { ok: false, reason: "rescue_pending" };
    const rescue = !!tc.rescueMonths;
    if (live && !rescue) return { ok: false, reason: "on_file" };
    if (rows.length > 0 && !rescue) return { ok: false, reason: "trial_used" };
    const plan = trialPlan(input.choice, { foundingPriceOpen: foundingAvailable(tc.foundingOpen, tc.foundingTaken), rescue });
    if (!plan) return { ok: false, reason: "unavailable" };

    let promotionCodeId: string | null = null;
    if (input.promo && promoAllowedFor(plan)) {
      promotionCodeId = await deps.findPromotionCode(input.promo);
      if (!promotionCodeId) return { ok: false, reason: "bad_promo" };
    }

    const price = deps.priceId(plan);
    if (!price) return { ok: false, reason: "unavailable" };
    const customer = await deps.customerFor();
    // Never a second subscription, even before the webhook has written a row.
    const existing = await deps.customerSubscriptions(customer);
    const open = existing.filter((s) => s.status !== "canceled" && s.status !== "incomplete_expired");
    if (open.some((s) => !rescue || !IDLE.has(s.status))) return { ok: false, reason: "on_file" };
    if (existing.length > 0 && !rescue) return { ok: false, reason: "trial_used" };
    for (const s of open) await deps.cancelSubscription(s.id);

    // Counted from the start of the minute, so a double click sends the
    // same request and Stripe's idempotency returns the same subscription.
    const now = new Date(Math.floor(deps.now().getTime() / 60_000) * 60_000);
    const { trialEnd } = trialEndFor({ plan, settings: tc.settings, now, rescueMonths: tc.rescueMonths, coveredUntil: tc.coveredUntil });
    const params = trialSubscriptionParams({ customerId: customer, priceId: price, plan, userId: input.userId, trialEnd, promotionCodeId });
    const sub = await deps.createSubscription(params, `flock-trial-${input.userId}-${now.getTime()}${promotionCodeId ? `-${promotionCodeId}` : ""}`);
    await deps.recordRow(sub);
    if (tc.rescueRedemptionId) await deps.linkRescue(tc.rescueRedemptionId, sub.id);
    return { ok: true, status: "trialing", trialEnd: trialEnd.toISOString(), plan, promoApplied: !!promotionCodeId };
  } catch (err) {
    console.error("[billing] trial failed", err instanceof Error ? err.message : err);
    return { ok: false, reason: "error" };
  }
}
