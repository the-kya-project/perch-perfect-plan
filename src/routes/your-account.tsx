import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import i18next from "i18next";
import { z } from "zod";
import { usd } from "@/components/checkout/CheckoutForm";
import { BackToApp, CheckoutFrame, CheckoutMessage, goldButton, goldStyle, INK, LINE, OnwardButton, quietLink, SOFT } from "@/components/checkout/CheckoutParts";
import { KeepMembershipSheet } from "@/components/flock/KeepMembership";
import { supabase } from "@/integrations/supabase/client";
import { getReadySession } from "@/lib/authReady";
import { billingDay, isCrewPlan, type PaidPlan } from "@/lib/billing";
import type { CheckoutVia } from "@/lib/checkout";
import type { CheckoutPerson } from "@/lib/checkout.functions";
import { pickLocale } from "@/lib/i18n/config";
import { applyOwnerLocale } from "@/lib/i18n/ownerLocale";
import { noteSignOutOnPurpose } from "@/lib/sessionEnd";
import { ACCOUNT_PATH, cardBrand, type PaidMembership, type PortalFor } from "@/lib/yourAccount";
import { GiftNote } from "@/components/flock/GiftNote";
import type { GiftCover } from "@/lib/freeTime";
import { endAccountVisit, getYourAccount, openAccountPortal, type AccountState } from "@/lib/yourAccount.functions";

// Your account, also "Manage your account" (backlog 1.25, screen 5): what
// someone has, what they'll pay next, and every way to change it, in the same
// plain style as checkout. Opened from the photo on checkout and from the
// welcome page. Changing a card or plan and canceling happen on Stripe's own
// pages, which come back here.
//
// ?via=app is a visit from the iPhone app (the one-hour pass, checkout.tsx);
// without it, the browser's ordinary sign-in. Not in APP_LINK_PREFIXES, for
// the same reason as checkout. Nothing here shows while web billing is off, or
// to anyone the Flock is closed to.
export const Route = createFileRoute("/your-account")({
  ssr: false,
  validateSearch: z.object({
    via: z.literal("app").optional().catch(undefined),
    /** Back from Stripe's page. */
    back: z.coerce.number().pipe(z.literal(1)).optional().catch(undefined),
  }),
  head: () => ({ meta: [
    { title: i18next.t("flock.account.pageTitle", "Your account — Kya & Co.") },
    { name: "robots", content: "noindex,nofollow" },
  ] }),
  component: YourAccount,
});

/** After Stripe's page a new card can take a moment to reach the membership. */
const RECHECK_MS = [2500, 6000];
type View = { at: "loading" } | { at: "failed" } | { at: "left" } | { at: "page"; state: AccountState };

