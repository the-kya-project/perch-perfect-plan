import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Layers, Loader2 } from "lucide-react";
import { Fragment, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { K, KyaHeading } from "@/components/kya";
import { FlockEmpty } from "@/components/flock/FlockChips";
import { FlockSubPage } from "@/components/flock/FlockSubPage";
import { cardPicture, ChapterHeader, ResourceCard } from "@/components/flock/LibraryParts";
import {
  firstPic, pic, seriesSections, useLibraryFileUrls, useLibrarySeriesDetail, useLibrarySeriesIdByName, useLibraryVideos,
} from "@/lib/flockLibrary";

// One series in the Library (20261129120000_flock_library_series_chapters):
// its picture, title, summary and description, then each chapter in order
// with its episodes in order, or the episodes directly when it has no
// chapters. Pictures fall back: series cover → first chapter's picture →
// first episode's; chapter cover → its first episode's; episode cover → its
// video's chosen frame. Published episodes only, and only chapters with one
// (flock_library_series_detail, RLS decides). Old links named the series
// (?name=); they're sent on to its record (?id=).
export const Route = createFileRoute("/_authenticated/flock/library/series")({
  validateSearch: (s: Record<string, unknown>): { id?: string; name?: string } => ({
    id: typeof s.id === "string" && /^[0-9a-f-]{36}$/i.test(s.id) ? s.id : undefined,
    name: typeof s.name === "string" && s.name.trim() ? s.name.slice(0, 120) : undefined,
  }),
  component: LibrarySeriesPage,
});

function LibrarySeriesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id, name } = Route.useSearch();
  const byName = useLibrarySeriesIdByName(id ? null : name);
  useEffect(() => {
    if (!id && byName.data) void navigate({ to: "/flock/library/series", search: { id: byName.data }, replace: true });
  }, [id, byName.data, navigate]);

  const { data, isLoading } = useLibrarySeriesDetail(id);
  const series = data?.series;
  const chapters = data?.chapters ?? [];
  const episodes = data?.episodes ?? [];
  const sections = seriesSections(chapters, episodes);
  const { data: urls } = useLibraryFileUrls([series?.cover_path, ...chapters.map((c) => c.cover_path), ...episodes.map((e) => e.cover_path)]);
  const { data: videos } = useLibraryVideos(episodes.filter((e) => e.has_video && !e.cover_path).map((e) => e.id));
  const url = (p: string | null | undefined) => (p ? urls?.[p] : undefined);
  const sectionPicture = (i: number) => sections[i] && firstPic(
    pic(url(sections[i].chapter?.cover_path), sections[i].chapter?.cover_focus_x, sections[i].chapter?.cover_focus_y),
    cardPicture(sections[i].episodes[0], urls, videos));
  const hero = series && firstPic(pic(url(series.cover_path), series.cover_focus_x, series.cover_focus_y), sectionPicture(0));
  const waiting = (isLoading && !!id) || (!id && !!name && (byName.isLoading || !!byName.data));
  let chapterN = 0;

  return (
    <FlockSubPage title={t("flock.library.title", "Library")} fallback="/flock/library">
      {waiting
        ? <div className="grid min-h-[40vh] place-items-center" role="status" aria-label={t("flock.library.loading", "Loading the library")}><Loader2 className="size-8 animate-spin" style={{ color: K.moss }} /></div>
        : series && episodes.length > 0
          ? (
            <div className="flex flex-col gap-3" data-testid="library-series">
              {hero && <img src={hero.url} alt="" className="max-h-[260px] w-full rounded-[20px] object-cover" style={{ objectPosition: hero.position }} data-testid="series-hero" />}
              <span className="flex items-center gap-1.5 text-[13px] font-[700] uppercase tracking-[0.04em]" style={{ color: K.moss }}>
                <Layers className="size-4" aria-hidden="true" />{t("flock.library.series", "Series")}
              </span>
              <KyaHeading as="h2" size={26}><span style={{ color: K.forest }} data-testid="series-title">{series.title}</span></KyaHeading>
              {series.summary && <p className="m-0 text-[16px] font-[600] leading-[1.45]" style={{ color: K.forest }}>{series.summary}</p>}
              {series.description && series.description.split(/\n{2,}/).map((para, i) => (
                <p key={i} className="m-0 whitespace-pre-line text-[15px] leading-[1.55]" style={{ color: K.ink }}>{para}</p>
              ))}
              <p className="m-0 text-[15px]" style={{ color: K.quiet }}>
                {t("flock.library.episodeCount", "{{count}} episodes", { count: episodes.length, defaultValue_one: "{{count}} episode" })}
              </p>
              {sections.map((sec, i) => {
                if (sec.chapter) chapterN += 1;
                const showHeader = !!sec.chapter || sections.length > 1;
                return (
                  <Fragment key={sec.chapter?.id ?? "loose"}>
                    {showHeader && <ChapterHeader chapter={sec.chapter} n={chapterN} picture={sectionPicture(i)} />}
                    <ul className="m-0 flex list-none flex-col gap-2.5 p-0" aria-label={sec.chapter?.title ?? t("flock.library.episodes", "Episodes")}>
                      {sec.episodes.map((e) => <ResourceCard key={e.id} r={e} picture={cardPicture(e, urls, videos)} showEpisode />)}
                    </ul>
                  </Fragment>
                );
              })}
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
