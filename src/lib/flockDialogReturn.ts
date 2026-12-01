// Focus back to what opened a desktop task dialog (backlog CD5,
// components/flock/DeskTask.tsx). The tasks are their own routes, so the page
// that opened one is gone while the dialog is up and comes back on Cancel or
// Escape (history back). FlockShell notes the last control clicked or pressed
// outside any dialog, with the address it was on; when a dialog closes and that
// address is back, focus goes to the first visible control matching it. A
// control inside a sheet (Add something's rows) isn't noted, so the button that
// opened the sheet is the one focus returns to.

export type DialogTrigger = { url: string; selector: string };

let noted: DialogTrigger | null = null;

/** Minimal element shape, so the rule runs in Node tests too. */
export type TriggerLike = {
  getAttribute(name: string): string | null;
  closest(selector: string): TriggerLike | null;
};

const cssString = (v: string) => `"${v.replace(/["\\]/g, "\\$&")}"`;

/** How to find this control again on the reloaded page, or null when it can't
 *  be found reliably (or sits inside a dialog). Links by their address, then
 *  test ids and the Add button. */
export function triggerSelector(target: TriggerLike | null): string | null {
  if (!target) return null;
  if (target.closest('[role="dialog"]')) return null;
  const el = target.closest("a[href], button, [role='button']");
  if (!el) return null;
  if (el.getAttribute("data-flock-add") !== null) return "[data-flock-add]";
  const testId = el.getAttribute("data-testid");
  if (testId) return `[data-testid=${cssString(testId)}]`;
  const href = el.getAttribute("href");
  if (href) return `a[href=${cssString(href)}]`;
  return null;
}

export function noteDialogTrigger(target: TriggerLike | null, url: string): void {
  const selector = triggerSelector(target);
  if (selector) noted = { url, selector };
}

export function notedDialogTrigger(): DialogTrigger | null {
  return noted;
}

/** After a dialog closes: focus the noted control once its page is back (data
 *  can take a moment, so it keeps looking for about 1.5 s). */
export function restoreDialogFocus(): void {
  if (typeof window === "undefined" || !noted) return;
  const want = noted;
  const started = Date.now();
  const tick = () => {
    if (window.location.pathname + window.location.search === want.url) {
      const el = Array.from(document.querySelectorAll<HTMLElement>(want.selector)).find((e) => e.getClientRects().length > 0);
      if (el) { el.focus(); noted = null; return; }
    }
    if (Date.now() - started < 1500) window.setTimeout(tick, 50);
  };
  window.setTimeout(tick, 0);
}
