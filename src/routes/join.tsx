import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import i18next from "i18next";
import { AboutTheFlock, EntranceCode, NextYouSignIn } from "@/components/EntranceParts";
import { FrontDoorBody, FrontDoorHeader, FrontDoorPage, LegalLinks } from "@/components/frontDoor";
import { K, KyaCard, KyaPrimaryButton, KyaSecondaryButton } from "@/components/kya";
import { useBetaReason } from "@/components/flock/BetaCode";
import { longBillingDay } from "@/lib/billing";
import { cleanEntranceCode, isGiftShaped, keepCode } from "@/lib/entrance";
import { FLOCK_ENABLED_QUERY } from "@/lib/flock";
import { submitBetaCode, type BetaCodeResult } from "@/lib/flockBeta.functions";
import { pickLocale } from "@/lib/i18n/config";
import { isNativeApp } from "@/lib/nativeApp";
import { forgetCode, useEntranceCode } from "@/lib/useEntranceCode";
import { useOpenToVisitors } from "@/lib/useFlockDoor";

// The invite page (Brittany, Jan 1, 2027): where a beta link opens, and where
// the front page's "Have a Flock invite or gift?" goes. Public, and it shows no
// member content.
//
//   /join#CODE   an invite link. The code is after the #, so no server sees it.
//   /join?go=1   back from signing in: the invite they accepted is used at once.
//
// Website only: not in APP_LINK_PREFIXES, and inside the apps it moves on.
export const Route = createFileRoute("/join")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { go?: 1 } => (String(s.go) === "1" ? { go: 1 } : {}),
  head: () => ({ meta: [
    { title: i18next.t("entrance.inviteTitle", "You're invited to the Flock") },
    { name: "robots", content: "noindex,nofollow" },
  ]}),
  component: JoinPage,
});

function JoinPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const reason = useBetaReason();
  const submit = useServerFn(submitBetaCode);
  const { go } = Route.useSearch();
  const { ready, signedIn, code, setCode } = useEntranceCode("invite");
  const { data: mine } = useQuery({ ...FLOCK_ENABLED_QUERY, enabled: ready && signedIn });
  const visitors = useOpenToVisitors(ready && !signedIn);
  const open = !ready ? undefined : signedIn ? mine : visitors;
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<BetaCodeResult | null>(null);

  // Inside an app there's no joining: on to the community where it's open, else Home.
  const native = isNativeApp();
  useEffect(() => { if (native) void navigate({ to: "/flock", replace: true }); }, [native, navigate]);

  const accept = useCallback(async () => {
    const clean = cleanEntranceCode(code);
    if (!clean) { setTyping(true); setError(t("entrance.needCode", "Enter the code from your invite.")); return; }
    if (isGiftShaped(clean)) {
      keepCode("gift", clean);
      void navigate({ to: "/redeem", search: {} });
      return;
    }
    keepCode("invite", clean);
    if (!signedIn) { void navigate({ to: "/auth", search: { mode: "signup", redirect: "/join?go=1" } }); return; }
    setBusy(true);
    setError(null);
    const r = await submit({ data: { code: clean } }).catch((): BetaCodeResult => ({ ok: false, reason: "error", regular: null }));
    if (r.ok || r.reason !== "error") {
      // Ours to keep no longer: it's saved on their account, or it can't be used.
      if (r.ok || r.reason !== "rate_limited") await forgetCode("invite");
      await qc.invalidateQueries({ queryKey: ["flock"] });
    }
    if (r.ok && r.state === "saved") { void navigate({ to: "/flock/join", search: { source: "website" }, replace: true }); return; }
    // The screen for an account that was removed is inside /flock.
    if (!r.ok && (r.reason === "removed" || r.reason === "email_blocked")) { void navigate({ to: "/flock", replace: true }); return; }
    setBusy(false);
    if (!r.ok && (r.reason === "invalid" || r.reason === "error" || r.reason === "rate_limited") && !r.regular) { setTyping(true); setError(reason(r.reason)); return; }
    setResult(r);
  }, [code, navigate, qc, reason, signedIn, submit, t]);

  // Back from signing in with the invite they'd accepted.
  const went = useRef(false);
  useEffect(() => {
    if (!go || went.current || !ready || !signedIn || mine !== true || !code) return;
    went.current = true;
    void accept();
  }, [accept, code, go, mine, ready, signedIn]);

  const toCare = () => void navigate({ to: signedIn ? "/dashboard" : "/" });
  if (native || open === undefined || (busy && go)) {
    return (
      <div className="grid min-h-[100dvh] place-items-center" style={{ background: K.forest }} role="status" aria-label={t("flock.join.loading", "Loading")}>
        <Loader2 className="size-8 animate-spin text-white" />
      </div>
    );
  }
  if (!open) {
    return (
      <FrontDoorPage>
        <FrontDoorHeader title={t("entrance.closedTitle", "The Flock isn't open yet")} />
        <FrontDoorBody>
          <KyaCard className="p-5">
            <p data-testid="entrance-closed" className="m-0 text-[16px] leading-[1.5]" style={{ color: K.ink }}>
              {t("entrance.closedLine", "Keep your invite and try it again once we're open. Until then, you can use Kya & Co., our free bird care app.")}
            </p>
          </KyaCard>
          <KyaPrimaryButton onClick={toCare}>{t("founding.toApp", "Go to Kya & Co.")}</KyaPrimaryButton>
          {!signedIn && (
            <KyaSecondaryButton onClick={() => void navigate({ to: "/auth", search: { mode: "signin", redirect: "/join" } })}>{t("auth.signIn", "Sign in")}</KyaSecondaryButton>
          )}
          <div className="mt-auto pt-2"><LegalLinks /></div>
        </FrontDoorBody>
      </FrontDoorPage>
    );
  }
  if (result) {
    const used = result.ok && result.state === "used" ? result : null;
    const why = result.ok ? null : result.reason;
    return (
      <FrontDoorPage>
        <FrontDoorHeader title={used ? t("flock.beta.doneTitle", "Your free year is set") : t("entrance.cantTitle", "About your invite")} />
        <FrontDoorBody>
          <KyaCard className="p-5">
            <p role="status" data-testid="entrance-result" data-reason={why ?? "used"} className="m-0 text-[16px] leading-[1.5]" style={{ color: K.ink }}>
              {result.ok
                ? used?.freeUntil ? t("flock.beta.done", "Your membership is now free until {{date}}.", { date: longBillingDay(used.freeUntil, pickLocale(i18n.language)) })
                  : t("entrance.doneSoon", "Your code worked. You'll see your new date under Membership and billing within a few minutes.")
                : reason(result.reason, result.regular)}
            </p>
          </KyaCard>
          {why === "closed"
            ? <KyaPrimaryButton onClick={toCare}>{t("founding.toApp", "Go to Kya & Co.")}</KyaPrimaryButton>
            : !result.ok && result.regular
              ? <KyaPrimaryButton onClick={() => void navigate({ to: "/flock/join", search: { source: "website" } })}>{t("flock.join.title", "Join the Flock")}</KyaPrimaryButton>
              : <KyaPrimaryButton onClick={() => void navigate({ to: "/flock" })}>{t("flock.join.goIn", "Go to the community")}</KyaPrimaryButton>}
          {!result.ok && ["invalid", "full", "ended", "paused"].includes(result.reason) && (
            <KyaSecondaryButton onClick={() => { setResult(null); setTyping(true); setCode(""); }}>{t("entrance.tryAnother", "Try another code")}</KyaSecondaryButton>
          )}
          <div className="mt-auto pt-2"><LegalLinks /></div>
        </FrontDoorBody>
      </FrontDoorPage>
    );
  }
  return (
    <FrontDoorPage>
      <FrontDoorHeader
        title={t("entrance.inviteTitle", "You're invited to the Flock")}
        line={t("entrance.inviteLine", "It's our community for people who love parrots, and your first year is free.")}
      />
      <FrontDoorBody>
        <form className="flex flex-col gap-4" data-testid="invite-page" onSubmit={(e) => { e.preventDefault(); void accept(); }}>
          <AboutTheFlock />
          {(typing || !code) && (
            <EntranceCode id="invite-code" label={t("flock.beta.label", "Invite code")} value={code} error={error}
              onChange={(v) => { setTyping(true); setError(null); setCode(v); }} />
          )}
          <KyaPrimaryButton onClick={() => void accept()} disabled={busy} icon={busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : undefined}>
            {t("entrance.acceptInvite", "Accept your invite")}
          </KyaPrimaryButton>
          {!signedIn && <NextYouSignIn />}
          {(typing || !code) && (
            <p className="m-0 text-center text-[14.5px]" style={{ color: K.quiet }}>
              {t("entrance.haveGift", "Have a gift?")}{" "}
              <button type="button" onClick={() => void navigate({ to: "/redeem", search: {} })} className="inline-flex min-h-[44px] items-center font-[700]" style={{ color: K.moss }}>
                {t("redeem.title", "Redeem a gift")}
              </button>
            </p>
          )}
        </form>
        <div className="mt-auto pt-2"><LegalLinks /></div>
      </FrontDoorBody>
    </FrontDoorPage>
  );
}
