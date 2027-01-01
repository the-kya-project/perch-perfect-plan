/**
 * Stripe steps the billing webhook and account deletion take, shared with the
 * test-mode scripts (scripts/billing-walkthrough.ts,
 * scripts/account-billing-stripe.ts, scripts/billing-refund-stripe.ts) so both run exactly the same code.
 * Server-only: imported by billingWebhook.server.ts and account.functions.ts.
 */
import type Stripe from "stripe";
import type { StripeCancelOps } from "./accountBilling";
import { paidForPeriod, type RefundedCharge } from "./billingRefunds";
import { planForPrice, subscriptionRow, waitingSwitch, type BillingPrices, type SubscriptionLike } from "./billing";
import type { ChargeMove } from "./freeTime";
import type { MembershipPayment } from "./removalRefund";
import { isYearly, lowerPrice, type ChargePreview, type FreshSubscription, type PreviewDiscount } from "./billingNotices";

/**
 * A card added to a paused membership: resume the same subscription, billing
 * from today, and charge it now.
 *
 * Stripe's resume creates the first invoice but leaves it open, and the
 * subscription stays paused until that invoice is paid (found in the #628
 * test-mode walkthrough). So the invoice is paid here, off-session, with the
 * card just added. A declined card leaves the subscription paused with the
 * invoice open; the member sees the paused screen and can try another card.
 */
export async function resumeAndCharge(stripe: Stripe, subscriptionId: string): Promise<Stripe.Subscription> {
  const resumed = await stripe.subscriptions.resume(subscriptionId, { billing_cycle_anchor: "now", proration_behavior: "none" });
  const invoiceId = typeof resumed.latest_invoice === "string" ? resumed.latest_invoice : resumed.latest_invoice?.id;
  if (invoiceId) {
    const invoice = await stripe.invoices.retrieve(invoiceId);
    if (invoice.status === "draft") await stripe.invoices.finalizeInvoice(invoiceId, { auto_advance: true });
    if (invoice.status === "draft" || invoice.status === "open") {
      try {
        await stripe.invoices.pay(invoiceId, { off_session: true });
      } catch (err) {
        console.warn("[billing] resume charge failed", err instanceof Error ? err.message : err);
      }
    }
  }
  return stripe.subscriptions.retrieve(subscriptionId);
}

/**
 * The Stripe calls account deletion makes (accountBilling.ts): closing open
 * membership checkouts (gifts are one-time payments, so "payment" mode is
 * skipped; they carry no customer either), then every
 * subscription on the customer, whatever its status, and an immediate cancel
 * with no proration, no final invoice and no refund. Each call gives up after
 * 10 seconds a try, so a Stripe outage ends in our own message, not a timeout.
 */
export function stripeCancelOps(stripe: Stripe): StripeCancelOps {
  const opts = { timeout: 10_000, maxNetworkRetries: 1 };
  return {
    listOpenCheckouts: async (customerId) => {
      const open: { id: string }[] = [];
      for await (const s of stripe.checkout.sessions.list({ customer: customerId, status: "open", limit: 100 }, opts)) {
        if (s.mode !== "payment") open.push({ id: s.id });
      }
      return open;
    },
    closeCheckout: async (id) => {
      try {
        return { status: (await stripe.checkout.sessions.expire(id, {}, opts)).status };
      } catch (err) {
        // Stripe refuses when it was just paid or has already expired: ask which.
        const { status } = await stripe.checkout.sessions.retrieve(id, {}, opts);
        if (status === "open") throw err;
        return { status };
      }
    },
    listSubscriptions: async (customerId) => {
      const all: { id: string; status: string; created: number }[] = [];
      for await (const s of stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 }, opts)) {
        all.push({ id: s.id, status: s.status, created: s.created });
      }
      return all;
    },
    cancelNow: async (id) => {
      const s = await stripe.subscriptions.cancel(id, { prorate: false, invoice_now: false }, opts);
      return { status: s.status };
    },
  };
}

