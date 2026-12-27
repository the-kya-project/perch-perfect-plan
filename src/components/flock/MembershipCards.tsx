// The two membership cards in the iPhone app (backlog 1.25, screen 1): the
// Flock and Kya's Crew, side by side to swipe between. What they show is
// decided by joinCards (src/lib/joinCards.ts): anything about Safari, paying by
// card or our website is drawn only when `view.website` is true, which is a US
// App Store iPhone and nobody else.
//
// The wording is Brittany's (Dec 27, 2026); lines marked "draft" are new. The
// giving shares are drafts too, and come from JOIN_GIVING_PCT.
import { useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { FlockSubPage } from "@/components/flock/FlockSubPage";
import { K } from "@/components/kya";
import { billingDay } from "@/lib/billing";
import { pickLocale } from "@/lib/i18n/config";
import { JOIN_GIVING_PCT, type Membership, type TrialOffer } from "@/lib/joinSettings";
import type { JoinCard, JoinCardsView } from "@/lib/joinCards";

const INK = "#1a1a1a";
const SOFT = "#55555a";
const LINE = "#e4e4e4";

const PHOTOS: Record<Membership, { src: string; width: number; height: number }> = {
  flock: { src: "/membership/flock-macaws.jpg", width: 1080, height: 810 },
  crew: { src: "/membership/kya.jpg", width: 608, height: 456 },
};

/** "6 months" or "14 days". */
function trialLength(t: TFunction, trial: Exclude<TrialOffer, { kind: "until" }>): string {
  return trial.kind === "months"
    ? t("flock.cards.months", "{{count}} months", { count: trial.count, defaultValue_one: "{{count}} month" })
    : t("flock.cards.days", "{{count}} days", { count: trial.count, defaultValue_one: "{{count}} day" });
}

function CardFace({ card, view, busy, onJoin, onApple }: { card: JoinCard; view: JoinCardsView; busy: boolean; onJoin: () => void; onApple: () => void }) {
  const { t, i18n } = useTranslation();
  const crew = card.membership === "crew";
  const photo = PHOTOS[card.membership];
  const length = card.trial.kind === "until" ? null : trialLength(t, card.trial);
  const date = card.trial.kind === "until" ? billingDay(card.trial.date, pickLocale(i18n.language)) : null;
  const monthlyFirst = card.lead === "monthly";
  const big = monthlyFirst
    ? t("flock.cards.aMonth", "{{price}} a month", { price: card.perMonth })
    : t("flock.cards.aYear", "{{price}} a year", { price: card.yearly });
  const under = monthlyFirst
    ? (length
      ? t("flock.cards.yearlyAfter", "{{price}} billed yearly after {{length}} free", { price: card.yearly, length })
      : t("flock.cards.yearlyFrom", "{{price}} billed yearly from {{date}}, free until then", { price: card.yearly, date }))
    : (length
      ? t("flock.cards.monthAfter", "{{price}} a month, billed yearly after {{length}} free", { price: card.perMonth, length })
      : t("flock.cards.monthFrom", "{{price}} a month, billed yearly from {{date}}, free until then", { price: card.perMonth, date }));
  const giving = JOIN_GIVING_PCT[card.membership];
  const pill = "min-h-[52px] w-full rounded-full px-4 text-[17px] font-[700]";
  return (
    <article data-testid={`join-card-${card.membership}`} aria-labelledby={`join-card-${card.membership}-name`}
      className="flex w-[84%] max-w-[340px] shrink-0 snap-center flex-col overflow-hidden rounded-[22px] bg-white" style={{ color: INK, border: `1px solid ${LINE}` }}>
      <img src={photo.src} width={photo.width} height={photo.height} decoding="async"
        alt={crew ? t("flock.cards.crewPhoto", "Kya, a blue-and-gold macaw, at home") : t("flock.cards.flockPhoto", "A scarlet macaw and a blue-and-gold macaw nestled together")}
        className="block aspect-[4/3] w-full object-cover" />
      <div className="flex grow flex-col px-5 pb-4 pt-4">
        <h2 id={`join-card-${card.membership}-name`} className="m-0 text-[20px] font-[700] leading-[1.2]">
          {crew ? t("flock.billing.crewTitle", "Kya's Crew") : t("flock.cards.flock", "The Flock")}
        </h2>
        <p data-testid="join-lead-price" className="m-0 mt-2 text-[30px] font-[700] leading-[1.1] tracking-[-0.01em]">{big}</p>
        <p data-testid="join-under-price" className="m-0 mt-1.5 text-balance text-[16px] font-[500] leading-[1.4]">{under}</p>
        <p className="m-0 mb-4 mt-3 text-[15px] leading-[1.5]" style={{ color: SOFT }}>
          {crew
            ? t("flock.cards.crewBody", "You get everything in the Flock, and more of your membership helps parrots. {{pct}}% goes to parrot rescue and conservation partners.", { pct: giving })
            : t("flock.cards.flockBody", "Join your local chapter, teach your bird something new, explore the full Library, and vote on where donations go. {{pct}}% goes to parrot rescue and conservation partners.", { pct: giving })}
        </p>
        <div className="mt-auto flex flex-col gap-2">
          <button type="button" data-testid="join-button" disabled={busy} onClick={onJoin} className={pill} style={{ background: K.sunflower, color: INK, border: 0 }}>
            {crew ? t("flock.cards.joinCrew", "Join Kya's Crew") : t("flock.cards.joinFlock", "Join the Flock")}
          </button>
          {view.appleOption === "large" && (
            <button type="button" data-testid="join-apple" disabled={busy} onClick={onApple} className={pill} style={{ background: "#fff", color: INK, border: `1.5px solid ${INK}` }}>
              {t("flock.cards.joinApple", "Join with Apple")}
            </button>
          )}
          {view.appleOption === "small" && (
            <button type="button" data-testid="join-apple" disabled={busy} onClick={onApple} className="min-h-[44px] text-[15px] underline underline-offset-4" style={{ background: "none", color: INK, border: 0 }}>
              {t("flock.cards.orJoinApple", "Or join with Apple")}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function MembershipCards({ view, busy, notice, onJoin, onApple, onRestore }: {
  view: JoinCardsView;
  busy: boolean;
  notice: ReactNode;
  onJoin: (membership: Membership) => void;
  onApple: (membership: Membership) => void;
  onRestore: () => void;
}) {
  const { t, i18n } = useTranslation();
  const scroller = useRef<HTMLDivElement>(null);
  // The small print is about the card in view: trials can differ.
  const [active, setActive] = useState(0);
  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const end = el.scrollWidth - el.clientWidth;
    setActive(end > 0 && el.scrollLeft > end / 2 ? view.cards.length - 1 : 0);
  };
  const { trial } = view.cards[active] ?? view.cards[0];
  const terms = trial.kind === "until"
    ? t("flock.cards.termsUntil", "You pay nothing today. On {{date}}, your membership renews at the price shown, and it keeps renewing until you cancel. You can also choose to pay monthly on the next page.", { date: billingDay(trial.date, pickLocale(i18n.language)) })
    : t("flock.cards.terms", "You pay nothing today. After {{length}}, your membership renews at the price shown until you cancel. You can also choose to pay monthly on the next page.", { length: trialLength(t, trial) });
  const link = "inline-flex min-h-[44px] items-center text-[14px] underline underline-offset-4";
  return (
    <FlockSubPage title={<span className="block text-balance">{t("flock.cards.title", "Find your place in the flock")}</span>} fallback="/flock/you">
      <div ref={scroller} onScroll={onScroll} data-testid="join-cards" role="group" aria-label={t("flock.cards.memberships", "Memberships")}
        className="-mx-4 flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {view.cards.map((card) => (
          <CardFace key={card.membership} card={card} view={view} busy={busy} onJoin={() => onJoin(card.membership)} onApple={() => onApple(card.membership)} />
        ))}
      </div>
      {notice}
      <div className="flex flex-col gap-2 px-1 text-[14px] leading-[1.5]" style={{ color: INK }}>
        <p data-testid="join-terms" className="m-0">{terms}</p>
        <p data-testid="join-how" className="m-0">{view.website
          ? t("flock.cards.howWebsite", "Join opens our secure checkout in Safari, and you can cancel in Manage your account. If you join with Apple, cancel in iPhone Settings.")
          : t("flock.cards.howApple", "Apple handles your payment, and you can cancel in iPhone Settings.")}</p>
      </div>
      <div className="flex flex-wrap gap-x-5 px-1" style={{ color: INK }}>
        <button type="button" data-testid="store-restore" disabled={busy} onClick={onRestore} className={link} style={{ background: "none", border: 0, padding: 0, color: INK }}>{t("flock.store.restore", "Restore purchases")}</button>
        <Link to="/terms" className={link} style={{ color: INK }}>{t("flock.store.terms", "Terms of Use")}</Link>
        <Link to="/privacy" className={link} style={{ color: INK }}>{t("flock.store.privacy", "Privacy Policy")}</Link>
      </div>
    </FlockSubPage>
  );
}
