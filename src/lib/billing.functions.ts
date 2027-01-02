// Flock billing: the server functions behind joining and Membership
// (/flock/you/membership). Trial-first (Nov 30, 2026): joining starts a
// Stripe subscription at once, trialing with no card, and a trial that ends
// with no card pauses. Switched off: with BILLING_ENABLED unset every one of
// these returns "off" before reading anything. With it on (webBillingAccess.ts), the
// ones that show a price or start a membership also need flock_enabled(), so
// they stay "off" for everyone but admins until the Flock opens. Previews use
// Stripe's test mode.
//
// startMembershipTrial writes the member's row straight away from the
// subscription it just created (the same service-role function the webhook
// uses), so the member is in the Flock before the webhook arrives; the
// webhook then keeps the row in step with Stripe.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CHECKOUT_CHOICES, DUPLICATE_KIND, billingDay, checkoutDesign, checkoutNote, keepsFoundingPrice, liveSubscription, promotionCodesAllowed, subscriptionRow, type BillingLocale, type BillingState, type BillingSubscription, type NoteT, type PaidPlan, type SubscriptionLike } from "./billing";
import { foundingAvailable, promoAllowedFor, trialEndFor, trialPlan, trialSettingsFrom, type TrialSettings } from "./billingTrials";
import { webBillingFor } from "./webBillingAccess";
import type { JoinOfferResult, SavedBeta, StartTrialDeps, TrialResult } from "./billingStart";
import { GIFT_MONTHS, isGiftPlan } from "./gifts";

type Ctx = { supabase: any; userId: string; claims: { email?: string } };

/** Billing is on, and the caller may see the Flock (flock_enabled(): admins
 *  only today). */
async function allowed(context: Ctx): Promise<boolean> {
  if (!webBillingFor(process.env, context.userId)) return false;
  const { data, error } = await context.supabase.rpc("flock_enabled");
  return !error && data === true;
}

/** Billing is on, and it's their own membership or the Flock is open to them.
 *  For managing a membership, never for starting one: closing the Flock must not
 *  keep anyone from their card or from canceling. */
async function mayManage(context: Ctx): Promise<boolean> {
  if (!webBillingFor(process.env, context.userId)) return false;
  return (await stripeRows(context.userId)).some((r) => r.status !== "canceled") || allowed(context);
}

/** Removed from the Flock, or using a removed person's address (backlog 2.14):
 *  stopped before anything in Stripe is created or opened, and noted in the
 *  private history. */
export async function barred(userId: string, attempt: string): Promise<boolean> {
  const { flockDoor } = await import("./removalBilling.server");
  return (await flockDoor(userId, attempt)) !== null;
}

export async function stripeRows(userId: string) {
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

/** Apple or Google, when the account already pays through a store (backlog
 *  1.22): one membership per person, so the web never starts a second one. */
export async function storeChannel(userId: string): Promise<"apple" | "google" | null> {
  const { membershipRows } = await import("./storeBilling.functions");
  const { membershipChannel, webBlockedByStore } = await import("./storeBilling");
  return webBlockedByStore(membershipChannel(await membershipRows(userId)));
}

/** The trial settings and what applies to this account (rescue code, gift or comp still running, founding price). */
export async function trialContext(userId: string): Promise<{
  settings: TrialSettings;
  foundingOpen: boolean;
  foundingTaken: number;
  rescueRedemptionId: string | null;
  rescueMonths: number | null;
  rescuePending: boolean;
  returning: boolean;
  coveredUntil: string | null;
  beta: SavedBeta | null;
  betaUsed: boolean;
  giftMonths: number[];
}> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  const { membershipRows } = await import("./storeBilling.functions");
  const [cfg, ctx, pending, before, saved, gifts] = await Promise.all([
    db.rpc("billing_trial_config"),
    db.rpc("billing_trial_context", { p_user_id: userId }),
    db.from("rescue_redemptions").select("id").eq("user_id", userId).eq("status", "pending").limit(1),
    membershipRows(userId),
    db.rpc("billing_beta_context", { p_user_id: userId }),
    db.from("entitlements").select("gift_purchases(plan, redeemed_at)").eq("user_id", userId).eq("source", "gift").eq("status", "active").is("starts_at", null),
  ]);
  if (cfg.error || ctx.error || pending.error || saved.error || gifts.error) throw new Error("Couldn't read billing.");
  const c = (Array.isArray(cfg.data) ? cfg.data[0] : cfg.data) ?? {};
  const x = (Array.isArray(ctx.data) ? ctx.data[0] : ctx.data) ?? {};
  const b = Array.isArray(saved.data) ? saved.data[0] : saved.data;
  return {
    settings: trialSettingsFrom(c),
    foundingOpen: x.founding_price_open === true,
    foundingTaken: Number(x.founding_taken ?? 0),
    rescueRedemptionId: x.rescue_redemption_id ?? null,
    rescueMonths: x.rescue_months ?? null,
    rescuePending: (pending.data ?? []).length > 0,
    returning: before.length > 0,
    coveredUntil: x.covered_until ?? null,
    beta: b?.use_id && b.problem !== "already_used" ? { useId: b.use_id, months: b.months, problem: b.problem ?? null } : null,
    betaUsed: b?.problem === "already_used",
    giftMonths: waitingGiftMonths(gifts.data ?? []),
  };
}

