/**
 * OAuth sign-in for both web and the native shell.
 *
 * WEB: the standard Supabase redirect flow (signInWithOAuth → provider →
 * /welcome, session picked up by detectSessionInUrl). Unchanged and reliable.
 *
 * NATIVE (App Store / Play Store): the OS-native account pickers via
 * @capgo/capacitor-social-login, then hand the resulting identity token to
 * Supabase with signInWithIdToken(). This replaces the old kya:// deep-link
 * PKCE flow, which was intermittently failing with flow_state_not_found on
 * device (the browser-sheet + custom-scheme + webview-reload chain is fragile;
 * server logs confirmed the flow-state race). signInWithIdToken has no browser,
 * no deep link, no PKCE — Apple/Google verify natively and Supabase verifies
 * the token. Also delivers Sign in with Apple (App Store requirement).
 *
 * The plugin is imported dynamically so none of it ships in the web bundle.
 *
 * FALLBACK: a build without the SocialLogin plugin (Nov 2026: an iOS install
 * reported `"SocialLogin" plugin is not implemented on ios` on every Apple
 * attempt) uses the web flow in an in-app browser sheet instead of failing.
 * See webFallback() below and oauthAppReturn.ts for the round trip.
 */
import i18next from "i18next";
import { supabase } from "@/integrations/supabase/client";
import { isNativeApp, nativePlatform, nativePluginAvailable } from "./nativeApp";
import { appReturnRedirect } from "./oauthAppReturn";
import { rememberOAuthMode } from "./oauthMode";
import { ABANDON_AFTER_MS, canUseWebFallback, nativeErrorOutcome, providerRoute, raceWatchdog, startWatchdog, type ProviderRoute, type SignInEnv, type SignInMode, type Watchdog } from "./nativeOAuthFlow";
import { loadNativeBuildTags, trackNativeOAuth, type NativeOAuthEvent, type NativeOAuthProps } from "./nativeOAuthTrack";

type OAuthProvider = "google" | "apple";
export type { SignInMode } from "./nativeOAuthFlow";

/**
 * What every event of one attempt carries: provider, the /auth mode it
 * started from, and the platform. The build tags are added by trackNativeOAuth.
 */
type Attempt = { provider: OAuthProvider; mode: SignInMode };

// --- Diagnostics helpers (must never themselves throw and break sign-in) ---
//
// Property keys are chosen to survive analytics' scrub(): it drops any key
// matching /email|name|token|note|message|address|phone|url|path|file/ AND any
// string value longer than 80 chars. That is exactly why the old
// native_oauth_failed { message } carried nothing — `message` was stripped. So
// we use `err` (not `message`), `code` (not `name`), and pre-truncate values.

function safeTrack(name: NativeOAuthEvent, props: NativeOAuthProps): void {
  trackNativeOAuth(name, props); // never throws; adds native_app_version / native_build
}

/** One attempt's event, with its provider, mode and platform. */
function ev(a: Attempt, name: NativeOAuthEvent, props: NativeOAuthProps = {}): void {
  safeTrack(name, { provider: a.provider, mode: a.mode, platform: nativePlatform(), ...props });
}

/** ms since page load — a stand-in for "since app boot" that needs no baseline. */
function msSinceBoot(): number | undefined {
  try {
    if (typeof performance !== "undefined" && typeof performance.now === "function") {
      return Math.round(performance.now());
    }
  } catch { /* ignore */ }
  return undefined;
}

/** Error message, whitespace-collapsed and capped at 80 chars so scrub() keeps it. */
function errText(e: unknown): string {
  let s = "";
  try { s = e instanceof Error ? e.message : String(e); } catch { s = "unknown"; }
  return s.replace(/\s+/g, " ").trim().slice(0, 80);
}

/** Error code or name, if the thrown value carries one. Safe key, short value. */
function errCode(e: unknown): string | undefined {
  try {
    const anyE = e as { code?: unknown; name?: unknown } | null;
    const c = anyE?.code ?? anyE?.name;
    return c == null ? undefined : String(c).slice(0, 40);
  } catch {
    return undefined;
  }
}

// Supabase's Google provider uses this web client id; the native Google SDK
// also needs an iOS OAuth client id from the same Google Cloud project, added
// to Supabase's authorized client ids. Filled once the iOS client is created.
const GOOGLE_WEB_CLIENT_ID = "481724773308-plqmbh26monghfpbtnr1cgfib1v3cqjs.apps.googleusercontent.com";
const GOOGLE_IOS_CLIENT_ID = "481724773308-85q8knidtnhf5f8i9g65ha3mflhg85eb.apps.googleusercontent.com";

