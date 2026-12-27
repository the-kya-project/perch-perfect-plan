// Our own checkout page's server functions (/checkout, backlog 1.25 step 3).
// Switched off with web billing: unless BILLING_ENABLED is on (never in
// Production while billing is test mode only) and the person may see the
// Flock, each answers "off" before reading anything.
//
// Card details never come here. Stripe's own fields send them straight to
// Stripe; this only asks Stripe to start and finish a membership. The rules
// are in checkoutStart.ts and checkout.ts.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { webBillingEnabled, type SubscriptionLike } from "./billing";
import { planFor, type CheckoutVia, type Discount } from "./checkout";
import type { CheckoutDeps, FinishResult, FoundPromo, PrepareResult, StripeSub } from "./checkoutStart";
import type { Membership, Period, TrialOffer } from "./joinSettings";

const membership = z.enum(["flock", "crew"]);
const period = z.enum(["yearly", "monthly"]);
const via = z.enum(["app", "account"]);
const code = z.string().trim().min(1).max(60);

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
async function person(from: CheckoutVia): Promise<Person | "off" | "ended" | "signed_out"> {
  if (!webBillingEnabled(process.env)) return "off";
  if (from === "account") return signedIn();
  const { readPass } = await import("./webSignin.server");
  const p = await readPass();
  return p ? { userId: p.userId, pick: { membership: p.membership, period: p.period } } : "ended";
}

async function customerOf(userId: string): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await (supabaseAdmin as any).from("billing_customers").select("stripe_customer_id").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("Couldn't read billing.");
  return (data?.stripe_customer_id as string | undefined) ?? null;
}

const idOf = (v: string | { id: string } | null | undefined) => (typeof v === "string" ? v : v?.id ?? null);

async function findPromo(typed: string): Promise<FoundPromo | null> {
  const { getBillingStripe } = await import("./stripe.server");
  const found = (await getBillingStripe().promotionCodes.list({ code: typed.trim(), active: true, limit: 1, expand: ["data.promotion.coupon.applies_to"] })).data[0];
  const coupon = found?.promotion.coupon;
  if (!found || !coupon || typeof coupon === "string" || !coupon.valid) return null;
  const discount: Discount = {
    code: found.code, percentOff: coupon.percent_off, amountOffCents: coupon.amount_off,
    duration: coupon.duration as Discount["duration"], months: coupon.duration_in_months,
  };
  return {
    id: found.id, code: found.code, discount, currency: coupon.currency,
    firstTimeOnly: found.restrictions.first_time_transaction, minimumCents: found.restrictions.minimum_amount,
    customer: idOf(found.customer), products: coupon.applies_to?.products ?? null,
  };
}

async function deps(userId: string): Promise<CheckoutDeps> {
  const billing = await import("./billing.functions");
  const { purchaseFacts } = await import("./storeBilling.functions");
  const { purchaseHold } = await import("./storeBilling");
  const { billingPrices, getBillingStripe } = await import("./stripe.server");
  const stripe = getBillingStripe();
  const ids = billingPrices();
  return {
    barred: () => billing.barred(userId, "checkout"),
    blocked: async () => {
      if (await billing.storeChannel(userId)) return "store_member";
      const f = await purchaseFacts(userId);
      return purchaseHold({ rowsFailed: f.rows === null, context: f.trialContext, gifts: f.gifts }) ? "held" : null;
    },
    stripeRows: () => billing.stripeRows(userId),
    trialContext: () => billing.trialContext(userId),
    price: async (plan) => {
      const id = ids[plan];
      if (!id) return null;
      const p = await stripe.prices.retrieve(id);
      return p.active && p.unit_amount != null && p.currency === "usd" ? { id, cents: p.unit_amount, product: idOf(p.product) } : null;
    },
    findPromo,
    existingCustomer: () => customerOf(userId),
    customerFor: async () => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data } = await supabaseAdmin.auth.admin.getUserById(userId);
      return billing.customerFor(userId, data.user?.email);
    },
    customerSubscriptions: async (customer) => (await stripe.subscriptions.list({ customer, status: "all", limit: 100 })).data as unknown as StripeSub[],
    createSetup: async ({ customer, metadata }) => {
      const s = await stripe.setupIntents.create({ customer, metadata, payment_method_types: ["card"], usage: "off_session" });
      return { id: s.id, clientSecret: s.client_secret };
    },
    readSetup: async (id) => {
      const s = await stripe.setupIntents.retrieve(id);
      return { id: s.id, status: s.status, created: s.created, customer: idOf(s.customer), paymentMethod: idOf(s.payment_method), metadata: s.metadata ?? {} };
    },
    createSubscription: async (params, idempotencyKey) => {
      const sub = await stripe.subscriptions.create(params as never, { idempotencyKey });
      const invoice = sub.latest_invoice;
      return { sub: sub as unknown as StripeSub, clientSecret: invoice && typeof invoice !== "string" ? invoice.confirmation_secret?.client_secret ?? null : null };
    },
    readSubscription: async (id) => (await stripe.subscriptions.retrieve(id)) as unknown as StripeSub,
    cancel: async (id) => { await stripe.subscriptions.cancel(id); },
    recordRow: (sub: SubscriptionLike) => billing.recordRow(userId, sub),
    now: () => new Date(),
  };
}

