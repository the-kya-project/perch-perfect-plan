/**
 * The real Stripe, database and email behind removalBilling.ts, plus the
 * member's own messages (backlog 2.14). Used by the admin functions
 * (flockStanding.functions.ts), the 15-minute hook, the Stripe and store
 * webhooks, and account deletion. Logs carry ids and error codes only.
 */
import { endRemovedMembership, sendRemovalAlerts, type RemovalFacts } from "./removalBilling";
import { removalRefunds } from "./removalRefund";
import type { MemberMessage } from "./flockStandingEmails";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function rpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await (await admin()).rpc(name, args);
  if (error) throw Object.assign(new Error(`${name}: ${error.message}`), { code: error.code });
  return data as T;
}

export const removalFacts = (userId: string) => rpc<RemovalFacts>("flock_removal_facts", { p_user_id: userId });

/** Why this account can't join, pay or redeem; null for everyone else.
 *  `attempt` puts a stopped try in the private history. */
export const flockDoor = (userId: string, attempt?: string) =>
  rpc<"removed" | "email_blocked" | null>("flock_door", { p_user_id: userId, p_attempt: attempt ?? null });

async function readCustomer(userId: string): Promise<string | null> {
  const { data, error } = await (await admin()).from("billing_customers").select("stripe_customer_id").eq("user_id", userId).maybeSingle();
  if (error) throw Object.assign(new Error("billing customer read failed"), { code: error.code });
  return data?.stripe_customer_id ?? null;
}

async function loadStripe() {
  const { getBillingStripe, billingPrices } = await import("./stripe.server");
  const { membershipPayments, stripeCancelOps } = await import("./billingStripeOps");
  const stripe = getBillingStripe();
  return { ...stripeCancelOps(stripe), payments: (customerId: string) => membershipPayments(stripe, customerId, billingPrices()) };
}

/** What the refund would be if they were removed now, for the admin's form. */
export async function previewRefunds(userId: string) {
  const customerId = await readCustomer(userId);
  if (!customerId) return [];
  return removalRefunds(await (await loadStripe()).payments(customerId), Date.now()).filter((r) => r.why !== "late");
}

export function endMembership(userId: string): Promise<{ ok: boolean }> {
  return endRemovedMembership(
    {
      facts: removalFacts,
      readCustomer,
      loadStripe,
      save: async (id, r) => {
        await rpc("flock_membership_end_result", { p_user_id: id, p_ok: r.ok, p_error: r.error, p_refunds: r.refunds, p_canceled: r.canceled });
      },
      now: () => Date.now(),
      logError: (line) => console.error(line),
    },
    userId,
  );
}

export async function tellBrittany(userId: string): Promise<{ sent: number; failed: number }> {
  const db = await admin();
  return sendRemovalAlerts(
    {
      facts: removalFacts,
      claim: (id, key) => rpc<boolean>("flock_removal_alert_claim", { p_user_id: id, p_key: key }),
      markSent: async (key) => { await rpc("flock_removal_alert_sent", { p_key: key }); },
      wasSent: async (prefix) => {
        const { data, error } = await db.from("flock_removal_alerts").select("key").eq("user_id", userId).not("emailed_at", "is", null);
        if (error) throw new Error(`flock_removal_alerts: ${error.message}`);
        return ((data ?? []) as { key: string }[]).some((r) => r.key.startsWith(prefix));
      },
      send: async (id, alert, facts) => {
        const { buildRemovalAlert } = await import("./flockStandingEmails");
        const { foundingAlertTo } = await import("./billingEmails");
        const { ALERT_SENDER_NAME } = await import("./saveErrorAlerts");
        const { sendTransactionalEmail } = await import("./brevoEmail.server");
        const mail = buildRemovalAlert(alert, facts, { customerId: alert.kind === "stripe_failed" ? await readCustomer(id) : null });
        const sent = await sendTransactionalEmail({ to: foundingAlertTo(process.env), subject: mail.subject, htmlContent: mail.html, textContent: mail.text, senderName: ALERT_SENDER_NAME, tag: "flock_removal_alert" });
        if (!sent.ok) console.warn(`[flock removal] alert ${alert.kind} for user=${id} not sent (${sent.skipped ?? sent.status ?? "error"})`);
        return sent.ok;
      },
      noteStoreCharge: async (id, detail) => { await rpc("flock_note_store_charge", { p_user_id: id, p_detail: detail }); },
      now: () => Date.now(),
    },
    userId,
  );
}

