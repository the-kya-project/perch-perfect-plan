/** The real Stripe, database and email behind freeTime.ts, while
 *  website billing is on (webBillingAccess.ts). Logs carry Stripe ids only. */
import type { SubscriptionLike } from "./billing";
import { webBillingAccount, webBillingEnabled, webBillingFor } from "./webBillingAccess";
import { applyFreeTime, type FreeTimeResult } from "./freeTime";

/** For one person, or everyone owed something (the 15-minute job). */
export async function settleFreeTime(person: string | null): Promise<FreeTimeResult> {
  const on = person ? webBillingFor(process.env, person) : webBillingEnabled(process.env);
  if (!on) return { moved: 0, skipped: 0, failed: 0 };
  // null is everyone, unless billing is limited to one account.
  const userId = person ?? webBillingAccount(process.env);
  const { getBillingStripe, billingPrices } = await import("./stripe.server");
  const { moveNextCharge } = await import("./billingStripeOps");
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
    betaMoves: async () => (await rpc("billing_beta_time_due", { p_user_id: userId })) ?? [],
    betaMoved: async (useId) => { await rpc("billing_beta_moved", { p_use_id: useId }); },
    read: async (id) => (await stripe.subscriptions.retrieve(id)) as unknown as SubscriptionLike,
    moveCharge: async (id, change) => (await moveNextCharge(stripe, id, change)) as unknown as SubscriptionLike,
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
        let claimed: "billing_gift_holds" | "beta_code_uses" = "billing_gift_holds";
        if (!data?.length) {
          // No gift on this membership: a beta code's own note keeps count.
          const beta = await db.from("beta_code_uses").update({ alerted_at: new Date().toISOString() })
            .eq("subscription_id", subscriptionId).is("moved_at", null)
            .or(`alerted_at.is.null,alerted_at.lt.${new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()}`)
            .select("subscription_id");
          if (!beta.data?.length) return;
          claimed = "beta_code_uses";
        }
        const { buildFreeTimeAlertEmail, foundingAlertTo } = await import("./billingEmails");
        const { ALERT_SENDER_NAME } = await import("./saveErrorAlerts");
        const { sendTransactionalEmail } = await import("./brevoEmail.server");
        const mail = buildFreeTimeAlertEmail({ subscriptionId, chargeOn });
        const sent = await sendTransactionalEmail({ to: foundingAlertTo(process.env), subject: mail.subject, htmlContent: mail.html, textContent: mail.text, senderName: ALERT_SENDER_NAME, tag: "free_time_alert" });
        if (!sent.ok && !sent.skipped) await db.from(claimed).update({ alerted_at: null }).eq("subscription_id", subscriptionId);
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
