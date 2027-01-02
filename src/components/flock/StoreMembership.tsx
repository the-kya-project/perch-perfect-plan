// Flock membership in the iPhone and Android apps (backlog 1.22): Membership
// and billing, sold through Apple or Google in-app purchase via RevenueCat.
// Shown only inside the native apps, only while store billing is on
// (IAP_ENABLED and BILLING_ENABLED, sandbox only); otherwise Membership looks
// exactly as before.
//
// On an iPhone, the two membership cards come first (backlog 1.25,
// MembershipCards.tsx), with Join with Apple as a pop-up over them
// (AppleJoin.tsx). The older plan
// list below is Android's, and the iPhone's only when Apple's prices didn't
// load. This file, the holds
// and Android never offer the website; only the cards can, and only for the US
// App Store (joinCards in src/lib/joinCards.ts).
//
// Wording: the lines from docs/flock/specs/app-billing-copy.md (approved,
// sections 4 and 9) are used as written; new lines are drafts listed in
// docs/REVIEW_QUEUE.md.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { K, KyaCard, KyaSheet } from "@/components/kya";
import { AppleJoinSheet } from "@/components/flock/AppleJoin";
import { GiftNote } from "@/components/flock/GiftNote";
import { giftCover } from "@/lib/freeTime";
import { KeepMembershipSheet } from "@/components/flock/KeepMembership";
import { ChapterUnread } from "@/components/flock/ChapterUnread";
import { checkChapter } from "@/lib/flockJoin";
import { MembershipCards } from "@/components/flock/MembershipCards";
import { getStoreBillingState, syncMyPurchases } from "@/lib/storeBilling.functions";
import { appMembershipScreen, type PurchaseHold, type StorePlan } from "@/lib/storeBilling";
import { billingDay } from "@/lib/billing";
import { checkoutLink } from "@/lib/checkout";
import { createCheckoutLink } from "@/lib/checkout.functions";
import { joinCards, websiteJoinAllowed } from "@/lib/joinCards";
import { JOIN_PLANS, type Membership, type Period } from "@/lib/joinSettings";
import { FLOCK_CONTACT_EMAIL } from "@/lib/flockGuidelines";
import { useMyEntitlements } from "@/lib/flockData";
import { isWebMembershipEnding, storeMembershipEndsOn } from "@/lib/flockProfile";
import { pickLocale } from "@/lib/i18n/config";
import { buyPackage, configureStore, iapPluginAvailable, loadStorePackages, openStoreSubscriptions, readStorefront, restoreStorePurchases, type StorePackage } from "@/lib/iap";
import { nativePlatform } from "@/lib/nativeApp";

type Notice = "restored" | "nothing" | "pending" | "failed" | "welcome" | "website_failed" | "website_limit" | null;

function trialText(t: ReturnType<typeof useTranslation>["t"], days: number): string {
  if (days >= 28 && days % 30 === 0) return t("flock.store.trialMonths", "{{count}} months free", { count: days / 30 });
  return t("flock.store.trialDays", "{{count}} days free", { count: days });
}

function planLabel(t: ReturnType<typeof useTranslation>["t"], plan: StorePlan): string {
  switch (plan) {
    case "annual": return t("flock.billing.yearlyLabel", "Yearly");
    case "monthly": return t("flock.billing.monthlyLabel", "Monthly");
    case "crew_annual": return t("flock.billing.crewYearlyLabel", "Crew yearly");
    case "crew_monthly": return t("flock.billing.crewMonthlyLabel", "Crew monthly");
  }
}
const yearly = (p: StorePlan) => p === "annual" || p === "crew_annual";

/** What someone sees instead of the plans. The same on iPhone and Android, and
 *  never a website or a price: outside the US, Apple's 3.1.1 and 3.1.3 and
 *  Google's Payments policy don't let an app point people to another way to pay. */
