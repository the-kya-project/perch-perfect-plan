import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { ChevronRight, Gift, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import i18next from "i18next";
import { supabase } from "@/integrations/supabase/client";
import { getReadySession } from "@/lib/authReady";
import { track } from "@/lib/analytics";
import { FLOCK_ENABLED_QUERY } from "@/lib/flock";
import { isGiftPlan, type GiftPlan } from "@/lib/gifts";
import { useFlockPublicDates } from "@/lib/useFlockPublicDates";
import { useServerFn } from "@tanstack/react-start";
import { giftPlanName, giftRedeemed, giftStartLine, giftStartsWhen, giftWaiting } from "@/lib/giftCopy";
import { settleMyFreeTime } from "@/lib/freeTime.functions";
import { K, SERIF, KyaCard, KyaHeading, KyaPrimaryButton, KyaSecondaryButton } from "@/components/kya";
import { FrontDoorBody, FrontDoorHeader, FrontDoorPage, LegalLinks } from "@/components/frontDoor";

// Flock code, loaded only when the database refuses the code for this account.
const GiftRefusedBody = lazy(() => import("@/components/flock/BarredScreens").then((m) => ({ default: m.GiftRefusedBody })));
const EmailBlockedBody = lazy(() => import("@/components/flock/BarredScreens").then((m) => ({ default: m.EmailBlockedBody })));

// Redeem a gift code. Public page; redeeming needs an account, so a signed-out
// visitor is sent to sign up (or in) and brought straight back, code intact.
// redeem_gift() does the work and the rate limiting; every bad code gets the
// same answer so codes can't be probed.
//
// "Have a rescue code?" (backlog 1.16) shows under the form only when the
// Flock gate (flock_enabled(), admins only until the members switch is on)
// says yes for the signed-in account; it links to /flock/rescue.
const search = z.object({ code: z.string().max(40).optional().catch(undefined) });

export const Route = createFileRoute("/redeem")({
  ssr: false,
  validateSearch: search,
  head: () => ({ meta: [
    { title: i18next.t("redeem.pageTitle", "Redeem a gift — The Kya Project") },
    { name: "robots", content: "noindex,nofollow" },
  ]}),
  component: RedeemPage,
});

function RedeemPage() {
  const { t } = useTranslation();
  const opensAt = useFlockPublicDates().opensAt;
  const settle = useServerFn(settleMyFreeTime);
  const navigate = useNavigate();
  const { code: codeParam } = Route.useSearch();
  const [code, setCode] = useState(codeParam ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [redeemed, setRedeemed] = useState<GiftPlan | null>(null);
  // The redeemer's own dates, or why there are none yet.
  const [when, setWhen] = useState<GiftWhen>(null);
  const [refused, setRefused] = useState<"removed" | "email_blocked" | null>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);

  const { data: session, isLoading } = useQuery({
    queryKey: ["redeem-session"],
    queryFn: async () => {
      const s = await getReadySession().catch(() => null);
      return s ? { userId: s.user.id } : null;
    },
  });

  // The Flock gate, for the rescue code link. Signed-in only.
  const { data: flockOpen } = useQuery({ ...FLOCK_ENABLED_QUERY, enabled: !!session });

  useEffect(() => { if (redeemed) doneRef.current?.focus(); }, [redeemed]);

  const back = `/redeem${code.trim() ? `?${new URLSearchParams({ code: code.trim() }).toString()}` : ""}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (!code.trim()) {
      setError(t("redeem.enterCode", "Enter the gift code from your card or email."));
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const { data, error: rpcError } = await supabase.rpc("redeem_gift", { p_code: code });
      const row = Array.isArray(data) ? data[0] : data;
      if (rpcError || !row) {
        setError(t("redeem.error", "We couldn't redeem that just now. Please try again."));
      } else if (row.ok && isGiftPlan(row.plan)) {
        track("gift_redeemed", { plan: row.plan });
        setRedeemed(row.plan);
        // A website member's next charge moves past the gift first.
        void settle().catch(() => null).then(loadGiftWhen).then(setWhen);
      } else if (row.reason === "removed" || row.reason === "email_blocked") {
        // Removed from the Flock (backlog 2.14): refused before the code is used.
        setRefused(row.reason);
      } else if (row.reason === "rate_limited") {
        setError(t("redeem.rateLimited", "That's a lot of tries in a short time. Please wait an hour, then try again."));
      } else {
        setError(t("redeem.invalid", "That code didn't work. Check it against your card or email and try again."));
      }
    } catch {
      setError(t("redeem.error", "We couldn't redeem that just now. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FrontDoorPage duoForm>
      <FrontDoorHeader
        title={redeemed ? t("redeem.doneTitle", "Your gift is saved.")
          : refused === "removed" ? t("flock.standing.gift.title", "This gift can't be used on your account")
          : refused ? t("flock.standing.blocked.title", "This account can't join the Flock") : t("redeem.title", "Redeem a gift")}
        line={redeemed || refused ? undefined : t("redeem.line", "Someone gave you a membership in the Flock. Enter your code to save it to your account.")}
      />
      <FrontDoorBody>
        {isLoading ? (
          <div className="grid place-items-center py-10" role="status" aria-label={t("redeem.loading", "Loading")}>
            <Loader2 className="size-8 animate-spin" style={{ color: K.moss }} />
          </div>
        ) : redeemed ? (
          <>
            <section className="rounded-[20px] p-5" style={{ background: K.lime, color: K.forest }}>
              <p className="m-0 text-[13px] font-[700] uppercase tracking-[0.06em]">{giftPlanName(t, redeemed)}</p>
              <h2 ref={doneRef} tabIndex={-1} className="m-0 mt-1 text-[22px] font-[700] leading-[1.2] outline-none" style={{ fontFamily: SERIF }}>
                {giftRedeemed(t, redeemed)}
              </h2>
              {when && (
                <p data-testid="redeem-when" className="m-0 mt-2 text-[15px] font-[700] leading-[1.5]">
                  {"start" in when ? t("redeem.yourDates", "Your dates: {{start}} to {{end}}.", { start: when.start, end: when.end })
                    : when.waiting ? giftWaiting(t, when.waiting)
                    : !opensAt || new Date(opensAt) > new Date() ? giftStartLine(t, "opening")
                    : giftWaiting(t, null)}
                </p>
              )}
              {when && "start" in when && (
                <p data-testid="redeem-start" className="m-0 mt-1 text-[15px] leading-[1.5]">{giftStartLine(t, giftStartsWhen(when.startsAt, opensAt))}</p>
              )}
            </section>
            <p className="m-0 text-[15px] leading-[1.5]" style={{ color: K.ink }}>
              {t("redeem.doneNext", "There's nothing else you need to do.")}
            </p>
            <KyaSecondaryButton onClick={() => void navigate({ to: "/dashboard" })}>{t("redeem.toApp", "Go to Kya & Co.")}</KyaSecondaryButton>
          </>
        ) : refused ? (
          <Suspense fallback={null}>{refused === "removed" ? <GiftRefusedBody /> : <EmailBlockedBody />}</Suspense>
        ) : !session ? (
          <KyaCard className="p-5">
            <KyaHeading size={21}>{t("redeem.signInTitle", "Sign in to redeem")}</KyaHeading>
            <p className="m-0 mt-2 text-[15px] leading-[1.5]" style={{ color: K.ink }}>
              {t("redeem.signInBody", "Your gift is saved to your Kya & Co. account. Creating one is free and takes a minute, and you'll come straight back here.")}
            </p>
            <div className="mt-4 flex flex-col gap-3">
              <KyaPrimaryButton onClick={() => void navigate({ to: "/auth", search: { mode: "signup", redirect: back } })}>
                {t("redeem.createAccount", "Create a free account")}
              </KyaPrimaryButton>
              <KyaSecondaryButton onClick={() => void navigate({ to: "/auth", search: { mode: "signin", redirect: back } })}>
                {t("redeem.signIn", "I have an account")}
              </KyaSecondaryButton>
            </div>
          </KyaCard>
        ) : (
          <form onSubmit={submit} noValidate className="flex flex-col gap-4">
            <KyaCard className="p-5">
              <label htmlFor="redeem-code" className="block text-[15px] font-[700]" style={{ color: K.forest }}>
                {t("redeem.codeLabel", "Gift code")}
              </label>
              <input
                id="redeem-code"
                type="text"
                value={code}
                onChange={(e) => { setCode(e.target.value.toUpperCase()); setError(null); }}
                placeholder="KYA-XXXX-XXXX"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={40}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "redeem-code-error" : undefined}
                className="mt-2 min-h-[52px] w-full rounded-[14px] border-[1.5px] bg-white px-4 text-[20px] font-[700] tracking-[0.08em] outline-none focus-visible:border-[#2d6a4f] focus-visible:ring-2 focus-visible:ring-[#2d6a4f]/30"
                style={{ borderColor: error ? K.red : "#d5dfd5", color: K.forest }}
              />
              {error && <p id="redeem-code-error" role="alert" className="m-0 mt-2 text-[13.5px] font-[600]" style={{ color: K.red }}>{error}</p>}
            </KyaCard>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[52px] w-full items-center justify-center rounded-full border-2 px-6 text-[16px] font-[700] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#1a3d2e] disabled:opacity-45"
              style={{ background: K.sunflower, borderColor: K.forest, color: K.forest }}
            >
              {submitting ? t("redeem.redeeming", "Redeeming…") : t("redeem.submit", "Redeem my gift")}
            </button>
            {flockOpen === true && (
              <Link to="/flock/rescue" data-testid="redeem-rescue"
                className="flex min-h-[44px] items-center gap-3 rounded-[18px] px-4 py-3.5 no-underline" style={{ background: K.lime, color: K.forest }}>
                <Gift className="size-5 shrink-0" aria-hidden="true" />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-[15.5px] font-[700] leading-[1.25]">{t("flock.join.rescueTitle", "Have a rescue code?")}</span>
                  <span className="text-[13.5px] leading-[1.45]" style={{ color: K.ink }}>
                    {t("flock.rescue.about", "Adopted from a partner rescue? Your code adds free months to your free trial.")}
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
              </Link>
            )}
          </form>
        )}
        <div className="mt-auto pt-2"><LegalLinks /></div>
      </FrontDoorBody>
    </FrontDoorPage>
  );
}

type GiftWhen = { startsAt: string; start: string; end: string } | { waiting: "apple" | "google" | null } | null;

/** The dates of the gift just redeemed (the newest on the signed-in account),
 *  in Eastern time, or what it's waiting for. Null when we couldn't look. */
async function loadGiftWhen(): Promise<GiftWhen> {
  try {
    const { data, error } = await supabase
      .from("entitlements")
      .select("source, status, starts_at, current_period_end")
      .order("created_at", { ascending: false });
    const gift = data?.find((e) => e.source === "gift");
    if (error || !gift) return null;
    if (!gift.starts_at || !gift.current_period_end) {
      const store = data!.find((e) => (e.source === "apple" || e.source === "google") && e.status !== "canceled")?.source;
      return { waiting: store === "apple" || store === "google" ? store : null };
    }
    const f = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });
    return { startsAt: gift.starts_at, start: f(gift.starts_at), end: f(gift.current_period_end) };
  } catch {
    return null;
  }
}