const TAG = { paused: "flock_paused", removed: "flock_removed", pause_ended: "flock_pause_ended", let_back_in: "flock_let_back_in" } as const;

export async function emailMember(userId: string, kind: MemberMessage): Promise<boolean> {
  const db = await admin();
  const facts = await removalFacts(userId);
  if ((kind === "paused" || kind === "removed") && (facts.state !== kind || facts.message_emailed_at)) return true;
  const { data: who } = await db.auth.admin.getUserById(userId);
  const to = who?.user?.email as string | undefined;
  if (!to) return false;
  const { lifecycleLocaleFor } = await import("./emailLocale.server");
  const { buildMemberMessage } = await import("./flockStandingEmails");
  const { sendTransactionalEmail } = await import("./brevoEmail.server");
  const mail = buildMemberMessage(kind, facts, await lifecycleLocaleFor(db, userId, facts.locale));
  const sent = await sendTransactionalEmail({ to, subject: mail.subject, htmlContent: mail.html, textContent: mail.text, tag: TAG[kind] });
  if (sent.ok && (kind === "paused" || kind === "removed")) await rpc("flock_standing_emailed", { p_user_id: userId });
  return sent.ok;
}

/** After a payment by someone who can't use the Flock: end it, and tell
 *  Brittany. Never throws: the 15-minute hook finishes what doesn't work. */
export async function settleBarred(userId: string): Promise<void> {
  try {
    await endMembership(userId);
    await tellBrittany(userId);
  } catch (err) {
    console.error(`[flock removal] user=${userId}: not settled yet`, err instanceof Error ? err.message : err);
  }
}

/** Just before an account is deleted: the refund amounts and emails that only
 *  the account's rows can produce. Never stops the deletion. */
export async function settleBeforeDeletion(userId: string): Promise<void> {
  try {
    if (!(await removalFacts(userId)).barred) return;
    await endMembership(userId);
    const { failed } = await tellBrittany(userId);
    const owed = (await removalFacts(userId)).web?.refunds ?? [];
    if (failed && owed.length) {
      console.error(`[flock removal] user=${userId} is deleting their account with a refund email unsent: ${owed.map((r) => `${r.invoice_id} ${r.amount_cents} ${r.currency}`).join(", ")}`);
    }
  } catch (err) {
    console.error(`[flock removal] user=${userId}: not settled before deletion`, err instanceof Error ? err.message : err);
  }
}

/** The 15-minute hook. */
export async function runFlockRemovals(): Promise<{ retried: number; unconfirmed: number; alertsSent: number; alertsFailed: number; messagesSent: number; messagesFailed: number }> {
  const out = { retried: 0, unconfirmed: 0, alertsSent: 0, alertsFailed: 0, messagesSent: 0, messagesFailed: 0 };
  for (const { user_id } of (await rpc<{ user_id: string }[]>("flock_membership_ends_pending")) ?? []) {
    out.retried += 1;
    const ok = await endMembership(user_id).then((r) => r.ok, () => false);
    if (!ok) out.unconfirmed += 1;
  }
  for (const { user_id } of (await rpc<{ user_id: string }[]>("flock_barred_accounts")) ?? []) {
    const r = await tellBrittany(user_id).catch(() => ({ sent: 0, failed: 1 }));
    out.alertsSent += r.sent; out.alertsFailed += r.failed;
  }
  for (const { user_id } of (await rpc<{ user_id: string }[]>("flock_standing_unsent")) ?? []) {
    const state = (await removalFacts(user_id)).state;
    if (state && (await emailMember(user_id, state).catch(() => false))) out.messagesSent += 1; else out.messagesFailed += 1;
  }
  return out;
}
