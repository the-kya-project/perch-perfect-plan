/**
 * Stripe steps the billing webhook takes, shared with the test-mode
 * walkthrough (scripts/billing-walkthrough.ts) so both run exactly the same
 * code. Server-only: imported by billingWebhook.server.ts.
 */
import type Stripe from "stripe";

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