/** What the webhook asks Stripe about a refund (billingRefunds.ts). */
export function refundOps(stripe: Stripe) {
  return {
    /** Re-reads the charge, its refunds, and what it paid for. Invoices and
     *  charges are linked through invoice payments (API 2025-03-31 and later);
     *  charge.invoice no longer exists. */
    readRefundedCharge: async (chargeId: string): Promise<RefundedCharge> => {
      const charge = await stripe.charges.retrieve(chargeId);
      const out: RefundedCharge = {
        chargeId, fullyRefunded: charge.refunded, amountCents: charge.amount, amountRefundedCents: charge.amount_refunded,
        currency: charge.currency, refunds: [], invoiceId: null, subscriptionId: null,
      };
      const intent = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
      if (!intent) return out;
      const payments = await stripe.invoicePayments.list({ payment: { type: "payment_intent", payment_intent: intent }, limit: 1 });
      const paidFor = payments.data[0]?.invoice;
      const invoiceId = typeof paidFor === "string" ? paidFor : paidFor?.id;
      if (!invoiceId) return out;
      const invoice = await stripe.invoices.retrieve(invoiceId);
      const subscription = invoice.parent?.subscription_details?.subscription;
      out.invoiceId = invoiceId;
      out.subscriptionId = (typeof subscription === "string" ? subscription : subscription?.id) ?? null;
      for await (const r of stripe.refunds.list({ charge: chargeId, limit: 100 })) {
        if (r.status !== "failed" && r.status !== "canceled") out.refunds.push({ id: r.id, amountCents: r.amount });
      }
      return out;
    },
    /** The newest invoice that paid for a period of this subscription. */
    latestPeriodInvoice: async (subscriptionId: string): Promise<string | null> => {
      for await (const i of stripe.invoices.list({ subscription: subscriptionId, status: "paid", limit: 20 })) {
        if (i.id && paidForPeriod(i, subscriptionId)) return i.id;
      }
      return null;
    },
    /** Ends it now, with the same call account deletion uses. Already gone
     *  counts as done; the caller re-reads the subscription either way. */
    cancelNow: async (subscriptionId: string): Promise<void> => {
      try {
        await stripeCancelOps(stripe).cancelNow(subscriptionId);
      } catch (err) {
        if ((err as { code?: string } | null)?.code !== "resource_missing") throw err;
      }
    },
  };
}

/**
 * Every membership payment a customer has made, for working out what a removed
 * member is owed (removalRefund.ts). Reads only. The charge comes through
 * invoice payments, as in refundOps.
 */
export async function membershipPayments(stripe: Stripe, customerId: string, prices: BillingPrices): Promise<MembershipPayment[]> {
  const opts = { timeout: 10_000, maxNetworkRetries: 1 };
  const subs = new Map<string, Stripe.Subscription>();
  for await (const s of stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 }, opts)) subs.set(s.id, s);
  const out: MembershipPayment[] = [];
  for await (const invoice of stripe.invoices.list({ customer: customerId, status: "paid", limit: 100 }, opts)) {
    const parent = invoice.parent?.subscription_details?.subscription;
    const subscriptionId = typeof parent === "string" ? parent : parent?.id;
    const sub = subscriptionId ? subs.get(subscriptionId) : undefined;
    if (!invoice.id || !subscriptionId || !sub || invoice.amount_paid <= 0) continue;
    const line = invoice.lines.data.find((l) => {
      const d = l.parent?.subscription_item_details;
      return !!d && !d.proration && d.subscription === subscriptionId;
    });
    const priceId = line ? line.pricing?.price_details?.price : sub.items.data[0]?.price.id;
    const price = typeof priceId === "string" ? priceId : priceId?.id ?? null;
    const plan = planForPrice(price, prices) ?? planForPrice(sub.items.data[0]?.price.id, prices);
    if (!plan) continue; // not a Flock membership
    let chargeId: string | null = null;
    let refundedCents = 0;
    for await (const p of stripe.invoicePayments.list({ invoice: invoice.id, limit: 10 }, opts)) {
      if (p.status !== "paid") continue;
      const intentId = typeof p.payment.payment_intent === "string" ? p.payment.payment_intent : p.payment.payment_intent?.id;
      if (!intentId) continue;
      const intent = await stripe.paymentIntents.retrieve(intentId, { expand: ["latest_charge"] }, opts);
      const charge = typeof intent.latest_charge === "string" ? null : intent.latest_charge;
      if (!charge) continue;
      chargeId ??= charge.id;
      refundedCents += charge.amount_refunded;
    }
    out.push({
      invoiceId: invoice.id, chargeId, subscriptionId, plan,
      paidAt: (invoice.status_transitions.paid_at ?? invoice.created) * 1000,
      paidCents: invoice.amount_paid, refundedCents, currency: invoice.currency,
      period: line ? { start: line.period.start * 1000, end: line.period.end * 1000 } : null,
      subscription: { status: sub.status, createdAt: sub.created * 1000, canceledAt: sub.ended_at ? sub.ended_at * 1000 : null },
    });
  }
  return out;
}

