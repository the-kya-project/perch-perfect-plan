// Flock billing: the server functions behind joining and Membership
// (/flock/you/membership). Trial-first (Nov 30, 2026): joining starts a
// Stripe subscription at once, trialing with no card, and a trial that ends
// with no card pauses. Switched off: with BILLING_ENABLED unset every one of
// these returns "off" before reading anything. Stripe test mode only
// (stripe.server.ts, getBillingStripe).
//
// startMembershipTrial writes the member's row straight away from the
// subscription it just created (the same service-role function the webhook
// uses), so the member is in the Flock before the webhook arrives; the
// webhook then keeps the row in step with Stripe.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CHECKOUT_CHOICES, billingDay, billingEnabled, checkoutDesign, checkoutNote, liveSubscription, promotionCodesAllowed, subscriptionRow, type BillingLocale, type BillingState, type BillingSubscription, type NoteT, type PaidPlan, type SubscriptionLike } from "./billing";
import { DEFAULT_TRIAL_SETTINGS, foundingAvailable, promoAllowedFor, trialEndFor, trialPlan, trialSubscriptionParams, type TrialSettings } from "./billingTrials";

type Ctx = { supabase: any; userId: string; claims: { email?: string } };

/** Billing is on, and the caller may see the Flock (flock_enabled(): admins
 *  only today). */
async function allowed(context: Ctx): Promise<boolean> {
  if (!billingEnabled(process.env.BILLING_ENABLED)) return false;
  const { data, error } = await context.supabase.rpc("flock_enabled");
  return !error && data === true;
}

async function stripeRows(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await (supabaseAdmin as any)
    .from("entitlements")
    .select("plan, status, current_period_end, trial_end, starts_at, will_renew, has_payment_method, external_ref")
    .eq("user_id", userId)
    .eq("source", "stripe")
    .order("created_at", { ascending: false });
  if (error) throw new Error("Couldn't read billing.");
  return (data ?? []) as (Omit<BillingSubscription, "card_last4"> & { external_ref: string })[];
}

/** The trial settings and what applies to this account (rescue code, gift or comp still running, founding price). */
async function trialContext(userId: string): Promise<{
  settings: TrialSettings;
  foundingOpen: boolean;
  foundingTaken: number;
  rescueRedemptionId: string | null;
  rescueMonths: number | null;
  coveredUntil: string | null;
}> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  const [cfg, ctx] = await Promise.all([db.rpc("billing_trial_config"), db.rpc("billing_trial_context", { p_user_id: userId })]);
  if (cfg.error || ctx.error) throw new Error("Couldn't read billing.");
  const c = (Array.isArray(cfg.data) ? cfg.data[0] : cfg.data) ?? {};
  const x = (Array.isArray(ctx.data) ? ctx.data[0] : ctx.data) ?? {};
  return {
    settings: {
      trialMode: c.trial_mode === "fixed" ? "fixed" : DEFAULT_TRIAL_SETTINGS.trialMode,
      seasonTrialMonths: c.season_trial_months ?? DEFAULT_TRIAL_SETTINGS.seasonTrialMonths,
      seasonFixedEnd: c.season_fixed_end ?? null,
      seasonJoinsUntil: c.season_joins_until ?? null,
      standardTrialDays: c.standard_trial_days ?? DEFAULT_TRIAL_SETTINGS.standardTrialDays,
      crewInSeason: c.crew_in_season ?? DEFAULT_TRIAL_SETTINGS.crewInSeason,
    },
    foundingOpen: x.founding_price_open === true,
    foundingTaken: Number(x.founding_taken ?? 0),
    rescueRedemptionId: x.rescue_redemption_id ?? null,
    rescueMonths: x.rescue_months ?? null,
    coveredUntil: x.covered_until ?? null,
  };
}

async function foundingSpot(userId: string): Promise<number | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await (supabaseAdmin as any).from("founding_claims").select("spot_number").eq("user_id", userId).maybeSingle();
  if (error) return null;
  return (data?.spot_number as number | undefined) ?? null;
}

/** The last four digits of the card on the member's newest subscription, read
 *  from Stripe each time and never stored. A failure only hides the Card row. */
