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
//   - Anything that can't be confirmed throws MEMBERSHIP_CANCEL_FAILED, and the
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
  listSubscriptions(customerId: string): Promise<{ id: string; status: string }[]>;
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

const codeOf = (err: unknown): string => {
  const e = err as { code?: unknown; type?: unknown } | null | undefined;
  return typeof e?.code === "string" ? e.code : typeof e?.type === "string" ? e.type : "unknown";
};

export async function cancelMembershipForDeletion(
  deps: CancelMembershipDeps,
  userId: string,
): Promise<{ canceled: number }> {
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
  if (!customerId) return { canceled: 0 };

  let stripe!: StripeCancelOps;
  let open: { id: string }[] = [];
  try {
    stripe = await deps.loadStripe();
    open = await stripe.listOpenCheckouts(customerId);
  } catch (err) {
    // "No such customer" also means one deleted in Stripe, which has nothing
    // left to pay. The subscription list below tells the two apart: it answers
    // for a deleted customer and fails for an unknown one.
    if (codeOf(err) !== "resource_missing") stop(`could not list open checkouts for ${customerId} (${codeOf(err)})`);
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
    live = (await stripe.listSubscriptions(customerId)).filter((s) => !hasEnded(s.status));
  } catch (err) {
    stop(`could not list subscriptions for ${customerId} (${codeOf(err)})`);
  }

  // Try every one before giving up, so one failure leaves as little as possible.
  for (const { id } of live) {
    try {
      const { status } = await stripe.cancelNow(id);
      if (!hasEnded(status)) failed.push(`${id} (still ${status})`);
    } catch (err) {
      // Stripe's answer for one that's already canceled, or doesn't exist.
      if (codeOf(err) !== "resource_missing") failed.push(`${id} (${codeOf(err)})`);
    }
  }
  if (failed.length) stop(`could not confirm cancellation for ${customerId}: ${failed.join(", ")}`);
  return { canceled: live.length };
}