let initialized = false;
async function ensureInitialized(a: Attempt) {
  if (initialized) return;
  // The whole init path (dynamic import → SocialLogin.initialize) is wrapped so
  // we always emit native_oauth_init with its outcome. An init throw here is the
  // lead suspect for the ~3-6 ms native_oauth_failed events; this event makes it
  // visible and distinguishes it from a later login/exchange failure.
  try {
    const { SocialLogin } = await import("@capgo/capacitor-social-login");
    // Apple is included ONLY on iOS — on Android the plugin's apple config
    // requires a Services-ID redirectUrl (web flow), and passing apple:{} there
    // fails initialize entirely ("apple.android.redirectUrl is null or empty"),
    // which would also break Google. Apple sign-in is iOS-only for us anyway.
    const config: Parameters<typeof SocialLogin.initialize>[0] = {
      google: {
        webClientId: GOOGLE_WEB_CLIENT_ID,
        ...(GOOGLE_IOS_CLIENT_ID ? { iOSClientId: GOOGLE_IOS_CLIENT_ID } : {}),
        mode: "online",
      },
    };
    if (nativePlatform() === "ios") config.apple = {};
    await SocialLogin.initialize(config);
    initialized = true;
    ev(a, "native_oauth_init", {
      ok: true,
      ms_since_boot: msSinceBoot(),
    });
  } catch (e) {
    ev(a, "native_oauth_init", {
      ok: false,
      ms_since_boot: msSinceBoot(),
      err: errText(e),
      code: errCode(e),
    });
    throw e;
  }
}

// rawNonce goes to Supabase; its SHA-256 digest goes to Google in the token.
async function makeNonce(): Promise<{ raw: string; digest: string }> {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const raw = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  const digest = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
  return { raw, digest };
}

/**
 * Whether an id_token carries a `nonce` claim, read from the JWT payload without
 * verifying the signature (Supabase does the real verification). We never log or
 * transmit the token — only the presence of the claim is inspected. Returns
 * false on any decode error, which safely routes us to the no-nonce path.
 */
function idTokenHasNonce(idToken: string): boolean {
  try {
    const payload = idToken.split(".")[1];
    if (!payload) return false;
    const b64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64.padEnd(Math.ceil(b64.length / 4) * 4, "=");
    const json = typeof atob === "function" ? atob(padded) : "";
    const claims = JSON.parse(json) as { nonce?: unknown };
    return typeof claims.nonce === "string" && claims.nonce.length > 0;
  } catch {
    return false;
  }
}

/**
 * How long to wait for the Supabase token exchange before treating it as
 * failed. The native picker itself is covered by the 60-second abandon
 * watchdog (ABANDON_AFTER_MS in nativeOAuthFlow.ts), not by this.
 */
const NATIVE_LOGIN_TIMEOUT_MS = 120_000;

/** Thrown when the native picker never settles. Named so the catch can tag it. */
class NativeLoginTimeout extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NativeLoginTimeout";
  }
}

/**
 * Reject if the Supabase token exchange never answers. (The native picker is
 * covered by the 60-second abandon watchdog in runSignIn, which resets the
 * button instead of showing an error. This used to wrap the picker too, for
 * the reason below.)
 *
 * @capgo/capacitor-social-login can leave its completion handler uncalled on the
 * Apple path: the ASAuthorizationController is retained only as a local (so ARC
 * can free it mid-sheet, after which no delegate method fires), and
 * didCompleteWithAuthorization has no else branch for a credential that is not an
 * ASAuthorizationAppleIDCredential. Either case leaves this promise pending
 * forever: no toast, no analytics, and the user just sits on an unchanged
 * sign-in screen -- which is exactly how App Review saw it. It also kept one
 * shared handler, so a second login() before the first finished took over the
 * first's result and left the first pending. We patch the plugin
 * (patches/@capgo+capacitor-social-login+8.7.5+001…/+002…: one handler per
 * request in 002, backlog 2.12), but keep this so a hang
 * can never again be silent and untracked.
 */
function withNativeTimeout<T>(work: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new NativeLoginTimeout("Sign-in didn't finish. Please try again.")),
      NATIVE_LOGIN_TIMEOUT_MS,
    );
    work.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (err) => { clearTimeout(timer); reject(err); },
    );
  });
}

