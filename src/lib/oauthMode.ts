/**
 * Which /auth form an Apple / Google sign-in started from ("signin" or
 * "signup"), kept on the device across the provider round trip so the
 * owner_signup event for a new account can say. The web redirect leaves the
 * page, and the event is sent later, from the signed-in layout
 * (applyOAuthAttribution), so the value can't simply be passed along.
 *
 * Stored in localStorage (the in-app web fallback returns through a new page
 * load in the app) with the time it was set; read once, and ignored after 30
 * minutes, the same window applyOAuthAttribution treats as a fresh sign-up.
 * Holds only the mode, the provider and a time: nothing personal.
 */
import type { SignInMode } from "./nativeOAuthFlow";

export const OAUTH_MODE_KEY = "kya:oauth_mode";
export const OAUTH_MODE_MAX_AGE_MS = 30 * 60 * 1000;

/** The stored value, or null when it's missing, malformed or too old. Pure. */
export function parseOAuthMode(raw: string | null, now: number): SignInMode | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as { mode?: unknown; at?: unknown };
    if (v.mode !== "signin" && v.mode !== "signup") return null;
    if (typeof v.at !== "number" || !Number.isFinite(v.at)) return null;
    const age = now - v.at;
    if (age < 0 || age > OAUTH_MODE_MAX_AGE_MS) return null;
    return v.mode;
  } catch {
    return null;
  }
}

/** Remember the mode as a sign-in starts. Never throws. */
export function rememberOAuthMode(mode: SignInMode, provider: string): void {
  try {
    window.localStorage.setItem(OAUTH_MODE_KEY, JSON.stringify({ mode, provider, at: Date.now() }));
  } catch { /* storage blocked: the event goes out without mode */ }
}

/** Read and forget the mode. Null when there's none, or it's stale. Never throws. */
export function takeOAuthMode(): SignInMode | null {
  try {
    const raw = window.localStorage.getItem(OAUTH_MODE_KEY);
    window.localStorage.removeItem(OAUTH_MODE_KEY);
    return parseOAuthMode(raw, Date.now());
  } catch {
    return null;
  }
}
