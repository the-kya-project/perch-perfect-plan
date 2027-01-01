/**
 * The one place for what the membership join pages say about prices, the free
 * trial, giving and layout (Brittany, Dec 27, 2026; backlog 1.25).
 *
 *  - Prices are our website's, in the US. Stripe and the App Store hold what
 *    is really charged, and Apple's Kya's Crew yearly is $439.99. Outside the
 *    US, and for anything Apple sells, the pages show Apple's own price.
 *  - The trial isn't here: it follows public.billing_trial_settings
 *    (src/lib/billingTrials.ts), and the wording follows it (trialOfferFor).
 *  - The two layout switches can be changed without a new App Store version:
 *    set the variable in Vercel and redeploy.
 *
 * Only values and rules live here, with nothing that talks to a store, Stripe
 * or the database. Tests: `npm run test:store-billing`.
 */
import { trialEndFor, type TrialInput } from "./billingTrials";
import type { PaidPlan } from "./billing";

export type Membership = "flock" | "crew";
export type Period = "yearly" | "monthly";

/** US prices, in cents. */
export const JOIN_PRICES_USD: Record<Membership, Record<Period, number>> = {
  flock: { yearly: 30000, monthly: 3000 },
  crew: { yearly: 43900, monthly: 4500 },
};

export const JOIN_PLANS: Record<Membership, Record<Period, Exclude<PaidPlan, "founding">>> = {
  flock: { yearly: "annual", monthly: "monthly" },
  crew: { yearly: "crew_annual", monthly: "crew_monthly" },
};

/** DRAFT: the giving share the cards name. Brittany hasn't given her final OK
 *  to this wording (share of the membership, or of profit after fees), so
 *  nobody but admins may see it until she does. */
export const JOIN_GIVING_PCT: Record<Membership, number> = { flock: 20, crew: 25 };

export type JoinLayout = {
  /** "small": a text link under Join. "large": a button the size of Join. */
  appleOption: "small" | "large";
  /** What a US card shows once "Pay yearly" is on: the yearly plan's cost per
   *  month, or its yearly total. Cards outside the US, and Apple's own purchase
   *  screen, always show the total. */
  usLeadPrice: "monthly" | "yearly";
};
export const DEFAULT_JOIN_LAYOUT: JoinLayout = { appleOption: "small", usLeadPrice: "monthly" };

/** JOIN_APPLE_OPTION=large and JOIN_US_LEAD_PRICE=yearly change the defaults;
 *  anything else, including unset, keeps them. */
export function joinLayout(env: { JOIN_APPLE_OPTION?: string; JOIN_US_LEAD_PRICE?: string }): JoinLayout {
  return {
    appleOption: env.JOIN_APPLE_OPTION === "large" ? "large" : DEFAULT_JOIN_LAYOUT.appleOption,
    usLeadPrice: env.JOIN_US_LEAD_PRICE === "yearly" ? "yearly" : DEFAULT_JOIN_LAYOUT.usLeadPrice,
  };
}

/** "300" → "$300", "36.58" → "$36.58": whole amounts drop the zeros. */
export function money(amount: number, currency = "USD", locale = "en-US"): string {
  const whole = Math.abs(amount - Math.round(amount)) < 0.005;
  return new Intl.NumberFormat(locale, { style: "currency", currency, ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}) }).format(amount);
}

/** How long the free trial is, in the words the pages use. */
export type TrialOffer = { kind: "months" | "days"; count: number } | { kind: "until"; date: string };

/** The trial someone joining now would get, worked out exactly as the
 *  subscription's own end date is (trialEndFor), so the words can't drift
 *  from what happens. */
export function trialOfferFor(input: TrialInput): TrialOffer {
  const { trialEnd, kind } = trialEndFor(input);
  // Counted from a gift's end, so only the date is true.
  if (input.coveredUntil && new Date(input.coveredUntil) > (input.now ?? new Date())) return { kind: "until", date: trialEnd.toISOString() };
  if (kind === "standard") return { kind: "days", count: input.settings.standardTrialDays };
  if (kind === "season" && input.settings.trialMode === "rolling") return { kind: "months", count: input.settings.seasonTrialMonths };
  if (kind === "beta" && input.betaMonths) return { kind: "months", count: input.betaMonths };
  if (kind === "rescue" && input.rescueMonths) {
    if (input.returning) return { kind: "months", count: input.rescueMonths };
    // Days and months don't make one number, so then only the date is said.
    const regular = regularTrialFor(input);
    return regular.kind === "months" ? { kind: "months", count: regular.count + input.rescueMonths } : { kind: "until", date: trialEnd.toISOString() };
  }
  return { kind: "until", date: trialEnd.toISOString() };
}

/** The trial before an adoption's months are added to it. */
export const regularTrialFor = (input: TrialInput): TrialOffer => trialOfferFor({ ...input, rescueMonths: null, coveredUntil: null });

/** A store's own trial (counted in days, months as 30) in the same words. */
export function storeTrialOffer(days: number | null | undefined): TrialOffer | null {
  if (!days || days <= 0) return null;
  return days >= 28 && days % 30 === 0 ? { kind: "months", count: days / 30 } : { kind: "days", count: days };
}

/** Each membership's trial, or null when we can't promise one. */
export type JoinTrials = Record<Membership, TrialOffer | null>;
export const NO_TRIALS: JoinTrials = { flock: null, crew: null };

/** Each membership's photo, in public/membership/. */
export const CARD_PHOTOS: Record<Membership, { src: string; width: number; height: number }> = {
  flock: { src: "/membership/flock-macaws.jpg", width: 1080, height: 810 },
  crew: { src: "/membership/kya.jpg", width: 608, height: 456 },
};
