import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { K, KyaHeading, KyaLink, KyaPrimaryButton } from "@/components/kya";
import { BirdAtHomeCard, useAddBird, useNoBird } from "@/components/flock/AddBirdCards";
import { BirdChips, FlockSection, RegionSheet } from "@/components/flock/FlockPeople";
import { longBillingDay, type BillingState } from "@/lib/billing";
import { getBillingState } from "@/lib/billing.functions";
import { chapterLine, FLOCK_DESK_PAGE } from "@/lib/flockNav";
import { defaultDisplayName, greetingName, isAutomaticDisplayName } from "@/lib/flockProfile";
import { giftCover } from "@/lib/freeTime";
import { pickLocale } from "@/lib/i18n/config";
import { useMyEntitlements,
  saveFlockProfile, useCareName, useInvalidateFlock, useMyProfile, useMySetup, useOwnBirdPhotoUrls, useOwnBirds,
  useRegions, useShownChoices,
} from "@/lib/flockData";

// The one screen after joining (Brittany, Jan 1, 2027): the welcome, what their
// membership costs them today, and which birds members meet, or a way to add
// one. Shown until either button is tapped (the /flock layout sends them here),
// never after. The chapter was chosen on the join step; it's asked here only of
// someone who never saw that step (admins).
export const Route = createFileRoute("/_authenticated/flock/welcome")({
  component: FlockWelcome,
});

/** What they have, in a line that's true for them. Only a website trial with no
 *  card gets "we'll email you before then": that's who the reminders go to. */
function useMembershipLine(): string | null {
  const { t, i18n } = useTranslation();
  const { data } = useQuery<BillingState>({ queryKey: ["flock", "billing"], staleTime: 60_000, retry: false, queryFn: () => getBillingState() });
  const { data: ents } = useMyEntitlements();
  if (!data?.enabled) return null;
  const day = (iso: string) => longBillingDay(iso, pickLocale(i18n.language));
  const sub = data.subscription;
  // Their trial first, then the gift: both dates, whichever they did first.
  const gift = giftCover(ents ?? []);
  if (sub?.status === "trialing" && gift?.state === "next" && gift.start && gift.end) {
    return t("flock.welcome.trialThenGift", "Your free trial runs until {{trialEnd}}. Your gift starts that day and runs until {{giftEnd}}. There's nothing to pay, and we'll email you before then.", { trialEnd: day(gift.start), giftEnd: day(gift.end) });
  }
  const ends = sub?.trial_end ?? sub?.current_period_end;
  if (sub?.status === "trialing" && ends) {
    return sub.has_payment_method || sub.will_renew === false
      ? t("flock.welcome.freeUntilCard", "Your membership is free until {{date}}.", { date: day(ends) })
      : t("flock.welcome.freeUntil", "Your membership is free until {{date}}. There's nothing to pay, and we'll email you before then.", { date: day(ends) });
  }
  if (!sub && data.coveredUntil && new Date(data.coveredUntil) > new Date()) {
    return t("flock.welcome.gift", "Your membership is a gift, and it runs until {{date}}. There's nothing to pay.", { date: day(data.coveredUntil) });
  }
  return null;
}

