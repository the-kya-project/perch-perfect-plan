/**
 * Privacy-friendly product analytics wrapper.
 *
 * Supports PostHog and Plausible. The provider and project key are read from
 * Vite env vars at build time, so the integration can be wired in by simply
 * dropping values into `.env` (or the Lovable Cloud build env) — no code
 * changes required.
 *
 * Supported env vars:
 *
 *   # Pick one provider
 *   VITE_ANALYTICS_PROVIDER=posthog        # or "plausible"
 *
 *   # PostHog
 *   VITE_POSTHOG_KEY=phc_xxx
 *   VITE_POSTHOG_HOST=https://eu.i.posthog.com   # optional, default /ingest (same-origin reverse proxy)
 *
 *   # Plausible
 *   VITE_PLAUSIBLE_DOMAIN=app.example.com
 *   VITE_PLAUSIBLE_HOST=https://plausible.io      # optional
 *
 * When no provider/key is configured, every call is a silent no-op so the app
 * runs identically in dev. Nothing is sent until a real key is dropped in.
 *
 * The wrapper:
 *  - Lazy-loads the vendor script on the client only (never during SSR).
 *  - Queues events fired before the script finishes loading and flushes after.
 *  - Strips obvious PII from event properties before sending. Never put email,
 *    names, tokens, URLs with tokens, or free-form notes into event props.
 *  - Hashes user identifiers before calling `identify` so PostHog never sees a
 *    raw Supabase auth UUID.
 */

import { DEPLOY_ENV, POSTHOG_PROJECT_KEY } from "./deployEnv";
import { PRIVATE_KEY_RE, sanitizeAnalyticsEvent, sanitizeAnalyticsProperties } from "./urlScrub";
import { scrubExceptionProperties } from "./errorScrub";
import { hashUserId } from "./userHash";
import { loadNativeAppTags, type NativeAppTags } from "./nativeAppInfo";

// ---------------- Event catalogue ----------------