function YourAccount() {
  const { t } = useTranslation();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [via] = useState<CheckoutVia>(search.via ?? "account");
  const [view, setView] = useState<View>({ at: "loading" });
  const [busy, setBusy] = useState(false);
  const [keeping, setKeeping] = useState(false);
  const [problem, setProblem] = useState<"plan_off" | "error" | null>(null);
  const stateFn = useServerFn(getYourAccount);
  const portalFn = useServerFn(openAccountPortal);
  const endFn = useServerFn(endAccountVisit);
  const { i18n } = useTranslation();

  const signIn = () => window.location.replace(`/auth?mode=signin&redirect=${encodeURIComponent(ACCOUNT_PATH)}`);
  const load = useCallback(async (back: boolean, quiet = false) => {
    try {
      const state = await stateFn({ data: { via, back } });
      if (state.kind === "signed_out") return signIn();
      if (state.kind === "off" && via === "account") return window.location.replace("/dashboard");
      if ("me" in state) applyOwnerLocale(state.me.locale);
      setView({ at: "page", state });
    } catch {
      if (!quiet) setView({ at: "failed" });
    }
  }, [stateFn, via]);

  const started = useRef(false);
  const timers = useRef<number[]>([]);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      if (via === "account") await getReadySession().catch(() => null);
      const back = search.back === 1;
      if (back) await navigate({ to: "/your-account", search: { via: search.via }, replace: true });
      await load(back);
      if (back) timers.current = RECHECK_MS.map((ms) => window.setTimeout(() => void load(true, true), ms));
    })();
  }, [load, navigate, search, via]);
  // A page brought back by the Back button (Stripe's pages leave this one
  // paused) must neither stay busy nor show what's no longer true.
  useEffect(() => {
    const shown = (e: PageTransitionEvent) => { if (e.persisted) { setBusy(false); void load(true, true); } };
    window.addEventListener("pageshow", shown);
    return () => window.removeEventListener("pageshow", shown);
  }, [load]);

  const open = async (what: PortalFor) => {
    setBusy(true);
    setProblem(null);
    const r = await portalFn({ data: { via, what, locale: pickLocale(i18n.language) } }).catch(() => ({ ok: false as const, reason: "error" as const }));
    if (r.ok) { window.location.assign(r.url); return; }
    setBusy(false);
    if (r.reason === "plan_off" || r.reason === "error") setProblem(r.reason);
    else void load(false);
  };
  const signOut = async () => {
    setBusy(true);
    if (via === "account") {
      noteSignOutOnPurpose();
      await supabase.auth.signOut();
    } else {
      const r = await endFn().catch(() => ({ ok: false }));
      if (!r.ok) { setBusy(false); setProblem("error"); return; }
    }
    timers.current.forEach((id) => window.clearTimeout(id));
    window.scrollTo(0, 0);
    setView({ at: "left" });
  };

  const signInButton = <button type="button" data-testid="account-sign-in" onClick={signIn} className={goldButton} style={goldStyle}>{t("flock.account.signIn", "Sign in")}</button>;
  if (view.at === "loading") {
    return <CheckoutFrame><p role="status" className="m-0 pt-4 text-[16px]" style={{ color: SOFT }}>{t("flock.join.loading", "Loading")}</p></CheckoutFrame>;
  }
  if (view.at === "failed") {
    return (
      <CheckoutMessage testid="account-failed" title={t("flock.account.failedTitle", "We couldn't open your account")}
        action={<button type="button" onClick={() => window.location.reload()} className={goldButton} style={goldStyle}>{t("root.tryAgain", "Try again")}</button>}>
        <p className="m-0">{t("flock.account.failedLine", "Nothing has changed. Check your connection and try again.")}</p>
      </CheckoutMessage>
    );
  }
  if (view.at === "left") {
    return (
      <CheckoutMessage testid="account-left" title={t("flock.account.leftTitle", "You're signed out")} action={via === "app" ? <BackToApp /> : signInButton}>
        {via === "app" && <p className="m-0">{t("flock.account.leftApp", "You're still signed in to the app on your phone.")}</p>}
      </CheckoutMessage>
    );
  }
  const { state } = view;
  if (!("me" in state)) {
    return (
      <CheckoutMessage testid="account-ended" title={t("flock.checkout.endedTitle", "This page has timed out")} action={signInButton}>
        <p className="m-0">{t("flock.account.endedLine", "To keep your account safe, this page closes after an hour. Nothing has changed. Sign in to open it again.")}</p>
      </CheckoutMessage>
    );
  }
  return (
    <CheckoutFrame me={state.me}>
      <Page me={state.me} busy={busy} problem={problem} onSignOut={() => void signOut()}
        onward={<OnwardButton via={via} second={state.kind === "none"} closed={"open" in state && !state.open} />}>
        {state.kind === "paid" ? <Paid paid={state.paid} gift={state.gift} busy={busy} onOpen={(w) => void open(w)} onKeep={() => setKeeping(true)} /> : <Other state={state} via={via} />}
      </Page>
      {keeping && <KeepMembershipSheet via={via} onClose={(changed) => { setKeeping(false); if (changed) void load(false, true); }} />}
    </CheckoutFrame>
  );
}

