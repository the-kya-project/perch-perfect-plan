/**
 * "Keep my membership" (backlog 1.25): undoes a cancellation that hasn't taken
 * effect yet, on our own page instead of three clicks into Stripe's. Everything
 * it touches is passed in, so `npm run test:checkout` can run it;
 * keepMembership.functions.ts wires the real calls.
 *
 * It only ever takes the scheduled end off the subscription the member already
 * has. It never creates a subscription, starts a trial, changes a plan or a
 * date, or charges anything. Whose subscription it is comes from the signed-in
 * account, never from the page.
 */
import { subscriptionRow, type BillingPrices, type PaidPlan } from "./billing";
import { currentSub, type AccountSub } from "./yourAccount";

/** What the confirmation says, from Stripe as it stands now. */
export type KeepOffer = {
  plan: PaidPlan;
  trial: boolean;
  /** The trial's end, or the next payment. */
  date: string;
  /** The plan's own price, in cents. */
  cents: number;
  hasCard: boolean;
  /** A promotion code is still on the membership, so they may pay less than `cents`. */
  discounted: boolean;
};
export type KeepLook =
  | { kind: "offer"; offer: KeepOffer }
  /** Nothing to undo: it's already set to continue. */
  | { kind: "kept" }
  | { kind: "over" }
  | { kind: "error" };
export type KeepResult = { ok: true } | { ok: false; reason: "over" | "error" };

type PricedSub = AccountSub & { items: { data: { price: { unit_amount?: number | null } }[] } };

export type KeepDeps = {
  barred(): Promise<boolean>;
  /** Pays through Apple or Google now: keeping this one too would charge them twice. */
  storeMember(): Promise<boolean>;
  existingCustomer(): Promise<string | null>;
  customerSubscriptions(customer: string): Promise<AccountSub[]>;
  update(subscriptionId: string, change: KeepChange): Promise<AccountSub>;
  record(sub: AccountSub): Promise<void>;
};

const isEnding = (sub: AccountSub) => !!sub.cancel_at_period_end || !!sub.cancel_at;

/** The one change made at Stripe. A cancellation is stored one of two ways, and
 *  Stripe refuses a request that names both. */
export type KeepChange = { cancel_at_period_end: false } | { cancel_at: "" };
export function keepChange(sub: AccountSub): KeepChange {
  return sub.cancel_at_period_end ? { cancel_at_period_end: false } : { cancel_at: "" };
}

async function find(deps: KeepDeps, prices: BillingPrices): Promise<AccountSub | null> {
  const customer = await deps.existingCustomer();
  const sub = customer ? currentSub(await deps.customerSubscriptions(customer), prices) : null;
  return sub && (sub.status === "trialing" || sub.status === "active") ? sub : null;
}

export async function lookToKeep(deps: KeepDeps, prices: BillingPrices): Promise<KeepLook> {
  try {
    if ((await deps.barred()) || (await deps.storeMember())) return { kind: "error" };
    const sub = await find(deps, prices);
    if (!sub) return { kind: "over" };
    if (!isEnding(sub)) return { kind: "kept" };
    const parsed = subscriptionRow(sub, prices);
    const cents = (sub as PricedSub).items.data[0]?.price.unit_amount;
    if (!parsed.ok || !parsed.row.currentPeriodEnd || typeof cents !== "number") return { kind: "error" };
    return {
      kind: "offer",
      offer: {
        plan: parsed.row.plan, trial: sub.status === "trialing", date: parsed.row.currentPeriodEnd, cents,
        hasCard: parsed.row.hasPaymentMethod, discounted: (sub.discounts ?? []).length > 0,
      },
    };
  } catch (err) {
    console.error("[keep membership] look failed", err instanceof Error ? err.message : err);
    return { kind: "error" };
  }
}

export async function keepMembership(deps: KeepDeps, prices: BillingPrices): Promise<KeepResult> {
  const record = (sub: AccountSub) =>
    deps.record(sub).catch((err) => console.error("[keep membership] record failed", err instanceof Error ? err.message : err));
  try {
    if ((await deps.barred()) || (await deps.storeMember())) return { ok: false, reason: "error" };
    const sub = await find(deps, prices);
    if (!sub) return { ok: false, reason: "over" };
    // A second tap, or kept on Stripe's page a moment ago: nothing left to do.
    if (!isEnding(sub)) { await record(sub); return { ok: true }; }
    let after: AccountSub | null;
    try {
      after = await deps.update(sub.id, keepChange(sub));
    } catch (err) {
      // No answer isn't a no: ask Stripe what's true before saying it failed.
      console.error("[keep membership] update failed", err instanceof Error ? err.message : err);
      after = await find(deps, prices);
      if (!after) return { ok: false, reason: "over" };
    }
    if (after.id !== sub.id || isEnding(after)) return { ok: false, reason: "error" };
    await record(after);
    return { ok: true };
  } catch (err) {
    console.error("[keep membership] failed", err instanceof Error ? err.message : err);
    return { ok: false, reason: "error" };
  }
}
