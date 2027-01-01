/**
 * The real Stripe, database and email behind runChargeNotices
 * (billingNotices.ts). Called by the daily hook only while billing is on.
 */
import { webBillingFor } from "./webBillingAccess";
import { runChargeNotices, type NoticeResult, type UpcomingCharge } from "./billingNotices";

export async function sendChargeNotices(enabled: boolean): Promise<NoticeResult> {
  if (!enabled) return { off: true };
  const { getBillingStripe, billingPrices } = await import("./stripe.server");
  const { noticeOps } = await import("./billingStripeOps");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { buildChargeNoticeEmail, buildNoticeAlertEmail, foundingAlertTo } = await import("./billingEmails");
  const { brevoBlockedAddresses, isUndeliverableAddress, sendTransactionalEmail } = await import("./brevoEmail.server");
  const { ALERT_SENDER_NAME } = await import("./saveErrorAlerts");
  const db = supabaseAdmin as any;
  const row = (q: any, i: UpcomingCharge) => q.eq("subscription_id", i.subscription_id).eq("kind", i.kind).eq("charge_on", i.charge_on);
  // Read once per run, and only when there's something to send.
  let blocked: ReturnType<typeof brevoBlockedAddresses> | null = null;

  return runChargeNotices({
    enabled,
    now: () => new Date(),
    upcoming: async () => {
      const { data, error } = await db.rpc("billing_charges_upcoming");
      if (error) throw new Error(`billing_charges_upcoming: ${error.message}`);
      return ((data ?? []) as UpcomingCharge[]).filter((c) => webBillingFor(process.env, c.user_id));
    },
    ...noticeOps(getBillingStripe(), billingPrices()),
    claim: async (i) => {
      const { data, error } = await db.rpc("billing_claim_charge_notice", { p_user_id: i.user_id, p_subscription_id: i.subscription_id, p_kind: i.kind, p_charge_on: i.charge_on });
      if (error) throw new Error(`billing_claim_charge_notice: ${error.message}`);
      return data === true;
    },
    finish: async (i, outcome) => {
      // It has gone: try hard to remember that, so it doesn't go twice.
      for (let n = 0; ; n++) {
        const { error } = await row(db.from("billing_charge_notices").update({ outcome, done_at: new Date().toISOString() }), i);
        if (!error) return;
        if (n >= 2) throw new Error(`charge notice went but wasn't recorded: ${error.message}`);
      }
    },
    release: async (i) => {
      const { error } = await row(db.from("billing_charge_notices").delete(), i).is("outcome", null);
      if (error) console.error("[billing] charge notice not released", i.subscription_id, error.message);
    },
    send: async (i, plan, charge) => {
      const { data: who, error } = await db.auth.admin.getUserById(i.user_id);
      if (error) throw new Error(`account read failed: ${error.message}`);
      const email = who?.user?.email as string | undefined;
      if (!email || isUndeliverableAddress(email)) return "unreachable";
      // Brevo accepts mail to a blocked address and quietly drops it.
      const list = await (blocked ??= brevoBlockedAddresses());
      if (!list) return "failed";
      if (list.has(email.trim().toLowerCase())) return "unreachable";
      const first = (who?.user?.user_metadata?.first_name as string | undefined) ?? null;
      const mail = buildChargeNoticeEmail(i.kind, { chargeOn: i.charge_on, plan, charge, firstName: first });
      const sent = await sendTransactionalEmail({ to: email, subject: mail.subject, htmlContent: mail.html, textContent: mail.text, tag: i.kind === "yearly_renewal" ? "yearly_renewal_notice" : "trial_charge_notice" });
      return sent.ok ? "sent" : "failed";
    },
    alert: async (item, reason) => {
      const mail = buildNoticeAlertEmail({ item, reason });
      const sent = await sendTransactionalEmail({ to: foundingAlertTo(process.env), subject: mail.subject, htmlContent: mail.html, textContent: mail.text, senderName: ALERT_SENDER_NAME, tag: "charge_notice_alert" });
      return sent.ok;
    },
  });
}
