// First-touch signup attribution.
//
// Captures where a visitor first came from (UTMs + referrer + landing page) on
// their first page load and persists it in localStorage with FIRST-TOUCH
// semantics — never overwritten by later visits — so it survives the gap between
// landing and signing up (possibly days later). At signup it's written to the
// user's profile (Supabase) and pushed to Brevo. Capture is additive and must
// never block page load or account creation.

import { track } from "./analytics";
import { supabase } from "@/integrations/supabase/client";
import { captureLead } from "./captureLead";
import { scrubUrl } from "./urlScrub";
import { nativePlatform } from "./nativeApp";
import { takeOAuthMode } from "./oauthMode";

const KEY = "ppc_attribution_first_touch";
const FRESH_SIGNUP_WINDOW_MS = 30 * 60 * 1000; // only attribute genuinely new users

export type Attribution = {
  source: string;
  medium: string;
  campaign: string;
  term: string;
  content: string;
  referrer: string;
  landing_page: string;
  first_seen_at: string; // ISO timestamp
};

/** Read + store first-touch attribution on first landing. Idempotent: only the
 *  very first call (with no stored value) writes; later loads are no-ops. */
export function captureFirstTouch(): void {
  if (typeof window === "undefined") return;
  try {
    if (window.localStorage.getItem(KEY)) return; // first-touch: don't overwrite

    const params = new URLSearchParams(window.location.search);
    const get = (k: string) => (params.get(k) ?? "").trim();
    const utmSource = get("utm_source");
    const utmMedium = get("utm_medium");
    const referrer = (typeof document !== "undefined" ? document.referrer : "") || "";

    // Source: utm_source → referrer host → "direct". Never blank.
    let source = utmSource;
    let medium = utmMedium;
    if (!source) {
      if (referrer) {
        try {
          source = new URL(referrer).hostname.replace(/^www\./, "");
        } catch {
          source = "referral";
        }
        if (!medium) medium = "referral";
      } else {
        source = "direct";
        if (!medium) medium = "direct";
      }
    }

    const data: Attribution = {
      source,
      medium,
      campaign: get("utm_campaign"),
      term: get("utm_term"),
      content: get("utm_content"),
      // Scrubbed before it is stored: an invitee's first touch IS /invite/<token>,
      // and this value is copied to their profile and to Brevo at signup.
      referrer: scrubUrl(referrer),
      landing_page: scrubUrl(window.location.pathname + window.location.search),
      first_seen_at: new Date().toISOString(),
    };
    window.localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Never break page load.
  }
}

export function getFirstTouch(): Attribution | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d !== "object" || typeof d.source !== "string") return null;
    // Scrub on read as well: values stored before the capture-side scrub existed
    // are still sitting in localStorage on existing devices.
    return {
      ...(d as Attribution),
      referrer: scrubUrl(String(d.referrer ?? "")),
      landing_page: scrubUrl(String(d.landing_page ?? "")),
    };
  } catch {
    return null;
  }
}

/** Flat metadata for supabase.auth.signUp({ options: { data } }) → the
 *  handle_new_user trigger copies these onto the profiles row. */
export function attributionMetadata(): Record<string, string> {
  // Platform is always known, even without first-touch data — and it's the only
  // way to tell an App Store signup from a "direct" web visit, since the native
  // webview has no referrer and always lands on "/".
  const platform = { signup_platform: nativePlatform() };
  const d = getFirstTouch();
  if (!d) return platform;
  return {
    ...platform,
    signup_source: d.source,
    signup_medium: d.medium,
    signup_campaign: d.campaign,
    signup_term: d.term,
    signup_content: d.content,
    signup_referrer: d.referrer,
    signup_landing_page: d.landing_page,
    signup_first_seen_at: d.first_seen_at,
  };
}

/** The profiles column patch for the stored attribution. */
function attributionColumns(d: Attribution): Record<string, string> {
  return {
    signup_source: d.source,
    signup_medium: d.medium,
    signup_campaign: d.campaign,
    signup_term: d.term,
    signup_content: d.content,
    signup_referrer: d.referrer,
    signup_landing_page: d.landing_page,
    signup_first_seen_at: d.first_seen_at,
  };
}

/**
 * OAuth signups can't carry signup metadata through the provider round-trip, so
 * fill attribution client-side on return. Only runs for a freshly-created user
 * whose profile has no attribution yet (first-touch on the record), so it never
 * mislabels returning users. Best-effort; never throws.
 */
export async function applyOAuthAttribution(user: { id: string; email?: string | null; created_at?: string; user_metadata?: any; app_metadata?: { provider?: string } }): Promise<void> {
  try {
    if (user.created_at) {
      const age = Date.now() - new Date(user.created_at).getTime();
      if (!Number.isNaN(age) && age > FRESH_SIGNUP_WINDOW_MS) return; // not a fresh signup
    }
    const { data: prof } = await supabase.from("profiles").select("signup_source").eq("id", user.id).maybeSingle();
    if (!prof || (prof as any).signup_source) return; // missing row, or already handled

    const d = getFirstTouch();
    // Attribution columns only when we actually captured first-touch data;
    // the platform always (native Google/Apple sign-in lands here too).
    await supabase
      .from("profiles")
      .update({ ...(d ? attributionColumns(d) : {}), signup_platform: nativePlatform() } as any)
      .eq("id", user.id);

    // Capture the lead in Brevo for EVERY fresh OAuth signup with their full
    // name — not only ones that arrived with attribution. (Bounded to the 30-min
    // fresh-signup window above; the capture-lead function upserts by email
    // — updateEnabled — so any repeat within that window is a harmless update,
    // never a duplicate contact.)
    if (user.email) {
      const fullName = (user.user_metadata?.full_name ?? user.user_metadata?.name ?? "").toString().trim();
      const sp = fullName.indexOf(" ");
      void captureLead({
        email: user.email,
        firstName: sp === -1 ? fullName : fullName.slice(0, sp),
        lastName: sp === -1 ? "" : fullName.slice(sp + 1),
        source: "owner-signup",
        marketingConsent: false,
        attribution: d ?? null,
      });
    }

    // The email form fires owner_signup itself (routes/auth.tsx); OAuth signups
    // never pass through it, so without this PostHog misses every Google/Apple
    // signup — most of the native app's. The profile guard above stops repeats
    // once attribution is written; the flag covers signups with no first-touch
    // data, which leave signup_source null and would otherwise re-fire on reload.
    const flag = `ppc_signup_tracked_${user.id}`;
    let tracked = false;
    try { tracked = window.localStorage.getItem(flag) === "1"; } catch { /* storage blocked */ }
    if (!tracked) {
      // Which form the Apple / Google tap came from (signin or signup),
      // remembered when it started (lib/oauthMode). Left off when unknown.
      const mode = takeOAuthMode();
      track("owner_signup", {
        method: user.app_metadata?.provider ?? "oauth",
        marketing_opt_in: false,
        verification_required: false,
        ...(mode ? { mode } : {}),
      });
      try { window.localStorage.setItem(flag, "1"); } catch { /* storage blocked */ }
    }
  } catch (err) {
    console.warn("applyOAuthAttribution failed", err);
  }
}
