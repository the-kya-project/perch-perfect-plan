import { useId } from "react";
import { Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { K } from "@/components/kya";
import { subjectLabel } from "@/components/flock/LibraryParts";
import { filterTypeLabel, sortLine, type LibraryFilters } from "@/components/flock/LibraryFilters";
import {
  LIBRARY_FILTER_TYPES, LIBRARY_SORTS, LIBRARY_SUBJECTS,
  type LibraryFilterType, type LibrarySort, type LibrarySubject,
} from "@/lib/flockNav";

// The Library in a desktop window (backlog CD7, docs/desktop-audit/mockups/
// Library.dc.html): the search sits in the header band, at the right, level
// with the title, and the Filters sheet becomes a panel on the left with a
// checkbox for every type and subject and a sort menu. Every change goes
// straight to the URL (the same ?type=&subject=&sort= the sheet sets), so
// links and the phone's sheet keep working. The Library page draws these only
// once useDesktopLayout() says it's a desktop window, so phones, the Duo,
// iPads and the apps never render them.

const FOCUS = "outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2d6a4f]";

const toggle = <T,>(list: T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** The header band's search, passed as FlockHeader's line: pulled up level
 *  with the 36px title (41px tall, 8px above the line) at the right. */
export function LibraryHeaderSearch({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation();
  const inputId = useId();
  return (
    <span className="flex justify-end">
      <span role="search" className="-mt-[50px] block w-[420px] max-w-[60%]" data-testid="library-desk-search">
        <label htmlFor={inputId} className="sr-only">{t("flock.library.searchLabel", "Search the library")}</label>
        <span className="flex h-[42px] items-center gap-2 rounded-full bg-white px-3.5 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-white">
          <Search className="size-4 shrink-0" style={{ color: K.quiet }} aria-hidden="true" />
          <input
            id={inputId}
            type="search"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={t("flock.library.searchPlaceholder", "Search the library")}
            maxLength={100}
            enterKeyHint="search"
            className="h-full min-w-0 flex-1 bg-transparent text-[14px] outline-none"
            style={{ color: K.forest }}
          />
        </span>
      </span>
    </span>
  );
}

function Legend({ children }: { children: string }) {
  return (
    <legend className="p-0 pb-2 text-[11px] font-[600] uppercase tracking-[0.08em]" style={{ color: "var(--teal-on-cream)" }}>
      {children}
    </legend>
  );
}

function Check({ checked, label, onChange, testId }: { checked: boolean; label: string; onChange: () => void; testId: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-[6px] text-[14px] hover:underline" data-filter={testId}>
      <input type="checkbox" checked={checked} onChange={onChange}
        className={`m-0 size-4 cursor-pointer ${FOCUS}`} style={{ accentColor: K.forest }} />
      {label}
    </label>
  );
}

/** The left-hand filter panel: Type and Subject as checkboxes (several at
 *  once), Sort as a menu, and Clear all. Applies as you go. */
export function LibraryFilterPanel({ types, subjects, sort, onChange }: {
  types: LibraryFilterType[]; subjects: LibrarySubject[]; sort: LibrarySort; onChange: (f: Partial<LibraryFilters>) => void;
}) {
  const { t } = useTranslation();
  const sortId = useId();
  const any = types.length + subjects.length > 0 || sort !== "newest";
  return (
    <aside aria-label={t("flock.library.filters.title", "Filters")} data-testid="library-filter-panel"
      className="flex w-[220px] shrink-0 flex-col gap-[18px] rounded-[20px] bg-white p-[18px]" style={{ color: K.forest }}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[15px] font-[600]">{t("flock.library.filters.title", "Filters")}</span>
        {any && (
          <button type="button" data-testid="library-panel-clear" onClick={() => onChange({ types: [], subjects: [], sort: "newest" })}
            className={`cursor-pointer rounded-[6px] p-0 text-[13px] font-[600] hover:underline ${FOCUS}`} style={{ color: K.moss }}>
            {t("flock.library.filters.clear", "Clear all")}
          </button>
        )}
      </div>
      <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0" data-testid="panel-types">
        <Legend>{t("flock.library.filters.type", "Type")}</Legend>
        {LIBRARY_FILTER_TYPES.map((v) => (
          <Check key={v} testId={`type-${v}`} checked={types.includes(v)} label={filterTypeLabel(t, v)} onChange={() => onChange({ types: toggle(types, v) })} />
        ))}
      </fieldset>
      <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0" data-testid="panel-subjects">
        <Legend>{t("flock.library.filters.subject", "Subject")}</Legend>
        {LIBRARY_SUBJECTS.map((v) => (
          <Check key={v} testId={`subject-${v}`} checked={subjects.includes(v)} label={subjectLabel(t, v)} onChange={() => onChange({ subjects: toggle(subjects, v) })} />
        ))}
      </fieldset>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={sortId} className="text-[13px]" style={{ color: K.quiet }}>{t("flock.library.filters.sort", "Sort")}</label>
        <select id={sortId} value={sort} data-testid="panel-sort"
          onChange={(e) => onChange({ sort: e.target.value as LibrarySort })}
          className={`h-[38px] cursor-pointer rounded-[10px] bg-white px-2.5 text-[14px] ${FOCUS}`}
          style={{ border: "1px solid #dfe6dd", color: K.forest }}>
          {LIBRARY_SORTS.map((v) => <option key={v} value={v}>{sortLine(t, v)}</option>)}
        </select>
      </div>
    </aside>
  );
}
