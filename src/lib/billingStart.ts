/**
 * Starting a member's Stripe trial when they join (trial-first billing, #628),
 * with everything it touches passed in, so npm run test:billing can run the
 * whole billing-on join path without Stripe or a database. The server function
 * (startMembershipTrial in billing.functions.ts) wires the real Stripe and
 * Supabase calls; the join screen's side is finishJoin in flockJoin.ts.
 */
import { liveSubscription, longBillingDay, type BillingSubscription, type PaidPlan, type SubscriptionLike } from "./billing";
import { betaMonthsFor, foundingAvailable, promoAllowedFor, trialEndFor, trialPlan, trialSubscriptionParams, type TrialSettings } from "./billingTrials";
import { giftsEnd } from "./freeTime";
import { regularTrialFor, trialOfferFor, type TrialOffer } from "./joinSettings";

export type TrialResult =
  | { ok: true; status: "trialing"; trialEnd: string; plan: PaidPlan; promoApplied: boolean }
  | { ok: false; reason: "off" | "removed" | "rescue_pending" | "on_file" | "store_member" | "trial_used" | "unavailable" | "bad_promo" | "changed" | "error" };

/** A saved beta code: in this trial, or why it isn't. */
export type BetaProblem = "full" | "ended" | "paused" | "invalid";
export type BetaShown = { applied: true; months: number } | { applied: false; why: BetaProblem };
export type SavedBeta = { useId: string; months: number; problem: BetaProblem | null };

/** What someone is shown before they confirm. `rescue`: an approved adoption's
 *  months, and the regular trial they're added to (null: they've had it). */
export type JoinOffer = { plan: PaidPlan; cents: number; trialEnd: string; length: TrialOffer; rescue: { months: number; regular: TrialOffer | null } | null; promo: "applied" | "bad" | null; beta: BetaShown | null;
  /** A gift they've redeemed, which starts when this trial ends, and when it runs until. */
  gift: { end: string } | null };
export type JoinOfferResult = { ok: true; offer: JoinOffer } | { ok: false; reason: Exclude<TrialResult, { ok: true }>["reason"] };

export type TrialContext = {
  settings: TrialSettings;
  foundingOpen: boolean;
  foundingTaken: number;
  rescueRedemptionId: string | null;
  rescueMonths: number | null;
  /** They sent a rescue code that hasn't been reviewed yet. */
  rescuePending: boolean;
  /** A membership before, through Apple or Google too. */
  returning?: boolean;
  coveredUntil: string | null;
  /** The beta code they saved, whether or not it can still be used. */
  beta?: SavedBeta | null;
  /** How many months each gift waiting for this trial is, first one first. */
  giftMonths?: number[];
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
  /** What that price is, in cents, read from Stripe. */
  priceCents(priceId: string): Promise<number | null>;
  /** The customer's subscriptions as Stripe holds them (the webhook may not have written a row yet). */
  customerSubscriptions(customerId: string): Promise<{ id: string; status: string; created?: number }[]>;
  /** Ends a paused membership an adopter's free months replace. */
  cancelSubscription(id: string): Promise<void>;
  /** Ends the second of two started at the same moment, marked as a duplicate so a founder keeps their price. */
  dropDuplicate(id: string): Promise<void>;
  createSubscription(params: ReturnType<typeof trialSubscriptionParams>, idempotencyKey: string): Promise<SubscriptionLike>;
  /** Writes the entitlement row from the new subscription (billing_record_stripe_subscription). */
  recordRow(sub: SubscriptionLike): Promise<void>;
  linkRescue(redemptionId: string, subscriptionId: string): Promise<void>;
  /** Takes the code's spot for this person; false when it's gone. It's counted when the row is written. */
  holdBeta(useId: string): Promise<boolean>;
  releaseBeta(useId: string): Promise<void>;
  now(): Date;
};

/** Gives no access and charges nothing, so an adopter's free months can replace it. */
const IDLE = new Set(["paused", "unpaid", "incomplete"]);

type Refused = Exclude<TrialResult, { ok: true }>;
type Decided = { ok: true; plan: PaidPlan; price: string; promotionCodeId: string | null; trialEnd: Date; length: TrialOffer; rescue: JoinOffer["rescue"]; redemptionId: string | null; beta: BetaShown | null; betaUseId: string | null; gift: JoinOffer["gift"] };
const no = (reason: Refused["reason"]): Refused => ({ ok: false, reason });

/**
 * What joining now would start, or why it can't. The confirmation and the start
 * both come from here, so what someone reads is what they get.
 *
 * An adopter whose code is waiting for review starts nothing yet, so all of
 * their free months are still ahead of them once it's approved. An approved one
 * gets those months on top of the regular trial, or on their own if they've had
 * a trial or membership before.
 */
