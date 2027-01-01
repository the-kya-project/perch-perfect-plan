// Pure helpers for Community profiles, so scripts/flock-shell.test.ts can pin
// them. Flock code only (CLAUDE.md, Flock safety rules).
import { billingDay } from "./billing";
import { giftCover } from "./freeTime";

const PLACEHOLDERS = ["member", "founding member"];

/** Why a name can't be used in the community, or null when it can. The
 *  database has the same rule (private.flock_name_blank). */
export function memberNameProblem(name: string | null | undefined): "blank" | "email" | null {
  const n = (name ?? "").trim();
  if (!n || PLACEHOLDERS.includes(n.toLowerCase())) return "blank";
  return /[^\s@]+@[^\s@]+/.test(n) ? "email" : null;
}

/** First name + last initial ("Brittany K."), from what the care profile
 *  knows. Never an email; "" when there's no name, and then we ask. */
export function defaultDisplayName(firstName: string | null | undefined, fullName: string | null | undefined): string {
  const full = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  const first = (firstName ?? "").trim() || full[0] || "";
  if (!first) return "";
  const last = full.length > 1 ? full[full.length - 1] : "";
  const initial = last && last.toLowerCase() !== first.toLowerCase() ? ` ${last[0]!.toUpperCase()}.` : "";
  return `${first}${initial}`.slice(0, 50);
}

/** A first name to greet with: the care profile's first name, else the first
 *  word of the display name. */
export function greetingName(firstName: string | null | undefined, displayName: string | null | undefined): string {
  const shown = memberNameProblem(displayName) ? "" : (displayName ?? "").trim();
  return (firstName ?? "").trim() || shown.split(/\s+/)[0] || "";
}

/** True when a stored display name was set automatically (a founding claim
 *  copies the full name), so setup may replace it with the default. */
export function isAutomaticDisplayName(current: string | null | undefined, fullName: string | null | undefined): boolean {
  const c = (current ?? "").trim();
  return memberNameProblem(c) !== null || c === (fullName ?? "").trim();
}

/** "8 members · meetups unlock at 15"; past 15, just the count. */
export const MEETUP_THRESHOLD = 15;
export function memberCountLine(n: number): string {
  const members = `${n} ${n === 1 ? "member" : "members"}`;
  return n < MEETUP_THRESHOLD ? `${members} · meetups unlock at ${MEETUP_THRESHOLD}` : members;
}

export type EntitlementRow = {
  plan: string;
  status: string;
  source: string;
  starts_at: string | null;
  current_period_end: string | null;
  free_until: string | null;
  /** False once a paid membership (website, Apple or Google) is canceled. */
  will_renew?: boolean | null;
};

/** The website membership someone has canceled that is still running. */
export function isWebMembershipEnding(rows: EntitlementRow[]): boolean {
  return rows.some((e) => e.source === "stripe" && isEnding(e));
}
/** The day an Apple or Google membership runs out, once it's canceled there. */
export function storeMembershipEndsOn(rows: EntitlementRow[]): string | null {
  return rows.find((e) => (e.source === "apple" || e.source === "google") && isEnding(e))?.current_period_end ?? null;
}
const isEnding = (e: EntitlementRow) => e.will_renew === false && (e.status === "trialing" || e.status === "active");