/**
 * `onToken` runs the moment the native picker hands back an identity token:
 * from then on the 60-second abandon watchdog no longer applies (the Supabase
 * exchange has its own timeout).
 */
async function nativeGoogle(a: Attempt, onToken: () => void): Promise<void> {
  if (!GOOGLE_IOS_CLIENT_ID) throw new Error("Google sign-in isn't set up yet on this build.");
  const { SocialLogin } = await import("@capgo/capacitor-social-login");
  const { raw, digest } = await makeNonce();
  // NOTE: do NOT pass `scopes`. On Android the plugin hard-rejects any scopes
  // array unless MainActivity implements ModifiedMainActivityForSocialLoginPlugin
  // ("You CANNOT use scopes without modifying the main activity"), which broke
  // every Android Google sign-in. Omitting it costs nothing: both platforms then
  // apply their default grant of email + profile + openid — a superset of the
  // ["email","profile"] we used to ask for.
  // No timeout of its own: the abandon watchdog in runSignIn covers the picker.
  const res = await SocialLogin.login({
    provider: "google",
    options: { nonce: digest },
  });
  onToken();
  const idToken = (res.result as { idToken?: string })?.idToken;
  if (!idToken) throw new Error("No Google identity token returned.");
  // The Google SDK can SILENTLY return a restored/cached id_token that was NOT
  // minted with the nonce we just set — GIDSignIn.restorePreviousSignIn on iOS,
  // a cached Credential Manager credential on Android. That token has no nonce
  // claim, and gotrue rejects a mismatch in nonce *existence* ("Passed nonce and
  // nonce in id_token should either both exist or not"). So pass raw only when
  // the returned token actually carries a nonce (the fresh-sign-in case, fully
  // verified); otherwise omit it so both sides agree it's absent. Never weakens
  // a real nonce — a present nonce is always still checked by gotrue.
  const nonce = idTokenHasNonce(idToken) ? raw : undefined;
  ev(a, "native_oauth_token", { ms_since_boot: msSinceBoot() });
  const { error } = await withNativeTimeout(
    supabase.auth.signInWithIdToken({ provider: "google", token: idToken, nonce }),
  );
  if (error) throw new Error(error.message);
}

async function nativeApple(a: Attempt, onToken: () => void): Promise<void> {
  const { SocialLogin } = await import("@capgo/capacitor-social-login");
  // NOTE: do NOT pass `scopes`. The only scope values Apple defines are
  // ASAuthorizationScopeEmail ("email") and ASAuthorizationScopeFullName
  // ("fullName") -- there is no "name". ASAuthorizationScope is an NS_TYPED_ENUM
  // over NSString, so the plugin's `payload["scopes"] as? [ASAuthorization.Scope]`
  // cast SUCCEEDS on our strings and forwards the bogus "name" straight to
  // ASAuthorizationController, which fails the whole authorization with
  // AuthorizationError 1000 (.unknown) AFTER the user has already authenticated.
  // Omitting it takes the plugin's own default of [.fullName, .email] -- exactly
  // what we wanted to ask for. Same class of bug as the Android Google `scopes`
  // rejection fixed above.
  // No timeout of its own: the abandon watchdog in runSignIn covers the sheet.
  const res = await SocialLogin.login({
    provider: "apple",
    options: {},
  });
  onToken();
  const idToken = (res.result as { idToken?: string })?.idToken;
  if (!idToken) throw new Error("No Apple identity token returned.");
  // Breadcrumb: proves the native half finished. Without it, a hang in the
  // plugin and a hang in the Supabase exchange below look identical from
  // telemetry (started + init, then silence) -- which is exactly the ambiguity
  // that cost us a review cycle.
  ev(a, "native_oauth_token", { ms_since_boot: msSinceBoot() });
  const { error } = await withNativeTimeout(
    supabase.auth.signInWithIdToken({ provider: "apple", token: idToken }),
  );
  if (error) throw new Error(error.message);
  // Apple's name arrives here once, on the first authorization, and the ID
  // token doesn't carry it: save it now or it's gone (see appleName.ts).
  // Best effort, never fails the sign-in.
  const { saveAppleName } = await import("./appleName");
  await saveAppleName((res.result as { profile?: { givenName?: string | null; familyName?: string | null } })?.profile);
}


/**
 * A sign-in that never settles leaves a marker behind.
 *
 * The 120s timeout above cannot be relied on alone: iOS suspends JS timers while
 * the app is backgrounded behind Apple's sheet, and if the webview is torn down
 * the pending promise dies with no event at all. Either way the attempt vanishes
 * from telemetry, which is precisely why the App Review failure was invisible.
 * So we persist a marker at the start of every native login and clear it on any
 * outcome; whatever is still there next time this module loads is an attempt
 * that silently died, reported as stage:"abandoned" with its age.
 */
