/**
 * What to do when the session ends while a signed-in screen is open (backlog 2.6).
 *
 * The route guard (_authenticated/route.tsx) only runs on a navigation. A
 * session that dies with the screen open (the refresh token is turned down
 * after the phone sat idle, or another tab signed out) left the reader where
 * they were: every request went out without a login, came back empty, and the
 * dashboard showed no birds. Now the reader goes to sign-in with their place
 * kept, and /auth brings them back to it.
 *
 * Pure rules only; the listener is useSessionEndWatch.ts. A sign-out the
 * person asked for (Settings → Sign out, deleting the account) goes where its
 * own screen sends it, so those mark themselves first (noteSignOutOnPurpose).
 */

/** How long a sign-out counts as asked for: covers the SIGNED_OUT event that
 *  signOut() fires while it runs, with room for a slow network. */
export const ON_PURPOSE_MS = 10_000;

let onPurposeUntil = 0;

/** Call just before a sign-out the person asked for. */
export function noteSignOutOnPurpose(now = Date.now()): void {
  onPurposeUntil = now + ON_PURPOSE_MS;
}

export function signOutWasOnPurpose(now = Date.now()): boolean {
  return now < onPurposeUntil;
}

/** The sign-in page, keeping the place: path, query and hash. */
export function signInHref(here: string): string {
  return `/auth?mode=signin&redirect=${encodeURIComponent(here)}`;
}

export type SessionEndInput = {
  /** "signed_out": the auth client said SIGNED_OUT. "check": the screen came
   *  back to the foreground and the session was read again. */
  trigger: "signed_out" | "check";
  /** A session the auth client can use right now. */
  live: boolean;
  /** A login still saved on the device (it may only need a refresh). */
  stored: boolean;
  onPurpose: boolean;
  /** Where the reader is: pathname + search + hash. */
  here: string;
};

/**
 * Where to send the reader, or null to leave them be.
 *
 * Only a session that's really gone counts: nothing live and nothing saved.
 * A saved login that couldn't refresh (offline, a slow network) is left alone,
 * as the route guard does, so a bad connection never signs anyone out.
 */
export function sessionEndRedirect(input: SessionEndInput): string | null {
  if (input.onPurpose || input.live || input.stored) return null;
  // Already on its way out of the signed-in pages.
  if (input.here.startsWith("/auth")) return null;
  return signInHref(input.here);
}
