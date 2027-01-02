import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Gift, Loader2, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { K, KyaHeading, KyaLink, KyaSecondaryButton } from "@/components/kya";
import { FlockSection, RegionSheet } from "@/components/flock/FlockPeople";
import { chapterLine, FLOCK_DESK_PAGE } from "@/lib/flockNav";
import { defaultDisplayName, memberNameProblem } from "@/lib/flockProfile";
import { MemberNameField } from "@/components/flock/MemberName";
import { useCareName, useRegions } from "@/lib/flockData";
import { FLOCK_ACCESS_QUERY, FLOCK_NAME_QUERY, FOUNDING_REGION_QUERY, afterJoin, agreeAndJoin, isChoosing, isWaitingForOpening, joinErrorKind, membershipsClosed, trackJoined } from "@/lib/flockJoin";
import { isNativeApp } from "@/lib/nativeApp";
import { useServerFn } from "@tanstack/react-start";
import { getBillingState } from "@/lib/billing.functions";
import { BillingCardStep } from "@/components/flock/BillingCardStep";
import { CHECKOUT_CHOICES, cardStep, type CheckoutChoice } from "@/lib/billing";
import { joinSource } from "@/lib/flockAnalytics";
import { BetaCodeCard } from "@/components/flock/BetaCode";
import { RescueWait } from "@/components/flock/RescueWait";
import { RESCUE_MONTHS, rescueStep, useMyRescue, type MyRescue } from "@/lib/flockRescue";

// Join the Flock (payments plan build C). Reached from the care app's
// Community button, the Flock layout (anyone who hasn't joined, or hasn't
// agreed to the current guidelines), and links in email, on the website, on
// the founding page and after redeeming a gift (?source=…).
//
// Two steps at one address (Brittany, Dec 28, 2026). First your chapter and
// "I'm 18 or older". The community guidelines are agreed in the walk-through
// (/flock/agree), which the layout shows before this; there's no second
// checkbox here. Someone with no name on their care profile, or whose stored
// community name was made from their email, also gives the name members will
// see. That records both and calls flock_join(). Then, for someone
// with no membership, the memberships (BillingCardStep): nothing starts until
// they confirm one, and leaving partway brings them back to that step.
//
// Founders see their founding price and approved adopters their free months in
// place of the cards; a gift already running lets them straight in. Someone who
// has a membership only finishes the first step, and "Go to the community" can
// never start or change one. Someone who joins before opening day sees when it
// opens. In the apps, the second step is Membership (Apple or Google).
//
// "Have a rescue code?" (backlog 1.16) is on both steps, and opens
// /flock/rescue. Once a code is sent, the card says where it stands instead.
// Founders don't see it. A link may carry ?plan= (monthly, annual,
// crew_monthly, crew_annual), which opens that confirmation, and ?promo= (a
// Stripe promotion code); a code that doesn't work is left off, and they're told.
type Search = { source?: string; plan?: CheckoutChoice; promo?: string };

export const Route = createFileRoute("/_authenticated/flock/join")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(typeof s.source === "string" ? { source: joinSource(s.source) } : {}),
    ...(typeof s.plan === "string" && (CHECKOUT_CHOICES as readonly string[]).includes(s.plan) ? { plan: s.plan as CheckoutChoice } : {}),
    ...(typeof s.promo === "string" && s.promo.length <= 60 ? { promo: s.promo } : {}),
  }),
  component: FlockJoin,
});