const PENDING_KEY = "kya:native_oauth_pending";

function markPending(a: Attempt): void {
  try { localStorage.setItem(PENDING_KEY, JSON.stringify({ provider: a.provider, mode: a.mode, at: Date.now() })); } catch { /* storage may be unavailable */ }
}

function clearPending(): void {
  try { localStorage.removeItem(PENDING_KEY); } catch { /* storage may be unavailable */ }
}

function reportAbandonedLogin(): void {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return;
    localStorage.removeItem(PENDING_KEY);
    const { provider, mode, at } = JSON.parse(raw) as { provider?: string; mode?: string; at?: number };
    // An attempt that never answered is abandoned, not failed (it used to be
    // native_oauth_failed { stage: "abandoned" }, which counted it as a failure).
    safeTrack("native_oauth_abandoned", {
      provider,
      mode,
      platform: nativePlatform(),
      reason: "reload",
      age_ms: typeof at === "number" ? Date.now() - at : undefined,
    });
  } catch { /* never let diagnostics break sign-in */ }
}

// --- Web fallback for builds without the native plugin --------------------

const PLUGIN = "SocialLogin";

/** What this build can do, for providerRoute(). */
function signInEnv(): SignInEnv {
  return {
    native: isNativeApp(),
    platform: nativePlatform(),
    hasSocialLogin: nativePluginAvailable(PLUGIN),
    hasBrowser: nativePluginAvailable("Browser"),
    hasApp: nativePluginAvailable("App"),
  };
}

/**
 * How a provider button signs in on this build, checked when the sign-in
 * screen loads (SocialSignInButtons hides "unavailable" buttons up front).
 * Browser-only callers must call it after mount: the server can't tell.
 */
export function providerSignInRoute(provider: OAuthProvider): ProviderRoute {
  // Apple is offered on iOS and the web only (appleSignInAvailable).
  if (provider === "apple" && isNativeApp() && nativePlatform() !== "ios") return "unavailable";
  return providerRoute(signInEnv());
}

/** The button was hidden up front because this build can't sign in with it. */
export function reportProviderUnavailable(provider: OAuthProvider, mode: SignInMode): void {
  const env = signInEnv();
  ev({ provider, mode }, "native_oauth_unavailable", {
    has_plugin: env.hasSocialLogin,
    has_browser: env.hasBrowser,
    has_app: env.hasApp,
  });
}

/** The installed build's version, for telling builds apart in the audit. */
async function nativeAppInfo(): Promise<{ app_version?: string; app_build?: string }> {
  if (!nativePluginAvailable("App")) return {};
  try {
    const { App } = await import("@capacitor/app");
    const info = await App.getInfo();
    return { app_version: String(info.version).slice(0, 20), app_build: String(info.build).slice(0, 20) };
  } catch {
    return {};
  }
}

/**
 * A sign-in failure whose message is already written for people, in the app's
 * language. The buttons show it as is, never the provider's raw text (Apple's
 * "The operation couldn't be completed. (com.apple…)" and the like).
 */
export class SignInError extends Error {
  readonly friendly = true;
  constructor(message: string) {
    super(message);
    this.name = "SignInError";
  }
}

/** The plain-language message for a real (not cancelled) failure. */
function didNotWork(provider: OAuthProvider): SignInError {
  return new SignInError(provider === "apple"
    ? i18next.t("auth.appleSignInDidNotWork", "Apple sign-in didn't work. Please try again, or sign in with email.")
    : i18next.t("auth.googleSignInDidNotWork", "Google sign-in didn't work. Please try again, or sign in with email."));
}

/**
 * Thrown when neither the native picker nor the in-app web flow can run. The
 * buttons show its message under the provider button, hide that button and
 * move focus to the email field.
 */
export class SignInUnavailable extends SignInError {
  constructor(provider: OAuthProvider) {
    super(unavailableMessage(provider));
    this.name = "SignInUnavailable";
  }
}

/** "Apple sign-in isn't working in this version of the app…", in the app's language. */
export function unavailableMessage(provider: OAuthProvider): string {
  return provider === "apple"
    ? i18next.t("auth.appleUnavailableInApp", "Apple sign-in isn't working in this version of the app. Please sign in with email for now, or update the app.")
    : i18next.t("auth.googleUnavailableInApp", "Google sign-in isn't working in this version of the app. Please sign in with email for now, or update the app.");
}