/** The months of gifts with no dates yet, in the order they were redeemed. */
function waitingGiftMonths(rows: { gift_purchases: { plan: string; redeemed_at: string | null } | null }[]): number[] {
  return rows.flatMap((r) => (r.gift_purchases && isGiftPlan(r.gift_purchases.plan) ? [{ at: r.gift_purchases.redeemed_at ?? "", months: GIFT_MONTHS[r.gift_purchases.plan] }] : []))
    .sort((a, b) => a.at.localeCompare(b.at)).map((g) => g.months);
}

/** A gift or comp gives them the Flock now, so nothing is charged today. */
const covered = (tc: { coveredUntil: string | null }) => tc.coveredUntil !== null && new Date(tc.coveredUntil) > new Date();

/** A rescue code waiting for review, or approved with its free months not
 *  started: nothing is charged until they've had them. */
const rescueWait = (tc: { rescuePending: boolean; rescueRedemptionId: string | null }): "pending" | "approved" | null =>
  tc.rescuePending ? "pending" : tc.rescueRedemptionId ? "approved" : null;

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
    const [rows, tc, spot, store] = await Promise.all([stripeRows(userId), trialContext(userId), foundingSpot(userId), storeChannel(userId)]);

    // Prices come from Stripe, never hard-coded. A missing one is left out.
    const { getBillingStripe, billingPrices } = await import("./stripe.server");
    const stripe = getBillingStripe();
    const ids = billingPrices();
    const prices: Partial<Record<PaidPlan, number>> = {};
    await Promise.all(
      (Object.entries(ids) as [PaidPlan, string][]).map(async ([plan, id]) => {
        // Only founders see the founding price, so a failure there never stops
        // anyone else's page. A founder is told (foundingPriceMissing).
        const p = await stripe.prices.retrieve(id).catch((err: unknown) => {
          if (plan !== "founding") throw err;
          console.error("[billing] founding price couldn't be read", err instanceof Error ? err.message : err);
          return null;
        });
        if (p?.unit_amount != null) prices[plan] = p.unit_amount;
      }),
    );
    const live = liveSubscription(rows);
    // Founders, gift holders and adopters keep the screens they have.
    const webCards = process.env.JOIN_WEB_CARDS === "on" && !live && !store && !(await (await import("./checkoutPerson.server")).held(userId));
    const last4 = live?.has_payment_method ? await cardLast4(userId) : null;
    const foundingOpen = foundingAvailable(tc.foundingOpen, tc.foundingTaken);
    if (foundingOpen && !live && !ids.founding) console.error("[billing] a founder can't start: STRIPE_PRICE_FLOCK_FOUNDING isn't set in this deployment");
    const trialUsed = rows.length > 0;
    const usable = tc.beta && !tc.beta.problem && !tc.returning ? tc.beta : null;
    const preview = trialEndFor({ plan: foundingOpen ? "founding" : "monthly", settings: tc.settings, rescueMonths: tc.rescueMonths, returning: tc.returning, coveredUntil: tc.coveredUntil, betaMonths: usable?.months });
    return {
      enabled: true,
      foundingPriceOpen: foundingOpen,
      foundingSpot: spot,
      prices,
      trialEnd: trialUsed ? null : preview.trialEnd.toISOString(),
      trialUsed,
      storeChannel: store,
      coveredUntil: tc.coveredUntil,
      giftWaiting: !tc.returning && tc.giftMonths.length > 0,
      rescue: rescueWait(tc),
      rescueMonths: tc.rescueMonths,
      returning: tc.returning,
      beta: usable ? { months: usable.months } : tc.beta?.problem && !tc.returning ? { problem: tc.beta.problem } : tc.betaUsed ? { used: true } : null,
      ...(webCards ? { webCards } : {}),
      subscription: live
        ? { plan: live.plan, status: live.status, current_period_end: live.current_period_end, trial_end: live.trial_end, starts_at: live.starts_at, will_renew: live.will_renew, has_payment_method: live.has_payment_method, card_last4: last4 }
        : null,
    };
  });

