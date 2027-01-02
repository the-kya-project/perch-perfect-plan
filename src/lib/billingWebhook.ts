/**
 * What the Stripe billing webhook (/api/public/stripe/billing) does with a
 * verified event. Everything it needs from Stripe and the database comes in
 * through `deps`, so npm run test:billing can run it on fixtures; the real
 * wiring is billingWebhook.server.ts.
 *
 * Trial-first billing (Nov 30, 2026): every member's subscription starts
 * trialing with no card when they join (billing.functions.ts,
 * startMembershipTrial). The webhook keeps the entitlement row in step with
 * Stripe through the whole life of it:
 *   trial start           customer.subscription.created
 *   trial ending soon     customer.subscription.trial_will_end
 *   card added            checkout.session.completed (mode setup, kind flock_card)
 *                         or payment_method.attached (the Customer Portal)
 *   paused / resumed      customer.subscription.paused / .resumed
 *   canceled              customer.subscription.deleted
 *   payment failed        invoice.payment_failed (founding: Brittany is emailed)
 *   refunded              charge.refunded: a full refund of the latest paid
 *                         period cancels now; any other refund leaves the
 *                         membership and emails Brittany (billingRefunds.ts)
 * A card added to a paused subscription resumes it at once and charges today.
 *
 * Never trusts event order (payments-plan section c): whatever the event, it
 * re-reads the subscription from Stripe and writes the row from that. Each
 * event is claimed once in billing_events; one that fails is left unfinished
 * and the error goes up, so the route returns 500 and Stripe retries.
 */
import { discountsToRemove, subscriptionRow, type BillingPrices, type SubscriptionLike, type SubscriptionRow } from "./billing";
import { refundAction, type RefundAlert, type RefundedCharge } from "./billingRefunds";

/** The parts of a Stripe event the handler reads. */
export type BillingEventLike = {
  id: string;
  type: string;
  data: { object: Record<string, unknown> & { id?: string } };
};

export type BillingDeps = {
  prices: BillingPrices;
  retrieveSubscription(id: string): Promise<SubscriptionLike>;
  /** The account a Stripe customer belongs to (billing_customers), or null. */
  userForCustomer(customerId: string): Promise<string | null>;
  record(userId: string, row: SubscriptionRow): Promise<void>;
  /** Clears every discount on a subscription (a founding one must have none). */
  removeDiscounts(subscriptionId: string): Promise<void>;
  /** True when the event still needs handling (new, or an earlier try failed). */
  claimEvent(eventId: string, type: string, objectId: string | null): Promise<boolean>;
  finishEvent(eventId: string, outcome: string): Promise<void>;
  /** The card a card-add Checkout collected. */
  setupPaymentMethod(setupIntentId: string): Promise<string | null>;
  /** The customer's subscriptions that haven't ended. */
  liveSubscriptions(customerId: string): Promise<SubscriptionLike[]>;
  /** Puts the card on the customer (default for invoices) and the subscription. */
  setCard(customerId: string, subscriptionId: string, paymentMethodId: string): Promise<void>;
  /** Resumes a paused subscription, billing from today, and pays its first invoice now (billingStripeOps.ts). */
  resume(subscriptionId: string): Promise<SubscriptionLike>;
  /** Emails Brittany about a failed founding payment, once per invoice. */
  alertFoundingFailure(input: { invoiceId: string; userId: string; subscriptionId: string }): Promise<void>;
  /** The refunded charge as Stripe has it now, and what it paid for. */
  readRefundedCharge(chargeId: string): Promise<RefundedCharge>;
  /** The invoice that paid for the subscription's latest paid period. */
  latestPeriodInvoice(subscriptionId: string): Promise<string | null>;
  /** Cancels now: no proration, no final invoice, no refund. Already canceled is fine. */
  cancelNow(subscriptionId: string): Promise<void>;
  /** Emails Brittany that a refund left the membership in place, once per refund. */
  alertRefund(input: RefundAlert): Promise<void>;
  /** A gift (or comp) gives them the Flock right now, so nothing is charged. */
  covered(userId: string): Promise<boolean>;
  /** Removed from the Flock, or using a removed person's address (backlog 2.14). */
  barred(userId: string): Promise<boolean>;
  /** Cancels what they started and emails Brittany the full amount. Never throws. */
  settleBarred(userId: string): Promise<void>;
  /** The account no longer exists. Throws when that can't be told. */
  accountGone(userId: string): Promise<boolean>;
  /** Cancels a membership whose account was deleted, and emails Brittany. */
  endLate(subscriptionId: string): Promise<void>;
};

