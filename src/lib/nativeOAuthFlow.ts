/**
 * The decisions behind native Apple / Google sign-in that don't need the
 * plugin, Supabase or a device: which way a provider button signs in on this
 * build, and the 60-second watchdog that gives up on a native sheet that never
 * answers. Pure, so scripts/native-oauth-flow.test.ts can pin them.
 */
import { isOAuthCancel, isPluginUnimplemented } from "./oauthErrors";

/** Which /auth form the person started from. Invite and handoff forms are "signup". */
export type SignInMode = "signin" | "signup";

/**
 * How a provider button signs in on this build:
 * - "web": a browser, the normal Supabase redirect.
 * - "native": the OS account picker (the SocialLogin plugin).
 * - "web_fallback": no plugin, but the iOS app can run the web flow in an
 *   in-app browser sheet and come back on kyaco:// (needs Browser + App).
 * - "unavailable": neither. The button is hidden and the person is pointed to email.
 */
export type ProviderRoute = "web" | "native" | "web_fallback" | "unavailable";

export type SignInEnv = {
  native: boolean;
  platform: string;
  hasSocialLogin: boolean;
  hasBrowser: boolean;
  hasApp: boolean;
};

/** Whether this build can run the in-app web flow (iOS only: Android has no custom scheme). */
export function canUseWebFallback(env: SignInEnv): boolean {
  return env.native && env.platform === "ios" && env.hasBrowser && env.hasApp;
}

export function providerRoute(env: SignInEnv): ProviderRoute {
  if (!env.native) return "web";
  if (env.hasSocialLogin) return "native";
  return canUseWebFallback(env) ? "web_fallback" : "unavailable";
}

/**
 * How long after native_oauth_init to wait for a token, a cancel or a failure
 * before calling the attempt abandoned (native_oauth_abandoned) and resetting
 * the button. Nov 19, 2026: an Apple attempt sent started + init and then
 * nothing, and the button stayed busy.
 */
export const ABANDON_AFTER_MS = 60_000;

export type Watchdog = {
  /** Resolves "abandoned" once the time is up, unless stop() came first. */
  fired: Promise<"abandoned">;
  /** The attempt answered (token, cancel or failure): never fire. */
  stop: () => void;
  /** Whether it has fired. */
  readonly didFire: boolean;
};

export function startWatchdog(ms: number = ABANDON_AFTER_MS): Watchdog {
  let resolveFired: (v: "abandoned") => void = () => {};
  let fired = false;
  let stopped = false;
  const promise = new Promise<"abandoned">((resolve) => { resolveFired = resolve; });
  const timer = setTimeout(() => {
    if (stopped) return;
    fired = true;
    resolveFired("abandoned");
  }, ms);
  return {
    fired: promise,
    stop: () => {
      stopped = true;
      clearTimeout(timer);
    },
    get didFire() { return fired; },
  };
}

/**
 * Wait for `work`, or for the watchdog, whichever is first. "abandoned" means
 * the watchdog won; `work` keeps running and its late outcome is handed to
 * `onLate` (never an unhandled rejection).
 */
export async function raceWatchdog<T>(
  work: Promise<T>,
  watchdog: Watchdog,
  onLate: (outcome: { ok: true; value: T } | { ok: false; error: unknown }) => void,
): Promise<{ abandoned: false; value: T } | { abandoned: true }> {
  const settled = work.then(
    (value) => ({ kind: "done" as const, value }),
    (error: unknown) => ({ kind: "error" as const, error }),
  );
  const first = await Promise.race([settled, watchdog.fired.then(() => ({ kind: "abandoned" as const }))]);
  if (first.kind === "abandoned") {
    void settled.then((late) => {
      try {
        onLate(late.kind === "done" ? { ok: true, value: late.value } : { ok: false, error: late.error });
      } catch { /* diagnostics only */ }
    });
    return { abandoned: true };
  }
  watchdog.stop();
  if (first.kind === "error") throw first.error;
  return { abandoned: false, value: first.value };
}

/**
 * What a native sign-in error leads to:
 * - "cancelled": the person closed or declined the sheet (USER_CANCELLED,
 *   Apple 1001, Google -5…). No error shown; native_oauth_cancelled, never
 *   native_oauth_failed. Checked first, so a cancel can't start the fallback.
 * - "web_fallback": the build has no plugin after all (UNIMPLEMENTED) and can
 *   run the provider's web flow in an in-app sheet.
 * - "unavailable": no plugin and no web flow. The button is hidden, a note
 *   under the buttons points to email, and focus moves to the email field.
 * - "failed": a real failure. "… didn't work. Please try again, or sign in with email."
 */
export type NativeErrorOutcome = "cancelled" | "web_fallback" | "unavailable" | "failed";

export function nativeErrorOutcome(e: unknown, canReturn: boolean): NativeErrorOutcome {
  if (isOAuthCancel(e)) return "cancelled";
  if (isPluginUnimplemented(e)) return canReturn ? "web_fallback" : "unavailable";
  return "failed";
}