function FlockJoin() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { source, plan, promo } = Route.useSearch();
  const { data: access, isLoading } = useQuery(FLOCK_ACCESS_QUERY);
  const { data: regions } = useRegions();
  const { data: care, isLoading: careLoading } = useCareName();
  // No name yet, or one made from their email: ask here (Dec 29, 2026).
  const { data: nameNeeded, isLoading: nameLoading } = useQuery(FLOCK_NAME_QUERY);
  const suggested = defaultDisplayName(care?.first_name, care?.full_name);
  const askName = nameNeeded ?? !suggested;
  const [typed, setTyped] = useState<string | null>(null);
  const name = askName ? typed ?? suggested : suggested;
  const { data: rescue } = useMyRescue();

  // A founder chose their region with their spot: it's filled in, and they can change it.
  const { data: claimed } = useQuery(FOUNDING_REGION_QUERY);
  const [picked, setRegion] = useState<string | null>(null);
  const region = picked ?? (regions?.some((x) => x.slug === claimed) ? claimed! : null);
  const [picking, setPicking] = useState(false);
  const [adult, setAdult] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Continued without "I'm 18 or older". Only ever on this screen: nothing is saved or sent.
  const [notAdult, setNotAdult] = useState(false);
  // On the way out, so nothing half-updated shows for a moment.
  const [leaving, setLeaving] = useState(false);

  const done = !!access && access.agreed && access.member_now && !access.is_admin;
  const waiting = isWaitingForOpening(access);
  // Already in (a member who has agreed): straight to the Flock.
  useEffect(() => { if (done) void navigate({ to: "/flock", replace: true }); }, [done, navigate]);

  // The second step.
  const choosing = isChoosing(access);
  // Read after mount, so the server render and the first browser render match.
  const [native, setNative] = useState<boolean | null>(null);
  useEffect(() => setNative(isNativeApp()), []);
  const stateFn = useServerFn(getBillingState);
  const billing = useQuery({ queryKey: ["flock", "billing"], enabled: !!access && !access.has_membership && native === false, queryFn: () => stateFn() });
  const card = billing.data?.enabled ? cardStep(billing.data, false).kind : null;
  const onCards = card === "start" || card === "rescue" || card === "beta" || card === "gift";
  // The apps' second step, a paused membership or one with Apple or Google.
  const toMembership = choosing && !leaving && (native === true || (card !== null && !onCards));
  useEffect(() => { if (toMembership) void navigate({ to: "/flock/you/membership", replace: true }); }, [toMembership, navigate]);

  // Their free months start once the code is approved, so they can't join yet.
  const rescueWaiting = rescueStep(rescue) === "pending" && !access?.has_membership;
  const r = regions?.find((x) => x.slug === region);

  // Read access again, then go where it says. A membership that starts on
  // opening day stays here, on the waiting screen.
  const goOn = async () => {
    setLeaving(true);
    await qc.invalidateQueries({ queryKey: ["flock"] });
    const to = afterJoin(await qc.fetchQuery({ ...FLOCK_ACCESS_QUERY, staleTime: 0 }));
    if (to) void navigate({ to, replace: true });
    else setLeaving(false);
  };

  const join = async () => {
    if (!region) { setError(t("flock.join.needRegion", "Choose your chapter first.")); return; }
    if (askName && memberNameProblem(name)) { setError(t("flock.name.needed", "Enter the name you'd like members to see.")); return; }
    if (!adult) { setError(null); setNotAdult(true); return; }
    setSaving(true);
    setError(null);
    try {
      const result = await agreeAndJoin({ region, displayName: name, adult, source });
      if (result === "member") { await goOn(); return; }
      // No membership yet: reading access again brings up the second step.
      await qc.invalidateQueries({ queryKey: ["flock"] });
      setSaving(false);
    } catch (e) {
      const kind = joinErrorKind(e);
      setError(
        kind === "not_open" || kind === "closed" ? t("flock.join.notOpen", "The Flock isn't open to new members yet.")
          : kind === "guidelines_outdated" ? t("flock.join.outdated", "The guidelines have just changed. Reload the page to read the new version.")
          : kind === "name_required" ? t("flock.name.needed", "Enter the name you'd like members to see.")
          : t("flock.join.error", "We couldn't save that. Check your connection and try again."),
      );
      setSaving(false);
    }
  };

  if (isLoading || nameLoading || careLoading || !access || done || leaving || toMembership || (choosing && (native === null || billing.isLoading))) {
    return (
      <div className="grid min-h-[100dvh] place-items-center" style={{ background: K.forest }} role="status" aria-label={t("flock.join.loading", "Loading")}>
        <Loader2 className="size-8 animate-spin text-white" />
      </div>
    );
  }

  if (waiting) return <JoinWaiting opensAt={access.opens_at} />;

  if (choosing && onCards) {
    const joined = () => { trackJoined(source); void goOn(); };
    return (
      <BillingCardStep returned={false} page={() => null} soon={null}
        join={{ plan, promo, below: <RescueCard rescue={rescue} />, onBack: () => void navigate({ to: "/dashboard" }), onJoined: joined }} />
    );
  }
  // Saved, but there's nothing to join: billing is off, or couldn't be read.
  const stuck = !choosing ? null
    : membershipsClosed(billing.data) ? t("flock.join.notOpen", "The Flock isn't open to new members yet.")
    : billing.isError ? t("flock.confirm.unread", "We couldn't load this just now. Nothing has started. Check your connection and try again.") : null;

  return (
    <div className="min-h-[100dvh]" style={{ background: K.mist }} data-testid="flock-join">
      <header className="text-white" style={{ background: K.forest }}>
        <div className={`mx-auto max-w-md px-5 pb-[46px] pt-[calc(env(safe-area-inset-top)+18px)] ${FLOCK_DESK_PAGE}`}>
          <Link to="/dashboard" className="inline-flex min-h-[44px] items-center text-[15px] font-[700] underline underline-offset-4" style={{ color: "#fff" }}>
            {t("flock.join.back", "Back to my birds")}
          </Link>
          <KyaHeading as="h1" size={30} className="mt-3 text-white">
            {access.has_membership ? t("flock.join.titleMember", "Before you go in") : t("flock.join.title", "Join the Flock")}
          </KyaHeading>
          <p className="m-0 mt-2 text-[15px] leading-[1.5]" style={{ color: K.paleGreen }}>
            {access.has_membership
              ? t("flock.join.lineChapter", "Choose your chapter, confirm you're 18 or older, and you're in.")
              : t("flock.join.lineNext", "Choose your chapter and confirm you're 18 or older. Your membership comes next.")}
          </p>
        </div>
      </header>
      <main className={`relative mx-auto -mt-[26px] flex max-w-md flex-col gap-4 rounded-t-[26px] px-4 pb-[calc(env(safe-area-inset-bottom)+28px)] pt-5 ${FLOCK_DESK_PAGE}`} style={{ background: K.mist }}>
        <FlockSection title={t("flock.setup.chapter", "Your chapter")} hint={t("flock.setup.chapterHint", "Members see your region, never your address.")}>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[16px] font-[700]" data-testid="join-region" style={{ color: K.forest }}>
              {r ? chapterLine(r.name, r.states, t) : t("flock.join.noRegion", "Not chosen yet")}
            </span>
            <KyaLink onClick={() => setPicking(true)}>{r ? t("flock.setup.change", "Change") : t("flock.join.choose", "Choose")}</KyaLink>
          </div>
        </FlockSection>

        {askName && <MemberNameField value={name} onChange={setTyped} touched={typed !== null} />}

        <div className="flex flex-col gap-2 rounded-[20px] bg-white px-4 py-3">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-[15.5px] font-[700]" style={{ color: K.forest }}>
            <input type="checkbox" checked={adult} onChange={(e) => { setAdult(e.target.checked); setNotAdult(false); }} data-testid="join-adult"
              className="size-5 shrink-0" style={{ accentColor: K.forest }} />
            {t("flock.join.adult", "I'm 18 or older")}
          </label>
        </div>
        <Link to="/flock/guidelines" data-testid="join-guidelines-link"
          className="inline-flex min-h-[44px] items-center text-[15px] font-[700]" style={{ color: K.moss }}>
          {t("flock.join.readGuidelines", "Read the community guidelines →")}
        </Link>

        {notAdult && (
          <section role="status" data-testid="join-not-adult" className="flex flex-col gap-4 rounded-[20px] p-5" style={{ background: K.lime, color: K.forest }}>
            <p className="m-0 text-[15.5px] leading-[1.5]">
              {t("flock.join.notAdult", "The Flock is for adults right now, but we're working on a way for teens to join. You can use the free Kya & Co. care app with your bird today. And if a parent or guardian joins, they can share your bird's journey with the Flock.")}
            </p>
            <KyaSecondaryButton onClick={() => void navigate({ to: "/dashboard" })}>{t("founding.toApp", "Go to Kya & Co.")}</KyaSecondaryButton>
          </section>
        )}
        {(error ?? stuck) && <p role="alert" data-testid="join-error" className="m-0 text-[15px]" style={{ color: K.red }}>{error ?? stuck}</p>}
        {rescueWaiting ? <RescueWait state="pending" months={rescue?.months} returning={rescue?.added_to === "membership"} /> : <button
          type="button"
          onClick={() => void join()}
          disabled={saving || (askName && !!memberNameProblem(name))}
          data-testid="join-submit"
          className="inline-flex min-h-[52px] w-full items-center justify-center rounded-full border-2 px-6 text-[16px] font-[700] active:scale-[0.99] disabled:opacity-50"
          style={{ background: K.sunflower, borderColor: K.forest, color: K.forest }}
        >
          {saving ? t("flock.setup.saving", "Saving…")
            : access.has_membership ? t("flock.join.goIn", "Go to the community") : t("flock.join.next", "Continue")}
        </button>}
        {!access.has_membership && !rescueWaiting && billing.data?.enabled && !billing.data.trialUsed && <BetaCodeCard beta={billing.data.beta} />}
        <RescueCard rescue={rescue} hidden={rescueWaiting || (access.has_membership && !rescue?.status)} />
        <TermsAndPrivacy />
      </main>

      {picking && regions && (
        <RegionSheet regions={regions} value={region} onClose={() => setPicking(false)} onPick={(s) => { setRegion(s); setPicking(false); }} />
      )}
    </div>
  );
}

