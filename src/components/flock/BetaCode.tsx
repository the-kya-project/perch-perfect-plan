// "Have an invite code?" on the website: under the membership cards, on the
// chapter step, and on Membership during a free trial. Draft wording
// (docs/REVIEW_QUEUE.md). Never in the apps.
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight, Ticket } from "lucide-react";
import { useTranslation } from "react-i18next";
import { K, KyaField, KyaHeading, KyaPrimaryButton, KyaSheet } from "@/components/kya";
import { longBillingDay, type BillingState } from "@/lib/billing";
import type { BetaReason } from "@/lib/flockBeta";
import { submitBetaCode, type BetaCodeResult } from "@/lib/flockBeta.functions";
import { pickLocale } from "@/lib/i18n/config";
import type { TrialOffer } from "@/lib/joinSettings";
import { isNativeApp } from "@/lib/nativeApp";

type Beta = Extract<BillingState, { enabled: true }>["beta"];

/** Why a code can't be used, and the free trial they can still have. */
export function useBetaReason() {
  const { t, i18n } = useTranslation();
  const trial = (o: TrialOffer | null | undefined) => !o ? null
    : o.kind === "until" ? t("flock.beta.stillUntil", "You can still join with a free trial until {{date}}. You don't need a card.", { date: longBillingDay(o.date, pickLocale(i18n.language)) })
    : o.kind === "months" ? t("flock.beta.stillMonths", "You can still join with {{count}} months free. You don't need a card.", { count: o.count, defaultValue_one: "You can still join with {{count}} month free. You don't need a card." })
    : t("flock.beta.stillDays", "You can still join with {{count}} days free. You don't need a card.", { count: o.count, defaultValue_one: "You can still join with {{count}} day free. You don't need a card." });
  return (reason: BetaReason, regular?: TrialOffer | null): string => {
    const why = reason === "full" ? t("flock.beta.full", "Every spot for this invite has been taken.")
      : reason === "ended" ? t("flock.beta.ended", "This invite has ended.")
      : reason === "paused" ? t("flock.beta.paused", "This invite isn't open right now.")
      : reason === "invalid" ? t("flock.beta.invalid", "We couldn't find that code. Check the spelling and try again.")
      : reason === "already_used" ? t("flock.beta.alreadyUsed", "You've already used an invite code on this account.")
      : reason === "rate_limited" ? t("flock.beta.tooMany", "That's a lot of tries. Wait an hour, then try again.")
      : reason === "member" ? t("flock.beta.member", "Invite codes are for people who are new to the Flock, so this one can't be added to your account.")
      : reason === "crew" ? t("flock.beta.crew", "This invite is for the Flock membership, so it can't be added to Kya's Crew.")
      : reason === "ending" ? t("flock.beta.ending", "Your membership is set to end. Choose to keep it first, then add your code.")
      : reason === "closed" || reason === "removed" || reason === "email_blocked" ? t("flock.join.notOpen", "The Flock isn't open to new members yet.")
      : t("flock.beta.error", "We couldn't check that just now. Check your connection and try again.");
    return [why, trial(regular)].filter(Boolean).join(" ");
  };
}

/** The card. `beta` is what we already know about a code of theirs. */
export function BetaCodeCard({ beta, regular, onSaved }: { beta: Beta; regular?: TrialOffer | null; onSaved?: () => void }) {
  const { t } = useTranslation();
  const reason = useBetaReason();
  const [open, setOpen] = useState(false);
  const [web, setWeb] = useState(false);
  useEffect(() => setWeb(!isNativeApp()), []);
  if (!web || (beta && "used" in beta)) return null;
  const saved = !!beta && "months" in beta;
  const line = saved ? t("flock.beta.savedLine", "Your first year in the Flock is free, from the day you join.")
    : beta && "problem" in beta ? reason(beta.problem, regular)
    : t("flock.beta.about", "It makes your first year in the Flock free.");
  const face = (
    <>
      <Ticket className="size-5 shrink-0" aria-hidden="true" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-[15.5px] font-[700] leading-[1.25]">{saved ? t("flock.beta.saved", "Your invite is saved") : t("flock.beta.have", "Have an invite code?")}</span>
        <span className="text-[13.5px] leading-[1.45]" style={{ color: K.ink }}>{line}</span>
      </span>
    </>
  );
  const box = "flex min-h-[44px] w-full items-center gap-3 rounded-[18px] px-4 py-3.5 text-left";
  const look = { background: K.lime, color: K.forest, border: 0 };
  return (
    <>
      {saved ? <div data-testid="beta-saved" className={box} style={look}>{face}</div>
        : <button type="button" data-testid="beta-open" onClick={() => setOpen(true)} className={box} style={look}>{face}<ChevronRight className="size-5 shrink-0" aria-hidden="true" /></button>}
      {open && <BetaCodeSheet onClose={() => setOpen(false)} onSaved={onSaved} />}
    </>
  );
}

function BetaCodeSheet({ onClose, onSaved }: { onClose: () => void; onSaved?: () => void }) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const reason = useBetaReason();
  const submit = useServerFn(submitBetaCode);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<BetaCodeResult | null>(null);
  const send = async () => {
    if (busy || !code.trim()) return;
    setBusy(true);
    const r = await submit({ data: { code: code.trim() } }).catch((): BetaCodeResult => ({ ok: false, reason: "error", regular: null }));
    if (r.ok) await qc.invalidateQueries({ queryKey: ["flock"] });
    setBusy(false);
    if (r.ok && r.state === "saved") { onClose(); onSaved?.(); return; }
    setResult(r);
  };
  const done = result?.ok === true;
  return (
    <KyaSheet onClose={onClose} closeLabel={t("flock.region.close", "Close")}
      title={<KyaHeading size={23}>{done ? t("flock.beta.doneTitle", "Your free year is set") : t("flock.beta.sheetTitle", "Enter your invite code")}</KyaHeading>}>
      {done ? (
        <div className="flex flex-col gap-4" data-testid="beta-done">
          <p role="status" className="m-0 text-[16px] leading-[1.5]" style={{ color: K.ink }}>
            {result.state === "used" && result.freeUntil
              ? t("flock.beta.done", "Your membership is now free until {{date}}.", { date: longBillingDay(result.freeUntil, pickLocale(i18n.language)) })
              : t("flock.beta.doneSoon", "Your code worked. Your new date will show on this page within a few minutes.")}
          </p>
          <KyaPrimaryButton onClick={onClose}>{t("flock.region.close", "Close")}</KyaPrimaryButton>
        </div>
      ) : (
        <form className="flex flex-col gap-4" data-testid="beta-sheet" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <KyaField id="beta-code" data-testid="beta-code" label={t("flock.beta.label", "Invite code")} value={code} maxLength={40}
            onChange={(e) => { setCode(e.target.value.toUpperCase()); setResult(null); }} autoComplete="off" autoCapitalize="characters" spellCheck={false} className="font-[700] tracking-[0.06em]" />
          {result && !result.ok && <p role="alert" data-testid="beta-problem" data-reason={result.reason} className="m-0 text-[15px] leading-[1.5]" style={{ color: K.ink }}>{reason(result.reason, result.regular)}</p>}
          <KyaPrimaryButton onClick={() => void send()} disabled={busy || !code.trim()}>{busy ? t("flock.beta.checking", "Checking…") : t("flock.beta.use", "Use my code")}</KyaPrimaryButton>
        </form>
      )}
    </KyaSheet>
  );
}
