// The "Get the app" card on the Community's Feed in desktop browsers (backlog
// CD9, decision 4 in docs/desktop-audit/DESIGN_SPEC.md). Which device sees it
// is decided by the Feed (useDesktopLayout) and the card (useAppSurface); this
// file holds only the "Not now" rule, per device: the first "Not now" hides the
// card for 30 days, after which it comes back once; a second hides it for good.
// A blocked or unreadable store just shows the card.

const KEY = "kya_get_app_card";
export const GET_APP_SNOOZE_DAYS = 30;
const SNOOZE_MS = GET_APP_SNOOZE_DAYS * 24 * 60 * 60 * 1000;

/** Where the QR code (and the card's link) goes; tracked under the Flock. */
export const GET_APP_CARD_PATH = "/get-app?utm_source=flock&utm_medium=desktop_card";

export interface GetAppDismissal {
  /** How many times "Not now" was pressed on this device. */
  count: number;
  /** When it was last pressed (ms since the epoch). */
  at: number;
}

/** Reads a stored value; anything unexpected counts as never dismissed. */
export function parseGetAppDismissal(raw: string | null): GetAppDismissal | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<GetAppDismissal>;
    if (typeof v.count !== "number" || typeof v.at !== "number" || !Number.isFinite(v.count) || !Number.isFinite(v.at) || v.count < 1) return null;
    return { count: Math.floor(v.count), at: v.at };
  } catch {
    return null;
  }
}

/** The rule: never dismissed shows; dismissed once hides for 30 days; twice, for good. */
export function showsGetAppCard(d: GetAppDismissal | null, now: number): boolean {
  if (!d) return true;
  if (d.count >= 2) return false;
  return now - d.at >= SNOOZE_MS;
}

/** What "Not now" stores. */
export function nextGetAppDismissal(d: GetAppDismissal | null, now: number): GetAppDismissal {
  return { count: (d?.count ?? 0) + 1, at: now };
}

export function readGetAppDismissal(): GetAppDismissal | null {
  try { return parseGetAppDismissal(localStorage.getItem(KEY)); } catch { return null; }
}

/** Records a "Not now"; a store that refuses just leaves nothing behind. */
export function dismissGetAppCard(now: number = Date.now()): void {
  try { localStorage.setItem(KEY, JSON.stringify(nextGetAppDismissal(readGetAppDismissal(), now))); } catch { /* private mode etc. */ }
}

/** One SVG path for a QR code's dark modules, one unit per module, so the
 *  card draws it as plain React with no markup string. */
export function qrModulesPath(count: number, isDark: (row: number, col: number) => boolean): string {
  let d = "";
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    }
  }
  return d;
}

/** True when the card may show on this device now. */
export function getAppCardDue(now: number = Date.now()): boolean {
  return showsGetAppCard(readGetAppDismissal(), now);
}
