/**
 * The real Stripe and database behind handleBillingEvent (billingWebhook.ts).
 * Every write goes through the service-role functions from
 * 20261123180000_billing_foundation.sql; a database error throws, so the route
 * returns 500 and Stripe retries.
 */
import type { SubscriptionLike } from "./billing";
import { handleBillingEvent, type BillingDeps, type BillingEventLike } from "./billingWebhook";
import { webBillingFor } from "./webBillingAccess";
import { refundOps, resumeAndCharge } from "./billingStripeOps";

export async function handleStripeBillingEvent(event: BillingEventLike) {
  const { getBillingStripe, billingPrices } = await import("./stripe.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const stripe = getBillingStripe();
  const db = supabaseAdmin as any;

  const deps: BillingDeps = {
    prices: billingPrices(),
    retrieveSubscription: async (id) => (await stripe.subscriptions.retrieve(id)) as unknown as SubscriptionLike,
    userForCustomer: async (customerId) => {
      const { data, error } = await db.from("billing_customers").select("user_id").eq("stripe_customer_id", customerId).maybeSingle();
      if (error) throw new Error(`billing customer read failed: ${error.message}`);
      if (data && !webBillingFor(process.env, data.user_id)) {
        console.warn("[billing] ignored: website billing isn't on for this customer", customerId);
        return null;
      }
      return data?.user_id ?? null;
    },
    record: async (userId, row) => {
      const { error } = await db.rpc("billing_record_stripe_subscription", {
        p_user_id: userId,
        p_customer_id: row.customerId,
        p_subscription_id: row.subscriptionId,
        p_plan: row.plan,
        p_status: row.status,
        p_product_id: row.productId,
        p_current_period_end: row.currentPeriodEnd,
        p_cancel_at_period_end: row.cancelAtPeriodEnd,
        p_will_renew: row.willRenew,
        p_has_payment_method: row.hasPaymentMethod,
        p_trial_end: row.trialEnd,
      });
      if (error) throw new Error(`billing_record_stripe_subscription failed: ${error.message}`);
    },
    removeDiscounts: async (id) => {
      // An empty string clears the subscription's discounts.
      await stripe.subscriptions.update(id, { discounts: "" });
    },
    claimEvent: async (eventId, type, objectId) => {
      const { data, error } = await db.rpc("billing_claim_event", { p_provider: "stripe", p_event_id: eventId, p_event_type: type, p_object_id: objectId });
      if (error) throw new Error(`billing_claim_event failed: ${error.message}`);
      return data === true;
    },
    finishEvent: async (eventId, outcome) => {
      const { error } = await db.rpc("billing_finish_event", { p_provider: "stripe", p_event_id: eventId, p_outcome: outcome });
      if (error) throw new Error(`billing_finish_event failed: ${error.message}`);
    },
    setupPaymentMethod: async (id) => {
      const setup = await stripe.setupIntents.retrieve(id);
      const method = setup.payment_method;
      return typeof method === "string" ? method : method?.id ?? null;
    },
    liveSubscriptions: async (customerId) => {
      const subs = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 });
      return subs.data.filter((s) => s.status !== "canceled" && s.status !== "incomplete_expired") as unknown as SubscriptionLike[];
    },
    setCard: async (customerId, subscriptionId, paymentMethodId) => {
      await stripe.customers.update(customerId, { invoice_settings: { default_payment_method: paymentMethodId } });
      await stripe.subscriptions.update(subscriptionId, { default_payment_method: paymentMethodId });
    },
    // Resumes the paused subscription and pays its first invoice now.
    resume: async (id) => (await resumeAndCharge(stripe, id)) as unknown as SubscriptionLike,
    alertFoundingFailure: async ({ invoiceId, userId, subscriptionId }) => {
      const { error: insErr } = await db.from("billing_founding_alerts")
        .upsert({ invoice_id: invoiceId, user_id: userId, subscription_id: subscriptionId }, { onConflict: "invoice_id", ignoreDuplicates: true });
      if (insErr) throw new Error(`billing_founding_alerts insert failed: ${insErr.message}`);
      const { data: row, error: readErr } = await db.from("billing_founding_alerts").select("emailed_at").eq("invoice_id", invoiceId).maybeSingle();
      if (readErr) throw new Error(`billing_founding_alerts read failed: ${readErr.message}`);
      if (row?.emailed_at) return;
      const { data: who } = await (supabaseAdmin as any).auth.admin.getUserById(userId);
      const { buildFoundingFailureEmail, foundingAlertTo } = await import("./billingEmails");
      const { ALERT_SENDER_NAME } = await import("./saveErrorAlerts");
      const { sendTransactionalEmail } = await import("./brevoEmail.server");
      const mail = buildFoundingFailureEmail({ invoiceId, subscriptionId, memberEmail: who?.user?.email ?? null });
      const sent = await sendTransactionalEmail({ to: foundingAlertTo(process.env), subject: mail.subject, htmlContent: mail.html, textContent: mail.text, senderName: ALERT_SENDER_NAME, tag: "founding_payment_failed" });
      if (sent.ok) {
        await db.from("billing_founding_alerts").update({ emailed_at: new Date().toISOString() }).eq("invoice_id", invoiceId);
      } else if (!sent.skipped) {
        // Stripe retries the event, and this sends again until it goes.
        throw new Error(`founding payment alert not sent: ${sent.error ?? sent.status}`);
      } else {
        console.warn("[billing] founding payment alert skipped", sent.skipped);
      }
    },
    ...refundOps(stripe),
    covered: async (userId) => {
      const { trialContext } = await import("./billing.functions");
      const { coveredUntil, rescuePending, rescueRedemptionId } = await trialContext(userId);
      return (coveredUntil !== null && new Date(coveredUntil) > new Date()) || rescuePending || rescueRedemptionId !== null;
    },
    barred: async (userId) => {
      const { flockDoor } = await import("./removalBilling.server");
      return (await flockDoor(userId)) !== null;
    },
    settleBarred: async (userId) => {
      const { settleBarred } = await import("./removalBilling.server");
      await settleBarred(userId);
    },
    accountGone: async (userId) => (await import("./lateMembership.server")).accountGone(userId),
    endLate: async (id) => (await import("./lateMembership.server")).endLateSubscription(id),
    alertRefund: async (input) => {
      const { error: insErr } = await db.from("billing_refund_alerts")
        .upsert({ refund_id: input.refundId, user_id: input.userId, subscription_id: input.subscriptionId, charge_id: input.chargeId }, { onConflict: "refund_id", ignoreDuplicates: true });
      if (insErr) throw new Error(`billing_refund_alerts insert failed: ${insErr.message}`);
      const { data: row, error: readErr } = await db.from("billing_refund_alerts").select("emailed_at").eq("refund_id", input.refundId).maybeSingle();
      if (readErr) throw new Error(`billing_refund_alerts read failed: ${readErr.message}`);
      if (row?.emailed_at) return;
      const { buildRefundKeptEmail, foundingAlertTo } = await import("./billingEmails");
      const { ALERT_SENDER_NAME } = await import("./saveErrorAlerts");
      const { sendTransactionalEmail } = await import("./brevoEmail.server");
      const mail = buildRefundKeptEmail(input);
      const sent = await sendTransactionalEmail({ to: foundingAlertTo(process.env), subject: mail.subject, htmlContent: mail.html, textContent: mail.text, senderName: ALERT_SENDER_NAME, tag: "membership_refund_kept" });
      if (sent.ok) {
        const { error } = await db.from("billing_refund_alerts").update({ emailed_at: new Date().toISOString() }).eq("refund_id", input.refundId);
        if (error) console.error("[billing] refund alert sent but not marked", input.refundId, error.message);
      } else if (!sent.skipped) {
        // Stripe retries the event, and this sends again until it goes.
        throw new Error(`refund alert not sent: ${sent.error ?? sent.status}`);
      } else {
        console.warn("[billing] refund alert skipped", sent.skipped);
      }
    },
  };
  return handleBillingEvent(event, deps);
}
