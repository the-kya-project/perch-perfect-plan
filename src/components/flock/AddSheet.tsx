import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "@tanstack/react-router";
import { ChevronRight, MessageSquare, Route as RouteIcon, Scale, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { K, KyaHeading, SHEET_DESK, isTopmostDialog } from "@/components/kya";
import { rememberMode } from "@/lib/flock";
import { FLOCK_SPACES, pickOptional } from "@/lib/flockNav";
import { useYourJourneys } from "@/lib/journeyData";
import { sortYourJourneys } from "@/lib/journeys";

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
// How far down a drag has to go before letting go closes the sheet.
const SWIPE_CLOSE_PX = 80;

const ROW_CLASS = "flex min-h-[66px] w-full items-center gap-3 rounded-[16px] px-3.5 py-3 text-left active:scale-[0.99]";
const PLAIN_ROW: CSSProperties = { background: "#f4f7f3", border: "1px solid var(--sage-100)", color: K.forest };

function RowBody({ icon, iconStyle, name, line, lineColor }: {
  icon: ReactNode; iconStyle: CSSProperties; name: string; line?: string; lineColor: string;
}) {
  return (
    <>
      <span className="grid size-[42px] shrink-0 place-items-center rounded-full" style={iconStyle} aria-hidden="true">{icon}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[16px] font-[700]">{name}</span>
        {line && <span className="line-clamp-2 text-[13px] leading-[1.4]" style={{ color: lineColor }} data-testid="add-row-line">{line}</span>}
      </span>
    </>
  );
}

const LIME_ICON: CSSProperties = { background: "#d4ebb8", color: K.forest };

/**
 * Add something, from the bar's gold center button (backlog CR6, spec §5,
 * mockup Final-03-Add): Weigh & check your flock (the care app's /check, and
 * the app stays in care afterwards), Post to the community (the Feed's space,
 * when one is chosen, comes along), and Post a journey update (one open
 * journey goes straight to its update; several expand into a choice each;
 * none reads "Start a journey"). A real dialog: focus moves in and stays in,
 * Escape, a tap on the dimmed page and a swipe down close it, and FlockShell
 * puts focus back on the button afterwards.
 */
export function AddSheet({ onClose }: { onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const listId = useId();
  const [expanded, setExpanded] = useState(false);
  const [dragY, setDragY] = useState(0);
  const drag = useRef<{ startX: number; startY: number; pointerId: number; vertical: boolean | null } | null>(null);

  const location = useLocation();
  const onFeed = location.pathname === "/flock" || location.pathname === "/flock/";
  const feedSpace = onFeed ? pickOptional((location.search as { space?: unknown }).space, FLOCK_SPACES) : undefined;

  const { data: yours } = useYourJourneys();
  const open = yours ? sortYourJourneys(yours).filter((j) => j.status === "active" && !j.bird?.passed_at) : undefined;
  const title = (j: NonNullable<typeof open>[number]) => `${j.bird?.name ?? ""} · ${j.template?.name ?? j.custom_name ?? ""}`;
  const journeysLine = open && open.length > 0
    ? new Intl.ListFormat(i18n.language, { type: "disjunction" }).format(open.map(title))
    : undefined;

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

  const journeyName = open && open.length === 0
    ? t("flock.add.startJourney", "Start a journey")
    : t("flock.add.journey", "Post a journey update");
  const journeyBody = <RowBody icon={<RouteIcon className="size-5" strokeWidth={1.9} />} iconStyle={LIME_ICON} name={journeyName} line={journeysLine} lineColor={K.quiet} />;

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className={`setup-frame fixed inset-0 z-[70] flex items-end justify-center ${SHEET_DESK.frame}`}>
      <button type="button" aria-label={t("flock.add.close", "Close")} tabIndex={-1} onClick={onClose} className={`absolute inset-0 bg-black/50 ${SHEET_DESK.backdrop}`} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="add-sheet"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        className={`relative flex max-h-[85vh] w-full max-w-md flex-col gap-2 overflow-y-auto rounded-t-[26px] bg-white px-4 pb-[max(env(safe-area-inset-bottom),28px)] pt-2.5 ${SHEET_DESK.panel} desk:pb-5 desk:pt-4`}
        style={{ color: K.forest, transform: dragY ? `translateY(${dragY}px)` : undefined, transition: dragY ? "none" : "transform 160ms ease-out" }}
      >
        <div className={`mx-auto h-1 w-10 shrink-0 rounded-full bg-[#d6ddd4] ${SHEET_DESK.handle}`} />
        <div className="flex items-center gap-3 px-1 pb-1">
          <KyaHeading as="h2" size={24} className="min-w-0 flex-1"><span id={titleId}>{t("flock.add.title", "Add something")}</span></KyaHeading>
          <button ref={closeRef} type="button" aria-label={t("flock.add.close", "Close")} onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-full active:scale-95" style={{ background: K.mist, color: K.forest }}>
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <Link to="/check" onClick={() => rememberMode("care")} data-testid="add-check" className={ROW_CLASS}
          style={{ background: K.gold, border: `1px solid ${K.gold}`, color: "#142826" }}>
          <RowBody icon={<Scale className="size-5" strokeWidth={1.9} />} iconStyle={{ background: K.forest, color: "#fff" }}
            name={t("flock.add.check", "Weigh & check your flock")}
            line={t("flock.add.checkLine", "Opens your daily check for all your birds")} lineColor="#3a3a2a" />
        </Link>

        <Link to="/flock/post/new" search={feedSpace ? { space: feedSpace } : {}} data-testid="add-post" className={ROW_CLASS} style={PLAIN_ROW}>
          <RowBody icon={<MessageSquare className="size-5" strokeWidth={1.9} />} iconStyle={LIME_ICON}
            name={t("flock.add.post", "Post to the community")}
            line={t("flock.add.postLine", "Share a win, ask a question, or say hello")} lineColor={K.quiet} />
        </Link>

        {open === undefined ? (
          // Still loading: the row's there, waiting to know where it goes.
          <button type="button" disabled data-testid="add-journey" className={`${ROW_CLASS} opacity-70`} style={PLAIN_ROW}>{journeyBody}</button>
        ) : open.length === 0 ? (
          <Link to="/flock/journeys/start" data-testid="add-journey" className={ROW_CLASS} style={PLAIN_ROW}>{journeyBody}</Link>
        ) : open.length === 1 ? (
          <Link to="/flock/journeys/$journeyId/post" params={{ journeyId: open[0].id }} search={{}} data-testid="add-journey" className={ROW_CLASS} style={PLAIN_ROW}>{journeyBody}</Link>
        ) : (
          <div className="flex flex-col rounded-[16px]" style={PLAIN_ROW}>
            <button type="button" data-testid="add-journey" aria-expanded={expanded} aria-controls={listId} onClick={() => setExpanded((v) => !v)}
              className={ROW_CLASS} style={{ color: K.forest }}>
              {journeyBody}
            </button>
            {expanded && (
              <ul id={listId} className="m-0 flex list-none flex-col gap-1.5 px-3 pb-3" data-testid="add-journey-choices">
                {open.map((j) => (
                  <li key={j.id}>
                    <Link to="/flock/journeys/$journeyId/post" params={{ journeyId: j.id }} search={{}} data-journey={j.id}
                      className="flex min-h-[48px] items-center gap-2 rounded-[12px] bg-white px-3 py-2 text-[15px] font-[600] active:scale-[0.99]"
                      style={{ border: "1px solid var(--sage-100)", color: K.forest }}>
                      <span className="min-w-0 flex-1 truncate">{title(j)}</span>
                      <ChevronRight className="size-[18px] shrink-0" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
