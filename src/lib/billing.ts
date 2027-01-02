/**
 * Flock billing (backlog 1.14): the rules, with nothing that talks to Stripe or
 * the database, so `npm run test:billing` can pin them. Spec:
 * docs/flock/payments-plan.md sections c and d.
 *
 * Switched off: everything that uses these checks BILLING_ENABLED first, and it
 * stays off until Brittany turns it on in Vercel. Test mode only for now
 * (stripe.server.ts, getBillingStripe).
 */

/** Paid Flock plans, as stored in entitlements.plan for a Stripe row. Kya's
 *  Crew (backlog 1.15) is a Flock plan too. */
export type PaidPlan = "founding" | "monthly" | "annual" | "crew_monthly" | "crew_annual";
export const PAID_PLANS = ["founding", "monthly", "annual", "crew_monthly", "crew_annual"] as const satisfies readonly PaidPlan[];
/** The Flock membership tiles a member who isn't a founder picks from. */
export const BILLING_CHOICES = ["monthly", "annual"] as const;
export type BillingChoice = (typeof BILLING_CHOICES)[number];

/** Kya's Crew: $45 a month or $439 a year (prices come from Stripe). The card
 *  step offers it under the Flock tiles when its prices are set (backlog 1.15a). */
export const CREW_CHOICES = ["crew_monthly", "crew_annual"] as const;
export type CrewChoice = (typeof CREW_CHOICES)[number];
export const CHECKOUT_CHOICES = [...BILLING_CHOICES, ...CREW_CHOICES] as const;
export type CheckoutChoice = (typeof CHECKOUT_CHOICES)[number];

export function isCrewPlan(plan: string | null | undefined): plan is CrewChoice {
  return plan === "crew_monthly" || plan === "crew_annual";
}

/** The share of what a member pays that goes to rescue and conservation
 *  partners: 25% for Kya's Crew, 20% for every other membership. The database
 *  records the same on each row (private.membership_giving_rate). */
export function givingRate(plan: PaidPlan): number {
  return isCrewPlan(plan) ? 0.25 : 0.2;
}

export type EntitlementStatus = "active" | "trialing" | "past_due" | "canceled" | "paused" | "unpaid";

/** Stripe price ids for each plan (Vercel: STRIPE_PRICE_FLOCK_FOUNDING,
 *  STRIPE_PRICE_FLOCK_MONTHLY, STRIPE_PRICE_FLOCK_YEARLY). */
export type BillingPrices = Partial<Record<PaidPlan, string>> & {
  /** Kya's Crew yearly prices no longer sold ($444 and $439.99). Never
   *  offered, but still known, so a member on one keeps their plan and price. */
  retiredCrewAnnual?: string[];
};

/** The switch. Only the exact value "true" turns billing on; anything else,
 *  including unset, is off. */
export function billingEnabled(value: string | undefined | null): boolean {
  return value === "true";
}

/** A paid row's plan comes from its price, never from metadata. */
export function planForPrice(priceId: string | null | undefined, prices: BillingPrices): PaidPlan | null {
  if (!priceId) return null;
  for (const plan of PAID_PLANS) {
    if (prices[plan] && prices[plan] === priceId) return plan;
  }
  if (prices.retiredCrewAnnual?.includes(priceId)) return "crew_annual";
  return null;
}

/**
 * Stripe's subscription status → ours (trial-first billing, Nov 30, 2026).
 * private.entitlement_grants_now gives access for active/trialing, and for
 * past_due until current_period_end (Stripe is retrying). paused (a trial that
 * ended with no card), unpaid (Stripe stopped retrying) and canceled give none.
 * paused keeps a founding price (it can resume); only canceled forfeits it.
 *   incomplete: the first payment hasn't gone through, so no row yet (null).
 */
export function entitlementStatus(stripeStatus: string): EntitlementStatus | null {
  switch (stripeStatus) {
    case "active": return "active";
    case "trialing": return "trialing";
    case "past_due": return "past_due";
    case "unpaid": return "unpaid";
    case "paused": return "paused";
    case "canceled":
    case "incomplete_expired": return "canceled";
    default: return null;
  }
}

