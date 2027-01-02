/**
 * A membership that started in the moments its account was being deleted: the
 * email to Brittany, and the webhook's half of ending it. The other half is
 * endLateMemberships (accountBilling.ts). Stripe ids only, never a name.
 */
import type { LateMembership } from "./accountBilling";

/** True only when Supabase says there's no such account. Any other failure
 *  throws, so the webhook answers 500 and Stripe tries again. */
export async function accountGone(userId: string): Promise<boolean> {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(userId)) return false;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (data?.user) return false;
  if (error?.code === "user_not_found" || error?.status === 404) return true;
  throw new Error(`account read failed: ${error?.code ?? error?.status ?? "no answer"}`);
}

/** Ends one subscription now. Whoever ends it sends the one email: Stripe says
 *  "missing" to everyone after the first. */
export async function endLateSubscription(subscriptionId: string): Promise<void> {
  const { getBillingStripe } = await import("./stripe.server");
  const { stripeCancelOps } = await import("./billingStripeOps");
  try {
    await stripeCancelOps(getBillingStripe()).cancelNow(subscriptionId);
  } catch (err) {
    if ((err as { code?: string } | null)?.code === "resource_missing") return;
    throw err;
  }
  await tellLateMembership({ ended: true, subscriptionId });
}

/** What they paid on it, in cents; null when Stripe can't say. */
async function paidOn(subscriptionId: string): Promise<{ cents: number; currency: string } | null> {
  try {
    const { getBillingStripe } = await import("./stripe.server");
    const { data } = await getBillingStripe().invoices.list({ subscription: subscriptionId, limit: 100 }, { timeout: 10_000, maxNetworkRetries: 1 });
    return { cents: data.reduce((n, i) => n + i.amount_paid, 0), currency: data[0]?.currency ?? "usd" };
  } catch {
    return null;
  }
}

/** Never throws: the membership is already dealt with. */
export async function tellLateMembership(what: LateMembership): Promise<void> {
  const id = what.ended ? what.subscriptionId : what.customerId;
  console.warn(`[billing] late membership: ${id} ${what.ended ? "ended, its account was deleted" : "couldn't be checked after its account was deleted"}`);
  try {
    const { buildLateMembershipEmail, foundingAlertTo } = await import("./billingEmails");
    const { ALERT_SENDER_NAME } = await import("./saveErrorAlerts");
    const { sendTransactionalEmail } = await import("./brevoEmail.server");
    const mail = buildLateMembershipEmail(what.ended ? { ...what, paid: await paidOn(what.subscriptionId) } : what);
    const sent = await sendTransactionalEmail({ to: foundingAlertTo(process.env), subject: mail.subject, htmlContent: mail.html, textContent: mail.text, senderName: ALERT_SENDER_NAME, tag: "late_membership" });
    if (!sent.ok) console.error(`[billing] late membership email for ${id} not sent (${sent.skipped ?? sent.status ?? "error"})`);
  } catch (err) {
    console.error(`[billing] late membership email for ${id} failed`, err instanceof Error ? err.message : err);
  }
}
