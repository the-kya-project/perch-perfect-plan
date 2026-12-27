// What a removed Flock member sees (backlog 2.14, mockups 9 to 12 in
// docs/flock/mockups/removing-members/): the removed screen in place of every
// /flock page, "Open my journeys" (their own household's journeys and nothing
// else), the refused gift on /redeem, and the screen for an account that uses
// a removed member's email address. The database refuses all of it anyway
// (20261224210000); these explain it.
import { useEffect, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { K, KyaBackRow, KyaBody, KyaCard, KyaHeader, KyaHeading, KyaPage, KyaPrimaryButton, KyaSecondaryButton, KyaTitle } from "@/components/kya";
import { FlockEmpty } from "@/components/flock/FlockChips";
import { FlockSubPage } from "@/components/flock/FlockSubPage";
import { YourJourneyRow } from "@/components/flock/YourJourneyRow";
import { FromTheTeam, Rich } from "@/components/flock/StandingParts";
import { Route as RouteIcon } from "lucide-react";
import { rememberMode } from "@/lib/flock";
import { FLOCK_CONTACT_EMAIL } from "@/lib/flockGuidelines";
import { FLOCK_DESK_PAGE } from "@/lib/flockNav";
import { doorFor, noteAttempt, removedPath, standingDay, type EmailBlocked, type Removed, type StoreSource } from "@/lib/flockStanding";
import { useYourJourneys } from "@/lib/journeyData";
import { sortYourJourneys } from "@/lib/journeys";
import { membershipLine, money } from "@/lib/removalRefund";
import { nativePlatform } from "@/lib/nativeApp";

const P = "m-0 text-[15px] leading-[1.5]";

/** Everything under /flock for someone who can't use it. */
export function BarredFlock({ standing, pathname, children }: { standing: Removed | EmailBlocked; pathname: string; children: ReactNode }) {
  // Reopening the app goes to their birds, never back to this screen.
  useEffect(() => { rememberMode("care"); }, [pathname]);
  const door = doorFor(pathname);
  useEffect(() => { if (door) void noteAttempt(door).catch(() => {}); }, [door]);
  if (standing.state === "email_blocked") return <BarredPage title={<BlockedTitle />}><EmailBlockedBody store={standing.store} /></BarredPage>;
  const own = removedPath(pathname);
  if (own === "journey") return <>{children}</>;
  if (own === "list") return <MyJourneys />;
  return <BarredPage title={<RemovedTitle />}><RemovedBody s={standing} /></BarredPage>;
}

function BarredPage({ title, children }: { title: ReactNode; children: ReactNode }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <KyaPage>
      <KyaHeader className={`${FLOCK_DESK_PAGE} desk:text-center`}>
        <div className="desk:hidden"><KyaBackRow label={t("headers.back", "Back")} onBack={() => void navigate({ to: "/dashboard" })} /></div>
        <KyaTitle title={title} />
      </KyaHeader>
      <KyaBody className={FLOCK_DESK_PAGE}>{children}</KyaBody>
    </KyaPage>
  );
}

const RemovedTitle = () => <>{useTranslation().t("flock.standing.removed.title", "You've been removed from the Flock")}</>;
export const BlockedTitle = () => <>{useTranslation().t("flock.standing.blocked.title", "This account can't join the Flock")}</>;

function BackToBirds() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return <KyaPrimaryButton onClick={() => { rememberMode("care"); void navigate({ to: "/dashboard" }); }}>{t("flock.standing.backToBirds", "Back to my birds")}</KyaPrimaryButton>;
}

