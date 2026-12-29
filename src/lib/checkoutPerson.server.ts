/**
 * Who is on checkout or Your account, and what's kept about them (backlog
 * 1.25). Shared by checkout.functions.ts and yourAccount.functions.ts, which
 * load it inside their server functions, so none of it reaches the browser.
 */
import { webBillingEnabled } from "./billing";
import type { CheckoutVia } from "./checkout";
import type { CheckoutPerson } from "./checkout.functions";
import type { Membership, Period } from "./joinSettings";

type Person = { userId: string; pick: { membership: Membership; period: Period } | null };

/** The browser's own sign-in: a real Supabase session that may see the Flock. */
async function signedIn(): Promise<Person | "signed_out" | "off"> {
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
  return !enabled.error && enabled.data === true ? { userId: data.claims.sub, pick: null } : "off";
}

/** Who this page is for. A pass is used only when the page was opened from the
 *  app, and a sign-in only when it wasn't, so they never mix. */
export async function person(from: CheckoutVia): Promise<Person | "off" | "ended" | "signed_out"> {
  if (!webBillingEnabled(process.env)) return "off";
  if (from === "account") return signedIn();
  const { readPass } = await import("./webSignin.server");
  const p = await readPass();
  return p ? { userId: p.userId, pick: { membership: p.membership, period: p.period } } : "ended";
}

export async function customerOf(userId: string): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await (supabaseAdmin as any).from("billing_customers").select("stripe_customer_id").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("Couldn't read billing.");
  return (data?.stripe_customer_id as string | undefined) ?? null;
}

/** A founder's claim, a gift or an adopter's free time covers them, or we
 *  couldn't check: nothing is sold to them here. */
export async function held(userId: string): Promise<boolean> {
  const { purchaseFacts } = await import("./storeBilling.functions");
  const { purchaseHold } = await import("./storeBilling");
  const f = await purchaseFacts(userId);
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
