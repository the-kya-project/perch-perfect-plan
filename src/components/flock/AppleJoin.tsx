// Join with Apple (backlog 1.25, screen 2): one membership's two plans, sold
// through Apple in-app purchase. Reached from a membership card, and it opens
// on the plan chosen there. The amount Apple will charge is the largest price
// on the screen, and comes from the App Store, never from our own list.
//
// What it says about today's payment is decided by appleTerms
// (src/lib/joinCards.ts): a free trial only when Apple confirms one, the
// amount due today when Apple says it's been used, and neither when we can't
// tell. The wording is Brittany's (approved Dec 27, 2026). Nothing here
// mentions any other way to pay.
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { FlockSubPage } from "@/components/flock/FlockSubPage";
import { K } from "@/components/kya";
import { yearlySavingCents } from "@/lib/billing";
import type { StorePackage } from "@/lib/iap";
import { appleTerms, storePrice } from "@/lib/joinCards";
import { JOIN_PLANS, money, type JoinTrials, type Membership, type Period } from "@/lib/joinSettings";

const INK = "#1a1a1a";
const SOFT = "#55555a";
const LINE = "#c9cdc9";

export function AppleJoin({ membership, period, packages, trials, loadFailed, busy, notice, onPeriod, onBack, onBuy, onRestore }: {
  membership: Membership;
  period: Period;
  packages: StorePackage[] | null;
  trials: JoinTrials;
  loadFailed: boolean;
  busy: boolean;
  notice: ReactNode;
  onPeriod: (period: Period) => void;
  onBack: () => void;
  onBuy: (pkg: StorePackage) => void;
  onRestore: () => void;
}) {
  const { t, i18n } = useTranslation();
  const crew = membership === "crew";
  const find = (p: Period) => packages?.find((x) => x.plan === JOIN_PLANS[membership][p]) ?? null;
  const options = (["yearly", "monthly"] as const).flatMap((p) => { const pkg = find(p); return pkg ? [{ period: p, pkg }] : []; });
  // The other plan when the App Store doesn't have the one chosen.
  const chosen = options.find((o) => o.period === period) ?? options[0] ?? null;
  // A price never splits across two lines ("€ 299,99").
  const priceOf = (pkg: StorePackage) => storePrice(pkg).replace(/ /g, "\u00a0");
  const amount = (p: Period, pkg: StorePackage) => (p === "yearly"
    ? t("flock.apple.aYear", "{{price}} a year", { price: priceOf(pkg) })
    : t("flock.apple.aMonth", "{{price}} a month", { price: priceOf(pkg) }));
  const yearlyNote = (pkg: StorePackage) => {
    const perMonth = money(pkg.price / 12, pkg.currencyCode, i18n.language);
    const month = find("monthly");
    const saving = month ? yearlySavingCents(Math.round(pkg.price * 100), Math.round(month.price * 100)) : null;
    return saving
      ? t("flock.apple.yearlyNoteSave", "That's {{price}} a month. Save {{amount}}.", { price: perMonth, amount: money(saving / 100, pkg.currencyCode, i18n.language) })
      : t("flock.apple.yearlyNote", "That's {{price}} a month.", { price: perMonth });
  };

  const terms = chosen ? appleTerms(chosen.pkg, trials[membership]) : null;
  const price = chosen ? amount(chosen.period, chosen.pkg) : "";
  const smallPrint = !chosen || !terms ? null
    : terms.kind === "trial"
      ? (terms.trial.kind === "months"
        ? t("flock.apple.termsMonths", "You pay nothing today. After {{count}} months it's {{amount}}, and it renews until you cancel. Cancel in iPhone Settings at least 24 hours before your free months end to pay nothing.", { count: terms.trial.count, amount: price, defaultValue_one: "You pay nothing today. After {{count}} month it's {{amount}}, and it renews until you cancel. Cancel in iPhone Settings at least 24 hours before your free month ends to pay nothing." })
        : t("flock.apple.termsDays", "You pay nothing today. After {{count}} days it's {{amount}}, and it renews until you cancel. Cancel in iPhone Settings at least 24 hours before your free days end to pay nothing.", { count: terms.trial.count, amount: price, defaultValue_one: "You pay nothing today. After {{count}} day it's {{amount}}, and it renews until you cancel. Cancel in iPhone Settings at least 24 hours before your free day ends to pay nothing." }))
      : terms.kind === "today"
        ? t("flock.apple.termsToday", "You'll pay {{today}} today. Your membership renews at {{amount}} until you cancel. To avoid the next payment, cancel in iPhone Settings at least 24 hours before it renews.", { today: priceOf(chosen.pkg), amount: price })
        : t("flock.apple.termsUnknown", "You'll see exactly what's due today before you confirm. Your membership renews at the price shown until you cancel.");

  const link = "inline-flex min-h-[44px] items-center text-[14px] underline underline-offset-4";
  return (
    <FlockSubPage fallback="/flock/you/membership" onBack={onBack}
      title={<span className="block text-balance">{crew ? t("flock.apple.titleCrew", "Join Kya's Crew with Apple") : t("flock.apple.titleFlock", "Join the Flock with Apple")}</span>}>
      {loadFailed && <p role="alert" className="m-0 text-[15px]" style={{ color: K.red }}>{t("flock.store.loadFailed", "We couldn't load the plans from the store. Check your connection and try again.")}</p>}
      {!packages && !loadFailed && <p className="m-0 text-[15px]" style={{ color: SOFT }}>{t("flock.join.loading", "Loading")}</p>}
      {options.length > 0 && (
        <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0" data-testid="apple-plans">
          <legend className="sr-only">{t("flock.apple.choose", "Choose a plan")}</legend>
          {options.map(({ period: p, pkg }) => {
            const on = p === chosen?.period;
            return (
              <label key={p} data-testid={`apple-plan-${p}`} className="flex cursor-pointer items-center gap-4 rounded-[18px] bg-white p-5 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#2d6a4f]"
                style={{ color: INK, boxShadow: `inset 0 0 0 ${on ? 2 : 1}px ${on ? INK : LINE}` }}>
                <input type="radio" name="apple-plan" className="sr-only" checked={on} disabled={busy} onChange={() => onPeriod(p)} />
                <span aria-hidden="true" className="size-6 shrink-0 rounded-full" style={{ border: on ? `7px solid ${INK}` : `1.5px solid ${LINE}` }} />
                <span className="flex min-w-0 flex-col">
                  <span className="text-[16px] font-[700]">{p === "yearly" ? t("flock.billing.yearlyLabel", "Yearly") : t("flock.billing.monthlyLabel", "Monthly")}</span>
                  <span data-testid="apple-price" className="mt-0.5 text-[26px] font-[700] leading-[1.15] tracking-[-0.01em]">{amount(p, pkg)}</span>
                  {p === "yearly" && <span data-testid="apple-note" className="mt-1 text-[14px] leading-[1.4]" style={{ color: SOFT }}>{yearlyNote(pkg)}</span>}
                </span>
              </label>
            );
          })}
        </fieldset>
      )}
      {chosen && terms && (
        <>
          <button type="button" data-testid="apple-buy" disabled={busy} onClick={() => onBuy(chosen.pkg)}
            className="mt-1 min-h-[52px] w-full rounded-full px-4 text-[17px] font-[700]" style={{ background: K.sunflower, color: INK, border: 0, opacity: busy ? 0.6 : 1 }}>
            {terms.kind === "trial"
              ? t("flock.apple.startTrial", "Start my free trial")
              : crew ? t("flock.cards.joinCrew", "Join Kya's Crew") : t("flock.cards.joinFlock", "Join the Flock")}
          </button>
          <p data-testid="apple-terms" className="m-0 px-1 text-[14px] leading-[1.5]" style={{ color: INK }}>{smallPrint}</p>
        </>
      )}
      {notice}
      <div className="flex flex-wrap justify-center gap-x-5 px-1" style={{ color: INK }}>
        <button type="button" data-testid="store-restore" disabled={busy} onClick={onRestore} className={link} style={{ background: "none", border: 0, padding: 0, color: INK }}>{t("flock.store.restore", "Restore purchases")}</button>
        <Link to="/terms" className={link} style={{ color: INK }}>{t("flock.store.terms", "Terms of Use")}</Link>
        <Link to="/privacy" className={link} style={{ color: INK }}>{t("flock.store.privacy", "Privacy Policy")}</Link>
      </div>
    </FlockSubPage>
  );
}
