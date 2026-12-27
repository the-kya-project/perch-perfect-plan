/**
 * What the membership cards in the iPhone app show, and to whom (backlog
 * 1.25). Pure rules, pinned by `npm run test:store-billing`.
 *
 * Joining on our website is offered in one case only: an iPhone whose App
 * Store country is the US. Every other country, a country we couldn't read,
 * and Android never get `website: true`, so their Join is
 * Apple's. The cards themselves never mention Safari or our website.
 */
import { JOIN_PLANS, JOIN_PRICES_USD, money, storeTrialOffer, type JoinLayout, type JoinTrials, type Membership } from "./joinSettings";
import { yearlySavingCents } from "./billing";
import type { StorePlan } from "./storeBilling";

/** The App Store's country for this Apple Account: "USA" from Apple, "US" in
 *  the two-letter form. Never the phone's language or location. */
export function websiteJoinAllowed(platform: string, storefront: string | null | undefined): boolean {
  return platform === "ios" && (storefront === "USA" || storefront === "US");
}

export type CardPackage = { plan: StorePlan; priceString: string; price: number; currencyCode: string; trialDays: number | null };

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
 * The cards, or null when they can't be shown truthfully: then the plain
 * purchase screen shows, with Apple's own prices and terms. That's Android,
 * someone who has had their free trial, and anyone whose trial we couldn't
 * confirm (from our records, and outside the US from Apple too).
 */
export function joinCards(input: {
  platform: string;
  storefront: string | null;
  /** From our own records; null for someone who has had a trial. */
  trials: JoinTrials;
  packages: CardPackage[] | null;
  layout: JoinLayout;
  locale?: string;
}): JoinCardsView | null {
  if (input.platform !== "ios") return null;
  const both: Membership[] = ["flock", "crew"];
  if (both.some((m) => !input.trials[m])) return null;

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
    if (!storeTrialOffer(year.trialDays) || !storeTrialOffer(month.trialDays)) return null;
    const saving = yearlySavingCents(Math.round(year.price * 100), Math.round(month.price * 100));
    cards.push({
      membership,
      monthly: month.priceString,
      yearly: { price: year.priceString, per: "year" },
      saving: saving ? money(saving / 100, year.currencyCode, input.locale) : null,
    });
  }
  return cards.length > 0 ? { website: false, appleOption: null, cards } : null;
}
