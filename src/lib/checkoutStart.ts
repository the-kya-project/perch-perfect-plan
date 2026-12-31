/**
 * Starting and finishing a membership on our own checkout page (backlog 1.25
 * step 3), with everything it touches passed in, as billingStart.ts does, so
 * `npm run test:checkout` can run every path without Stripe or a database.
 * checkout.functions.ts wires the real calls.
 *
 * Card first, membership second. With nothing due today the card is saved and
 * checked (a SetupIntent), and only a saved card creates the membership, so
 * someone who leaves halfway has started nothing. With money due today Stripe
 * holds an "incomplete" subscription until the payment goes through, which
 * gives no access and is dropped when they try again.
 */
import { liveSubscription, type BillingSubscription, type SubscriptionLike } from "./billing";
import { trialEndFor, trialSubscriptionParams, type TrialSettings } from "./billingTrials";
import { trialOfferFor, type Membership, type Period, type TrialOffer } from "./joinSettings";
import { checkoutMode, pickFor, planFor, promoFits, termsFor, type CheckoutPlan, type PromoLike, type Terms } from "./checkout";

export type FoundPromo = PromoLike & { id: string };
export type StripeSub = SubscriptionLike & { created?: number };
export type SetupLike = { id: string; status: string; created: number; customer: string | null; paymentMethod: string | null; metadata: Record<string, string> };

export type CheckoutDeps = {
  barred(): Promise<boolean>;
  /** Pays through Apple or Google, a gift or founding spot, or we couldn't check: nothing to buy here. */
  blocked(): Promise<"store_member" | "held" | null>;
  stripeRows(): Promise<Pick<BillingSubscription, "status" | "current_period_end">[]>;
  trialContext(): Promise<{ settings: TrialSettings; rescueMonths: number | null; coveredUntil: string | null }>;
  /** The plan's price as Stripe has it, or null when this deployment has none. */
  price(plan: CheckoutPlan): Promise<{ id: string; cents: number; product: string | null } | null>;
  /** Which plan a Stripe price is, or null when it isn't one of ours. */
  planOf(priceId: string | undefined): string | null;
  findPromo(code: string): Promise<FoundPromo | null>;
  /** The account's Stripe customer if it has one; never creates one. */
  existingCustomer(): Promise<string | null>;
  customerFor(): Promise<string>;
  customerSubscriptions(customer: string): Promise<StripeSub[]>;
  createSetup(params: { customer: string; metadata: Record<string, string> }): Promise<{ id: string; clientSecret: string | null }>;
  readSetup(id: string): Promise<SetupLike>;
  createSubscription(params: Record<string, unknown>, idempotencyKey: string): Promise<{ sub: StripeSub; clientSecret: string | null }>;
  readSubscription(id: string): Promise<StripeSub>;
  /** Drops an unpaid, unfinished subscription. */
  cancel(id: string): Promise<void>;
  recordRow(sub: SubscriptionLike): Promise<void>;
  now(): Date;
};

type Refusal = "removed" | "member" | "store_member" | "held" | "unavailable" | "bad_promo" | "price_changed" | "error";
export type PrepareResult =
  /** `reference` is what finishCheckout is asked about afterwards. */
  | { ok: true; mode: "setup" | "payment"; clientSecret: string; reference: string }
  | { ok: false; reason: Refusal };
export type FinishResult =
  | { ok: true; membership: Membership; period: Period; terms: Terms; trialEnd: string | null; /** For someone who paid today. */ renewsOn: string | null }
  /** The payment hasn't gone through, or not yet. */
  | { ok: false; reason: Refusal | "not_paid" };

const ENDED = new Set(["canceled", "incomplete_expired"]);
const UNFINISHED = "incomplete";

/** Their trial, if they've never had a membership; and its end. */
function trialOf(plan: CheckoutPlan, returning: boolean, tc: { settings: TrialSettings; rescueMonths: number | null; coveredUntil: string | null }, now: Date): { trial: TrialOffer | null; trialEnd: string | null } {
  if (returning) return { trial: null, trialEnd: null };
  const input = { plan, settings: tc.settings, now, rescueMonths: tc.rescueMonths, coveredUntil: tc.coveredUntil };
  return { trial: trialOfferFor(input), trialEnd: trialEndFor(input).trialEnd.toISOString() };
}

/** What the page shows for one plan and code, worked out the same way as what
 *  is then charged. `returning` means they've had a membership before. */
export async function quote(deps: CheckoutDeps, input: { plan: CheckoutPlan; code: string | null; returning: boolean; customer: string | null; now?: Date }): Promise<
  { ok: true; terms: Terms; trialEnd: string | null; promo: FoundPromo | null; priceId: string } | { ok: false; reason: "unavailable" | "bad_promo" }