function RemovedBody({ s }: { s: Removed }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const date = standingDay(s.content_due_at, i18n.language, true);
  const one = s.birds === 1;
  const content = s.content_deleted
    ? s.has_journeys
      ? t("flock.standing.removed.contentGone", "Your posts and comments, and the comments and reactions on your journeys, have been deleted for good.")
      : t("flock.standing.removed.contentGoneNoJourneys", "Your posts and comments have been deleted for good.")
    : s.has_journeys
      ? t("flock.standing.removed.content", "Your posts, comments and shared journeys are no longer visible. Your posts and comments, and the comments and reactions on your journeys, will be deleted for good on {{date}}, unless the Kya team lets you back in.", { date })
      : t("flock.standing.removed.contentNoJourneys", "Your posts and comments are no longer visible. They'll be deleted for good on {{date}}, unless the Kya team lets you back in.", { date });
  return (
    <div className="flex flex-col gap-4" data-testid="removed-screen" style={{ color: K.ink }}>
      <KyaCard className="flex flex-col gap-3.5 p-5">
        <FromTheTeam reason={s.reason} />
        <p className={P}><Rich text={content} bold={[date]} /></p>
        {s.has_journeys && (
          <p className={P}>
            <b style={{ color: K.forest }}>{one ? t("flock.standing.removed.journeysLeadOne", "Your journeys stay with your bird.") : t("flock.standing.removed.journeysLead", "Your journeys stay with your birds.")}</b>{" "}
            {t("flock.standing.removed.journeys", "They're \"Just me\" now, so only you and your household can see them.")}
          </p>
        )}
        <p className={P}>{t("flock.standing.removed.rejoin", "This account can't rejoin the Flock until the Kya team lets you back in.")}</p>
        <p className={P}><Rich text={t("flock.standing.appeal", "Think we got this wrong? Write to {{email}} and we'll take another look.", { email: FLOCK_CONTACT_EMAIL })} /></p>
      </KyaCard>
      <WebMembership s={s} />
      {s.store && <StoreSteps store={s.store} />}
      <section className="flex flex-col gap-1.5 rounded-[20px] p-5" style={{ background: K.limeLight }}>
        <KyaHeading size={20}><span style={{ color: K.forest }}>
          {s.birds === 0 ? t("flock.standing.blocked.careTitle", "The care app is yours to use")
            : one ? t("flock.standing.removed.birdsTitleOne", "Your bird is still here") : t("flock.standing.removed.birdsTitle", "Your birds are still here")}
        </span></KyaHeading>
        <p className={P}>
          {t("flock.standing.removed.birds", "Your care plans, records, household and sits haven't changed, and the care app is still free.")}
          {s.has_journeys && <>{" "}{t("flock.standing.removed.birdsJourneys", "All your journeys are under \"Open my journeys\".")}</>}
        </p>
      </section>
      <BackToBirds />
      {s.has_journeys && <KyaSecondaryButton className="min-h-[52px] w-full" onClick={() => void navigate({ to: "/flock/journeys" })}>{t("flock.standing.removed.openJourneys", "Open my journeys")}</KyaSecondaryButton>}
    </div>
  );
}

function WebMembership({ s }: { s: Removed }) {
  const { t, i18n } = useTranslation();
  const line = membershipLine(s.web);
  if (!line) return null;
  const amount = "cents" in line ? money(line.cents, line.currency, i18n.language) : "";
  const text = {
    part: () => t("flock.standing.money.part", "It's canceled, and you won't be charged again. We'll refund the part you haven't used, {{amount}}, to the card you paid with.", { amount }),
    full: () => t("flock.standing.money.full", "It's canceled, and you won't be charged again. We'll refund your last payment in full, {{amount}}, to the card you paid with.", { amount }),
    rest: () => t("flock.standing.money.rest", "It's canceled, and you won't be charged again. We'll refund the rest of your last payment, {{amount}}, to the card you paid with.", { amount }),
    total: () => t("flock.standing.money.total", "It's canceled, and you won't be charged again. We'll refund {{amount}} to the card you paid with.", { amount }),
    canceled: () => t("flock.standing.money.canceled", "It's canceled, and you won't be charged again."),
    unconfirmed: () => t("flock.standing.money.unconfirmed", "We're canceling it, and we'll refund anything you're charged in the meantime."),
    trial: () => t("flock.standing.money.trial", "Your free trial has ended, and you won't be charged."),
  }[line.kind]();
  return (
    <div data-testid="removed-membership" data-kind={line.kind}><KyaCard className="flex flex-col gap-1.5 p-5">
      <KyaHeading size={20}><span style={{ color: K.forest }}>{t("flock.standing.money.title", "Your membership")}</span></KyaHeading>
      <p className={P}>{text}</p>
    </KyaCard></div>
  );
}

const STORE_URL = { apple: "https://apps.apple.com/account/subscriptions", google: "https://play.google.com/store/account/subscriptions" } as const;

/** The phone's own subscription settings in that store's app, else its page. */
async function openSubscriptions(store: StoreSource) {
  const native = nativePlatform();
  if (native === (store === "apple" ? "ios" : "android")) {
    const { openStoreSubscriptions } = await import("@/lib/iap");
    await openStoreSubscriptions();
  } else window.open(STORE_URL[store], "_blank", "noopener");
}

