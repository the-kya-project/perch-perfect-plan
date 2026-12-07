import { useEffect, useId, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Library, Loader2, Search, Settings2, SlidersHorizontal, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { K } from "@/components/kya";
import { FlockHeader, FlockWideBody } from "@/components/FlockShell";
import { FlockEmpty } from "@/components/flock/FlockChips";
import { cardPicture, ResourceTile, SeriesTile, subjectLabel } from "@/components/flock/LibraryParts";
import { filterTypeLabel, LibraryFiltersSheet, sortLine, type LibraryFilters } from "@/components/flock/LibraryFilters";
import { LibraryFilterPanel, LibraryHeaderSearch } from "@/components/flock/LibraryDesktop";
import { useDesktopLayout } from "@/lib/duo";
import { useIsAdmin } from "@/lib/flockData";
import { firstPic, groupLibraryList, pic, useLibraryFileUrls, useLibrarySearch, useLibraryVideos } from "@/lib/flockLibrary";
import {
  LIBRARY_FILTER_TYPES, LIBRARY_SORTS, LIBRARY_SUBJECTS, listParam, pickList, pickOptional, pickQuery, resourceTypeFor,
  type LibraryFilterType, type LibrarySort, type LibrarySubject,
} from "@/lib/flockNav";

type LibrarySearch = { type?: string; subject?: string; q?: string; sort?: LibrarySort };

// Library: guides, checklists, videos and links (20261118120000_flock_library;
// search and filters from backlog CR9, mockups Final-06 / Final-07). A search,
// a Filters button opening the Filters sheet (several types and subjects, and
// a sort), the active filters as removable chips, then a two-column grid.
// Everything lives in the URL (?q=&type=guides,videos&subject=diet&sort=oldest)
// so a filtered view can be shared or reloaded; old single values
// (?type=videos&subject=diet) still read. A tile opens the resource or the
// series page. The episodes of a series fold into one series tile; series
// tiles come first, in the order set under Manage library → Series, then
// everything else in the chosen sort.
// In a desktop window (CD7, mockup Library.dc.html) the search moves into the
// header band, the sheet becomes a checkbox panel on the left that applies as
// you go, and the tiles sit two across, three at 1280px and wider.
export const Route = createFileRoute("/_authenticated/flock/library/")({
  validateSearch: (s: Record<string, unknown>): LibrarySearch => ({
    type: listParam(pickList(s.type, LIBRARY_FILTER_TYPES)),
    subject: listParam(pickList(s.subject, LIBRARY_SUBJECTS)),
    q: pickQuery(s.q),
    sort: (() => { const v = pickOptional(s.sort, LIBRARY_SORTS); return v === "newest" ? undefined : v; })(),
  }),
  component: FlockLibrary,
});

function FlockLibrary() {
  const { t } = useTranslation();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const inputId = useId();
  const filtersButton = useRef<HTMLButtonElement>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const types: LibraryFilterType[] = pickList(search.type, LIBRARY_FILTER_TYPES) ?? [];
  const subjects: LibrarySubject[] = pickList(search.subject, LIBRARY_SUBJECTS) ?? [];
  const sort: LibrarySort = search.sort ?? "newest";
  const activeCount = types.length + subjects.length;

  // Typing stays local and reaches the URL a moment later, so every keystroke
  // doesn't rewrite the address.
  const [text, setText] = useState(search.q ?? "");
  useEffect(() => {
    const id = setTimeout(() => {
      const q = pickQuery(text);
      if (q !== search.q) void navigate({ search: (prev) => ({ ...prev, q }), replace: true });
    }, 300);
    return () => clearTimeout(id);
  }, [text, search.q, navigate]);

  const setFilters = (f: Partial<LibraryFilters>) => void navigate({
    search: (prev) => ({
      ...prev,
      ...(f.types ? { type: listParam(f.types) } : {}),
      ...(f.subjects ? { subject: listParam(f.subjects) } : {}),
      ...(f.sort ? { sort: f.sort === "newest" ? undefined : f.sort } : {}),
    }),
    replace: true,
  });
  const closeSheet = () => { setSheetOpen(false); filtersButton.current?.focus(); };

  const { data: isAdmin } = useIsAdmin();
  const { data: results, isLoading, isError, refetch } = useLibrarySearch({
    q: search.q, types: types.map((v) => resourceTypeFor(v)!), topics: subjects, sort,
  });
  const { data: urls } = useLibraryFileUrls((results ?? []).flatMap((r) => [r.cover_path, r.series_cover_path, r.series_first_chapter_cover_path, r.series_first_episode_cover_path]));
  // Video thumbnails stand in for a missing cover photo, on a resource or on
  // the first episode of a series.
  const { data: videos } = useLibraryVideos((results ?? []).flatMap((r) => [
    r.has_video && !r.cover_path ? r.id : null,
    r.series_first_episode_has_video && !r.series_first_episode_cover_path ? r.series_first_episode_id : null,
  ]));
  const url = (p: string | null | undefined) => (p ? urls?.[p] : undefined);
  const filtered = !!search.q || activeCount > 0;
  const list = results ?? [];
  const items = groupLibraryList(list);

  const chips = [
    ...types.map((v) => ({ key: `type-${v}`, label: filterTypeLabel(t, v), remove: () => setFilters({ types: types.filter((x) => x !== v) }) })),
    ...subjects.map((v) => ({ key: `subject-${v}`, label: subjectLabel(t, v), remove: () => setFilters({ subjects: subjects.filter((x) => x !== v) }) })),
  ];

  // Null on the server, during hydration and off desktop: the phone page.
  const desktop = useDesktopLayout();
  const manage = isAdmin && (
    <Link to="/admin/library" data-testid="manage-library"
      className={`inline-flex min-h-[44px] items-center gap-2 self-end rounded-full bg-white px-4 text-[14px] font-[700] ${desktop ? "shrink-0 transition-[filter] hover:brightness-95 outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2d6a4f]" : ""}`}
      style={{ color: K.forest, border: `1.5px solid ${K.line}` }}>
      <Settings2 className="size-4" aria-hidden="true" />{t("flock.library.manage", "Manage library")}
    </Link>
  );
  const chipRow = chips.length > 0 && (
    <div className="flex flex-wrap items-center gap-2" data-testid="library-active-filters" aria-label={t("flock.library.filters.active", "Filters on")} role="group">
      {chips.map((c) => (
        <button key={c.key} type="button" onClick={c.remove} data-chip={c.key}
          aria-label={t("flock.library.filters.remove", "Remove {{name}}", { name: c.label })}
          className={`inline-flex h-9 items-center gap-1.5 rounded-full pl-3.5 pr-2.5 text-[14px] font-[600] active:scale-[0.98] ${desktop ? "cursor-pointer hover:brightness-95 outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2d6a4f]" : ""}`}
          style={{ background: K.limeLight, color: K.forest, border: `1.5px solid ${K.forest}` }}>
          {c.label}<X className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
        </button>
      ))}
      {/* On desktop the filter panel has its own Clear all. */}
      {!desktop && (
        <button type="button" data-testid="library-clear-filters" onClick={() => setFilters({ types: [], subjects: [] })}
          className="h-9 px-2 text-[14px] font-[600]" style={{ color: K.moss }}>
          {t("flock.library.filters.clear", "Clear all")}
        </button>
      )}
    </div>
  );
  const shelf = isLoading && !results
    ? <div className="grid min-h-[120px] place-items-center" role="status" aria-label={t("flock.library.loading", "Loading the library")}><Loader2 className="size-7 animate-spin" style={{ color: K.moss }} /></div>
    : isError && !results
      ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center" role="alert">
          <p className="m-0 text-[15px]" style={{ color: K.ink }}>{t("flock.library.error", "We couldn't load the library just now.")}</p>
          <button type="button" onClick={() => void refetch()} className="min-h-[44px] px-4 text-[15px] font-[700]" style={{ color: K.moss }}>{t("flock.library.retry", "Try again")}</button>
        </div>
      )
      : list.length > 0
        ? (
          <ul className="m-0 grid list-none grid-cols-2 gap-2.5 p-0 desk:gap-4! desk-wide:grid-cols-3" data-testid="library-results" aria-label={t("flock.library.results", "Library resources")}>
            {items.map((it) => it.kind === "series"
              ? <SeriesTile key={`series-${it.key}`} seriesId={it.seriesId} name={it.name} count={it.count}
                  picture={it.seriesId
                    // Series cover → first chapter's picture (its cover, else its first episode's) → first episode's.
                    ? firstPic(
                        pic(url(it.first.series_cover_path), it.first.series_cover_focus_x, it.first.series_cover_focus_y),
                        pic(url(it.first.series_first_chapter_cover_path), it.first.series_first_chapter_cover_focus_x, it.first.series_first_chapter_cover_focus_y),
                        it.first.series_first_episode_id
                          ? cardPicture({ id: it.first.series_first_episode_id, cover_path: it.first.series_first_episode_cover_path ?? null,
                              cover_focus_x: it.first.series_first_episode_cover_focus_x, cover_focus_y: it.first.series_first_episode_cover_focus_y }, urls, videos)
                          : undefined,
                        ...it.episodes.map((e) => cardPicture(e, urls, videos)))
                    : firstPic(...it.episodes.map((e) => cardPicture(e, urls, videos)))} />
              : <ResourceTile key={it.resource.id} r={it.resource} picture={cardPicture(it.resource, urls, videos)} />)}
          </ul>
        )
        : filtered
          ? (
            <FlockEmpty icon={<Library className="size-6" />} title={t("flock.library.empty.filteredTitle", "Nothing matches yet")}>
              {t("flock.library.empty.filtered", "Nothing in the library matches that yet. New guides and recordings are on the way.")}
            </FlockEmpty>
          )
          : (
            <FlockEmpty icon={<Library className="size-6" />} title={t("flock.library.empty.title", "The shelves are filling")}>
              {t("flock.library.empty.line", "Guides, recordings, and podcast episodes will live here, ready to search by subject.")}
            </FlockEmpty>
          );

  if (desktop) {
    return (
      <>
        <FlockHeader wide title={t("flock.library.title", "Library")} line={<LibraryHeaderSearch value={text} onChange={setText} />} />
        <FlockWideBody>
          <div className="flex items-start gap-6" data-testid="library-desk">
            <LibraryFilterPanel types={types} subjects={subjects} sort={sort} onChange={setFilters} />
            <section className="flex min-w-0 flex-1 flex-col gap-3.5" aria-label={t("flock.library.results", "Library resources")}>
              {(chipRow || manage) && (
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">{chipRow}</div>
                  {manage}
                </div>
              )}
              {shelf}
            </section>
          </div>
        </FlockWideBody>
      </>
    );
  }

  return (
    <>
      <FlockHeader wide title={t("flock.library.title", "Library")} />
      <FlockWideBody>
        {manage}
        <div className="flex flex-col gap-2">
          <div className="flex gap-2.5">
            <div role="search" className="min-w-0 flex-1">
              <label htmlFor={inputId} className="sr-only">{t("flock.library.searchLabel", "Search the library")}</label>
              <div className="flex h-12 items-center gap-2.5 rounded-full bg-white px-4" style={{ border: "1.5px solid #e1e8df" }}>
                <Search className="size-[18px] shrink-0" style={{ color: K.quiet }} aria-hidden="true" />
                <input
                  id={inputId}
                  type="search"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={t("flock.library.searchPlaceholder", "Search the library")}
                  maxLength={100}
                  enterKeyHint="search"
                  className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none"
                  style={{ color: K.forest }}
                />
              </div>
            </div>
            <button ref={filtersButton} type="button" data-testid="library-filters-button" aria-haspopup="dialog"
              aria-label={activeCount > 0
                ? t("flock.library.filters.buttonOn", "Filters, {{n}} on", { n: activeCount })
                : t("flock.library.filters.button", "Filters")}
              onClick={() => setSheetOpen(true)}
              className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full px-4 text-[15px] font-[600] text-white active:scale-[0.98]"
              style={{ background: K.forest }}>
              <SlidersHorizontal className="size-4" aria-hidden="true" />
              {t("flock.library.filters.button", "Filters")}
              {activeCount > 0 && (
                <span data-testid="library-filters-count" aria-hidden="true"
                  className="grid h-[22px] min-w-[22px] place-items-center rounded-full px-1.5 text-[12.5px] font-[700]"
                  style={{ background: K.lime, color: K.forest }}>{activeCount}</span>
              )}
            </button>
          </div>
          <p className="m-0 px-1 text-[13px]" style={{ color: K.quiet }} data-testid="library-sort-line">{sortLine(t, sort)}</p>
        </div>
        {chipRow}
        {shelf}
      </FlockWideBody>
      {sheetOpen && (
        <LibraryFiltersSheet
          q={search.q}
          initial={{ types, subjects, sort }}
          onClose={closeSheet}
          onApply={(f) => { setFilters(f); closeSheet(); }}
        />
      )}
    </>
  );
}