export type AnalyticsEventName =
  | "owner_signup"
  // Sign-up met an email that already has an account; and the resend from its card.
  | "signup_existing_account"
  | "signup_existing_resend"
  // An emailed confirmation link Supabase rejected (expired, used, or replaced)
  // landed on /link-expired; and the "Send a new link" tap there.
  | "confirm_link_expired"
  | "confirm_resend_from_expired"
  // /verify (the landing page for every emailed auth link) was shown, and its
  // button tapped. The token is redeemed only on the tap, so a link scanner
  // shows up as a view with no tap. `type` is the link's kind (signup, …).
  | "confirm_page_viewed"
  | "confirm_tapped"
  | "guided_editor_opened"
  | "setup_stop_point_viewed"
  | "setup_stop_point_choice"
  | "sit_gaps_shown"
  | "sit_gaps_choice"
  | "setup_copy_from_bird"
  | "setup_copy_from_bird_undo"
  | "care_plan_section_completed"
  | "care_plan_progress"
  | "sit_created"
  | "sit_edited"
  | "sitter_link_opened"
  | "health_scan_run"
  | "clip_viewed"
  | "care_sheet_viewed"
  | "marketing_opt_in_checked"
  // Journey events cherry-picked from PostHog's wizard PR (#255); sent
  // through this wrapper rather than its posthog-js provider rewrite.
  | "bird_added"
  | "weight_logged"
  | "weight_edited"
  | "care_plan_viewed"
  | "care_plan_editor_opened"
  | "view_as_sitter_opened"
  | "concern_flow_started"
  | "household_member_invited"
  | "bird_handoff_initiated"
  // Native-shell OAuth diagnostics (TestFlight sign-in loop debugging)
  | "native_oauth_started"
  | "native_oauth_callback"
  | "native_oauth_exchanged"
  | "native_oauth_failed"
  // SocialLogin.initialize outcome — separates an init throw from a login/
  // exchange throw when native sign-in fails a few ms after it starts.
  | "native_oauth_init"
  | "native_oauth_token"
  // The build has no SocialLogin plugin, so sign-in used the web flow in an
  // in-app browser sheet instead (nativeOAuth webFallback). Its outcome comes
  // back as native_oauth_exchanged / native_oauth_failed with via/stage
  // "web_fallback".
  | "native_oauth_fallback_web"
  // The person closed or declined the native sheet (Apple 1001, Google -5,
  // the plugin's USER_CANCELLED). Not a failure; previously logged as
  // native_oauth_failed { stage: "cancelled" }.
  | "native_oauth_cancelled"
  // A native attempt that never answered: no token, cancel or failure within
  // 60 s of native_oauth_init (reason "timeout"; the button resets), or found
  // still pending when the auth screen next loaded (reason "reload"). Not a
  // failure; the reload case used to be native_oauth_failed { stage: "abandoned" }.
  | "native_oauth_abandoned"
  // A provider button hidden when the sign-in screen loaded, because this
  // build has neither the SocialLogin plugin nor a way to run the web flow.
  | "native_oauth_unavailable"
  // "Open in the Kya & Co. app" tapped in an iPhone browser (OpenInAppBar).
  | "open_in_app_tapped"
  // Clip-upload diagnostics: compare picked file size app vs PWA
  | "clip_upload_picked"
  // Clip-upload timing: how long sending took (and the speed it implies), or
  // how far it got before failing / being cancelled; then how long Cloudflare
  // took to get it ready to play.
  | "clip_upload_done"
  | "clip_upload_failed"
  | "clip_upload_cancelled"
  | "clip_ready"
  // Resume-after-idle token refresh (bounced-to-sign-in debugging)
  | "auth_resume_refresh"
  | "auth_guard_timeout"
  // Landing-page re-check: did a signed-in owner land here by mistake?
  | "landing_recheck"
  // Pre-hydration cold-launch redirect fired (inline head script → /dashboard)
  | "cold_launch_redirect"
  // A household-caregiver sit email (assigned/updated/cancelled) failed to send
  | "sit_caregiver_email_failed"
  // An external-sitter token invite email (created/updated/cancelled) failed to send
  | "sitter_invite_email_failed"
  // Home "turn on reminders" card: shown, then enabled / not_now / denied
  | "push_banner_shown"
  | "push_banner_result"
  // Daily weight & health check box (bird page, one-bird Home, flock check)
  | "daily_check_viewed"
  | "daily_check_saved"
  | "flock_check_completed"
  | "extra_weight_added"
  // The Founding 50 page (/founding): `source` is its ?src=, `region` the
  // chosen region slug.
  | "founding_page_viewed"
  | "founding_spot_claimed"
  // Gift memberships (/gift, /redeem). gift_purchased is sent server-side by
  // the Stripe webhook (giftTelemetry.server.ts), not from here.
  | "gift_page_viewed"
  | "gift_checkout_started"
  | "gift_redeemed"
  // The Flock's stickiness events (payments plan, build E). Sent ONLY through
  // trackFlock() in src/lib/flockAnalytics.ts, which sends nothing for anyone
  // outside the Flock and carries no content. Never call track() with these.
  | "flock_active"
  | "flock_joined"
  | "flock_walkthrough_viewed"
  | "flock_guidelines_agreed"
  | "flock_post_created"
  | "flock_comment_created"
  | "flock_reaction_added"
  | "flock_library_resource_opened"
  | "flock_journey_started"
  | "flock_journey_update_posted"
  | "flock_journey_finished"
  | "flock_idea_tried"
  | "flock_event_rsvped";

type EventProps = Record<string, string | number | boolean | null | undefined>;

// ---------------- Config ----------------

type Provider = "posthog" | "plausible" | null;

// The PostHog project key is a literal (POSTHOG_PROJECT_KEY in deployEnv.ts),
// not a Vercel env var: adding it as VITE_POSTHOG_KEY reliably broke Vercel's
// runtime env bundling (EnvFileReadError 500s on every request, reproduced
// twice on 2026-07-17). It's a public client identifier, not a secret, and only
// production builds carry it. An env var still overrides when present, except
// in a Vercel preview, where analytics are off no matter what.

function readEnv(): {
  provider: Provider;
  posthogKey?: string;
  posthogHost: string;
  plausibleDomain?: string;
  plausibleHost: string;
} {
  // import.meta.env is statically inlined by Vite at build time.
  const env = (import.meta as any).env ?? {};
  // Vercel builds previews in production mode too, so import.meta.env.PROD
  // alone let previews send to the production project. The key now comes from
  // the deploy environment: production builds only, and nothing in a preview.
  const preview = DEPLOY_ENV === "preview";
  const posthogKey: string | undefined = preview
    ? undefined
    : env.VITE_POSTHOG_KEY || (import.meta.env.PROD ? POSTHOG_PROJECT_KEY ?? undefined : undefined);
  const raw = String(env.VITE_ANALYTICS_PROVIDER ?? "").toLowerCase().trim();
  let provider: Provider = null;
  if (preview) provider = null;
  else if (raw === "posthog" && posthogKey) provider = "posthog";
  else if (raw === "plausible" && env.VITE_PLAUSIBLE_DOMAIN) provider = "plausible";
  else if (!raw) {
    // Auto-detect when provider not explicitly set.
    if (posthogKey) provider = "posthog";
    else if (env.VITE_PLAUSIBLE_DOMAIN) provider = "plausible";
  }
  return {
    provider,
    posthogKey,
    // Default goes through our reverse proxy (Nitro routeRules in
    // vite.config.ts → us.i.posthog.com) so ad blockers don't drop events.
    posthogHost: env.VITE_POSTHOG_HOST || "/ingest",
    plausibleDomain: env.VITE_PLAUSIBLE_DOMAIN || undefined,
    plausibleHost: env.VITE_PLAUSIBLE_HOST || "https://plausible.io",
  };
}