export type CheckoutPerson = { name: string; initial: string; photo: string | null; locale: string | null };
export type CheckoutOption = { priceCents: number; trial: TrialOffer | null; trialEnd: string | null };
export type CheckoutState =
  /** Off, or not for this person: the page shows nothing and leaves. */
  | { kind: "off" }
  | { kind: "signed_out" }
  /** The pass has ended, or this browser never had one. */
  | { kind: "ended" }
  | { kind: "member" | "store_member" | "held" | "unavailable"; me: CheckoutPerson }
  | {
      kind: "ready";
      me: CheckoutPerson;
      membership: Membership;
      period: Period;
      options: Record<Period, CheckoutOption>;
      publishableKey: string;
      /** JOIN_APPLE_PAY_EVERYWHERE=on: Apple Pay on a computer's Chrome, Edge
       *  and Firefox too, where people scan a code with their iPhone. */
      applePayEverywhere: boolean;
    };

async function who(userId: string): Promise<CheckoutPerson> {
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

/** The app asks for the address to open in the person's own browser. */
export const createCheckoutLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { membership: Membership; period: Period }) => z.object({ membership, period }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true; code: string } | { ok: false; reason: "off" | "rate_limited" | "blocked" | "error" }> => {
    const ctx = context as { supabase: any; userId: string };
    if (!webBillingEnabled(process.env)) return { ok: false, reason: "off" };
    const enabled = await ctx.supabase.rpc("flock_enabled");
    if (enabled.error || enabled.data !== true) return { ok: false, reason: "off" };
    try {
      const d = await deps(ctx.userId);
      if ((await d.barred()) || (await d.blocked())) return { ok: false, reason: "blocked" };
      const { createCode } = await import("./webSignin.server");
      const made = await createCode(ctx.userId, data.membership, data.period);
      return "code" in made ? { ok: true, code: made.code } : { ok: false, reason: made.refused };
    } catch (err) {
      console.error("[checkout] link failed", err instanceof Error ? err.message : err);
      return { ok: false, reason: "error" };
    }
  });

/** The browser swaps the code for its pass. */
export const openCheckoutLink = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string }) => z.object({ code: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).parse(d))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    if (!webBillingEnabled(process.env)) return { ok: false };
    const { openPass } = await import("./webSignin.server");
    return { ok: (await openPass(data.code)) !== null };
  });