function Page({ me, busy, problem, onward, onSignOut, children }: { me: CheckoutPerson; busy: boolean; problem: "plan_off" | "error" | null; onward: ReactNode; onSignOut: () => void; children: ReactNode }) {
  const { t } = useTranslation();
  const alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (problem) alert.current?.scrollIntoView({ block: "nearest" }); }, [problem]);
  return (
    <div data-testid="your-account" aria-busy={busy} className="flex flex-col gap-7">
      <div>
        <h1 className="m-0 text-[30px] font-[700] leading-[1.15] tracking-[-0.015em]" style={{ fontFamily: "inherit" }}>{t("flock.account.title", "Your account")}</h1>
        {me.name && <p data-testid="account-name" className="m-0 mt-1.5 text-[17px] leading-[1.4]" style={{ color: SOFT }}>{me.name}</p>}
      </div>
      {children}
      {problem && (
        <p ref={alert} role="alert" data-testid="account-problem" className="m-0 rounded-xl px-4 py-3 text-[15px] leading-[1.45]" style={{ background: "#fbeceb", color: "#7d1a14" }}>
          {problem === "plan_off"
            ? t("flock.account.planOff", "Plans can't be changed on this page right now. Nothing has changed. Email brittany@thekyaproject.com and we'll change it for you.")
            : t("flock.account.problem", "That didn't work, and nothing has changed. Please try again.")}
        </p>
      )}
      <div className="flex flex-col gap-3">
        {onward}
        <button type="button" data-testid="account-sign-out" disabled={busy} onClick={onSignOut} className={quietLink} style={{ background: "none", border: 0, padding: "0 12px", color: INK }}>{t("flock.account.signOut", "Sign out")}</button>
      </div>
    </div>
  );
}

function usePlanName(plan: PaidPlan) {
  const { t } = useTranslation();
  if (plan === "founding") return t("flock.billing.planFounding", "Founding member");
  const name = isCrewPlan(plan) ? t("flock.billing.crewTitle", "Kya's Crew") : t("flock.cards.flock", "The Flock");
  return plan === "annual" || plan === "crew_annual" ? t("flock.checkout.itemYearly", "{{name}}, yearly", { name }) : t("flock.checkout.itemMonthly", "{{name}}, monthly", { name });
}

/** "Switches to the Flock, yearly, on Jun 28, 2027", while a move to a cheaper plan waits. */
function useSwitchLine(to: PaidMembership["switchTo"], locale: "en" | "nl"): string | null {
  const { t } = useTranslation();
  if (!to) return null;
  const date = billingDay(to.date, locale);
  switch (to.plan) {
    case "annual": return t("flock.account.switchFlockYearly", "Switches to the Flock, yearly, on {{date}}", { date });
    case "crew_annual": return t("flock.account.switchCrewYearly", "Switches to Kya's Crew, yearly, on {{date}}", { date });
    case "crew_monthly": return t("flock.account.switchCrewMonthly", "Switches to Kya's Crew, monthly, on {{date}}", { date });
    // Nobody can switch to the founding price: it isn't for sale on Stripe's page.
    case "founding": return null;
    default: return t("flock.account.switchFlockMonthly", "Switches to the Flock, monthly, on {{date}}", { date });
  }
}

const lineButton = "inline-flex min-h-[44px] shrink-0 items-center px-1 text-[16px] font-[600] underline underline-offset-4 disabled:opacity-60";
const bare = { background: "none", border: 0, color: INK };

function Row({ label, value, action, testid }: { label: string; value: ReactNode; action?: ReactNode; testid: string }) {
  return (
    <div data-testid={testid} className="flex min-h-[72px] items-center gap-4 border-t py-3" style={{ borderColor: LINE }}>
      <div className="min-w-0 grow">
        <dt className="text-[14px] leading-[1.4]" style={{ color: SOFT }}>{label}</dt>
        <dd className="m-0 mt-0.5 text-[16px] font-[600] leading-[1.4]">{value}</dd>
      </div>
      {action && <dd className="m-0">{action}</dd>}
    </div>
  );
}

function Notice({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section data-testid="account-notice" className="flex flex-col gap-3 rounded-xl p-4" style={{ background: "#f4f4f5" }}>
      {title && <h2 className="m-0 text-[17px] font-[700] leading-[1.35]" style={{ fontFamily: "inherit" }}>{title}</h2>}
      <p className="m-0 text-[16px] leading-[1.5]">{children}</p>
      {action}
    </section>
  );
}