export type BillingWebhookResult =
  | { handled: "recorded"; subscription: string; plan: string; status: string }
  | { handled: "card_added"; subscriptions: number }
  | { handled: "refund"; outcome: "canceled" | "kept" | "already_ended"; subscription: string }
  | { handled: "duplicate" }
  | { handled: "ignored"; why: string };

const SUBSCRIPTION_EVENTS = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "customer.subscription.trial_will_end",
]);
const INVOICE_EVENTS = new Set(["invoice.paid", "invoice.payment_failed", "invoice.payment_succeeded"]);

const idOf = (v: unknown): string | null =>
  typeof v === "string" ? v : v && typeof v === "object" && typeof (v as { id?: unknown }).id === "string" ? (v as { id: string }).id : null;

/** Which subscription an event is about, or why it isn't ours. */
export function subscriptionIdOf(event: BillingEventLike): { id: string } | { ignore: string } {
  const o = event.data.object;
  if (event.type === "checkout.session.completed") {
    const md = (o.metadata ?? {}) as Record<string, string>;
    if (o.mode !== "subscription") return { ignore: "not a subscription checkout" };
    if (md.kind !== "flock_billing") return { ignore: "not a Flock billing checkout" };
    const id = idOf(o.subscription);
    return id ? { id } : { ignore: "checkout has no subscription" };
  }
  if (SUBSCRIPTION_EVENTS.has(event.type)) {
    return o.id ? { id: o.id } : { ignore: "subscription event without an id" };
  }
  if (INVOICE_EVENTS.has(event.type)) {
    // API 2025-03-31 and later: invoice.parent.subscription_details.subscription;
    // older versions: invoice.subscription.
    const parent = o.parent as { subscription_details?: { subscription?: unknown } } | null | undefined;
    const id = idOf(parent?.subscription_details?.subscription) ?? idOf(o.subscription);
    return id ? { id } : { ignore: "invoice isn't for a subscription" };
  }
  return { ignore: event.type };
}

export type CardAdded =
  | { customerId: string; setupIntentId: string; subscriptionId: string | null; objectId: string }
  | { customerId: string; paymentMethodId: string; objectId: string };

/** A card added: a finished card-add Checkout (setup mode), or a card
 *  attached another way (the Customer Portal). */
export function cardAdded(event: BillingEventLike): CardAdded | null {
  const o = event.data.object;
  if (event.type === "checkout.session.completed") {
    const md = (o.metadata ?? {}) as Record<string, string>;
    if (o.mode !== "setup" || md.kind !== "flock_card" || o.status !== "complete") return null;
    const customerId = idOf(o.customer);
    const setupIntentId = idOf(o.setup_intent);
    if (!o.id || !customerId || !setupIntentId) throw new Error("card checkout is missing its details");
    return { customerId, setupIntentId, subscriptionId: md.subscription_id ?? null, objectId: o.id };
  }
  if (event.type === "payment_method.attached") {
    const customerId = idOf(o.customer);
    if (!o.id || !customerId) return null;
    return { customerId, paymentMethodId: o.id, objectId: o.id };
  }
  return null;
}

type Recorded = { row: SubscriptionRow; userId: string; stripped: boolean };

