/** The real Stripe, database and email behind freeTime.ts. Test mode only,
 *  through getBillingStripe(). Logs carry Stripe ids only. */
import { webBillingEnabled, type SubscriptionLike } from "./billing";
import { applyFreeTime, type FreeTimeResult } from "./freeTime";

/** For one person, or everyone owed something (the 15-minute job). */
export async function settleFreeTime(userId: string | null): Promise<FreeTimeResult> {
  if (!webBillingEnabled(process.env)) return { moved: 0, skipped: 0, failed: 0 };
  const { getBillingStripe, billingPrices } = await import("./stripe.server");
  const { recordRow } = await import("./billing.functions");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  const stripe = getBillingStripe();
  const rpc = async (name: string, args: Record<string, unknown>) => {
    const { data, error } = await db.rpc(name, args);
    if (error) throw new Error(`${name} failed: ${error.message}`);
    return data;
  };
  return applyFreeTime({
    prices: billingPrices(),
    giftMoves: async () => (await rpc("billing_gift_holds_due", { p_user_id: userId })) ?? [],
    rescueMoves: async () => (await rpc("billing_rescue_time_due", { p_user_id: userId })) ?? [],
    read: async (id) => (await stripe.subscriptions.retrieve(id)) as unknown as SubscriptionLike,
    moveCharge: async (id, change) => (await stripe.subscriptions.update(id, change)) as unknown as SubscriptionLike,
    saveHold: async (h) => {
      await rpc("billing_gift_hold_save", { p_user_id: h.userId, p_subscription_id: h.subscriptionId, p_own_end: h.ownEnd, p_extended_to: h.extendedTo, p_added: h.added });
    },
    record: recordRow,
    linkRescue: async (redemptionId, subscriptionId) => {
      await rpc("billing_link_rescue_trial", { p_redemption_id: redemptionId, p_subscription_id: subscriptionId });
    },
    alert: async (subscriptionId, chargeOn) => {
      try {
        // Claimed first, so two runs at once send one email.
        const { data } = await db.from("billing_gift_holds").update({ alerted_at: new Date().toISOString() })
          .eq("subscription_id", subscriptionId)
          .or(`alerted_at.is.null,alerted_at.lt.${new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()}`)
          .select("subscription_id");
        if (!data?.length) return;
        const { buildFreeTimeAlertEmail, foundingAlertTo } = await import("./billingEmails");
        const { ALERT_SENDER_NAME } = await import("./saveErrorAlerts");
        const { sendTransactionalEmail } = await import("./brevoEmail.server");
        const mail = buildFreeTimeAlertEmail({ subscriptionId, chargeOn });
        const sent = await sendTransactionalEmail({ to: foundingAlertTo(process.env), subject: mail.subject, htmlContent: mail.html, textContent: mail.text, senderName: ALERT_SENDER_NAME, tag: "free_time_alert" });
        if (!sent.ok && !sent.skipped) await db.from("billing_gift_holds").update({ alerted_at: null }).eq("subscription_id", subscriptionId);
      } catch (err) {
        console.error("[free time] alert failed", err instanceof Error ? err.message : err);
      }
    },
  });
}

/** After something else has worked: it never fails because of this, and the
 *  15-minute job picks up anything left. */
export async function settleFreeTimeQuietly(userId: string): Promise<void> {
  try {
    await settleFreeTime(userId);
  } catch (err) {
    console.error("[free time] left for the next run", err instanceof Error ? err.message : err);
  }
}