function holdLine(t: ReturnType<typeof useTranslation>["t"], hold: PurchaseHold, day: (iso: string) => string): string {
  switch (hold.kind) {
    case "founder": return t("flock.store.holdFounder", "You have a founding spot, so there's nothing to buy here. Email {{email}} and we'll help you set up your founding membership.", { email: FLOCK_CONTACT_EMAIL });
    case "rescue": return t("flock.store.holdRescue", "Your rescue adoption is confirmed, so there's nothing to buy. Email {{email}} and we'll help you get started.", { email: FLOCK_CONTACT_EMAIL });
    case "rescue_pending": return t("flock.store.holdRescuePending", "Your adoption is being confirmed, usually within a day or two, so there's nothing to buy. Once it's confirmed, we'll add your rescue's free months to your free trial.");
    case "gift_running": return t("flock.store.holdGiftRunning", "Your gift membership covers you until {{date}}, so there's nothing to buy.", { date: day(hold.until) });
    case "gift_coming": return hold.startsAt
      ? t("flock.store.holdGiftComing", "You have a gift membership, so there's nothing to buy. Your gift time starts on {{date}}. Want to join before then? Email {{email}} and we'll help you get in.", { date: day(hold.startsAt), email: FLOCK_CONTACT_EMAIL })
      : t("flock.store.holdGiftNoDate", "You have a gift membership, so there's nothing to buy. Email {{email}} and we'll help you get started.", { email: FLOCK_CONTACT_EMAIL });
    case "unchecked": return t("flock.store.holdUnchecked", "We couldn't check your membership just now. Check your connection and try again.");
  }
}

/** The line, with our email address (when it has one) tappable. */
function HoldText({ text }: { text: string }) {
  const [before, after] = text.split(FLOCK_CONTACT_EMAIL);
  if (after === undefined) return <>{text}</>;
  return <>{before}<a href={`mailto:${FLOCK_CONTACT_EMAIL}`} className="font-[700] underline underline-offset-2" style={{ color: K.forest }}>{FLOCK_CONTACT_EMAIL}</a>{after}</>;
}

