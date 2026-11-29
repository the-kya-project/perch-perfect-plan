/**
 * Every native_oauth_* event goes out through here, so each one names the
 * installed build: native_app_version (e.g. "1.2.0") and native_build (e.g.
 * "13"), from the native shell's App.getInfo() (src/lib/nativeAppInfo.ts).
 *
 * PostHog's beforeSend adds the same two tags, but only when they were read
 * before PostHog started (at most 1.5 s); a slow read left events untagged
 * (the Nov 5, 2026 UNIMPLEMENTED failures have none). This reads them again
 * (cached after the first read) and puts them on the event itself.
 *
 * Same rules as track(): no PII. Property keys must survive analytics'
 * scrub() (no email/name/token/message/url/path… in the key), and string
 * values stay short.
 */
import { track, type AnalyticsEventName } from "./analytics";
import { loadNativeAppTags, type NativeAppTags } from "./nativeAppInfo";

export type NativeOAuthEvent = Extract<AnalyticsEventName, `native_oauth_${string}`>;
export type NativeOAuthProps = Record<string, string | number | boolean | undefined>;

let cached: NativeAppTags | null = null;

/** The build tags, once read; {} until then (or on the web). */
export function nativeBuildTags(): Partial<NativeAppTags> {
  return cached ?? {};
}

/** Read the build tags (cached). Never throws, never waits more than ~1.5 s. */
export async function loadNativeBuildTags(): Promise<Partial<NativeAppTags>> {
  try {
    cached = (await loadNativeAppTags()) ?? cached;
  } catch { /* stays as it was */ }
  return nativeBuildTags();
}

/** Send a native_oauth_* event with the build tags. Best effort: never throws. */
export function trackNativeOAuth(name: NativeOAuthEvent, props: NativeOAuthProps): void {
  const send = () => {
    try {
      track(name, { ...props, ...nativeBuildTags() });
    } catch { /* instrumentation is best-effort; never break sign-in */ }
  };
  if (cached) { send(); return; }
  void loadNativeBuildTags().then(send, send);
}