> {
  const now = input.now ?? deps.now();
  const [price, tc, promo] = await Promise.all([deps.price(input.plan), deps.trialContext(), input.code ? deps.findPromo(input.code) : null]);
  if (!price) return { ok: false, reason: "unavailable" };
  const { trial, trialEnd } = trialOf(input.plan, input.returning, tc, now);
  if (input.code && !(promo && promoFits(promo, { priceCents: price.cents, product: price.product, customer: input.customer, returning: input.returning, trial, trialEnd, now }))) {
    return { ok: false, reason: "bad_promo" };
  }
  return { ok: true, terms: termsFor({ priceCents: price.cents, discount: promo?.discount ?? null, trial, trialEnd, now }), trialEnd, promo, priceId: price.id };
}

/** Nobody starts a second membership: our records, then Stripe's own. */
async function standing(deps: CheckoutDeps): Promise<{ refuse: Refusal } | { rows: number; customer: string | null; subs: StripeSub[] }> {
  if (await deps.barred()) return { refuse: "removed" };
  const blocked = await deps.blocked();
  if (blocked) return { refuse: blocked };
  const rows = await deps.stripeRows();
  if (liveSubscription(rows, deps.now())) return { refuse: "member" };
  const customer = await deps.existingCustomer();
  const subs = customer ? await deps.customerSubscriptions(customer) : [];
  if (subs.some((s) => !ENDED.has(s.status) && s.status !== UNFINISHED)) return { refuse: "member" };
  return { rows: rows.length, customer, subs };
}
/** Had a membership before. An unfinished checkout isn't one. */
export const hasBeenMember = (rows: number, subs: { status: string; trial_end?: number | null }[]) => rows > 0 || subs.some((s) => s.status === "canceled");

/** Tapping Subscribe now: everything is checked again, then Stripe is asked
 *  for what its card form or Apple Pay needs. `expectCents` is what the page
 *  said is due today; if that's no longer true, nothing starts. */
export async function prepareCheckout(deps: CheckoutDeps, input: { userId: string; membership: Membership; period: Period; code: string | null; expectCents: number }): Promise<PrepareResult> {
  try {
    const s = await standing(deps);
    if ("refuse" in s) return { ok: false, reason: s.refuse };
    const plan = planFor(input.membership, input.period);
    const q = await quote(deps, { plan, code: input.code, returning: hasBeenMember(s.rows, s.subs), customer: s.customer });
    if (!q.ok) return q;
    if (q.terms.dueTodayCents !== input.expectCents) return { ok: false, reason: "price_changed" };

    const customer = s.customer ?? (await deps.customerFor());
    const metadata: Record<string, string> = { kind: "flock_checkout", user_id: input.userId, plan, ...(q.promo ? { promo: q.promo.code } : {}) };
    if (checkoutMode(q.terms.dueTodayCents) === "setup") {
      const setup = await deps.createSetup({ customer, metadata });
      return setup.clientSecret ? { ok: true, mode: "setup", clientSecret: setup.clientSecret, reference: setup.id } : { ok: false, reason: "error" };
    }
    // An earlier try that was never paid for is dropped first, so only one can
    // ever be paid.
    for (const old of s.subs.filter((x) => x.status === UNFINISHED)) await deps.cancel(old.id);
    const { sub, clientSecret } = await deps.createSubscription(
      {
        customer,
        items: [{ price: q.priceId, quantity: 1 }],
        payment_behavior: "default_incomplete",
        payment_settings: { save_default_payment_method: "on_subscription", payment_method_types: ["card"] },
        ...(q.promo ? { discounts: [{ promotion_code: q.promo.id }] } : {}),
        metadata: { ...metadata, kind: "flock_billing" },
        expand: ["latest_invoice.confirmation_secret"],
      },
      `flock-checkout-${input.userId}-${s.subs.length}-${plan}-${q.promo?.id ?? "none"}`,
    );
    return clientSecret ? { ok: true, mode: "payment", clientSecret, reference: sub.id } : { ok: false, reason: "error" };
  } catch (err) {
    console.error("[checkout] prepare failed", err instanceof Error ? err.message : err);
    return { ok: false, reason: "error" };
  }
}

/** After the card was accepted. Everything is read from Stripe again; the
 *  page's word is never taken. Safe to ask twice. */