/** Apple and Google memberships: only the person who bought one can cancel it. */
function StoreSteps({ store }: { store: StoreSource }) {
  const { t } = useTranslation();
  const apple = store === "apple";
  const link = (text: string, label: string, href: string) => {
    const [before, after] = text.split(label);
    return <>{before}<a href={href} target="_blank" rel="noreferrer" className="break-words font-[700]" style={{ color: K.forest }}>{label}</a>{after}</>;
  };
  const history = t("flock.standing.store.googleHistory", "your Google Play order history");
  return (
    <div data-testid="removed-store" data-store={store}><KyaCard className="flex flex-col gap-3 p-5">
      <KyaHeading size={20}><span style={{ color: K.forest }}>{apple ? t("flock.standing.store.appleTitle", "Cancel your membership with Apple") : t("flock.standing.store.googleTitle", "Cancel your membership with Google Play")}</span></KyaHeading>
      <p className={P}>{apple
        ? t("flock.standing.store.appleBody", "You joined through the App Store, so only you can cancel it. Until you do, Apple will keep charging you.")
        : t("flock.standing.store.googleBody", "You joined through Google Play, so you'll need to cancel it there. Until you do, Google will keep charging you.")}</p>
      <ol className="m-0 flex list-decimal flex-col gap-1.5 pl-6 text-[15px] leading-[1.5]">
        <li>{apple ? t("flock.standing.store.apple1", "Open Settings on your iPhone, tap your name, then Subscriptions.") : t("flock.standing.store.google1", "Open Google Play, tap your profile picture, then Payments & subscriptions, then Subscriptions.")}</li>
        <li>{apple ? t("flock.standing.store.apple2", "Tap Kya & Co., then Cancel Subscription.") : t("flock.standing.store.google2", "Tap Kya & Co., then Cancel subscription.")}</li>
        <li>{apple
          ? link(t("flock.standing.store.apple3", "Ask Apple for a refund at {{link}}. Apple decides whether to give one.", { link: "reportaproblem.apple.com" }), "reportaproblem.apple.com", "https://reportaproblem.apple.com")
          : link(t("flock.standing.store.google3", "Ask Google for a refund at {{link}}. Google decides whether to give one.", { link: history }), history, "https://play.google.com/store/account/orderhistory")}</li>
      </ol>
      <KyaSecondaryButton className="w-full" onClick={() => void openSubscriptions(store).catch(() => {})}>{t("flock.standing.store.open", "Open my subscriptions")}</KyaSecondaryButton>
    </KyaCard></div>
  );
}

/** An account using a removed member's email address. Says the address can't
 *  join, never that someone was removed. */
export function EmailBlockedBody({ store = null }: { store?: StoreSource | null }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-4" data-testid="email-blocked" style={{ color: K.ink }}>
      <KyaCard className="flex flex-col gap-3.5 p-5">
        <p className={P}>{t("flock.standing.blocked.line", "The email address on this account can't be used to join the Flock.")}{!store && <>{" "}{t("flock.standing.blocked.notCharged", "You haven't been charged.")}</>}</p>
        <p className={P}><Rich text={t("flock.standing.blocked.question", "If you have a question about this, write to {{email}}.", { email: FLOCK_CONTACT_EMAIL })} /></p>
      </KyaCard>
      {store && <StoreSteps store={store} />}
      <section className="flex flex-col gap-1.5 rounded-[20px] p-5" style={{ background: K.limeLight }}>
        <KyaHeading size={20}><span style={{ color: K.forest }}>{t("flock.standing.blocked.careTitle", "The care app is yours to use")}</span></KyaHeading>
        <p className={P}>{t("flock.standing.blocked.care", "Care plans, weight, health checks and sits all work as usual, for free.")}</p>
      </section>
      <BackToBirds />
    </div>
  );
}

/** /redeem, for a removed member: refused before the code is used. */
export function GiftRefusedBody() {
  const { t } = useTranslation();
  const lead = t("flock.standing.gift.unused", "The code hasn't been used.");
  return (
    <div className="flex flex-col gap-4" data-testid="gift-refused" style={{ color: K.ink }}>
      <KyaCard className="flex flex-col gap-3.5 p-5">
        <p className={P}>
          {t("flock.standing.gift.line", "You were removed from the Flock, so this account can't redeem a gift.")}{" "}
          <b style={{ color: K.forest }}>{lead}</b>{" "}
          {t("flock.standing.gift.still", "It still works for someone else, or the person who bought it can ask us about a refund.")}
        </p>
        <Link to="/flock" className="inline-flex min-h-[44px] items-center self-start text-[15px] font-[700] underline underline-offset-4" style={{ color: K.forest }}>{t("flock.standing.gift.why", "Read why you were removed")}</Link>
        <p className={P}><Rich text={t("flock.standing.gift.questions", "Questions? Write to {{email}}.", { email: FLOCK_CONTACT_EMAIL })} /></p>
      </KyaCard>
      <BackToBirds />
    </div>
  );
}

/** "Open my journeys": the household's own, and no community content. */
function MyJourneys() {
  const { t } = useTranslation();
  const { data: yours, isLoading } = useYourJourneys();
  const list = sortYourJourneys(yours ?? []);
  return (
    <FlockSubPage title={t("flock.journeys.yours.title", "Your journeys")} line={t("flock.standing.journeys.line", "Only you and your household can see these.")} fallback="/flock">
      <div className="flex flex-col gap-2" data-testid="removed-journeys">
        {list.map((j) => <YourJourneyRow key={j.id} j={j} />)}
        {!isLoading && list.length === 0 && <FlockEmpty icon={<RouteIcon className="size-6" />} title={t("flock.journeys.empty.forYouTitle", "No journeys yet")}>{null}</FlockEmpty>}
      </div>
    </FlockSubPage>
  );
}
