/**
 * Trial-first billing (Brittany, Nov 30, 2026): every Flock member is a Stripe
 * subscription from the moment they join, trialing with no card. A trial that
 * ends without a card pauses (never cancels), and adding a card resumes it.
 * Flock access comes only from the Stripe status the webhook writes.
 *
 * Only rules live here, with nothing that talks to Stripe or the database, so
 * `npm run test:billing` pins them. The settings come from
 * public.billing_trial_settings (20261130150000_billing_trial_first.sql),
 * changed with `select public.admin_set_billing_trials('{…}');`.
 */
import { isCrewPlan, promotionCodesAllowed, type PaidPlan } from "./billing";

export type TrialMode = "rolling" | "fixed";

export type TrialSettings = {
  /** rolling: season_trial_months from each joiner's day; fixed: one end for everyone. */
  trialMode: TrialMode;
  seasonTrialMonths: number;
  /** fixed mode's end (falls back to the free season's end in SQL). */
  seasonFixedEnd: string | null;
  /** rolling mode: joiners before this get the season trial (falls back to the free season's end). */
  seasonJoinsUntil: string | null;
  /** The trial for regular joiners outside the opening free season. */
  standardTrialDays: number;
  /** Whether Kya's Crew gets the season trial (Brittany decides; default on). */
  crewInSeason: boolean;
};

export const DEFAULT_TRIAL_SETTINGS: TrialSettings = {
  trialMode: "rolling",
  seasonTrialMonths: 6,
  seasonFixedEnd: null,
  seasonJoinsUntil: null,
  standardTrialDays: 14,
  crewInSeason: true,
};

/** billing_trial_config()'s row → settings, with the defaults for anything missing. */
export function trialSettingsFrom(c: Record<string, any>): TrialSettings {
  const d = DEFAULT_TRIAL_SETTINGS;
  return {
    trialMode: c.trial_mode === "fixed" ? "fixed" : d.trialMode,
    seasonTrialMonths: c.season_trial_months ?? d.seasonTrialMonths,
    seasonFixedEnd: c.season_fixed_end ?? null,
    seasonJoinsUntil: c.season_joins_until ?? null,
    standardTrialDays: c.standard_trial_days ?? d.standardTrialDays,
    crewInSeason: c.crew_in_season ?? d.crewInSeason,
  };
}

/** Default trial for a rescue partner code, in months (per partner in the database). */
export const DEFAULT_RESCUE_TRIAL_MONTHS = 6;

/** Stripe refuses a trial_end more than 730 days out. */
export const STRIPE_MAX_TRIAL_MS = 730 * 24 * 60 * 60 * 1000;
/** Nor one that has already passed: anything closer than this is treated as no time left. */
export const MIN_TRIAL_MS = 60 * 60 * 1000;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Calendar months later, on the same day of the month (clamped: Aug 31 + 6
 *  months is Feb 28/29), at the same UTC time. */