/** The parts of a Stripe subscription the webhook reads. Since API version
 *  2025-03-31 the billing period lives on each item, not the subscription. */
export type SubscriptionLike = {
  id: string;
  status: string;
  customer: string | { id: string };
  cancel_at_period_end?: boolean | null;
  cancel_at?: number | null;
  trial_end?: number | null;
  ended_at?: number | null;
  canceled_at?: number | null;
  metadata?: Record<string, string> | null;
  /** The subscription's card, if one was added (an id, or the object when expanded). */
  default_payment_method?: string | { id: string } | null;
  /** Discounts on the subscription (ids, or objects when expanded). */
  discounts?: (string | { id: string })[] | null;
  /** Set while a move to a cheaper plan waits for the paid time to end (an id,
   *  or the object when expanded). */
  schedule?: string | { status: string; phases: { start_date: number; items: { price: string | { id: string } }[] }[] } | null;
  items: { data: { current_period_end?: number | null; price: { id: string; product: string | { id: string } } }[] };
};

/** The price a waiting plan change moves to, and the day it does (seconds);
 *  null without one. Needs `schedule` expanded. */
export function waitingSwitch(sub: Pick<SubscriptionLike, "schedule" | "items">): { price: string; at: number } | null {
  const s = sub.schedule;
  const item = sub.items.data[0];
  if (!s || typeof s === "string" || s.status !== "active" || !item?.current_period_end) return null;
  const next = s.phases.find((p) => p.start_date >= item.current_period_end!);
  const price = next?.items[0]?.price;
  const id = typeof price === "string" ? price : price?.id;
  return next && id && id !== item.price.id ? { price: id, at: next.start_date } : null;
}

export type SubscriptionRow = {
  customerId: string;
  subscriptionId: string;
  plan: PaidPlan;
  status: EntitlementStatus;
  productId: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  willRenew: boolean;
  /** A card is on the subscription. */
  hasPaymentMethod: boolean;
  trialEnd: string | null;
};

const iso = (unix: number | null | undefined) => (unix ? new Date(unix * 1000).toISOString() : null);

/**
 * What a subscription's entitlement row should say, read fresh from Stripe.
 * Access runs to:
 *   trialing → the trial's end (the free season's end, for a card added during it);
 *   canceled → when it ended (so access stops now);
 *   otherwise → the end of the paid period.
 */
/** Metadata on the second of two subscriptions started at the same moment,
 *  canceled right away (billingStart.ts). */
export const DUPLICATE_KIND = "flock_duplicate";

export function subscriptionRow(
  sub: SubscriptionLike,
  prices: BillingPrices,
  now: Date = new Date(),
): { ok: true; row: SubscriptionRow } | { ok: false; why: string } {
  const item = sub.items?.data?.[0];
  if (!item) return { ok: false, why: "subscription has no items" };
  if ((sub.items.data ?? []).length > 1) return { ok: false, why: "subscription has more than one item" };
  const priced = planForPrice(item.price?.id, prices);
  if (!priced) return { ok: false, why: "price isn't a Flock plan" };
  // Ending a founding membership gives up the founding price; ending a
  // duplicate of one must not.
  const plan = priced === "founding" && sub.metadata?.kind === DUPLICATE_KIND ? "monthly" : priced;
  const status = entitlementStatus(sub.status);
  if (!status) return { ok: false, why: `status ${sub.status}` };
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
  if (!customerId) return { ok: false, why: "no customer" };
  const product = item.price.product;
  const productId = typeof product === "string" ? product : product?.id ?? null;

  let end: string | null;
  if (status === "canceled") end = iso(sub.ended_at) ?? iso(sub.canceled_at) ?? now.toISOString();
  else if (status === "trialing" && sub.trial_end) end = iso(sub.trial_end);
  else if (status === "paused") end = iso(sub.trial_end) ?? now.toISOString();
  else end = iso(item.current_period_end) ?? iso(sub.trial_end);

  const cancelAtPeriodEnd = !!sub.cancel_at_period_end;
  const willRenew = status !== "canceled" && status !== "paused" && status !== "unpaid" && !cancelAtPeriodEnd && !sub.cancel_at;
  return {
    ok: true,
    row: {
      customerId, subscriptionId: sub.id, plan, status, productId, currentPeriodEnd: end, cancelAtPeriodEnd, willRenew,
      hasPaymentMethod: !!sub.default_payment_method,
      trialEnd: iso(sub.trial_end),
    },
  };
}

