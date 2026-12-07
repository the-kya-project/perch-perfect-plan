/**
 * Pushes that arrive while the app is open (backlog 2.10).
 *
 * iOS and Android show nothing for a push that lands while the app is in the
 * foreground (capacitor.config.ts sets no `presentationOptions`), so the app
 * shows it itself, as a toast with the notification's own title and body.
 * These are the rules; `attachNativePushHandlers` (pushNative.ts) wires them to
 * Capacitor and `showForegroundPush` (foregroundPushToast.tsx) draws the toast.
 *
 * Kept free of Capacitor, React and the router so `npm run test:push-foreground`
 * can pin it.
 */

/** The parts of Capacitor's `PushNotificationSchema` this reads. */
export type ReceivedPush = {
  id?: string | null;
  title?: string | null;
  body?: string | null;
  data?: unknown;
};

export type ForegroundPush = {
  /** Also the toast's id, so sonner itself never stacks the same one twice. */
  key: string;
  title: string;
  body: string;
  /** An in-app path, or null when the push has nowhere to go. */
  url: string | null;
};

/**
 * The in-app path a push points at, or null.
 *
 * A push payload is remote input, so only a same-origin path is followed: it
 * must start with "/", and "//host" or "/\host" (which browsers read as
 * another origin) is refused. Used for the tap on the notification and the tap
 * on the toast alike.
 */
export function inAppPushUrl(data: unknown): string | null {
  const url = data && typeof data === "object" ? (data as Record<string, unknown>).url : undefined;
  if (typeof url !== "string" || !url.startsWith("/")) return null;
  if (url.startsWith("//") || url.startsWith("/\\")) return null;
  return url;
}

/** How long a push without an id counts as the same one. */
export const SAME_PUSH_WINDOW_MS = 30_000;
/** How many recent pushes are remembered. */
const SEEN_LIMIT = 100;

/**
 * Remembers which pushes have been shown, so one notification never shows
 * twice (a plugin that fires the event twice, or the listener attached twice).
 *
 * Pushes carry an id on both platforms (iOS's request identifier, Android's
 * FCM message id); one with an id is shown once per app session. Without an
 * id, the same title, body and link count as the same push for
 * SAME_PUSH_WINDOW_MS, so a reminder that really repeats later still shows.
 */
export function createSeenPushes() {
  const seen = new Map<string, number>();
  return {
    /** True the first time; false when this push was already shown. */
    firstTime(key: string, hasId: boolean, now: number): boolean {
      const at = seen.get(key);
      if (at !== undefined && (hasId || now - at < SAME_PUSH_WINDOW_MS)) return false;
      seen.delete(key);
      seen.set(key, now);
      while (seen.size > SEEN_LIMIT) {
        const oldest = seen.keys().next().value;
        if (oldest === undefined) break;
        seen.delete(oldest);
      }
      return true;
    },
  };
}

export type SeenPushes = ReturnType<typeof createSeenPushes>;

/**
 * What to show for a push that arrived while the app is open, or null to show
 * nothing (no words to show, or already shown).
 */
export function foregroundPush(
  push: ReceivedPush,
  seen: SeenPushes,
  now: number,
): ForegroundPush | null {
  const title = (push.title ?? "").trim();
  const body = (push.body ?? "").trim();
  if (!title && !body) return null;
  const url = inAppPushUrl(push.data);
  const id = (push.id ?? "").trim();
  const key = id ? `push:${id}` : `push:${title}\n${body}\n${url ?? ""}`;
  if (!seen.firstTime(key, Boolean(id), now)) return null;
  // A push with only a body uses it as the toast's title.
  return title ? { key, title, body, url } : { key, title: body, body: "", url };
}