async function cardLast4(userId: string): Promise<string | null> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await (supabaseAdmin as any).from("billing_customers").select("stripe_customer_id").eq("user_id", userId).maybeSingle();
    if (!data?.stripe_customer_id) return null;
    const { getBillingStripe } = await import("./stripe.server");
    const subs = await getBillingStripe().subscriptions.list({ customer: data.stripe_customer_id, status: "all", limit: 5, expand: ["data.default_payment_method"] });
    const sub = subs.data.find((s) => s.status !== "canceled" && s.status !== "incomplete_expired");
    const method = sub?.default_payment_method;
    return method && typeof method !== "string" ? method.card?.last4 ?? null : null;
  } catch (err) {
    console.error("[billing] card read failed", err instanceof Error ? err.message : err);
    return null;
  }
}

export const getBillingState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BillingState> => {
    if (!(await allowed(context as Ctx))) return { enabled: false };
    const userId = (context as Ctx).userId;
    const [rows, tc, spot] = await Promise.all([stripeRows(userId), trialContext(userId), foundingSpot(userId)]);

    // Prices come from Stripe, never hard-coded. A missing one is left out.
    const { getBillingStripe, billingPrices } = await import("./stripe.server");
    const stripe = getBillingStripe();
    const ids = billingPrices();
    const prices: Partial<Record<PaidPlan, number>> = {};
    await Promise.all(
      (Object.entries(ids) as [PaidPlan, string][]).map(async ([plan, id]) => {
        const p = await stripe.prices.retrieve(id);
        if (p.unit_amount != null) prices[plan] = p.unit_amount;
      }),
    );
    const live = liveSubscription(rows);
    const last4 = live?.has_payment_method ? await cardLast4(userId) : null;
    const foundingOpen = foundingAvailable(tc.foundingOpen, tc.foundingTaken);
    const trialUsed = rows.length > 0;
    const preview = trialEndFor({ plan: foundingOpen ? "founding" : "monthly", settings: tc.settings, rescueMonths: tc.rescueMonths, coveredUntil: tc.coveredUntil });
    return {
      enabled: true,
      foundingPriceOpen: foundingOpen,
      foundingSpot: spot,
      prices,
      trialEnd: trialUsed ? null : preview.trialEnd.toISOString(),
      trialUsed,
      subscription: live
        ? { plan: live.plan, status: live.status, current_period_end: live.current_period_end, trial_end: live.trial_end, starts_at: live.starts_at, will_renew: live.will_renew, has_payment_method: live.has_payment_method, card_last4: last4 }
        : null,
    };
  });

/** The member's Stripe customer, created once and kept in billing_customers. */
async function customerFor(userId: string, email: string | undefined): Promise<string> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  const read = async () => {
    const { data, error } = await db.from("billing_customers").select("stripe_customer_id").eq("user_id", userId).maybeSingle();
    if (error) throw new Error("Couldn't read billing.");
    return (data?.stripe_customer_id as string | undefined) ?? null;
  };
  const existing = await read();
  if (existing) return existing;
  const { getBillingStripe } = await import("./stripe.server");
  const customer = await getBillingStripe().customers.create({ email, metadata: { user_id: userId } });
  // Two clicks at once can each create a customer; the first stored wins and
  // the other is never used.
  await db.from("billing_customers").upsert({ user_id: userId, stripe_customer_id: customer.id }, { onConflict: "user_id", ignoreDuplicates: true });
  const stored = await read();
  if (!stored) throw new Error("Couldn't save billing.");
  return stored;
}

export type BillingCheckoutResult =
  | { ok: true; url: string }
  | { ok: false; reason: "off" | "on_file" | "not_ready" | "unavailable" | "error" };

/** The member's language for Stripe's page and our sentence on it. */
async function noteTranslator(locale: BillingLocale): Promise<NoteT> {
  const { globalI18n } = await import("@/lib/i18n/i18n");
  const fixed = globalI18n.getFixedT(locale);
  return (key, text, v) => fixed(key, text, v) as string;
}