export const getCheckout = createServerFn({ method: "POST" })
  .inputValidator((d: { via: CheckoutVia; membership?: Membership; period?: Period }) => z.object({ via, membership: membership.optional(), period: period.optional() }).parse(d))
  .handler(async ({ data }): Promise<CheckoutState> => {
    const p = await person(data.via);
    if (typeof p === "string") return { kind: p };
    const me = await who(p.userId);
    const d = await deps(p.userId);
    if (await d.barred()) return { kind: "held", me };
    const blocked = await d.blocked();
    if (blocked) return { kind: blocked, me };
    const { liveSubscription } = await import("./billing");
    const { hasBeenMember, quote } = await import("./checkoutStart");
    const rows = await d.stripeRows();
    if (liveSubscription(rows)) return { kind: "member", me };
    const customer = await d.existingCustomer();
    const subs = customer ? await d.customerSubscriptions(customer) : [];
    const returning = hasBeenMember(rows.length, subs);

    const pick = p.pick ?? { membership: data.membership ?? "flock", period: data.period ?? "monthly" };
    const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY ?? "";
    const [yearly, monthly] = await Promise.all((["yearly", "monthly"] as const).map((x) => quote(d, { plan: planFor(pick.membership, x), code: null, returning, customer })));
    // Test mode only, like the secret key (getBillingStripe).
    if (!publishableKey.startsWith("pk_test_") || !yearly.ok || !monthly.ok) {
      console.error("[checkout] not set up here: needs STRIPE_PUBLISHABLE_KEY (test) and both prices");
      return { kind: "unavailable", me };
    }
    const option = (q: typeof yearly & { ok: true }): CheckoutOption => ({ priceCents: q.terms.priceCents, trial: q.terms.trial, trialEnd: q.trialEnd });
    return {
      kind: "ready", me, ...pick, publishableKey,
      options: { yearly: option(yearly), monthly: option(monthly) },
      applePayEverywhere: process.env.JOIN_APPLE_PAY_EVERYWHERE === "on",
    };
  });

/** Applying a discount code: which of the two plans it fits. */
export const checkDiscount = createServerFn({ method: "POST" })
  .inputValidator((d: { via: CheckoutVia; membership: Membership; code: string }) => z.object({ via, membership, code }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true; discount: Discount; fits: Record<Period, boolean> } | { ok: false }> => {
    const p = await person(data.via);
    if (typeof p === "string") return { ok: false };
    try {
      const d = await deps(p.userId);
      const { hasBeenMember, quote } = await import("./checkoutStart");
      const [rows, customer] = await Promise.all([d.stripeRows(), d.existingCustomer()]);
      const returning = hasBeenMember(rows.length, customer ? await d.customerSubscriptions(customer) : []);
      const [yearly, monthly] = await Promise.all((["yearly", "monthly"] as const).map((x) => quote(d, { plan: planFor(data.membership, x), code: data.code, returning, customer })));
      const discount = (yearly.ok && yearly.promo?.discount) || (monthly.ok && monthly.promo?.discount);
      return discount ? { ok: true, discount, fits: { yearly: yearly.ok, monthly: monthly.ok } } : { ok: false };
    } catch (err) {
      console.error("[checkout] code failed", err instanceof Error ? err.message : err);
      return { ok: false };
    }
  });

export type StartResult = PrepareResult | { ok: false; reason: "signed_out" | "ended" | "off" };
export const startCheckout = createServerFn({ method: "POST" })
  .inputValidator((d: { via: CheckoutVia; membership: Membership; period: Period; code?: string; expectCents: number }) =>
    z.object({ via, membership, period, code: code.optional(), expectCents: z.number().int().min(0) }).parse(d))
  .handler(async ({ data }): Promise<StartResult> => {
    const p = await person(data.via);
    if (typeof p === "string") return { ok: false, reason: p };
    const { prepareCheckout } = await import("./checkoutStart");
    return prepareCheckout(await deps(p.userId), { userId: p.userId, membership: data.membership, period: data.period, code: data.code ?? null, expectCents: data.expectCents });
  });

export type EndResult = FinishResult | { ok: false; reason: "signed_out" | "ended" | "off" };
export const endCheckout = createServerFn({ method: "POST" })
  .inputValidator((d: { via: CheckoutVia; reference: string }) => z.object({ via, reference: z.string().regex(/^(seti|sub)_[A-Za-z0-9]+$/) }).parse(d))
  .handler(async ({ data }): Promise<EndResult> => {
    const p = await person(data.via);
    if (typeof p === "string") return { ok: false, reason: p };
    const { finishCheckout } = await import("./checkoutStart");
    return finishCheckout(await deps(p.userId), { userId: p.userId, reference: data.reference });
  });

