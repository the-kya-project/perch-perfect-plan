/**
 * Your account (/your-account, backlog 1.25 step 4), also called "Manage your
 * account": what it says about a membership paid on our website, and which of
 * Stripe's own pages it may open. Everything it touches is passed in, so
 * `npm run test:checkout` can run it. yourAccount.functions.ts wires the real
 * calls.
 *
 * Amounts, dates, the card and receipts are read from Stripe each time and
 * never stored.
 */
import { planForPrice, subscriptionRow, waitingSwitch, type BillingPrices, type EntitlementStatus, type PaidPlan, type SubscriptionLike } from "./billing";

export const ACCOUNT_PATH = "/your-account";

export type Receipt = { id: string; date: string; cents: number; url: string };
export type PaidMembership = {
  plan: PaidPlan;
  status: EntitlementStatus;
  /** Nothing more will be charged: it was canceled and runs out on `date`. */
  ending: boolean;
  /** The next charge, or the day it ends. */
  date: string | null;
  /** What Stripe says that charge will be; null when it couldn't say. */
  nextCents: number | null;
  card: { brand: string; last4: string } | null;
  receipts: Receipt[];
  canChangePlan: boolean;
  /** A move to a cheaper plan that waits for the paid time to end. */
  switchTo: { plan: PaidPlan; date: string } | null;
};

export type AccountSub = SubscriptionLike & { created?: number };
/** Never paid for and never started, or over. */
const OVER = new Set(["canceled", "incomplete", "incomplete_expired"]);

/** The website membership on this Stripe customer: the newest that isn't over. */
export function currentSub(subs: AccountSub[], prices: BillingPrices): AccountSub | null {
  return subs
    .filter((s) => !OVER.has(s.status) && planForPrice(s.items.data[0]?.price.id, prices))
    .sort((a, b) => (b.created ?? 0) - (a.created ?? 0))[0] ?? null;
}

/** When their last website membership ended; null if there never was one. */
export function endedOn(subs: AccountSub[]): string | null {
  const ends = subs.filter((s) => s.status === "canceled").map((s) => s.ended_at ?? s.canceled_at ?? 0);
  const last = Math.max(0, ...ends);
  return last ? new Date(last * 1000).toISOString() : null;
}

/** The facts on the page, from the subscription as Stripe has it now. */
export function describeSub(sub: AccountSub, prices: BillingPrices, extra: { nextCents: number | null; card: PaidMembership["card"]; receipts: Receipt[] }): PaidMembership | null {
  const parsed = subscriptionRow(sub, prices);
  if (!parsed.ok) return null;
  const { plan, status, willRenew, currentPeriodEnd } = parsed.row;
  const ending = (status === "active" || status === "trialing") && !willRenew;
  const waiting = ending ? null : waitingSwitch(sub);
  const nextPlan = waiting && planForPrice(waiting.price, prices);
  return {
    plan, status, ending, ...extra,
    switchTo: waiting && nextPlan ? { plan: nextPlan, date: new Date(waiting.at * 1000).toISOString() } : null,
    date: status === "paused" || status === "unpaid" ? null : (ending && sub.cancel_at ? new Date(sub.cancel_at * 1000).toISOString() : currentPeriodEnd),
    nextCents: ending ? null : extra.nextCents,
    // The founding price isn't for sale, so nobody is led away from it here.
    canChangePlan: plan !== "founding" && !ending && (status === "active" || status === "trialing"),
  };
}

const BRANDS: Record<string, string> = {
  visa: "Visa", mastercard: "Mastercard", amex: "American Express", american_express: "American Express", discover: "Discover",
  diners: "Diners Club", diners_club: "Diners Club", jcb: "JCB", unionpay: "UnionPay", union_pay: "UnionPay", cartes_bancaires: "Cartes Bancaires",
};
/** "Visa", as people write it; null for one we don't know. */
export const cardBrand = (brand: string): string | null => BRANDS[brand] ?? null;

/** What a button on the page opens at Stripe. */
export type PortalFor = "card" | "plan" | "cancel";

/** The parts of Stripe's portal settings that matter here. */
export type PortalSettings = { id: string; planChanges: boolean; keepsTrial: boolean };

export type PortalDeps = {
  barred(): Promise<boolean>;
  existingCustomer(): Promise<string | null>;
  customerSubscriptions(customer: string): Promise<AccountSub[]>;
  settings(): Promise<PortalSettings | null>;
  /** Settings for a founder's general page: no plan switching (founderPortal.ts). */
  founderPage(): Promise<string>;
  /** Settings for a free trial with no card: switches happen at once (founderPortal.ts). */
  trialPage(): Promise<string>;
  open(params: Record<string, unknown>): Promise<string>;
};
export type PortalResult = { ok: true; url: string } | { ok: false; reason: "removed" | "nothing" | "plan_off" | "error" };

/**
 * Opens Stripe's page for one thing, straight at that thing.
 *
 * Changing plan has a guard. Out of the box, Stripe's page ends a free trial
 * the moment someone switches plan and charges them that day. So it opens for
 * someone in their trial only when the settings say the trial carries on.
 * A founder never reaches a page that switches plans: they'd lose their price.
 * A trial with no card switches at once instead of waiting, because a waiting
 * switch makes Stripe forget that the trial pauses at its end.
 */
export async function openPortal(deps: PortalDeps, input: { what: PortalFor; prices: BillingPrices; locale: string; returnUrl: string }): Promise<PortalResult> {
  try {
    if (await deps.barred()) return { ok: false, reason: "removed" };
    const customer = await deps.existingCustomer();
    const sub = customer ? currentSub(await deps.customerSubscriptions(customer), input.prices) : null;
    if (!customer || !sub) return { ok: false, reason: "nothing" };
    const settings = await deps.settings();
    const founder = planForPrice(sub.items.data[0]?.price.id, input.prices) === "founding";
    if (input.what === "plan") {
      if (!settings?.planChanges || founder || (sub.status === "trialing" && !settings.keepsTrial)) return { ok: false, reason: "plan_off" };
    }
    const noCard = sub.status === "trialing" && !sub.default_payment_method && !founder;
    const configuration = noCard ? await deps.trialPage() : settings?.id;
    const base = { customer, locale: input.locale, return_url: input.returnUrl, ...(configuration ? { configuration } : {}) };
    const after_completion = { type: "redirect", redirect: { return_url: input.returnUrl } };
    const flow_data =
      input.what === "card" ? { type: "payment_method_update", after_completion }
      : input.what === "plan" ? { type: "subscription_update", subscription_update: { subscription: sub.id }, after_completion }
      : { type: "subscription_cancel", subscription_cancel: { subscription: sub.id }, after_completion };
    try {
      return { ok: true, url: await deps.open({ ...base, flow_data }) };
    } catch (err) {
      if (input.what === "plan") throw err;
      // Never a dead end for a card or a cancellation: Stripe's main page has both.
      console.error("[your account] opening Stripe's main page instead", err instanceof Error ? err.message : err);
      return { ok: true, url: await deps.open(founder ? { ...base, configuration: await deps.founderPage() } : base) };
    }
  } catch (err) {
    console.error("[your account] portal failed", err instanceof Error ? err.message : err);
    return { ok: false, reason: "error" };
  }
}