/** The member's Stripe customer, created once and kept in billing_customers. */
export async function customerFor(userId: string, email: string | undefined): Promise<string> {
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
  | { ok: false; reason: "off" | "removed" | "covered" | "rescue" | "on_file" | "not_ready" | "unavailable" | "store_member" | "error" };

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

export async function recordRow(userId: string, sub: SubscriptionLike) {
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

export type { TrialResult } from "./billingStart";

/**
 * Joining: a Stripe customer and a subscription right away, trialing, no
 * card. The trial's length comes from billing_trial_settings (billingTrials.ts,
 * trialEndFor); a trial that ends with no card pauses. One trial per account:
 * someone who has had a Flock subscription before starts a paid one instead
 * (startPaidCheckout). A promotion code applies to regular Flock and Kya's
 * Crew plans only, and starts with paid billing. The logic is
 * runMembershipTrial (billingStart.ts), pinned by npm run test:billing; this
 * wires the real Stripe and database calls. Nothing starts until the member
 * has read the confirmation (getJoinOffer) and said yes.
 */
async function startDeps(ctx: Ctx): Promise<StartTrialDeps> {
  const { billingPrices, getBillingStripe } = await import("./stripe.server");
  const priceIds = billingPrices();
  return {
    allowed: () => allowed(ctx),
    barred: () => barred(ctx.userId, "trial"),
    storeMember: async () => (await storeChannel(ctx.userId)) !== null,
    stripeRows: () => stripeRows(ctx.userId),
    trialContext: () => trialContext(ctx.userId),
    findPromotionCode,
    priceId: (plan) => priceIds[plan] ?? null,
    priceCents: async (id) => (await getBillingStripe().prices.retrieve(id)).unit_amount,
    customerFor: () => customerFor(ctx.userId, ctx.claims?.email),
    customerSubscriptions: async (customer) => (await getBillingStripe().subscriptions.list({ customer, status: "all", limit: 10 })).data,
    cancelSubscription: async (id) => { await recordRow(ctx.userId, (await getBillingStripe().subscriptions.cancel(id)) as unknown as SubscriptionLike); },
    dropDuplicate: async (id) => {
      const stripe = getBillingStripe();
      await stripe.subscriptions.update(id, { metadata: { kind: DUPLICATE_KIND } });
      await recordRow(ctx.userId, (await stripe.subscriptions.cancel(id)) as unknown as SubscriptionLike);
    },
    createSubscription: async (params, idempotencyKey) => (await getBillingStripe().subscriptions.create(params, { idempotencyKey })) as unknown as SubscriptionLike,
    recordRow: (sub) => recordRow(ctx.userId, sub),
    linkRescue: async (redemptionId, subscriptionId) => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await (supabaseAdmin as any).rpc("billing_link_rescue_trial", { p_redemption_id: redemptionId, p_subscription_id: subscriptionId });
    },
    holdBeta: async (useId) => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data, error } = await (supabaseAdmin as any).rpc("billing_beta_hold", { p_use_id: useId });
      if (error) throw new Error(`billing_beta_hold failed: ${error.message}`);
      return data === true;
    },
    releaseBeta: async (useId) => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await (supabaseAdmin as any).rpc("billing_beta_release", { p_use_id: useId });
      if (error) console.error("[billing] a beta code's spot wasn't given back; it is in an hour", error.message);
    },
    now: () => new Date(),
  };
}

