import { useState } from "react";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { Layers, Loader2, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { K, KyaBackRow, KyaBody, KyaHeader, KyaPage, KyaTitle } from "@/components/kya";
import { AdminOnly } from "@/components/flock/AdminOnly";
import { OrderButtons } from "@/components/flock/LibraryAdminParts";
import { FocusImg } from "@/components/flock/LibraryParts";
import { FLOCK_ENABLED_QUERY } from "@/lib/flock";
import { useIsAdmin } from "@/lib/flockData";
import { moveLibraryItem, useAdminLibrary, useAdminSeries, useInvalidateLibrary, useLibraryFileUrls } from "@/lib/flockLibrary";

// Series under Manage library (20261129120000_flock_library_series_chapters):
// every series in display order (the order its cards take in the Library),
// moved up or down here, with how many chapters and episodes each has, and
// New series. A series shows to members once one of its episodes is
// published. Behind the Flock gate, then admins only (RLS on library_series
// refuses everyone else, whatever this page shows).
export const Route = createFileRoute("/_authenticated/admin/library/series/")({
  head: () => ({ meta: [{ title: "Series — Kya & Co." }, { name: "robots", content: "noindex,nofollow" }] }),
  beforeLoad: async ({ context }) => {
    const enabled = await context.queryClient.fetchQuery(FLOCK_ENABLED_QUERY).catch(() => false);
    if (!enabled) throw redirect({ to: "/dashboard", replace: true });
  },
  component: () => <AdminOnly><AdminSeriesList /></AdminOnly>,
});

function AdminSeriesList() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: isAdmin } = useIsAdmin();
  const { data: list, isLoading, isError } = useAdminSeries(isAdmin === true);
  const { data: resources } = useAdminLibrary(isAdmin === true);
  const { data: urls } = useLibraryFileUrls((list ?? []).map((s) => s.cover_path));
  const invalidate = useInvalidateLibrary();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const series = list ?? [];

  const move = async (id: string, dir: -1 | 1) => {
    setBusy(id); setError(null);
    try { await moveLibraryItem("library_series", series, id, dir); await invalidate(); }
    catch { setError(t("flock.review.error", "That didn't save. Try again.")); }
    finally { setBusy(null); }
  };

  return (
    <KyaPage>
      <KyaHeader>
        <KyaBackRow label={t("headers.back", "Back")} onBack={() => void navigate({ to: "/admin/library" })}
          right={(
            <Link to="/admin/library/series/$seriesId" params={{ seriesId: "new" }} data-testid="new-series"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-[15px] font-[700]" style={{ background: K.lime, color: K.forest }}>
              <Plus className="size-4" aria-hidden="true" />{t("flock.libraryAdmin.newSeries", "New series")}
            </Link>
          )} />
        <KyaTitle title={t("flock.libraryAdmin.seriesTitle", "Series")}
          line={t("flock.libraryAdmin.seriesLine", "Members see a series once one of its episodes is published. The order here is the order in the Library.")} />
      </KyaHeader>
      <KyaBody>
        {error && <p role="alert" className="m-0 text-[15px]" style={{ color: K.red }}>{error}</p>}
        {isLoading
          ? <div className="grid min-h-[120px] place-items-center" role="status" aria-label="Loading"><Loader2 className="size-7 animate-spin" style={{ color: K.moss }} /></div>
          : isError
            ? <p role="alert" className="m-0 text-[15px]" style={{ color: K.red }}>{t("flock.libraryAdmin.loadError", "We couldn't load the library. Try again.")}</p>
            : series.length === 0
              ? (
                <div className="rounded-[20px] bg-white p-5 text-[15px] leading-[1.55]" style={{ color: K.ink }} data-testid="admin-series-empty">
                  {t("flock.libraryAdmin.seriesEmpty", "No series yet. Tap New series to start one, then pick it on each episode's page.")}
                </div>
              )
              : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0" data-testid="admin-series-list">
                  {series.map((s, i) => {
                    const eps = (resources ?? []).filter((r) => r.series_id === s.id);
                    const live = eps.filter((r) => r.status === "published").length;
                    const cover = s.cover_path ? urls?.[s.cover_path] : undefined;
                    return (
                      <li key={s.id} className="flex items-center gap-2 rounded-[16px] bg-white px-3 py-2.5" data-series-id={s.id}>
                        <Link to="/admin/library/series/$seriesId" params={{ seriesId: s.id }} className="flex min-w-0 flex-1 items-center gap-3" style={{ color: K.forest }}>
                          <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-[12px]" style={{ background: K.mist }}>
                            {cover ? <FocusImg url={cover} x={s.cover_focus_x} y={s.cover_focus_y} className="absolute inset-0 size-full object-cover" /> : <Layers className="size-5" aria-hidden="true" />}
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="truncate text-[15px] font-[700]" data-testid="admin-series-title">{s.title}</span>
                            <span className="truncate text-[12.5px]" style={{ color: K.quiet }}>
                              {[
                                s.chapters.length ? t("flock.libraryAdmin.chapterCount", "{{count}} chapters", { count: s.chapters.length, defaultValue_one: "{{count}} chapter" }) : null,
                                t("flock.libraryAdmin.episodesLive", "{{live}} of {{count}} episodes published", { live, count: eps.length }),
                              ].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                        </Link>
                        <OrderButtons first={i === 0} last={i === series.length - 1} disabled={busy !== null} onMove={(dir) => void move(s.id, dir)} name={s.title} />
                      </li>
                    );
                  })}
                </ul>
              )}
      </KyaBody>
    </KyaPage>
  );
}
