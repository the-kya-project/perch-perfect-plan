/**
 * Emails before a charge (Brittany, Dec 23, 2026): nobody who pays on the
 * website is charged for a yearly renewal, or at the end of a free trial,
 * without an email first.
 *   - yearly_renewal: an active yearly membership (Flock or Kya's Crew) that
 *     renews. Goes 30 days before, never with fewer than 15 days left.
 *   - trial_card: a trial with a card saved (founding included). Goes 7 days
 *     before, never with fewer than 3 days left.
 * A trial with no card keeps its own reminders (billingReminders.ts).
 *
 * Runs in the same daily hook (/api/public/hooks/trial-reminders). Each email
 * goes once per subscription and charge date (billing_charge_notices). One
 * that would be too late, or can't reach the member, isn't sent: Brittany is
 * alerted once instead. Anything that fails is tried again the next day.
 *
 * The subscription is re-read from Stripe just before sending, and the amount
 * is Stripe's own preview of the invoice, never worked out here. Does nothing
 * while billing is off. Everything it touches comes in through `deps`, so
 * npm run test:billing runs it on fixtures.
 */
import type { PaidPlan } from "./billing";
import { addMonths } from "./billingTrials";

export type NoticeKind = "yearly_renewal" | "trial_card";
export const NOTICE_DAYS: Record<NoticeKind, { ahead: number; least: number }> = {
  yearly_renewal: { ahead: 30, least: 15 },
  trial_card: { ahead: 7, least: 3 },
};

export type UpcomingCharge = { user_id: string; subscription_id: string; kind: NoticeKind; charge_on: string };

/** The subscription as Stripe has it now. */
export type FreshSubscription = {
  plan: PaidPlan | null;
  /** The plan that day's charge is for, when a change of plan is waiting for it. */
  nextPlan?: PaidPlan | null;
  status: string;
  /** The trial's end while trialing, the paid period's end otherwise. */
  chargeOn: string | null;
  canceling: boolean;
  /** Payment collection is paused in Stripe. */
  paused: boolean;
  hasCard: boolean;
};

/** What Stripe says it will charge, and what it charges once discounts end. */
export type ChargePreview = {
  firstCents: number;
  /** The regular payment after every discount that ends has ended. */
  laterCents: number;
  currency: string;
  /** Why the first payment is lower than later ones, when it is:
   *  first: a discount on the first payment only; until: one that lasts to
   *  `until`; steps: several, ending at different times; credit: a balance on
   *  the account. */
  lower: { why: "first" | "steps" | "credit" } | { why: "until"; until: string } | null;
};

const DAY_MS = 86_400_000;
const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
const dayNumber = (d: Date) => Date.parse(`${day.format(d)}T00:00:00Z`) / DAY_MS;

/** Due from the calendar day (Eastern, like every billing date we show) that's
 *  30 or 7 days before the charge; late once fewer than 15 or 3 full days are left. */
export function noticeTiming(kind: NoticeKind, chargeOn: string, now: Date): "wait" | "send" | "late" | "past" {
  const end = new Date(chargeOn);
  const left = end.getTime() - now.getTime();
  if (!(left > 0)) return "past";
  if (left < NOTICE_DAYS[kind].least * DAY_MS) return "late";
  return dayNumber(end) - dayNumber(now) <= NOTICE_DAYS[kind].ahead ? "send" : "wait";
}

export type NoticeSkip = "not_active" | "canceling" | "paused" | "no_card" | "other_date" | "other_plan" | "nothing_to_charge";

/** Why Stripe's version of the subscription means no email, or null to go on. */
export function noticeSkip(item: UpcomingCharge, sub: FreshSubscription): NoticeSkip | null {
  if (sub.paused || sub.status === "paused") return "paused";
  if (sub.status !== (item.kind === "trial_card" ? "trialing" : "active")) return "not_active";
  if (sub.canceling) return "canceling";
  if (!sub.plan || (item.kind === "yearly_renewal" && !isYearly(sub.plan))) return "other_plan";
  if (!sub.hasCard) return "no_card";
  if (!sub.chargeOn || Date.parse(sub.chargeOn) !== Date.parse(item.charge_on)) return "other_date";
  return null;
}

export const isYearly = (plan: PaidPlan) => plan === "annual" || plan === "crew_annual";

/** A discount on the next invoice, as Stripe has it. */
export type PreviewDiscount = { duration: string; months: number | null; end: string | null };