/** Which price a member gets: a founder whose claim is neither released nor
 *  forfeited gets the founding price for the Flock (there's no yearly founding
 *  option); everyone else gets what they picked. Kya's Crew is its own plan,
 *  so a founder who picks it gets Crew, and their claim is left as it is. */
export function checkoutPlan(choice: CheckoutChoice, foundingPriceOpen: boolean): PaidPlan {
  if (isCrewPlan(choice)) return choice;
  return foundingPriceOpen ? "founding" : choice;
}

/**
 * Promotion codes (backlog 1.17; Brittany, Nov 22, 2026): they apply to the
 * regular Flock plans and Kya's Crew, never to the founding price. Checkout
 * shows its "Add promotion code" field only when this is true, and the webhook
 * takes off any discount that reaches a founding subscription another way
 * (the Customer Portal, the Dashboard, the customer).
 *
 * A code stacks with a trial: the trial runs first and the code applies to the
 * paid invoices after it (Stripe's own order; nothing here changes it).
 */
export function promotionCodesAllowed(plan: PaidPlan): boolean {
  return plan !== "founding";
}

/** The discounts a founding subscription mustn't have; empty for every
 *  other plan. */
export function discountsToRemove(plan: PaidPlan, sub: Pick<SubscriptionLike, "discounts">): string[] {
  if (promotionCodesAllowed(plan)) return [];
  return (sub.discounts ?? []).map((d) => (typeof d === "string" ? d : d.id)).filter(Boolean);
}

/** They pay the founding price, or would once their trial or pause is over.
 *  Any founding membership that isn't canceled counts, a late payment too. */
export const keepsFoundingPrice = (rows: { plan: string; status: string }[]): boolean =>
  rows.some((r) => r.plan === "founding" && r.status !== "canceled");

/** A Stripe row that still counts: anything but an ended one. */
export function liveSubscription<T extends { status: string; current_period_end: string | null }>(
  rows: T[],
  now: Date = new Date(),
): T | null {
  const t = now.getTime();
  return (
    rows.find((r) => r.status !== "canceled" && !(r.status === "past_due" && r.current_period_end && new Date(r.current_period_end).getTime() <= t))
    ?? null
  );
}

/** What the billing part of Membership shows. */
export type CardStep =
  | { kind: "hidden" }
  /** An adopter whose code is being checked, or whose free months are ready to start. */
  | { kind: "rescue"; state: "pending" | "approved" }
  /** Saved a beta code that works: their free year starts from one page, with no plan to choose. */
  | { kind: "beta" }
  /** Has a gift and hasn't joined yet: their free trial starts from one page, with nothing to buy. */
  | { kind: "gift" }
  /** Pays through Apple or Google (backlog 1.22): managed in the phone's settings. */
  | { kind: "store"; source: "apple" | "google" }
  /** No subscription yet: start the free trial (no card), or, for someone
   *  who has had one before, a paid checkout with a card. */
  | { kind: "start"; founding: boolean; trialUsed: boolean; trialEnd: string | null }
  | {
      kind: "on_file";
      plan: PaidPlan;
      status: EntitlementStatus;
      /** The trial's end while trialing; the paid period's end otherwise. */
      firstChargeOn: string | null;
      willRenew: boolean;
      hasCard: boolean;
    };

export type BillingSubscription = {
  plan: PaidPlan;
  status: EntitlementStatus;
  current_period_end: string | null;
  trial_end: string | null;
  starts_at: string | null;
  will_renew: boolean | null;
  has_payment_method: boolean | null;
  /** Read from Stripe when the page loads and never stored. */
  card_last4: string | null;
};