async function origin(): Promise<string> {
  const { getRequest } = await import("@tanstack/react-start/server");
  return new URL(getRequest().url).origin;
}

/** A Stripe promotion code by what the member typed, if it's live. Codes are
 *  made in the Stripe Dashboard ("first-time order only" where wanted). */
async function findPromotionCode(code: string): Promise<string | null> {
  const clean = code.trim();
  if (!clean) return null;
  const { getBillingStripe } = await import("./stripe.server");
  const found = await getBillingStripe().promotionCodes.list({ code: clean, active: true, limit: 1 });
  return found.data[0]?.id ?? null;
}

async function recordRow(userId: string, sub: SubscriptionLike) {
  const { billingPrices } = await import("./stripe.server");
  const parsed = subscriptionRow(sub, billingPrices());
  if (!parsed.ok) return;
  const r = parsed.row;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await (supabaseAdmin as any).rpc("billing_record_stripe_subscription", {
    p_user_id: userId, p_customer_id: r.customerId, p_subscription_id: r.subscriptionId, p_plan: r.plan, p_status: r.status,
    p_product_id: r.productId, p_current_period_end: r.currentPeriodEnd, p_cancel_at_period_end: r.cancelAtPeriodEnd,
    p_will_renew: r.willRenew, p_has_payment_method: r.hasPaymentMethod, p_trial_end: r.trialEnd,
  });
  if (error) throw new Error(`billing_record_stripe_subscription failed: ${error.message}`);
}

export type TrialResult =
  | { ok: true; status: "trialing"; trialEnd: string; plan: PaidPlan; promoApplied: boolean }
  | { ok: false; reason: "off" | "on_file" | "trial_used" | "unavailable" | "bad_promo" | "error" };

/**
 * Joining: a Stripe customer and a subscription right away, trialing, no
 * card. The trial's length comes from billing_trial_settings (billingTrials.ts,
 * trialEndFor); a trial that ends with no card pauses. One trial per account:
 * someone who has had a Flock subscription before starts a paid one instead
 * (startPaidCheckout). A promotion code applies to regular Flock and Kya's
 * Crew plans only, and starts with paid billing.
 */
export const startMembershipTrial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { choice?: string; promo?: string }) =>
    z.object({ choice: z.enum(CHECKOUT_CHOICES).default("monthly"), promo: z.string().max(60).optional() }).parse(d))
  .handler(async ({ data, context }): Promise<TrialResult> => {
    const ctx = context as Ctx;
    if (!(await allowed(ctx))) return { ok: false, reason: "off" };
    try {
      const rows = await stripeRows(ctx.userId);
      if (liveSubscription(rows)) return { ok: false, reason: "on_file" };
      if (rows.length > 0) return { ok: false, reason: "trial_used" };
      const tc = await trialContext(ctx.userId);
      const plan = trialPlan(data.choice, { foundingPriceOpen: foundingAvailable(tc.foundingOpen, tc.foundingTaken), rescue: !!tc.rescueMonths });
      if (!plan) return { ok: false, reason: "unavailable" };

      let promotionCodeId: string | null = null;
      if (data.promo && promoAllowedFor(plan)) {
        promotionCodeId = await findPromotionCode(data.promo);
        if (!promotionCodeId) return { ok: false, reason: "bad_promo" };
      }

      const { getBillingStripe, billingPriceId, StripeNotConfigured } = await import("./stripe.server");
      let price: string;
      try { price = billingPriceId(plan); } catch (err) { if (err instanceof StripeNotConfigured) return { ok: false, reason: "unavailable" }; throw err; }
      const customer = await customerFor(ctx.userId, ctx.claims?.email);
      const stripe = getBillingStripe();
      // The webhook may not have written a row yet: never a second subscription.
      const existing = await stripe.subscriptions.list({ customer, status: "all", limit: 10 });
      if (existing.data.some((s) => s.status !== "canceled" && s.status !== "incomplete_expired")) return { ok: false, reason: "on_file" };
      if (existing.data.length > 0) return { ok: false, reason: "trial_used" };

      // Counted from the start of the minute, so a double click sends the
      // same request and Stripe's idempotency returns the same subscription.
      const now = new Date(Math.floor(Date.now() / 60_000) * 60_000);
      const { trialEnd } = trialEndFor({ plan, settings: tc.settings, now, rescueMonths: tc.rescueMonths, coveredUntil: tc.coveredUntil });
      const params = trialSubscriptionParams({ customerId: customer, priceId: price, plan, userId: ctx.userId, trialEnd, promotionCodeId });
      const sub = await stripe.subscriptions.create(params, { idempotencyKey: `flock-trial-${ctx.userId}-${now.getTime()}${promotionCodeId ? `-${promotionCodeId}` : ""}` });
      await recordRow(ctx.userId, sub as unknown as SubscriptionLike);
      if (tc.rescueRedemptionId) {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await (supabaseAdmin as any).rpc("billing_link_rescue_trial", { p_redemption_id: tc.rescueRedemptionId, p_subscription_id: sub.id });
      }
      return { ok: true, status: "trialing", trialEnd: trialEnd.toISOString(), plan, promoApplied: !!promotionCodeId };
    } catch (err) {
      console.error("[billing] trial failed", err instanceof Error ? err.message : err);
      return { ok: false, reason: "error" };
    }
  });