export function StoreMembership({ page, soon }: { page: (slot: ReactNode) => ReactNode; soon: ReactNode }) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const platform = nativePlatform() === "android" ? "android" : "ios";
  const apple = platform === "ios";
  const stateFn = useServerFn(getStoreBillingState);
  const syncFn = useServerFn(syncMyPurchases);
  // Always asked afresh, never from the cache: an old answer could offer a
  // purchase to someone who has just claimed a founding spot or a gift, and
  // coming back to this screen is how "try again" works.
  const { data: state, isError, fetchStatus } = useQuery({ queryKey: ["flock", "store-billing"], queryFn: () => stateFn({ data: { platform } }), staleTime: 0, gcTime: 0 });
  const { data: ents } = useMyEntitlements();
  const plugin = iapPluginAvailable();
  const screen = appMembershipScreen({
    enabled: !!state?.enabled,
    pluginAvailable: plugin,
    platform,
    channel: state?.enabled ? state.channel : null,
    hold: state?.enabled ? state.hold : null,
  });

  const [packages, setPackages] = useState<StorePackage[] | null>(null);
  const [choice, setChoice] = useState<StorePlan>("annual");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // The App Store's country: undefined until asked, null when it can't be read.
  const [storefront, setStorefront] = useState<string | null | undefined>(undefined);
  // Set once someone picks Apple on a card: opens the Join with Apple pop-up.
  const [picked, setPicked] = useState<{ membership: Membership; period: Period } | null>(null);

  // "Keep my membership" (backlog 1.25).
  const [keeping, setKeeping] = useState(false);
  const webEnding = screen.kind === "web_member" && isWebMembershipEnding(ents ?? []);
  const storeEnds = screen.kind === "store_member" ? storeMembershipEndsOn(ents ?? []) : null;

  // Join on a US iPhone: checkout, in the phone's own browser (backlog 1.25).
  const linkFn = useServerFn(createCheckoutLink);
  const [link, setLink] = useState<string | null>(null);
  const sent = useRef(false);
  const stillHere = useRef(0);
  const openCheckout = (href: string) => {
    sent.current = true;
    // A new window leaves the app for the default browser (Capacitor hands it
    // to iOS), whichever one that is. Never @capacitor/browser: that opens a
    // Safari window inside the app.
    window.open(href, "_blank");
  };
  // Someone with no chapter chooses one first, as on the website (BillingCardStep).
  // Every way to join from here goes through this, and a check that won't load
  // stops it too. Restoring a purchase they already made doesn't.
  const [unchecked, setUnchecked] = useState<{ plan: StorePlan; go: () => void } | null>(null);
  const withChapter = async (plan: StorePlan, go: () => void) => {
    setBusy(true);
    setNotice(null);
    const chapter = await checkChapter(qc);
    setBusy(false);
    setUnchecked(chapter === "failed" ? { plan, go } : null);
    if (chapter === "needed") { setPicked(null); void navigate({ to: "/flock/join", search: { plan } }); }
    if (chapter === "chosen") go();
  };
  const chapterUnread = unchecked && (
    <ChapterUnread busy={busy} onRetry={() => void withChapter(unchecked.plan, unchecked.go)} onClose={() => { if (!busy) setUnchecked(null); }} />
  );
  const joinOnWebsite = async (membership: Membership, period: Period) => {
    setBusy(true);
    setNotice(null);
    const r = await linkFn({ data: { membership, period } }).catch(() => ({ ok: false as const, reason: "error" as const }));
    setBusy(false);
    if (!r.ok) {
      if (r.reason === "blocked") void qc.invalidateQueries({ queryKey: ["flock"] });
      else setNotice(r.reason === "rate_limited" ? "website_limit" : "website_failed");
      return;
    }
    const href = checkoutLink(window.location.origin, r.code);
    openCheckout(href);
    // iOS can hold back a window that opens a moment after the tap. Still here
    // shortly after: show a button, whose own tap always works.
    stillHere.current = window.setTimeout(() => { if (document.visibilityState === "visible") setLink(href); }, 1200);
  };
  // Back from the browser, maybe as a member: ask again.
  useEffect(() => {
    const back = () => {
      // The browser opened. iOS may hold a timer until they return, so stop it.
      window.clearTimeout(stillHere.current);
      if (document.visibilityState !== "visible" || !sent.current) return;
      sent.current = false;
      setLink(null);
      void qc.invalidateQueries({ queryKey: ["flock"] });
    };
    document.addEventListener("visibilitychange", back);
    return () => { window.clearTimeout(stillHere.current); document.removeEventListener("visibilitychange", back); };
  }, [qc]);

  // Configure RevenueCat for this account, then read the store's own prices.
  useEffect(() => {
    if (!state?.enabled || !plugin || !state.sdkKey) return;
    let live = true;
    (async () => {
      try {
        await configureStore(state.sdkKey!, state.appUserId);
        if (apple && webEnding) void readStorefront().then((c) => { if (live) setStorefront(c); });
        if (screen.kind !== "buy") return;
        if (apple) void readStorefront().then((c) => { if (live) setStorefront(c); });
        const p = await loadStorePackages();
        if (live) { setPackages(p); if (p[0]) setChoice(p[0].plan); }
      } catch {
        if (live) { setLoadFailed(true); setStorefront((c) => c ?? null); }
      }
    })();
    return () => { live = false; };
  }, [state, plugin, screen.kind, apple, webEnding]);

  const after = async () => {
    await syncFn().catch(() => null);
    await qc.invalidateQueries({ queryKey: ["flock"] });
  };
  // Back from Apple's or Google's own page, where they may have kept it.
  const managing = useRef(false);
  useEffect(() => {
    const back = () => {
      if (document.visibilityState !== "visible" || !managing.current) return;
      managing.current = false;
      void syncFn().catch(() => null).then(() => qc.invalidateQueries({ queryKey: ["flock"] }));
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [qc, syncFn]);
  const manageStore = () => { managing.current = true; void openStoreSubscriptions(); };
  const buy = async (pkg: StorePackage | null | undefined) => {
    if (!pkg) return;
    setBusy(true);
    setNotice(null);
    // They may have joined in a browser since this screen opened: ask once more
    // right before Apple's or Google's sheet, so nobody pays twice.
    const fresh = await stateFn({ data: { platform } }).catch(() => null);
    if (!fresh?.enabled || fresh.channel || fresh.hold) {
      if (fresh) { setPicked(null); await qc.invalidateQueries({ queryKey: ["flock"] }); } else setNotice("failed");
      setBusy(false);
      return;
    }
    const r = await buyPackage(pkg).catch(() => "failed" as const);
    if (r === "purchased") { await after(); setPicked(null); setNotice("welcome"); }
    else if (r === "pending") setNotice("pending");
    else if (r === "failed") setNotice("failed");
    setBusy(false);
  };
  // Stays put while Apple is being asked; the same function each time, so the
  // pop-up doesn't reset its Escape key and scroll lock on every render.
  const closeApple = useCallback(() => {
    if (busy) return;
    setPicked(null);
    setNotice(null);
  }, [busy]);
  const restore = async () => {
    setBusy(true);
    setNotice(null);
    const found = await restoreStorePurchases().catch(() => false);
    if (found) { await after(); setNotice("restored"); } else setNotice("nothing");
    setBusy(false);
  };

  const noticeLine: Record<Exclude<Notice, null>, string> = {
    restored: t("flock.store.restored", "Welcome back. Your membership is active again."),
    nothing: apple
      ? t("flock.store.nothingApple", "We couldn't find a Flock membership on this Apple ID. If you joined on the website, sign in with the same account.")
      : t("flock.store.nothingGoogle", "We couldn't find a Flock membership on this Google account. If you joined on the website, sign in with the same account."),
    pending: t("flock.store.pending", "We're waiting for approval. Your membership starts as soon as it's approved."),
    failed: t("flock.store.failed", "Your purchase didn't go through, and you weren't charged. Would you like to try again?"),
    welcome: t("flock.store.welcome", "Welcome to the Flock."),
    website_failed: t("flock.cards.websiteFailed", "We couldn't open checkout just now. Try again in a moment, or join with Apple."),
    website_limit: t("flock.cards.websiteLimit", "You've opened checkout several times in the last hour. Try again a little later, or join with Apple."),
  };
  const Notice = () => (notice ? <p role="status" data-testid={`store-notice-${notice}`} className="m-0 text-[15px] leading-[1.5]" style={{ color: notice === "failed" ? K.red : K.forest }}>{noticeLine[notice]}</p> : null);
  const button = (label: string, onClick: () => void, testid: string, disabled = false) => (
    <button type="button" data-testid={testid} disabled={busy || disabled} onClick={onClick}
      className="min-h-[52px] w-full rounded-full text-[16px] font-[700]" style={{ border: `2px solid ${K.forest}`, background: K.sunflower, color: K.forest, opacity: busy || disabled ? 0.6 : 1 }}>{label}</button>
  );

  // A gift someone who already pays has as well; the holds have their own words.
  const cover = giftCover(ents ?? []);
  const giftNote = cover && (screen.kind === "web_member" || screen.kind === "store_member")
    ? <GiftNote cover={cover} source={screen.kind === "store_member" ? screen.source : "website"} ending={webEnding || !!storeEnds} />
    : null;
  const card = (children: ReactNode) => page(<>{giftNote}<KyaCard className="flex flex-col gap-3 p-5">{children}</KyaCard></>);
  const held = (hold: PurchaseHold) => card(
    <p data-testid={`store-hold-${hold.kind}`} className="m-0 text-[15px] leading-[1.5]" style={{ color: K.ink }}>
      <HoldText text={holdLine(t, hold, (iso) => billingDay(iso, pickLocale(i18n.language)))} /></p>);

  // No answer at all (offline, or the request failed).
  if (!state && (isError || fetchStatus === "paused")) return held({ kind: "unchecked" });
  if (screen.kind === "off") return <>{page(soon)}</>;

  if (screen.kind === "update_app") {
    return card(<p className="m-0 text-[15px] leading-[1.5]" style={{ color: K.ink }}>{apple
      ? t("flock.store.updateApple", "Please update the app to join the Flock from your iPhone.")
      : t("flock.store.updateAndroid", "Please update the app to join the Flock from your phone.")}</p>);
  }
  if (screen.kind === "held") return held(screen.hold);
  if (screen.kind === "web_member") {
    // Only where the App Store lets an app speak of our website (US iPhones).
    // Anywhere else, or when the country can't be read, it's the plain note.
    if (webEnding && websiteJoinAllowed(platform, storefront)) {
      const ends = ents?.find((e) => e.source === "stripe" && e.will_renew === false)?.current_period_end;
      return (
        <>
          {card(
            <>
              <p data-testid="store-web-ending" className="m-0 text-[15px] leading-[1.5]" style={{ color: K.ink }}>
                {ends ? t("flock.account.endsOn", "Your membership ends on {{date}}. You won't be charged again.", { date: billingDay(ends, pickLocale(i18n.language)) }) : t("flock.billing.ends", "Your membership won't renew.")}</p>
              {button(t("flock.account.keep", "Keep my membership"), () => setKeeping(true), "store-web-keep")}
            </>,
          )}
          {keeping && <KeepMembershipSheet via="account" onClose={(changed) => { setKeeping(false); if (changed) void qc.invalidateQueries({ queryKey: ["flock"] }); }} />}
        </>
      );
    }
    return card(<p data-testid="store-web-member" className="m-0 text-[15px] leading-[1.5]" style={{ color: K.ink }}>
      {webEnding
        ? t("flock.store.webMemberEnding", "You canceled your membership, and you won't be charged again. You joined on the Kya & Co. website, so you can keep your membership there if you change your mind.")
        : t("flock.store.webMember", "You pay for your membership on the Kya & Co. website, so you can change your plan or card there.")}</p>);
  }
  if (screen.kind === "store_member") {
    const isApple = screen.source === "apple";
    return card(
      <>
        <p className="m-0 text-[15px] leading-[1.5]" style={{ color: K.ink }}>{isApple ? t("flock.store.payApple", "You pay through Apple.") : t("flock.store.payGoogle", "You pay through Google Play.")}</p>
        {screen.mismatched ? (
          <p data-testid="store-other-store" className="m-0 text-[15px] leading-[1.5]" style={{ color: K.ink }}>{storeEnds
            ? isApple
              ? t("flock.keep.whereApple", "You joined with Apple, so you can keep it in Settings on your iPhone.")
              : t("flock.keep.whereGoogle", "You joined with Google Play, so you can keep it in the Play Store app on your phone.")
            : isApple
            ? t("flock.store.otherApple", "Your membership is with Apple, so you can change your plan or cancel in Settings on your iPhone or iPad.")
            : t("flock.store.otherGoogle", "Your membership is with Google Play, so you can change your plan or cancel in the Play Store on your Android phone.")}</p>
        ) : (
          <>
            {button(storeEnds
              ? isApple ? t("flock.keep.settings", "Keep it in iPhone Settings") : t("flock.keep.play", "Keep it in Google Play")
              : isApple ? t("flock.store.manageSettings", "Manage in Settings") : t("flock.store.managePlay", "Manage in Google Play"), manageStore, "store-manage")}
            <p className="m-0 text-[13px] leading-[1.45]" style={{ color: K.quiet }}>{isApple
              ? t("flock.store.manageAppleLine", "Apple handles your payment, so you can change your plan or cancel in your iPhone's Settings.")
              : t("flock.store.manageGoogleLine", "Google Play handles your payment, so you can change your plan or cancel in the Play Store.")}</p>
          </>
        )}
        <Notice />
        {notice === "welcome" && <Link to="/flock" className="text-[15px] font-[700] underline" style={{ color: K.moss }}>{t("flock.billing.backToFlock", "Back to the Flock")}</Link>}
      </>,
    );
  }

  // The membership cards, and the Join with Apple pop-up for the one picked.
  // `join` can be missing when a page newer than the server asks during a release.
  const join = state?.enabled ? state.join : undefined;
  if (apple && join) {
    const cards = storefront === undefined ? null : joinCards({ platform, storefront, packages, layout: join.layout, trials: join.trials });
    if (cards) {
      const withApple = (membership: Membership, period: Period) => void withChapter(JOIN_PLANS[membership][period], () => setPicked({ membership, period }));
      return (
        <>
          <MembershipCards view={cards} busy={busy} notice={picked ? null : <Notice />} onApple={withApple} onRestore={() => void restore()}
            onJoin={cards.website ? (m, p) => void withChapter(JOIN_PLANS[m][p], () => void joinOnWebsite(m, p)) : withApple} />
          {link && (
            <KyaSheet onClose={() => setLink(null)} closeLabel={t("flock.region.close", "Close")}
              title={<h2 className="m-0 text-[22px] font-[700] leading-[1.2]" style={{ color: "#1a1a1a" }}>{t("flock.cards.continueTitle", "Continue in your browser")}</h2>}>
              <p className="m-0 mb-5 text-[16px] leading-[1.5]" style={{ color: "#1a1a1a" }}>{t("flock.cards.continueLine", "Our secure checkout opens in your browser.")}</p>
              <button type="button" data-testid="join-continue" onClick={() => openCheckout(link)} className="min-h-[52px] w-full rounded-full px-4 text-[17px] font-[700]" style={{ background: K.sunflower, color: "#1a1a1a", border: 0 }}>{t("flock.cards.continue", "Open checkout")}</button>
            </KyaSheet>
          )}
          {chapterUnread}
          {picked && !unchecked && (
            <AppleJoinSheet membership={picked.membership} period={picked.period} packages={packages} trials={join.trials} loadFailed={loadFailed} busy={busy}
              notice={notice ? <Notice /> : null} onClose={closeApple} onBuy={(p) => void withChapter(p.plan, () => void buy(p))} />
          )}
        </>
      );
    }
    if (storefront === undefined || (!packages && !loadFailed)) return card(<p className="m-0 text-[15px]" style={{ color: K.quiet }}>{t("flock.join.loading", "Loading")}</p>);
  }

  // The plan list: Android, and an iPhone whose cards couldn't be shown.
  const pkg = packages?.find((p) => p.plan === choice) ?? null;
  const disclosure = pkg
    ? pkg.trialDays
      ? (yearly(pkg.plan)
        ? t("flock.store.discloseTrialYearly", "{{trial}}, then {{price}} a year. It renews automatically until you cancel, and you can cancel anytime before the trial ends to pay nothing.", { trial: trialText(t, pkg.trialDays), price: pkg.priceString })
        : t("flock.store.discloseTrialMonthly", "{{trial}}, then {{price}} a month. It renews automatically until you cancel, and you can cancel anytime before the trial ends to pay nothing.", { trial: trialText(t, pkg.trialDays), price: pkg.priceString }))
      : (yearly(pkg.plan)
        ? t("flock.store.discloseYearly", "You'll pay {{price}} a year, and it renews automatically until you cancel.", { price: pkg.priceString })
        : t("flock.store.discloseMonthly", "You'll pay {{price}} a month, and it renews automatically until you cancel.", { price: pkg.priceString }))
    : null;
  return card(
    <>
      <h2 className="m-0 text-[20px] font-[700]" style={{ color: K.forest }}>{t("flock.billing.pickMembership", "Pick your membership")}</h2>
      {loadFailed && <p role="alert" className="m-0 text-[15px]" style={{ color: K.red }}>{t("flock.store.loadFailed", "We couldn't load the plans from the store. Check your connection and try again.")}</p>}
      {!packages && !loadFailed && <p className="m-0 text-[15px]" style={{ color: K.quiet }}>{t("flock.join.loading", "Loading")}</p>}
      {packages?.map((p) => (
        <button key={p.plan} type="button" data-testid={`store-plan-${p.plan}`} aria-pressed={p.plan === choice} onClick={() => setChoice(p.plan)}
          className="flex min-h-[56px] items-center justify-between rounded-2xl px-4 text-left" style={{ border: `2px solid ${p.plan === choice ? K.forest : K.line}`, background: "#fff" }}>
          <span className="flex flex-col">
            <span className="text-[16px] font-[700]" style={{ color: K.forest }}>{planLabel(t, p.plan)}</span>
            {p.trialDays ? <span className="text-[13px]" style={{ color: K.moss }}>{trialText(t, p.trialDays)}</span> : null}
          </span>
          <span className="text-[16px] font-[700]" style={{ color: K.forest }}>{yearly(p.plan) ? t("flock.store.perYear", "{{price}}/yr", { price: p.priceString }) : t("flock.store.perMonth", "{{price}}/mo", { price: p.priceString })}</span>
        </button>
      ))}
      <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[14px] leading-[1.45]" style={{ color: K.ink }}>
        <li>{pkg?.trialDays
          ? (apple ? t("flock.store.howTrialApple", "Start your free trial with your Apple ID. Apple won't charge you until it ends.") : t("flock.store.howTrialGoogle", "Start your free trial with your Google Play account. Google won't charge you until it ends."))
          : (apple ? t("flock.store.howTodayApple", "Start with your Apple ID. Apple charges your first payment today.") : t("flock.store.howTodayGoogle", "Start with your Google Play account. Google charges your first payment today."))}</li>
        <li>{t("flock.store.howRenews", "Your membership renews automatically at the same price until you cancel.")}</li>
        <li>{apple
          ? t("flock.store.howCancelApple", "You can cancel anytime in your iPhone's Settings. Tap your name, then Subscriptions, at least a day before it renews.")
          : t("flock.store.howCancelGoogle", "You can cancel anytime in the Play Store. Tap your profile picture, then Payments and subscriptions, at least a day before it renews.")}</li>
      </ul>
      {button(apple ? t("flock.store.continueApple", "Continue with Apple") : t("flock.store.continueGoogle", "Continue with Google Play"), () => { if (pkg) void withChapter(pkg.plan, () => void buy(pkg)); }, "store-buy", !pkg)}
      {chapterUnread}
      {disclosure && <p data-testid="store-disclosure" className="m-0 text-[13px] leading-[1.45]" style={{ color: K.quiet }}>{disclosure}</p>}
      <Notice />
      {notice === "welcome" && <button type="button" onClick={() => void navigate({ to: "/flock" })} className="text-[15px] font-[700] underline" style={{ color: K.moss, background: "none", border: 0 }}>{t("flock.billing.backToFlock", "Back to the Flock")}</button>}
      <p className="m-0 text-[13px] leading-[1.45]" style={{ color: K.quiet }}>{apple ? t("flock.store.payWithApple", "You'll pay with your Apple ID.") : t("flock.store.payWithGoogle", "You'll pay with your Google Play account.")}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[14px] font-[700]">
        <button type="button" data-testid="store-restore" disabled={busy} onClick={() => void restore()} style={{ color: K.moss, background: "none", border: 0, padding: 0, minHeight: 44 }}>{t("flock.store.restore", "Restore purchases")}</button>
        <Link to="/terms" style={{ color: K.moss, minHeight: 44, display: "inline-flex", alignItems: "center" }}>{t("flock.store.terms", "Terms of Use")}</Link>
        <Link to="/privacy" style={{ color: K.moss, minHeight: 44, display: "inline-flex", alignItems: "center" }}>{t("flock.store.privacy", "Privacy Policy")}</Link>
      </div>
    </>,
  );
}
