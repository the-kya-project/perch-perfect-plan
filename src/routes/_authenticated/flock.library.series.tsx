import { createFileRoute } from "@tanstack/react-router";
import { Layers, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { K, KyaHeading } from "@/components/kya";
import { FlockEmpty } from "@/components/flock/FlockChips";
import { FlockSubPage } from "@/components/flock/FlockSubPage";
import { cardPicture, ResourceCard } from "@/components/flock/LibraryParts";
import { useLibraryFileUrls, useLibrarySeries, useLibraryVideos } from "@/lib/flockLibrary";

// One series in the Library: its published episodes in order (by episode
// number, then unnumbered ones by when they went live), each opening its own
// page. The series is named in the URL (?name=), matched in any spelling.
// Published resources only (flock_library_series, RLS decides).
export const Route = createFileRoute("/_authenticated/flock/library/series")({
  validateSearch: (s: Record<string, unknown>): { name?: string } => ({
    name: typeof s.name === "string" && s.name.trim() ? s.name.slice(0, 120) : undefined,
  }),
  component: LibrarySeriesPage,
});

function LibrarySeriesPage() {
  const { t } = useTranslation();
  const { name } = Route.useSearch();
  const { data: episodes, isLoading } = useLibrarySeries(name);
  const list = episodes ?? [];
  const { data: urls } = useLibraryFileUrls(list.map((e) => e.cover_path));
  const { data: videos } = useLibraryVideos(list.filter((e) => e.has_video && !e.cover_path).map((e) => e.id));
  const title = list[0]?.series_name ?? name ?? "";
  return (
    <FlockSubPage title={t("flock.library.title", "Library")} fallback="/flock/library">
      {isLoading && name
        ? <div className="grid min-h-[40vh] place-items-center" role="status" aria-label={t("flock.library.loading", "Loading the library")}><Loader2 className="size-8 animate-spin" style={{ color: K.moss }} /></div>
        : list.length > 0
          ? (
            <div className="flex flex-col gap-3" data-testid="library-series">
              <span className="flex items-center gap-1.5 text-[13px] font-[700] uppercase tracking-[0.04em]" style={{ color: K.moss }}>
                <Layers className="size-4" aria-hidden="true" />{t("flock.library.series", "Series")}
              </span>
              <KyaHeading as="h2" size={26}><span style={{ color: K.forest }}>{title}</span></KyaHeading>
              <p className="m-0 text-[15px]" style={{ color: K.ink }}>
                {t("flock.library.episodeCount", "{{count}} episodes", { count: list.length, defaultValue_one: "{{count}} episode" })}
              </p>
              <ul className="m-0 flex list-none flex-col gap-2.5 p-0" aria-label={t("flock.library.episodes", "Episodes")}>
                {list.map((e) => <ResourceCard key={e.id} r={e} coverUrl={cardPicture(e, urls, videos)} showEpisode />)}
              </ul>
            </div>
          )
          : (
            <FlockEmpty icon={<Layers className="size-6" />} title={t("flock.library.seriesMissingTitle", "This series isn't in the library")}>
              {t("flock.library.notFound", "It may have been taken down for an update. Everything else is still on the shelves.")}
            </FlockEmpty>
          )}
    </FlockSubPage>
  );
}
