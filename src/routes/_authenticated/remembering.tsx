import { createFileRoute, useNavigate, useRouter, useCanGoBack } from "@tanstack/react-router";
import { speciesLabel } from "@/lib/speciesLabel";
import { useQuery } from "@tanstack/react-query";
import { Flower2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getLocalUser } from "@/integrations/supabase/currentUser";
import { useBirdPhotos } from "@/lib/useBirdPhotos";
import { K, KyaPage, KyaBody, KyaCard, KyaHeading, KyaRow, KyaIconTile } from "@/components/kya";
import { PageHeader } from "@/components/headers";
import { LoadError } from "@/components/LoadError";
import { useLoadState } from "@/lib/useTooLong";
import i18next from "i18next";
import { useTranslation } from "react-i18next";
import { ownerIntakeDate } from "@/lib/intakeDate";
import { BirdAvatar } from "@/components/BirdAvatar";
import { BIRD_PHOTO_FOCUS } from "@/lib/birdPhotoFocus";

// Remembering — the memorial home for birds that have passed. Reached from the
// app menu by choice, never from Home (a passed bird leaves the active flock
// entirely). Every record is preserved: the rows link to the bird's kept
// moments, journal, and record. The after-passing guidance does NOT live here;
// it appears once, right after marking, then recedes.
export const Route = createFileRoute("/_authenticated/remembering")({
  head: () => ({ meta: [{ title: i18next.t("remembering.metaTitle", "Remembering — Kya & Co.") }] }),
  component: Remembering,
});

function Remembering() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const goBack = () => (canGoBack ? router.history.back() : navigate({ to: "/account" }));

  const birdsQ = useQuery({
    queryKey: ["remembering-birds"],
    queryFn: async () => {
      const { data: u } = await getLocalUser();
      if (!u.user) return [] as any[];
      const { data, error } = await supabase
        .from("birds")
        .select("*") // "*" so the page works before intake_date_source exists (lib/missingColumn.ts)
        .eq("owner_id", u.user.id)
        .not("passed_at", "is", null)
        .order("passed_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
  const birds = birdsQ.data ?? [];
  // A failed load must not read as "Nothing here": offer a retry.
  const load = useLoadState([birdsQ]);
  const isLoading = load.loading;
  const resolvePhoto = useBirdPhotos(birds.map((b: any) => b.photo_url), 200);

  return (
    <KyaPage>
      <PageHeader title={t("remembering.headline", "Remembering")} onBack={goBack} />
      <KyaBody>
        {load.failed ? (
          <LoadError onRetry={load.retry} />
        ) : isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-[14px]" style={{ color: K.quiet }}>
            <Loader2 className="size-4 animate-spin" /> {t("remembering.loading", "Loading…")}
          </div>
        ) : birds.length === 0 ? (
          <KyaCard className="flex flex-col items-center p-8 text-center">
            <KyaIconTile tone="mist"><Flower2 className="size-5" /></KyaIconTile>
            <p className="m-0 mt-3 text-[15px] leading-[1.5]" style={{ color: K.ink }}>{t("remembering.empty", "Nothing here, and that's a good thing.")}</p>
          </KyaCard>
        ) : (
          birds.map((b: any) => {
            const photo = resolvePhoto(b.photo_url);
            return (
              <KyaCard key={b.id} className="p-5">
                <div className="flex items-center gap-3">
                  {photo ? (
                    <BirdAvatar name={b.name} photo={photo} position={b.photo_position ?? BIRD_PHOTO_FOCUS} size={48} background={K.mist} testId="remembering-bird-photo" />
                  ) : (
                    <KyaIconTile size={48} tone="mist"><Flower2 className="size-5" /></KyaIconTile>
                  )}
                  <div className="min-w-0 flex-1">
                    <KyaHeading>{t("remembering.cardTitle", "Remembering {{name}}", { name: b.name })}</KyaHeading>
                    <p className="m-0 mt-0.5 text-[13px]" style={{ color: K.quiet }}>{memorialSubtitle(b)}</p>
                  </div>
                </div>
                <div className="mt-4 overflow-hidden rounded-[14px]" style={{ boxShadow: `inset 0 0 0 1px ${K.line}` }}>
                  <KyaRow title={t("remembering.moments", "Moments and photos")} onClick={() => navigate({ to: "/birds/$birdId/moments", params: { birdId: b.id } })} />
                  <KyaRow title={t("remembering.journal", "Journal")} onClick={() => navigate({ to: "/birds/$birdId/journal", params: { birdId: b.id } })} />
                  {/* fromRemembering: the bird page's back returns HERE instead
                      of the home screen (a passed bird isn't in the flock). */}
                  <KyaRow title={t("remembering.record", "Their record")} last onClick={() => navigate({ to: "/birds/$birdId", params: { birdId: b.id }, state: { fromRemembering: true } as any })} />
                </div>
                <p className="m-0 mt-3 text-[13.5px] leading-[1.5]" style={{ color: K.quiet }}>
                  {t("remembering.paused", "{{name}}'s daily care is paused. Everything you kept is still here, whenever you'd like to look back.", { name: b.name })}
                </p>
              </KyaCard>
            );
          })
        )}
      </KyaBody>
    </KyaPage>
  );
}

// "{species} · with you {years}" — the span from when they joined to when they
// passed. Only dates the owner entered: came home (acquired_on), else a "came
// to you" date that wasn't set automatically. Not the record's creation day,
// which says when the app met them, not the owner. With neither: "always".
function memorialSubtitle(b: any): string {
  const start = b.acquired_on ?? ownerIntakeDate(b);
  const span = withYouSpan(start, b.passed_at);
  return b.species
    ? i18next.t("remembering.speciesWithYou", "{{species}} · with you {{span}}", { species: speciesLabel(i18next.t, b.species), span })
    : i18next.t("remembering.withYou", "With you {{span}}", { span });
}
function withYouSpan(startIso: string | null, endIso: string): string {
  if (!startIso) return i18next.t("remembering.always", "always");
  const ms = new Date(endIso).getTime() - new Date(startIso).getTime();
  // Short spans get their own words. This used to floor everything at
  // `Math.max(1, …)` months, so a bird who was here four days — a rescue that
  // did not make it, a bird who arrived already unwell — was remembered as
  // "with you 1 month". On a memorial page that is simply the wrong number.
  const days = Math.round(ms / (1000 * 60 * 60 * 24));
  if (days < 1) return i18next.t("remembering.lessThanDay", "less than a day");
  if (days < 14) return days === 1 ? i18next.t("remembering.dayOne", "{{n}} day", { n: days }) : i18next.t("remembering.dayOther", "{{n}} days", { n: days });
  if (days < 31) {
    const weeks = Math.round(days / 7);
    return weeks === 1 ? i18next.t("remembering.weekOne", "{{n}} week", { n: weeks }) : i18next.t("remembering.weekOther", "{{n}} weeks", { n: weeks });
  }
  const months = Math.max(1, Math.round(ms / (1000 * 60 * 60 * 24 * 30.44)));
  if (months < 12) return months === 1 ? i18next.t("remembering.monthOne", "{{n}} month", { n: months }) : i18next.t("remembering.monthOther", "{{n}} months", { n: months });
  const years = Math.round((months / 12) * 10) / 10;
  const label = Number.isInteger(years) ? String(years) : years.toFixed(1);
  return years === 1 ? i18next.t("remembering.yearOne", "{{n}} year", { n: label }) : i18next.t("remembering.yearOther", "{{n}} years", { n: label });
}
