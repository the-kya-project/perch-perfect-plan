/**
 * What a removed Flock member's website membership is owed (backlog 2.14,
 * approved Dec 23, 2026; docs/flock/specs/removing-members.md, "Money").
 * Rules only: nothing here talks to Stripe or the database, and nothing in the
 * app ever sends a refund. Brittany sends the amount by hand.
 *
 *   within 14 days of a first payment on a plan, or of a yearly renewal
 *                     → the whole payment, less anything already refunded
 *   any other time    → (the last payment − refunded) × days left ÷ days in the
 *                       period, rounded up to the cent
 *   charged after the removal (Stripe was slow, or a payment finished in the
 *   same moment)      → that whole charge too
 *
 * The same numbers go on the admin's form, the member's screen and message, and
 * Brittany's email.
 */
import type { PaidPlan } from "./billing";

const DAY = 86_400_000;
export const FULL_REFUND_DAYS = 14;

/** One paid membership invoice, as Stripe has it now. Times are milliseconds. */
export type MembershipPayment = {
  invoiceId: string;
  chargeId: string | null;
  subscriptionId: string;
  plan: PaidPlan;
  paidAt: number;
  paidCents: number;
  refundedCents: number;
  currency: string;
  /** The period it paid for; null when it only settled a plan change. */
  period: { start: number; end: number } | null;
  subscription: { status: string; createdAt: number; canceledAt: number | null };
};

export type RemovalRefund = {
  invoice_id: string;
  charge_id: string | null;
  subscription_id: string;
  plan: PaidPlan;
  why: "part" | "full" | "late";
  amount_cents: number;
  paid_cents: number;
  refunded_cents: number;
  currency: string;
  paid_at: string;
  days_left: number;
  days_total: number;
  days_since: number;
  /** Within 14 days: which kind of payment it was. */
  first_payment: boolean;
};

const yearly = (plan: PaidPlan) => plan === "annual" || plan === "crew_annual";
const ENDED = new Set(["canceled", "incomplete_expired"]);

/**
 * @param at         when they were removed (now, on the form before confirming)
 * @param includeNew false once they've been let back in: memberships started
 *                   after the removal are theirs to keep
 */
export function removalRefunds(payments: MembershipPayment[], at: number, opts: { includeNew?: boolean } = {}): RemovalRefund[] {
  const includeNew = opts.includeNew ?? true;
  const out: RemovalRefund[] = [];
  const add = (p: MembershipPayment, why: RemovalRefund["why"], amount: number, days: { left: number; total: number }, first: boolean) => {
    if (amount <= 0) return;
    out.push({
      invoice_id: p.invoiceId, charge_id: p.chargeId, subscription_id: p.subscriptionId, plan: p.plan, why,
      amount_cents: amount, paid_cents: p.paidCents, refunded_cents: p.refundedCents, currency: p.currency,
      paid_at: new Date(p.paidAt).toISOString(), days_left: days.left, days_total: days.total,
      days_since: Math.max(0, Math.floor((at - p.paidAt) / DAY)), first_payment: first,
    });
  };

  const bySub = new Map<string, MembershipPayment[]>();
  for (const p of payments) {
    if (!includeNew && p.subscription.createdAt > at) continue;
    bySub.set(p.subscriptionId, [...(bySub.get(p.subscriptionId) ?? []), p]);
  }

  for (const list of bySub.values()) {
    const { status, canceledAt } = list[0].subscription;
    for (const p of list.filter((x) => x.paidAt > at)) add(p, "late", p.paidCents - p.refundedCents, { left: 0, total: 0 }, false);

    // Only a membership the removal ended: one that finished earlier was
    // already settled when it did.
    if (ENDED.has(status) && (canceledAt === null || canceledAt < at - 60_000)) continue;
    const last = list.filter((p) => p.period && p.paidAt <= at).sort((a, b) => b.paidAt - a.paidAt)[0];
    if (!last?.period) continue;
    const kept = Math.max(0, last.paidCents - last.refundedCents);
    const total = Math.max(1, Math.round((last.period.end - last.period.start) / DAY));
    const left = Math.min(total, Math.max(0, Math.ceil((last.period.end - at) / DAY)));
    const first = !payments.some((p) => p.plan === last.plan && p.period && p.paidAt < last.paidAt);
    const recent = Math.floor((at - last.paidAt) / DAY) <= FULL_REFUND_DAYS;
    if (recent && (first || yearly(last.plan))) add(last, "full", kept, { left, total }, first);
    // Whole cents: kept × left is an integer, so this can't drift upward.
    else add(last, "part", Math.ceil((kept * left) / total - 1e-9), { left, total }, first);
  }
  return out.sort((a, b) => a.paid_at.localeCompare(b.paid_at));
}

/** The website membership on public.flock_membership_ends. */
export type WebEnd = { status: "pending" | "confirmed"; was_trial: boolean; refunds: RemovalRefund[] };

export type MembershipLine =
  | { kind: "unconfirmed" }
  | { kind: "trial" }
  | { kind: "canceled" }
  | { kind: "part" | "full" | "rest" | "total"; cents: number; currency: string };

/** Which sentence the member reads about their website membership. */
export function membershipLine(web: WebEnd | null | undefined): MembershipLine | null {
  if (!web) return null;
  if (web.status !== "confirmed") return { kind: "unconfirmed" };
  const refunds = web.refunds ?? [];
  if (refunds.length === 0) return { kind: web.was_trial ? "trial" : "canceled" };
  const cents = refunds.reduce((n, r) => n + r.amount_cents, 0);
  const only = refunds.length === 1 ? refunds[0] : null;
  const currency = refunds[0].currency;
  if (!only || only.why === "late") return { kind: only && only.refunded_cents === 0 ? "full" : "total", cents, currency };
  if (only.why === "part") return { kind: "part", cents, currency };
  return { kind: only.refunded_cents > 0 ? "rest" : "full", cents, currency };
}

export function money(cents: number, currency: string, locale = "en"): string {
  return new Intl.NumberFormat(locale === "nl" ? "nl-NL" : "en-US", { style: "currency", currency: currency.toUpperCase() }).format(cents / 100);
}