/** "Have a rescue code?", or where a sent code stands. */
/** Both pages, under the button, named as on the membership cards. */
function TermsAndPrivacy() {
  const { t } = useTranslation();
  const link = "inline-flex min-h-[44px] items-center text-[14px] underline underline-offset-4";
  return (
    <div data-testid="join-legal" className="flex flex-wrap justify-center gap-x-5" style={{ color: K.forest }}>
      <Link to="/terms" className={link} style={{ color: K.forest }}>{t("flock.store.terms", "Terms of Use")}</Link>
      <Link to="/privacy" className={link} style={{ color: K.forest }}>{t("flock.store.privacy", "Privacy Policy")}</Link>
    </div>
  );
}

function RescueCard({ rescue, hidden }: { rescue: MyRescue | null | undefined; hidden?: boolean }) {
  const { t } = useTranslation();
  const step = rescueStep(rescue);
  if (hidden || step === "founder" || rescue === undefined) return null;
  const count = rescue?.months ?? RESCUE_MONTHS;
  const trial = rescue?.added_to !== "membership";
  const title = step === "pending" ? t("flock.join.rescuePending", "Your adoption is being confirmed")
    : step === "welcome" ? t("flock.join.rescueApproved", "Your rescue adoption is confirmed")
    : step === "declined" ? t("flock.join.rescueDeclined", "We couldn't confirm your adoption")
    : t("flock.join.rescueTitle", "Have a rescue code?");
  const line = step === "pending" ? trial
    ? t("flock.join.rescuePendingLine", "Once it's confirmed, usually within a day or two, we'll add {{count}} months to your free trial.", { count, defaultValue_one: "Once it's confirmed, usually within a day or two, we'll add {{count}} month to your free trial." })
    : t("flock.join.rescuePendingMemberLine", "Once it's confirmed, usually within a day or two, you'll get {{count}} more free months.", { count, defaultValue_one: "Once it's confirmed, usually within a day or two, you'll get {{count}} more free month." })
    : step === "welcome" ? trial
      ? t("flock.join.rescueApprovedLine", "It adds {{count}} months to your free trial.", { count, defaultValue_one: "It adds {{count}} month to your free trial." })
      : t("flock.join.rescueApprovedMemberLine", "It gives you {{count}} free months in the Flock.", { count, defaultValue_one: "It gives you {{count}} free month in the Flock." })
    : step === "declined" ? t("flock.join.rescueDeclinedLine", "See what happened and try again.")
    : t("flock.rescue.about", "Adopted from a partner rescue? Your code adds free months to your free trial.");
  return (
    <Link to="/flock/rescue" data-testid="join-rescue" data-rescue-step={step}
      className="flex min-h-[44px] items-center gap-3 rounded-[18px] px-4 py-3.5 no-underline" style={{ background: K.lime, color: K.forest }}>
      <Gift className="size-5 shrink-0" aria-hidden="true" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-[15.5px] font-[700] leading-[1.25]">{title}</span>
        <span className="text-[13.5px] leading-[1.45]" style={{ color: K.ink }}>{line}</span>
      </span>
      <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
    </Link>
  );
}