// ---------------- Internals ----------------

let booted = false;
let ready = false;
const queue: Array<() => void> = [];

function isBrowser() {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

function flush() {
  ready = true;
  while (queue.length) {
    const fn = queue.shift();
    try { fn?.(); } catch { /* swallow analytics errors */ }
  }
}

/** Drop any property whose value looks like it could be PII, or that holds a
 *  health detail (PRIVATE_KEY_RE). Count that something happened, never what. */
function scrub(props?: EventProps): EventProps {
  if (!props) return {};
  const out: EventProps = {};
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    const lk = k.toLowerCase();
    if (/email|name|token|note|message|address|phone|url|path|file/.test(lk)) continue;
    if (PRIVATE_KEY_RE.test(k)) continue; // a weight, a health check's result, search words
    if (typeof v === "string" && v.length > 80) continue; // long strings = likely user text
    out[k] = v;
  }
  return out;
}

function loadScript(src: string, attrs: Record<string, string> = {}): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!isBrowser()) return resolve();
    const existing = document.querySelector(`script[data-analytics-src="${src}"]`);
    if (existing) return resolve();
    const s = document.createElement("script");
    s.async = true;
    s.defer = true;
    s.src = src;
    s.dataset.analyticsSrc = src;
    for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(s);
  });
}

// ---------------- PostHog adapter ----------------

/** The installed native app's version and build (src/lib/nativeAppInfo.ts),
 *  read once before PostHog starts. Null in a browser: those events carry no
 *  native tags. */
let nativeTags: NativeAppTags | null = null;

/** Set the native tags beforeSend adds. Exported only for scripts/native-app-tags.test.ts. */
export function setNativeTagsForAnalytics(tags: NativeAppTags | null) {
  nativeTags = tags;
}

/** PostHog `before_send`. Exported only for scripts/url-scrub.test.ts and
 *  scripts/native-app-tags.test.ts. Adds native_app_version / native_build to
 *  every event from a native app, $pageview and $exception included. Here
 *  rather than posthog.register() so the first pageview (sent during init)
 *  has them and reset() on sign-out can't drop them. */
export function beforeSend<T extends Record<string, any> | null>(event: T): T {
  const out = sanitizeAnalyticsEvent(event);
  if (out && nativeTags) {
    (out as Record<string, any>).properties = { ...((out as Record<string, any>).properties ?? {}), ...nativeTags };
  }
  if (out && (out as Record<string, any>).event === "$exception" && out.properties) {
    scrubExceptionProperties(out.properties);
  }
  return out;
}

async function bootPostHog(key: string, host: string) {
  // Load array.js first, then init directly on the loaded library. The old
  // hand-rolled stub queued ["init", ...] as a generic method call, but
  // array.js only replays init from its special `_i` queue — so the library
  // loaded and silently never initialized (empty token, no events). Verified
  // live on 2026-07-17: direct init on the loaded object beacons correctly.
  // Read the native app's version alongside the script load (at most 1.5s),
  // so every event — the init pageview too — goes out tagged.
  const [, tags] = await Promise.all([loadScript(`${host}/static/array.js`), loadNativeAppTags()]);
  nativeTags = tags;
  const ph = (window as any).posthog;
  if (!ph || typeof ph.init !== "function" || ph.__loaded) {
    flush();
    return;
  }
  ph.init(key, {
    api_host: host,
    // Required when api_host is a proxy path: links back to the PostHog app
    // (toolbar, debugging) still point at the real UI.
    ui_host: "https://us.posthog.com",
    capture_pageview: true,
    // No cookies, no localStorage: EU cookie rules need opt-in consent before
    // analytics storage, and we'd rather not show a banner. Identity is held in
    // memory only — __root re-identifies signed-in users on every launch, so the
    // cost is just that anonymous visitors aren't linked across full reloads.
    persistence: "memory",
    autocapture: false,
    disable_session_recording: true,
    respect_dnt: true,
    // Token redaction (src/lib/urlScrub.ts): sitter/invite/handoff path tokens
    // and Supabase auth material never leave the browser. Both hooks on purpose —
    // sanitize_properties runs per property bag, before_send sees the final event.
    sanitize_properties: sanitizeAnalyticsProperties,
    // Error reports additionally get their message text scrubbed (Postgres row
    // dumps, quoted input, emails, 500-char cap) — see src/lib/errorScrub.ts.
    before_send: beforeSend,
    // Exception capture is OURS (src/lib/errorReporting.ts → captureException).
    // Never let the SDK's own autocapture switch on from project settings: it
    // lazy-loads an extra script (exception-autocapture.js) on every page,
    // sitter pages included.
    capture_exceptions: false,
  });
  flush();
}

