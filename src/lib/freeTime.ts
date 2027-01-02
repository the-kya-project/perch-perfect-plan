/**
 * Free time a website member is owed (Brittany, Dec 28, 2026): nobody pays for
 * days a gift covers, and an adopter approved after joining gets all of the
 * rescue's months after the time they already have (Dec 29, 2026).
 *
 * The database works out who is owed what (billing_gift_holds_due and
 * billing_rescue_time_due, 20261229120000_gift_after_own_time.sql and
 * 20261229182103_rescue_months_added.sql). This moves the
 * next charge in Stripe to match, on the membership they already have: same plan,
 * price and card, and nothing charged or refunded. Stripe's way to do that is a new
 * trial_end with no proration.
 *
 * Runs when a gift is redeemed, a membership is kept or a rescue code is approved,
 * and every 15 minutes for anything missed (/api/public/hooks/billing-free-time).
 * Everything it touches is passed in, so `npm run test:billing` can run it.
 * freeTime.server.ts wires the real calls.
 */
import { subscriptionRow, type BillingPrices, type SubscriptionLike } from "./billing";
import { addMonths } from "./billingTrials";

export type GiftMove = {
  user_id: string; subscription_id: string; own_end: string; period_end: string; move_to: string; added: string;
  /** back: the gift was refunded, so the charge returns to their own day. */
  kind: "later" | "back";
};
export type RescueMove = {
  user_id: string; redemption_id: string; subscription_id: string; period_end: string; move_to: string; added: string;
  /** Set when a gift has already moved this charge. */
  own_end: string | null;
};
/** A beta code used during the free trial: the trial's end moves to the code's
 *  months from the day they joined (billing_beta_time_due). */
export type BetaMove = {
  user_id: string; use_id: string; subscription_id: string; period_end: string; move_to: string;
  /** A gift already moved this charge: what's noted about it now, and after. */
  held: boolean; own_end: string; added: string; new_own_end: string; new_added: string;
};
export type Hold = { userId: string; subscriptionId: string; ownEnd: string; extendedTo: string; added: string };

export type FreeTimeDeps = {
  prices: BillingPrices;
  giftMoves(): Promise<GiftMove[]>;
  rescueMoves(): Promise<RescueMove[]>;
  betaMoves(): Promise<BetaMove[]>;
  read(subscriptionId: string): Promise<SubscriptionLike>;
  moveCharge(subscriptionId: string, change: ChargeMove): Promise<SubscriptionLike>;
  saveHold(hold: Hold): Promise<void>;
  record(userId: string, sub: SubscriptionLike): Promise<void>;
  linkRescue(redemptionId: string, subscriptionId: string): Promise<void>;
  betaMoved(useId: string): Promise<void>;
  /** Tells Brittany, at most once a day for each membership. Never throws. */
  alert(subscriptionId: string, chargeOn: string): Promise<void>;
};
/** The only change ever made in Stripe. */
export type ChargeMove = { trial_end: number; proration_behavior: "none"; metadata?: Record<string, string> };
export type FreeTimeResult = { moved: number; skipped: number; failed: number };

const NO_TIME = "00:00:00";
const at = (iso: string) => Math.floor(new Date(iso).getTime() / 1000);
/** The same moment, give or take the seconds Stripe drops. */
const same = (a: string, b: string) => Math.abs(at(a) - at(b)) <= 60;

type Move = { userId: string; subscriptionId: string; periodEnd: string; moveTo: string; hold: Hold | null; undo: Hold | null; metadata?: Record<string, string> };

async function move(deps: FreeTimeDeps, m: Move): Promise<"moved" | "skipped"> {
  const sub = await deps.read(m.subscriptionId);
  const parsed = subscriptionRow(sub, deps.prices);
  const row = parsed.ok ? parsed.row : null;
  // Stripe knows better than our record (canceled, renewed or paused a moment
  // ago): bring the record up to date, and the next look decides again.
  if (!row || (sub.status !== "trialing" && sub.status !== "active") || !row.willRenew || !row.currentPeriodEnd || !same(row.currentPeriodEnd, m.periodEnd)) {
    await deps.record(m.userId, sub);
    return "skipped";
  }
  // Noted before Stripe is asked, so the longer period is never taken for the
  // member's own time. Put back if Stripe says no.
  if (m.hold) await deps.saveHold(m.hold);
  let after: SubscriptionLike;
  try {
    after = await deps.moveCharge(m.subscriptionId, { trial_end: at(m.moveTo), proration_behavior: "none", ...(m.metadata ? { metadata: m.metadata } : {}) });
  } catch (err) {
    // No answer isn't a no: ask before undoing.
    const now = await deps.read(m.subscriptionId);
    if (now.trial_end !== at(m.moveTo)) {
      if (m.undo) await deps.saveHold(m.undo);
      throw err;
    }
    after = now;
  }
  await deps.record(m.userId, after);
  return "moved";
}