function FlockWelcome() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const invalidate = useInvalidateFlock();
  const addBird = useAddBird();
  const { data: setup } = useMySetup();
  const { data: care } = useCareName();
  const { data: me, isSuccess: meRead } = useMyProfile();
  const { data: regions } = useRegions();
  const { data: birds } = useOwnBirds();
  const { data: choices } = useShownChoices();
  const { data: photos } = useOwnBirdPhotoUrls(birds, 120);
  const noBird = useNoBird();
  const line = useMembershipLine();
  const first = greetingName(care?.first_name, me?.display_name);
  const spot = setup?.founding_spot;

  const [picked, setRegion] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [shown, setShown] = useState<Map<string, boolean>>(new Map());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const askRegion = meRead && !me?.region_slug;
  const region = picked ?? me?.region_slug ?? (setup ? setup.suggested_region ?? "other" : null);
  const r = regions?.find((x) => x.slug === region);
  // Every bird starts selected, unless already chosen before.
  useEffect(() => {
    if (!birds) return;
    setShown((prev) => {
      const next = new Map(prev);
      for (const b of birds) if (!next.has(b.id)) next.set(b.id, choices?.get(b.id) ?? true);
      return next;
    });
  }, [birds, choices]);

  const ready = meRead && !!region && !!birds && !saving;
  const finish = async (then: () => void) => {
    if (!region) return;
    setSaving(true);
    setError(null);
    try {
      const name = isAutomaticDisplayName(me?.display_name, care?.full_name)
        ? defaultDisplayName(care?.first_name, care?.full_name) || (me?.display_name ?? "")
        : (me?.display_name as string);
      await saveFlockProfile({ display_name: name, region_slug: region, completeSetup: true, shown });
      await invalidate();
      then();
    } catch {
      setError(t("flock.setup.error", "We couldn't save that. Check your connection and try again."));
      setSaving(false);
    }
  };

  return (
    <div className="min-h-[100dvh]" style={{ background: K.mist }} data-testid="flock-welcome">
      <header className="text-white" style={{ background: K.forest }}>
        <div className={`mx-auto max-w-md px-5 pb-[50px] pt-[calc(env(safe-area-inset-top)+36px)] ${FLOCK_DESK_PAGE}`}>
          {spot && (
            <p className="m-0 mb-3 text-[13px] font-[700] uppercase tracking-[0.12em]" style={{ color: K.teal }}>
              {t("flock.welcome.founding", "Founding member · {{n}} of 50", { n: spot })}
            </p>
          )}
          <KyaHeading as="h1" size={34} className="text-white">
            {first
              ? t("flock.welcome.title", "Welcome to the Flock, {{name}}", { name: first })
              : t("flock.welcome.titleNoName", "Welcome to the Flock")}
          </KyaHeading>
          <p data-testid="welcome-line" className="m-0 mt-3 text-[16px] leading-[1.5]" style={{ color: K.paleGreen }}>
            {line ?? t("flock.welcome.line", "This is a place to learn alongside other bird people, share how your birds are doing, and do some good together.")}
          </p>
        </div>
      </header>
      <main className={`relative mx-auto -mt-[26px] flex max-w-md flex-col gap-4 rounded-t-[26px] px-4 pb-[calc(env(safe-area-inset-bottom)+28px)] pt-5 ${FLOCK_DESK_PAGE}`} style={{ background: K.mist }}>
        {askRegion && (
          <FlockSection title={t("flock.setup.chapter", "Your chapter")} hint={t("flock.setup.chapterHint", "Members see your region, never your address.")}>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[16px] font-[700]" data-testid="setup-region" style={{ color: K.forest }}>
                {r ? chapterLine(r.name, r.states, t) : " "}
              </span>
              <KyaLink onClick={() => setPicking(true)}>{t("flock.setup.change", "Change")}</KyaLink>
            </div>
          </FlockSection>
        )}
        {(birds ?? []).length > 0 && (
          <FlockSection title={t("flock.setup.birds", "Which birds should members meet?")} hint={t("flock.setup.birdsHint", "Only their name, species, and photo. Care records stay private.")}>
            <BirdChips birds={birds ?? []} photos={photos} selected={shown}
              onToggle={(id) => setShown((m) => new Map(m).set(id, !(m.get(id) ?? true)))} />
          </FlockSection>
        )}
        {noBird && <BirdAtHomeCard onAdd={() => void finish(addBird)} disabled={!ready} />}
        {error && <p role="alert" className="m-0 text-[15px]" style={{ color: K.red }}>{error}</p>}
        <KyaPrimaryButton onClick={() => void finish(() => void navigate({ to: "/flock", replace: true }))} disabled={!ready}>
          {saving ? t("flock.setup.saving", "Saving…") : t("flock.setup.cta", "Go to the community")}
        </KyaPrimaryButton>
        {noBird && (
          <p className="m-0 text-center text-[14px]" style={{ color: K.quiet }}>{t("flock.welcome.birdLater", "You can add a bird any time.")}</p>
        )}
      </main>
      {picking && regions && (
        <RegionSheet regions={regions} value={region} onClose={() => setPicking(false)} onPick={(s) => { setRegion(s); setPicking(false); }} />
      )}
    </div>
  );
}