/**
 * Adding a card to the member's subscription: a Stripe Checkout that only
 * saves the card (mode setup). The webhook puts it on the subscription and,
 * if the trial had ended and the membership paused, resumes it and charges
 * today. During the trial nothing is charged until it ends.
 */
export const startAddCardCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { locale?: string }) => z.object({ locale: z.enum(["en", "nl"]).default("en") }).parse(d))
  .handler(async ({ data, context }): Promise<BillingCheckoutResult> => {
    const ctx = context as Ctx;
    if (!(await allowed(ctx))) return { ok: false, reason: "off" };
    try {
      const rows = await stripeRows(ctx.userId);
      const live = liveSubscription(rows);
      if (!live) return { ok: false, reason: "not_ready" };
      const customer = await customerFor(ctx.userId, ctx.claims?.email);
      const { getBillingStripe } = await import("./stripe.server");
      const stripe = getBillingStripe();
      const base = await origin();
      const noteT = await noteTranslator(data.locale);
      const trialEnd = live.status === "trialing" && live.trial_end ? Math.floor(new Date(live.trial_end).getTime() / 1000) : null;
      const note = trialEnd ? checkoutNote(billingDay(new Date(trialEnd * 1000).toISOString(), data.locale), noteT) : undefined;
      const metadata = { kind: "flock_card", user_id: ctx.userId, subscription_id: live.external_ref };
      const session = await stripe.checkout.sessions.create({
        ...checkoutDesign(trialEnd, note, data.locale),
        mode: "setup",
        customer,
        client_reference_id: ctx.userId,
        payment_method_types: ["card"],
        setup_intent_data: { metadata },
        metadata,
        success_url: `${base}/flock/you/membership?billing=done`,
        cancel_url: `${base}/flock/you/membership`,
      });
      return session.url ? { ok: true, url: session.url } : { ok: false, reason: "error" };
    } catch (err) {
      console.error("[billing] card checkout failed", err instanceof Error ? err.message : err);
      return { ok: false, reason: "error" };
    }
  });

/**
 * Someone who has had a Flock subscription before (one trial per account)
 * joins again with a card, charged today. A founder whose price is still open
 * gets it; promotion codes are offered on every other plan.
 */