async function decide(deps: StartTrialDeps, input: { choice: PaidPlan; promo?: string }): Promise<Decided | Refused> {
  if (await deps.barred()) return no("removed");
  if (await deps.storeMember()) return no("store_member");
  const rows = await deps.stripeRows();
  const live = liveSubscription(rows);
  if (live && !IDLE.has(live.status)) return no("on_file");
  const tc = await deps.trialContext();
  if (tc.rescuePending) return no("rescue_pending");
  const rescue = !!tc.rescueMonths;
  if (live && !rescue) return no("on_file");
  if (rows.length > 0 && !rescue) return no("trial_used");
  const plan = trialPlan(input.choice, { foundingPriceOpen: foundingAvailable(tc.foundingOpen, tc.foundingTaken), rescue });
  if (!plan) return no("unavailable");

  let promotionCodeId: string | null = null;
  if (input.promo && promoAllowedFor(plan)) {
    promotionCodeId = await deps.findPromotionCode(input.promo);
    if (!promotionCodeId) return no("bad_promo");
  }
  const price = deps.priceId(plan);
  if (!price) {
    console.error(`[billing] can't start: no Stripe price is set for ${plan} in this deployment`);
    return no("unavailable");
  }
  // Counted from the start of the minute, so requests sent together match.
  const now = new Date(Math.floor(deps.now().getTime() / 60_000) * 60_000);
  const returning = rows.length > 0 || tc.returning === true;
  const terms = { plan, settings: tc.settings, now, rescueMonths: tc.rescueMonths, returning, coveredUntil: tc.coveredUntil, betaMonths: tc.beta && !tc.beta.problem ? tc.beta.months : null };
  const betaMonths = betaMonthsFor(terms);
  const beta: BetaShown | null = betaMonths ? { applied: true, months: betaMonths } : tc.beta?.problem && !returning ? { applied: false, why: tc.beta.problem } : null;
  const { trialEnd } = trialEndFor(terms);
  const gift = tc.giftMonths?.length ? { end: giftsEnd(trialEnd, tc.giftMonths).toISOString() } : null;
  return { ok: true, plan, price, promotionCodeId, gift, trialEnd, length: trialOfferFor(terms), rescue: tc.rescueMonths ? { months: tc.rescueMonths, regular: returning ? null : regularTrialFor(terms) } : null, redemptionId: tc.rescueRedemptionId, beta, betaUseId: betaMonths ? tc.beta!.useId : null };
}

/** The real plan, price, trial length and end date, for the confirmation.
 *  Starts nothing and writes nothing. */
export async function joinOffer(deps: StartTrialDeps, input: { choice: PaidPlan; promo?: string }): Promise<JoinOfferResult> {
  if (!(await deps.allowed())) return no("off");
  try {
    let d = await decide(deps, input);
    const badPromo = !d.ok && d.reason === "bad_promo";
    if (badPromo) d = await decide(deps, { choice: input.choice });
    if (!d.ok) return d;
    const cents = await deps.priceCents(d.price);
    if (cents === null) return no("unavailable");
    return { ok: true, offer: { plan: d.plan, cents, trialEnd: d.trialEnd.toISOString(), length: d.length, rescue: d.rescue, promo: badPromo ? "bad" : d.promotionCodeId ? "applied" : null, beta: d.beta, gift: d.gift } };
  } catch (err) {
    console.error("[billing] join offer failed", err instanceof Error ? err.message : err);
    return no("error");
  }
}

const isOpen = (s: { status: string }) => s.status !== "canceled" && s.status !== "incomplete_expired";

/** `shown`: the plan and trial end the person confirmed. If either has changed
 *  since, nothing starts and they're shown the new ones. */
export async function runMembershipTrial(
  deps: StartTrialDeps,
  input: { userId: string; choice: PaidPlan; promo?: string; shown?: { plan: PaidPlan; trialEnd: string } },
): Promise<TrialResult> {
  if (!(await deps.allowed())) return no("off");
  try {
    const d = await decide(deps, input);
    if (!d.ok) return d;
    const { plan, promotionCodeId, rescue } = d;
    if (input.shown && (input.shown.plan !== plan || longBillingDay(input.shown.trialEnd) !== longBillingDay(d.trialEnd.toISOString()))) return no("changed");
    // To the minute they were shown, so a double tap sends the same request
    // and Stripe answers with the same subscription.
    const trialEnd = input.shown ? new Date(input.shown.trialEnd) : d.trialEnd;

    const customer = await deps.customerFor();
    // Never a second subscription, even before the webhook has written a row.
    const existing = await deps.customerSubscriptions(customer);
    const open = existing.filter(isOpen);
    if (open.some((s) => !rescue || !IDLE.has(s.status))) return no("on_file");
    if (existing.length > 0 && !rescue) return no("trial_used");
    for (const s of open) await deps.cancelSubscription(s.id);
    // The code's last spot went to someone else since this was read: nothing
    // starts, and they're shown the trial they'd get without it.
    if (d.betaUseId && !(await deps.holdBeta(d.betaUseId))) return no("changed");

    const params = trialSubscriptionParams({ customerId: customer, priceId: d.price, plan, userId: input.userId, trialEnd, promotionCodeId, rescueRedemptionId: d.redemptionId });
    let sub: SubscriptionLike;
    try {
      // The same key whatever they chose, so Stripe refuses a second, different
      // membership sent at the same moment.
      sub = await deps.createSubscription(params, `flock-trial-${input.userId}-${trialEnd.getTime()}`);
    } catch (err) {
      if ((await deps.customerSubscriptions(customer)).some((s) => isOpen(s) && !IDLE.has(s.status))) return no("on_file");
      if (d.betaUseId) await deps.releaseBeta(d.betaUseId);
      throw err;
    }
    // Two tabs opened at different times and confirmed in the same second can
    // both be made. The first one stays.
    const [first] = (await deps.customerSubscriptions(customer)).filter((s) => isOpen(s) && !IDLE.has(s.status))
      .sort((a, b) => (a.created ?? 0) - (b.created ?? 0) || a.id.localeCompare(b.id));
    if (first && first.id !== sub.id) {
      await deps.dropDuplicate(sub.id);
      return no("on_file");
    }
    await deps.recordRow(sub);
    if (d.redemptionId) await deps.linkRescue(d.redemptionId, sub.id);
    return { ok: true, status: "trialing", trialEnd: trialEnd.toISOString(), plan, promoApplied: !!promotionCodeId };
  } catch (err) {
    console.error("[billing] trial failed", err instanceof Error ? err.message : err);
    return no("error");
  }
}
