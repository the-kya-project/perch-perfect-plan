// Gift wording shared by /gift, /gift/thanks, /redeem and /admin/gifts.
import type { TFunction } from "i18next";
import { formatCents, GIFT_MONTHS, type GiftPlan } from "./gifts";

export function giftPlanName(t: TFunction, plan: GiftPlan): string {
  return plan === "flock_half_year"
    ? t("gift.planFlockHalfName", "The Flock, six months")
    : t("gift.planFlockName", "The Flock, one year");
}

/** The start rule, in words. The same on /gift, /gift/thanks and in the emails. */
export function giftTiming(t: TFunction, plan: GiftPlan): string {
  return plan === "flock_half_year"
    ? t("gift.timingFlockHalf", "This gift is six full months in the Flock. When they join, they get their free trial first, and the six months start when the trial ends. If they've already had their trial, they start the day the gift is redeemed, or when the time they've already paid for ends. Gifts never expire.")
    : t("gift.timingFlock", "This gift is a full year in the Flock. When they join, they get their free trial first, and the gift year starts when the trial ends. If they've already had their trial, it starts the day they redeem it, or when the time they've already paid for ends. Gifts never expire.");
}

/** What /redeem says once the code is saved. */
export function giftRedeemed(t: TFunction, plan: GiftPlan): string {
  return plan === "flock_half_year"
    ? t("redeem.doneFlockHalf", "Six months in the Flock are yours.")
    : t("redeem.doneFlock", "A year in the Flock is yours.");
}

type Row = { source: string; plan: string; status: string; starts_at: string | null; current_period_end: string | null; will_renew?: boolean | null };
/** Where the gift someone just redeemed stands, for /redeem. */
export type RedeemedGift =
  /** They haven't joined, so their whole free trial comes first. */
  | { kind: "join" }
  /** The Flock isn't open, and they've had their trial. */
  | { kind: "opening" }
  | { kind: "store"; store: "apple" | "google" }
  /** Something else still has to end or be paid first. */
  | { kind: "waiting" }
  | { kind: "trial" | "paid" | "today" | "after"; start: string; end: string };

/** From their own rows, newest first. Null when there's no gift among them. */
export function redeemedGift(rows: Row[], opensAt: string | null, now: Date = new Date()): RedeemedGift | null {
  const gift = rows.find((r) => r.source === "gift" && r.status !== "canceled");
  if (!gift) return null;
  const own = rows.filter((r) => (r.source === "stripe" || r.source === "apple" || r.source === "google") && r.plan !== "app_premium");
  const live = own.find((r) => r.status !== "canceled" && !(r.current_period_end && r.will_renew === false && new Date(r.current_period_end) <= now));
  if (!gift.starts_at || !gift.current_period_end) {
    if (own.length === 0) return { kind: "join" };
    if (live && live.source !== "stripe") return { kind: "store", store: live.source as "apple" | "google" };
    return live || (opensAt && new Date(opensAt) <= now) ? { kind: "waiting" } : { kind: "opening" };
  }
  const dates = { start: gift.starts_at, end: gift.current_period_end };
  const day = (iso: string | Date) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  if (day(gift.starts_at) <= day(now)) return { kind: "today", ...dates };
  // Straight after another gift, it isn't the trial or the paid time that ends then.
  const queued = rows.some((r) => r !== gift && r.source === "gift" && r.status !== "canceled" && !!r.current_period_end && Math.abs(new Date(r.current_period_end).getTime() - new Date(dates.start).getTime()) < 60_000);
  if (live?.source === "stripe" && !queued) {
    if (live.status === "trialing") return { kind: "trial", ...dates };
    if (live.status === "active" && live.will_renew !== false) return { kind: "paid", ...dates };
  }
  return { kind: "after", ...dates };
}

/** What /redeem says under "Your gift is saved." Approved by Brittany, Dec 23, 2026. */
export function redeemedLine(t: TFunction, g: RedeemedGift, day: (iso: string) => string): string {
  switch (g.kind) {
    case "join": return t("redeem.whenJoin", "When you join the Flock, you'll get your full free trial first, then your full gift.");
    case "opening": return t("redeem.whenOpen", "It starts when the Flock opens.");
    case "store": return g.store === "apple"
      ? t("redeem.whenApple", "You pay through Apple, so your gift starts when that membership ends. It won't expire while you wait.")
      : t("redeem.whenGoogle", "You pay through Google Play, so your gift starts when that membership ends. It won't expire while you wait.");
    case "waiting": return giftWaiting(t, null);
    case "trial": return t("redeem.whenTrial", "Your free trial runs until {{trialEnd}}. Your gift starts that day and runs until {{giftEnd}}.", { trialEnd: day(g.start), giftEnd: day(g.end) });
    case "paid": return t("redeem.whenPaid", "It starts on {{giftStart}}, when the time you've already paid for ends. Your next payment moves to {{giftEnd}}.", { giftStart: day(g.start), giftEnd: day(g.end) });
    case "today": return t("redeem.whenToday", "It starts today and runs until {{giftEnd}}.", { giftEnd: day(g.end) });
    case "after": return t("redeem.whenAfter", "It starts on {{giftStart}}, when the time you already have ends, and runs until {{giftEnd}}.", { giftStart: day(g.start), giftEnd: day(g.end) });
  }
}

/** Nothing to pay, said only to someone who isn't paying already. */
export const nothingToBuy = (g: RedeemedGift): boolean => g.kind === "join" || g.kind === "opening" || g.kind === "trial" || g.kind === "today";

/** A gift with no dates yet, because something we can't pause still renews. */
export function giftWaiting(t: TFunction, store: "apple" | "google" | null): string {
  if (store === "apple") return t("flock.gift.waitingApple", "Your gift is saved, and none of it has been used. Only you can stop a membership paid through Apple, so your gift starts the day that one ends. To start it sooner, cancel that membership in Settings on your iPhone.");
  if (store === "google") return t("flock.gift.waitingGoogle", "Your gift is saved, and none of it has been used. Only you can stop a membership paid through Google Play, so your gift starts the day that one ends. To start it sooner, cancel that membership in the Play Store app.");
  return t("flock.gift.waiting", "Your gift is saved, and none of it has been used. It starts when the membership you have now ends.");
}

export function planBlurb(t: TFunction, plan: GiftPlan): string {
  void plan;
  return t("gift.planFlockBlurb", "The Kya Project's community for parrot people: expert Q&As, local chapters, and every training journey.");
}

export function giftRefundNote(t: TFunction): string {
  return t("gift.refundNote", "If the gift hasn't been redeemed yet, you can get a full refund within 30 days of buying it.");
}

export function giftGivingNote(t: TFunction): string {
  return t("gift.givingNote", "20% of every gift goes to rescue and conservation partners, and 40% on double-giving days.");
}

/** The gift's price and, under it, what that comes to a month:
 *  "$300" + "That's $25 a month, paid once." */
export function giftPriceParts(t: TFunction, plan: GiftPlan, amountCents: number, currency = "usd"): { price: string; perMonth: string } {
  return {
    price: formatCents(amountCents, currency),
    perMonth: t("gift.pricePerMonth", "That's {{monthly}} a month, paid once.", { monthly: formatCents(Math.round(amountCents / GIFT_MONTHS[plan]), currency) }),
  };
}