export type BillingState =
  | { enabled: false }
  | {
      enabled: true;
      foundingPriceOpen: boolean;
      prices: Partial<Record<PaidPlan, number>>;
      /** The founder's spot number, for the Founding 50 line. */
      foundingSpot: number | null;
      /** The trial a member starting now would get (null when they've had one). */
      trialEnd: string | null;
      /** They've had a Flock subscription before, so a new one starts paid. */
      trialUsed: boolean;
      /** JOIN_WEB_CARDS=on, and this account may be sold a membership: the
       *  website shows the two membership cards. Join starts the free trial
       *  with no card, or opens our own checkout for someone who has already
       *  had theirs (backlog 1.25). Off until Brittany turns it on. */
      webCards?: boolean;
      /** A gift or comp gives them the Flock until this day. */
      coveredUntil?: string | null;
      /** They redeemed a gift, and it's waiting for them to have their free trial first. */
      giftWaiting?: boolean;
      /** A rescue code waiting for review, or approved with its months unused. */
      rescue?: "pending" | "approved" | null;
      /** An approved adoption's months, and whether they've been a member before (then there's no regular trial to add them to). */
      rescueMonths?: number | null;
      returning?: boolean;
      /** A beta code they saved: its months, why it can't be used any more, or that it has been. */
      beta?: { months: number } | { problem: "full" | "ended" | "paused" | "invalid" } | { used: true } | null;
      /** Already pays through Apple or Google (backlog 1.22): the web shows
       *  "manage in your phone's subscription settings" and sells nothing. */
      storeChannel?: "apple" | "google" | null;
      subscription: BillingSubscription | null;
    };

/** Hidden whenever billing is off, and in the native app until the in-app
 *  build (1.22) ships. */
export function cardStep(state: BillingState | undefined, native: boolean): CardStep {
  if (!state || !state.enabled || native) return { kind: "hidden" };
  if (state.storeChannel) return { kind: "store", source: state.storeChannel };
  const sub = state.subscription;
  // During a gift there's nothing to pay for: a paused membership, or one that
  // would start with a payment today, waits until the gift ends.
  const covered = !!state.coveredUntil && new Date(state.coveredUntil) > new Date();
  if (covered && (sub ? sub.status === "paused" : state.trialUsed)) return { kind: "hidden" };
  // An adopter pays nothing before they've had their free months.
  if (state.rescue && (!sub || sub.status === "paused" || sub.status === "unpaid")) return { kind: "rescue", state: state.rescue };
  if (sub) {
    const first = sub.status === "trialing" ? sub.trial_end ?? sub.current_period_end : sub.current_period_end;
    return { kind: "on_file", plan: sub.plan, status: sub.status, firstChargeOn: first, willRenew: sub.will_renew !== false, hasCard: !!sub.has_payment_method };
  }
  // A founder keeps the founding page, which already has the code's date on it.
  if (state.beta && "months" in state.beta && !state.trialUsed && !state.foundingPriceOpen) return { kind: "beta" };
  // A gift holder has nothing to choose or buy. A founder's page says it too.
  if (state.giftWaiting && !state.trialUsed && !state.foundingPriceOpen) return { kind: "gift" };
  return { kind: "start", founding: state.foundingPriceOpen, trialUsed: state.trialUsed, trialEnd: state.trialEnd };
}

/** A founder who could start, but whose founding price couldn't be read from
 *  Stripe (not set in this deployment, or Stripe didn't answer). They're told
 *  so, and never shown a screen with the price left blank. */
export function foundingPriceMissing(step: CardStep, prices: Partial<Record<PaidPlan, number>>): boolean {
  return step.kind === "start" && step.founding && !prices.founding;
}

// ── The card step and checkout design (backlog 1.14a) ───────────────────────

/** How long the confirming screen waits for the webhook before saying so. */
export const CONFIRM_WAIT_MS = 2 * 60 * 1000;

/** Billing dates, on the Flock's calendar (Eastern), so the app and Checkout
 *  always name the same day. */
export function billingDay(iso: string, locale: BillingLocale = "en"): string {
  return new Date(iso).toLocaleDateString(locale === "nl" ? "nl-NL" : "en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" });
}