export type UnreadSwitch = (err: unknown) => Promise<void>;

/** Notes that Stripe wouldn't show a waiting plan change: an error report and a
 *  log line, with Stripe's own codes and nothing about the person or the key. */
export const reportUnreadSwitch = (route: string, mechanism: "server_fn_middleware" | "server_route"): UnreadSwitch => async (err) => {
  const e = (err ?? {}) as { type?: string; statusCode?: number; code?: string };
  const report = new Error(`Stripe wouldn't show a waiting plan change (${[e.type, e.statusCode, e.code].filter(Boolean).join(", ") || "no details"})`);
  report.name = "WaitingSwitchUnread";
  console.error("[billing]", report.message);
  const { captureServerException } = await import("./errorTelemetry");
  await captureServerException(report, { route, mechanism });
};

/**
 * Reads memberships with any waiting plan change included. When Stripe won't
 * show the change (a key without the permission, say), reads them again without
 * it and reports that, so everything else still works. A second failure isn't
 * about the change, so it's thrown.
 */
export async function readWithSwitch<T>(read: (includeSwitch: boolean) => Promise<T>, report: UnreadSwitch): Promise<T> {
  let refused: unknown;
  try {
    return await read(true);
  } catch (err) {
    refused = err;
  }
  const without = await read(false);
  await report(refused).catch(() => undefined);
  return without;
}

/** What the emails before a charge ask Stripe (billingNotices.ts). */
export function noticeOps(stripe: Stripe, prices: BillingPrices, unread: UnreadSwitch = reportUnreadSwitch("/api/public/hooks/trial-reminders", "server_route")) {
  const opts = { timeout: 10_000, maxNetworkRetries: 1 };
  /** The price Stripe will charge from that day, for when it has a waiting
   *  change it wouldn't show: the next invoice names the plan. */
  const invoicedPrice = async (id: string, starts: number | null | undefined) => {
    const next = await stripe.invoices.createPreview({ subscription: id }, opts);
    const price = next.lines.data.find((l) => l.period.start === starts)?.pricing?.price_details?.price;
    return typeof price === "string" ? price : price?.id;
  };
  const read = async (id: string) => {
    const sub = await readWithSwitch((all) => stripe.subscriptions.retrieve(id, { expand: all ? ["customer", "schedule"] : ["customer"] }, opts), unread);
    const waiting = waitingSwitch(sub as unknown as SubscriptionLike);
    const parsed = subscriptionRow(sub as unknown as SubscriptionLike, prices);
    const customer = typeof sub.customer === "string" || sub.customer.deleted ? null : sub.customer;
    // What that day's charge is for: the plan they have, or the one it changes to.
    const item = sub.items.data[0];
    const unseen = typeof sub.schedule === "string" ? await invoicedPrice(id, item?.current_period_end) : undefined;
    const price = waiting?.price ?? unseen ?? item?.price.id;
    return { sub, row: parsed.ok ? parsed.row : null, customer, price, nextPlan: planForPrice(price, prices) };
  };
  return {
    readSubscription: async (id: string): Promise<FreshSubscription> => {
      const { sub, row, customer, nextPlan } = await read(id);
      return {
        plan: row?.plan ?? null,
        nextPlan,
        status: sub.status,
        chargeOn: row?.currentPeriodEnd ?? null,
        canceling: sub.cancel_at_period_end || !!sub.cancel_at,
        paused: !!sub.pause_collection,
        // Stripe charges the subscription's card, or else the customer's.
        hasCard: !!(sub.default_payment_method ?? sub.default_source ?? customer?.invoice_settings?.default_payment_method ?? customer?.default_source),
      };
    },
    /** Stripe's own preview of the next invoice, and of a regular one once
     *  every discount that ends has ended. */
    previewCharge: async (id: string): Promise<ChargePreview> => {
      const { sub, row, customer, price, nextPlan } = await read(id);
      const item = sub.items.data[0];
      if (!row?.currentPeriodEnd || !customer || !nextPlan) throw new Error("subscription can't be previewed");
      const next = await stripe.invoices.createPreview({ subscription: id, expand: ["discounts.source.coupon"] }, opts);
      // It has to be the charge the email is about: this plan, from that day.
      const starts = Date.parse(row.currentPeriodEnd) / 1000;
      if (!next.lines.data.some((l) => l.period.start === starts && l.pricing?.price_details?.price === price)) {
        throw new Error("Stripe's next invoice isn't for this plan and date");
      }
      const coupons = next.discounts.map((d) => {
        const c = typeof d === "string" || d.deleted ? null : d.source.coupon;
        if (!c || typeof c === "string") throw new Error("a discount couldn't be read");
        return { coupon: c, end: (d as Stripe.Discount).end };
      });
      const kept = coupons.filter((c) => c.coupon.duration === "forever").map((c) => ({ coupon: c.coupon.id }));
      const later = await stripe.invoices.createPreview({
        customer: customer.id,
        automatic_tax: { enabled: sub.automatic_tax.enabled },
        subscription_details: { items: [{ price, quantity: item.quantity ?? 1 }] },
        discounts: kept.length ? kept : "",
      }, opts);
      const discounts: PreviewDiscount[] = coupons.map((c) => ({
        duration: c.coupon.duration, months: c.coupon.duration_in_months, end: c.end ? new Date(c.end * 1000).toISOString() : null,
      }));
      return {
        firstCents: next.amount_due,
        laterCents: later.total,
        currency: next.currency,
        lower: lowerPrice({ dueCents: next.amount_due, totalCents: next.total }, later.total, discounts, row.currentPeriodEnd, isYearly(nextPlan)),
      };
    },
  };
}

