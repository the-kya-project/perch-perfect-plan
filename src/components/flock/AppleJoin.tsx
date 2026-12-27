// Join with Apple (backlog 1.25, screen 2): an "Order summary" pop-up over the
// membership cards, like the Patreon one Brittany is modeling (Dec 27, 2026).
// It's for the membership and plan chosen on the card; to change the plan,
// close it and use the card's switch. Subscribe now opens Apple's own sheet.
//
// The amount Apple will charge is the largest price here, and comes from the
// App Store, never from our own list. What it says about today's payment is
// decided by appleTerms (src/lib/joinCards.ts): a free trial only when Apple
// confirms one, the amount due today when Apple says it's been used, and
// neither when we can't tell. Nothing here mentions any other way to pay.
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { K, KyaSheet } from "@/components/kya";
import type { StorePackage } from "@/lib/iap";
import { appleTerms, storePrice } from "@/lib/joinCards";
import { CARD_PHOTOS, JOIN_PLANS, money, type JoinTrials, type Membership, type Period } from "@/lib/joinSettings";

const INK = "#1a1a1a";
const SOFT = "#55555a";
const LINE = "#e4e4e4";

export function AppleJoinSheet({ membership, period, packages, trials, loadFailed, busy, notice, onClose, onBuy }: {
  membership: Membership;
  period: Period;
  packages: StorePackage[] | null;
  trials: JoinTrials;
  loadFailed: boolean;
  busy: boolean;
  notice: ReactNode;
  onClose: () => void;
  onBuy: (pkg: StorePackage) => void;
}) {
  const { t, i18n } = useTranslation();
  const yearly = period === "yearly";
  const pkg = packages?.find((x) => x.plan === JOIN_PLANS[membership][period]) ?? null;
  const terms = pkg ? appleTerms(pkg, trials[membership]) : null;
  // A price never splits across two lines ("€ 299,99").
  const price = pkg ? storePrice(pkg).replace(/ /g, "\u00a0") : "";
  const amount = yearly ? t("flock.apple.aYear", "{{price}} a year", { price }) : t("flock.apple.aMonth", "{{price}} a month", { price });

  const headline = !terms ? null
    : terms.kind === "trial"
      ? (terms.trial.kind === "months"
        ? t("flock.apple.thenMonths", "You pay nothing today. After {{count}} months it's {{amount}}.", { count: terms.trial.count, amount, defaultValue_one: "You pay nothing today. After {{count}} month it's {{amount}}." })
        : t("flock.apple.thenDays", "You pay nothing today. After {{count}} days it's {{amount}}.", { count: terms.trial.count, amount, defaultValue_one: "You pay nothing today. After {{count}} day it's {{amount}}." }))
      : terms.kind === "today"
        ? t("flock.apple.payAmount", "You'll pay {{amount}}.", { amount })
        : t("flock.apple.payUnknown", "You'll see exactly what's due today before you confirm.");
  const renewal = !terms ? null
    : terms.kind === "trial"
      ? t("flock.apple.renewsTrial", "Your membership renews until you cancel. Cancel in iPhone Settings at least 24 hours before your free trial ends to pay nothing.")
      : t("flock.apple.renewsToday", "Your membership renews at {{amount}} until you cancel. To avoid the next payment, cancel in iPhone Settings at least 24 hours before it renews.", { amount });

  const row = "flex items-baseline justify-between gap-4 border-t py-3.5 text-[16px]";
  const line = "font-[600] underline underline-offset-2";
  return (
    <KyaSheet onClose={onClose} closeLabel={t("flock.region.close", "Close")}
      title={<h2 className="m-0 text-[22px] font-[700] leading-[1.2]" style={{ color: INK }}>{t("flock.apple.summary", "Order summary")}</h2>}>
      <div data-testid="apple-sheet" className="flex flex-col" style={{ color: INK }}>
        <div className="flex items-center gap-4 pb-5">
          <img src={CARD_PHOTOS[membership].src} alt="" width={88} height={88} className="size-[88px] shrink-0 rounded-full object-cover" />
          <div className="min-w-0">
            <p className="m-0 text-[17px] font-[700] leading-[1.3]">{membership === "crew" ? t("flock.billing.crewTitle", "Kya's Crew") : t("flock.cards.flock", "The Flock")}</p>
            <p data-testid="apple-plan" className="m-0 mt-0.5 text-[15px] leading-[1.4]" style={{ color: SOFT }}>
              {!yearly ? t("flock.billing.monthlyLabel", "Monthly")
                : pkg ? t("flock.apple.yearlyPlan", "Yearly ({{price}} a month)", { price: money(pkg.price / 12, pkg.currencyCode, i18n.language) })
                  : t("flock.billing.yearlyLabel", "Yearly")}
            </p>
            {pkg && (
              <p data-testid="apple-price" className="m-0 mt-0.5 text-[24px] font-[700] leading-[1.2] tracking-[-0.01em]">
                {price} <span className="text-[16px] font-[500] tracking-normal">{yearly ? t("flock.cards.perYear", "/ year") : t("flock.cards.perMonth", "/ month")}</span>
              </p>
            )}
          </div>
        </div>
        {!pkg && (packages || loadFailed
          ? <p role="alert" className="m-0 text-[15px]" style={{ color: K.red }}>{t("flock.store.loadFailed", "We couldn't load the plans from the store. Check your connection and try again.")}</p>
          : <p className="m-0 text-[15px]" style={{ color: SOFT }}>{t("flock.join.loading", "Loading")}</p>)}
        {pkg && terms && (
          <>
            <div className={row} style={{ borderColor: LINE }}>
              <span>{yearly ? t("flock.apple.yearlyPayment", "Yearly payment") : t("flock.apple.monthlyPayment", "Monthly payment")}</span>
              <span>{price}</span>
            </div>
            {terms.kind !== "unknown" && (
              <div data-testid="apple-today" className={`${row} font-[700]`} style={{ borderColor: LINE }}>
                <span>{t("flock.apple.dueToday", "Total due today")}</span>
                <span>{terms.kind === "trial" ? money(0, pkg.currencyCode, i18n.language) : price}</span>
              </div>
            )}
            <p data-testid="apple-terms" className="m-0 border-t pt-3.5 text-[16px] font-[700] leading-[1.4]" style={{ borderColor: LINE }}>{headline}</p>
            <p data-testid="apple-renewal" className="m-0 mt-2.5 text-[13px] leading-[1.5]" style={{ color: SOFT }}>
              <Trans i18nKey="flock.apple.agree" defaults="By tapping Subscribe now, you agree to our <terms>Terms of Use</terms> and <privacy>Privacy Policy</privacy>."
                components={{ terms: <Link to="/terms" className={line} style={{ color: INK }} />, privacy: <Link to="/privacy" className={line} style={{ color: INK }} /> }} />{" "}
              {renewal}
            </p>
            {notice && <div className="mt-3">{notice}</div>}
            <button type="button" data-testid="apple-buy" disabled={busy} onClick={() => onBuy(pkg)}
              className="mt-5 flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full px-4 text-[17px] font-[700]" style={{ background: K.sunflower, color: INK, border: 0, opacity: busy ? 0.6 : 1 }}>
              <Lock aria-hidden="true" className="size-[18px]" strokeWidth={2.5} />
              {t("flock.apple.subscribe", "Subscribe now")}
            </button>
          </>
        )}
      </div>
    </KyaSheet>
  );
}
