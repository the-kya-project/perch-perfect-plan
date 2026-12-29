// The two membership cards (backlog 1.25, screen 1): the Flock and Kya's Crew.
// In the iPhone app, and on a phone's browser, they're side by side to swipe
// between; in a browser with room, both show at once and nothing is about
// Apple (onApple and onRestore left out). What they show is
// decided by joinCards (src/lib/joinCards.ts). Nothing here mentions Safari,
// paying by card or our website, in any country.
//
// A card opens on the yearly plan, with a "Pay yearly" switch to turn off
// (Brittany, Dec 29, 2026). It mentions a free trial only to someone who gets
// one. When it ends, renewal and how to cancel come next (JoinConfirm.tsx,
// AppleJoin.tsx), for the choice made here. The giving shares are drafts
// (JOIN_GIVING_PCT).
import { useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { FlockSubPage } from "@/components/flock/FlockSubPage";
import { K } from "@/components/kya";
import { CARD_PHOTOS, JOIN_GIVING_PCT, type Membership, type Period } from "@/lib/joinSettings";
import type { JoinCard, JoinCardsView } from "@/lib/joinCards";

const INK = "#1a1a1a";
const SOFT = "#55555a";
const LINE = "#e4e4e4";

function CardFace({ card, view, busy, wide, start, onJoin, onApple }: { wide: string; start?: Period; card: JoinCard; view: JoinCardsView; busy: boolean; onJoin: (period: Period) => void; onApple: (period: Period) => void }) {
  const { t } = useTranslation();
  const crew = card.membership === "crew";
  const photo = CARD_PHOTOS[card.membership];
  const [yearly, setYearly] = useState(start !== "monthly");
  const period: Period = yearly ? "yearly" : "monthly";
  const shown = yearly ? card.yearly : { price: card.monthly, per: "month" as const };
  // The yearly total goes here only when the big price is per month.
  const total = yearly && shown.per === "month" ? card.yearlyTotal : null;
  const billed = card.trial[period]
    ? total ? t("flock.cards.billedTotalTrial", "{{price}} billed yearly after your trial", { price: total })
      : yearly ? t("flock.cards.billedYearlyTrial", "Billed yearly after your trial") : t("flock.cards.billedMonthlyTrial", "Billed monthly after your trial")
    : total ? t("flock.cards.billedTotal", "{{price}} billed yearly", { price: total })
      : yearly ? t("flock.cards.billedYearly", "Billed yearly") : t("flock.cards.billedMonthly", "Billed monthly");
  const giving = JOIN_GIVING_PCT[card.membership];
  const pill = "min-h-[52px] w-full rounded-full px-4 text-[17px] font-[700]";
  return (
    <article data-testid={`join-card-${card.membership}`} aria-labelledby={`join-card-${card.membership}-name`}
      className={`flex w-[84%] max-w-[340px] shrink-0 snap-center flex-col overflow-hidden rounded-[22px] bg-white ${wide}`} style={{ color: INK, border: `1px solid ${LINE}` }}>
      {/* Shorter in the app, so both ways to join show before any scrolling. */}
      <img src={photo.src} width={photo.width} height={photo.height} decoding="async"
        alt={crew ? t("flock.cards.crewPhoto", "Kya, a blue-and-gold macaw, at home") : t("flock.cards.flockPhoto", "A scarlet macaw and a blue-and-gold macaw nestled together")}
        className={`block w-full object-cover ${wide ? "aspect-[3/2] object-top" : "aspect-[21/10] object-[50%_25%]"}`} />
      <div className="flex grow flex-col px-5 pb-4 pt-4">
        <h2 id={`join-card-${card.membership}-name`} className="m-0 text-[20px] font-[700] leading-[1.2]">
          {crew ? t("flock.billing.crewTitle", "Kya's Crew") : t("flock.cards.flock", "The Flock")}
        </h2>
        {card.trial[period] && <p data-testid="join-trial" className="m-0 mt-1.5 text-[15px] font-[600]" style={{ color: K.moss }}>{t("flock.cards.trial", "Starts with a free trial")}</p>}
        <p data-testid="join-price" aria-live="polite" className="m-0 mt-2 text-[30px] font-[700] leading-[1.1] tracking-[-0.01em]">
          {shown.price}{" "}
          <span className="text-[16px] font-[500] tracking-normal">{shown.per === "month" ? t("flock.cards.aMonth", "a month") : t("flock.cards.aYear", "a year")}</span>
        </p>
        <p data-testid="join-billed" className="m-0 mt-1 text-[14px] leading-[1.4]" style={{ color: SOFT }}>{billed}</p>
        <button type="button" role="switch" aria-checked={yearly} data-testid="join-yearly" onClick={() => setYearly(!yearly)}
          className="mt-1 flex min-h-[44px] items-center gap-2.5 text-left text-[15px]" style={{ background: "none", border: 0, padding: 0, color: SOFT }}>
          <span aria-hidden="true" className="relative h-[28px] w-[48px] shrink-0 rounded-full transition-colors" style={{ background: yearly ? INK : "#8a8f8a" }}>
            <span className="absolute left-[3px] top-[3px] size-[22px] rounded-full bg-white transition-transform" style={{ transform: yearly ? "translateX(20px)" : "none" }} />
          </span>
          {card.monthsFree
            ? t("flock.cards.payYearlyFree", "Pay yearly ({{count}} months free)", { count: card.monthsFree, defaultValue_one: "Pay yearly ({{count}} month free)" })
            : t("flock.cards.payYearly", "Pay yearly")}
        </button>
        <p className="m-0 mb-4 mt-1.5 text-[15px] leading-[1.5]" style={{ color: SOFT }}>
          {crew
            ? t("flock.cards.crewBody", "You get everything in the Flock, and more of your membership helps parrots. {{pct}}% goes to parrot rescue and conservation partners.", { pct: giving })
            : t("flock.cards.flockBody", "Join your local chapter, teach your bird something new, explore the full Library, and vote on where donations go. {{pct}}% goes to parrot rescue and conservation partners.", { pct: giving })}
        </p>
        <div className="mt-auto flex flex-col gap-2">
          <button type="button" data-testid="join-button" disabled={busy} onClick={() => onJoin(period)} className={pill} style={{ background: K.sunflower, color: INK, border: 0 }}>
            {crew ? t("flock.cards.joinCrew", "Join Kya's Crew") : t("flock.cards.joinFlock", "Join the Flock")}
          </button>
          {view.appleOption === "large" && (
            <button type="button" data-testid="join-apple" disabled={busy} onClick={() => onApple(period)} className={pill} style={{ background: "#fff", color: INK, border: `1.5px solid ${INK}` }}>
              {t("flock.cards.joinApple", "Join with Apple")}
            </button>
          )}
          {view.appleOption === "small" && (
            <button type="button" data-testid="join-apple" disabled={busy} onClick={() => onApple(period)} className="min-h-[44px] text-[15px] underline underline-offset-4" style={{ background: "none", color: INK, border: 0 }}>
              {t("flock.cards.orJoinApple", "Or join with Apple")}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function MembershipCards({ view, busy, notice, start, onBack, onJoin, onApple, onRestore }: {
  view: JoinCardsView;
  busy: boolean;
  notice?: ReactNode;
  /** The plan a link asked for; the cards open on yearly otherwise. */
  start?: Period;
  onBack?: () => void;
  onJoin: (membership: Membership, period: Period) => void;
  onApple?: (membership: Membership, period: Period) => void;
  onRestore?: () => void;
}) {
  const { t } = useTranslation();
  const web = !onRestore;
  const scroller = useRef<HTMLDivElement>(null);
  // Which dot is filled.
  const [active, setActive] = useState(0);
  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const end = el.scrollWidth - el.clientWidth;
    setActive(end > 0 && el.scrollLeft > end / 2 ? view.cards.length - 1 : 0);
  };
  const link = "inline-flex min-h-[44px] items-center text-[14px] underline underline-offset-4";
  return (
    <FlockSubPage title={<span className="block text-balance">{t("flock.cards.title", "Find your place in the flock")}</span>} fallback="/flock/you" onBack={onBack}>
      <div ref={scroller} onScroll={onScroll} data-testid="join-cards" role="group" aria-label={t("flock.cards.memberships", "Memberships")}
        className={`-mx-4 flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${web ? "md:mx-0 md:justify-center md:gap-5 md:overflow-visible md:px-0" : ""}`}>
        {view.cards.map((card) => (
          <CardFace key={card.membership} card={card} view={view} busy={busy} start={start} wide={web ? "md:w-0 md:max-w-[400px] md:shrink md:grow" : ""} onJoin={(p) => onJoin(card.membership, p)} onApple={(p) => onApple?.(card.membership, p)} />
        ))}
      </div>
      {view.cards.length > 1 && (
        <div data-testid="join-dots" aria-hidden="true" className={`flex justify-center gap-2 ${web ? "md:hidden" : ""}`}>
          {view.cards.map((card, i) => <span key={card.membership} className="size-2 rounded-full" style={{ background: i === active ? INK : "#b9beb9" }} />)}
        </div>
      )}
      {notice}
      <div className="flex flex-wrap justify-center gap-x-5 px-1" style={{ color: INK }}>
        {onRestore && <button type="button" data-testid="store-restore" disabled={busy} onClick={onRestore} className={link} style={{ background: "none", border: 0, padding: 0, color: INK }}>{t("flock.store.restore", "Restore purchases")}</button>}
        <Link to="/terms" className={link} style={{ color: INK }}>{t("flock.store.terms", "Terms of Use")}</Link>
        <Link to="/privacy" className={link} style={{ color: INK }}>{t("flock.store.privacy", "Privacy Policy")}</Link>
      </div>
    </FlockSubPage>
  );
}