export function addMonths(from: Date, months: number): Date {
  const d = new Date(from.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

const time = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? null : t;
};

/** Whether someone joining now gets the opening free season's trial. */
export function inSeason(settings: TrialSettings, now: Date = new Date()): boolean {
  const until = settings.trialMode === "fixed" ? time(settings.seasonFixedEnd) : time(settings.seasonJoinsUntil);
  return until !== null && until > now.getTime();
}

export type TrialKind = "season" | "standard" | "beta" | "rescue";

export type TrialInput = {
  plan: PaidPlan;
  settings: TrialSettings;
  now?: Date;
  /** An approved rescue code's months (rescue adopters are on the regular plan). */
  rescueMonths?: number | null;
  /** A beta code's months, in place of the regular trial. */
  betaMonths?: number | null;
  /** They've been a member before, so an adoption brings its months and no second regular trial. */
  returning?: boolean;
  /** The end of a gift or comp still running: the trial is counted from there. */
  coveredUntil?: string | null;
};

/**
 * When a trial started now ends, and why. The longer of these is the regular
 * trial, so nothing a member is owed is ever shortened:
 *   - the opening free season (fixed: its end; rolling: N months from today),
 *     for every plan including founding, and Kya's Crew while crewInSeason is on;
 *   - otherwise the standard trial (14 days by default).
 *   - a beta code's months (12), in place of either, for Flock plans and someone
 *     who hasn't been a member before (Brittany, Jan 1, 2027).
 * An approved rescue adoption's months are added on top of it (Brittany, Dec 29,
 * 2026): six and six is twelve. Someone who has been a member before gets the
 * adoption's months only.
 * During a gift or comp still running, the trial's length is counted from the
 * day that ends, so neither eats into the other (Brittany, Dec 28, 2026).
 * A fixed season ending in less than the standard trial gives the standard
 * trial instead, so a late joiner never gets a trial of a few hours.
 */
export function trialEndFor(input: TrialInput): { trialEnd: Date; kind: TrialKind } {
  const now = input.now ?? new Date();
  const s = input.settings;
  const from = new Date(Math.max(now.getTime(), time(input.coveredUntil) ?? 0));
  const standard = new Date(from.getTime() + s.standardTrialDays * DAY_MS);
  let best: { trialEnd: Date; kind: TrialKind } = { trialEnd: standard, kind: "standard" };

  const seasonFor = !isCrewPlan(input.plan) || s.crewInSeason;
  if (seasonFor && inSeason(s, now)) {
    const end = s.trialMode === "fixed" ? new Date(time(s.seasonFixedEnd)!) : addMonths(from, s.seasonTrialMonths);
    if (end.getTime() > best.trialEnd.getTime()) best = { trialEnd: end, kind: "season" };
  }
  const beta = betaMonthsFor(input);
  if (beta) {
    const end = addMonths(from, beta);
    if (end.getTime() > best.trialEnd.getTime()) best = { trialEnd: end, kind: "beta" };
  }
  if (input.rescueMonths && input.rescueMonths > 0) {
    // Months are counted together, so a trial from Aug 31 doesn't lose days in February.
    const end = input.returning ? addMonths(from, input.rescueMonths)
      : best.kind === "beta" ? addMonths(from, beta! + input.rescueMonths)
      : best.kind === "season" && s.trialMode === "rolling" ? addMonths(from, s.seasonTrialMonths + input.rescueMonths)
      : addMonths(best.trialEnd, input.rescueMonths);
    best = { trialEnd: end, kind: "rescue" };
  }

  const max = now.getTime() + STRIPE_MAX_TRIAL_MS;
  if (best.trialEnd.getTime() > max) best = { ...best, trialEnd: new Date(max) };
  return best;
}

/** The code's months, when it applies: never Kya's Crew, never a second time round. */
export const betaMonthsFor = (input: Pick<TrialInput, "plan" | "betaMonths" | "returning">): number | null =>
  input.betaMonths && input.betaMonths > 0 && !isCrewPlan(input.plan) && !input.returning ? input.betaMonths : null;

/** Which plan a new trial is on. The founding price goes to a founder whose
 *  claim is open (neither released nor forfeited), for the Flock only; a
 *  rescue code is always the regular Flock (monthly or yearly); Kya's Crew is
 *  its own plan. */
export function trialPlan(choice: PaidPlan, opts: { foundingPriceOpen: boolean; rescue: boolean }): PaidPlan | null {
  if (opts.rescue) return choice === "annual" ? "annual" : "monthly";
  if (isCrewPlan(choice)) return choice;
  if (choice === "founding") return opts.foundingPriceOpen ? "founding" : "monthly";
  return opts.foundingPriceOpen ? "founding" : choice;
}

/** The founding price is capped at 50 accounts, and only for an open claim.
 *  The database checks the same when the row is written. */
export const FOUNDING_CAP = 50;
export function foundingAvailable(foundingPriceOpen: boolean, foundingTaken: number): boolean {
  return foundingPriceOpen && foundingTaken < FOUNDING_CAP;
}

/** A promotion code applies only to regular Flock and Kya's Crew plans. */
export function promoAllowedFor(plan: PaidPlan): boolean {
  return promotionCodesAllowed(plan);
}

/**
 * The Stripe subscription a new member gets: no card (no default payment
 * method, so nothing is collected), a trial to `trialEnd`, and a pause, not a
 * cancel, if the trial ends with no card. A promotion code goes on as a
 * discount that starts applying when paid billing starts (Stripe's order); it
 * never goes on the founding price.
 */
export function trialSubscriptionParams(input: {
  customerId: string;
  priceId: string;
  plan: PaidPlan;
  userId: string;
  trialEnd: Date;
  promotionCodeId?: string | null;
  /** The approved adoption whose months are in this trial, so they're never added again (freeTime.ts). */
  rescueRedemptionId?: string | null;
}) {
  const discounts = input.promotionCodeId && promoAllowedFor(input.plan) ? [{ promotion_code: input.promotionCodeId }] : undefined;
  return {
    customer: input.customerId,
    items: [{ price: input.priceId, quantity: 1 }],
    trial_end: Math.floor(input.trialEnd.getTime() / 1000),
    trial_settings: { end_behavior: { missing_payment_method: "pause" as const } },
    // A card added later is saved on the subscription, so the trial converts.
    payment_settings: { save_default_payment_method: "on_subscription" as const },
    ...(discounts ? { discounts } : {}),
    metadata: { kind: "flock_billing", user_id: input.userId, plan: input.plan, ...(input.rescueRedemptionId ? { rescue_redemption: input.rescueRedemptionId } : {}) },
  };
}

export type ReminderKind = "30_day" | "7_day";

/**
 * Which trial reminder is due now, if any. 7 days out (or less) is the 7-day
 * one; 30 days out (or less) is the 30-day one, skipped for trials shorter
 * than 30 days. Each is sent once per trial end (billing_trial_reminders).
 */
export function reminderDue(trialStart: string | null, trialEnd: string, now: Date = new Date()): ReminderKind | null {
  const end = time(trialEnd);
  if (end === null) return null;
  const left = end - now.getTime();
  if (left <= 0) return null;
  if (left <= 7 * DAY_MS) return "7_day";
  if (left > 30 * DAY_MS) return null;
  const start = time(trialStart);
  const length = start === null ? Infinity : end - start;
  return length >= 30 * DAY_MS ? "30_day" : null;
}

export type BillingStatus = "active" | "trialing" | "past_due" | "canceled" | "paused" | "unpaid";

/** Flock access from a Stripe row, the same rule as
 *  private.entitlement_grants_now: trialing and active while the period runs;
 *  past_due until the period's end while Stripe retries; paused, unpaid and
 *  canceled never. */
export function grantsAccess(status: BillingStatus, periodEnd: string | null, now: Date = new Date()): boolean {
  const end = time(periodEnd);
  if (status === "active" || status === "trialing") return end === null || end > now.getTime();
  if (status === "past_due") return end !== null && end > now.getTime();
  return false;
}

/** What Membership and the Feed prompt say about a member's trial. */
export type CardPrompt =
  | { kind: "none" }
  | { kind: "reminder"; reminder: ReminderKind; trialEnd: string }
  | { kind: "paused" };

export function cardPrompt(
  sub: { status: BillingStatus; trial_end: string | null; has_payment_method: boolean | null; starts_at?: string | null; will_renew?: boolean | null } | null,
  now: Date = new Date(),
): CardPrompt {
  if (!sub) return { kind: "none" };
  if (sub.status === "paused") return { kind: "paused" };
  // Canceled: they've said they're leaving, so nothing asks for a card.
  if (sub.status !== "trialing" || sub.has_payment_method || !sub.trial_end || sub.will_renew === false) return { kind: "none" };
  const r = reminderDue(sub.starts_at ?? null, sub.trial_end, now);
  return r ? { kind: "reminder", reminder: r, trialEnd: sub.trial_end } : { kind: "none" };
}
