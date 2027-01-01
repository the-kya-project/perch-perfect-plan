/**
 * Who is on checkout or Your account, and what's kept about them (backlog
 * 1.25). Shared by checkout.functions.ts and yourAccount.functions.ts, which
 * load it inside their server functions, so none of it reaches the browser.
 */
import { webBillingEnabled, webBillingFor } from "./webBillingAccess";
import type { CheckoutVia } from "./checkout";
import type { CheckoutPerson } from "./checkout.functions";
import type { Membership, Period } from "./joinSettings";

type Person = { userId: string; pick: { membership: Membership; period: Period } | null;
  /** The Flock is open to them (flock_enabled()): they may join or buy. */
  open: boolean };

/** The browser's own sign-in: a real Supabase session. */
async function signedIn(): Promise<Person | "signed_out"> {
  const { getRequestHeader } = await import("@tanstack/react-start/server");
  const token = /^Bearer (.+)$/.exec(getRequestHeader("authorization") ?? "")?.[1];
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key) return "signed_out";
  const { assertNotProductionInPreview } = await import("./supabaseEnv");
  assertNotProductionInPreview(url, process.env.VERCEL_ENV);
  const { createClient } = await import("@supabase/supabase-js");
  const client = createClient(url, key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.getClaims(token);
  if (error || !data?.claims.sub) return "signed_out";
  const enabled = await client.rpc("flock_enabled");
  return { userId: data.claims.sub, pick: null, open: !enabled.error && enabled.data === true };
}

/** Who is asking about a membership they may already have. The members switch and
 *  the kill switch close the community and joining, never someone's own billing,
 *  so this answers while the Flock is closed (`open` false). Only for showing,
 *  paying for, canceling or keeping an existing membership: anything that could
 *  start one uses person(). A pass is used only when the page was opened from the
 *  app, and a sign-in only when it wasn't, so they never mix. */
export async function member(from: CheckoutVia): Promise<Person | "off" | "ended" | "signed_out"> {
  if (!webBillingEnabled(process.env)) return "off";
  const p = from === "account" ? await signedIn() : await fromPass();
  // On the live site, for one account only.
  return typeof p === "string" || webBillingFor(process.env, p.userId) ? p : "off";
}

async function fromPass(): Promise<Person | "ended"> {
  const { readPass } = await import("./webSignin.server");
  const p = await readPass();
  return p ? { userId: p.userId, pick: { membership: p.membership, period: p.period }, open: true } : "ended";
}

/** Who checkout is for: as above, and only while the Flock is open to them. */
export async function person(from: CheckoutVia): Promise<Person | "off" | "ended" | "signed_out"> {
  const p = await member(from);
  return typeof p === "string" || p.open ? p : "off";
}

export async function customerOf(userId: string): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await (supabaseAdmin as any).from("billing_customers").select("stripe_customer_id").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("Couldn't read billing.");
  return (data?.stripe_customer_id as string | undefined) ?? null;
}

/** A founder's claim, a gift, an adopter's free time or a beta code covers them, or we
 *  couldn't check: nothing is sold to them here. */
export async function held(userId: string): Promise<boolean> {
  const { purchaseFacts } = await import("./storeBilling.functions");
  const { purchaseHold } = await import("./storeBilling");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [f, beta] = await Promise.all([purchaseFacts(userId), (supabaseAdmin as any).rpc("billing_beta_context", { p_user_id: userId })]);
  // Their code's year starts on Membership, with no card.
  const saved = Array.isArray(beta.data) ? beta.data[0] : beta.data;
  if (beta.error || (saved?.use_id && !saved.problem)) return true;
  return purchaseHold({ rowsFailed: f.rows === null, context: f.trialContext, gifts: f.gifts, rescues: f.rescues }) !== null;
}

export async function who(userId: string): Promise<CheckoutPerson> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { avatarInitial } = await import("./accountInitial");
  const [user, profile, account] = await Promise.all([
    supabaseAdmin.auth.admin.getUserById(userId),
    (supabaseAdmin as any).from("flock_profiles").select("display_name, photo_path").eq("user_id", userId).maybeSingle(),
    (supabaseAdmin as any).from("profiles").select("locale").eq("id", userId).maybeSingle(),
  ]);
  const meta = user.data.user?.user_metadata as Record<string, unknown> | undefined;
  const path = profile.data?.photo_path as string | null | undefined;
  const signed = path ? await supabaseAdmin.storage.from("flock-avatars").createSignedUrl(path, 3600).catch(() => null) : null;
  const name = [profile.data?.display_name, meta?.display_name, meta?.full_name, meta?.name].find((v) => typeof v === "string" && v.trim()) as string | undefined;
  return { name: name?.trim() ?? "", initial: avatarInitial(name ? { name } : meta, user.data.user?.email), photo: signed?.data?.signedUrl ?? null, locale: account.data?.locale ?? null };
}