function Paid({ paid, gift, busy, onOpen, onKeep }: { paid: PaidMembership; gift: GiftCover | null; busy: boolean; onOpen: (what: PortalFor) => void; onKeep: () => void }) {
  const { t, i18n } = useTranslation();
  const locale = pickLocale(i18n.language);
  const plan = usePlanName(paid.plan);
  const switching = useSwitchLine(paid.switchTo, locale);
  const date = paid.date ? billingDay(paid.date, locale) : null;
  const trial = paid.status === "trialing";
  const stuck = paid.status === "past_due" || paid.status === "unpaid";
  const noCard = trial && !paid.card && !paid.ending;
  const wide = (what: PortalFor | "keep", words: string) => (
    <button type="button" data-testid={`account-notice-${what}`} disabled={busy} onClick={() => (what === "keep" ? onKeep() : onOpen(what))} className="min-h-[48px] w-full rounded-full bg-white px-5 text-[16px] font-[700] disabled:opacity-60" style={{ border: `1.5px solid ${INK}`, color: INK }}>{words}</button>
  );
  const brand = paid.card ? cardBrand(paid.card.brand) ?? t("flock.account.card", "Card") : "";
  const amount = paid.nextCents != null ? usd(paid.nextCents) : null;
  const covers = gift && paid.status !== "paused" && paid.status !== "unpaid" ? gift : null;
  const next = trial && !covers && paid.receipts.length === 0 ? t("flock.account.firstPayment", "First payment") : t("flock.account.nextPayment", "Next payment");
  return (
    <>
      {covers && <GiftNote cover={covers} source="website" ending={paid.ending} stuck={stuck} />}
      {paid.ending && (
        <Notice action={wide("keep", t("flock.account.keep", "Keep my membership"))}>
          {date ? t("flock.account.endsOn", "Your membership ends on {{date}}. You won't be charged again.", { date }) : t("flock.billing.ends", "Your membership won't renew.")}
        </Notice>
      )}
      {stuck && (
        <Notice title={t("flock.billing.pastDueTitle", "Your last payment didn't go through")} action={wide("card", t("flock.billing.updateCard", "Update my card"))}>
          {date && paid.status === "past_due"
            ? t("flock.billing.pastDueLine", "It happens, often with an expired card. Update your card by {{date}} to keep your place in the Flock.", { date })
            : t("flock.billing.pastDueNoDate", "It happens, often with an expired card. Update your card to keep your place in the Flock.")}
        </Notice>
      )}
      {paid.status === "paused" && (
        <Notice title={t("flock.billing.pausedTitle", "Your membership is paused")} action={wide("card", t("flock.billing.addCardResume", "Add a card and resume"))}>
          {t("flock.billing.pausedCharge", "Your first charge is today, when you add the card. Your birds and the care app stay free either way.")}
        </Notice>
      )}
      {noCard && date && (
        <Notice action={wide("card", t("flock.billing.addCard", "Add a card"))}>
          {covers?.end ? t("flock.gift.addCard", "Add a card any time before {{date}} to keep your membership going after your gift. No card, and it pauses until you add one.", { date }) : t("flock.billing.reminder7", "Your free trial ends on {{date}}. Add a card to keep your membership going. No card, and it pauses until you add one.", { date })}
        </Notice>
      )}
      <dl className="m-0 border-b" style={{ borderColor: LINE }}>
        <Row testid="account-plan" label={t("flock.account.membership", "Membership")}
          value={switching ? <>{plan}<span data-testid="account-switch" className="mt-0.5 block text-[15px] font-[400]" style={{ color: SOFT }}>{switching}</span></> : plan}
          action={paid.canChangePlan && <button type="button" disabled={busy} data-testid="account-change-plan" onClick={() => onOpen("plan")} className={lineButton} style={bare}>{t("flock.account.changePlan", "Change plan")}</button>} />
        {!paid.ending && !stuck && !noCard && date && (
          <Row testid="account-next" label={next}
            value={amount ? t("flock.account.amountOn", "{{amount}} on {{date}}", { amount, date }) : date} />
        )}
        {paid.card && (
          <Row testid="account-card" label={t("flock.checkout.paymentMethod", "Payment method")}
            value={t("flock.account.cardEnding", "{{brand}} ending in {{last4}}", { brand, last4: paid.card.last4 })}
            action={<button type="button" disabled={busy} data-testid="account-update-card" onClick={() => onOpen("card")} aria-label={t("flock.billing.updateCard", "Update my card")} className={lineButton} style={bare}>{t("flock.account.update", "Update")}</button>} />
        )}
      </dl>
      {(paid.receipts.length > 0 || !paid.ending) && <section className="flex flex-col">
        <h2 className="m-0 mb-2 text-[18px] font-[700] leading-[1.3]" style={{ fontFamily: "inherit" }}>{t("flock.account.receipts", "Receipts")}</h2>
        {paid.receipts.length === 0
          ? <p data-testid="account-no-receipts" className="m-0 text-[16px] leading-[1.5]" style={{ color: SOFT }}>{t("flock.account.noReceipts", "Your receipts will be here after your first payment.")}</p>
          : (
            <ul data-testid="account-receipts" className="m-0 list-none border-b p-0" style={{ borderColor: LINE }}>
              {paid.receipts.map((r) => {
                const day = billingDay(r.date, locale);
                return (
                  <li key={r.id} className="flex min-h-[56px] items-center gap-4 border-t text-[16px]" style={{ borderColor: LINE }}>
                    <span className="grow">{day}</span>
                    <span>{usd(r.cents)}</span>
                    <a href={r.url} target="_blank" rel="noreferrer" aria-label={t("flock.account.viewReceipt", "View the receipt from {{date}}", { date: day })} className={lineButton} style={{ color: INK }}>{t("flock.account.view", "View")}</a>
                  </li>
                );
              })}
            </ul>
          )}
      </section>}
      {/* A canceled founding membership never gets its price back once it ends. */}
      {!paid.ending && paid.plan === "founding" && (
        <p id="founder-cancel" data-testid="account-founder-cancel" className="m-0 text-[15px] leading-[1.5]" style={{ color: SOFT }}>
          {t("flock.account.founderCancel", "If you cancel, you can change your mind until your membership ends. After that, your founding price is gone for good, even if you join again.")}
        </p>
      )}
      {!paid.ending && (
        <button type="button" disabled={busy} data-testid="account-cancel" aria-describedby={paid.plan === "founding" ? "founder-cancel" : undefined} onClick={() => onOpen("cancel")} className="min-h-[52px] w-full rounded-full bg-white px-5 text-[17px] font-[700] disabled:opacity-60" style={{ border: `1.5px solid ${INK}`, color: INK }}>
          {t("flock.account.cancel", "Cancel membership")}
        </button>
      )}
    </>
  );
}

