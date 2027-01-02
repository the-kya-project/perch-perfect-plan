// The billing screens on Membership (backlog 1.14 and 1.14a, switched off).
// Shows the ordinary Membership page unless BILLING_ENABLED is on for this
// deployment, and never in the native app. Which screen shows is decided by
// billingScreen (src/lib/billing.ts); the designs are in BillingScreens.tsx.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import {
  BillingBeta, BillingConfirming, BillingEnding, BillingStoreMember, BillingMembership, BillingPastDue, BillingPaused, BillingRescue, BillingTrial, BillingWelcome,
  CardStepAfterSeason, FoundingPriceMissing, CardStepTrialFounder, CardStepTrialMember, ErrorLine, TrialReminderBanner, type MembershipSub,
} from "@/components/flock/BillingScreens";
import { applyMembershipPromo, getBillingState, openBillingPortal, startAddCardCheckout, startPaidCheckout } from "@/lib/billing.functions";
import { openAccountPortal } from "@/lib/yourAccount.functions";
import { billingDay, billingScreen, foundingPriceMissing, isCrewPlan, CONFIRM_WAIT_MS, cardStep, isYearlyPlan, type CheckoutChoice } from "@/lib/billing";
import { cardPrompt } from "@/lib/billingTrials";
import { GiftNote } from "@/components/flock/GiftNote";
import { giftCover } from "@/lib/freeTime";
import { KeepMembershipSheet } from "@/components/flock/KeepMembership";
import { JoinConfirm } from "@/components/flock/JoinConfirm";
import { BetaCodeCard } from "@/components/flock/BetaCode";
import { ChapterUnread } from "@/components/flock/ChapterUnread";
import { checkChapter } from "@/lib/flockJoin";
import { useMyEntitlements } from "@/lib/flockData";
import { storeMembershipEndsOn } from "@/lib/flockProfile";
import { MembershipCards } from "@/components/flock/MembershipCards";
import { webJoinCards } from "@/lib/joinCards";
import { JOIN_PLANS } from "@/lib/joinSettings";
import { StoreMembership } from "@/components/flock/StoreMembership";
import { pickLocale } from "@/lib/i18n/config";
import { isNativeApp } from "@/lib/nativeApp";

/** Set on the join step (/flock/join), once their chapter is saved. */
export type JoinStep = {
  /** ?plan= and ?promo= from the link that brought them. */
  plan?: CheckoutChoice;
  promo?: string;
  /** Under the cards: "Have a rescue code?". */
  below: ReactNode;
  onBack: () => void;
  onJoined: () => void;
};

