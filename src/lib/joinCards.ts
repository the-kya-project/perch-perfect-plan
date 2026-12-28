/**
 * What the membership cards in the iPhone app show, and to whom (backlog
 * 1.25). Pure rules, pinned by `npm run test:store-billing`.
 *
 * Joining on our website is offered in one case only: an iPhone whose App
 * Store country is the US. Every other country, a country we couldn't read,
 * and Android never get `website: true`, so their Join is
 * Apple's. The cards themselves never mention Safari or our website.
 */
import { DEFAULT_JOIN_LAYOUT, JOIN_PLANS, JOIN_PRICES_USD, money, storeTrialOffer, type JoinLayout, type Membership, type TrialOffer } from "./joinSettings";
import { yearlySavingCents, type PaidPlan } from "./billing";
import type { StorePlan } from "./storeBilling";

/** The App Store's country for this Apple Account: "USA" from Apple, "US" in
 *  the two-letter form. Never the phone's language or location. */
export function websiteJoinAllowed(platform: string, storefront: string | null | undefined): boolean {
  return platform === "ios" && (storefront === "USA" || storefront === "US");
}

export type CardPackage = { plan: StorePlan; priceString: string; price: number; currencyCode: string };

export type JoinCard = {
  membership: Membership;
  /** The normal monthly price, shown first. */
  monthly: string;
  /** What "Pay yearly" changes it to: on US cards the yearly plan's cost per
   *  month; elsewhere (and on US cards with usLeadPrice "yearly") its total. */
  yearly: { price: string; per: "month" | "year" };
  /** What a year paid at once saves on twelve months; null when nothing. */
  saving: string | null;
};
export type JoinCardsView = {
  website: boolean;
  /** Where Join with Apple is on a US card. Elsewhere Join itself is Apple's. */
  appleOption: "small" | "large" | null;
  cards: JoinCard[];
};

/**
 * The cards, or null when there's nothing true to show: Android, and outside
 * the US while Apple's own prices haven't loaded. They say nothing about a free
 * trial, so they're the same for someone who has had one.
 */
export function joinCards(input: {
  platform: string;
  storefront: string | null;
  packages: CardPackage[] | null;
  layout: JoinLayout;
  locale?: string;
}): JoinCardsView | null {
  if (input.platform !== "ios") return null;
  const both: Membership[] = ["flock", "crew"];

  if (websiteJoinAllowed(input.platform, input.storefront)) {
    return {
      website: true,
      appleOption: input.layout.appleOption,
      cards: both.map((membership) => {
        const { yearly, monthly } = JOIN_PRICES_USD[membership];
        const saving = yearlySavingCents(yearly, monthly);
        return {
          membership,
          monthly: money(monthly / 100),
          yearly: input.layout.usLeadPrice === "yearly" ? { price: money(yearly / 100), per: "year" } : { price: money(yearly / 1200), per: "month" },
          saving: saving ? money(saving / 100) : null,
        };
      }),
    };
  }

  const cards: JoinCard[] = [];
  for (const membership of both) {
    const find = (plan: StorePlan) => input.packages?.find((x) => x.plan === plan);
    const [year, month] = [find(JOIN_PLANS[membership].yearly), find(JOIN_PLANS[membership].monthly)];
    if (!year || !month) continue;
    const saving = yearlySavingCents(Math.round(year.price * 100), Math.round(month.price * 100));
    cards.push({
      membership,
      monthly: storePrice(month),
      yearly: { price: storePrice(year), per: "year" },
      saving: saving ? money(saving / 100, year.currencyCode, input.locale) : null,
    });
  }
  return cards.length > 0 ? { website: false, appleOption: null, cards } : null;
}

/**
 * The same cards in a browser (switched on with JOIN_WEB_CARDS=on), with the
 * prices Stripe has. Nothing about Apple: an app can't be asked anything here.
 * Null when a price is missing, and Membership shows what it did before.
 */
export function webJoinCards(prices: Partial<Record<PaidPlan, number>>, layout: Pick<JoinLayout, "usLeadPrice"> = DEFAULT_JOIN_LAYOUT): JoinCardsView | null {
  const cards = (["flock", "crew"] as const).flatMap((membership): JoinCard[] => {
    const [year, month] = [prices[JOIN_PLANS[membership].yearly], prices[JOIN_PLANS[membership].monthly]];
    if (!year || !month) return [];
    const saving = yearlySavingCents(year, month);
    return [{
      membership, monthly: money(month / 100), saving: saving ? money(saving / 100) : null,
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
