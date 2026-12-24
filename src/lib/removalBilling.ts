/**
 * Ending a removed Flock member's website membership, and telling Brittany what
 * to refund (backlog 2.14). Everything it touches comes in through `deps`, so
 * npm run test:flock-standing runs it on stand-ins; the real wiring is
 * removalBilling.server.ts.
 *
 * Safe to run any number of times, by anyone: the removal itself, the 15-minute
 * hook, the Stripe webhook when a removed person is charged anyway, "Try again
 * now", and account deletion. What's already canceled is skipped, a refund
 * amount is written down once and never changed, and each email goes once.
 */
import { codeOf, endStripeMembership, type StripeCancelOps } from "./accountBilling";
import { removalRefunds, type MembershipPayment, type RemovalRefund, type WebEnd } from "./removalRefund";

/** public.flock_removal_facts(). */
export type RemovalFacts = {
  name: string | null;
  first_name: string | null;
  locale: string | null;
  barred: "removed" | "email_blocked" | null;
  state: "paused" | "removed" | null;
  since: string | null;
  ends_at: string | null;
  reason: string | null;
  acted_by: string | null;
  content_due_at: string | null;
  message_emailed_at: string | null;
  ends_removed_at: string | null;
  gift_until: string | null;
  store_membership: { source: "apple" | "google"; plan: string; renews_at: string | null; will_renew: boolean; ref: string } | null;
  web: WebEnd | null;
  store: "apple" | "google" | null;
  birds: number;
  has_journeys: boolean;
};

export type EndDeps = {
  facts(userId: string): Promise<RemovalFacts>;
  readCustomer(userId: string): Promise<string | null>;
  loadStripe(): Promise<StripeCancelOps & { payments(customerId: string): Promise<MembershipPayment[]> }>;
  /** flock_membership_end_result: returns the refunds that are new. */
  save(userId: string, r: { ok: boolean; error: string | null; refunds: RemovalRefund[]; canceled: number }): Promise<void>;
  now(): number;
  logError(line: string): void;
};

export async function endRemovedMembership(deps: EndDeps, userId: string): Promise<{ ok: boolean }> {
  const facts = await deps.facts(userId);
  const customerId = await deps.readCustomer(userId);
  if (!customerId) return { ok: true };
  const at = Date.parse(facts.ends_removed_at ?? facts.since ?? "") || deps.now();
  // Let back in before Stripe confirmed: finish the old membership, and leave
  // anything they've started since alone.
  const barred = facts.barred !== null;
  const { canceled, problem } = await endStripeMembership(() => deps.loadStripe(), customerId, {
    checkouts: barred,
    subscription: (s) => barred || (s.created ?? 0) * 1000 <= at,
  });
  let error = problem;
  let refunds: RemovalRefund[] = [];
  if (!error) {
    try {
      refunds = removalRefunds(await (await deps.loadStripe()).payments(customerId), at, { includeNew: barred });
    } catch (err) {
      error = `canceled, but the payments could not be read for ${customerId} (${codeOf(err)})`;
    }
  }
  if (error) deps.logError(`[flock removal] user=${userId}: ${error}; it will be tried again`);
  await deps.save(userId, { ok: !error, error, refunds, canceled });
  return { ok: !error };
}

export type AdminAlert =
  | { kind: "refund"; refund: RemovalRefund; giftUntil: string | null }
  | { kind: "stripe_failed" }
  | { kind: "stripe_confirmed" }
  | { kind: "store"; renewed: boolean }
  | { kind: "gift"; until: string };

export type AlertDeps = {
  facts(userId: string): Promise<RemovalFacts>;
  /** True when this email is this caller's to send (new, or an earlier try failed). */
  claim(userId: string, key: string): Promise<boolean>;
  markSent(key: string): Promise<void>;
  wasSent(prefix: string): Promise<boolean>;
  /** False when it didn't go: it's tried again by the next run. */
  send(userId: string, alert: AdminAlert, facts: RemovalFacts): Promise<boolean>;
  noteStoreCharge(userId: string, detail: Record<string, unknown>): Promise<void>;
  now(): number;
};

const DAY = 86_400_000;

/** Every email Brittany is due about this person, each once. Returns how many
 *  couldn't be sent. */
export async function sendRemovalAlerts(deps: AlertDeps, userId: string): Promise<{ sent: number; failed: number }> {
  const f = await deps.facts(userId);
  const since = f.since ?? f.ends_removed_at ?? "";
  const out = { sent: 0, failed: 0 };
  const once = async (key: string, alert: AdminAlert): Promise<boolean> => {
    if (!(await deps.claim(userId, key))) return false;
    if (await deps.send(userId, alert, f)) { await deps.markSent(key); out.sent += 1; } else out.failed += 1;
    return true;
  };

  const giftKey = `gift:${userId}:${since}`;
  const giftUntil = f.barred === "removed" ? f.gift_until : null;
  const refunds = f.web?.refunds ?? [];
  for (const [i, refund] of refunds.entries()) {
    await once(`refund:${refund.invoice_id}`, { kind: "refund", refund, giftUntil: i === 0 ? giftUntil : null });
  }
  // The gift's time left goes in the refund email when there is one.
  if (giftUntil && refunds.length === 0 && f.web?.status !== "pending") await once(giftKey, { kind: "gift", until: giftUntil });

  const failedKey = `stripe:${userId}:${since}:`;
  if (f.web?.status === "pending") {
    // At once, then once a day until it works.
    const day = Math.max(0, Math.floor((deps.now() - Date.parse(f.ends_removed_at ?? since)) / DAY)) || 0;
    await once(`${failedKey}${day}`, { kind: "stripe_failed" });
  } else if (f.web && refunds.length === 0 && (await deps.wasSent(failedKey))) {
    await once(`stripe-ok:${userId}:${since}`, { kind: "stripe_confirmed" });
  }

  const s = f.store_membership;
  if (f.barred && s) {
    const prefix = `store:${s.ref}:${since}:`;
    const renewed = await deps.wasSent(prefix);
    if ((await once(`${prefix}${s.renews_at ?? "none"}`, { kind: "store", renewed })) && (renewed || f.barred === "email_blocked")) {
      await deps.noteStoreCharge(userId, { store: s.source, plan: s.plan, renews_at: s.renews_at });
    }
  }
  return out;
}