function Other({ state, via }: { state: Extract<AccountState, { me: CheckoutPerson }>; via: CheckoutVia }) {
  const { t, i18n } = useTranslation();
  const line = "m-0 text-[16px] leading-[1.5]";
  if (state.kind === "store") {
    return (
      <>
      {state.gift && <GiftNote cover={state.gift} source={state.source} ending={!!state.endsOn} />}
      <p data-testid="account-store" className={line}>
        {state.endsOn && <>{t("flock.account.endsOn", "Your membership ends on {{date}}. You won't be charged again.", { date: billingDay(state.endsOn, pickLocale(i18n.language)) })}{" "}</>}
        {state.source === "apple"
          ? state.endsOn ? t("flock.keep.whereApple", "You joined with Apple, so you can keep it in Settings on your iPhone.")
          : t("flock.account.apple", "You joined with Apple, so you can change or cancel your membership in iPhone Settings.")
          : state.endsOn ? t("flock.keep.whereGoogle", "You joined with Google Play, so you can keep it in the Play Store app on your phone.")
          : t("flock.account.google", "You joined with Google Play, so you can change or cancel your membership in the Play Store app.")}
      </p>
      </>
    );
  }
  if (state.kind !== "none") return <p data-testid="account-held" className={line}>{t("flock.checkout.heldLine", "Your account is set up differently. Membership and billing shows what you have.")}</p>;
  const ended = state.endedOn ? billingDay(state.endedOn, pickLocale(i18n.language)) : null;
  // On the website, a first membership starts with no card, on Membership.
  // Someone coming back pays today, so they go to checkout, as from the app.
  const join = via === "app" ? "/checkout?via=app" : ended ? "/checkout" : "/flock/you/membership";
  return (
    <div data-testid="account-none" className="flex flex-col gap-5">
      <p className={line}>
        {ended
          ? t("flock.account.endedOn", "Your membership ended on {{date}}. The care app is always free.", { date: ended })
          : t("flock.account.none", "You don't have a paid membership yet. The care app is always free.")}
      </p>
      <a href={join} data-testid="account-join" className={goldButton} style={goldStyle}>
        {ended ? t("flock.account.joinAgain", "Join again") : t("flock.account.finishJoining", "Finish joining")}
      </a>
    </div>
  );
}