export async function finishCheckout(deps: CheckoutDeps, input: { userId: string; reference: string }): Promise<FinishResult> {
  try {
    if (input.reference.startsWith("seti_")) return await finishSetup(deps, input.userId, input.reference);
    const sub = await deps.readSubscription(input.reference);
    const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
    if (customer !== (await deps.existingCustomer()) || sub.metadata?.user_id !== input.userId) return { ok: false, reason: "error" };
    if (sub.status !== "active") return { ok: false, reason: "not_paid" };
    await deps.recordRow(sub);
    return await receipt(deps, sub, true);
  } catch (err) {
    console.error("[checkout] finish failed", err instanceof Error ? err.message : err);
    return { ok: false, reason: "error" };
  }
}

async function finishSetup(deps: CheckoutDeps, userId: string, id: string): Promise<FinishResult> {
  const setup = await deps.readSetup(id);
  const customer = await deps.existingCustomer();
  if (!customer || setup.customer !== customer || setup.metadata.kind !== "flock_checkout" || setup.metadata.user_id !== userId) return { ok: false, reason: "error" };
  if (setup.status !== "succeeded" || !setup.paymentMethod) return { ok: false, reason: "not_paid" };
  const pick = pickFor(setup.metadata.plan ?? "");
  if (!pick) return { ok: false, reason: "error" };
  const plan = planFor(pick.membership, pick.period);

  // Asked twice (a slow phone, a reload): the membership this card already made.
  const mine = (await deps.customerSubscriptions(customer)).find((x) => x.metadata?.checkout === id && !ENDED.has(x.status));
  if (mine) {
    await deps.recordRow(mine);
    return receipt(deps, mine, false);
  }
  const s = await standing(deps);
  if ("refuse" in s) return { ok: false, reason: s.refuse };
  const returning = hasBeenMember(s.rows, s.subs);
  // Counted from when they tapped, so asking again asks for the same thing.
  const now = new Date(setup.created * 1000);
  const q = await quote(deps, { plan, code: setup.metadata.promo ?? null, returning, customer, now });
  if (!q.ok) return q;
  if (q.terms.dueTodayCents !== 0) return { ok: false, reason: "price_changed" };

  const metadata = { kind: "flock_billing", user_id: userId, plan, checkout: id, ...(q.promo ? { promo: q.promo.code } : {}) };
  const params = q.trialEnd
    ? { ...trialSubscriptionParams({ customerId: customer, priceId: q.priceId, plan, userId, trialEnd: new Date(q.trialEnd), promotionCodeId: q.promo?.id }), default_payment_method: setup.paymentMethod, metadata }
    : {
        customer, items: [{ price: q.priceId, quantity: 1 }], default_payment_method: setup.paymentMethod,
        payment_settings: { save_default_payment_method: "on_subscription" as const },
        ...(q.promo ? { discounts: [{ promotion_code: q.promo.id }] } : {}), metadata,
      };
  // The same key for two tabs at once, so Stripe itself refuses the second.
  const { sub } = await deps.createSubscription(params, `flock-checkout-${userId}-${s.subs.length}-${q.promo?.id ?? "none"}`);
  await deps.recordRow(sub);
  return { ok: true, ...pick, terms: q.terms, trialEnd: q.trialEnd, renewsOn: renewal(sub, q.terms) };
}

/** The next charge, for a membership with no free trial. */
function renewal(sub: StripeSub, terms: Terms): string | null {
  const end = terms.trial ? null : sub.items?.data[0]?.current_period_end;
  return end ? new Date(end * 1000).toISOString() : null;
}

/** The welcome page's facts, for a membership that exists. */
async function receipt(deps: CheckoutDeps, sub: StripeSub, paidToday: boolean): Promise<FinishResult> {
  // From the price, never from the label Stripe keeps: the label says what they
  // joined on, and a plan change on Stripe's page doesn't update it.
  const pick = pickFor(deps.planOf(sub.items?.data[0]?.price?.id) ?? "");
  if (!pick) return { ok: false, reason: "error" };
  const start = new Date((sub.created ?? deps.now().getTime() / 1000) * 1000);
  const q = await quote(deps, { plan: planFor(pick.membership, pick.period), code: null, returning: paidToday || !sub.trial_end, customer: null, now: start });
  if (!q.ok) return q;
  let terms = q.terms;
  if (sub.metadata?.promo) {
    // Read straight from the code: it fitted when they joined.
    const promo = await deps.findPromo(sub.metadata.promo);
    if (promo) terms = termsFor({ priceCents: terms.priceCents, discount: promo.discount, trial: terms.trial, trialEnd: q.trialEnd, now: start });
  }
  return { ok: true, ...pick, terms, renewsOn: renewal(sub, terms), trialEnd: q.trialEnd && sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : q.trialEnd };
}
