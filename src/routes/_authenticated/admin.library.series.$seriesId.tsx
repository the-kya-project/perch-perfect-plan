import { useId, useRef, useState } from "react";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { K, KyaBackRow, KyaBody, KyaField, KyaHeader, KyaPage, KyaPrimaryButton, KyaSecondaryButton, KyaTitle } from "@/components/kya";
import { AdminOnly } from "@/components/flock/AdminOnly";
import { CoverRow, FocusPicker, OrderButtons, SmallButton, TextBox } from "@/components/flock/LibraryAdminParts";
import { FLOCK_ENABLED_QUERY } from "@/lib/flock";
import { useIsAdmin } from "@/lib/flockData";
import {
  deleteChapter, deleteSeries, focusPosition, isStillInUse, LibraryFileError, moveLibraryItem, newSortOrder, removeLibraryFiles, saveChapter, saveSeries,
  uploadCover, useAdminLibrary, useAdminSeries, useInvalidateLibrary, useLibraryFileUrls,
  type AdminSeries, type LibraryChapter, type ResourceDraft,
} from "@/lib/flockLibrary";
import { useFormInProgress } from "@/lib/formsInProgress";

// One series under Manage library → Series (20261129120000_flock_library_series_chapters):
// its title, short summary, description and cover, then its chapters (all
// optional): add, edit, move up or down, remove. A series or chapter can be
// removed only once nothing is filed under it (the database refuses
// otherwise). Covers go in the private flock-library bucket, like resource
// covers. "new" makes a new series; chapters come once it's saved. Behind the
// Flock gate, then admins only (RLS refuses everyone else on every call).
export const Route = createFileRoute("/_authenticated/admin/library/series/$seriesId")({
  head: () => ({ meta: [{ title: "Edit series — Kya & Co." }, { name: "robots", content: "noindex,nofollow" }] }),
  beforeLoad: async ({ context }) => {
    const enabled = await context.queryClient.fetchQuery(FLOCK_ENABLED_QUERY).catch(() => false);
    if (!enabled) throw redirect({ to: "/dashboard", replace: true });
  },
  component: () => <AdminOnly><SeriesLoader /></AdminOnly>,
});

function SeriesLoader() {
  const { seriesId } = Route.useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: isAdmin } = useIsAdmin();
  const { data: list, isLoading } = useAdminSeries(isAdmin === true);
  const { data: resources } = useAdminLibrary(isAdmin === true);
  const isNew = seriesId === "new";
  if (isLoading || !list) {
    return <KyaPage><div className="grid min-h-[60vh] place-items-center" role="status" aria-label="Loading"><Loader2 className="size-8 animate-spin" style={{ color: K.moss }} /></div></KyaPage>;
  }
  const found = list.find((s) => s.id === seriesId);
  if (!isNew && !found) {
    return (
      <KyaPage>
        <KyaHeader>
          <KyaBackRow label={t("headers.back", "Back")} onBack={() => void navigate({ to: "/admin/library/series" })} />
          <KyaTitle title={t("flock.libraryAdmin.seriesMissing", "Series not found")} line={t("flock.libraryAdmin.missingLine", "It may have been deleted.")} />
        </KyaHeader>
      </KyaPage>
    );
  }
  const blank: AdminSeries = { id: "", title: "", summary: "", description: "", cover_path: null, cover_focus_x: null, cover_focus_y: null, sort_order: newSortOrder(list), chapters: [] };
  return <SeriesEditor key={found?.id ?? "new"} initial={found ?? blank} resources={(resources ?? []).filter((r) => found && r.series_id === found.id)} />;
}

