/**
 * What the membership cards in the iPhone app show, and to whom (backlog
 * 1.25). Pure rules, pinned by `npm run test:store-billing`.
 *
 * Joining on our website is offered in one case only: an iPhone whose App
 * Store country is the US. Every other country, a country we couldn't read,
 * and Android never get `website: true`, and MembershipCards.tsx says nothing
 * about Safari, cards or our website without it.
 */
import { JOIN_PLANS, JOIN_PRICES_USD, money, storeTrialOffer, type JoinLayout, type JoinTrials, type Membership, type TrialOffer } from "./joinSettings";
import type { StorePlan } from "./storeBilling";

/** The App Store's country for this Apple Account: "USA" from Apple, "US" in
 *  the two-letter form. Never the phone's language or location. */
export function websiteJoinAllowed(platform: string, storefront: string | null | undefined): boolean {
  return platform === "ios" && (storefront === "USA" || storefront === "US");
}

export type CardPackage = { plan: StorePlan; priceString: string; price: number; currencyCode: string; trialDays: number | null };

export type JoinCard = {
  membership: Membership;
  /** The yearly total, and what it comes to each month. */
  yearly: string;
  perMonth: string;
  lead: "monthly" | "yearly";
  trial: TrialOffer;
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
        const yearly = JOIN_PRICES_USD[membership].yearly / 100;
        return { membership, yearly: money(yearly), perMonth: money(yearly / 12), lead: input.layout.usLeadPrice, trial: input.trials[membership]! };
      }),
    };
  }

  const cards: JoinCard[] = [];
  for (const membership of both) {
    const p = input.packages?.find((x) => x.plan === JOIN_PLANS[membership].yearly);
    if (!p) continue;
    const trial = storeTrialOffer(p.trialDays);
    if (!trial) return null;
    cards.push({ membership, yearly: p.priceString, perMonth: money(p.price / 12, p.currencyCode, input.locale), lead: "yearly", trial });
  }
  return cards.length > 0 ? { website: false, appleOption: null, cards } : null;
}
