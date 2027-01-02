// Cancels a member's web (Stripe) membership before their account is deleted
// (deleteMyAccount in account.functions.ts), so nobody is charged after their
// account is gone. Dependency-free, so scripts/account-deletion.test.ts can run
// it with stand-ins; the real Stripe calls are stripeCancelOps
// (billingStripeOps.ts).
//
// Runs before anything is deleted: billing_customers and entitlements go with
// the auth user, and they're the only record of the Stripe ids.
//   - No billing_customers row: Stripe is never loaded or called, so a free
//     account needs no Stripe setting.
//   - Otherwise, any membership payment page still open (in another tab, say)
//     is closed first, so nobody can finish paying for an account that's gone.
//     Before the subscriptions, so a payment that finishes just ahead of the
//     close has its subscription in the list. Gift checkouts are never touched.
//   - Then every subscription Stripe has for that customer (not just the
//     ones in our tables) that hasn't ended is canceled at once.
//   - Once the account is gone, endLateMemberships looks once more: a join that
//     was still finishing can create its subscription after the first look.
//     What's created later still is ended by the billing webhook.
//   - Anything that can't be confirmed before the deletion throws MEMBERSHIP_CANCEL_FAILED, and the
//     caller stops with nothing deleted. Trying again is safe: what's already
//     canceled is skipped.
// Logs carry the user id, Stripe ids and error codes only. Never an error's
// message: Stripe's can quote part of a key, a database's can quote values.

/** Shown to the person; translated by serverErrors.ts, so change both. */
export const MEMBERSHIP_CANCEL_FAILED =
  "We couldn't confirm that any paid membership is canceled, so we haven't deleted your account. Please try again, or email brittany@thekyaproject.com.";

export type StripeCancelOps = {
  /** The customer's open membership checkouts (never a gift's). */
  listOpenCheckouts(customerId: string): Promise<{ id: string }[]>;
  /** Closes one; resolves with its status afterwards ("complete" when it was
   *  paid first). */
  closeCheckout(sessionId: string): Promise<{ status: string | null }>;
  /** Every subscription the customer has, ended ones included. */
  listSubscriptions(customerId: string): Promise<{ id: string; status: string; created?: number }[]>;
  /** Cancels now; resolves with the status Stripe reports afterwards. */
  cancelNow(subscriptionId: string): Promise<{ status: string }>;
};

export type CancelMembershipDeps = {
  readCustomer(userId: string): Promise<{ data: { stripe_customer_id: string } | null; error: { code?: string } | null }>;
  /** Only called when there is a customer. */
  loadStripe(): Promise<StripeCancelOps>;
  logError(line: string): void;
};

const hasEnded = (status: string) => status === "canceled" || status === "incomplete_expired";

export const codeOf = (err: unknown): string => {
  const e = err as { code?: unknown; type?: unknown } | null | undefined;
  return typeof e?.code === "string" ? e.code : typeof e?.type === "string" ? e.type : "unknown";
};

/** Which subscriptions to end, and whether open checkouts are closed too. The
 *  default is everything; removing a Flock member narrows it once they've been
 *  let back in (removalBilling.ts). */
export type EndScope = { checkouts: boolean; subscription(s: { id: string; status: string; created?: number }): boolean };
const EVERYTHING: EndScope = { checkouts: true, subscription: () => true };

/** Closes open membership checkouts, then cancels every subscription that
 *  hasn't ended. Never throws: `problem` says what couldn't be confirmed (ids
 *  and codes only), null when everything is ended. */