// ---------------- Plausible adapter ----------------

async function bootPlausible(domain: string, host: string) {
  (window as any).plausible =
    (window as any).plausible ||
    function (...args: unknown[]) {
      ((window as any).plausible.q = (window as any).plausible.q || []).push(args);
    };
  await loadScript(`${host}/js/script.js`, { "data-domain": domain });
  flush();
}

// ---------------- Public API ----------------

/** Boot analytics. Call once on app mount. Safe to call repeatedly. */
export function initAnalytics() {
  if (booted || !isBrowser()) return;
  booted = true;
  const cfg = readEnv();
  if (!cfg.provider) {
    // No key configured — keep tracking calls as no-ops.
    flush(); // drain queued calls; they'll just no-op via dispatch()
    return;
  }
  if (cfg.provider === "posthog" && cfg.posthogKey) {
    bootPostHog(cfg.posthogKey, cfg.posthogHost).catch(() => flush());
  } else if (cfg.provider === "plausible" && cfg.plausibleDomain) {
    bootPlausible(cfg.plausibleDomain, cfg.plausibleHost).catch(() => flush());
  }
}

function dispatch(name: AnalyticsEventName, props: EventProps) {
  if (!isBrowser()) return;
  const cfg = readEnv();
  if (!cfg.provider) return;
  if (cfg.provider === "posthog") {
    const ph = (window as any).posthog;
    if (ph?.capture) ph.capture(name, props);
  } else if (cfg.provider === "plausible") {
    const pl = (window as any).plausible;
    if (typeof pl === "function") pl(name, { props });
  }
}

/** Track an event. Drops PII-shaped properties before sending. */
export function track(name: AnalyticsEventName, props?: EventProps) {
  const safe = scrub(props);
  const send = () => dispatch(name, safe);
  if (ready) send();
  else queue.push(send);
}

/** Set PostHog person properties on the identified person (PostHog only;
 *  Plausible has no people). Same PII scrub as track(). Used by Flock code
 *  (src/lib/flockAnalytics.ts) to mark members, and admin/test accounts. */
export function setPersonProperties(props: EventProps) {
  const safe = scrub(props);
  const run = () => {
    if (!isBrowser() || readEnv().provider !== "posthog") return;
    const ph = (window as any).posthog;
    if (typeof ph?.setPersonProperties === "function") ph.setPersonProperties(safe);
  };
  if (ready) run();
  else queue.push(run);
}

/** Identify the current user. The id is hashed before being sent. */
export async function identifyUser(userId: string | null | undefined) {
  if (!isBrowser() || !userId) return;
  const cfg = readEnv();
  if (cfg.provider !== "posthog") return; // Plausible has no user identity
  const hashed = await hashUserId(userId);
  if (!hashed) return; // no Web Crypto: send nothing rather than the raw id
  const run = () => {
    const ph = (window as any).posthog;
    if (ph?.identify) ph.identify(hashed);
  };
  if (ready) run();
  else queue.push(run);
}

/**
 * Send an error report through the already-loaded PostHog library. Queued until
 * PostHog has booted, like track(). A silent no-op when analytics is off
 * (dev, previews without a key). Only src/lib/errorReporting.ts should call
 * this — it owns filtering, de-duplication, the per-session cap and the tags.
 */
export function captureException(error: Error, props: Record<string, string | number | boolean | null>) {
  if (!isBrowser()) return;
  const send = () => {
    const ph = (window as any).posthog;
    if (typeof ph?.captureException === "function") ph.captureException(error, props);
  };
  if (ready) send();
  else queue.push(send);
}

/** Clear identity on sign-out. */
export function resetUser() {
  if (!isBrowser()) return;
  const ph = (window as any).posthog;
  if (ph?.reset) ph.reset();
}