/** Joined before opening day: when it opens, and the way back to care. */
function JoinWaiting({ opensAt }: { opensAt: string | null }) {
  const { t, i18n } = useTranslation();
  const date = opensAt ? new Date(opensAt).toLocaleDateString(i18n.language, { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" }) : null;
  return (
    <main data-testid="flock-join-waiting"
      className="flex min-h-[100dvh] flex-col items-center justify-center px-6 pb-[calc(env(safe-area-inset-bottom)+32px)] pt-[calc(env(safe-area-inset-top)+32px)] text-center text-white"
      style={{ background: K.forest }}>
      <div className="flex w-full max-w-sm flex-col items-center">
        <span className="grid size-20 place-items-center rounded-full" style={{ background: K.sunflower, color: K.forest }} aria-hidden="true">
          <Star className="size-9" fill="currentColor" />
        </span>
        <KyaHeading as="h1" size={32} className="mt-6 text-white">{t("flock.join.waitingTitle", "You're in")}</KyaHeading>
        <p className="m-0 mt-4 text-[16px] leading-[1.55]" style={{ color: K.paleGreen }}>
          {date
            ? t("flock.join.waitingLine", "The Flock opens on {{date}}. We'll see you there.", { date })
            : t("flock.join.waitingSoon", "The Flock opens soon. We'll see you there.")}
        </p>
        <Link to="/dashboard" className="mt-9 inline-flex min-h-[52px] w-full items-center justify-center rounded-full border-2 px-6 text-[16px] font-[700]"
          style={{ background: K.sunflower, borderColor: K.forestDeep, color: K.forest }}>
          {t("flock.join.back", "Back to my birds")}
        </Link>
      </div>
    </main>
  );
}