export async function endStripeMembership(
  loadStripe: () => Promise<StripeCancelOps>,
  customerId: string,
  scope: EndScope = EVERYTHING,
): Promise<{ canceled: number; ended: string[]; problem: string | null }> {
  let stripe!: StripeCancelOps;
  let open: { id: string }[] = [];
  try {
    stripe = await loadStripe();
    if (scope.checkouts) open = await stripe.listOpenCheckouts(customerId);
  } catch (err) {
    // "No such customer" also means one deleted in Stripe, which has nothing
    // left to pay. The subscription list below tells the two apart: it answers
    // for a deleted customer and fails for an unknown one.
    if (codeOf(err) !== "resource_missing") return { canceled: 0, ended: [], problem: `could not list open checkouts for ${customerId} (${codeOf(err)})` };
  }
  const failed: string[] = [];
  for (const { id } of open) {
    try {
      const { status } = await stripe.closeCheckout(id);
      if (status !== "expired" && status !== "complete") failed.push(`${id} (still ${status})`);
    } catch (err) {
      if (codeOf(err) !== "resource_missing") failed.push(`${id} (${codeOf(err)})`);
    }
  }

  // Even if a checkout wouldn't close, still cancel what can be canceled.
  let live: { id: string }[] = [];
  try {
    live = (await stripe.listSubscriptions(customerId)).filter((s) => !hasEnded(s.status) && scope.subscription(s));
  } catch (err) {
    return { canceled: 0, ended: [], problem: `could not list subscriptions for ${customerId} (${codeOf(err)})` };
  }

  // Try every one before giving up, so one failure leaves as little as possible.
  let canceled = live.length;
  const ended: string[] = []; // the ones this call ended itself
  for (const { id } of live) {
    try {
      const { status } = await stripe.cancelNow(id);
      if (!hasEnded(status)) { failed.push(`${id} (still ${status})`); canceled -= 1; }
      else ended.push(id);
    } catch (err) {
      // Stripe's answer for one that's already canceled, or doesn't exist.
      if (codeOf(err) !== "resource_missing") { failed.push(`${id} (${codeOf(err)})`); canceled -= 1; }
    }
  }
  return { canceled, ended, problem: failed.length ? `could not confirm cancellation for ${customerId}: ${failed.join(", ")}` : null };
}

export async function cancelMembershipForDeletion(
  deps: CancelMembershipDeps,
  userId: string,
): Promise<{ canceled: number; customerId: string | null }> {
  const stop = (detail: string): never => {
    deps.logError(`[deleteMyAccount] user=${userId}: ${detail}; nothing was deleted`);
    throw new Error(MEMBERSHIP_CANCEL_FAILED);
  };

  let customerId: string | null = null;
  try {
    const { data, error } = await deps.readCustomer(userId);
    if (error) throw error;
    customerId = data?.stripe_customer_id ?? null;
  } catch (err) {
    stop(`billing customer read failed (${codeOf(err)})`);
  }
  if (!customerId) return { canceled: 0, customerId: null };

  const { canceled, problem } = await endStripeMembership(() => deps.loadStripe(), customerId);
  if (problem) stop(problem);
  return { canceled, customerId };
}

/** What Brittany is emailed about: a membership ended after its account was
 *  deleted, or a customer we couldn't check. */
export type LateMembership = { ended: true; subscriptionId: string } | { ended: false; customerId: string };

/** The second look, after the account is deleted. Never throws: the account is
 *  already gone, so there's nothing to stop. */
export async function endLateMemberships(
  deps: { loadStripe(): Promise<StripeCancelOps>; tellBrittany(what: LateMembership): Promise<void>; logError(line: string): void },
  customerId: string,
): Promise<void> {
  const tell = async (what: LateMembership) => {
    try {
      await deps.tellBrittany(what);
    } catch (err) {
      deps.logError(`[deleteMyAccount] late membership email failed for ${what.ended ? what.subscriptionId : what.customerId} (${codeOf(err)})`);
    }
  };
  const { ended, problem } = await endStripeMembership(() => deps.loadStripe(), customerId);
  for (const subscriptionId of ended) await tell({ ended: true, subscriptionId });
  if (problem) {
    deps.logError(`[deleteMyAccount] after deletion: ${problem}`);
    await tell({ ended: false, customerId });
  }
}