/** How long the lower price lasts. */
export function lowerPrice(
  first: { dueCents: number; totalCents: number },
  laterCents: number,
  discounts: PreviewDiscount[],
  chargeOn: string,
  yearly: boolean,
): ChargePreview["lower"] {
  if (first.dueCents >= laterCents) return null;
  if (first.totalCents >= laterCents) return { why: "credit" };
  const from = new Date(chargeOn);
  const second = addMonths(from, yearly ? 12 : 1).getTime();
  const ends = discounts.filter((d) => d.duration !== "forever").map((d) => {
    if (d.duration === "once") return null;
    const end = d.end ?? (d.months ? addMonths(from, d.months).toISOString() : null);
    return end && Date.parse(end) > second ? end : null;
  });
  if (ends.every((e) => e === null)) return { why: "first" };
  if (new Set(ends).size > 1) return { why: "steps" };
  return { why: "until", until: ends[0]! };
}

export type NoticeAlertReason = "late" | "unreachable";

export type NoticeDeps = {
  enabled: boolean;
  now(): Date;
  /** Website memberships with a charge coming up that hasn't been dealt with. */
  upcoming(): Promise<UpcomingCharge[]>;
  readSubscription(id: string): Promise<FreshSubscription>;
  /** Throws when Stripe can't say: never guessed. */
  previewCharge(id: string): Promise<ChargePreview>;
  /** Reserves this email; false when it's been dealt with. */
  claim(item: UpcomingCharge): Promise<boolean>;
  /** Records how it ended, so it never goes again. */
  finish(item: UpcomingCharge, outcome: "sent" | "alerted"): Promise<void>;
  /** Lets go of one that failed, so the next run tries again. */
  release(item: UpcomingCharge): Promise<void>;
  /** unreachable: no address, or one our email service won't deliver to. */
  send(item: UpcomingCharge, plan: PaidPlan, charge: ChargePreview): Promise<"sent" | "failed" | "unreachable">;
  /** Emails Brittany. False when it didn't go. */
  alert(item: UpcomingCharge, reason: NoticeAlertReason): Promise<boolean>;
  /** Stop starting new ones after this long; the rest wait for the next run. */
  budgetMs?: number;
};

export type NoticeResult =
  | { off: true }
  | { off: false; sent: number; alerted: number; skipped: number; already: number; failed: number; left: number };

const AT_ONCE = 4;

export async function runChargeNotices(deps: NoticeDeps): Promise<NoticeResult> {
  if (!deps.enabled) return { off: true };
  const out = { off: false as const, sent: 0, alerted: 0, skipped: 0, already: 0, failed: 0, left: 0 };
  const started = deps.now().getTime();
  // Soonest first, so a run that runs out of time leaves the ones that can wait.
  const queue = (await deps.upcoming())
    .filter((i) => !["wait", "past"].includes(noticeTiming(i.kind, i.charge_on, deps.now())))
    .sort((a, b) => Date.parse(a.charge_on) - Date.parse(b.charge_on));

  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      if (deps.now().getTime() - started > (deps.budgetMs ?? 120_000)) { out.left += 1; continue; }
      try {
        out[await one(item, deps)] += 1;
      } catch (err) {
        out.failed += 1;
        console.error("[billing] charge notice failed", item.kind, item.subscription_id, err instanceof Error ? err.message : err);
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  if (out.left) console.warn("[billing] charge notices left for the next run", out.left);
  return out;
}

async function one(item: UpcomingCharge, deps: NoticeDeps): Promise<"sent" | "alerted" | "skipped" | "already" | "failed"> {
  const sub = await deps.readSubscription(item.subscription_id);
  const skip = noticeSkip(item, sub);
  if (skip) return "skipped";
  const late = noticeTiming(item.kind, item.charge_on, deps.now()) === "late";

  let charge: ChargePreview | null = null;
  try {
    charge = await deps.previewCharge(item.subscription_id);
  } catch (err) {
    // Too late to email anyway: the alert doesn't need the amount.
    if (!late) throw err;
  }
  // Nothing is taken: a free (comped) membership, or a renewal that costs nothing.
  if (charge && charge.firstCents <= 0 && (item.kind === "yearly_renewal" || charge.laterCents <= 0)) return "skipped";

  if (!(await deps.claim(item))) return "already";
  let done: "sent" | "alerted" | null = null;
  try {
    let reason: NoticeAlertReason | null = late ? "late" : null;
    if (!reason) {
      const r = await deps.send(item, sub.nextPlan ?? sub.plan!, charge!);
      if (r === "sent") done = "sent";
      if (r === "unreachable") reason = "unreachable";
    }
    if (reason) {
      console.warn("[billing] charge notice not sent", reason, item.kind, item.subscription_id, item.charge_on);
      if (await deps.alert(item, reason)) done = "alerted";
    }
  } finally {
    if (!done) await deps.release(item);
  }
  if (!done) return "failed";
  await deps.finish(item, done);
  return done;
}
