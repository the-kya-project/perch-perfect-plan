import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, Loader2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { K, KyaHeading, isTopmostDialog } from "@/components/kya";
import { subjectLabel } from "@/components/flock/LibraryParts";
import { useLibrarySearch } from "@/lib/flockLibrary";
import {
  LIBRARY_FILTER_TYPES, LIBRARY_SORTS, LIBRARY_SUBJECTS, resourceTypeFor,
  type LibraryFilterType, type LibrarySort, type LibrarySubject,
} from "@/lib/flockNav";

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
// How far down a drag has to go before letting go closes the sheet.
const SWIPE_CLOSE_PX = 80;

export type LibraryFilters = { types: LibraryFilterType[]; subjects: LibrarySubject[]; sort: LibrarySort };

export function filterTypeLabel(t: TFunction, v: LibraryFilterType): string {
  switch (v) {
    case "guides": return t("flock.library.guides", "Guides");
    case "checklists": return t("flock.library.checklists", "Checklists");
    case "videos": return t("flock.library.videos", "Videos");
    case "links": return t("flock.library.links", "Links");
  }
}

export function sortLabel(t: TFunction, v: LibrarySort): string {
  switch (v) {
    case "newest": return t("flock.library.sort.newest", "Newest");
    case "oldest": return t("flock.library.sort.oldest", "Oldest");
    case "az": return t("flock.library.sort.az", "A to Z");
  }
}

/** The quiet line under the search ("Newest first"). */
export function sortLine(t: TFunction, v: LibrarySort): string {
  switch (v) {
    case "newest": return t("flock.library.sort.newestLine", "Newest first");
    case "oldest": return t("flock.library.sort.oldestLine", "Oldest first");
    case "az": return t("flock.library.sort.azLine", "A to Z");
  }
}