export async function applyFreeTime(deps: FreeTimeDeps): Promise<FreeTimeResult> {
  const result: FreeTimeResult = { moved: 0, skipped: 0, failed: 0 };
  const attempt = async (subscriptionId: string, periodEnd: string, run: () => Promise<"moved" | "skipped">) => {
    try {
      result[await run()] += 1;
    } catch (err) {
      result.failed += 1;
      console.error("[free time] couldn't move a charge", subscriptionId, err instanceof Error ? err.message : err);
      await deps.alert(subscriptionId, periodEnd);
    }
  };

  // A beta code first: it sets how long the trial itself is.
  for (const b of await deps.betaMoves()) {
    await attempt(b.subscription_id, b.period_end, async () => {
      let outcome: "moved" | "skipped" = "moved";
      // Stripe already has it: only our note is missing. Never moved twice.
      const done = same(b.move_to, b.period_end) || (await deps.read(b.subscription_id)).metadata?.beta_use === b.use_id;
      if (!done) {
        const hold = (ownEnd: string, extendedTo: string, added: string): Hold => ({ userId: b.user_id, subscriptionId: b.subscription_id, ownEnd, extendedTo, added });
        outcome = await move(deps, {
          userId: b.user_id, subscriptionId: b.subscription_id, periodEnd: b.period_end, moveTo: b.move_to,
          hold: b.held ? hold(b.new_own_end, b.move_to, b.new_added) : null, undo: b.held ? hold(b.own_end, b.period_end, b.added) : null,
          metadata: { beta_use: b.use_id },
        });
      }
      if (outcome === "moved") await deps.betaMoved(b.use_id);
      return outcome;
    });
  }

  // Then rescue months: they lengthen the member's own free time, and a gift
  // goes after that.
  for (const r of await deps.rescueMoves()) {
    await attempt(r.subscription_id, r.period_end, async () => {
      let outcome: "moved" | "skipped" = "moved";
      if (!same(r.move_to, r.period_end)) {
        // The subscription already carries this adoption (joined with it, or
        // added a moment ago): only our note is missing. Never added twice.
        const done = (await deps.read(r.subscription_id)).metadata?.rescue_redemption === r.redemption_id;
        const hold = (extendedTo: string, added: string): Hold => ({ userId: r.user_id, subscriptionId: r.subscription_id, ownEnd: r.own_end ?? r.period_end, extendedTo, added });
        if (!done) {
          outcome = await move(deps, {
            userId: r.user_id, subscriptionId: r.subscription_id, periodEnd: r.period_end, moveTo: r.move_to,
            hold: r.own_end ? hold(r.move_to, r.added) : null, undo: hold(r.period_end, NO_TIME),
            metadata: { rescue_redemption: r.redemption_id },
          });
        }
      }
      if (outcome === "moved") await deps.linkRescue(r.redemption_id, r.subscription_id);
      return outcome;
    });
  }

  for (const g of await deps.giftMoves()) {
    const hold = (extendedTo: string): Hold => ({ userId: g.user_id, subscriptionId: g.subscription_id, ownEnd: g.own_end, extendedTo, added: g.added });
    await attempt(g.subscription_id, g.period_end, () =>
      move(deps, { userId: g.user_id, subscriptionId: g.subscription_id, periodEnd: g.period_end, moveTo: g.move_to, hold: hold(g.move_to), undo: hold(g.period_end) }));
  }
  return result;
}

const NY = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
/** How far New York's clock is from UTC at this moment, in ms. */
function easternOffset(d: Date): number {
  const p = Object.fromEntries(NY.formatToParts(d).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(d.getTime() / 1000) * 1000;
}
/** When gifts that follow each other from `start` end, one after the other, on
 *  the Flock's calendar (Eastern). The same sum as private.place_gifts. */
export function giftsEnd(start: Date, months: number[]): Date {
  return months.reduce((from, m) => {
    const offset = easternOffset(from);
    const wall = addMonths(new Date(from.getTime() + offset), m).getTime();
    return new Date(wall - easternOffset(new Date(wall - offset)));
  }, start);
}

/** Someone's gift, for what Membership and Your account say about it. */
export type GiftCover = { state: "running" | "next" | "waiting"; start: string | null; end: string | null };
type GiftRow = { source: string; plan: string; status: string; starts_at: string | null; current_period_end: string | null };

/** The gift that's running, else the next one, else one still waiting for a
 *  date. A running gift lasts to the end of any that follow straight on. */
export function giftCover(rows: GiftRow[], now: Date = new Date()): GiftCover | null {
  const t = now.getTime();
  const ms = (iso: string | null) => (iso ? new Date(iso).getTime() : NaN);
  const gifts = rows
    .filter((r) => r.source === "gift" && r.plan !== "app_premium" && r.status !== "canceled" && !(ms(r.current_period_end) <= t))
    .sort((a, b) => (a.starts_at ? ms(a.starts_at) : Infinity) - (b.starts_at ? ms(b.starts_at) : Infinity));
  const first = gifts[0];
  if (!first) return null;
  if (!first.starts_at) return { state: "waiting", start: null, end: null };
  let end = first.current_period_end;
  for (const g of gifts.slice(1)) if (g.starts_at && end && same(g.starts_at, end)) end = g.current_period_end;
  return { state: ms(first.starts_at) <= t ? "running" : "next", start: first.starts_at, end };
}