async function recordFresh(sub: SubscriptionLike, deps: BillingDeps, expectUser?: string): Promise<Recorded | { why: string }> {
  const parsed = subscriptionRow(sub, deps.prices);
  if (!parsed.ok) return { why: parsed.why };
  const row = parsed.row;
  // The account comes from billing_customers, which only our own server writes
  // (a customer it created for a signed-in member). Metadata must agree.
  const userId = await deps.userForCustomer(row.customerId);
  if (!userId) return { why: "unknown customer" };
  if (expectUser && expectUser !== userId) throw new Error(`customer ${row.customerId} belongs to another account`);
  const mdUser = sub.metadata?.user_id;
  if (mdUser && mdUser !== userId) throw new Error(`subscription ${sub.id} metadata names another account`);
  // Promotion codes never apply to the founding price (backlog 1.17).
  const stripped = discountsToRemove(row.plan, sub).length > 0;
  if (stripped) await deps.removeDiscounts(sub.id);
  await deps.record(userId, row);
  return { row, userId, stripped };
}

/** A membership of ours that started while its account was being deleted
 *  (accountBilling.ts): nobody can manage it, so it's ended before it charges. */
async function endIfAccountGone(sub: SubscriptionLike, deps: BillingDeps): Promise<boolean> {
  const userId = sub.metadata?.user_id;
  if (sub.metadata?.kind !== "flock_billing" || !userId || sub.status === "canceled" || sub.status === "incomplete_expired") return false;
  const customerId = idOf(sub.customer);
  if (!customerId || (await deps.userForCustomer(customerId)) || !(await deps.accountGone(userId))) return false;
  await deps.endLate(sub.id);
  return true;
}

async function handleCardAdded(event: BillingEventLike, card: CardAdded, deps: BillingDeps): Promise<BillingWebhookResult> {
  const fresh = await deps.claimEvent(event.id, event.type, card.objectId);
  if (!fresh) return { handled: "duplicate" };
  const userId = await deps.userForCustomer(card.customerId);
  if (!userId) {
    await deps.finishEvent(event.id, "ignored: unknown customer");
    return { handled: "ignored", why: "unknown customer" };
  }
  // Never resume and charge someone who can't use the Flock.
  if (await deps.barred(userId)) {
    await deps.settleBarred(userId);
    await deps.finishEvent(event.id, "card not used: this account can't use the Flock");
    return { handled: "ignored", why: "account can't use the Flock" };
  }
  const paymentMethodId = "setupIntentId" in card ? await deps.setupPaymentMethod(card.setupIntentId) : card.paymentMethodId;
  if (!paymentMethodId) throw new Error("card event has no payment method");

  let subs = (await deps.liveSubscriptions(card.customerId)).filter((s) => !s.metadata?.kind || s.metadata.kind === "flock_billing");
  if ("subscriptionId" in card && card.subscriptionId) subs = subs.filter((s) => s.id === card.subscriptionId);
  // During a gift a paused membership stays paused: the card is kept, and
  // nothing is charged.
  const covered = subs.some((s) => s.status === "paused") && (await deps.covered(userId));
  let n = 0;
  for (const s of subs) {
    await deps.setCard(card.customerId, s.id, paymentMethodId);
    // A paused trial picks up again at once, charged today.
    const after = s.status === "paused" && !covered ? await deps.resume(s.id) : await deps.retrieveSubscription(s.id);
    const r = await recordFresh(after, deps, userId);
    if ("row" in r) n += 1;
  }
  await deps.finishEvent(event.id, `card added to ${n} subscription(s)`);
  return { handled: "card_added", subscriptions: n };
}

/** A refund, whoever made it (the Stripe Dashboard, usually). Everything is
 *  decided from what Stripe says now, so late or repeated events are safe, and
 *  a try that failed halfway picks up where it stopped. */