/** How long to keep the button busy while the browser sheet is open. */
const SHEET_TIMEOUT_MS = 10 * 60_000;

/**
 * The provider's web sign-in in an in-app browser sheet, used when this build
 * has no SocialLogin plugin. Supabase's PKCE verifier is created here, in the
 * app's storage; the sheet hands the resulting code back on kyaco:// and
 * /app-signin-return (in the app) exchanges it and moves on, signed in.
 *
 * iOS only: the round trip needs the kyaco:// scheme (in the iOS app since
 * 1.0.x, #411) plus the Browser and App plugins. The Android app registers no
 * custom scheme, so there it says sign-in is unavailable instead.
 *
 * Resolves when the sheet closes (the return page closes it on success).
 */
async function webFallback(a: Attempt, redirectTo: string, reason: "plugin_missing" | "unimplemented"): Promise<void> {
  const { provider } = a;
  const canReturn = canUseWebFallback(signInEnv());
  ev(a, "native_oauth_fallback_web", {
    reason,
    can_return: canReturn,
    ms_since_boot: msSinceBoot(),
    ...(await nativeAppInfo()),
  });
  if (!canReturn) throw new SignInUnavailable(provider);

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: appReturnRedirect(redirectTo, provider), skipBrowserRedirect: true },
  });
  if (error || !data?.url) {
    ev(a, "native_oauth_failed", { stage: "web_fallback", err: errText(error ?? "no url"), code: errCode(error) });
    throw didNotWork(provider);
  }

  const { Browser } = await import("@capacitor/browser");
  let release: (() => void) | undefined;
  const closed = new Promise<void>((resolve) => { release = resolve; });
  const timer = setTimeout(() => release?.(), SHEET_TIMEOUT_MS);
  const listener = await Browser.addListener("browserFinished", () => release?.());
  try {
    await Browser.open({ url: data.url });
    await closed;
  } finally {
    clearTimeout(timer);
    void listener.remove();
  }
}

/**
 * One sign-in at a time. A second native login() while one is open is what
 * cuts the first one off: the plugin's Apple provider keeps a single
 * completion handler, so starting a second request hands the second caller the
 * first request's cancel (ASAuthorizationError 1001) while the new sheet is
 * still on screen, and the sheet's real answer then goes nowhere. A repeat tap
 * waits on the attempt already running instead of starting another.
 */
let inFlight: Promise<void> | null = null;

export type SignInOptions = {
  /** Which /auth form it started from ("signup" for invite and handoff forms). */
  mode?: SignInMode;
};

/**
 * Sign in with a provider. On the web, redirects (call navigates away). In the
 * native shell, uses the OS-native picker and returns once signed in — call
 * sites should navigate to their destination on success. A native build
 * without the picker plugin uses webFallback() instead.
 *
 * Resolves (without signing in) when the person cancels, and when the native
 * sheet hasn't answered 60 seconds after init (native_oauth_abandoned), so the
 * button never stays busy. Rejects only for a real failure, with a SignInError
 * whose message is ready to show (SignInUnavailable when this build can't sign
 * in with the provider at all).
 *
 * Signing in and creating an account are the same call: Supabase creates the
 * account on a first Apple / Google sign-in whichever mode it started from,
 * and both land on /welcome (the dashboard's onboarding for new accounts).
 */
export function signInWithProvider(provider: OAuthProvider, redirectTo: string, opts: SignInOptions = {}): Promise<void> {
  if (inFlight) return inFlight.then(() => undefined, () => undefined);
  const run = runSignIn({ provider, mode: opts.mode ?? "signin" }, redirectTo).finally(() => { inFlight = null; });
  inFlight = run;
  return run;
}

/** Session now exists in memory — navigate within the SPA (a full reload
 *  would race the auth guard). The /auth onAuthStateChange listener also
 *  catches this; belt and suspenders for invite/handoff entry points too. */
function goTo(redirectTo: string): void {
  try {
    const path = new URL(redirectTo).pathname + new URL(redirectTo).search;
    window.history.pushState({}, "", path);
    window.dispatchEvent(new PopStateEvent("popstate", { state: {} }));
  } catch { /* keep current location; the auth listener will navigate */ }
}

