import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Layers, Library, Loader2 } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { K } from "@/components/kya";
import { FlockEmpty } from "@/components/flock/FlockChips";
import { FlockSubPage } from "@/components/flock/FlockSubPage";
import { episodeLabel, ResourceView } from "@/components/flock/LibraryParts";
import { nextInSeries, useLibraryFileUrls, useLibraryResource, useLibrarySeriesDetail, useLibraryVideos } from "@/lib/flockLibrary";
import { trackFlock } from "@/lib/flockAnalytics";

// One library resource: an uploaded video at the top (signed playback, Flock
// members only), then its type, tags, the link or PDF, and the body (a
// video's description); "Reviewed by an avian vet" only when the resource
// says so. An episode of a series names its series and chapter (a link to the
// series page) and links to the next episode in reading order, which carries
// on into the next chapter. Published resources only
// (flock_library_resource); anything else reads as not found.
export const Route = createFileRoute("/_authenticated/flock/library/$resourceId")({
  component: LibraryResourcePage,
});

function LibraryResourcePage() {
  const { t } = useTranslation();
  const { resourceId } = Route.useParams();
  const { data: r, isLoading } = useLibraryResource(resourceId);
  const { data: urls } = useLibraryFileUrls([r?.cover_path, r?.attachment_path]);
  const videos = useLibraryVideos([r?.has_video ? r.id : null]);
  const { data: series } = useLibrarySeriesDetail(r?.series_id);
  const next = r && series ? nextInSeries(series.chapters, series.episodes, r.id) : null;
  // Once per resource opened (not on refetches). The id and type only: no title.
  const openedId = r?.id;
  const openedType = r?.resource_type;
  const vetReviewed = r?.vet_reviewed;
  useEffect(() => {
    if (openedId) trackFlock("flock_library_resource_opened", { resource_id: openedId, resource_type: openedType, vet_reviewed: !!vetReviewed });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openedId]);
  const episode = r ? episodeLabel(t, r.episode_number) : null;
  const seriesName = series?.series.title ?? r?.series_name ?? null;
  const chapterTitle = r?.chapter_id ? (series?.chapters.find((c) => c.id === r.chapter_id)?.title ?? r.chapter_title) : null;
  const nextChapter = next?.chapter_id && next.chapter_id !== r?.chapter_id ? series?.chapters.find((c) => c.id === next.chapter_id)?.title : null;
  return (
    <FlockSubPage title={t("flock.library.title", "Library")} fallback="/flock/library">
      {isLoading
        ? <div className="grid min-h-[40vh] place-items-center" role="status" aria-label={t("flock.library.loading", "Loading the library")}><Loader2 className="size-8 animate-spin" style={{ color: K.moss }} /></div>
        : r
          ? (
            <div className="flex flex-col gap-5">
              <ResourceView r={r} urls={urls} tickKey={r.resource_type === "checklist" ? r.id : undefined}
                video={r.has_video ? { video: videos.data?.[r.id], loading: videos.isLoading, onRetry: () => void videos.refetch() } : undefined}
                above={r.series_id && seriesName && (
                  <Link to="/flock/library/series" search={{ id: r.series_id }} data-testid="resource-series"
                    className="inline-flex min-h-[32px] items-center gap-1.5 self-start text-[14px] font-[700] underline-offset-2 hover:underline" style={{ color: K.moss }}>
                    <Layers className="size-4" aria-hidden="true" />
                    {[seriesName, chapterTitle, episode].filter(Boolean).join(" · ")}
                  </Link>
                )} />
              {next && (
                <Link to="/flock/library/$resourceId" params={{ resourceId: next.id }} data-testid="next-episode"
                  className="flex items-center gap-3 rounded-[20px] p-4 active:scale-[0.99]" style={{ background: K.forest, color: "#fff" }}>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[13px] font-[700] uppercase tracking-[0.04em]" style={{ color: K.lime }}>
                      {t("flock.library.nextEpisode", "Next episode")}{[nextChapter, episodeLabel(t, next.episode_number)].filter(Boolean).map((x) => ` · ${x}`).join("")}
                    </span>
                    <span className="text-[16.5px] font-[700] leading-[1.3]">{next.title}</span>
                  </span>
                  <ArrowRight className="size-5 shrink-0" aria-hidden="true" />
                </Link>
              )}
            </div>
          )
          : (
            <FlockEmpty icon={<Library className="size-6" />} title={t("flock.library.notFoundTitle", "This isn't in the library")}>
              {t("flock.library.notFound", "It may have been taken down for an update. Everything else is still on the shelves.")}
            </FlockEmpty>
          )}
    </FlockSubPage>
  );
}
