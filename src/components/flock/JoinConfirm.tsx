// The confirmation before anyone joins on the website (backlog 1.25): the real
// membership, trial length, end date and price, worked out by the same rules
// that then start it (joinOffer, src/lib/billingStart.ts). Nothing exists until
// the button here is tapped. Wording approved by Brittany, Dec 28, 2026.
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { KyaSheet } from "@/components/kya";
import { goldButton, goldStyle, INK } from "@/components/checkout/CheckoutParts";
import { getJoinOffer, startMembershipTrial } from "@/lib/billing.functions";
import { isCrewPlan, isYearlyPlan, longBillingDay, type CheckoutChoice } from "@/lib/billing";
import type { JoinOffer } from "@/lib/billingStart";
import { pickLocale } from "@/lib/i18n/config";
import { money } from "@/lib/joinSettings";
import { useBetaReason } from "@/components/flock/BetaCode";

type Step = { at: "loading" | "unread" | "closed" } | { at: "ask" | "changed" | "failed"; offer: JoinOffer };

/** `inline`: on the page itself, for someone with a beta code or a gift. They
 *  have no plan to choose, so there's no step before this one. */
export function JoinConfirm({ choice, promo, inline, onClose, onJoined, onStale }: {
  choice: CheckoutChoice;
  promo?: string;
  inline?: "beta" | "gift";
  onClose: () => void;
  /** The membership has started, or one already had. */
  onJoined: () => void;
  /** Something about them is different now (a code waiting, a trial already used): read the page again. */
  onStale: () => void;
}) {
  const { t, i18n } = useTranslation();
  const locale = pickLocale(i18n.language);
  const offerFn = useServerFn(getJoinOffer);
  const startFn = useServerFn(startMembershipTrial);
  const [step, setStep] = useState<Step>({ at: "loading" });
  const [busy, setBusy] = useState(false);
  // Set at once, so a double tap sends one request.
  const sending = useRef(false);

  const settle = useCallback((reason: string): Step | null => {
    if (reason === "on_file" || reason === "store_member") { onJoined(); return null; }
    if (reason === "trial_used" || reason === "rescue_pending" || reason === "removed") { onStale(); return null; }
    return { at: reason === "off" ? "closed" : "unread" };
  }, [onJoined, onStale]);

  const read = useCallback(async (at: "ask" | "changed") => {
    const r = await offerFn({ data: { choice, promo } }).catch(() => ({ ok: false as const, reason: "error" as const }));
    // Their code stopped working, or their gift was refunded, while they read:
    // the page itself goes back to the regular ways in, which say why.
    if (r.ok && ((inline === "beta" && !r.offer.beta?.applied) || (inline === "gift" && !r.offer.gift))) { onStale(); return; }
    const next = r.ok ? { at, offer: r.offer } : settle(r.reason);
    if (next) setStep(next);
  }, [choice, inline, offerFn, onStale, promo, settle]);

  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void read("ask");
  }, [read]);

  const start = async (offer: JoinOffer) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    const r = await startFn({ data: { choice, promo: offer.promo === "applied" ? promo : undefined, shown: { plan: offer.plan, trialEnd: offer.trialEnd } } })
      .catch(() => ({ ok: false as const, reason: "error" as const }));
    // Stays busy: the page underneath is moving on.
    if (r.ok) { onJoined(); return; }
    if (r.reason === "changed") await read("changed");
    else if (r.reason === "error" || r.reason === "unavailable" || r.reason === "bad_promo") setStep({ at: "failed", offer });
    else { const next = settle(r.reason); if (next) setStep(next); }
    setBusy(false);
    sending.current = false;
  };
  const close = useCallback(() => { if (!sending.current) onClose(); }, [onClose]);

  const offer = "offer" in step ? step.offer : null;
  const date = offer ? longBillingDay(offer.trialEnd, locale) : "";
  const price = offer
    ? isYearlyPlan(offer.plan)
      ? t("flock.keep.aYear", "{{price}} a year", { price: money(offer.cents / 100) })
      : t("flock.keep.aMonth", "{{price}} a month", { price: money(offer.cents / 100) })
    : "";
  const length = !offer || offer.length.kind === "until" ? null
    : offer.length.kind === "months"
      ? t("flock.confirm.months", "{{count}} months free", { count: offer.length.count, defaultValue_one: "{{count}} month free" })
      : t("flock.confirm.days", "{{count}} days free", { count: offer.length.count, defaultValue_one: "{{count}} day free" });
  const name = !offer ? ""
    : offer.plan === "founding" ? t("flock.confirm.planFounding", "Founding member, monthly")
    : isCrewPlan(offer.plan)
      ? isYearlyPlan(offer.plan) ? t("flock.confirm.planCrewYearly", "Kya's Crew, yearly") : t("flock.confirm.planCrewMonthly", "Kya's Crew, monthly")
      : isYearlyPlan(offer.plan) ? t("flock.confirm.planFlockYearly", "The Flock, yearly") : t("flock.confirm.planFlockMonthly", "The Flock, monthly");
  // What the adoption adds, and to what. Someone who's had their trial gets the months alone.
  const extra = offer?.rescue ?? null;
  const adoption = !extra ? null : t("flock.confirm.adoptionMonths", "{{count}} months", { count: extra.months, defaultValue_one: "{{count}} month" });
  const regular = extra?.regular ?? null;
  const trial = !regular || regular.kind === "until" ? null
    : regular.kind === "months" ? t("flock.confirm.adoptionMonths", "{{count}} months", { count: regular.count, defaultValue_one: "{{count}} month" })
    : t("flock.confirm.trialDays", "{{count}} days", { count: regular.count, defaultValue_one: "{{count}} day" });
  const added = !extra ? null
    : !regular ? t("flock.confirm.rescueOnly", "This is {{adoption}} for your rescue adoption.", { adoption })
    : regular.kind === "until" ? t("flock.confirm.rescueUntil", "This is your free trial, with {{adoption}} added for your rescue adoption.", { adoption })
    : t("flock.confirm.rescueAdded", "This is your free trial of {{trial}}, with {{adoption}} added for your rescue adoption.", { adoption, trial });
  const betaReason = useBetaReason();
  const beta = offer?.beta ?? null;
  const freeYear = !!beta?.applied && beta.months === 12 && !extra && offer?.plan !== "founding";
  const title = offer?.plan === "founding" ? t("flock.confirm.titleFounding", "Start your founding membership?")
    : extra && !regular ? t("flock.confirm.titleRescue", "Start your free months?")
    : freeYear ? t("flock.confirm.titleBeta", "Start your free year?")
    : t("flock.confirm.title", "Start your free trial?");
  const said = "m-0 text-[16px] leading-[1.5]";

  const body = (
      <div data-testid="join-confirm" data-step={step.at} aria-busy={busy} className="flex flex-col gap-4" style={{ color: INK }}>
        {step.at === "loading" && <p role="status" className={said}>{t("flock.join.loading", "Loading")}</p>}
        {offer && (
          <>
            {step.at === "changed" && <p role="status" data-testid="join-changed" className={said}>{t("flock.confirm.changed", "Your trial dates have changed since you opened this. Here's what you'd get now.")}</p>}
            <p data-testid="join-confirm-plan" className="m-0 text-[16px] font-[700] leading-[1.4]">{freeYear || inline === "gift" ? t("flock.cards.flock", "The Flock") : name}{length && ` · ${length}`}</p>
            {beta && !beta.applied && <p role="status" data-testid="join-confirm-beta" className={said}>{betaReason(beta.why)} {t("flock.confirm.betaLost", "This is the free trial you'd get without it.")}</p>}
            {added && <p data-testid="join-confirm-rescue" className={said}>{added}</p>}
            <p data-testid="join-confirm-line" className={said}>
              {offer.gift
                ? t("flock.confirm.lineGift", "Your free trial runs until {{date}}, and nothing is due today. Your gift starts that day and runs until {{giftEnd}}. To stay after that, it's {{price}}, and you can add a card any time before then. Without one, your membership pauses and you aren't charged.", { date, giftEnd: longBillingDay(offer.gift.end, locale), price })
                : freeYear
                ? t("flock.confirm.lineBeta", "Your first year is free, until {{date}}. You don't need a card, and we'll email you before the year is up. To stay after that, it's {{price}}, and you can add a card any time before then. Without one, your membership pauses and you aren't charged.", { date, price })
                : isCrewPlan(offer.plan)
                ? t("flock.confirm.lineCrew", "Kya's Crew is free until {{date}}, and nothing is due today. To continue after that at {{price}}, add a card before your trial ends. Without one, your membership will pause.", { date, price })
                : t("flock.confirm.line", "The Flock is free until {{date}}, and nothing is due today. To continue after that at {{price}}, add a card before your trial ends. Without one, your membership will pause.", { date, price })}
            </p>
            {offer.promo === "applied" && <p data-testid="join-confirm-promo" className={said}>{t("flock.confirm.promo", "Your code {{code}} comes off that price.", { code: promo })}</p>}
            {offer.promo === "bad" && <p data-testid="join-confirm-promo" className={said}>{t("flock.confirm.promoBad", "The code {{code}} isn't working, so it won't be used.", { code: promo })}</p>}
            {step.at === "failed" && (
              <p role="alert" data-testid="join-confirm-failed" className="m-0 rounded-xl px-4 py-3 text-[15px] leading-[1.45]" style={{ background: "#fbeceb", color: "#7d1a14" }}>
                {t("flock.confirm.failed", "We couldn't start your membership just now, and nothing was charged. Try again in a moment.")}
              </p>
            )}
            <div className="flex flex-col gap-1">
              <button type="button" data-testid="join-confirm-start" disabled={busy} onClick={() => void start(offer)} className={goldButton} style={goldStyle}>
                {offer.plan === "founding" ? t("flock.billing.startFounderTrial", "Start my founding membership")
                  : extra && !regular ? t("flock.rescue.start", "Start my free membership")
                  : freeYear ? t("flock.confirm.startBeta", "Start my free year")
                  : t("flock.billing.startTrial", "Start my free trial")}
              </button>
              {inline ? (
                <div className="flex flex-wrap justify-center gap-x-5">
                  <Link to="/terms" className="inline-flex min-h-[44px] items-center text-[14px] underline underline-offset-4" style={{ color: INK }}>{t("flock.store.terms", "Terms of Use")}</Link>
                  <Link to="/privacy" className="inline-flex min-h-[44px] items-center text-[14px] underline underline-offset-4" style={{ color: INK }}>{t("flock.store.privacy", "Privacy Policy")}</Link>
                </div>
              )
                : <button type="button" data-testid="join-confirm-not-now" disabled={busy} onClick={close} className="min-h-[48px] w-full text-[16px] font-[600] underline underline-offset-4 disabled:opacity-60" style={{ background: "none", border: 0, color: INK }}>{t("flock.keep.notNow", "Not now")}</button>}
            </div>
          </>
        )}
        {(step.at === "unread" || step.at === "closed") && (
          <>
            <p role="alert" data-testid={`join-confirm-${step.at}`} className={said}>
              {step.at === "closed" ? t("flock.join.notOpen", "The Flock isn't open to new members yet.")
                : t("flock.confirm.unread", "We couldn't load this just now. Nothing has started. Check your connection and try again.")}
            </p>
            {!inline ? <button type="button" onClick={close} className={goldButton} style={goldStyle}>{t("flock.region.close", "Close")}</button>
              : step.at === "unread" && <button type="button" onClick={() => void read("ask")} className={goldButton} style={goldStyle}>{t("root.tryAgain", "Try again")}</button>}
          </>
        )}
      </div>
  );
  if (inline) return body;

  return (
    <KyaSheet onClose={close} closeLabel={t("flock.region.close", "Close")}
      title={<h2 className="m-0 text-[22px] font-[700] leading-[1.2]" style={{ color: INK, fontFamily: "inherit" }}>{title}</h2>}>
      {body}
    </KyaSheet>
  );
}