const toggle = <T,>(list: T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

function Chip({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className="inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[15px] font-[600] active:scale-[0.98]"
      style={on
        ? { background: K.forest, color: "#fff", border: `1.5px solid ${K.forest}` }
        : { background: "#fff", color: K.forest, border: "1.5px solid #dfe6dd" }}>
      {on && <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />}
      {label}
    </button>
  );
}

function Eyebrow({ id, children }: { id: string; children: ReactNode }) {
  return <div id={id} className="text-[12px] font-[700] uppercase tracking-[0.08em]" style={{ color: "var(--teal-on-cream)" }}>{children}</div>;
}

/**
 * The Library's Filters sheet (backlog CR9, spec §7, mockup Final-07):
 * Type and Subject as multi-select chips, Sort as one choice, then Clear all
 * and "Show N resources", which applies and closes. Nothing changes on the
 * Library until then; the count is a live search with the sheet's choices
 * and the Library's search words. A real dialog: focus moves in and stays
 * in, Escape, a tap on the dimmed page and a swipe down close it without
 * applying, and the Library puts focus back on the Filters button.
 */
export function LibraryFiltersSheet({ q, initial, onApply, onClose }: {
  q?: string; initial: LibraryFilters; onApply: (f: LibraryFilters) => void; onClose: () => void;
}) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const typeId = useId();
  const subjectId = useId();
  const sortId = useId();
  const [types, setTypes] = useState(initial.types);
  const [subjects, setSubjects] = useState(initial.subjects);
  const [sort, setSort] = useState(initial.sort);
  const [dragY, setDragY] = useState(0);
  const drag = useRef<{ startX: number; startY: number; pointerId: number; vertical: boolean | null } | null>(null);

  const { data: results, isFetching } = useLibrarySearch({
    q, types: types.map((v) => resourceTypeFor(v)!), topics: subjects, sort,
  });
  const count = results?.length;

  useEffect(() => {
    const dialog = dialogRef.current;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (!isTopmostDialog(dialogRef.current)) return;
      if (e.key === "Escape") { e.preventDefault(); onClose(); return; }
      if (e.key !== "Tab" || !dialog) return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !dialog.contains(active))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (active === last || !dialog.contains(active))) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  // Swipe down to close. Sideways drags are left alone.
  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.pointerType === "mouse") return;
    drag.current = { startX: e.clientX, startY: e.clientY, pointerId: e.pointerId, vertical: null };
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (d.vertical === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) d.vertical = Math.abs(dy) > Math.abs(dx);
    if (d.vertical) setDragY(Math.max(0, dy));
  };
  const onPointerEnd = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    drag.current = null;
    if (d.vertical && e.clientY - d.startY > SWIPE_CLOSE_PX) onClose();
    else setDragY(0);
  };

  const showLabel = count === undefined
    ? t("flock.library.filters.showLoading", "Show resources")
    : t("flock.library.filters.show", "Show {{count}} resources", { count, defaultValue_one: "Show {{count}} resource" });

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="setup-frame fixed inset-0 z-[70] flex items-end justify-center">
      <button type="button" aria-label={t("flock.library.filters.close", "Close")} tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-black/50" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="library-filters"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        className="relative flex max-h-[88vh] w-full max-w-md flex-col gap-[18px] overflow-y-auto rounded-t-[24px] bg-white px-5 pb-[max(env(safe-area-inset-bottom),24px)] pt-2.5"
        style={{ color: K.forest, transform: dragY ? `translateY(${dragY}px)` : undefined, transition: dragY ? "none" : "transform 160ms ease-out" }}
      >
        <div className="mx-auto h-1 w-10 shrink-0 rounded-full bg-[#d6ddd4]" />
        <div className="flex items-center gap-3">
          <KyaHeading as="h2" size={24} className="min-w-0 flex-1"><span id={titleId}>{t("flock.library.filters.title", "Filters")}</span></KyaHeading>
          <button ref={closeRef} type="button" aria-label={t("flock.library.filters.close", "Close")} onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-full active:scale-95" style={{ background: K.mist, color: K.forest }}>
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-2.5">
          <Eyebrow id={typeId}>
            {t("flock.library.filters.type", "Type")}
            <span className="font-[500] normal-case tracking-normal" style={{ color: K.quiet }}> · {t("flock.library.filters.typeHint", "pick as many as you like")}</span>
          </Eyebrow>
          <div role="group" aria-labelledby={typeId} className="flex flex-wrap gap-2" data-testid="filter-types">
            {LIBRARY_FILTER_TYPES.map((v) => <Chip key={v} on={types.includes(v)} label={filterTypeLabel(t, v)} onClick={() => setTypes((cur) => toggle(cur, v))} />)}
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <Eyebrow id={subjectId}>{t("flock.library.filters.subject", "Subject")}</Eyebrow>
          <div role="group" aria-labelledby={subjectId} className="flex flex-wrap gap-2" data-testid="filter-subjects">
            {LIBRARY_SUBJECTS.map((v) => <Chip key={v} on={subjects.includes(v)} label={subjectLabel(t, v)} onClick={() => setSubjects((cur) => toggle(cur, v))} />)}
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <Eyebrow id={sortId}>{t("flock.library.filters.sort", "Sort")}</Eyebrow>
          <div role="radiogroup" aria-labelledby={sortId} className="flex rounded-[22px] p-1" style={{ background: "#eef2ec" }} data-testid="filter-sort">
            {LIBRARY_SORTS.map((v) => (
              <button key={v} type="button" role="radio" aria-checked={sort === v} onClick={() => setSort(v)}
                className="h-[38px] flex-1 rounded-[19px] text-[14px]"
                style={sort === v ? { background: "#fff", color: K.forest, fontWeight: 600 } : { background: "transparent", color: K.quiet }}>
                {sortLabel(t, v)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 pt-4" style={{ borderTop: "1px solid #eef2ec" }}>
          <button type="button" data-testid="filters-clear"
            onClick={() => { setTypes([]); setSubjects([]); setSort("newest"); }}
            className="h-[52px] px-[18px] text-[15px] font-[600]" style={{ color: K.moss }}>
            {t("flock.library.filters.clear", "Clear all")}
          </button>
          <button type="button" data-testid="filters-show" aria-live="polite"
            onClick={() => onApply({ types, subjects, sort })}
            className="inline-flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full text-[16px] font-[600] text-white active:scale-[0.99]"
            style={{ background: K.forest }}>
            {isFetching && count === undefined && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {showLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