export const startPaidCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { choice: string; locale?: string }) => z.object({ choice: z.enum(CHECKOUT_CHOICES), locale: z.enum(["en", "nl"]).default("en") }).parse(d))
  .handler(async ({ data, context }): Promise<BillingCheckoutResult> => {
    const ctx = context as Ctx;
    if (!(await allowed(ctx))) return { ok: false, reason: "off" };
    try {
      if (liveSubscription(await stripeRows(ctx.userId))) return { ok: false, reason: "on_file" };
      const tc = await trialContext(ctx.userId);
      const plan = trialPlan(data.choice, { foundingPriceOpen: foundingAvailable(tc.foundingOpen, tc.foundingTaken), rescue: false });
      if (!plan) return { ok: false, reason: "unavailable" };
      const { getBillingStripe, billingPriceId, StripeNotConfigured } = await import("./stripe.server");
      let price: string;
      try { price = billingPriceId(plan); } catch (err) { if (err instanceof StripeNotConfigured) return { ok: false, reason: "unavailable" }; throw err; }
      const customer = await customerFor(ctx.userId, ctx.claims?.email);
      const stripe = getBillingStripe();
      // Only one open checkout per member, so two tabs can't start two memberships.
      const open = await stripe.checkout.sessions.list({ customer, status: "open", limit: 100 });
      await Promise.all(open.data.filter((s) => s.metadata?.kind === "flock_billing").map((s) => stripe.checkout.sessions.expire(s.id)));
      const metadata = { kind: "flock_billing", user_id: ctx.userId, plan };
      const base = await origin();
      const session = await stripe.checkout.sessions.create({
        ...checkoutDesign(null, undefined, data.locale),
        mode: "subscription",
        customer,
        client_reference_id: ctx.userId,
        line_items: [{ price, quantity: 1 }],
        payment_method_collection: "always",
        allow_promotion_codes: promotionCodesAllowed(plan),
        subscription_data: { metadata },
        metadata,
        success_url: `${base}/flock/you/membership?billing=done`,
        cancel_url: `${base}/flock/you/membership`,
      });
      return session.url ? { ok: true, url: session.url } : { ok: false, reason: "error" };
    } catch (err) {
      console.error("[billing] checkout failed", err instanceof Error ? err.message : err);
      return { ok: false, reason: "error" };
    }
  });

export type PromoResult = { ok: true } | { ok: false; reason: "off" | "not_ready" | "founding" | "bad_promo" | "error" };

/** A promotion code added later, on Membership, to a regular Flock or Kya's
 *  Crew subscription (never founding). With a trial running it applies once
 *  paid billing starts. Stripe enforces the code's own limits (first-time
 *  customers, redemptions, expiry). */
export const applyMembershipPromo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { code: string }) => z.object({ code: z.string().min(1).max(60) }).parse(d))
  .handler(async ({ data, context }): Promise<PromoResult> => {
    const ctx = context as Ctx;
    if (!(await allowed(ctx))) return { ok: false, reason: "off" };
    try {
      const live = liveSubscription(await stripeRows(ctx.userId));
      if (!live) return { ok: false, reason: "not_ready" };
      if (!promoAllowedFor(live.plan)) return { ok: false, reason: "founding" };
      const id = await findPromotionCode(data.code);
      if (!id) return { ok: false, reason: "bad_promo" };
      const { getBillingStripe } = await import("./stripe.server");
      try {
        await getBillingStripe().subscriptions.update(live.external_ref, { discounts: [{ promotion_code: id }] });
      } catch {
        return { ok: false, reason: "bad_promo" };
      }
      return { ok: true };
    } catch (err) {
      console.error("[billing] promo failed", err instanceof Error ? err.message : err);
      return { ok: false, reason: "error" };
    }
  });

export const openBillingPortal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { locale?: string }) => z.object({ locale: z.enum(["en", "nl"]).default("en") }).parse(d))
  .handler(async ({ data: input, context }): Promise<BillingCheckoutResult> => {
    const ctx = context as Ctx;
    if (!(await allowed(ctx))) return { ok: false, reason: "off" };
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data } = await (supabaseAdmin as any).from("billing_customers").select("stripe_customer_id").eq("user_id", ctx.userId).maybeSingle();
      if (!data?.stripe_customer_id) return { ok: false, reason: "unavailable" };
      const { getBillingStripe } = await import("./stripe.server");
      const portal = await getBillingStripe().billingPortal.sessions.create({
        customer: data.stripe_customer_id,
        locale: input.locale,
        return_url: `${await origin()}/flock/you/membership`,
      });
      return { ok: true, url: portal.url };
    } catch (err) {
      console.error("[billing] portal failed", err instanceof Error ? err.message : err);
      return { ok: false, reason: "error" };
    }
  });