/** The same day written out, for a sentence: "January 11, 2027". */
export function longBillingDay(iso: string, locale: BillingLocale = "en"): string {
  return new Date(iso).toLocaleDateString(locale === "nl" ? "nl-NL" : "en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });
}

export const isYearlyPlan = (plan: PaidPlan): boolean => plan === "annual" || plan === "crew_annual";

/** The yearly plan's price per month, for the big number on its tile. */
export function yearlyPerMonthCents(annualCents: number): number {
  return Math.round(annualCents / 12);
}

/** Whole months the yearly plan saves. Null unless it's exact, so the
 *  "2 months free" badge can't outlive a price change. */
export function monthsFree(annualCents: number, monthlyCents: number): number | null {
  if (monthlyCents <= 0) return null;
  const months = (monthlyCents * 12 - annualCents) / monthlyCents;
  return Number.isInteger(months) && months > 0 ? months : null;
}

/** What a yearly plan saves on twelve months of its monthly one, for its "Save"
 *  badge, in whole dollars (12 × $45 − $439 is $101; cents are dropped).
 *  Null when it saves nothing. */
export function yearlySavingCents(annualCents: number, monthlyCents: number): number | null {
  const saving = Math.floor((monthlyCents * 12 - annualCents) / 100) * 100;
  return monthlyCents > 0 && saving > 0 ? saving : null;
}

export type BillingScreen =
  | "store" | "rescue" | "beta" | "gift"
  | "start_member" | "start_founder" | "start_paid" | "confirming"
  | "trial" | "paused" | "welcome" | "membership" | "ending" | "past_due";

/** Which billing screen shows. `returned` means just back from Checkout. */
export function billingScreen(step: Exclude<CardStep, { kind: "hidden" }>, returned: boolean): BillingScreen {
  if (step.kind === "store" || step.kind === "rescue" || step.kind === "beta" || step.kind === "gift") return step.kind;
  if (step.kind === "start") {
    if (returned) return "confirming";
    if (step.trialUsed || !step.trialEnd) return "start_paid";
    return step.founding ? "start_founder" : "start_member";
  }
  if (step.status === "paused") return "paused";
  if (step.status === "past_due" || step.status === "unpaid") return "past_due";
  // Canceled, and running to its end: never asked for a card, with or without one.
  if (!step.willRenew) return "ending";
  if (step.status === "trialing" && !step.hasCard) return "trial";
  // "You're all set": just back from adding the card, with the first charge ahead.
  return returned && step.status === "trialing" && step.firstChargeOn ? "welcome" : "membership";
}

/** The line above Checkout's button. Stripe needs it as text, so it's English
 *  until the Dutch is approved; the key keeps it in en.jsonc. */
/** Stripe's page language and ours. */
export type BillingLocale = "en" | "nl";
/** Translates a sentence on the server; English when none is passed. */
export type NoteT = (key: string, text: string, v: Record<string, string>) => string;
const plainNote: NoteT = (_key, text, v) => Object.entries(v).reduce((s, [k, x]) => s.replaceAll(`{{${k}}}`, x), text);

export function checkoutNote(date: string, t: NoteT = plainNote): string {
  return t("flock.billing.checkoutNote", "You won't be charged until {{date}}. Cancel anytime before then from Membership and billing.", { date });
}

/** Per-session branding, so nothing is changed in the Stripe Dashboard. The
 *  logo is a fixed production URL because Stripe can't fetch a protected
 *  preview. DM Sans isn't one of Stripe's fonts; Inter is the closest. */
export function checkoutDesign(trialEnd: number | null, note?: string, locale: BillingLocale = "en") {
  return {
    locale,
    branding_settings: {
      display_name: "Kya & Co.",
      background_color: "#1a3d2e",
      button_color: "#1a3d2e",
      border_style: "rounded" as const,
      font_family: "inter" as const,
      logo: { type: "url" as const, url: "https://app.thekyaproject.com/brand/lockups/horizontal-cream.png" },
      icon: { type: "url" as const, url: "https://app.thekyaproject.com/icon-rounded-512.png" },
    },
    ...(trialEnd ? { custom_text: { submit: { message: note ?? checkoutNote(billingDay(new Date(trialEnd * 1000).toISOString())) } } } : {}),
  };
}
