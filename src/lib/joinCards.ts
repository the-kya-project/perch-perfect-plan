/**
 * What the membership cards in the iPhone app show, and to whom (backlog
 * 1.25). Pure rules, pinned by `npm run test:store-billing`.
 *
 * Joining on our website is offered in one case only: an iPhone whose App
 * Store country is the US. Every other country, a country we couldn't read,
 * and Android never get `website: true`, so their Join is
 * Apple's. The cards themselves never mention Safari or our website.
 */
import { DEFAULT_JOIN_LAYOUT, JOIN_PLANS, JOIN_PRICES_USD, money, storeTrialOffer, type JoinLayout, type JoinTrials, type Membership, type Period, type TrialOffer } from "./joinSettings";
import type { PaidPlan } from "./billing";
import type { StorePlan } from "./storeBilling";

/** The App Store's country for this Apple Account: "USA" from Apple, "US" in
 *  the two-letter form. Never the phone's language or location. */
export function websiteJoinAllowed(platform: string, storefront: string | null | undefined): boolean {
  return platform === "ios" && (storefront === "USA" || storefront === "US");
}

export type CardPackage = { plan: StorePlan; priceString: string; price: number; currencyCode: string; trialDays: number | null; trial: "free" | "none" | "unknown" };

/** Whole months a year paid at once saves on twelve single months, never
 *  rounded up. A price a cent under a round one (299.99) counts as the round one. */
export function wholeMonthsFree(yearly: number, monthly: number): number | null {
  const months = monthly > 0 ? Math.floor((monthly * 12 - yearly) / monthly + 0.01) : 0;
  return months > 0 ? months : null;
}

export type JoinCard = {
  membership: Membership;
  /** The price paid month by month ("Pay yearly" off). */
  monthly: string;
  /** What the card opens on, "Pay yearly" on: on US cards the yearly plan's cost per
   *  month; elsewhere (and on US cards with usLeadPrice "yearly") its total. */
  yearly: { price: string; per: "month" | "year" };
  /** What a year paid at once comes to ("$300"). */
  yearlyTotal: string;
  /** Whole months a year paid at once saves; null when none. */
  monthsFree: number | null;
  /** Whether joining starts with a free trial. False when we can't promise one. */
  trial: Record<Period, boolean>;
};
export type JoinCardsView = {
  website: boolean;
  /** Where Join with Apple is on a US card. Elsewhere Join itself is Apple's. */
  appleOption: "small" | "large" | null;
  cards: JoinCard[];
};

/**
 * The cards, or null when there's nothing true to show: Android, and outside
 * the US while Apple's own prices haven't loaded. A free trial is mentioned only
 * to someone who gets one: on US cards by our own records (Join is the
 * website's), elsewhere only when Apple says so too (appleTerms).
 */
export function joinCards(input: {
  platform: string;
  storefront: string | null;
  packages: CardPackage[] | null;
  layout: JoinLayout;
  trials: JoinTrials;
}): JoinCardsView | null {
  if (input.platform !== "ios") return null;
  const both: Membership[] = ["flock", "crew"];

  if (websiteJoinAllowed(input.platform, input.storefront)) {
    return {
      website: true,
      appleOption: input.layout.appleOption,
      cards: both.map((membership) => {
        const { yearly, monthly } = JOIN_PRICES_USD[membership];
        const ours = input.trials[membership] !== null;
        return {
          membership,
          monthly: money(monthly / 100),
          yearly: input.layout.usLeadPrice === "yearly" ? { price: money(yearly / 100), per: "year" } : { price: money(yearly / 1200), per: "month" },
          yearlyTotal: money(yearly / 100),
          monthsFree: wholeMonthsFree(yearly, monthly),
          trial: { yearly: ours, monthly: ours },
        };
      }),
    };
  }

  const cards: JoinCard[] = [];
  for (const membership of both) {
    const find = (plan: StorePlan) => input.packages?.find((x) => x.plan === plan);
    const [year, month] = [find(JOIN_PLANS[membership].yearly), find(JOIN_PLANS[membership].monthly)];
    if (!year || !month) continue;
    const trial = (p: CardPackage) => appleTerms(p, input.trials[membership]).kind === "trial";
    cards.push({
      membership,
      monthly: storePrice(month),
      yearly: { price: storePrice(year), per: "year" },
      yearlyTotal: storePrice(year),
      monthsFree: wholeMonthsFree(year.price * 100, month.price * 100),
      trial: { yearly: trial(year), monthly: trial(month) },
    });
  }
  return cards.length > 0 ? { website: false, appleOption: null, cards } : null;
}

/**
 * The same cards in a browser (switched on with JOIN_WEB_CARDS=on), with the
 * prices Stripe has. Nothing about Apple: an app can't be asked anything here.
 * Null when a price is missing, and Membership shows what it did before.
 */
export function webJoinCards(prices: Partial<Record<PaidPlan, number>>, trial: boolean, layout: Pick<JoinLayout, "usLeadPrice"> = DEFAULT_JOIN_LAYOUT): JoinCardsView | null {
  const cards = (["flock", "crew"] as const).flatMap((membership): JoinCard[] => {
    const [year, month] = [prices[JOIN_PLANS[membership].yearly], prices[JOIN_PLANS[membership].monthly]];
    if (!year || !month) return [];
    return [{
      membership, monthly: money(month / 100), yearlyTotal: money(year / 100), monthsFree: wholeMonthsFree(year, month), trial: { yearly: trial, monthly: trial },
      yearly: layout.usLeadPrice === "yearly" ? { price: money(year / 100), per: "year" } : { price: money(year / 1200), per: "month" },
    }];
  });
  return cards.length === 2 ? { website: true, appleOption: null, cards } : null;
}

/** The App Store's own price text. US dollars drop the cents when there are
 *  none, as on our other pages ("$300"); every other currency is as Apple
 *  writes it. */
export function storePrice(p: { priceString: string; currencyCode: string }): string {
  return p.currencyCode === "USD" ? p.priceString.replace(/\.00$/, "") : p.priceString;
}

export type AppleTerms = { kind: "trial"; trial: Exclude<TrialOffer, { kind: "until" }> } | { kind: "today" } | { kind: "unknown" };

/**
 * What the Join with Apple screen may say about today's payment. Apple decides
 * who gets its free trial, so its answer comes first: "none" means the price is
 * due today. When Apple offers one but our records show an earlier membership
 * (or couldn't be checked, `ours` null), nothing is promised either way: the
 * App Store's own sheet shows the amount before anyone confirms.
 */
export function appleTerms(pkg: { trialDays: number | null; trial: "free" | "none" | "unknown" }, ours: TrialOffer | null): AppleTerms {
  if (pkg.trial === "none") return { kind: "today" };
  const trial = pkg.trial === "free" ? storeTrialOffer(pkg.trialDays) : null;
  return trial && trial.kind !== "until" && ours ? { kind: "trial", trial } : { kind: "unknown" };
}