async function runSignIn(a: Attempt, redirectTo: string): Promise<void> {
  const { provider } = a;
  // For owner_signup's `mode` if this turns out to be a new account: the
  // event is sent after the round trip, from the signed-in layout.
  rememberOAuthMode(a.mode, provider);
  if (!isNativeApp()) {
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } });
    if (error) {
      console.error(`[oauth] ${provider} sign-in could not start`, error);
      throw didNotWork(provider);
    }
    return; // browser is navigating away
  }

  // Usually already read at boot; at most ~1.5 s otherwise. Every event of
  // this attempt then carries native_app_version / native_build.
  await loadNativeBuildTags();

  // `web` is the deployed commit: the shells load production remotely and a
  // service worker can serve stale chunks, so without it we cannot tell which
  // version of this file actually ran on a given device.
  ev(a, "native_oauth_started", {
    build: "idtoken-b7",
    web: typeof __WEB_BUILD__ === "string" ? __WEB_BUILD__ : "unknown",
  });
  // Guard before touching the plugin: a build without it rejects every call
  // within a few ms ("… is not implemented on ios"), so go straight to the web
  // flow instead of failing.
  if (!nativePluginAvailable(PLUGIN)) {
    await webFallback(a, redirectTo, "plugin_missing");
    return;
  }
  markPending(a);
  let watchdog: Watchdog | undefined;
  try {
    await ensureInitialized(a);
    // From native_oauth_init: a token, a cancel or a failure within 60 s, or
    // the attempt is abandoned and the button resets.
    const wd = startWatchdog(ABANDON_AFTER_MS);
    watchdog = wd;
    const work = provider === "apple" ? nativeApple(a, wd.stop) : nativeGoogle(a, wd.stop);
    const res = await raceWatchdog(work, wd, (late) => reportLate(a, redirectTo, late));
    clearPending();
    if (res.abandoned) {
      ev(a, "native_oauth_abandoned", { reason: "timeout", wait_ms: ABANDON_AFTER_MS, ms_since_boot: msSinceBoot() });
      return; // no error shown: the buttons reset and the person can try again
    }
    ev(a, "native_oauth_exchanged");
    goTo(redirectTo);
  } catch (e) {
    watchdog?.stop();
    clearPending();
    // `initialized` here tells us WHERE it broke: false → SocialLogin.initialize
    // threw (the lead hypothesis); true → login/exchange threw after a good init.
    const diag = {
      initialized,
      ms_since_boot: msSinceBoot(),
      err: errText(e),   // scrub-safe key + ≤80 chars (unlike the old `message`)
      code: errCode(e),
    };
    // See nativeErrorOutcome for the rules (pinned by test:native-oauth-flow).
    const outcome = nativeErrorOutcome(e, canUseWebFallback(signInEnv()));
    // The person closed or declined the sheet: no error, the buttons simply reset.
    if (outcome === "cancelled") { ev(a, "native_oauth_cancelled", diag); return; }
    // Reported as available but not actually there (UNIMPLEMENTED): the web
    // flow if this build can run it, else SignInUnavailable (webFallback decides
    // and logs native_oauth_fallback_web either way).
    if (outcome === "web_fallback" || outcome === "unavailable") {
      await webFallback(a, redirectTo, "unimplemented");
      return;
    }
    const stage = e instanceof NativeLoginTimeout ? "timeout" : "idtoken";
    ev(a, "native_oauth_failed", { ...diag, stage });
    throw didNotWork(provider);
  }
}

/**
 * The sheet answered after the attempt was called abandoned. Recorded with
 * late: true; a late success still signs the person in (the session exists, so
 * go where the sign-in was headed). Nothing is shown for a late cancel or failure.
 */
function reportLate(a: Attempt, redirectTo: string, late: { ok: true } | { ok: false; error: unknown }): void {
  if (late.ok) {
    ev(a, "native_oauth_exchanged", { late: true });
    goTo(redirectTo);
    return;
  }
  const e = late.error;
  const diag = { late: true, err: errText(e), code: errCode(e) };
  if (nativeErrorOutcome(e, false) === "cancelled") ev(a, "native_oauth_cancelled", diag);
  else ev(a, "native_oauth_failed", { ...diag, stage: e instanceof NativeLoginTimeout ? "timeout" : "idtoken" });
}

export const signInWithGoogle = (redirectTo: string, opts?: SignInOptions) => signInWithProvider("google", redirectTo, opts);
export const signInWithApple = (redirectTo: string, opts?: SignInOptions) => signInWithProvider("apple", redirectTo, opts);

// Runs when the auth screen loads this module: reports any attempt that died silently.
reportAbandonedLogin();