function SeriesEditor({ initial, resources }: { initial: AdminSeries; resources: ResourceDraft[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const invalidate = useInvalidateLibrary();
  const ids = { title: useId(), summary: useId(), description: useId() };
  const [title, setTitle] = useState(initial.title);
  const [summary, setSummary] = useState(initial.summary);
  const [description, setDescription] = useState(initial.description);
  const [cover, setCover] = useState<string | null>(initial.cover_path);
  const [fx, setFx] = useState<number | null>(initial.cover_focus_x);
  const [fy, setFy] = useState<number | null>(initial.cover_focus_y);
  const savedCover = useRef<string | null>(initial.cover_path);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<null | "save" | "cover" | "delete" | "move">(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  useFormInProgress(dirty && busy === null);
  const isNew = !initial.id;
  const chapters = initial.chapters;
  const { data: urls } = useLibraryFileUrls([cover, ...chapters.map((c) => c.cover_path)]);
  const touch = () => { setDirty(true); setNotice(null); };

  const pickCover = async (f: File) => {
    setBusy("cover"); setError(null);
    try {
      const path = await uploadCover(f);
      if (cover && cover !== savedCover.current) await removeLibraryFiles([cover]);
      // A new photo starts with its middle in view.
      setCover(path); setFx(null); setFy(null); touch();
    } catch (e) {
      setError(e instanceof LibraryFileError ? e.message : t("flock.review.error", "That didn't save. Try again."));
    } finally { setBusy(null); }
  };
  const removeCover = async () => {
    if (cover && cover !== savedCover.current) await removeLibraryFiles([cover]);
    setCover(null); setFx(null); setFy(null); touch();
  };

  const save = async () => {
    if (!title.trim()) { setError(t("flock.libraryAdmin.seriesNeedsTitle", "Give the series a title first.")); return; }
    setBusy("save"); setError(null);
    try {
      const id = await saveSeries({ id: initial.id || null, title, summary, description, cover_path: cover, cover_focus_x: fx, cover_focus_y: fy, sort_order: initial.sort_order });
      if (savedCover.current && savedCover.current !== cover) await removeLibraryFiles([savedCover.current]);
      savedCover.current = cover;
      setDirty(false);
      await invalidate();
      if (isNew) {
        void navigate({ to: "/admin/library/series/$seriesId", params: { seriesId: id }, replace: true });
        return;
      }
      setNotice(t("flock.libraryAdmin.seriesSaved", "Series saved."));
    } catch {
      setError(t("flock.review.error", "That didn't save. Try again."));
    } finally { setBusy(null); }
  };

  const remove = async () => {
    setBusy("delete"); setError(null);
    try {
      await deleteSeries({ id: initial.id, cover_path: savedCover.current, chapters });
      if (cover && cover !== savedCover.current) await removeLibraryFiles([cover]);
      setDirty(false);
      await invalidate();
      void navigate({ to: "/admin/library/series", replace: true });
    } catch (e) {
      setError(isStillInUse(e)
        ? t("flock.libraryAdmin.seriesInUse", "This series still has episodes. Move them to another series or take them out of it first.")
        : t("flock.review.error", "That didn't save. Try again."));
      setBusy(null);
    }
  };

  const move = async (id: string, dir: -1 | 1) => {
    setBusy("move"); setError(null);
    try { await moveLibraryItem("library_chapters", chapters, id, dir); await invalidate(); }
    catch { setError(t("flock.review.error", "That didn't save. Try again.")); }
    finally { setBusy(null); }
  };

  return (
    <KyaPage>
      <KyaHeader>
        <KyaBackRow label={t("headers.back", "Back")} onBack={() => void navigate({ to: "/admin/library/series" })} />
        <KyaTitle title={isNew ? t("flock.libraryAdmin.newSeries", "New series") : t("flock.libraryAdmin.editSeries", "Edit series")}
          line={t("flock.libraryAdmin.seriesEditLine", "Members see it once one of its episodes is published.")} />
      </KyaHeader>
      <KyaBody>
        <div className="flex flex-col gap-4" data-testid="series-form">
          <KyaField id={ids.title} label={t("flock.libraryAdmin.titleLabel", "Title")} value={title} maxLength={120}
            placeholder={t("flock.libraryAdmin.seriesTitlePlaceholder", "Kya's journey")}
            onChange={(e) => { setTitle(e.target.value); touch(); }} data-testid="series-title-input" />
          <TextBox id={ids.summary} label={t("flock.libraryAdmin.summaryLabel", "Short summary")} value={summary} max={300} rows={2}
            hint={t("flock.libraryAdmin.seriesSummaryHint", "One or two sentences. Shows on the series card and page.")}
            onChange={(v) => { setSummary(v); touch(); }} testId="series-summary-input" />
          <TextBox id={ids.description} label={t("flock.libraryAdmin.seriesDescriptionLabel", "Description (optional)")} value={description} max={4000} rows={5}
            hint={t("flock.libraryAdmin.seriesDescriptionHint", "A little more about the series, for the top of its page. A blank line starts a new paragraph.")}
            onChange={(v) => { setDescription(v); touch(); }} testId="series-description-input" />
          <div className="flex flex-col gap-1.5">
            <span className="text-[13.5px] font-[700]" style={{ color: K.forest }}>{t("flock.libraryAdmin.coverOptional", "Cover photo (optional)")}</span>
            <CoverRow url={cover ? urls?.[cover] : undefined} position={focusPosition(fx, fy)} has={!!cover} busy={busy === "cover"} disabled={busy !== null}
              onPick={(f) => void pickCover(f)} onRemove={() => void removeCover()} testId="series-cover" />
            {cover && urls?.[cover] && (
              <FocusPicker url={urls[cover]} x={fx} y={fy} onChange={(x, y) => { setFx(x); setFy(y); touch(); }}
                wideLabel={t("flock.libraryAdmin.focusTile", "In the Library")} testId="series-focus" />
            )}
            <p className="m-0 px-1 text-[13px] leading-[1.4]" style={{ color: K.quiet }}>
              {t("flock.libraryAdmin.seriesCoverHint", "Without one, the series uses its first chapter's picture, then its first episode's.")}
            </p>
          </div>

          {error && <p role="alert" className="m-0 text-[15px]" style={{ color: K.red }} data-testid="series-error">{error}</p>}
          {notice && <p role="status" className="m-0 rounded-[14px] px-4 py-3 text-[15px] font-[700]" style={{ background: K.lime, color: K.forest }}>{notice}</p>}
          <div data-testid="series-save">
            <KyaPrimaryButton onClick={() => void save()} disabled={busy !== null || !title.trim()}>
              {busy === "save" ? t("flock.idea.saving", "Saving…") : isNew ? t("flock.libraryAdmin.createSeries", "Create series") : t("flock.libraryAdmin.saveSeries", "Save series")}
            </KyaPrimaryButton>
          </div>

          {!isNew && (
            <section className="flex flex-col gap-2.5 pt-2" aria-labelledby="chapters-heading" data-testid="chapters">
              <h2 id="chapters-heading" className="m-0 text-[18px] font-[700]" style={{ color: K.forest }}>{t("flock.libraryAdmin.chaptersTitle", "Chapters (optional)")}</h2>
              <p className="m-0 text-[13.5px] leading-[1.45]" style={{ color: K.quiet }}>
                {t("flock.libraryAdmin.chaptersHint", "Leave this empty for a simple series. With chapters, each episode goes in one, and episodes play through each chapter in order.")}
              </p>
              {chapters.length > 0 && (
                <ul className="m-0 flex list-none flex-col gap-2 p-0" data-testid="chapter-list">
                  {chapters.map((c, i) => {
                    const count = resources.filter((r) => r.chapter_id === c.id).length;
                    return (
                      <li key={c.id} className="flex flex-col gap-2 rounded-[16px] bg-white p-3" data-chapter-id={c.id}>
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => setOpen(open === c.id ? null : c.id)} aria-expanded={open === c.id}
                            className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 text-left" style={{ color: K.forest }} data-testid="chapter-row">
                            <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-[12px] text-[15px] font-[700]" style={{ background: K.mist }}>
                              {c.cover_path && urls?.[c.cover_path] ? <img src={urls[c.cover_path]} alt="" className="size-full object-cover" style={{ objectPosition: focusPosition(c.cover_focus_x, c.cover_focus_y) }} /> : i + 1}
                            </span>
                            <span className="flex min-w-0 flex-1 flex-col">
                              <span className="truncate text-[15px] font-[700]" data-testid="chapter-row-title">{c.title}</span>
                              <span className="text-[12.5px]" style={{ color: K.quiet }}>
                                {t("flock.libraryAdmin.chapterEpisodes", "{{count}} episodes", { count, defaultValue_one: "{{count}} episode" })}
                              </span>
                            </span>
                          </button>
                          <OrderButtons first={i === 0} last={i === chapters.length - 1} disabled={busy !== null} onMove={(dir) => void move(c.id, dir)} name={c.title} />
                        </div>
                        {open === c.id && <ChapterForm seriesId={initial.id} chapter={c} sortOrder={c.sort_order} episodeCount={count} urls={urls} onDone={() => setOpen(null)} />}
                      </li>
                    );
                  })}
                </ul>
              )}
              {adding
                ? <div className="rounded-[16px] bg-white p-3"><ChapterForm seriesId={initial.id} chapter={null} sortOrder={newSortOrder(chapters)} episodeCount={0} urls={urls} onDone={() => setAdding(false)} /></div>
                : (
                  <div className="flex flex-col" data-testid="add-chapter">
                    <KyaSecondaryButton onClick={() => setAdding(true)} disabled={busy !== null} icon={<Plus className="size-4" aria-hidden="true" />}>
                      {t("flock.libraryAdmin.addChapter", "Add a chapter")}
                    </KyaSecondaryButton>
                  </div>
                )}
            </section>
          )}

          {!isNew && (
            <section className="flex flex-col gap-2 pt-2" data-testid="series-episodes">
              <h2 className="m-0 text-[18px] font-[700]" style={{ color: K.forest }}>{t("flock.library.episodes", "Episodes")}</h2>
              {resources.length === 0
                ? <p className="m-0 text-[13.5px] leading-[1.45]" style={{ color: K.quiet }}>{t("flock.libraryAdmin.seriesNoEpisodes", "Nothing in this series yet. Open a resource and pick this series to add it.")}</p>
                : (
                  <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                    {resources.map((r) => (
                      <li key={r.id}>
                        <Link to="/admin/library/$resourceId" params={{ resourceId: r.id! }} className="flex min-h-[44px] items-center gap-2 rounded-[12px] bg-white px-3 text-[14.5px]" style={{ color: K.forest }}>
                          <span className="min-w-0 flex-1 truncate font-[700]">{r.title || t("flock.library.untitled", "Untitled")}</span>
                          <span className="shrink-0 text-[12.5px]" style={{ color: K.quiet }}>
                            {[chapters.find((c) => c.id === r.chapter_id)?.title, r.episode_number != null ? t("flock.library.episode", "Episode {{n}}", { n: r.episode_number }) : null,
                              r.status === "published" ? t("flock.libraryAdmin.published", "Published") : t("flock.libraryAdmin.draft", "Draft")].filter(Boolean).join(" · ")}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
            </section>
          )}

          {!isNew && (confirmDelete
            ? (
              <div className="flex flex-col gap-2 rounded-[16px] bg-white p-3" role="alertdialog" aria-label={t("flock.libraryAdmin.deleteSeriesConfirm", "Remove this series?")}>
                <p className="m-0 text-[15px]" style={{ color: K.forest }}>{t("flock.libraryAdmin.deleteSeriesLine", "Remove this series and its chapters for good? This can't be undone.")}</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setConfirmDelete(false)} className="min-h-[44px] flex-1 rounded-full text-[15px] font-[700]" style={{ background: K.mist, color: K.forest }}>{t("flock.libraryAdmin.keep", "Keep it")}</button>
                  <button type="button" onClick={() => void remove()} disabled={busy !== null} data-testid="series-delete-confirm" className="min-h-[44px] flex-1 rounded-full text-[15px] font-[700] text-white" style={{ background: K.red }}>
                    {busy === "delete" ? t("flock.libraryAdmin.deleting", "Deleting…") : t("flock.libraryAdmin.removeYes", "Remove")}
                  </button>
                </div>
              </div>
            )
            : resources.length > 0
              ? <p className="m-0 text-center text-[13.5px]" style={{ color: K.quiet }}>{t("flock.libraryAdmin.seriesRemoveLater", "To remove this series, move its episodes out of it first.")}</p>
              : (
                <button type="button" onClick={() => setConfirmDelete(true)} disabled={busy !== null} data-testid="series-delete"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 text-[15px] font-[700]" style={{ color: K.red }}>
                  <Trash2 className="size-4" aria-hidden="true" />{t("flock.libraryAdmin.deleteSeries", "Remove series")}
                </button>
              ))}
        </div>
      </KyaBody>
    </KyaPage>
  );
}

/** Add (chapter null) or edit one chapter: title, short summary, cover; Save,
 *  and Remove once nothing is filed under it. */
function ChapterForm({ seriesId, chapter, sortOrder, episodeCount, urls, onDone }: {
  seriesId: string; chapter: LibraryChapter | null; sortOrder: number; episodeCount: number; urls: Record<string, string> | undefined; onDone: () => void;
}) {
  const { t } = useTranslation();
  const invalidate = useInvalidateLibrary();
  const ids = { title: useId(), summary: useId() };
  const [title, setTitle] = useState(chapter?.title ?? "");
  const [summary, setSummary] = useState(chapter?.summary ?? "");
  const [cover, setCover] = useState<string | null>(chapter?.cover_path ?? null);
  const [fx, setFx] = useState<number | null>(chapter?.cover_focus_x ?? null);
  const [fy, setFy] = useState<number | null>(chapter?.cover_focus_y ?? null);
  const saved = chapter?.cover_path ?? null;
  const [busy, setBusy] = useState<null | "save" | "cover" | "delete">(null);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  useFormInProgress(dirty && busy === null);
  const { data: ownUrls } = useLibraryFileUrls([cover !== saved ? cover : null]);
  const coverUrl = cover ? (urls?.[cover] ?? ownUrls?.[cover]) : undefined;

  const pickCover = async (f: File) => {
    setBusy("cover"); setError(null);
    try {
      const path = await uploadCover(f);
      if (cover && cover !== saved) await removeLibraryFiles([cover]);
      setCover(path); setFx(null); setFy(null); setDirty(true);
    } catch (e) {
      setError(e instanceof LibraryFileError ? e.message : t("flock.review.error", "That didn't save. Try again."));
    } finally { setBusy(null); }
  };
  const removeCover = async () => {
    if (cover && cover !== saved) await removeLibraryFiles([cover]);
    setCover(null); setFx(null); setFy(null); setDirty(true);
  };
  const cancel = async () => {
    if (cover && cover !== saved) await removeLibraryFiles([cover]);
    onDone();
  };
  const save = async () => {
    if (!title.trim()) { setError(t("flock.libraryAdmin.chapterNeedsTitle", "Give the chapter a title first.")); return; }
    setBusy("save"); setError(null);
    try {
      await saveChapter({ id: chapter?.id ?? null, series_id: seriesId, title, summary, cover_path: cover, cover_focus_x: fx, cover_focus_y: fy, sort_order: sortOrder });
      if (saved && saved !== cover) await removeLibraryFiles([saved]);
      setDirty(false);
      await invalidate();
      onDone();
    } catch {
      setError(t("flock.review.error", "That didn't save. Try again."));
      setBusy(null);
    }
  };
  const remove = async () => {
    if (!chapter) return;
    setBusy("delete"); setError(null);
    try {
      await deleteChapter({ id: chapter.id, cover_path: saved });
      if (cover && cover !== saved) await removeLibraryFiles([cover]);
      setDirty(false);
      await invalidate();
      onDone();
    } catch (e) {
      setError(isStillInUse(e)
        ? t("flock.libraryAdmin.chapterInUse", "This chapter still has episodes. Move them to another chapter first.")
        : t("flock.review.error", "That didn't save. Try again."));
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-3" data-testid="chapter-form">
      <KyaField id={ids.title} label={t("flock.libraryAdmin.chapterTitleLabel", "Chapter title")} value={title} maxLength={120}
        placeholder={t("flock.libraryAdmin.chapterTitlePlaceholder", "Fearful bird")}
        onChange={(e) => { setTitle(e.target.value); setDirty(true); }} data-testid="chapter-title-input" />
      <TextBox id={ids.summary} label={t("flock.libraryAdmin.chapterSummaryLabel", "Short summary (optional)")} value={summary} max={300} rows={2}
        onChange={(v) => { setSummary(v); setDirty(true); }} testId="chapter-summary-input" />
      <CoverRow url={coverUrl} position={focusPosition(fx, fy)} has={!!cover} busy={busy === "cover"} disabled={busy !== null}
        onPick={(f) => void pickCover(f)} onRemove={() => void removeCover()} testId="chapter-cover" />
      {coverUrl && (
        <FocusPicker url={coverUrl} x={fx} y={fy} onChange={(x, y) => { setFx(x); setFy(y); setDirty(true); }}
          wideLabel={t("flock.libraryAdmin.focusChapter", "Chapter picture")} testId="chapter-focus" />
      )}
      <p className="-mt-1 m-0 px-1 text-[13px] leading-[1.4]" style={{ color: K.quiet }}>
        {t("flock.libraryAdmin.chapterCoverHint", "Without a cover, the chapter uses its first episode's picture.")}
      </p>
      {error && <p role="alert" className="m-0 text-[14.5px]" style={{ color: K.red }} data-testid="chapter-error">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <SmallButton onClick={() => void save()} disabled={busy !== null || !title.trim()} testId="chapter-save">
          {busy === "save" ? t("flock.idea.saving", "Saving…") : chapter ? t("flock.libraryAdmin.saveChapter", "Save chapter") : t("flock.libraryAdmin.addThisChapter", "Add chapter")}
        </SmallButton>
        <SmallButton onClick={() => void cancel()} disabled={busy !== null} testId="chapter-cancel">{t("flock.libraryAdmin.cancel", "Cancel")}</SmallButton>
        {chapter && episodeCount === 0 && (
          <button type="button" onClick={() => void remove()} disabled={busy !== null} data-testid="chapter-delete"
            className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 px-2 text-[14px] font-[700]" style={{ color: K.red }}>
            <Trash2 className="size-4" aria-hidden="true" />{busy === "delete" ? t("flock.libraryAdmin.deleting", "Deleting…") : t("flock.libraryAdmin.removeChapter", "Remove chapter")}
          </button>
        )}
      </div>
    </div>
  );
}