export function BillingCardStep({ returned, page, soon, join }: {
  returned: boolean;
  join?: JoinStep;
  /** The ordinary Membership page, with `slot` under its summary card. */
  page: (slot: ReactNode) => ReactNode;
  /** What that slot says while billing is off. */
  soon: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const locale = pickLocale(i18n.language);
  const navigate = useNavigate();
  // Read after mount, so the server render and the first browser render match.
  const [native, setNative] = useState<boolean | null>(null);
  useEffect(() => setNative(isNativeApp()), []);
  // Back from Checkout, the webhook may take a moment. Stop waiting after a while.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!returned) return;
    const id = window.setTimeout(() => setSlow(true), CONFIRM_WAIT_MS);
    return () => window.clearTimeout(id);
  }, [returned]);
  const stateFn = useServerFn(getBillingState);
  const paidFn = useServerFn(startPaidCheckout);
  const cardFn = useServerFn(startAddCardCheckout);
  const promoFn = useServerFn(applyMembershipPromo);
  const portalFn = useServerFn(openBillingPortal);
  const accountPortalFn = useServerFn(openAccountPortal);
  const qc = useQueryClient();
  const [promoState, setPromoState] = useState<"idle" | "applied" | "bad">("idle");
  const { data } = useQuery({
    queryKey: ["flock", "billing"],
    enabled: native === false,
    queryFn: () => stateFn(),
    // Back from adding a card, poll until the webhook has recorded it.
    refetchInterval: (q) => (returned && !slow && q.state.data?.enabled && !q.state.data.subscription?.has_payment_method ? 3000 : false),
  });
  const [busy, setBusy] = useState(false);
  const [keeping, setKeeping] = useState(false);
  // The membership being confirmed. A link that names a plan opens on it.
  const [confirming, setConfirming] = useState<CheckoutChoice | null>(join?.plan ?? null);
  // Picked, but we couldn't check that they've chosen a chapter.
  const [unchecked, setUnchecked] = useState<CheckoutChoice | null>(null);
  const { data: ents } = useMyEntitlements();
  const [failed, setFailed] = useState(false);

  // In the iPhone and Android apps: Apple or Google in-app purchase (backlog
  // 1.22), never Stripe. Off, it shows Membership exactly as before.
  if (native === true) return <StoreMembership page={page} soon={soon} />;
  const step = cardStep(data, native !== false);
  // Billing off (or the native app): exactly what Membership showed before.
  if (step.kind === "hidden" || !data?.enabled) return <>{page(soon)}</>;

  const go = async (fn: () => Promise<{ ok: true; url: string } | { ok: false }>) => {
    setBusy(true);
    setFailed(false);
    const res = await fn().catch(() => ({ ok: false as const }));
    if (res.ok) window.location.assign(res.url);
    else { setFailed(true); setBusy(false); }
  };
  // Someone who hasn't chosen a chapter yet does that first, then comes back to
  // this choice. If we can't tell, they're told and can try again: a trial never
  // starts without a chapter. Everyone else reads the confirmation; nothing starts here.
  const startTrial = async (choice: CheckoutChoice) => {
    if (!join) {
      setBusy(true);
      const chapter = await checkChapter(qc);
      setBusy(false);
      setUnchecked(chapter === "failed" ? choice : null);
      if (chapter === "failed") return;
      if (chapter === "needed") { void navigate({ to: "/flock/join", search: { plan: choice } }); return; }
    }
    setConfirming(choice);
  };
  const confirm = unchecked ? (
    <ChapterUnread busy={busy} onRetry={() => void startTrial(unchecked)} onClose={() => setUnchecked(null)} />
  ) : confirming && (
    <JoinConfirm choice={confirming} promo={join?.promo}
      onClose={() => setConfirming(null)}
      onStale={() => { setConfirming(null); void qc.invalidateQueries({ queryKey: ["flock"] }); }}
      onJoined={() => {
        if (join) { join.onJoined(); return; }
        void qc.invalidateQueries({ queryKey: ["flock"] }).then(() => setConfirming(null));
      }} />
  );
  const paid = (choice: CheckoutChoice) => go(() => paidFn({ data: { choice, locale } }));
  const addCard = () => go(() => cardFn({ data: { locale } }));
  const manage = () => go(() => portalFn({ data: { locale } }));
  // A founder's late payment goes straight to changing the card.
  const founderCard = () => go(() => accountPortalFn({ data: { via: "account", what: "card", locale } }));
  const promo = async (code: string) => {
    setBusy(true);
    const res = await promoFn({ data: { code } }).catch(() => ({ ok: false as const }));
    setPromoState(res.ok ? "applied" : "bad");
    setBusy(false);
  };

  const screen = billingScreen(step, returned);
  const cover = giftCover(ents ?? []);
  if (step.kind === "store") {
    const endsOn = storeMembershipEndsOn(ents ?? []);
    return <BillingStoreMember source={step.source} endsOn={endsOn} note={cover && <GiftNote cover={cover} source={step.source} ending={!!endsOn} />} />;
  }
  if (step.kind === "rescue") return <><BillingRescue state={step.state} months={data.rescueMonths} returning={data.returning} onStart={() => void startTrial("monthly")} />{confirm}</>;
  const beta = <BetaCodeCard beta={data.beta} regular={data.trialEnd ? { kind: "until", date: data.trialEnd } : null} />;
  if (step.kind === "beta" || step.kind === "gift") {
    return (
      <BillingBeta kind={step.kind} onBack={join?.onBack}>
        <ChapterFirst joining={!!join} onNeeded={() => void navigate({ to: "/flock/join" })}>
          <JoinConfirm inline={step.kind} choice="monthly" onClose={() => undefined}
            onStale={() => void qc.invalidateQueries({ queryKey: ["flock"] })}
            onJoined={() => { if (join) join.onJoined(); else void qc.invalidateQueries({ queryKey: ["flock"] }); }} />
        </ChapterFirst>
      </BillingBeta>
    );
  }
  if (screen === "confirming") return <BillingConfirming slow={slow} />;
  if (step.kind === "start") {
    const cards = data.webCards ? webJoinCards(data.prices, screen !== "start_paid") : null;
    if (cards) {
      // Joining on the website never asks for a card first (Brittany, Dec 28,
      // 2026): Join opens the free trial's confirmation. Someone who has had
      // theirs pays today, so they go to checkout.
      return (
        <>
        <MembershipCards view={cards} busy={busy} start={join?.plan && !isYearlyPlan(join.plan) ? "monthly" : undefined} onBack={join?.onBack}
          notice={<>{!data.trialUsed && beta}{join?.below}</>}
          onJoin={(membership, plan) => {
            if (screen !== "start_paid") { void startTrial(JOIN_PLANS[membership][plan] as CheckoutChoice); return; }
            setBusy(true);
            window.location.assign(`/checkout?membership=${membership}&plan=${plan}`);
          }} />
        {screen !== "start_paid" && confirm}
        </>
      );
    }
    if (foundingPriceMissing(step, data.prices)) {
      const again = async () => { setBusy(true); await qc.refetchQueries({ queryKey: ["flock", "billing"] }); setBusy(false); };
      return <FoundingPriceMissing spot={data.foundingSpot} busy={busy} onRetry={() => void again()} />;
    }
    const shared = { prices: data.prices, busy, failed };
    if (screen === "start_paid") return <CardStepAfterSeason {...shared} founding={step.founding} onCheckout={paid} />;
    const date = step.trialEnd ? billingDay(step.trialEnd, locale) : "";
    if (screen === "start_founder") return <><CardStepTrialFounder {...shared} date={date} spot={data.foundingSpot} onCheckout={startTrial} notice={beta} />{confirm}</>;
    return <><CardStepTrialMember {...shared} date={date} onCheckout={startTrial} initialChoice={join?.plan} notice={beta} />{confirm}</>;
  }

  const sub: MembershipSub = {
    plan: step.plan,
    status: step.status,
    periodEnd: data.subscription?.current_period_end ?? null,
    willRenew: step.willRenew,
    last4: data.subscription?.card_last4 ?? null,
    gift: cover && step.status !== "paused" && step.status !== "unpaid" ? cover : null,
  };
  if (screen === "welcome" && step.firstChargeOn) {
    return (
      <BillingWelcome
        founder={step.plan === "founding"}
        spot={data.foundingSpot}
        plan={step.plan}
        date={billingDay(step.firstChargeOn, locale)}
        last4={sub.last4}
        onMembership={() => void navigate({ to: "/flock/you/membership", search: {}, replace: true })}
      />
    );
  }
  if (screen === "ending") {
    return (
      <>
        <BillingEnding sub={sub} onKeep={() => setKeeping(true)} />
        {keeping && <KeepMembershipSheet via="account" onClose={(changed) => { setKeeping(false); if (changed) void qc.invalidateQueries({ queryKey: ["flock"] }); }} />}
      </>
    );
  }
  if (screen === "paused") return <BillingPaused sub={sub} busy={busy} failed={failed} onAddCard={addCard} />;
  if (screen === "trial") {
    return (
      <BillingTrial
        sub={sub}
        prompt={cardPrompt(data.subscription)}
        busy={busy}
        failed={failed}
        onAddCard={addCard}
        onPromo={sub.plan === "founding" ? undefined : promo}
        promoState={promoState}
        notice={isCrewPlan(step.plan) ? null : beta}
      />
    );
  }
  if (screen === "past_due") return <BillingPastDue sub={sub} busy={busy} failed={failed} onManage={sub.plan === "founding" ? founderCard : manage} />;
  return <BillingMembership sub={sub} busy={busy} failed={failed} onManage={manage} />;
}