/** "Mar 9, 2026" in UTC. */
export function day(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function current(e: EntitlementRow, now: number): boolean {
  if (!e.starts_at) return false;
  const s = new Date(e.starts_at).getTime();
  const end = e.current_period_end ? new Date(e.current_period_end).getTime() : Infinity;
  return s <= now && now < end;
}

/**
 * What "Membership and billing" says, from the member's own entitlements.
 * Founding wins (it's the one with a price), then a running grant, then one
 * waiting to start. No payment actions here yet.
 */
export function membershipSummary(rows: EntitlementRow[], isAdmin: boolean, now: Date = new Date()): { title: string; line: string } {
  const t = now.getTime();
  const live = rows.filter((e) => !(e.status === "canceled" && e.current_period_end && new Date(e.current_period_end).getTime() <= t));
  // Trial-first billing (Nov 30, 2026): a Stripe subscription says where the
  // member stands, from its status.
  // Apple and Google memberships (backlog 1.22) read the same way as Stripe's.
  const stripe = live.find((e) => (e.source === "stripe" || e.source === "apple" || e.source === "google") && e.status !== "canceled");
  if (stripe) {
    const title = stripe.plan === "founding" ? "Founding member" : stripe.plan === "crew_monthly" || stripe.plan === "crew_annual" ? "Kya's Crew" : "Flock member";
    // Canceled: the day it ends, as Your account says it (Eastern).
    if (isEnding(stripe) && stripe.current_period_end) return { title, line: `Ends on ${billingDay(stripe.current_period_end)}` };
    // A gift comes first: it covers them, and a website member isn't charged.
    const gift = giftCover(live, now);
    if (gift?.state === "running" && gift.end) return { title: stripe.status === "paused" ? "Gift membership" : title, line: `Covered by your gift until ${billingDay(gift.end)}` };
    if (stripe.status === "paused") return { title, line: "Paused · add a card to pick up where you left off" };
    if (stripe.status === "trialing" && gift?.end) return { title, line: `Free until ${billingDay(gift.end)}` };
    if (stripe.status === "trialing") return { title, line: stripe.current_period_end ? `Free trial until ${day(stripe.current_period_end)}` : "Free trial" };
    if (stripe.status === "past_due" || stripe.status === "unpaid") return { title, line: "Your last payment didn't go through" };
    return { title, line: stripe.plan === "founding" ? "Founding · $15 a month for as long as you stay a member" : title };
  }
  const founding = live.find((e) => e.plan === "founding");
  if (founding) {
    // Before opening day is set the grant has no dates yet, and there's no
    // fixed free-season end to name (it's set when the Flock opens).
    if (!founding.starts_at) return { title: "Founding member", line: "Founding · starts with a free trial, then $15 a month for as long as you stay a member" };
    const free = founding.free_until ?? founding.current_period_end;
    return { title: "Founding member", line: free ? `Founding · free until ${day(free)}, then $15 a month for as long as you stay a member` : "Founding · $15 a month for as long as you stay a member" };
  }
  // A running membership first, then one waiting to start; within each, the
  // free season comes after any other kind (a gift year, a comp), and once
  // the free season has ended it isn't shown at all.
  const freeSeason = (e: EntitlementRow) => e.source === "free_season";
  const ended = (e: EntitlementRow) => !!e.current_period_end && new Date(e.current_period_end).getTime() <= t;
  const order = (e: EntitlementRow) => (current(e, t) ? 0 : e.starts_at ? 2 : 4) + (freeSeason(e) ? 1 : 0);
  const best = [...live].filter((e) => !(freeSeason(e) && ended(e)))
    // App premium is gone: an old "app_premium" row (none exist; new ones are
    // refused) never counts as a membership here.
    .filter((e) => e.plan !== "app_premium")
    .sort((a, b) => order(a) - order(b))[0];
  if (best && freeSeason(best)) {
    const free = best.current_period_end ? `Free until ${day(best.current_period_end)}` : "Free during the free season";
    return { title: "Free season", line: best.starts_at ? free : `${free} · starts when the Flock opens` };
  }
  if (best) {
    const what = best.source === "gift" ? "Gift membership"
      : best.plan === "comp" ? "Complimentary membership"
      : best.plan === "chapter_lead" ? "Chapter lead"
      : "Membership";
    // A gift waits for the free trial they haven't had yet.
    const joined = rows.some((e) => (e.source === "stripe" || e.source === "apple" || e.source === "google") && e.plan !== "app_premium");
    if (!best.starts_at) return { title: what, line: `${what} · starts ${best.source === "gift" && !joined ? "after your free trial" : "when the Flock opens"}` };
    if (!current(best, t) && new Date(best.starts_at).getTime() > t) return { title: what, line: `${what} · starts ${day(best.starts_at)}` };
    return { title: what, line: best.current_period_end ? `${what} · until ${day(best.current_period_end)}` : what };
  }
  return isAdmin ? { title: "Admin access", line: "Admin access · no membership needed" } : { title: "No membership", line: "No membership yet" };
}
