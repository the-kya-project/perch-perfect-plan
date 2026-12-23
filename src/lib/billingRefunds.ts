/**
 * What a refunded membership payment does (Brittany, Dec 23, 2026), as rules
 * with nothing that talks to Stripe or the database. The webhook runs them
 * (billingWebhook.ts, charge.refunded); the Stripe reads are refundOps in
 * billingStripeOps.ts; the steps in the Stripe Dashboard are
 * docs/flock/refunds.md.
 *
 *   fully refunded (one refund, or several adding up), and it paid for the
 *   latest paid period             → cancel the subscription now
 *   anything else (part of a payment, or an older payment)
 *                                  → leave the membership, email Brittany once
 *                                    per refund
 *   the subscription already ended → nothing to do
 */
export type RefundedCharge = {
  chargeId: string;
  /** Stripe's own word that nothing of the payment is left. */
  fullyRefunded: boolean;
  amountCents: number;
  amountRefundedCents: number;
  currency: string;
  /** Refunds that went through or are on their way (never failed or canceled ones). */
  refunds: { id: string; amountCents: number }[];
  /** The invoice the charge paid, and its subscription; null for a one-time payment. */
  invoiceId: string | null;
  subscriptionId: string | null;
};

/** The parts of a Stripe invoice that say whether it paid for a period. */
export type PaidInvoiceLike = {
  id?: string;
  amount_paid: number;
  lines: { data: { parent?: { subscription_item_details?: { proration?: boolean | null; subscription?: string | null } | null } | null }[] };
};

/** Paid real money for a period of this subscription: not a trial's $0
 *  invoice, and not one that only settles a plan change partway through. */
export function paidForPeriod(invoice: PaidInvoiceLike, subscriptionId: string): boolean {
  return invoice.amount_paid > 0 && invoice.lines.data.some((l) => {
    const d = l.parent?.subscription_item_details;
    return !!d && !d.proration && d.subscription === subscriptionId;
  });
}

const ENDED = new Set(["canceled", "incomplete_expired"]);

export type RefundAction = { do: "nothing" } | { do: "cancel" } | { do: "alert"; why: RefundAlertReason };
export type RefundAlertReason = "partial" | "older_payment";

export function refundAction(charge: RefundedCharge, subscriptionStatus: string, latestPeriodInvoiceId: string | null): RefundAction {
  if (ENDED.has(subscriptionStatus)) return { do: "nothing" };
  if (!charge.fullyRefunded) return { do: "alert", why: "partial" };
  if (!charge.invoiceId || charge.invoiceId !== latestPeriodInvoiceId) return { do: "alert", why: "older_payment" };
  return { do: "cancel" };
}

export type RefundAlert = {
  refundId: string;
  refundCents: number;
  chargeId: string;
  chargeCents: number;
  chargeRefundedCents: number;
  currency: string;
  invoiceId: string;
  subscriptionId: string;
  subscriptionStatus: string;
  userId: string;
  why: RefundAlertReason;
};
