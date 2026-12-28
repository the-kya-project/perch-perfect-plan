// "Keep my membership" (backlog 1.25): one confirmation, shared by Your
// account, Membership and the app on US App Store iPhones. Plan, date and price
// are read from Stripe when it opens. Wording approved by Brittany, Dec 28, 2026.
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { KyaSheet } from "@/components/kya";
import { goldButton, goldStyle, INK } from "@/components/checkout/CheckoutParts";
import { isCrewPlan, isYearlyPlan, longBillingDay } from "@/lib/billing";
import type { CheckoutVia } from "@/lib/checkout";
import { pickLocale } from "@/lib/i18n/config";
import { money } from "@/lib/joinSettings";
import type { KeepOffer } from "@/lib/keepMembership";
import { getKeepOffer, keepMyMembership } from "@/lib/keepMembership.functions";

type Step = { at: "loading" | "kept" | "over" | "unread" } | { at: "ask" | "failed"; offer: KeepOffer };

export function KeepMembershipSheet({ via, onClose }: {
  via: CheckoutVia;
  /** `changed`: something is different now, so the page underneath should be read again. */
  onClose: (changed: boolean) => void;
}) {
  const { t, i18n } = useTranslation();
  const locale = pickLocale(i18n.language);
  const lookFn = useServerFn(getKeepOffer);
  const keepFn = useServerFn(keepMyMembership);
  const [step, setStep] = useState<Step>({ at: "loading" });
  const [busy, setBusy] = useState(false);
  // Set at once, so a double tap sends one request.
  const sending = useRef(false);

  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void lookFn({ data: { via } }).catch(() => ({ kind: "error" as const })).then((r) =>
      setStep(r.kind === "offer" ? { at: "ask", offer: r.offer } : { at: r.kind === "error" ? "unread" : r.kind }));
  }, [lookFn, via]);

  const keep = async (offer: KeepOffer) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    const r = await keepFn({ data: { via } }).catch(() => ({ ok: false as const, reason: "error" as const }));
    setStep(r.ok ? { at: "kept" } : r.reason === "over" ? { at: "over" } : { at: "failed", offer });
    setBusy(false);
    sending.current = false;
  };
  const close = useCallback(() => { if (!sending.current) onClose(step.at === "kept" || step.at === "over"); }, [onClose, step.at]);

  const offer = "offer" in step ? step.offer : null;
  const date = offer ? longBillingDay(offer.date, locale) : "";
  const price = offer
    ? isYearlyPlan(offer.plan)
      ? t("flock.keep.aYear", "{{price}} a year", { price: money(offer.cents / 100) })
      : t("flock.keep.aMonth", "{{price}} a month", { price: money(offer.cents / 100) })
    : "";
  const title = !offer
    ? t("flock.account.keep", "Keep my membership")
    : offer.plan === "founding" ? t("flock.keep.titleFounding", "Keep your founding membership?")
    : isCrewPlan(offer.plan) ? t("flock.keep.titleCrew", "Keep Kya's Crew?")
    : t("flock.keep.titleFlock", "Keep the Flock?");
  const line = !offer ? ""
    : !offer.trial ? t("flock.keep.paying", "Your membership will continue at {{price}}. Your next payment is on {{date}}, and nothing is due today.", { price, date })
    : offer.hasCard ? t("flock.keep.trialCard", "Your free trial still ends {{date}}, and nothing is due today. After that, it's {{price}}.", { price, date })
    : t("flock.keep.trialNoCard", "Your free trial still ends {{date}}, and nothing is due today. To continue after that at {{price}}, add a card before your trial ends. Without one, your membership will pause.", { price, date });
  const said = "m-0 text-[16px] leading-[1.5]";
  const quiet = "min-h-[48px] w-full text-[16px] font-[600] underline underline-offset-4 disabled:opacity-60";

  return (
    <KyaSheet onClose={close} closeLabel={t("flock.region.close", "Close")}
      title={<h2 className="m-0 text-[22px] font-[700] leading-[1.2]" style={{ color: INK, fontFamily: "inherit" }}>{title}</h2>}>
      <div data-testid="keep-sheet" data-step={step.at} aria-busy={busy} className="flex flex-col gap-4" style={{ color: INK }}>
        {step.at === "loading" && <p role="status" className={said}>{t("flock.join.loading", "Loading")}</p>}
        {offer && (
          <>
            <p data-testid="keep-line" className={said}>{line}</p>
            {offer.discounted && <p data-testid="keep-discount" className={said}>{t("flock.keep.discount", "Any discount you have still applies.")}</p>}
            {step.at === "failed" && (
              <p role="alert" data-testid="keep-failed" className="m-0 rounded-xl px-4 py-3 text-[15px] leading-[1.45]" style={{ background: "#fbeceb", color: "#7d1a14" }}>
                {t("flock.keep.failed", "We couldn't do that just now. Your membership still ends on {{date}}, and nothing was charged. Try again in a moment.", { date })}
              </p>
            )}
            <div className="flex flex-col gap-1">
              <button type="button" data-testid="keep-confirm" disabled={busy} onClick={() => void keep(offer)} className={goldButton} style={goldStyle}>{t("flock.account.keep", "Keep my membership")}</button>
              <button type="button" data-testid="keep-not-now" disabled={busy} onClick={close} className={quiet} style={{ background: "none", border: 0, color: INK }}>{t("flock.keep.notNow", "Not now")}</button>
            </div>
          </>
        )}
        {(step.at === "kept" || step.at === "over" || step.at === "unread") && (
          <>
            <p role="status" data-testid={`keep-${step.at}`} className={said}>
              {step.at === "kept" ? t("flock.keep.kept", "You're all set. Your membership will continue.")
                : step.at === "over" ? t("flock.keep.over", "Your membership has ended, so it can't be kept. You can join again any time.")
                : t("flock.account.failedLine", "Nothing has changed. Check your connection and try again.")}
            </p>
            <button type="button" data-testid="keep-close" onClick={close} className={goldButton} style={goldStyle}>{t("flock.region.close", "Close")}</button>
          </>
        )}
      </div>
    </KyaSheet>
  );
}
