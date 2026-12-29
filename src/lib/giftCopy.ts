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
    ? t("gift.timingFlockHalf", "A gift membership starts the day it's redeemed and runs for six months. If it's redeemed before the Flock opens, or during a free trial or a paid membership, it starts after that, so none of it goes unused. Gifts never expire.")
    : t("gift.timingFlock", "A gift membership starts the day it's redeemed and runs for a year. If it's redeemed before the Flock opens, or during a free trial or a paid membership, it starts after that, so none of it goes unused. Gifts never expire.");
}

/** What /redeem says once the code is saved. */
export function giftRedeemed(t: TFunction, plan: GiftPlan): string {
  return plan === "flock_half_year"
    ? t("redeem.doneFlockHalf", "Six months in the Flock are yours. If you're on a free trial or already a member, your gift starts when that time ends, so none of it goes unused.")
    : t("redeem.doneFlock", "A year in the Flock is yours. If you're on a free trial or already a member, your gift starts when that time ends, so none of it goes unused.");
}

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