/** Nothing starts without a chapter: someone who came straight to Membership
 *  chooses one first (/flock/join), then sees this again there. */
function ChapterFirst({ joining, onNeeded, children }: { joining: boolean; onNeeded: () => void; children: ReactNode }) {
  const qc = useQueryClient();
  const [state, setState] = useState<"checking" | "ready" | "failed">(joining ? "ready" : "checking");
  const look = async () => {
    const chapter = await checkChapter(qc);
    if (chapter === "needed") onNeeded();
    else setState(chapter === "failed" ? "failed" : "ready");
  };
  const asked = useRef(joining);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void look();
  });
  if (state === "failed") return <ChapterUnread busy={false} onRetry={() => void look()} onClose={() => void look()} />;
  return state === "ready" ? <>{children}</> : null;
}

/** The trial reminder (30 and 7 days before a trial ends with no card) and
 *  the paused notice, at the top of the Feed. Nothing while billing is off or
 *  in the native app (the in-app build, 1.22, isn't live yet). */
export function FeedTrialPrompt() {
  const [native, setNative] = useState<boolean | null>(null);
  useEffect(() => setNative(isNativeApp()), []);
  const stateFn = useServerFn(getBillingState);
  const { data } = useQuery({ queryKey: ["flock", "billing"], enabled: native === false, queryFn: () => stateFn(), staleTime: 5 * 60_000 });
  if (native !== false || !data?.enabled) return null;
  return <TrialReminderBanner prompt={cardPrompt(data.subscription)} />;
}
