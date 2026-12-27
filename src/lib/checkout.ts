/**
 * The rules of our own checkout page (/checkout, backlog 1.25 step 3): what's
 * due today and later, which discount codes fit, what a failed payment says,
 * and how a page in the browser gets back to the app. Pure, so
 * `npm run test:checkout` can pin them. The server side is checkoutStart.ts.
 *
 * Everything is in US dollars and cents, as our Stripe prices are.
 */
import { JOIN_PLANS, type Membership, type Period, type TrialOffer } from "./joinSettings";
import type { PaidPlan } from "./billing";

/** Who is checking out: the person the app sent here (a one-hour pass that
 *  opens checkout and Your account only), or the browser's own sign-in. */
export type CheckoutVia = "app" | "account";

export type CheckoutPlan = Exclude<PaidPlan, "founding">;

/** Where the app sends the browser. The code goes after the "#", which a
 *  browser never sends to a server, so it's in no log and no analytics. */
export const CHECKOUT_PATH = "/checkout";
export function checkoutLink(origin: string, code: string): string {
  return `${origin}${CHECKOUT_PATH}#${code}`;
}
export function codeFromHash(hash: string): string | null {
  const m = /^#([A-Za-z0-9_-]{43})$/.exec(hash);
  return m ? m[1] : null;
}

export function planFor(membership: Membership, period: Period): CheckoutPlan {
  return JOIN_PLANS[membership][period];
}
export function pickFor(plan: string): { membership: Membership; period: Period } | null {
  for (const membership of ["flock", "crew"] as const) {
    for (const period of ["yearly", "monthly"] as const) if (JOIN_PLANS[membership][period] === plan) return { membership, period };
  }
  return null;
}

/** A discount code, as Stripe holds it. */
export type Discount = {
  code: string;
  percentOff: number | null;
  amountOffCents: number | null;
  duration: "once" | "repeating" | "forever";
  months: number | null;
};

function lower(price: number, d: Discount): number {
  const off = d.percentOff != null ? Math.round((price * d.percentOff) / 100) : d.amountOffCents ?? 0;
  return Math.max(0, price - off);
}

const addMonths = (from: Date, n: number) => {
  const d = new Date(from);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d;
};

export type Terms = {
  /** The plan's full price. */
  priceCents: number;
  /** Taken off the first payment. */
  offCents: number;
  dueTodayCents: number;
  /** The first payment there will be: today, or when the free trial ends. */
  firstCents: number;
  /** How long the first amount lasts: every payment, or only at the start. */
  stays: boolean;
  trial: TrialOffer | null;
};

/**
 * What someone pays, and when. With a free trial nothing is due today and the
 * code counts from the first payment. A code for a set number of months starts
 * counting the day it's added (Stripe's rule), so it can run out during a long
 * trial and take nothing off: `offCents` is 0 then, and the code is turned down.
 */
export function termsFor(input: { priceCents: number; discount: Discount | null; trial: TrialOffer | null; trialEnd: string | null; now?: Date }): Terms {
  const { priceCents, discount: d, trial } = input;
  const now = input.now ?? new Date();
  const first = trial && input.trialEnd ? new Date(input.trialEnd) : now;
  const counts = !!d && (d.duration !== "repeating" || first.getTime() < addMonths(now, d.months ?? 0).getTime());
  const firstCents = d && counts ? lower(priceCents, d) : priceCents;
  return {
    priceCents, firstCents, trial,
    offCents: priceCents - firstCents,
    dueTodayCents: trial ? 0 : firstCents,
    stays: firstCents === priceCents || d?.duration === "forever",
  };
}

/** The card is only checked, or it's charged now. Stripe's fields are set up
 *  differently for each, so the page and the server both ask this. */
export const checkoutMode = (dueTodayCents: number): "setup" | "payment" => (dueTodayCents > 0 ? "payment" : "setup");

/** The parts of a Stripe promotion code the rules look at. */
export type PromoLike = {
  code: string;
  firstTimeOnly: boolean;
  minimumCents: number | null;
  /** Only for this Stripe customer. */
  customer: string | null;
  /** Only for these products; null for any. */
  products: string[] | null;
  currency: string | null;
  discount: Discount;
};

/** Does this code fit this plan and person? */
export function promoFits(p: PromoLike, ctx: { priceCents: number; product: string | null; customer: string | null; returning: boolean; trial: TrialOffer | null; trialEnd: string | null; now?: Date }): boolean {
  if (p.firstTimeOnly && ctx.returning) return false;
  if (p.minimumCents != null && ctx.priceCents < p.minimumCents) return false;
  if (p.customer && p.customer !== ctx.customer) return false;
  if (p.products && (!ctx.product || !p.products.includes(ctx.product))) return false;
  if (p.discount.amountOffCents != null && p.currency && p.currency !== "usd") return false;
  return termsFor({ priceCents: ctx.priceCents, discount: p.discount, trial: ctx.trial, trialEnd: ctx.trialEnd, now: ctx.now }).offCents > 0;
}

/** Why a payment didn't go through, in the groups we have words for. Anything
 *  that hints at fraud, loss or theft reads as an ordinary decline, as Stripe
 *  and the card networks ask. */
export type PayProblem = "funds" | "expired" | "cvc" | "number" | "postcode" | "bank_check" | "try_again" | "declined" | "check_fields";

export function payProblem(e: { type?: string; code?: string; decline_code?: string } | null | undefined): PayProblem {
  if (e?.type === "validation_error") return "check_fields";
  const codes = [e?.decline_code, e?.code];
  const has = (...c: string[]) => codes.some((x) => !!x && c.includes(x));
  if (has("insufficient_funds", "card_velocity_exceeded", "withdrawal_count_limit_exceeded")) return "funds";
  if (has("expired_card", "invalid_expiry_month", "invalid_expiry_year")) return "expired";
  if (has("incorrect_cvc", "invalid_cvc")) return "cvc";
  if (has("incorrect_number", "invalid_number")) return "number";
  if (has("incorrect_zip")) return "postcode";
  if (has("setup_intent_authentication_failure", "payment_intent_authentication_failure", "authentication_required", "authentication_not_handled")) return "bank_check";
  if (has("processing_error", "issuer_not_available", "reenter_transaction", "try_again_later")) return "try_again";
  if (e?.type === "card_error" || has("card_declined")) return "declined";
  return "try_again";
}

/**
 * What Apple Pay's own sheet says: the free time first when there is some, then
 * the plan's price, so it always matches the page.
 */
export function applePayRecurring(input: { terms: Terms; period: Period; trialEnd: string | null; label: string; trialLabel: string; managementURL: string }) {
  const { terms, period } = input;
  const start = terms.trial && input.trialEnd ? new Date(input.trialEnd) : undefined;
  return {
    paymentDescription: input.label,
    managementURL: input.managementURL,
    regularBilling: {
      amount: terms.stays ? terms.firstCents : terms.priceCents,
      label: input.label,
      recurringPaymentIntervalUnit: period === "yearly" ? ("year" as const) : ("month" as const),
      recurringPaymentIntervalCount: 1,
      ...(start ? { recurringPaymentStartDate: start } : {}),
    },
    ...(start ? { trialBilling: { amount: 0, label: input.trialLabel, recurringPaymentEndDate: start } } : {}),
  };
}