async function handleRefund(event: BillingEventLike, deps: BillingDeps): Promise<BillingWebhookResult> {
  const chargeId = event.data.object.id;
  // Members are charged through their Stripe customer. A gift has none: its
  // refunds belong to the gift webhook.
  if (!chargeId || !idOf(event.data.object.customer)) return { handled: "ignored", why: "refund isn't for a member" };
  if (!(await deps.claimEvent(event.id, event.type, chargeId))) return { handled: "duplicate" };
  const ignore = async (why: string): Promise<BillingWebhookResult> => {
    await deps.finishEvent(event.id, `ignored: ${why}`);
    return { handled: "ignored", why };
  };

  const charge = await deps.readRefundedCharge(chargeId);
  const { subscriptionId, invoiceId } = charge;
  if (!subscriptionId || !invoiceId) return ignore("refund isn't for a subscription");

  // The same checks as every other event: a Flock price, a known customer.
  const sub = await deps.retrieveSubscription(subscriptionId);
  const before = await recordFresh(sub, deps);
  if (!("row" in before)) return ignore(before.why);

  const latest = charge.fullyRefunded ? await deps.latestPeriodInvoice(subscriptionId) : null;
  const action = refundAction(charge, sub.status, latest);

  if (action.do === "cancel") {
    await deps.cancelNow(subscriptionId);
    const after = await recordFresh(await deps.retrieveSubscription(subscriptionId), deps);
    if (!("row" in after) || after.row.status !== "canceled") throw new Error(`refund ${chargeId}: ${subscriptionId} isn't canceled yet`);
    await deps.finishEvent(event.id, `refunded in full: ${after.row.plan} canceled`);
    return { handled: "refund", outcome: "canceled", subscription: subscriptionId };
  }
  if (action.do === "alert") {
    for (const r of charge.refunds) {
      await deps.alertRefund({
        refundId: r.id, refundCents: r.amountCents, chargeId, chargeCents: charge.amountCents, chargeRefundedCents: charge.amountRefundedCents,
        currency: charge.currency, invoiceId, subscriptionId, subscriptionStatus: sub.status, userId: before.userId, why: action.why,
      });
    }
    await deps.finishEvent(event.id, `refund (${action.why}): ${before.row.plan} kept`);
    return { handled: "refund", outcome: "kept", subscription: subscriptionId };
  }
  await deps.finishEvent(event.id, "refund: the membership had already ended");
  return { handled: "refund", outcome: "already_ended", subscription: subscriptionId };
}

export async function handleBillingEvent(event: BillingEventLike, deps: BillingDeps): Promise<BillingWebhookResult> {
  if (event.type === "charge.refunded") return handleRefund(event, deps);
  const card = cardAdded(event);
  if (card) return handleCardAdded(event, card, deps);

  const target = subscriptionIdOf(event);
  if ("ignore" in target) return { handled: "ignored", why: target.ignore };

  const fresh = await deps.claimEvent(event.id, event.type, target.id);
  if (!fresh) return { handled: "duplicate" };

  const sub = await deps.retrieveSubscription(target.id);
  const r = await recordFresh(sub, deps);
  if (!("row" in r)) {
    if (await endIfAccountGone(sub, deps)) {
      await deps.finishEvent(event.id, "canceled: its account was deleted");
      return { handled: "ignored", why: "account deleted" };
    }
    await deps.finishEvent(event.id, `ignored: ${r.why}`);
    return { handled: "ignored", why: r.why };
  }
  const { row, userId, stripped } = r;

  // Every failed payment on a founding membership reaches Brittany.
  if (event.type === "invoice.payment_failed" && row.plan === "founding" && event.data.object.id) {
    await deps.alertFoundingFailure({ invoiceId: event.data.object.id, userId, subscriptionId: row.subscriptionId });
  }

  // A payment that finished in the same moments as a removal, or one Stripe
  // took before the cancellation went through. The row above gives no access.
  if ((row.status !== "canceled" || event.type === "invoice.paid") && (await deps.barred(userId))) await deps.settleBarred(userId);

  await deps.finishEvent(event.id, `recorded: ${row.plan} ${row.status}${stripped ? ", discount removed" : ""}`);
  return { handled: "recorded", subscription: row.subscriptionId, plan: row.plan, status: row.status };
}