const joinChoice = { choice: z.enum(CHECKOUT_CHOICES).default("monthly"), promo: z.string().max(60).optional() };

/** What the confirmation says before anyone joins. Starts nothing. */
export const getJoinOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { choice?: string; promo?: string }) => z.object(joinChoice).parse(d))
  .handler(async ({ data, context }): Promise<JoinOfferResult> => {
    const { joinOffer } = await import("./billingStart");
    return joinOffer(await startDeps(context as Ctx), data);
  });

export const startMembershipTrial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { choice?: string; promo?: string; shown?: { plan: string; trialEnd: string } }) =>
    z.object({ ...joinChoice, shown: z.object({ plan: z.enum(["founding", ...CHECKOUT_CHOICES]), trialEnd: z.string().max(40) }).optional() }).parse(d))
  .handler(async ({ data, context }): Promise<TrialResult> => {
    const ctx = context as Ctx;
    const { runMembershipTrial } = await import("./billingStart");
    const r = await runMembershipTrial(await startDeps(ctx), { userId: ctx.userId, ...data });
    // A gift they redeemed first goes after this trial: the website charge moves
    // past it now, not at the next 15-minute run.
    if (r.ok) await (await import("./freeTime.server")).settleFreeTimeQuietly(ctx.userId);
    return r;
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
    try {
      if (!(await mayManage(ctx))) return { ok: false, reason: "off" };
      if (await barred(ctx.userId, "add_card")) return { ok: false, reason: "removed" };
      if (await storeChannel(ctx.userId)) return { ok: false, reason: "store_member" };
      const rows = await stripeRows(ctx.userId);
      const live = liveSubscription(rows);
      if (!live) return { ok: false, reason: "not_ready" };
      if (live.status === "paused") {
        const tc = await trialContext(ctx.userId);
        if (covered(tc)) return { ok: false, reason: "covered" };
        if (rescueWait(tc)) return { ok: false, reason: "rescue" };
      }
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
      if (await barred(ctx.userId, "checkout")) return { ok: false, reason: "removed" };
      if (await storeChannel(ctx.userId)) return { ok: false, reason: "store_member" };
      if (liveSubscription(await stripeRows(ctx.userId))) return { ok: false, reason: "on_file" };
      const tc = await trialContext(ctx.userId);
      if (covered(tc)) return { ok: false, reason: "covered" };
      if (rescueWait(tc)) return { ok: false, reason: "rescue" };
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

export type PromoResult = { ok: true } | { ok: false; reason: "off" | "removed" | "not_ready" | "founding" | "bad_promo" | "error" };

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
      if (await barred(ctx.userId, "promo")) return { ok: false, reason: "removed" };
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
    try {
      if (!(await mayManage(ctx))) return { ok: false, reason: "off" };
      // The portal can restart a canceled membership.
      if (await barred(ctx.userId, "checkout")) return { ok: false, reason: "removed" };
      // Stripe's general page switches plans, and a founder who switched could
      // never get the founding price back themselves. Your account has
      // everything else they need, and never offers a switch.
      if (keepsFoundingPrice(await stripeRows(ctx.userId))) {
        const { ACCOUNT_PATH } = await import("./yourAccount");
        return { ok: true, url: `${await origin()}${ACCOUNT_PATH}` };
      }
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data } = await (supabaseAdmin as any).from("billing_customers").select("stripe_customer_id").eq("user_id", ctx.userId).maybeSingle();
      if (!data?.stripe_customer_id) return { ok: false, reason: "unavailable" };
      const { getBillingStripe } = await import("./stripe.server");
      const stripe = getBillingStripe();
      // A trial with no card: see trialPortal.
      const noCard = (await stripeRows(ctx.userId)).some((r) => r.status === "trialing" && !r.has_payment_method);
      const portal = await stripe.billingPortal.sessions.create({
        ...(noCard ? { configuration: await (await import("./founderPortal")).trialPortal(stripe.billingPortal.configurations) } : {}),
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
