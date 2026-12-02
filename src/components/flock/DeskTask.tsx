import { useEffect, useRef, type ReactNode } from "react";
import { isTopmostDialog } from "@/components/kya";
import { useDesktopLayout } from "@/lib/duo";
import { restoreDialogFocus } from "@/lib/flockDialogReturn";

// A Community task as a centered dialog in a desktop window (backlog CD5,
// docs/desktop-audit/mockups/NewPost.dc.html): 600px wide, 60px from the top,
// over the dimmed page, with the task's own forest header inside. CSS decides
// the look (the desk: variant, styles.css), so the first paint is right and
// nothing differs between server and browser. Everywhere else both wrappers
// are `display: contents`, so phones, the Duo and iPads lay the task out
// exactly as before. In a desktop window it's also a modal dialog: Escape
// does what the task's Cancel or Close does, Tab stays inside, and on closing
// focus goes back to what opened it (lib/flockDialogReturn.ts). A click on
// the dimmed page doesn't close it, so nothing half-written is lost.

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function DeskTask({ onClose, labelledBy, children }: {
  /** The task's own Cancel / Close. */
  onClose: () => void;
  /** Id of the task's title. */
  labelledBy?: string;
  children: ReactNode;
}) {
  const desktop = useDesktopLayout() !== null;
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!desktop) return;
    const el = panel.current;
    const onKey = (e: KeyboardEvent) => {
      if (!el || !isTopmostDialog(el)) return;
      if (e.key === "Escape") { e.preventDefault(); close.current(); return; }
      if (e.key !== "Tab") return;
      const items = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((x) => x.getClientRects().length > 0);
      if (items.length === 0) return;
      const first = items[0], last = items[items.length - 1];
      const inside = el.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !inside)) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    // Start inside the dialog (a task's autofocus field wins).
    if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      restoreDialogFocus();
    };
  }, [desktop]);

  return (
    <div data-desk-task className="contents desk:fixed desk:inset-0 desk:z-[60] desk:block desk:overflow-y-auto desk:bg-[rgba(14,32,24,0.55)] desk:px-6 desk:pb-[60px] desk:pt-[60px]">
      <div
        ref={panel}
        role={desktop ? "dialog" : undefined}
        aria-modal={desktop ? true : undefined}
        aria-labelledby={desktop ? labelledBy : undefined}
        tabIndex={desktop ? -1 : undefined}
        data-desk-task-panel
        className="contents desk:mx-auto desk:block desk:w-full desk:max-w-[600px] desk:overflow-clip desk:rounded-[24px] desk:shadow-[0_24px_60px_rgba(0,0,0,0.25)] desk:bg-[#f1f5f0] desk:outline-none desk:[--bleed:100%]"
      >
        {children}
      </div>
    </div>
  );
}