const idOf = (x: string | { id: string } | null | undefined) => (typeof x === "string" ? x : x?.id);

/**
 * Moves a membership's next charge (freeTime.ts). Stripe refuses that on a
 * membership whose move to a cheaper plan is waiting, so there the waiting
 * change moves with it: same plan until the new day, then the one they chose.
 */
export async function moveNextCharge(stripe: Stripe, id: string, change: ChargeMove): Promise<Stripe.Subscription> {
  const before = await stripe.subscriptions.retrieve(id);
  const scheduleId = idOf(before.schedule);
  if (!scheduleId) return stripe.subscriptions.update(id, change);
  const schedule = await stripe.subscriptionSchedules.retrieve(scheduleId);
  const now = schedule.phases.findIndex((p) => p.start_date === schedule.current_phase?.start_date);
  const [current, next, ...more] = now < 0 ? [] : schedule.phases.slice(now);
  // Only the shape Stripe's own page makes. Anything else is for a person.
  if (!current || !next || more.length) throw new Error("the waiting plan change isn't one we can move");
  const keep = (p: Stripe.SubscriptionSchedule.Phase) => ({
    items: p.items.map((i) => ({ price: idOf(i.price)!, quantity: i.quantity ?? 1 })),
    discounts: p.discounts.flatMap((d): Stripe.SubscriptionScheduleUpdateParams.Phase.Discount[] => {
      const discount = idOf(d.discount), coupon = idOf(d.coupon), promotion_code = idOf(d.promotion_code);
      return discount ? [{ discount }] : promotion_code ? [{ promotion_code }] : coupon ? [{ coupon }] : [];
    }),
    proration_behavior: "none" as const,
  });
  await stripe.subscriptionSchedules.update(scheduleId, {
    end_behavior: schedule.end_behavior === "cancel" ? "cancel" : "release",
    proration_behavior: "none",
    phases: [
      { ...keep(current), start_date: current.start_date, end_date: change.trial_end, trial_end: change.trial_end },
      { ...keep(next), end_date: change.trial_end + (next.end_date - next.start_date) },
    ],
  });
  return change.metadata ? stripe.subscriptions.update(id, { metadata: change.metadata }) : stripe.subscriptions.retrieve(id);
}
