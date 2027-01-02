/**
 * Flock billing (backlog 1.14): the switch, the webhook's signature check
 * (Stripe's own library, a throwaway secret), plan and status mapping, the
 * trial-first rules (Nov 30, 2026: no-card trials, rolling and fixed ends,
 * pause and resume, founding cap, promo codes, rescue trials, reminders), the
 * card step's states, and the webhook handler run on
 * fixture events with a fake Stripe and database: idempotency, event order,
 * accounts, and what it ignores. Kya's Crew (backlog 1.15): its plans, 25%
 * giving and no trial.
 *
 *   npm run test:billing
 *
 * Nothing here talks to Stripe or a database. The database side is pinned by
 * supabase/checks/billing_checks.sql.
 *
 * Plain asserts, since the repo carries no test runner. Exits non-zero on failure.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Stripe from "stripe";
import {
  BILLING_CHOICES, billingEnabled, cardStep, foundingPriceMissing, CHECKOUT_CHOICES, checkoutPlan, discountsToRemove, entitlementStatus, givingRate, isCrewPlan,
  liveSubscription, planForPrice, promotionCodesAllowed, subscriptionRow,
  type BillingPrices, type BillingState, type SubscriptionLike, type SubscriptionRow,
  billingDay,
  billingScreen,
  checkoutDesign,
  monthsFree,
  yearlyPerMonthCents,
  yearlySavingCents,
} from "@/lib/billing";
import { stripeDashboardUrl, stripeKeysMatch, stripeMode, WEB_BILLING_ONE_ACCOUNT, webBillingAccount, webBillingEnabled, webBillingFor } from "@/lib/webBillingAccess";
import { releaseEvents } from "@/lib/releaseEvents.server";
import { applyFreeTime, giftCover, giftsEnd, type ChargeMove, type FreeTimeDeps, type GiftMove, type Hold, type BetaMove, type RescueMove } from "@/lib/freeTime";
import { cardAdded, handleBillingEvent, subscriptionIdOf, type BillingDeps, type BillingEventLike } from "@/lib/billingWebhook";
import {
  addMonths, cardPrompt, DEFAULT_TRIAL_SETTINGS, foundingAvailable, FOUNDING_CAP, grantsAccess, inSeason, promoAllowedFor, reminderDue,
  STRIPE_MAX_TRIAL_MS, trialEndFor, trialPlan, trialSubscriptionParams, type TrialSettings,
} from "@/lib/billingTrials";
import { runTrialReminders, type EndingTrial } from "@/lib/billingReminders";
import { moveNextCharge, noticeOps, resumeAndCharge, readWithSwitch, reportUnreadSwitch } from "@/lib/billingStripeOps";
import { lowerPrice, noticeSkip, noticeTiming, runChargeNotices, type ChargePreview, type FreshSubscription, type NoticeDeps, type UpcomingCharge } from "@/lib/billingNotices";
import { trialOfferFor } from "@/lib/joinSettings";
import { joinOffer, runMembershipTrial, type StartTrialDeps, type TrialContext } from "@/lib/billingStart";
import type { RefundAlert, RefundedCharge } from "@/lib/billingRefunds";
import { paidForPeriod } from "@/lib/billingRefunds";
import { buildHostlessEventsEmail, buildFoundingFailureEmail, buildRefundKeptEmail, buildLateMembershipEmail, buildTrialReminderEmail, buildChargeNoticeEmail, buildNoticeAlertEmail, chargeNoticeCopy, foundingAlertTo, trialReminderCopy } from "@/lib/billingEmails";

let passed = 0;
async function check(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (e) {
    console.log(`  FAIL ${name}\n       ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
    process.exitCode = 1;
  }
}

const PRICES: BillingPrices = { founding: "price_founding", monthly: "price_monthly", annual: "price_yearly" };
const NOW = new Date("2027-03-01T15:00:00Z");
const SEASON_END = "2027-04-01T04:00:00Z"; // midnight Eastern
const unix = (iso: string) => Math.floor(new Date(iso).getTime() / 1000);

function sub(over: Partial<SubscriptionLike> & { price?: string; periodEnd?: string } = {}): SubscriptionLike {
  const { price = "price_monthly", periodEnd = "2027-05-01T04:00:00Z", ...rest } = over;
  return {
    id: "sub_1",
    status: "trialing",
    customer: "cus_1",
    cancel_at_period_end: false,
    cancel_at: null,
    trial_end: unix(SEASON_END),
    ended_at: null,
    canceled_at: null,
    metadata: { kind: "flock_billing", user_id: "user_1" },
    items: { data: [{ current_period_end: unix(periodEnd), price: { id: price, product: "prod_flock" } }] },
    ...rest,
  };
}

// ── The switch ──────────────────────────────────────────────────────────────
await check("billing is off unless BILLING_ENABLED is exactly \"true\"", () => {
  assert.equal(billingEnabled(undefined), false);
  assert.equal(billingEnabled(""), false);
  assert.equal(billingEnabled("1"), false);
  assert.equal(billingEnabled("TRUE"), false);
  assert.equal(billingEnabled("on"), false);
  assert.equal(billingEnabled("true"), true);
});
const ONE = "0f0f0f0f-1111-4222-8333-444444444444";
const OTHER = "0f0f0f0f-1111-4222-8333-555555555555";
const live = (o: Record<string, string | undefined> = {}) => ({ BILLING_ENABLED: "true", VERCEL_ENV: "production", STRIPE_SECRET_KEY: "sk_live_x", ...o });
/** Every way the old one-account setting could be left in Vercel. */
const LEFTOVER = [undefined, "", "brittany", ONE, OTHER, ` ${ONE.toUpperCase()} `, `${ONE},${OTHER}`];
await check("on the live site, web billing is on for everyone signed in", () => {
  assert.equal(WEB_BILLING_ONE_ACCOUNT, false, "opened to everyone by Brittany, Jan 1, 2027");
  assert.equal(webBillingEnabled(live()), true);
  assert.equal(webBillingEnabled(live({ STRIPE_SECRET_KEY: "rk_live_x" })), true);
  for (const who of [ONE, OTHER]) assert.equal(webBillingFor(live(), who), true, who);
  for (const who of ["", null, undefined]) assert.equal(webBillingFor(live(), who), false, String(who));
});
await check("WEB_BILLING_ACCOUNT_ID does nothing: set, missing or wrong, every answer is the same", () => {
  for (const env of [live(), live({ BILLING_ENABLED: undefined }), live({ STRIPE_SECRET_KEY: "sk_test_x" }), { BILLING_ENABLED: "true", VERCEL_ENV: "preview" }, { BILLING_ENABLED: "true" }, {}]) {
    for (const WEB_BILLING_ACCOUNT_ID of LEFTOVER) {
      const set = { ...env, WEB_BILLING_ACCOUNT_ID };
      assert.equal(webBillingEnabled(set), webBillingEnabled(env), JSON.stringify(set));
      for (const who of [ONE, OTHER, null]) assert.equal(webBillingFor(set, who), webBillingFor(env, who), JSON.stringify(set));
      // null is "everyone" to the free-time job.
      assert.equal(webBillingAccount(set), null, JSON.stringify(set));
    }
  }
});
await check("on the live site, it's off for everyone without BILLING_ENABLED and a live key", () => {
  for (const o of [
    { BILLING_ENABLED: undefined }, { BILLING_ENABLED: "false" },
    { STRIPE_SECRET_KEY: undefined }, { STRIPE_SECRET_KEY: "sk_test_x" }, { STRIPE_SECRET_KEY: "pk" },
  ]) {
    assert.equal(webBillingEnabled(live(o)), false, JSON.stringify(o));
    for (const who of [ONE, OTHER]) assert.equal(webBillingFor(live(o), who), false, JSON.stringify(o));
  }
});
await check("previews and local runs: on with the switch, for everyone", () => {
  for (const env of [{ BILLING_ENABLED: "true", VERCEL_ENV: "preview" }, { BILLING_ENABLED: "true" }]) {
    assert.equal(webBillingEnabled(env), true);
    assert.equal(webBillingFor(env, OTHER), true);
    assert.equal(webBillingFor(env, null), false);
  }
  assert.equal(webBillingEnabled({ VERCEL_ENV: "preview" }), false);
});
/** Runs with these settings, then puts the old ones back. */
async function withEnv(env: Record<string, string | undefined>, fn: () => unknown) {
  const before = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
  const set = (e: Record<string, string | undefined>) => { for (const [k, v] of Object.entries(e)) if (v === undefined) delete process.env[k]; else process.env[k] = v; };
  set(env);
  try { await fn(); } finally { set(before); }
}
await check("a live key works on the live site only, and a test key anywhere", async () => {
  // A fresh copy each time: getStripe() keeps its first client.
  for (const [VERCEL_ENV, key, ok] of [
    ["production", "sk_live_x", true], ["production", "rk_live_x", true], ["production", "sk_test_x", true],
    ["preview", "sk_test_x", true], [undefined, "sk_test_x", true],
    ["preview", "sk_live_x", false], [undefined, "sk_live_x", false], ["development", "rk_live_x", false],
    ["production", undefined, false], ["production", "whsec_x", false],
  ] as const) {
    await withEnv({ VERCEL_ENV, STRIPE_SECRET_KEY: key }, async () => {
      const { getBillingStripe } = await import("@/lib/stripe.server");
      if (ok) assert.ok(getBillingStripe(), `${VERCEL_ENV} ${key}`);
      else assert.throws(() => getBillingStripe(), /Stripe is not configured/, `${VERCEL_ENV} ${key}`);
    });
  }
});
await check("checkout needs both keys from the same Stripe", () => {
  assert.equal(stripeKeysMatch("pk_live_a", "sk_live_a"), true);
  assert.equal(stripeKeysMatch("pk_test_a", "rk_test_a"), true);
  for (const [pub, secret] of [["pk_test_a", "sk_live_a"], ["pk_live_a", "sk_test_a"], ["sk_live_a", "sk_live_a"], ["", "sk_live_a"], [undefined, undefined], ["pk_live_a", ""]]) assert.equal(stripeKeysMatch(pub, secret), false, `${pub} ${secret}`);
});
await check("links to Stripe open the same Stripe as the key: live or test", async () => {
  assert.equal(stripeDashboardUrl("subscriptions/sub_1", "live"), "https://dashboard.stripe.com/subscriptions/sub_1");
  assert.equal(stripeDashboardUrl("subscriptions/sub_1", "test"), "https://dashboard.stripe.com/test/subscriptions/sub_1");
  assert.deepEqual(["sk_live_a", "rk_test_a", "pk_live_a", "whsec_a", "", undefined].map(stripeMode), ["live", "test", "live", null, null, null]);
  for (const [key, want, not] of [["sk_live_x", /dashboard\.stripe\.com\/invoices\/in_a/, /\/test\//], ["sk_test_x", /dashboard\.stripe\.com\/test\/invoices\/in_a/, /stripe\.com\/invoices/]] as const) {
    await withEnv({ STRIPE_SECRET_KEY: key }, () => {
      const mail = buildFoundingFailureEmail({ invoiceId: "in_a", subscriptionId: "sub_a", memberEmail: null });
      assert.match(mail.text, want); assert.doesNotMatch(mail.text, not);
      assert.match(mail.html, want); assert.doesNotMatch(mail.html, not);
    });
  }
  for (const f of ["src/lib/billingEmails.ts", "src/lib/flockStandingEmails.ts", "src/routes/_authenticated/admin.members.tsx"]) {
    assert.doesNotMatch(readFileSync(f, "utf8"), /dashboard\.stripe\.com/, `${f} uses stripeDashboardUrl`);
  }
});
await check("every way into web billing asks whether it's on for that person", () => {
  const src = (f: string) => readFileSync(f, "utf8");
  const has = (f: string, re: RegExp, n = 1) => assert.equal(src(f).match(new RegExp(re.source, "g"))?.length, n, `${f}: ${re}`);
  has("src/lib/billing.functions.ts", /if \(!webBillingFor\(process\.env, context\.userId\)\) return false;/, 2);
  has("src/lib/checkoutPerson.server.ts", /webBillingFor\(process\.env, p\.userId\) \? p : "off"/);
  has("src/lib/checkout.functions.ts", /if \(!webBillingFor\(process\.env, ctx\.userId\)\) return \{ ok: false, reason: "off" \}/);
  has("src/lib/checkout.functions.ts", /webBillingFor\(process\.env, \(await openPass\(data\.code\)\)\?\.userId\)/);
  has("src/lib/freeTime.server.ts", /person \? webBillingFor\(process\.env, person\) : webBillingEnabled\(process\.env\)/);
  has("src/lib/freeTime.server.ts", /person \?\? webBillingAccount\(process\.env\)/);
  has("src/lib/billingNotices.server.ts", /\.filter\(\(c\) => webBillingFor\(process\.env, c\.user_id\)\)/);
  has("src/routes/api/public/hooks/trial-reminders.ts", /\.filter\(\(t\) => webBillingFor\(process\.env, t\.user_id\)\)/);
  has("src/lib/billingWebhook.server.ts", /if \(data && !webBillingFor\(process\.env, data\.user_id\)\)/);
  has("src/routes/api/public/stripe/billing.ts", /if \(!webBillingEnabled\(process\.env\)\)/);
  // Never the bare switch.
  for (const f of ["src/lib/billing.functions.ts", "src/lib/checkout.functions.ts", "src/routes/api/public/stripe/billing.ts", "src/routes/api/public/hooks/trial-reminders.ts"]) {
    assert.doesNotMatch(src(f), /BILLING_ENABLED\)/, `${f} must not read the bare switch`);
  }
  // Membership's server function answers "off" before it can reach Stripe.
  const fns = readFileSync("src/lib/billing.functions.ts", "utf8");
  const state = fns.slice(fns.indexOf("export const getBillingState"));
  assert.ok(state.indexOf("return { enabled: false }") < state.indexOf("getBillingStripe"));
});

// ── Webhook signature, with the billing secret ──────────────────────────────
const stripe = new Stripe("sk_test_not_a_real_key");
const SECRET = "whsec_billing_test_only";
const payload = JSON.stringify({ id: "evt_1", object: "event", type: "customer.subscription.updated", data: { object: { id: "sub_1" } } });
const header = stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET });
await check("a correctly signed billing event verifies", async () => {
  const ev = await stripe.webhooks.constructEventAsync(payload, header, SECRET);
  assert.equal(ev.type, "customer.subscription.updated");
});
await check("the gift webhook's secret doesn't open the billing webhook", async () => {
  await assert.rejects(stripe.webhooks.constructEventAsync(payload, header, "whsec_test_only_not_a_real_secret"));
});
await check("a tampered or replayed billing event is rejected", async () => {
  await assert.rejects(stripe.webhooks.constructEventAsync(payload.replace("sub_1", "sub_2"), header, SECRET));
  const old = stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET, timestamp: Math.floor(Date.now() / 1000) - 3600 });
  await assert.rejects(stripe.webhooks.constructEventAsync(payload, old, SECRET));
});

// ── Route: off means 503, before anything is read ──────────────────────────
await check("the route returns 503 while billing is off or the secret is missing, then checks the signature", () => {
  const src = readFileSync("src/routes/api/public/stripe/billing.ts", "utf8");
  const off = src.indexOf("webBillingEnabled(process.env)");
  const secret = src.indexOf("STRIPE_BILLING_WEBHOOK_SECRET;");
  const sig = src.indexOf("constructEventAsync");
  assert.ok(off > 0 && secret > off && sig > secret, "switch, then secret, then signature");
  assert.match(src.slice(off, secret + 200), /503/);
  assert.doesNotMatch(src, /STRIPE_WEBHOOK_SECRET\b/, "never the gift webhook's secret");
});
await check("billing only ever uses its own guarded Stripe client", () => {
  for (const f of ["src/lib/billing.functions.ts", "src/lib/billingWebhook.server.ts", "src/routes/api/public/stripe/billing.ts"]) {
    const s = readFileSync(f, "utf8");
    assert.doesNotMatch(s, /\bgetStripe\(\)/, `${f} must use getBillingStripe()`);
  }
});

// ── Mapping ────────────────────────────────────────────────────────────────
await check("a paid row's plan comes from its price", () => {
  assert.equal(planForPrice("price_founding", PRICES), "founding");
  assert.equal(planForPrice("price_monthly", PRICES), "monthly");
  assert.equal(planForPrice("price_yearly", PRICES), "annual");
  assert.equal(planForPrice("price_gift_year", PRICES), null);
  assert.equal(planForPrice(undefined, PRICES), null);
  assert.equal(planForPrice("price_monthly", {}), null, "an unset price matches nothing");
});
await check("Stripe statuses map to ours; incomplete gets no row", () => {
  assert.equal(entitlementStatus("trialing"), "trialing");
  assert.equal(entitlementStatus("active"), "active");
  assert.equal(entitlementStatus("past_due"), "past_due");
  assert.equal(entitlementStatus("unpaid"), "unpaid", "unpaid: no access (trial-first billing)");
  assert.equal(entitlementStatus("canceled"), "canceled");
  assert.equal(entitlementStatus("incomplete_expired"), "canceled");
  assert.equal(entitlementStatus("paused"), "paused", "paused: no access, but not canceled (a founding price survives)");
  assert.equal(entitlementStatus("incomplete"), null);
});
await check("a trial with no card: trialing until the trial's end, no card on file", () => {
  const r = subscriptionRow(sub(), PRICES, NOW);
  assert.ok(r.ok);
  assert.deepEqual(r.row, {
    customerId: "cus_1", subscriptionId: "sub_1", plan: "monthly", status: "trialing", productId: "prod_flock",
    currentPeriodEnd: new Date(SEASON_END).toISOString(), cancelAtPeriodEnd: false, willRenew: true,
    hasPaymentMethod: false, trialEnd: new Date(SEASON_END).toISOString(),
  });
  const withCard = subscriptionRow(sub({ default_payment_method: "pm_1" }), PRICES, NOW);
  assert.ok(withCard.ok && withCard.row.hasPaymentMethod, "a card on the subscription is recorded");
});
await check("paused (trial ended with no card): no renewal, access ends at the trial's end", () => {
  const r = subscriptionRow(sub({ status: "paused" }), PRICES, NOW);
  assert.ok(r.ok);
  assert.equal(r.row.status, "paused");
  assert.equal(r.row.willRenew, false);
  assert.equal(r.row.currentPeriodEnd, new Date(SEASON_END).toISOString());
  const u = subscriptionRow(sub({ status: "unpaid", trial_end: null }), PRICES, NOW);
  assert.ok(u.ok && u.row.status === "unpaid" && !u.row.willRenew);
});
await check("active: access to the end of the paid period (read from the item)", () => {
  const r = subscriptionRow(sub({ status: "active", trial_end: null, price: "price_yearly", periodEnd: "2028-04-01T04:00:00Z" }), PRICES, NOW);
  assert.ok(r.ok);
  assert.equal(r.row.plan, "annual");
  assert.equal(r.row.currentPeriodEnd, "2028-04-01T04:00:00.000Z");
});
await check("auto-renew off: still active, won't renew", () => {
  const r = subscriptionRow(sub({ status: "active", cancel_at_period_end: true }), PRICES, NOW);
  assert.ok(r.ok);
  assert.equal(r.row.status, "active");
  assert.equal(r.row.cancelAtPeriodEnd, true);
  assert.equal(r.row.willRenew, false);
  const r2 = subscriptionRow(sub({ status: "active", cancel_at: unix("2027-06-01T00:00:00Z") }), PRICES, NOW);
  assert.ok(r2.ok && r2.row.willRenew === false, "a scheduled cancel won't renew either");
});
await check("ended: canceled, access stops when it ended", () => {
  const r = subscriptionRow(sub({ status: "canceled", ended_at: unix("2027-03-01T12:00:00Z") }), PRICES, NOW);
  assert.ok(r.ok);
  assert.equal(r.row.status, "canceled");
  assert.equal(r.row.currentPeriodEnd, "2027-03-01T12:00:00.000Z");
  assert.equal(r.row.willRenew, false);
  const r2 = subscriptionRow(sub({ status: "canceled" }), PRICES, NOW);
  assert.ok(r2.ok && r2.row.currentPeriodEnd === NOW.toISOString(), "no end recorded: now");
});
await check("a subscription that isn't a single Flock price is refused", () => {
  assert.equal(subscriptionRow(sub({ price: "price_other" }), PRICES, NOW).ok, false);
  assert.equal(subscriptionRow(sub({ status: "incomplete" }), PRICES, NOW).ok, false);
  const two = sub();
  two.items.data.push({ current_period_end: 1, price: { id: "price_monthly", product: "prod_flock" } });
  assert.equal(subscriptionRow(two, PRICES, NOW).ok, false);
  assert.equal(subscriptionRow({ ...sub(), items: { data: [] } }, PRICES, NOW).ok, false);
});

// ── Price ──────────────────────────────────────────────────────────────────
await check("a founder with the price still open gets founding; no yearly founding option", () => {
  assert.equal(checkoutPlan("monthly", true), "founding");
  assert.equal(checkoutPlan("annual", true), "founding");
  assert.equal(checkoutPlan("monthly", false), "monthly");
  assert.equal(checkoutPlan("annual", false), "annual");
});
await check("a live subscription blocks a second checkout; an ended one doesn't", () => {
  const row = (status: string, end: string | null) => ({ status, current_period_end: end });
  assert.equal(liveSubscription([row("canceled", "2027-02-01T00:00:00Z")], NOW), null);
  assert.equal(liveSubscription([row("past_due", "2027-02-01T00:00:00Z")], NOW), null);
  assert.ok(liveSubscription([row("past_due", "2027-03-10T00:00:00Z")], NOW));
  assert.ok(liveSubscription([row("trialing", SEASON_END)], NOW));
  assert.ok(liveSubscription([row("canceled", null), row("active", null)], NOW));
});

// ── The card step ──────────────────────────────────────────────────────────
const TRIAL_END = "2027-09-01T15:00:00.000Z";
const on = (over: Partial<Extract<BillingState, { enabled: true }>> = {}): BillingState => ({
  enabled: true, foundingPriceOpen: false, foundingSpot: null, prices: { monthly: 3000, annual: 30000, founding: 1500 }, trialEnd: TRIAL_END, trialUsed: false, subscription: null, ...over,
});
const subState = (over: Partial<NonNullable<Extract<BillingState, { enabled: true }>["subscription"]>> = {}) => ({
  plan: "monthly" as const, status: "trialing" as const, current_period_end: TRIAL_END, trial_end: TRIAL_END, starts_at: "2027-03-01T15:00:00Z",
  will_renew: true, has_payment_method: false, card_last4: null, ...over,
});
await check("billing off, still loading, or the native app: hidden (Membership looks as before)", () => {
  assert.deepEqual(cardStep({ enabled: false }, false), { kind: "hidden" });
  assert.deepEqual(cardStep(undefined, false), { kind: "hidden" });
  assert.deepEqual(cardStep(on(), true), { kind: "hidden" });
});
await check("no subscription: start the free trial; someone who had one before starts paid", () => {
  assert.deepEqual(cardStep(on(), false), { kind: "start", founding: false, trialUsed: false, trialEnd: TRIAL_END });
  const f = cardStep(on({ foundingPriceOpen: true }), false);
  assert.ok(f.kind === "start" && f.founding);
  const used = cardStep(on({ trialUsed: true, trialEnd: null }), false);
  assert.ok(used.kind === "start" && used.trialUsed);
});
await check("a founder whose price is missing gets the message, not a blank price; nobody else does", () => {
  const founder = cardStep(on({ foundingPriceOpen: true }), false);
  assert.equal(foundingPriceMissing(founder, { monthly: 3000, annual: 30000 }), true);
  assert.equal(foundingPriceMissing(founder, { monthly: 3000, annual: 30000, founding: 1500 }), false);
  assert.equal(foundingPriceMissing(cardStep(on({ foundingPriceOpen: true, trialUsed: true, trialEnd: null }), false), {}), true, "paying today, too");
  assert.equal(foundingPriceMissing(cardStep(on(), false), { monthly: 3000, annual: 30000 }), false);
  assert.equal(foundingPriceMissing(cardStep(on({ foundingPriceOpen: true, subscription: subState({ plan: "founding" }) }), false), {}), false, "already a member");
});
await check("a subscription: the trial's end while trialing, card or not", () => {
  const t = cardStep(on({ subscription: subState() }), false);
  assert.deepEqual(t, { kind: "on_file", plan: "monthly", status: "trialing", firstChargeOn: TRIAL_END, willRenew: true, hasCard: false });
  const a = cardStep(on({ subscription: subState({ plan: "annual", status: "active", trial_end: null, current_period_end: "2028-04-01T04:00:00Z", will_renew: false, has_payment_method: true }) }), false);
  assert.ok(a.kind === "on_file" && a.firstChargeOn === "2028-04-01T04:00:00Z" && a.willRenew === false && a.hasCard);
});

// ── The handler, on fixtures ───────────────────────────────────────────────
function fakeDeps(subs: Record<string, SubscriptionLike>, customers: Record<string, string> = { cus_1: "user_1" }) {
  const events = new Map<string, { done: boolean; outcome?: string }>();
  const rows: { userId: string; row: SubscriptionRow }[] = [];
  const cleared: string[] = [];
  const cards: { id: string; pm: string }[] = [];
  const resumed: string[] = [];
  const alerts: { invoiceId: string; userId: string; subscriptionId: string }[] = [];
  let retrieved = 0;
  const deps: BillingDeps = {
    prices: PRICES,
    retrieveSubscription: async (id) => {
      retrieved++;
      const s = subs[id];
      if (!s) throw new Error(`no such subscription ${id}`);
      return s;
    },
    userForCustomer: async (c) => customers[c] ?? null,
    record: async (userId, row) => {
      const i = rows.findIndex((r) => r.row.subscriptionId === row.subscriptionId);
      if (i >= 0) rows[i] = { userId, row }; else rows.push({ userId, row });
    },
    removeDiscounts: async (id) => { cleared.push(id); },
    claimEvent: async (id) => {
      const e = events.get(id);
      if (!e) { events.set(id, { done: false }); return true; }
      return !e.done;
    },
    finishEvent: async (id, outcome) => { events.set(id, { done: true, outcome }); },
    setupPaymentMethod: async () => "pm_1",
    liveSubscriptions: async (c) => Object.values(subs).filter((s) => (typeof s.customer === "string" ? s.customer : s.customer.id) === c && s.status !== "canceled"),
    setCard: async (_c, id, pm) => { cards.push({ id, pm }); subs[id] = { ...subs[id], default_payment_method: pm }; },
    resume: async (id) => { resumed.push(id); subs[id] = { ...subs[id], status: "active", trial_end: null }; return subs[id]; },
    alertFoundingFailure: async (input) => { alerts.push(input); },
    readRefundedCharge: async (id) => { throw new Error(`no such charge ${id}`); },
    latestPeriodInvoice: async () => null,
    cancelNow: async (id) => { throw new Error(`unexpected cancel ${id}`); },
    alertRefund: async () => { throw new Error("unexpected refund alert"); },
    covered: async () => false,
    barred: async () => false,
    settleBarred: async () => { throw new Error("unexpected settle"); },
    accountGone: async () => false,
    endLate: async (id) => { throw new Error(`unexpected end ${id}`); },
  };
  return { deps, rows, events, cleared, cards, resumed, alerts, get retrieved() { return retrieved; } };
}
const ev = (id: string, type: string, object: Record<string, unknown>): BillingEventLike => ({ id, type, data: { object } });

await check("which subscription an event is about", () => {
  assert.deepEqual(subscriptionIdOf(ev("e", "checkout.session.completed", { mode: "subscription", metadata: { kind: "flock_billing" }, subscription: "sub_1" })), { id: "sub_1" });
  assert.ok("ignore" in subscriptionIdOf(ev("e", "checkout.session.completed", { mode: "payment", metadata: { kind: "gift" } })), "a gift checkout");
  assert.ok("ignore" in subscriptionIdOf(ev("e", "checkout.session.completed", { mode: "subscription", metadata: {} })), "someone else's subscription checkout");
  assert.deepEqual(subscriptionIdOf(ev("e", "customer.subscription.deleted", { id: "sub_9" })), { id: "sub_9" });
  assert.deepEqual(subscriptionIdOf(ev("e", "invoice.paid", { id: "in_1", parent: { subscription_details: { subscription: "sub_3" } } })), { id: "sub_3" });
  assert.deepEqual(subscriptionIdOf(ev("e", "invoice.payment_failed", { id: "in_1", subscription: { id: "sub_4" } })), { id: "sub_4" });
  assert.ok("ignore" in subscriptionIdOf(ev("e", "invoice.paid", { id: "in_1", parent: null })), "a one-off invoice");
  assert.ok("ignore" in subscriptionIdOf(ev("e", "charge.refunded", { id: "ch_1" })));
});
await check("checkout completed: the row is written from the re-read subscription", async () => {
  const f = fakeDeps({ sub_1: sub() });
  const r = await handleBillingEvent(ev("evt_a", "checkout.session.completed", { mode: "subscription", metadata: { kind: "flock_billing" }, subscription: "sub_1" }), f.deps);
  assert.deepEqual(r, { handled: "recorded", subscription: "sub_1", plan: "monthly", status: "trialing" });
  assert.equal(f.rows.length, 1);
  assert.equal(f.rows[0].userId, "user_1");
  assert.equal(f.events.get("evt_a")?.done, true);
});
await check("a removed member who pays anyway is recorded, then ended and Brittany told; a saved card never charges them", async () => {
  const f = fakeDeps({ sub_1: sub({ status: "active" }) });
  const settled: string[] = [];
  f.deps.barred = async () => true;
  f.deps.settleBarred = async (u) => { settled.push(u); };
  const r = await handleBillingEvent(ev("evt_b1", "checkout.session.completed", { mode: "subscription", metadata: { kind: "flock_billing" }, subscription: "sub_1" }), f.deps);
  assert.equal(r.handled, "recorded");
  assert.equal(settled.length, 1);
  const g = fakeDeps({ sub_1: sub({ status: "paused" }) });
  g.deps.barred = async () => true;
  g.deps.settleBarred = async (u) => { settled.push(u); };
  await handleBillingEvent(ev("evt_b2", "checkout.session.completed", { id: "cs_card", mode: "setup", status: "complete", metadata: { kind: "flock_card" }, customer: "cus_1", setup_intent: "seti_1" }), g.deps);
  assert.equal(settled.length, 2, "ended instead");
  assert.deepEqual([g.cards, g.resumed], [[], []], "no card set, nothing resumed");
  // Our own cancellation coming back doesn't go round again.
  const h = fakeDeps({ sub_1: sub({ status: "canceled" }) });
  h.deps.barred = async () => true;
  await handleBillingEvent(ev("evt_b3", "customer.subscription.deleted", { id: "sub_1" }), h.deps);
});
await check("the same event twice is handled once", async () => {
  const f = fakeDeps({ sub_1: sub() });
  const e = ev("evt_b", "customer.subscription.updated", { id: "sub_1" });
  await handleBillingEvent(e, f.deps);
  const again = await handleBillingEvent(e, f.deps);
  assert.deepEqual(again, { handled: "duplicate" });
  assert.equal(f.retrieved, 1);
});
await check("events out of order: an old event still writes today's state", async () => {
  // Stripe sends "created (trialing)" after "deleted"; the re-read says canceled.
  const f = fakeDeps({ sub_1: sub({ status: "canceled", ended_at: unix("2027-03-01T10:00:00Z") }) });
  await handleBillingEvent(ev("evt_del", "customer.subscription.deleted", { id: "sub_1", status: "canceled" }), f.deps);
  await handleBillingEvent(ev("evt_old", "customer.subscription.created", { id: "sub_1", status: "trialing" }), f.deps);
  assert.equal(f.rows.length, 1);
  assert.equal(f.rows[0].row.status, "canceled");
});
await check("events that arrive after the account was deleted finish cleanly and write nothing", async () => {
  // billing_customers went with the account, so Stripe's customer is unknown.
  const gone = sub({ status: "canceled", ended_at: unix("2027-03-01T10:00:00Z") });
  const f = fakeDeps({ sub_1: gone }, {});
  const e = ev("evt_gone", "customer.subscription.deleted", { id: "sub_1", status: "canceled" });
  assert.deepEqual(await handleBillingEvent(e, f.deps), { handled: "ignored", why: "unknown customer" });
  assert.equal(f.rows.length, 0);
  assert.equal(f.events.get("evt_gone")?.done, true, "finished, so Stripe gets a 200 and stops");
  assert.deepEqual(await handleBillingEvent(e, f.deps), { handled: "duplicate" });

  // The account goes between the lookup and the write: that try fails, and
  // Stripe's next one finds no customer and finishes.
  const customers: Record<string, string> = { cus_1: "user_1" };
  const r = fakeDeps({ sub_1: gone }, customers);
  r.deps.record = async () => { delete customers.cus_1; throw new Error("violates foreign key constraint"); };
  const e2 = ev("evt_race", "customer.subscription.deleted", { id: "sub_1", status: "canceled" });
  await assert.rejects(handleBillingEvent(e2, r.deps));
  assert.deepEqual(await handleBillingEvent(e2, r.deps), { handled: "ignored", why: "unknown customer" });
  assert.equal(r.events.get("evt_race")?.done, true);
});
await check("a membership whose account was deleted while it was starting is ended once; nobody else's ever is", async () => {
  const late = (over: Record<string, unknown> = {}) => sub({ customer: "cus_gone", status: "trialing", metadata: { kind: "flock_billing", user_id: "user_gone" }, ...over });
  const run = async (s: SubscriptionLike, gone: () => Promise<boolean>, customers: Record<string, string> = {}) => {
    const ended: string[] = [];
    const subs: Record<string, SubscriptionLike> = { sub_1: s };
    const f = fakeDeps(subs, customers);
    f.deps.accountGone = gone;
    f.deps.endLate = async (id) => { ended.push(id); subs[id] = { ...subs[id], status: "canceled" }; };
    const go = (id: string) => handleBillingEvent(ev(id, "customer.subscription.created", { id: "sub_1" }), f.deps);
    return { f, ended, go };
  };
  const a = await run(late(), async () => true);
  assert.deepEqual(await a.go("evt_1"), { handled: "ignored", why: "account deleted" });
  await a.go("evt_2");
  assert.deepEqual(a.ended, ["sub_1"]);
  assert.equal(a.f.rows.length, 0);
  assert.match(a.f.events.get("evt_1")?.outcome ?? "", /account was deleted/);

  // The account exists, it isn't ours, or the customer is known: left alone.
  for (const r of [
    await run(late(), async () => false),
    await run(late({ metadata: { user_id: "user_gone" } }), async () => true),
    await run(late({ metadata: {} }), async () => true),
    await run(late({ status: "incomplete" }), async () => true, { cus_gone: "user_gone" }),
  ]) { await r.go("evt_x"); assert.deepEqual(r.ended, []); }

  // Can't tell whether the account exists: nothing is ended, and Stripe tries again.
  const c = await run(late(), async () => { throw new Error("auth is down"); });
  await assert.rejects(c.go("evt_c"));
  assert.deepEqual(c.ended, []);
  assert.equal(c.f.events.get("evt_c")?.done, false);
});
await check("the late membership email says what was paid, and never names anyone", () => {
  const free = buildLateMembershipEmail({ ended: true, subscriptionId: "sub_1", paid: { cents: 0, currency: "usd" } });
  assert.match(free.text, /They weren't charged/);
  assert.match(buildLateMembershipEmail({ ended: true, subscriptionId: "sub_1", paid: { cents: 30000, currency: "usd" } }).text, /They paid \$300\.00, and it hasn't been refunded/);
  assert.match(buildLateMembershipEmail({ ended: true, subscriptionId: "sub_1", paid: null }).text, /couldn't check whether they paid/);
  assert.match(buildLateMembershipEmail({ ended: false, customerId: "cus_1" }).text, /customers\/cus_1/);
});
await check("a failed payment marks the row past_due", async () => {
  const f = fakeDeps({ sub_1: sub({ status: "past_due", trial_end: null }) });
  await handleBillingEvent(ev("evt_f", "invoice.payment_failed", { id: "in_1", parent: { subscription_details: { subscription: "sub_1" } } }), f.deps);
  assert.equal(f.rows[0].row.status, "past_due");
});
await check("a customer the card step didn't create is ignored, and finished", async () => {
  const f = fakeDeps({ sub_1: sub({ customer: "cus_stranger" }) });
  const r = await handleBillingEvent(ev("evt_s", "customer.subscription.updated", { id: "sub_1" }), f.deps);
  assert.deepEqual(r, { handled: "ignored", why: "unknown customer" });
  assert.equal(f.rows.length, 0);
  assert.equal(f.events.get("evt_s")?.done, true);
});
await check("metadata naming another account throws (500, Stripe retries; nothing written)", async () => {
  const f = fakeDeps({ sub_1: sub({ metadata: { user_id: "user_2" } }) });
  await assert.rejects(handleBillingEvent(ev("evt_m", "customer.subscription.updated", { id: "sub_1" }), f.deps));
  assert.equal(f.rows.length, 0);
  assert.equal(f.events.get("evt_m")?.done, false, "left unfinished so a retry handles it");
});
await check("a database error leaves the event unfinished, and the retry succeeds", async () => {
  const f = fakeDeps({ sub_1: sub() });
  const record = f.deps.record;
  let fail = true;
  f.deps.record = async (u, r) => { if (fail) throw new Error("db down"); return record(u, r); };
  const e = ev("evt_r", "customer.subscription.updated", { id: "sub_1" });
  await assert.rejects(handleBillingEvent(e, f.deps));
  fail = false;
  const r = await handleBillingEvent(e, f.deps);
  assert.equal(r.handled, "recorded");
  assert.equal(f.rows.length, 1);
});
await check("a non-Flock price is ignored, and finished", async () => {
  const f = fakeDeps({ sub_1: sub({ price: "price_something_else" }) });
  const r = await handleBillingEvent(ev("evt_p", "customer.subscription.updated", { id: "sub_1" }), f.deps);
  assert.equal(r.handled, "ignored");
  assert.equal(f.rows.length, 0);
});
await check("unrelated events are acknowledged without a read or a claim", async () => {
  const f = fakeDeps({});
  const r = await handleBillingEvent(ev("evt_x", "charge.succeeded", { id: "ch_1" }), f.deps);
  assert.equal(r.handled, "ignored");
  assert.equal(f.retrieved, 0);
  assert.equal(f.events.size, 0);
});

// ── Kya's Crew (backlog 1.15) ──────────────────────────────────────────────
const CREW_PRICES: BillingPrices = { ...PRICES, crew_monthly: "price_crew_monthly", crew_annual: "price_crew_yearly" };
await check("Crew prices map to the two Crew plans; unset ones match nothing", () => {
  assert.equal(planForPrice("price_crew_monthly", CREW_PRICES), "crew_monthly");
  assert.equal(planForPrice("price_crew_yearly", CREW_PRICES), "crew_annual");
  assert.equal(planForPrice("price_crew_monthly", PRICES), null);
  assert.equal(planForPrice("price_monthly", CREW_PRICES), "monthly", "the regular plans still map");
});
await check("the old Crew yearly price still means Crew yearly after a new one replaces it, and is never the one sold", () => {
  const moved: BillingPrices = { ...CREW_PRICES, crew_annual: "price_crew_new", retiredCrewAnnual: ["price_crew_yearly"] };
  assert.equal(planForPrice("price_crew_yearly", moved), "crew_annual");
  assert.equal(planForPrice("price_crew_new", moved), "crew_annual");
  assert.equal(planForPrice("price_other", moved), null);
  const srv = readFileSync("src/lib/stripe.server.ts", "utf8");
  assert.match(srv, /STRIPE_PRICE_CREW_YEARLY_OLD \?\? ""\)\.split\(","\)/);
  assert.match(srv, /const id = billingPrices\(\)\[plan\];/, "checkout reads the current price only");
});
await check("Crew gives 25%, every other membership 20%", () => {
  assert.equal(givingRate("crew_monthly"), 0.25);
  assert.equal(givingRate("crew_annual"), 0.25);
  for (const p of ["founding", "monthly", "annual"] as const) assert.equal(givingRate(p), 0.2);
});
await check("Crew is its own plan at checkout, founders included; founders' claims stay as they are", () => {
  assert.equal(checkoutPlan("crew_monthly", false), "crew_monthly");
  assert.equal(checkoutPlan("crew_annual", false), "crew_annual");
  assert.equal(checkoutPlan("crew_annual", true), "crew_annual");
  assert.equal(checkoutPlan("monthly", true), "founding", "the founding rule is unchanged");
});
await check("Crew trials follow the same rules; the card step's choices are unchanged", () => {
  const season: TrialSettings = { ...DEFAULT_TRIAL_SETTINGS, seasonJoinsUntil: "2027-06-01T04:00:00Z" };
  assert.equal(trialEndFor({ plan: "crew_annual", settings: season, now: NOW }).kind, "season", "Crew in the free season while the switch is on (default)");
  assert.equal(trialEndFor({ plan: "crew_annual", settings: { ...season, crewInSeason: false }, now: NOW }).kind, "standard", "switch off: the standard trial");
  assert.deepEqual([...BILLING_CHOICES], ["monthly", "annual"], "the Flock tiles");
  assert.deepEqual([...CHECKOUT_CHOICES], ["monthly", "annual", "crew_monthly", "crew_annual"]);
  assert.ok(isCrewPlan("crew_monthly") && !isCrewPlan("monthly") && !isCrewPlan(null));
});
await check("checkout accepts the Crew choices; the Crew price env vars are read", () => {
  const fns = readFileSync("src/lib/billing.functions.ts", "utf8");
  assert.match(fns, /z\.enum\(CHECKOUT_CHOICES\)/);
  const srv = readFileSync("src/lib/stripe.server.ts", "utf8");
  assert.match(srv, /STRIPE_PRICE_CREW_MONTHLY\) prices\.crew_monthly/);
  assert.match(srv, /STRIPE_PRICE_CREW_YEARLY\) prices\.crew_annual/);
});
await check("a paid Crew subscription is recorded as Crew", async () => {
  const f = fakeDeps({ sub_c: sub({ id: "sub_c", status: "active", trial_end: null, price: "price_crew_yearly" }) });
  f.deps.prices = CREW_PRICES;
  const r = await handleBillingEvent(ev("evt_c", "invoice.paid", { id: "in_c", parent: { subscription_details: { subscription: "sub_c" } } }), f.deps);
  assert.deepEqual(r, { handled: "recorded", subscription: "sub_c", plan: "crew_annual", status: "active" });
  assert.equal(f.rows[0].row.plan, "crew_annual");
});
await check("the migration widens the plan check, records giving and tracks no seats", () => {
  const sql = readFileSync("supabase/migrations/20261123203000_kyas_crew.sql", "utf8");
  assert.match(sql, /'crew_monthly', 'crew_annual'\)\);/);
  assert.match(sql, /when p_plan in \('crew_monthly', 'crew_annual'\) then 0\.25 else 0\.20/);
  assert.doesNotMatch(sql, /crew_sponsorships|crew_seat_uses/);
});

// ── Promotion codes (backlog 1.17) ─────────────────────────────────────────
await check("promotion codes: regular plans yes, the founding price never", () => {
  assert.equal(promotionCodesAllowed("monthly"), true);
  assert.equal(promotionCodesAllowed("annual"), true);
  assert.equal(promotionCodesAllowed("founding"), false);
  assert.equal(promotionCodesAllowed(checkoutPlan("annual", true)), false, "a founder picking yearly still gets founding, so no code");
  assert.equal(promotionCodesAllowed("crew_monthly"), true, "Kya's Crew gets the code field");
  assert.equal(promotionCodesAllowed("crew_annual"), true);
  assert.equal(promotionCodesAllowed(checkoutPlan("crew_annual", true)), true, "a founder picking Crew gets Crew, so the code field shows");
});
await check("discounts to remove: only a founding subscription's, ids or expanded", () => {
  assert.deepEqual(discountsToRemove("monthly", { discounts: ["di_1"] }), []);
  assert.deepEqual(discountsToRemove("founding", { discounts: [] }), []);
  assert.deepEqual(discountsToRemove("founding", { discounts: null }), []);
  assert.deepEqual(discountsToRemove("founding", {}), []);
  assert.deepEqual(discountsToRemove("founding", { discounts: ["di_1", { id: "di_2" }] }), ["di_1", "di_2"]);
});
await check("checkout offers the code field from the rule, after the plan is picked", () => {
  const src = readFileSync("src/lib/billing.functions.ts", "utf8");
  const plan = src.indexOf("const plan = trialPlan(");
  const allow = src.indexOf("allow_promotion_codes: promotionCodesAllowed(plan)");
  assert.ok(plan > 0 && allow > plan, "allow_promotion_codes follows promotionCodesAllowed(plan)");
  assert.doesNotMatch(src, /allow_promotion_codes: true/);
  const subAt = src.indexOf('mode: "subscription"');
  assert.ok(subAt > 0 && allow > subAt, "the code field is on the subscription Checkout");
  assert.equal(src.match(/allow_promotion_codes/g)?.length, 1, "and only there (a card-only Checkout can't take one)");
});
await check("a founding subscription with a discount: it's removed, then the row is recorded", async () => {
  const f = fakeDeps({ sub_1: sub({ price: "price_founding", discounts: ["di_1"] }) });
  const r = await handleBillingEvent(ev("evt_d", "customer.subscription.updated", { id: "sub_1" }), f.deps);
  assert.equal(r.handled, "recorded");
  assert.deepEqual(f.cleared, ["sub_1"]);
  assert.equal(f.rows[0].row.plan, "founding");
  assert.match(f.events.get("evt_d")?.outcome ?? "", /discount removed/);
});
await check("a regular subscription keeps its code; a founding one without a discount isn't touched", async () => {
  const f = fakeDeps({ sub_1: sub({ discounts: ["di_1"] }), sub_2: sub({ id: "sub_2", price: "price_founding", discounts: [] }) });
  await handleBillingEvent(ev("evt_k", "customer.subscription.updated", { id: "sub_1" }), f.deps);
  await handleBillingEvent(ev("evt_k2", "customer.subscription.updated", { id: "sub_2" }), f.deps);
  assert.deepEqual(f.cleared, []);
  assert.equal(f.rows.length, 2);
});
await check("a failed discount removal leaves the event unfinished (500, Stripe retries), nothing written", async () => {
  const f = fakeDeps({ sub_1: sub({ price: "price_founding", discounts: ["di_1"] }) });
  f.deps.removeDiscounts = async () => { throw new Error("stripe down"); };
  await assert.rejects(handleBillingEvent(ev("evt_df", "customer.subscription.updated", { id: "sub_1" }), f.deps));
  assert.equal(f.rows.length, 0);
  assert.equal(f.events.get("evt_df")?.done, false);
});
await check("an unknown customer's founding discount is left alone", async () => {
  const f = fakeDeps({ sub_1: sub({ customer: "cus_stranger", price: "price_founding", discounts: ["di_1"] }) });
  await handleBillingEvent(ev("evt_u", "customer.subscription.updated", { id: "sub_1" }), f.deps);
  assert.deepEqual(f.cleared, []);
});

// ── Native app and free-season rows ────────────────────────────────────────
await check("the card step reads the native flag after mount and never renders in the app", () => {
  const src = readFileSync("src/components/flock/BillingCardStep.tsx", "utf8");
  assert.match(src, /useEffect\(\(\) => setNative\(isNativeApp\(\)\)/);
  assert.match(src, /cardStep\(data, native !== false\)/, "hidden until the browser says it isn't the app");
});
await check("billing code never reads or writes free-season rows", () => {
  for (const f of ["src/lib/billing.functions.ts", "src/lib/billingWebhook.server.ts", "src/lib/billingWebhook.ts"]) {
    assert.doesNotMatch(readFileSync(f, "utf8"), /free_season['"]/, f);
  }
  const fns = readFileSync("src/lib/billing.functions.ts", "utf8");
  assert.match(fns, /\.eq\("source", "stripe"\)/);
});

// ── The card step and checkout design (1.14a) ─────────────────────────────
await check("each state gets its screen", () => {
  const start = (founding: boolean, trialUsed = false) => ({ kind: "start" as const, founding, trialUsed, trialEnd: trialUsed ? null : TRIAL_END });
  const onFile = (status: "trialing" | "active" | "past_due" | "paused" | "unpaid", willRenew = true, hasCard = true) => ({ kind: "on_file" as const, plan: "annual" as const, status, willRenew, hasCard, firstChargeOn: status === "trialing" ? TRIAL_END : null });
  assert.equal(billingScreen(start(false), false), "start_member");
  assert.equal(billingScreen(start(true), false), "start_founder");
  assert.equal(billingScreen(start(false, true), false), "start_paid", "one trial per account");
  assert.equal(billingScreen(start(false), true), "confirming");
  assert.equal(billingScreen(onFile("trialing", true, false), false), "trial", "trialing with no card: add a card");
  assert.equal(billingScreen(onFile("trialing"), true), "welcome", "just added a card");
  assert.equal(billingScreen(onFile("trialing"), false), "membership");
  assert.equal(billingScreen(onFile("trialing", false), true), "ending", "a canceled trial is never told it's all set");
  assert.equal(billingScreen(onFile("trialing", false, false), false), "ending", "a canceled trial with no card is never asked for one");
  assert.equal(billingScreen(onFile("active", false), false), "ending");
  assert.equal(billingScreen(onFile("past_due", false), false), "past_due", "a failed payment comes first");
  assert.equal(billingScreen(onFile("active"), true), "membership");
  assert.equal(billingScreen(onFile("past_due"), true), "past_due");
  assert.equal(billingScreen(onFile("unpaid"), false), "past_due");
  assert.equal(billingScreen(onFile("paused", false, false), false), "paused");
});
await check("1.14a: plan tiles show the per-month price, and the badge is only ever true", () => {
  assert.equal(yearlyPerMonthCents(30000), 2500);
  assert.equal(monthsFree(30000, 3000), 2);
  assert.equal(monthsFree(32000, 3000), null);
  assert.equal(monthsFree(36000, 3000), null);
});
await check("1.14a: dates are the Flock's Eastern day, in the app and at Checkout", () => {
  assert.equal(billingDay("2027-03-02T04:59:00Z"), "Mar 1, 2027");
  assert.equal(billingDay("2027-03-02T04:59:00Z", "nl"), "1 mrt 2027");
  assert.equal(checkoutDesign(null, undefined, "nl").locale, "nl", "Stripe's page follows the member's language");
  const d = checkoutDesign(Date.parse("2027-03-02T04:59:00Z") / 1000);
  assert.equal(d.custom_text?.submit.message, "You won't be charged until Mar 1, 2027. Cancel anytime before then from Membership and billing.");
  assert.equal(d.branding_settings.background_color, "#1a3d2e");
  assert.equal(checkoutDesign(null).custom_text, undefined, "no promise of a free period when the card is charged today");
});
await check("1.14a: giving is only ever a percentage", () => {
  const src = readFileSync("src/components/flock/BillingScreens.tsx", "utf8");
  assert.doesNotMatch(src, /\$\{?\d[^"]*(goes to|give|partners)/i);
  assert.match(src, /20%/);
});
await check("1.14a: the card's digits are read from Stripe and never stored", () => {
  const fns = readFileSync("src/lib/billing.functions.ts", "utf8");
  assert.doesNotMatch(fns, /upsert\([^)]*last4/);
  assert.doesNotMatch(readFileSync("src/lib/billingWebhook.ts", "utf8"), /last4/);
});

// ── Card added, paused, resumed, founding alerts ──────────────────────────
const cardEvent = (id = "evt_card", over: Record<string, unknown> = {}) => ev(id, "checkout.session.completed", {
  id: "cs_1", mode: "setup", status: "complete", customer: "cus_1", setup_intent: "seti_1",
  metadata: { kind: "flock_card", user_id: "user_1", subscription_id: "sub_1" }, ...over,
});
await check("a card added during the trial goes on the subscription; the trial carries on", async () => {
  const f = fakeDeps({ sub_1: sub() });
  const r = await handleBillingEvent(cardEvent(), f.deps);
  assert.deepEqual(r, { handled: "card_added", subscriptions: 1 });
  assert.deepEqual(f.cards, [{ id: "sub_1", pm: "pm_1" }]);
  assert.deepEqual(f.resumed, [], "still trialing: nothing to resume, nothing charged");
  assert.equal(f.rows[0].row.status, "trialing");
  assert.equal(f.rows[0].row.hasPaymentMethod, true);
});
await check("pause when the trial ends with no card, then resume once a card is added", async () => {
  const f = fakeDeps({ sub_1: sub({ status: "paused" }) });
  await handleBillingEvent(ev("evt_p", "customer.subscription.paused", { id: "sub_1" }), f.deps);
  assert.equal(f.rows[0].row.status, "paused");
  assert.equal(grantsAccess("paused", f.rows[0].row.currentPeriodEnd, NOW), false, "paused: no Flock access");
  await handleBillingEvent(cardEvent("evt_c2"), f.deps);
  assert.deepEqual(f.resumed, ["sub_1"], "the paused subscription is resumed (charged today)");
  assert.equal(f.rows[0].row.status, "active");
  assert.equal(f.rows[0].row.hasPaymentMethod, true);
  assert.equal(f.rows.length, 1, "the same subscription: no new sign-up");
});
await check("a card added in the Customer Portal (payment_method.attached) resumes too; repeats are handled once", async () => {
  const f = fakeDeps({ sub_1: sub({ status: "paused" }) });
  const e = ev("evt_pm", "payment_method.attached", { id: "pm_9", customer: "cus_1" });
  assert.deepEqual(await handleBillingEvent(e, f.deps), { handled: "card_added", subscriptions: 1 });
  assert.deepEqual(await handleBillingEvent(e, f.deps), { handled: "duplicate" });
  assert.deepEqual(f.cards, [{ id: "sub_1", pm: "pm_9" }]);
  assert.deepEqual(f.resumed, ["sub_1"]);
});
await check("card events: a card for an unknown customer changes nothing; other checkouts aren't card events", async () => {
  const f = fakeDeps({ sub_1: sub({ status: "paused", customer: "cus_x" }) });
  assert.equal((await handleBillingEvent(cardEvent("evt_u", { customer: "cus_x" }), f.deps)).handled, "ignored");
  assert.deepEqual(f.resumed, []);
  assert.equal(cardAdded(ev("e", "checkout.session.completed", { id: "cs", mode: "setup", status: "complete", customer: "cus_1", setup_intent: "seti", metadata: { kind: "gift" } })), null);
  assert.equal(cardAdded(ev("e", "checkout.session.completed", { id: "cs", mode: "subscription", metadata: { kind: "flock_billing" } })), null);
});
await check("trial start, trial ending soon, resumed and canceled are all re-read and recorded", async () => {
  for (const [type, status] of [["customer.subscription.created", "trialing"], ["customer.subscription.trial_will_end", "trialing"], ["customer.subscription.resumed", "active"], ["customer.subscription.deleted", "canceled"]] as const) {
    const f = fakeDeps({ sub_1: sub({ status }) });
    const r = await handleBillingEvent(ev(`evt_${type}`, type, { id: "sub_1" }), f.deps);
    assert.equal(r.handled, "recorded", type);
    assert.equal(f.rows[0].row.status, status, type);
  }
});
await check("every failed payment on a founding membership alerts Brittany; other plans don't", async () => {
  const inv = (id: string, s: string) => ev(id, "invoice.payment_failed", { id: `in_${id}`, parent: { subscription_details: { subscription: s } } });
  const f = fakeDeps({ sub_f: sub({ id: "sub_f", status: "past_due", trial_end: null, price: "price_founding" }), sub_m: sub({ id: "sub_m", status: "past_due", trial_end: null }) });
  await handleBillingEvent(inv("a", "sub_f"), f.deps);
  await handleBillingEvent(inv("b", "sub_f"), f.deps);
  await handleBillingEvent(inv("c", "sub_m"), f.deps);
  assert.deepEqual(f.alerts.map((a) => a.invoiceId), ["in_a", "in_b"], "once per failed founding invoice, never a regular one");
  assert.equal(foundingAlertTo({}), "brittany@thekyaproject.com");
  const mail = buildFoundingFailureEmail({ invoiceId: "in_a", subscriptionId: "sub_f", memberEmail: "m@example.com", test: true });
  assert.match(mail.subject, /^TEST · A founding member's payment didn't go through$/);
  assert.match(mail.text, /dashboard\.stripe\.com\/test\/invoices\/in_a/);
});

// ── Kya's Crew on the card step (backlog 1.15a) ───────────────────────────
await check("1.15a: Crew yearly's badge is the saving on twelve Crew months, and only ever true", () => {
  assert.equal(yearlySavingCents(43900, 4500), 10100);
  assert.equal(yearlyPerMonthCents(43900), 3658);
  assert.equal(yearlySavingCents(43999, 4500), 10000, "cents are dropped, never rounded up");
  assert.equal(yearlySavingCents(54000, 4500), null);
  assert.equal(yearlySavingCents(60000, 4500), null);
  assert.equal(yearlySavingCents(43900, 0), null);
});
await check("1.15a: the card step offers Crew only when both its prices are set, and checks out with the Crew plan", () => {
  const src = readFileSync("src/components/flock/BillingScreens.tsx", "utf8");
  assert.match(src, /crewOffered = \(p: BillingPricesCents\) => p\.crew_annual != null && p\.crew_monthly != null/);
  assert.match(src, /tile\("crew_annual"/);
  assert.match(src, /tile\("crew_monthly"/);
  assert.match(src, /onCheckout\(choice\)/);
  assert.doesNotMatch(src, /sponsor|six (free )?months/i, "never promises a sponsored seat (Brittany, Nov 24, 2026)");
  assert.equal((src.match(/Crew memberships help support free Flock access for rescue adopters/g) ?? []).length, 2, "the Crew benefit and the line under the perks share one key");
  const card = readFileSync("src/components/flock/BillingCardStep.tsx", "utf8");
  assert.match(card, /choice: CheckoutChoice/);
});
await check("1.15a: Crew is named on Membership and its giving is 25%", () => {
  const src = readFileSync("src/components/flock/BillingScreens.tsx", "utf8");
  assert.match(src, /isCrewPlan\(sub\.plan\) \? t\("flock\.billing\.crewTitle"/);
  assert.match(src, /plan === "crew_annual"\) return t\("flock\.billing\.crewYearlyLabel"/);
  assert.equal(`${Math.round(givingRate("crew_annual") * 100)}%`, "25%");
});


// ── Trial-first billing (Nov 30, 2026) ────────────────────────────────────
const JOIN = new Date("2027-03-01T15:00:00Z");
const ROLLING: TrialSettings = { ...DEFAULT_TRIAL_SETTINGS, trialMode: "rolling", seasonTrialMonths: 6, seasonJoinsUntil: "2027-06-01T04:00:00Z" };
const FIXED: TrialSettings = { ...DEFAULT_TRIAL_SETTINGS, trialMode: "fixed", seasonFixedEnd: "2027-09-01T04:00:00Z" };
await check("defaults: rolling, 6 months for the opening season, 14 days after, Crew in the season", () => {
  assert.deepEqual(DEFAULT_TRIAL_SETTINGS, { trialMode: "rolling", seasonTrialMonths: 6, seasonFixedEnd: null, seasonJoinsUntil: null, standardTrialDays: 14, crewInSeason: true });
});
await check("no-card trial signup: no payment method, pause (never cancel) when the trial ends without one", () => {
  const p = trialSubscriptionParams({ customerId: "cus_1", priceId: "price_monthly", plan: "monthly", userId: "user_1", trialEnd: new Date("2027-09-01T15:00:00Z") });
  assert.equal(p.trial_end, unix("2027-09-01T15:00:00Z"));
  assert.deepEqual(p.trial_settings, { end_behavior: { missing_payment_method: "pause" } });
  assert.equal("default_payment_method" in p, false, "no card asked for");
  assert.equal("payment_behavior" in p, false);
  assert.deepEqual(p.items, [{ price: "price_monthly", quantity: 1 }]);
  assert.deepEqual(p.metadata, { kind: "flock_billing", user_id: "user_1", plan: "monthly" });
  assert.equal("discounts" in p, false, "no code, no discount");
});
await check("rolling trial: six calendar months from each joiner's own day", () => {
  const r = trialEndFor({ plan: "monthly", settings: ROLLING, now: JOIN });
  assert.equal(r.kind, "season");
  assert.equal(r.trialEnd.toISOString(), "2027-09-01T15:00:00.000Z");
  const later = trialEndFor({ plan: "monthly", settings: ROLLING, now: new Date("2027-05-31T12:00:00Z") });
  assert.equal(later.trialEnd.toISOString(), "2027-11-30T12:00:00.000Z", "a later joiner ends later");
  assert.equal(addMonths(new Date("2027-08-31T00:00:00Z"), 6).toISOString(), "2028-02-29T00:00:00.000Z", "month ends clamp");
});
await check("fixed trial: everyone's trial ends on the one date", () => {
  const a = trialEndFor({ plan: "monthly", settings: FIXED, now: JOIN });
  const b = trialEndFor({ plan: "annual", settings: FIXED, now: new Date("2027-07-15T12:00:00Z") });
  assert.equal(a.trialEnd.toISOString(), "2027-09-01T04:00:00.000Z");
  assert.equal(b.trialEnd.toISOString(), "2027-09-01T04:00:00.000Z");
  const late = trialEndFor({ plan: "monthly", settings: FIXED, now: new Date("2027-08-30T04:00:00Z") });
  assert.equal(late.kind, "standard", "two days before the fixed end: the 14-day trial instead");
});
await check("after the opening season (or before it's set): the standard 14 days", () => {
  const after = trialEndFor({ plan: "monthly", settings: ROLLING, now: new Date("2027-07-01T00:00:00Z") });
  assert.equal(after.kind, "standard");
  assert.equal(after.trialEnd.toISOString(), "2027-07-15T00:00:00.000Z");
  assert.equal(inSeason(DEFAULT_TRIAL_SETTINGS, JOIN), false, "no season date: standard");
  assert.equal(trialEndFor({ plan: "monthly", settings: { ...DEFAULT_TRIAL_SETTINGS, standardTrialDays: 30 }, now: JOIN }).trialEnd.toISOString(), "2027-03-31T15:00:00.000Z", "configurable");
});
await check("trials never pass Stripe's 730-day limit", () => {
  const r = trialEndFor({ plan: "monthly", settings: { ...ROLLING, seasonTrialMonths: 24 }, now: JOIN, coveredUntil: "2031-01-01T00:00:00Z" });
  assert.equal(r.trialEnd.getTime(), JOIN.getTime() + STRIPE_MAX_TRIAL_MS);
});
await check("founding: the same opening trial on the $15 price, capped at 50, open claims only", () => {
  assert.equal(trialPlan("monthly", { foundingPriceOpen: true, rescue: false }), "founding");
  assert.equal(trialPlan("annual", { foundingPriceOpen: true, rescue: false }), "founding", "no yearly founding option");
  assert.equal(trialPlan("crew_annual", { foundingPriceOpen: true, rescue: false }), "crew_annual", "a founder picking Crew gets Crew");
  assert.equal(trialEndFor({ plan: "founding", settings: ROLLING, now: JOIN }).kind, "season");
  assert.equal(FOUNDING_CAP, 50);
  assert.equal(foundingAvailable(true, 49), true);
  assert.equal(foundingAvailable(true, 50), false, "the 51st never gets the price");
  assert.equal(foundingAvailable(false, 0), false, "a released or forfeited claim never does");
  assert.equal(trialPlan("monthly", { foundingPriceOpen: foundingAvailable(true, 50), rescue: false }), "monthly");
});
await check("promotion codes never apply to the founding price, at signup or later", () => {
  assert.equal(promoAllowedFor("founding"), false);
  const p = trialSubscriptionParams({ customerId: "cus_1", priceId: "price_founding", plan: "founding", userId: "user_1", trialEnd: new Date("2027-09-01T15:00:00Z"), promotionCodeId: "promo_bf" });
  assert.equal("discounts" in p, false, "a code passed with the founding price is dropped");
  const fns = readFileSync("src/lib/billing.functions.ts", "utf8");
  assert.match(readFileSync("src/lib/billingStart.ts", "utf8"), /if \(input\.promo && promoAllowedFor\(plan\)\)/, "signup looks a code up only for plans it can apply to");
  assert.match(fns, /if \(!promoAllowedFor\(live\.plan\)\) return \{ ok: false, reason: "founding" \}/, "a code added later is refused on founding");
});
await check("promo codes stack with the trial: the discount goes on now and applies once paid billing starts", () => {
  for (const plan of ["monthly", "annual", "crew_monthly", "crew_annual"] as const) {
    const p = trialSubscriptionParams({ customerId: "cus_1", priceId: `price_${plan}`, plan, userId: "user_1", trialEnd: new Date("2027-09-01T15:00:00Z"), promotionCodeId: "promo_bf" });
    assert.deepEqual(p.discounts, [{ promotion_code: "promo_bf" }], plan);
    assert.equal(p.trial_end, unix("2027-09-01T15:00:00Z"), `${plan}: the trial is unchanged by the code`);
  }
});
await check("rescue codes: a trial on the regular Flock plan, 6 months by default, per-partner length", () => {
  assert.equal(trialPlan("crew_annual", { foundingPriceOpen: false, rescue: true }), "monthly", "rescue adopters are on the regular Flock");
  assert.equal(trialPlan("annual", { foundingPriceOpen: false, rescue: true }), "annual");
  const after = trialEndFor({ plan: "monthly", settings: ROLLING, now: new Date("2027-07-01T00:00:00Z"), rescueMonths: 6 });
  assert.deepEqual([after.kind, after.trialEnd.toISOString()], ["rescue", "2028-01-15T00:00:00.000Z"], "after the season: 14 days, then six months");
  const three = trialEndFor({ plan: "monthly", settings: ROLLING, now: new Date("2027-07-01T00:00:00Z"), rescueMonths: 3 });
  assert.equal(three.trialEnd.toISOString(), "2027-10-15T00:00:00.000Z", "a partner set to 3 months");
  const inSeasonRescue = trialEndFor({ plan: "monthly", settings: { ...ROLLING, seasonTrialMonths: 9 }, now: JOIN, rescueMonths: 6 });
  assert.deepEqual([inSeasonRescue.kind, inSeasonRescue.trialEnd.getTime()], ["rescue", trialEndFor({ plan: "monthly", settings: { ...ROLLING, seasonTrialMonths: 15 }, now: JOIN }).trialEnd.getTime()], "nine and six is fifteen");
  const sql = readFileSync("supabase/migrations/20261130150000_billing_trial_first.sql", "utf8");
  assert.match(sql, /trial_months integer not null default 6/);
});
await check("rescue codes: the partner's months are added to the free trial, and the words say the same", () => {
  const six = { ...ROLLING, seasonTrialMonths: 6 };
  const now = new Date("2027-01-31T15:00:00Z");
  const base = { plan: "monthly" as const, settings: six, now };
  assert.ok(inSeason(six, now));
  assert.equal(trialEndFor(base).trialEnd.toISOString(), "2027-07-31T15:00:00.000Z", "no code: six months");
  assert.equal(trialEndFor({ ...base, rescueMonths: 6 }).trialEnd.toISOString(), "2028-01-31T15:00:00.000Z", "six and six is twelve, to the day");
  assert.deepEqual(trialOfferFor({ ...base, rescueMonths: 6 }), { kind: "months", count: 12 });
  assert.equal(trialEndFor({ ...base, rescueMonths: 6, returning: true }).trialEnd.toISOString(), "2027-07-31T15:00:00.000Z", "a member before: the partner's months only");
  assert.deepEqual(trialOfferFor({ ...base, rescueMonths: 6, returning: true }), { kind: "months", count: 6 });
  const fixed = { ...base, settings: { ...six, trialMode: "fixed" as const, seasonFixedEnd: "2027-09-01T04:00:00Z" }, rescueMonths: 6 };
  assert.equal(trialEndFor(fixed).trialEnd.toISOString(), "2028-03-01T04:00:00.000Z", "a fixed season's end, then six months");
  assert.equal(trialOfferFor(fixed).kind, "until");
  const p = trialSubscriptionParams({ customerId: "c", priceId: "p", plan: "monthly", userId: "u", trialEnd: now, rescueRedemptionId: "r1" });
  assert.equal((p.metadata as Record<string, string>).rescue_redemption, "r1", "the subscription says so, so the months are never added again");
});
await check("a gift or comp still running: the whole trial comes after it", () => {
  const at = (settings: typeof ROLLING, more = {}) => { const r = trialEndFor({ plan: "monthly", settings, now: JOIN, coveredUntil: "2028-01-01T00:00:00Z", ...more }); return [r.kind, r.trialEnd.toISOString()]; };
  assert.deepEqual(at({ ...ROLLING, seasonTrialMonths: 3 }), ["season", "2028-04-01T00:00:00.000Z"]);
  assert.deepEqual(at({ ...ROLLING, seasonJoinsUntil: null }), ["standard", "2028-01-15T00:00:00.000Z"]);
  assert.deepEqual(at({ ...ROLLING, seasonJoinsUntil: null }, { rescueMonths: 6 }), ["rescue", "2028-07-15T00:00:00.000Z"]);
  assert.deepEqual(at({ ...ROLLING, seasonTrialMonths: 6 }, { rescueMonths: 6 }), ["rescue", "2029-01-01T00:00:00.000Z"], "a gift, then the trial and the adoption's months");
  const over = trialEndFor({ plan: "monthly", settings: { ...ROLLING, seasonJoinsUntil: null }, now: JOIN, coveredUntil: "2020-01-01T00:00:00Z" });
  assert.equal(over.trialEnd.getTime(), JOIN.getTime() + 14 * 864e5, "a gift that's over changes nothing");
});
await check("access gating by status: trialing and active yes; past_due until the period's end; paused, unpaid, canceled no", () => {
  const ahead = "2027-04-01T00:00:00Z", gone = "2027-02-01T00:00:00Z";
  assert.equal(grantsAccess("trialing", ahead, NOW), true);
  assert.equal(grantsAccess("active", ahead, NOW), true);
  assert.equal(grantsAccess("active", null, NOW), true);
  assert.equal(grantsAccess("trialing", gone, NOW), false);
  assert.equal(grantsAccess("past_due", ahead, NOW), true, "Stripe is retrying");
  assert.equal(grantsAccess("past_due", gone, NOW), false);
  for (const s of ["paused", "unpaid", "canceled"] as const) assert.equal(grantsAccess(s, ahead, NOW), false, s);
  const sql = readFileSync("supabase/migrations/20261130150000_billing_trial_first.sql", "utf8");
  assert.match(sql, /check \(status in \('active', 'trialing', 'past_due', 'canceled', 'paused', 'unpaid'\)\)/);
});
await check("reminders: 30 days and 7 days out, the 30-day one skipped for short trials, nothing once it's over", () => {
  const start = "2027-03-01T00:00:00Z", end = "2027-09-01T00:00:00Z";
  assert.equal(reminderDue(start, end, new Date("2027-07-01T00:00:00Z")), null, "two months out");
  assert.equal(reminderDue(start, end, new Date("2027-08-02T00:00:00Z")), "30_day");
  assert.equal(reminderDue(start, end, new Date("2027-08-25T00:00:00Z")), "7_day");
  assert.equal(reminderDue(start, end, new Date("2027-09-02T00:00:00Z")), null);
  const shortStart = "2027-03-01T00:00:00Z", shortEnd = "2027-03-15T00:00:00Z";
  assert.equal(reminderDue(shortStart, shortEnd, new Date("2027-03-02T00:00:00Z")), null, "a 14-day trial gets no 30-day reminder");
  assert.equal(reminderDue(shortStart, shortEnd, new Date("2027-03-09T00:00:00Z")), "7_day");
});
await check("the in-app prompt: reminder while trialing with no card, the paused notice, nothing once there's a card", () => {
  const base = { status: "trialing" as const, trial_end: "2027-03-20T00:00:00Z", has_payment_method: false, starts_at: "2026-09-20T00:00:00Z" };
  assert.deepEqual(cardPrompt(base, NOW), { kind: "reminder", reminder: "30_day", trialEnd: base.trial_end });
  assert.deepEqual(cardPrompt({ ...base, has_payment_method: true }, NOW), { kind: "none" });
  assert.deepEqual(cardPrompt({ ...base, will_renew: false }, NOW), { kind: "none" }, "canceled: nothing asks for a card");
  assert.deepEqual(cardPrompt({ ...base, status: "paused" }, NOW), { kind: "paused" });
  assert.deepEqual(cardPrompt(null, NOW), { kind: "none" });
});
await check("the reminder run: once per reminder, off while billing is off, a failed email tried again tomorrow", async () => {
  const trial = (id: string, end: string, startAt = "2027-01-01T00:00:00Z"): EndingTrial => ({ user_id: `u_${id}`, subscription_id: `sub_${id}`, plan: "monthly", trial_start: startAt, trial_end: end });
  const claimed = new Set<string>();
  const sent: string[] = [];
  let fail = true;
  const deps = {
    enabled: true,
    ending: async () => [trial("a", "2027-03-05T00:00:00Z"), trial("b", "2027-03-25T00:00:00Z"), trial("c", "2027-03-25T00:00:00Z", "2027-03-01T00:00:00Z"), { ...trial("d", "2027-03-05T00:00:00Z"), canceled: true }],
    claim: async (t: EndingTrial, k: string) => { const key = `${t.subscription_id}:${k}`; if (claimed.has(key)) return false; claimed.add(key); return true; },
    send: async (t: EndingTrial, k: string) => { if (t.subscription_id === "sub_b" && fail) return "failed" as const; sent.push(`${t.subscription_id}:${k}`); return "sent" as const; },
    markEmailed: async () => {},
    release: async (t: EndingTrial, k: string) => { claimed.delete(`${t.subscription_id}:${k}`); },
  };
  const r1 = await runTrialReminders(deps, NOW);
  assert.deepEqual(r1, { off: false, due: 2, sent: 1, skipped: 0, failed: 1, already: 0 }, "c is a 24-day trial: no 30-day reminder; d canceled: none at all");
  fail = false;
  const r2 = await runTrialReminders(deps, NOW);
  assert.deepEqual(r2, { off: false, due: 2, sent: 1, skipped: 0, failed: 0, already: 1 });
  assert.deepEqual(sent, ["sub_a:7_day", "sub_b:30_day"]);
  assert.deepEqual(await runTrialReminders({ ...deps, enabled: false }, NOW), { off: true });
});
await check("the reminder email links to the add-a-card screen; founders hear about their $15 price", () => {
  const m = buildTrialReminderEmail("7_day", { trialEnd: "2027-09-01T04:00:00Z", founder: false, firstName: "Sam Lee" });
  assert.equal(m.subject, "Your free Flock membership ends on September 1, 2027");
  assert.match(m.html, /app\.thekyaproject\.com\/flock\/you\/membership/);
  assert.match(m.html, /Hi Sam,/);
  assert.match(trialReminderCopy("30_day", { date: "x", founder: true }).body.join(" "), /\$15 a month/);
  assert.doesNotMatch(JSON.stringify(trialReminderCopy("7_day", { date: "x", founder: false })), /hurry|last chance|don't miss|act now/i, "no pressure");
});
await check("the migration retires the deferred-billing rows and keeps billing data to the member and admins", () => {
  const sql = readFileSync("supabase/migrations/20261130150000_billing_trial_first.sql", "utf8");
  assert.match(sql, /drop trigger if exists founding_claims_grant on public\.founding_claims;/);
  assert.match(sql, /if new\.source in \('free_season', 'founding', 'rescue'\) then/);
  assert.match(sql, /delete from public\.entitlements\nwhere source = 'founding' and starts_at is null and external_ref is null;/);
  assert.match(sql, /return query select 'trial_needed'::text/);
  for (const t of ["billing_trial_settings", "billing_trial_reminders", "billing_founding_alerts"]) {
    assert.match(sql, new RegExp(`alter table public\\.${t} enable row level security`), t);
  }
  assert.match(sql, /billing customers own or admin read/);
  assert.match(sql, /'20 14 \* \* \*'/);
  assert.doesNotMatch(sql, /entitlements admin read" on public\.entitlements\s+for select/, "no admin policy on entitlements (app reads rely on own-rows RLS)");
});


// ── Emails before a charge (billingNotices.ts) ─────────────────────────────
const RENEWS = "2028-09-01T04:00:00.000Z"; // midnight Eastern
const before = (iso: string, days: number) => new Date(Date.parse(iso) - days * 86_400_000);
const plain = (cents: number): ChargePreview => ({ firstCents: cents, laterCents: cents, currency: "usd", lower: null });

/** A run over one membership, with Stripe, the database and email as stand-ins. */
function noticeRun(over: { kind?: UpcomingCharge["kind"]; fresh?: Partial<FreshSubscription>; charge?: ChargePreview } & Partial<NoticeDeps> = {}) {
  const { kind = "yearly_renewal", fresh, charge = plain(30000), ...deps } = over;
  const item: UpcomingCharge = { user_id: "u", subscription_id: "sub_n", kind, charge_on: RENEWS };
  const log: string[] = [];
  const rows = new Map<string, "claimed" | "sent" | "alerted">();
  let now = before(RENEWS, 30);
  const all: NoticeDeps = {
    enabled: true,
    now: () => now,
    upcoming: async () => [item],
    readSubscription: async () => ({ plan: kind === "trial_card" ? "monthly" : "annual", status: kind === "trial_card" ? "trialing" : "active", chargeOn: RENEWS, canceling: false, paused: false, hasCard: true, ...fresh }),
    previewCharge: async () => charge,
    claim: async (i) => { if (rows.has(i.charge_on)) return false; rows.set(i.charge_on, "claimed"); return true; },
    finish: async (i, o) => { rows.set(i.charge_on, o); },
    release: async (i) => { rows.delete(i.charge_on); },
    send: async (_i, plan, c) => { log.push(`email ${plan} ${c.firstCents}`); return "sent"; },
    alert: async (_i, why) => { log.push(`alert ${why}`); return true; },
    ...deps,
  };
  return { log, rows, on: async (daysBefore: number) => { now = before(RENEWS, daysBefore); return runChargeNotices(all); } };
}
const count = (r: Awaited<ReturnType<typeof runChargeNotices>>) => (r.off ? "off" : Object.entries(r).filter(([k, v]) => k !== "off" && v).map(([k, v]) => `${k} ${v}`).join(", "));

await check("notice timing: the 30th or 7th day before, never under 15 or 3 full days", () => {
  const at = (kind: UpcomingCharge["kind"], d: number) => noticeTiming(kind, RENEWS, before(RENEWS, d));
  assert.deepEqual([32, 30, 29, 15, 14.99, 0.1, 0].map((d) => at("yearly_renewal", d)), ["wait", "send", "send", "send", "late", "late", "past"]);
  assert.deepEqual([9, 7, 6, 3, 2.99, 0].map((d) => at("trial_card", d)), ["wait", "send", "send", "send", "late", "past"]);
  // The daily run (14:20 UTC) on the 30th day before, whatever hour the charge is.
  assert.equal(noticeTiming("yearly_renewal", "2028-10-01T23:00:00Z", new Date("2028-09-01T14:20:00Z")), "send");
  assert.equal(noticeTiming("yearly_renewal", "2028-10-01T23:00:00Z", new Date("2028-08-31T14:20:00Z")), "wait");
});
for (const [plan, kind] of [["annual", "yearly_renewal"], ["crew_annual", "yearly_renewal"], ["founding", "trial_card"], ["monthly", "trial_card"], ["annual", "trial_card"], ["crew_monthly", "trial_card"], ["crew_annual", "trial_card"]] as const) {
  await check(`${kind}, ${plan}: sent on time, once; a missed day is caught up; too late alerts Brittany once instead`, async () => {
    const { ahead, late } = kind === "yearly_renewal" ? { ahead: 30, late: 14 } : { ahead: 7, late: 2 };
    const a = noticeRun({ kind, fresh: { plan }, charge: plain(4400) });
    assert.equal(count(await a.on(ahead + 2)), "", "not yet");
    assert.equal(count(await a.on(ahead)), "sent 1");
    assert.equal(count(await a.on(ahead - 1)), "already 1");
    assert.equal(count(await a.on(late)), "already 1", "no alert for one that went");
    assert.deepEqual(a.log, [`email ${plan} 4400`]);
    const b = noticeRun({ kind, fresh: { plan } });
    assert.equal(count(await b.on(ahead - 1)), "sent 1", "one missed day");
    const c = noticeRun({ kind, fresh: { plan } });
    assert.equal(count(await c.on(late)), "alerted 1");
    assert.equal(count(await c.on(late - 1)), "already 1");
    assert.deepEqual(c.log, ["alert late"], "never emailed late");
  });
}
await check("monthly plans get no renewal email; Stripe's version wins: set to cancel, canceled, paused, no card, another date", async () => {
  const cases: [string, Partial<FreshSubscription>][] = [
    ["canceling", { canceling: true }], ["not_active", { status: "canceled" }], ["not_active", { status: "past_due" }], ["paused", { status: "paused" }],
    ["paused", { paused: true }], ["no_card", { hasCard: false }], ["other_date", { chargeOn: "2028-10-01T04:00:00.000Z" }],
  ];
  for (const kind of ["yearly_renewal", "trial_card"] as const) {
    for (const [why, fresh] of cases) {
      for (const day of [kind === "yearly_renewal" ? 30 : 7, 1]) {
        const r = noticeRun({ kind, fresh });
        assert.equal(count(await r.on(day)), "skipped 1", `${kind} ${why}`);
        assert.deepEqual([r.log, r.rows.size], [[], 0], "no email, no alert, nothing recorded");
      }
      const base: FreshSubscription = { plan: "annual", status: kind === "trial_card" ? "trialing" : "active", chargeOn: RENEWS, canceling: false, paused: false, hasCard: true };
      assert.equal(noticeSkip({ user_id: "u", subscription_id: "s", kind, charge_on: RENEWS }, { ...base, ...fresh }), why);
    }
  }
  assert.equal(count(await noticeRun({ fresh: { plan: "monthly" } }).on(30)), "skipped 1");
  assert.equal(count(await noticeRun({ fresh: { plan: null } }).on(30)), "skipped 1", "a price that isn't ours");
});
await check("a failed send, or Stripe not answering, tries again the next day; the amount is never guessed", async () => {
  let ok = false;
  const send = noticeRun({ send: async () => (ok ? "sent" : "failed") });
  assert.equal(count(await send.on(30)), "failed 1");
  assert.equal(send.rows.size, 0);
  ok = true;
  assert.equal(count(await send.on(29)), "sent 1");
  const down = async (): Promise<never> => { throw new Error("Stripe is down"); };
  for (const dep of ["readSubscription", "previewCharge", "claim"] as const) {
    const r = noticeRun({ [dep]: down });
    assert.equal(count(await r.on(30)), "failed 1", dep);
    assert.deepEqual([r.log, r.rows.size], [[], 0]);
  }
  const threw = noticeRun({ send: down });
  assert.equal(count(await threw.on(30)), "failed 1");
  assert.equal(threw.rows.size, 0, "let go, so tomorrow tries again");
  // Too late and still no amount: Brittany hears anyway. A failed alert is tried again too.
  const late = noticeRun({ previewCharge: down });
  assert.equal(count(await late.on(10)), "alerted 1");
  const quiet = noticeRun({ alert: async () => false });
  assert.equal(count(await quiet.on(10)), "failed 1");
  assert.equal(quiet.rows.size, 0);
});
await check("an address that can't be reached alerts Brittany at once, and only once", async () => {
  const r = noticeRun({ send: async () => "unreachable" });
  assert.equal(count(await r.on(30)), "alerted 1");
  assert.equal(count(await r.on(29)), "already 1");
  assert.deepEqual(r.log, ["alert unreachable"]);
});
await check("one that breaks doesn't stop the others; a run out of time leaves the rest for tomorrow, soonest first", async () => {
  const items = ["a", "b", "c", "d", "e", "f"].map((id, i): UpcomingCharge => ({ user_id: id, subscription_id: `sub_${id}`, kind: "yearly_renewal", charge_on: before(RENEWS, i).toISOString() }));
  const sent: string[] = [];
  const base = noticeRun();
  const deps = (over: Partial<NoticeDeps>): NoticeDeps => ({
    enabled: true, now: () => before(RENEWS, 28), upcoming: async () => items,
    readSubscription: async (id) => { if (id === "sub_c") throw new Error("broken"); return { plan: "annual", status: "active", chargeOn: items.find((i) => i.subscription_id === id)!.charge_on, canceling: false, paused: false, hasCard: true }; },
    previewCharge: async () => plain(30000), claim: async () => true, finish: async () => {}, release: async () => {}, alert: async () => true,
    send: async (i) => { sent.push(i.subscription_id); return "sent"; }, ...over,
  });
  assert.equal(count(await runChargeNotices(deps({}))), "sent 5, failed 1");
  sent.length = 0;
  let t = before(RENEWS, 28).getTime();
  assert.equal(count(await runChargeNotices(deps({ now: () => new Date((t += 1000)), budgetMs: 8_000 }))).includes("left"), true);
  assert.equal(sent[0], "sub_f", "the soonest charge goes first");
  assert.equal(base.log.length, 0);
});
await check("billing off: nothing is read or sent, and the hook needs no Stripe key", async () => {
  const boom = async (): Promise<never> => { throw new Error("touched"); };
  assert.deepEqual(await runChargeNotices({ enabled: false, now: () => NOW, upcoming: boom, readSubscription: boom, previewCharge: boom, claim: boom, finish: boom, release: boom, send: boom, alert: boom }), { off: true });
  const { sendChargeNotices } = await import("@/lib/billingNotices.server");
  assert.deepEqual(await sendChargeNotices(false), { off: true });
  const hook = readFileSync("src/routes/api/public/hooks/trial-reminders.ts", "utf8");
  assert.match(hook, /const enabled = webBillingEnabled\(process\.env\);/);
  assert.match(hook, /sendChargeNotices\(enabled\)/);
});
await check("a comped membership, or a renewal that costs nothing, gets no email; a free first payment with a charge later does", async () => {
  const free = plain(0);
  assert.equal(count(await noticeRun({ charge: free }).on(30)), "skipped 1");
  assert.equal(count(await noticeRun({ kind: "trial_card", charge: free }).on(7)), "skipped 1");
  assert.equal(count(await noticeRun({ kind: "trial_card", charge: { firstCents: 0, laterCents: 3000, currency: "usd", lower: { why: "first" } } }).on(7)), "sent 1");
});
await check("how long a lower price lasts", () => {
  const on = "2028-09-01T04:00:00.000Z";
  const once = { duration: "once", months: null, end: null };
  const rep = (end: string | null, months = 3) => ({ duration: "repeating", months, end });
  const d = (cents: number) => ({ dueCents: cents, totalCents: cents });
  assert.equal(lowerPrice(d(3000), 3000, [{ duration: "forever", months: null, end: null }], on, false), null);
  assert.deepEqual(lowerPrice(d(2000), 3000, [once], on, false), { why: "first" });
  assert.deepEqual(lowerPrice(d(2400), 3000, [rep("2028-12-01T04:00:00.000Z")], on, false), { why: "until", until: "2028-12-01T04:00:00.000Z" });
  assert.deepEqual(lowerPrice(d(2400), 3000, [rep("2028-09-20T04:00:00.000Z")], on, false), { why: "first" }, "ends before the second payment");
  assert.deepEqual(lowerPrice(d(24000), 30000, [rep("2028-12-01T04:00:00.000Z")], on, true), { why: "first" }, "yearly: only the first payment falls inside it");
  assert.deepEqual(lowerPrice(d(1000), 3000, [once, rep("2028-12-01T04:00:00.000Z")], on, false), { why: "steps" });
  assert.deepEqual(lowerPrice({ dueCents: 1000, totalCents: 3000 }, 3000, [], on, false), { why: "credit" });
});
await check("Email A says what Brittany wrote, for the Flock and Kya's Crew", () => {
  const c = chargeNoticeCopy("yearly_renewal", { chargeOn: RENEWS, plan: "crew_annual", charge: plain(43900) });
  assert.equal(c.subject, "Your yearly membership renews on September 1, 2028");
  assert.deepEqual(c.body, [
    "Your yearly Kya's Crew membership renews on September 1, 2028. We'll charge $439.00 to the card you have on file, and you'll have another year in the Flock.",
    "If you'd like to stay, there's nothing you need to do. If you'd like to update your card, change your plan, or cancel, you can do that in Membership and billing any time before September 1, 2028.",
    "If you change your mind after it renews, let us know within 14 days and we'll refund that payment in full. Your birds and the care app stay free either way.",
  ]);
  assert.equal(c.button, "Manage my membership");
  assert.match(chargeNoticeCopy("yearly_renewal", { chargeOn: RENEWS, plan: "annual", charge: plain(30000) }).body[0], /^Your yearly Flock membership/);
});
await check("Email B says what Brittany wrote, and says so when later payments cost more", () => {
  const b = (plan: "monthly" | "annual" | "founding", charge: ChargePreview) => chargeNoticeCopy("trial_card", { chargeOn: RENEWS, plan, charge }).body[0].replace("Your free time in the Flock ends on September 1, 2028, and your paid membership starts that day. ", "");
  const c = chargeNoticeCopy("trial_card", { chargeOn: RENEWS, plan: "founding", charge: plain(1500) });
  assert.equal(c.subject, "Your free trial ends on September 1, 2028");
  assert.deepEqual(c.body, [
    "Your free time in the Flock ends on September 1, 2028, and your paid membership starts that day. We'll charge $15.00 to the card you have on file, then the same amount every month until you cancel.",
    "If you'd like to stay, there's nothing you need to do. If you'd rather not, cancel in Membership and billing before September 1, 2028 and you won't be charged.",
    "Your birds and the care app stay free either way.",
  ]);
  assert.match(b("annual", plain(30000)), /then the same amount every year until you cancel\.$/);
  const less = (firstCents: number, laterCents: number, lower: ChargePreview["lower"]): ChargePreview => ({ firstCents, laterCents, currency: "usd", lower });
  assert.equal(b("annual", less(25000, 30000, { why: "first" })), "We'll charge $250.00 to the card you have on file. That first payment is lower because of your discount. After that, we'll charge $300.00 every year until you cancel.");
  assert.equal(b("monthly", less(2400, 3000, { why: "until", until: "2028-12-01T05:00:00.000Z" })), "We'll charge $24.00 to the card you have on file. Your discount lasts until December 1, 2028. After that, we'll charge $30.00 every month until you cancel.");
  assert.equal(b("monthly", less(0, 3000, { why: "first" })), "Nothing will be charged that day. Your discount covers the first payment. After that, we'll charge $30.00 every month until you cancel.");
  assert.match(b("monthly", less(1000, 3000, { why: "steps" })), /later payments will be higher, up to \$30\.00 every month/);
  assert.match(b("monthly", less(1000, 3000, { why: "credit" })), /credit on your account\. After that, we'll charge \$30\.00 every month/);
  assert.match(b("monthly", less(3500, 3000, null)), /\$35\.00 to the card you have on file\. After that, we'll charge \$30\.00 every month/);
});
await check("both emails link to Membership and billing; the alert carries the Stripe id and no name or address", () => {
  for (const kind of ["yearly_renewal", "trial_card"] as const) {
    const m = buildChargeNoticeEmail(kind, { chargeOn: RENEWS, plan: "annual", charge: plain(30000), firstName: "Sam <b>Lee" });
    assert.match(m.html, /app\.thekyaproject\.com\/flock\/you\/membership/);
    assert.match(m.html, /Hi Sam,/);
    assert.match(m.html, /no unsubscribe link/);
    for (const reason of ["late", "unreachable"] as const) {
      const a = buildNoticeAlertEmail({ item: { user_id: "user-uuid", subscription_id: "sub_x", kind, charge_on: RENEWS }, reason });
      assert.match(a.text, /dashboard\.stripe\.com\/test\/subscriptions\/sub_x/);
      assert.doesNotMatch(a.text + a.html, /user-uuid|@/);
    }
  }
});
await check("Stripe's next invoice must be for this plan and date, or it counts as no answer", async () => {
  const start = Date.parse(RENEWS) / 1000;
  const fake = (lineStart: number, price: string) => noticeOps({
    subscriptions: { retrieve: async () => ({ id: "sub_n", status: "active", customer: { id: "cus" }, automatic_tax: { enabled: false }, default_payment_method: "pm", items: { data: [{ current_period_end: start, price: { id: "price_yearly", product: "p" } }] } }) },
    invoices: { createPreview: async () => ({ amount_due: 30000, total: 30000, currency: "usd", discounts: [], lines: { data: [{ period: { start: lineStart }, pricing: { price_details: { price } } }] } }) },
  } as unknown as Stripe, PRICES);
  assert.deepEqual(await fake(start, "price_yearly").previewCharge("sub_n"), plain(30000));
  await assert.rejects(fake(start + 60, "price_yearly").previewCharge("sub_n"), /isn't for this plan and date/);
  await assert.rejects(fake(start, "price_monthly").previewCharge("sub_n"), /isn't for this plan and date/, "a switch to monthly is waiting");
});

await check("a waiting switch: the email before the charge is about the plan it changes to", async () => {
  const start = Date.parse(RENEWS) / 1000;
  const ops = noticeOps({
    subscriptions: { retrieve: async () => ({ id: "sub_n", status: "active", customer: { id: "cus" }, automatic_tax: { enabled: false }, default_payment_method: "pm", items: { data: [{ current_period_end: start, price: { id: "price_yearly", product: "p" } }] },
      schedule: { status: "active", phases: [{ start_date: start - 9, items: [{ price: "price_yearly" }] }, { start_date: start, items: [{ price: "price_monthly" }] }] } }) },
    invoices: { createPreview: async () => ({ amount_due: 3000, total: 3000, currency: "usd", discounts: [], lines: { data: [{ period: { start }, pricing: { price_details: { price: "price_monthly" } } }] } }) },
  } as unknown as Stripe, PRICES);
  const sub = await ops.readSubscription("sub_n");
  assert.deepEqual([sub.plan, sub.nextPlan], ["annual", "monthly"]);
  assert.deepEqual(await ops.previewCharge("sub_n"), plain(3000));
  const c = chargeNoticeCopy("yearly_renewal", { chargeOn: RENEWS, plan: "monthly", charge: plain(3000) });
  assert.equal(c.subject, "Your membership changes to monthly on September 1, 2028");
  assert.match(c.body[0], /^Your membership changes to the Flock, monthly, on September 1, 2028\. We'll charge \$30\.00 .* the same amount every month after that until you cancel\.$/);
});
await check("Stripe won't show a waiting switch: one error report, and the email still goes out for what will be charged", async () => {
  const start = Date.parse(RENEWS) / 1000;
  const denied = Object.assign(new Error("The provided key 'rk_live_secret' does not have the required permissions"), { type: "StripePermissionError", statusCode: 403 });
  const reports: unknown[] = [];
  const asked: string[][] = [];
  const opsFor = (schedule: string | null, price: string, cents: number) => noticeOps({
    subscriptions: { retrieve: async (_: string, p: { expand: string[] }) => {
      asked.push(p.expand);
      if (p.expand.includes("schedule")) throw denied;
      return { id: "sub_n", status: "active", customer: { id: "cus" }, automatic_tax: { enabled: false }, default_payment_method: "pm", schedule, items: { data: [{ current_period_end: start, price: { id: "price_yearly", product: "p" } }] } };
    } },
    invoices: { createPreview: async () => ({ amount_due: cents, total: cents, currency: "usd", discounts: [], lines: { data: [{ period: { start }, pricing: { price_details: { price } } }] } }) },
  } as unknown as Stripe, PRICES, async (e) => { reports.push(e); });
  const none = opsFor(null, "price_yearly", 30000);
  assert.equal((await none.readSubscription("sub_n")).nextPlan, "annual");
  assert.deepEqual(await none.previewCharge("sub_n"), plain(30000));
  assert.deepEqual(asked.splice(0, 2), [["customer", "schedule"], ["customer"]]);
  assert.deepEqual(reports, [denied, denied]);
  // One is waiting: the next invoice says what it's for, so the email is right.
  const hidden = opsFor("sub_sched_1", "price_monthly", 3000);
  assert.equal((await hidden.readSubscription("sub_n")).nextPlan, "monthly");
  assert.deepEqual(await hidden.previewCharge("sub_n"), plain(3000));
});
await check("reading without the waiting switch: a second failure is thrown, and a failed report stops nothing", async () => {
  let reported = 0;
  const report = async () => { reported++; throw new Error("PostHog is down"); };
  assert.equal(await readWithSwitch(async (all) => { if (all) throw new Error("no"); return "read"; }, report), "read");
  assert.equal(reported, 1);
  await assert.rejects(readWithSwitch(async () => { throw new Error("Stripe is down"); }, report), /Stripe is down/);
  assert.equal(reported, 1, "an outage isn't a hidden switch");
  assert.equal(await readWithSwitch(async (all) => all, report), true);
  assert.equal(reported, 1, "nothing to report when it reads");
});
await check("the error report names Stripe's codes, never its message, the key or the person", async () => {
  const g = globalThis as Record<string, unknown>;
  const [realFetch, realError] = [globalThis.fetch, console.error];
  const sent: string[] = [];
  const logged: string[] = [];
  g.__KYA_FORCE_ERROR_TELEMETRY__ = true;
  globalThis.fetch = (async (_: unknown, init?: { body?: unknown }) => { sent.push(String(init?.body ?? "")); return new Response("{}"); }) as typeof fetch;
  console.error = (...a: unknown[]) => { logged.push(a.join(" ")); };
  try {
    await reportUnreadSwitch("serverfn:getYourAccount", "server_fn_middleware")(Object.assign(new Error("key rk_live_secret for cus_123"), { type: "StripePermissionError", statusCode: 403 }));
  } finally {
    delete g.__KYA_FORCE_ERROR_TELEMETRY__;
    globalThis.fetch = realFetch;
    console.error = realError;
  }
  const report = sent.find((b) => b.includes("WaitingSwitchUnread"));
  assert.ok(report, "sent");
  assert.match(report!, /StripePermissionError, 403/);
  assert.doesNotMatch(report! + logged.join(), /rk_live|cus_123/);
});
await check("free time moves a waiting switch along with the charge, and leaves everyone else as before", async () => {
  const calls: any[] = [];
  const fake = (schedule: string | null, phases: any[] = []) => ({
    subscriptions: { retrieve: async () => ({ id: "s", schedule }), update: async (_: string, p: any) => { calls.push(["sub", p]); return { id: "s" }; } },
    subscriptionSchedules: { retrieve: async () => ({ end_behavior: "release", current_phase: { start_date: 10 }, phases }), update: async (_: string, p: any) => { calls.push(["schedule", p]); } },
  }) as unknown as Stripe;
  const phase = (start_date: number, end_date: number, price: string) => ({ start_date, end_date, items: [{ price, quantity: 1 }], discounts: [{ discount: "di_1", coupon: null, promotion_code: null }] });
  const change = { trial_end: 500, proration_behavior: "none" as const, metadata: { beta_use: "u" } };
  await moveNextCharge(fake(null), "s", change);
  assert.deepEqual(calls.splice(0), [["sub", change]]);
  await moveNextCharge(fake("sch", [phase(1, 10, "old"), phase(10, 100, "crew"), phase(100, 101, "flock")]), "s", change);
  const [[, sent], meta] = calls.splice(0);
  assert.deepEqual(sent.phases.map((p: any) => [p.items[0].price, p.start_date, p.end_date, p.trial_end, p.discounts]), [["crew", 10, 500, 500, [{ discount: "di_1" }]], ["flock", undefined, 501, undefined, [{ discount: "di_1" }]]]);
  assert.deepEqual(meta, ["sub", { metadata: { beta_use: "u" } }]);
  await assert.rejects(moveNextCharge(fake("sch", [phase(10, 100, "crew")]), "s", change));
  assert.equal(calls.length, 0);
});

await check("resume after a pause pays the first invoice now; a declined card leaves it paused (found in the #628 walkthrough)", async () => {
  const calls: string[] = [];
  const fake = (invoiceStatus: string, payFails = false) => ({
    subscriptions: {
      resume: async (id: string) => { calls.push(`resume ${id}`); return { id, status: "paused", latest_invoice: "in_1" }; },
      retrieve: async (id: string) => ({ id, status: calls.includes("pay in_1") && !payFails ? "active" : "paused" }),
    },
    invoices: {
      retrieve: async () => ({ id: "in_1", status: invoiceStatus }),
      finalizeInvoice: async () => { calls.push("finalize in_1"); },
      pay: async (id: string) => { calls.push(`pay ${id}`); if (payFails) throw new Error("card_declined"); },
    },
  }) as never;
  const a = await resumeAndCharge(fake("open"), "sub_1");
  assert.equal(a.status, "active");
  assert.deepEqual(calls, ["resume sub_1", "pay in_1"]);
  calls.length = 0;
  await resumeAndCharge(fake("draft"), "sub_1");
  assert.deepEqual(calls, ["resume sub_1", "finalize in_1", "pay in_1"], "a draft invoice is finalized, then paid");
  calls.length = 0;
  const b = await resumeAndCharge(fake("open", true), "sub_1");
  assert.equal(b.status, "paused", "declined: still paused, no throw");
  calls.length = 0;
  await resumeAndCharge(fake("paid"), "sub_1");
  assert.deepEqual(calls, ["resume sub_1"], "an invoice already paid isn't charged twice");
  assert.match(readFileSync("src/lib/billingWebhook.server.ts", "utf8"), /resume: async \(id\) => \(await resumeAndCharge\(stripe, id\)\)/);
});


// ── Joining with billing ON: the whole path, Stripe and the database stubbed ──
// (Staging and previews run with billing off, so the Free-user regression only
// sees "isn't open yet"; these keep the billing-on join covered automatically.)
function trialDeps(over: Partial<StartTrialDeps> = {}) {
  const created: { params: ReturnType<typeof import("@/lib/billingTrials").trialSubscriptionParams>; key: string }[] = [];
  const recorded: SubscriptionLike[] = [];
  const linked: [string, string][] = [];
  const deps: StartTrialDeps = {
    allowed: async () => true,
    barred: async () => false,
    storeMember: async () => false,
    stripeRows: async () => [],
    trialContext: async () => ({ settings: { ...DEFAULT_TRIAL_SETTINGS, seasonJoinsUntil: "2027-06-01T04:00:00Z" }, foundingOpen: false, foundingTaken: 0, rescueRedemptionId: null, rescueMonths: null, rescuePending: false, coveredUntil: null }),
    findPromotionCode: async (code) => (code === "BLACKFRIDAY" ? "promo_bf" : null),
    priceId: (plan) => ({ founding: "price_founding", monthly: "price_monthly", annual: "price_yearly", crew_monthly: "price_crew_monthly", crew_annual: "price_crew_yearly" })[plan],
    customerFor: async () => "cus_join",
    customerSubscriptions: async () => [],
    priceCents: async (id) => ({ price_founding: 1500, price_monthly: 3000, price_yearly: 30000, price_crew_monthly: 4500, price_crew_yearly: 43900 })[id] ?? null,
    cancelSubscription: async () => {},
    dropDuplicate: async () => {},
    createSubscription: async (params, key) => {
      created.push({ params, key });
      return sub({ id: "sub_join", status: "trialing", trial_end: params.trial_end, price: params.items[0].price, metadata: params.metadata });
    },
    recordRow: async (s) => { recorded.push(s); },
    linkRescue: async (r, s) => { linked.push([r, s]); },
    holdBeta: async () => true,
    releaseBeta: async () => {},
    now: () => new Date("2027-03-01T15:00:30Z"),
    ...over,
  };
  return { deps, created, recorded, linked };
}
await check("billing on: joining starts a no-card Stripe trial, writes the row, and the member is in", async () => {
  const t = trialDeps();
  const r = await runMembershipTrial(t.deps, { userId: "user_join", choice: "monthly" });
  assert.deepEqual(r, { ok: true, status: "trialing", trialEnd: "2027-09-01T15:00:00.000Z", plan: "monthly", promoApplied: false });
  assert.equal(t.created.length, 1);
  const p = t.created[0].params;
  assert.equal("default_payment_method" in p, false, "no card asked for");
  assert.deepEqual(p.trial_settings, { end_behavior: { missing_payment_method: "pause" } });
  assert.equal(p.customer, "cus_join");
  assert.equal(t.created[0].key, "flock-trial-user_join-" + Date.parse("2027-09-01T15:00:00Z"), "the same for requests sent together");
  assert.equal(t.recorded.length, 1, "the row is written at once, before the webhook");
  const row = subscriptionRow(t.recorded[0], PRICES, NOW);
  assert.ok(row.ok && grantsAccess(row.row.status, row.row.currentPeriodEnd, NOW), "that row gives Flock access");
});
await check("a founder with no founding price set: refused before Stripe, never moved to another price", async () => {
  const w = trialDeps({ priceId: (plan) => (plan === "founding" ? null : `price_${plan}`) });
  const context = w.deps.trialContext;
  w.deps.trialContext = async () => ({ ...(await context()), foundingOpen: true, foundingTaken: 1 });
  assert.deepEqual(await joinOffer(w.deps, { choice: "monthly" }), { ok: false, reason: "unavailable" });
  assert.deepEqual(await runMembershipTrial(w.deps, { userId: "user_join", choice: "monthly" }), { ok: false, reason: "unavailable" });
  assert.equal(w.created.length, 0);
});
await check("the confirmation says what then starts: the same plan, price, length and end date", async () => {
  const w = trialDeps();
  const o = await joinOffer(w.deps, { choice: "crew_annual" });
  assert.deepEqual(o, { ok: true, offer: { plan: "crew_annual", cents: 43900, trialEnd: "2027-09-01T15:00:00.000Z", length: { kind: "months", count: 6 }, rescue: null, promo: null, beta: null, gift: null } });
  assert.equal(w.created.length + w.recorded.length, 0, "reading it starts nothing");
  if (!o.ok) return;
  // Confirmed a few minutes later, in another minute: still the date they read.
  const later = trialDeps({ now: () => new Date("2027-03-01T15:09:30Z") });
  const r = await runMembershipTrial(later.deps, { userId: "u", choice: "crew_annual", shown: o.offer });
  assert.ok(r.ok && r.plan === "crew_annual" && r.trialEnd === o.offer.trialEnd);
  // After the opening season: 14 days, said as 14 days.
  const after = trialDeps({ trialContext: async () => ({ settings: DEFAULT_TRIAL_SETTINGS, foundingOpen: false, foundingTaken: 0, rescueRedemptionId: null, rescueMonths: null, rescuePending: false, coveredUntil: null }) });
  const short = await joinOffer(after.deps, { choice: "monthly" });
  assert.ok(short.ok && short.offer.trialEnd === "2027-03-15T15:00:00.000Z");
  assert.deepEqual(short.ok && short.offer.length, { kind: "days", count: 14 });
  // The trial changed between reading and confirming: nothing starts.
  assert.deepEqual(await runMembershipTrial(after.deps, { userId: "u", choice: "crew_annual", shown: o.offer }), { ok: false, reason: "changed" });
  assert.equal(after.created.length, 0);
});
await check("a gift they redeemed first: the whole trial, then the whole gift, with both dates shown before anything starts", async () => {
  const at = async (more: Partial<TrialContext>, choice: "monthly" | "crew_annual" = "monthly") => {
    const o = await joinOffer(trialDeps({ trialContext: async () => ({ settings: { ...DEFAULT_TRIAL_SETTINGS, seasonJoinsUntil: "2027-06-01T04:00:00Z" }, foundingOpen: false, foundingTaken: 0, rescueRedemptionId: null, rescueMonths: null, rescuePending: false, coveredUntil: null, ...more }) }).deps, { choice });
    return o.ok ? [o.offer.trialEnd, o.offer.gift?.end ?? null] : o.reason;
  };
  // Joining March 1, 2027 at 10 AM Eastern, six months' trial: the same trial with and without a gift.
  const trial = "2027-09-01T15:00:00.000Z";
  assert.deepEqual(await at({}), [trial, null]);
  assert.deepEqual(await at({ giftMonths: [6] }), [trial, "2028-03-01T16:00:00.000Z"], "11 AM in New York on both days");
  assert.deepEqual(await at({ giftMonths: [12] }), [trial, "2028-09-01T15:00:00.000Z"]);
  assert.deepEqual(await at({ giftMonths: [6, 12] }), [trial, "2029-03-01T16:00:00.000Z"], "two gifts, one after the other");
  assert.deepEqual(await at({ giftMonths: [12], foundingOpen: true, foundingTaken: 3 }), [trial, "2028-09-01T15:00:00.000Z"], "a founder");
  assert.deepEqual(await at({ giftMonths: [12], beta: { useId: "b", months: 12, problem: null } }), ["2028-03-01T15:00:00.000Z", "2029-03-01T15:00:00.000Z"], "a beta year");
  assert.deepEqual(await at({ giftMonths: [6], rescueRedemptionId: "r", rescueMonths: 6 }), ["2028-03-01T15:00:00.000Z", "2028-09-01T14:00:00.000Z"], "the trial and the rescue's months");
  // A month with no 31st, and across the clock change, as the database adds them.
  assert.equal(giftsEnd(new Date("2027-08-31T16:00:00Z"), [6]).toISOString(), "2028-02-29T17:00:00.000Z");
});
await check("a gift holder who hasn't joined gets one page with nothing to choose or buy; a founder keeps theirs", () => {
  const base = { enabled: true as const, foundingPriceOpen: false, prices: {}, foundingSpot: null, trialEnd: "2027-09-01T15:00:00Z", trialUsed: false, subscription: null };
  assert.deepEqual(cardStep({ ...base, giftWaiting: true }, false), { kind: "gift" });
  assert.equal(cardStep({ ...base, giftWaiting: false }, false).kind, "start");
  assert.equal(cardStep({ ...base, giftWaiting: true, foundingPriceOpen: true }, false).kind, "start");
  assert.equal(cardStep({ ...base, giftWaiting: true, beta: { months: 12 } }, false).kind, "beta", "the code's page names the gift's dates too");
  assert.equal(cardStep({ ...base, giftWaiting: true, trialUsed: true }, false).kind, "start");
  assert.equal(cardStep({ ...base, giftWaiting: true }, true).kind, "hidden", "never in the apps");
});
await check("chapter events left without a host: the email says what's needed and never who; a failure still tells Brittany", async () => {
  const ev = { event_id: "e1", title: "Toy night", starts_at: "2027-03-10T00:00:00Z", region_name: "Great Lakes", online: true, going: 4, has_host: false };
  const run = async (release: () => Promise<(typeof ev)[]>, fail = false) => {
    const sent: unknown[] = [], logs: string[] = [];
    await releaseEvents({ release, email: async (e) => { if (fail) throw new Error("not sent"); sent.push(e); }, logError: (l) => logs.push(l) }, "u1");
    return { sent, logs };
  };
  assert.deepEqual(await run(async () => []), { sent: [], logs: [] }, "nothing to do, no email");
  assert.deepEqual((await run(async () => [ev])).sent, [[ev]]);
  const broke = await run(async () => { throw new Error("down"); });
  assert.deepEqual([broke.sent, broke.logs.length], [[null], 1], "the deletion goes on, and she checks by hand");
  assert.match((await run(async () => [ev], true)).logs[0], /e1/);
  const mail = buildHostlessEventsEmail([ev]);
  assert.equal(mail.subject, "A chapter event needs someone to take over");
  assert.match(mail.text, /Toy night\nTue, Mar 9, 7:00 PM EST · Great Lakes · 4 going\nIt needs a host and a new meeting link\./);
  assert.match(buildHostlessEventsEmail([{ ...ev, has_host: true }]).text, /It has a host, but needs a new meeting link/);
  assert.match(buildHostlessEventsEmail(null).text, /we couldn't check/);
  const account = readFileSync("src/lib/account.functions.ts", "utf8");
  assert.ok(account.indexOf("releaseEventsForDeletion(userId)") > account.indexOf("deleteAccountMedia(") && account.indexOf("releaseEventsForDeletion(userId)") < account.indexOf('from("profiles").delete()'), "before the profile, which has the name to take out");
});
await check("the confirmation gives founders and adopters what they were promised, and says when a code doesn't work", async () => {
  const f = trialDeps({ trialContext: async () => ({ settings: DEFAULT_TRIAL_SETTINGS, foundingOpen: true, foundingTaken: 3, rescueRedemptionId: null, rescueMonths: null, rescuePending: false, coveredUntil: null }) });
  const fo = await joinOffer(f.deps, { choice: "monthly" });
  assert.ok(fo.ok && fo.offer.plan === "founding" && fo.offer.cents === 1500);
  const r = trialDeps({ stripeRows: async () => [{ status: "canceled", current_period_end: "2026-01-01T00:00:00Z" }], trialContext: async () => ({ settings: DEFAULT_TRIAL_SETTINGS, foundingOpen: false, foundingTaken: 0, rescueRedemptionId: "red_1", rescueMonths: 6, rescuePending: false, coveredUntil: null }) });
  const ro = await joinOffer(r.deps, { choice: "monthly" });
  assert.ok(ro.ok && ro.offer.rescue && ro.offer.trialEnd === "2027-09-01T15:00:00.000Z");
  const p = trialDeps();
  const promo = async (code: string) => { const x = await joinOffer(p.deps, { choice: "monthly", promo: code }); return x.ok ? x.offer.promo : x.reason; };
  assert.deepEqual([await promo("BLACKFRIDAY"), await promo("NOPE")], ["applied", "bad"]);
  for (const [over, reason] of [[{ allowed: async () => false }, "off"], [{ storeMember: async () => true }, "store_member"], [{ priceCents: async () => null }, "unavailable"],
    [{ stripeRows: async () => [{ status: "trialing" as const, current_period_end: null }] }, "on_file"]] as [Partial<StartTrialDeps>, string][]) {
    assert.deepEqual(await joinOffer(trialDeps(over).deps, { choice: "monthly" }), { ok: false, reason });
  }
});
await check("two confirmations at the same moment make one membership, and a founder keeps their price", async () => {
  // Stripe as it behaves: one key, one subscription; the same key with a different request is refused.
  type S = { id: string; status: string; created: number };
  const subs: S[] = [], keys = new Map<string, { body: string; id: string }>(), dropped: string[] = [], recorded: string[] = [];
  const at = (iso: string) => trialDeps({
    now: () => new Date(iso),
    customerSubscriptions: async () => { const seen = [...subs]; await null; return seen; },
    createSubscription: async (params, key) => {
      const body = JSON.stringify(params), had = keys.get(key);
      if (had && had.body !== body) throw new Error("idempotency_error");
      const id = had?.id ?? `sub_${subs.length + 1}`;
      if (!had) { keys.set(key, { body, id }); subs.push({ id, status: "trialing", created: subs.length }); }
      return sub({ id, status: "trialing", trial_end: params.trial_end, price: params.items[0].price });
    },
    dropDuplicate: async (id) => { dropped.push(id); subs.find((s) => s.id === id)!.status = "canceled"; },
    recordRow: async (s) => { recorded.push(s.id); },
  }).deps;
  const open = () => subs.filter((s) => s.status === "trialing").map((s) => s.id);
  const shown = { plan: "monthly" as const, trialEnd: "2027-09-01T15:00:00.000Z" };
  // A double tap either side of a minute.
  const twice = await Promise.all(["2027-03-01T15:00:59Z", "2027-03-01T15:01:00Z"].map((n) => runMembershipTrial(at(n), { userId: "u", choice: "monthly", shown })));
  assert.ok(twice.every((r) => r.ok));
  assert.deepEqual([open(), dropped], [["sub_1"], []], "the same request twice is one subscription");
  // The Flock in one tab and Kya's Crew in another.
  subs.length = 0; keys.clear();
  const two = await Promise.all([{ choice: "monthly" as const, shown }, { choice: "crew_annual" as const, shown: { ...shown, plan: "crew_annual" as const } }].map((x) => runMembershipTrial(at("2027-03-01T15:00:00Z"), { userId: "u", ...x })));
  assert.deepEqual([two[0].ok, two[1], open()], [true, { ok: false, reason: "on_file" }, ["sub_1"]]);
  // Two tabs opened minutes apart, confirmed in the same second.
  subs.length = 0; keys.clear(); recorded.length = 0;
  const apart = await Promise.all(["2027-09-01T15:00:00.000Z", "2027-09-01T15:04:00.000Z"].map((trialEnd) => runMembershipTrial(at("2027-03-01T15:04:00Z"), { userId: "u", choice: "monthly", shown: { ...shown, trialEnd } })));
  assert.equal(apart.filter((r) => r.ok).length, 1);
  assert.deepEqual([open(), dropped, recorded], [["sub_1"], ["sub_2"], ["sub_1"]], "the first one stays");
  // Ending a duplicate founding membership doesn't give up the founding price.
  const gone = (metadata: Record<string, string>) => { const r = subscriptionRow(sub({ id: "sub_2", status: "canceled", price: PRICES.founding!, metadata }), PRICES, NOW); return r.ok && r.row.plan; };
  assert.deepEqual([gone({}), gone({ kind: "flock_duplicate" })], ["founding", "monthly"]);
});
await check("the join page starts nothing itself: only the confirmation does", () => {
  const page = readFileSync("src/routes/_authenticated/flock.join.tsx", "utf8"), step = readFileSync("src/components/flock/BillingCardStep.tsx", "utf8"), confirm = readFileSync("src/components/flock/JoinConfirm.tsx", "utf8");
  assert.doesNotMatch(page + step, /startMembershipTrial/);
  assert.equal(confirm.match(/startFn\(/g)?.length, 1);
  assert.match(confirm, /shown: \{ plan: offer\.plan, trialEnd: offer\.trialEnd \}/);
});
await check("billing on: founders, rescue codes and promo codes through the join path", async () => {
  const f = trialDeps({ trialContext: async () => ({ settings: DEFAULT_TRIAL_SETTINGS, foundingOpen: true, foundingTaken: 3, rescueRedemptionId: null, rescueMonths: null, rescuePending: false, coveredUntil: null }) });
  const fr = await runMembershipTrial(f.deps, { userId: "u", choice: "annual", promo: "BLACKFRIDAY" });
  assert.ok(fr.ok && fr.plan === "founding" && !fr.promoApplied, "founder: $15 price, the code ignored");
  assert.equal(f.created[0].params.items[0].price, "price_founding");
  assert.equal("discounts" in f.created[0].params, false);
  const r = trialDeps({ trialContext: async () => ({ settings: DEFAULT_TRIAL_SETTINGS, foundingOpen: false, foundingTaken: 0, rescueRedemptionId: "red_1", rescueMonths: 6, rescuePending: false, coveredUntil: null }) });
  const rr = await runMembershipTrial(r.deps, { userId: "u", choice: "crew_annual" });
  assert.ok(rr.ok && rr.plan === "monthly" && rr.trialEnd === "2027-09-15T15:00:00.000Z", "rescue: the 14-day trial and 6 months, on the regular plan");
  assert.equal((r.created[0].params.metadata as Record<string, string>).rescue_redemption, "red_1");
  assert.deepEqual(r.linked, [["red_1", "sub_join"]], "the approval is linked to the trial");
  const p = trialDeps();
  const pr = await runMembershipTrial(p.deps, { userId: "u", choice: "crew_monthly", promo: "BLACKFRIDAY" });
  assert.ok(pr.ok && pr.promoApplied);
  assert.deepEqual(p.created[0].params.discounts, [{ promotion_code: "promo_bf" }]);
  const bad = trialDeps();
  assert.deepEqual(await runMembershipTrial(bad.deps, { userId: "u", choice: "monthly", promo: "NOPE" }), { ok: false, reason: "bad_promo" });
  assert.equal(bad.created.length, 0);
});
await check("the join path never makes a second subscription, and does nothing with billing off", async () => {
  const off = trialDeps({ allowed: async () => false });
  assert.deepEqual(await runMembershipTrial(off.deps, { userId: "u", choice: "monthly" }), { ok: false, reason: "off" });
  assert.equal(off.created.length + off.recorded.length, 0, "billing off: nothing in Stripe, nothing written");
  const live = trialDeps({ stripeRows: async () => [{ status: "paused", current_period_end: null }] });
  assert.deepEqual(await runMembershipTrial(live.deps, { userId: "u", choice: "monthly" }), { ok: false, reason: "on_file" });
  const stripeOnly = trialDeps({ customerSubscriptions: async () => [{ status: "trialing" }] });
  assert.deepEqual(await runMembershipTrial(stripeOnly.deps, { userId: "u", choice: "monthly" }), { ok: false, reason: "on_file" }, "the webhook hasn't written the row yet: still no second one");
  const used = trialDeps({ stripeRows: async () => [{ status: "canceled", current_period_end: "2026-01-01T00:00:00Z" }] });
  assert.deepEqual(await runMembershipTrial(used.deps, { userId: "u", choice: "monthly" }), { ok: false, reason: "trial_used" });
  const noPrice = trialDeps({ priceId: () => null });
  assert.deepEqual(await runMembershipTrial(noPrice.deps, { userId: "u", choice: "monthly" }), { ok: false, reason: "unavailable" });
  const boom = trialDeps({ createSubscription: async () => { throw new Error("stripe down"); } });
  assert.deepEqual(await runMembershipTrial(boom.deps, { userId: "u", choice: "monthly" }), { ok: false, reason: "error" });
});
await check("the server function and the join screen use these, not their own copies", () => {
  const fns = readFileSync("src/lib/billing.functions.ts", "utf8");
  assert.match(fns, /const r = await runMembershipTrial\(/);
  assert.match(fns, /if \(r\.ok\) await \(await import\("\.\/freeTime\.server"\)\)\.settleFreeTimeQuietly\(ctx\.userId\)/, "a waiting gift moves the charge at once");
  assert.doesNotMatch(fns, /trialSubscriptionParams\(/, "the trial's settings are built only in runMembershipTrial");
  assert.match(fns, /return joinOffer\(/);
});

// ── Refunds (Dec 23, 2026) ─────────────────────────────────────────────────
/** One paid membership with a March payment (in_mar, ch_mar) and an older February one. */
function refundDeps(over: Partial<SubscriptionLike> & { price?: string } = {}, customers?: Record<string, string>) {
  const subs = { sub_1: sub({ status: "active", trial_end: null, ...over }) };
  const f = fakeDeps(subs, customers);
  const charge = (id: string, invoiceId: string): RefundedCharge => ({
    chargeId: id, fullyRefunded: false, amountCents: 3000, amountRefundedCents: 0, currency: "usd", refunds: [], invoiceId, subscriptionId: "sub_1",
  });
  const charges: Record<string, RefundedCharge> = { ch_mar: charge("ch_mar", "in_mar"), ch_feb: charge("ch_feb", "in_feb") };
  const canceled: string[] = [];
  const emails: RefundAlert[] = [];
  f.deps.readRefundedCharge = async (id) => charges[id];
  f.deps.latestPeriodInvoice = async () => "in_mar";
  f.deps.cancelNow = async (id) => {
    canceled.push(id);
    subs.sub_1 = { ...subs.sub_1, status: "canceled", ended_at: Math.floor(Date.now() / 1000) - 1 };
  };
  f.deps.alertRefund = async (a) => { if (!emails.some((e) => e.refundId === a.refundId)) emails.push(a); };
  const refund = (id: string, cents: number) => {
    const c = charges[id];
    c.amountRefundedCents += cents;
    c.refunds.push({ id: `re_${id}_${c.refunds.length + 1}`, amountCents: cents });
    c.fullyRefunded = c.amountRefundedCents >= c.amountCents;
  };
  const send = (evt: string, id = "ch_mar") => handleBillingEvent(ev(evt, "charge.refunded", { id, customer: "cus_1" }), f.deps);
  return { f, subs, charges, canceled, emails, refund, send };
}

await check("a full refund cancels now: access ends today, not at the end of the paid period", async () => {
  const t = refundDeps();
  t.refund("ch_mar", 3000);
  assert.deepEqual(await t.send("evt_r1"), { handled: "refund", outcome: "canceled", subscription: "sub_1" });
  assert.deepEqual(t.canceled, ["sub_1"]);
  const row = t.f.rows[0].row;
  assert.equal(row.status, "canceled");
  assert.equal(row.willRenew, false);
  assert.ok(new Date(row.currentPeriodEnd!).getTime() <= Date.now(), "the row's end is when it was canceled");
  assert.equal(grantsAccess(row.status, row.currentPeriodEnd, new Date()), false);
  assert.equal(t.emails.length, 0);
});
await check("one partial refund: membership kept, one email per refund", async () => {
  const t = refundDeps();
  t.refund("ch_mar", 1000);
  assert.deepEqual(await t.send("evt_p1"), { handled: "refund", outcome: "kept", subscription: "sub_1" });
  assert.deepEqual(t.canceled, []);
  assert.equal(t.f.rows[0].row.status, "active");
  assert.deepEqual(t.emails.map((e) => [e.refundId, e.why, e.refundCents]), [["re_ch_mar_1", "partial", 1000]]);
  t.refund("ch_mar", 500);
  await t.send("evt_p2");
  assert.deepEqual(t.emails.map((e) => e.refundId), ["re_ch_mar_1", "re_ch_mar_2"], "the first refund isn't emailed again");
});
await check("partial refunds that add up to the full amount cancel", async () => {
  const t = refundDeps();
  t.refund("ch_mar", 1000);
  await t.send("evt_s1");
  t.refund("ch_mar", 2000);
  assert.equal((await t.send("evt_s2") as { outcome?: string }).outcome, "canceled");
  assert.deepEqual(t.canceled, ["sub_1"]);
  assert.equal(t.emails.length, 1, "only the first, partial one");
  // The first event arriving late finds it canceled: no second email or cancel.
  assert.equal((await t.send("evt_s0") as { outcome?: string }).outcome, "already_ended");
  assert.equal(t.emails.length, 1);
});
await check("a full refund of an older payment: membership kept, emailed", async () => {
  const t = refundDeps();
  t.refund("ch_feb", 3000);
  assert.equal((await t.send("evt_o", "ch_feb") as { outcome?: string }).outcome, "kept");
  assert.deepEqual(t.canceled, []);
  assert.deepEqual(t.emails.map((e) => e.why), ["older_payment"]);
});
await check("a founding membership and Kya's Crew are canceled the same way; founding is recorded canceled, which forfeits the price", async () => {
  const t = refundDeps({ price: "price_founding" });
  t.refund("ch_mar", 3000);
  await t.send("evt_f1");
  assert.equal(t.f.rows[0].row.plan, "founding");
  assert.equal(t.f.rows[0].row.status, "canceled");
  assert.match(readFileSync("supabase/migrations/20261130150000_billing_trial_first.sql", "utf8"),
    /if p_plan = 'founding' and p_status = 'canceled' then\s+update public\.founding_claims set forfeited_at = coalesce\(forfeited_at, now\(\)\)/);
  const c = refundDeps({ price: "price_crew" });
  c.f.deps.prices = { ...PRICES, crew_monthly: "price_crew" };
  c.refund("ch_mar", 3000);
  assert.equal((await c.send("evt_c1") as { outcome?: string }).outcome, "canceled");
});
await check("gift refunds, other invoices, other prices and unknown customers change nothing", async () => {
  const t = refundDeps();
  assert.equal((await handleBillingEvent(ev("evt_g", "charge.refunded", { id: "ch_gift", customer: null }), t.f.deps)).handled, "ignored");
  assert.equal(t.f.events.size, 0, "a gift isn't even claimed here");
  t.charges.ch_x = { ...t.charges.ch_mar, chargeId: "ch_x", fullyRefunded: true, invoiceId: null, subscriptionId: null };
  assert.equal((await t.send("evt_x1", "ch_x")).handled, "ignored");
  const other = refundDeps({ price: "price_not_ours" });
  other.refund("ch_mar", 3000);
  assert.equal((await other.send("evt_x2")).handled, "ignored");
  const unknown = refundDeps({}, {});
  unknown.refund("ch_mar", 3000);
  assert.deepEqual(await unknown.send("evt_x3"), { handled: "ignored", why: "unknown customer" });
  assert.equal(unknown.f.events.get("evt_x3")?.done, true);
  for (const x of [t, other, unknown]) { assert.deepEqual(x.canceled, []); assert.equal(x.emails.length, 0); assert.equal(x.f.rows.length, 0); }
});
await check("the same refund event twice does nothing the second time", async () => {
  const t = refundDeps();
  t.refund("ch_mar", 3000);
  await t.send("evt_twice");
  assert.deepEqual(await t.send("evt_twice"), { handled: "duplicate" });
  assert.deepEqual(t.canceled, ["sub_1"]);
});
await check("an already canceled subscription counts as done", async () => {
  const t = refundDeps({ status: "canceled", ended_at: unix("2027-02-20T00:00:00Z") });
  t.refund("ch_mar", 3000);
  assert.equal((await t.send("evt_done") as { outcome?: string }).outcome, "already_ended");
  assert.deepEqual(t.canceled, []);
  assert.equal(t.f.rows[0].row.status, "canceled");
  // Canceled between the read and the cancel: Stripe says "no such subscription".
  const { refundOps } = await import("@/lib/billingStripeOps");
  const stripe = (code: string) => ({ subscriptions: { cancel: async () => { throw Object.assign(new Error(code), { code }); } } }) as unknown as Stripe;
  await refundOps(stripe("resource_missing")).cancelNow("sub_1");
  await assert.rejects(refundOps(stripe("api_error")).cancelNow("sub_1"));
});
await check("Stripe, the database or the email failing partway: unfinished, and the retry completes it once", async () => {
  type T = ReturnType<typeof refundDeps>;
  const breaks: [string, number, (t: T) => () => void][] = [
    ["reading the charge", 3000, (t) => { const o = t.f.deps.readRefundedCharge; t.f.deps.readRefundedCharge = async () => { throw new Error("stripe down"); }; return () => { t.f.deps.readRefundedCharge = o; }; }],
    ["listing invoices", 3000, (t) => { const o = t.f.deps.latestPeriodInvoice; t.f.deps.latestPeriodInvoice = async () => { throw new Error("stripe down"); }; return () => { t.f.deps.latestPeriodInvoice = o; }; }],
    ["canceling", 3000, (t) => { const o = t.f.deps.cancelNow; t.f.deps.cancelNow = async () => { throw new Error("stripe down"); }; return () => { t.f.deps.cancelNow = o; }; }],
    ["saving after the cancel", 3000, (t) => { const o = t.f.deps.record; t.f.deps.record = async (u, r) => { if (r.status === "canceled") throw new Error("db down"); return o(u, r); }; return () => { t.f.deps.record = o; }; }],
    ["the email", 1000, (t) => { const o = t.f.deps.alertRefund; t.f.deps.alertRefund = async () => { throw new Error("brevo down"); }; return () => { t.f.deps.alertRefund = o; }; }],
  ];
  for (const [what, cents, breakIt] of breaks) {
    const t = refundDeps();
    t.refund("ch_mar", cents);
    const fix = breakIt(t);
    await assert.rejects(t.send("evt_retry"), undefined, what);
    assert.equal(t.f.events.get("evt_retry")?.done, false, `${what}: left unfinished, so Stripe retries`);
    fix();
    assert.equal((await t.send("evt_retry")).handled, "refund", what);
    assert.equal(t.f.rows[0].row.status, cents === 3000 ? "canceled" : "active", what);
    assert.equal(t.canceled.length, cents === 3000 ? 1 : 0, what);
    assert.equal(t.emails.length, cents === 3000 ? 0 : 1, what);
  }
});
await check("a cancel Stripe doesn't confirm is never reported as done", async () => {
  const t = refundDeps();
  t.refund("ch_mar", 3000);
  t.f.deps.cancelNow = async () => {};
  await assert.rejects(t.send("evt_nc"));
  assert.equal(t.f.events.get("evt_nc")?.done, false);
});
await check("the latest paid period: not a $0 trial invoice, a plan-change difference or another subscription's", () => {
  const line = (proration: boolean, subscription = "sub_1") => ({ parent: { subscription_item_details: { proration, subscription } } });
  assert.equal(paidForPeriod({ amount_paid: 3000, lines: { data: [line(false)] } }, "sub_1"), true);
  assert.equal(paidForPeriod({ amount_paid: 27000, lines: { data: [line(true), line(false)] } }, "sub_1"), true, "monthly to yearly");
  assert.equal(paidForPeriod({ amount_paid: 0, lines: { data: [line(false)] } }, "sub_1"), false);
  assert.equal(paidForPeriod({ amount_paid: 700, lines: { data: [line(true)] } }, "sub_1"), false);
  assert.equal(paidForPeriod({ amount_paid: 3000, lines: { data: [line(false, "sub_2")] } }, "sub_1"), false);
});
await check("the refund email: what was refunded, still active, Stripe ids and no name or email", () => {
  const base = { refundId: "re_1", refundCents: 1000, chargeId: "ch_1", chargeCents: 3000, chargeRefundedCents: 1500, currency: "usd", invoiceId: "in_1", subscriptionId: "sub_1", subscriptionStatus: "active" };
  const partial = buildRefundKeptEmail({ ...base, why: "partial" });
  assert.equal(partial.subject, "A refund went through, and the membership is still active");
  assert.match(partial.text, /\$10\.00 was refunded on a \$30\.00 membership payment \(\$15\.00 refunded so far\)/);
  for (const id of ["re_1", "ch_1", "in_1", "sub_1"]) assert.ok(partial.text.includes(id), id);
  assert.doesNotMatch(partial.text, /@/);
  assert.match(buildRefundKeptEmail({ ...base, why: "older_payment", test: true }).text, /wasn't the payment for the latest paid period/);
  const server = readFileSync("src/lib/billingWebhook.server.ts", "utf8");
  assert.doesNotMatch(server.slice(server.indexOf("alertRefund:")), /getUserById/, "the member's email is never looked up");
});


await check("rescue: nothing starts while the code is being checked; once approved, they get their months whatever came before", async () => {
  const at = (over: Partial<TrialContext>, more = {}) => trialDeps({ trialContext: async () => ({ settings: DEFAULT_TRIAL_SETTINGS, foundingOpen: false, foundingTaken: 0, rescueRedemptionId: null, rescueMonths: null, rescuePending: false, coveredUntil: null, ...over }), ...more });
  const run = (d: ReturnType<typeof trialDeps>) => runMembershipTrial(d.deps, { userId: "u1", choice: "monthly" });
  const waiting = at({ rescuePending: true });
  assert.deepEqual(await run(waiting), { ok: false, reason: "rescue_pending" });
  assert.equal(waiting.created.length, 0);
  const approved = { rescueRedemptionId: "r1", rescueMonths: 6 };
  const row = (status: string) => [{ status, current_period_end: "2027-01-01T00:00:00Z" }];
  for (const status of ["canceled", "paused"]) {
    const ended: string[] = [];
    const d = at(approved, { stripeRows: async () => row(status), customerSubscriptions: async () => [{ id: "sub_old", status }], cancelSubscription: async (id: string) => { ended.push(id); } });
    const r = await run(d);
    assert.ok(r.ok && r.trialEnd === "2027-09-01T15:00:00.000Z", `${status}: the partner's months, and no second trial`);
    assert.equal(d.created.length, 1);
    assert.deepEqual(ended, status === "paused" ? ["sub_old"] : [], "one membership at a time");
  }
  for (const status of ["trialing", "active", "past_due"]) {
    const d = at(approved, { stripeRows: async () => [{ status, current_period_end: "2999-01-01T00:00:00Z" }] });
    assert.deepEqual(await run(d), { ok: false, reason: "on_file" }, "extended instead (freeTime.ts)");
    const s = at(approved, { customerSubscriptions: async () => [{ id: "sub_1", status }] });
    assert.deepEqual(await run(s), { ok: false, reason: "on_file" });
  }
  const store = at({ ...approved, returning: true });
  const sr = await run(store);
  assert.ok(sr.ok && sr.trialEnd === "2027-09-01T15:00:00.000Z", "after an Apple or Google membership too");
  const fresh = await joinOffer(at(approved).deps, { choice: "monthly" });
  assert.ok(fresh.ok);
  assert.deepEqual(fresh.offer.rescue, { months: 6, regular: { kind: "days", count: 14 } }, "the confirmation says what's added to what");
  const back = await joinOffer(at(approved, { stripeRows: async () => row("canceled") }).deps, { choice: "monthly" });
  assert.ok(back.ok);
  assert.deepEqual(back.offer.rescue, { months: 6, regular: null });
  const paused = at({}, { stripeRows: async () => row("paused") });
  assert.deepEqual(await run(paused), { ok: false, reason: "on_file" }, "no rescue: a paused member still adds a card");
});
await check("rescue: Membership asks for no card or payment before the free months are used", () => {
  const state = { enabled: true as const, foundingPriceOpen: false, foundingSpot: null, prices: {}, trialEnd: null, trialUsed: true, subscription: null };
  const sub = (status: string) => ({ plan: "monthly", status, current_period_end: null, trial_end: null, starts_at: null, will_renew: true, has_payment_method: false }) as any;
  for (const rescue of ["pending", "approved"] as const) {
    assert.deepEqual(cardStep({ ...state, rescue }, false), { kind: "rescue", state: rescue });
    assert.equal(cardStep({ ...state, rescue, subscription: sub("paused") }, false).kind, "rescue");
    assert.equal(cardStep({ ...state, rescue, subscription: sub("trialing") }, false).kind, "on_file");
  }
  const src = readFileSync("src/lib/billing.functions.ts", "utf8");
  assert.equal(src.split('reason: "rescue" }').length - 1, 2, "neither payment page opens");
});

// ── Free time: gifts and rescue months (freeTime.ts) ────────────────────────
const D = (n: number) => new Date(Date.UTC(2028, 0, n)).toISOString();
const U = (iso: string) => new Date(iso).getTime() / 1000;
function freeWorld(over: { status?: string; end?: string; ending?: boolean; metadata?: Record<string, string>; gift?: Partial<GiftMove> | null; rescue?: Partial<RescueMove> | null; beta?: Partial<BetaMove> } = {}) {
  const log: string[] = [];
  const end = over.end ?? D(10);
  const sub = {
    id: "sub_1", status: over.status ?? "active", customer: "cus_1", trial_end: over.status === "trialing" ? U(end) : null as number | null, cancel_at_period_end: !!over.ending,
    default_payment_method: "pm_1", metadata: { user_id: "u1", ...over.metadata } as Record<string, string>,
    items: { data: [{ price: { id: PRICES.monthly!, product: "prod_1" }, current_period_end: U(end) }] },
  };
  const changes: ChargeMove[] = [];
  const holds: Hold[] = [];
  const gift: GiftMove = { user_id: "u1", subscription_id: "sub_1", own_end: D(10), period_end: D(10), move_to: D(190), added: "00:00:00", kind: "later", ...over.gift };
  const rescue: RescueMove = { user_id: "u1", redemption_id: "r1", subscription_id: "sub_1", period_end: D(10), move_to: D(150), added: "140 days", own_end: null, ...over.rescue };
  const deps: FreeTimeDeps = {
    prices: PRICES,
    betaMoves: async () => (over.beta ? [{ user_id: "u1", use_id: "b1", subscription_id: "sub_1", period_end: end, move_to: D(300), held: false, own_end: end, added: "00:00:00", new_own_end: D(300), new_added: "00:00:00", ...over.beta }] : []),
    betaMoved: async (id) => { log.push(`beta ${id}`); },
    giftMoves: async () => (over.gift === undefined ? [] : [gift]),
    rescueMoves: async () => (over.rescue === undefined ? [] : [rescue]),
    read: async () => structuredClone(sub) as any,
    moveCharge: async (_id, change) => {
      log.push("stripe"); changes.push(change);
      sub.status = "trialing"; sub.trial_end = change.trial_end; sub.items.data[0]!.current_period_end = change.trial_end; Object.assign(sub.metadata, change.metadata);
      return structuredClone(sub) as any;
    },
    saveHold: async (h) => { log.push("hold"); holds.push(h); },
    record: async (_u, s) => { log.push(`record ${s.status}`); },
    linkRescue: async (id) => { log.push(`link ${id}`); },
    alert: async (id, on) => { log.push(`alert ${id} ${on}`); },
  };
  return { deps, log, changes, holds, sub };
}
await check("a gift moves the next charge to the day it ends: one date in Stripe, nothing charged, and noted first", async () => {
  const w = freeWorld({ gift: {} });
  assert.deepEqual(await applyFreeTime(w.deps), { moved: 1, skipped: 0, failed: 0 });
  assert.deepEqual(w.changes, [{ trial_end: U(D(190)), proration_behavior: "none" }]);
  assert.deepEqual(w.log, ["hold", "stripe", "record trialing"]);
  assert.deepEqual(w.holds, [{ userId: "u1", subscriptionId: "sub_1", ownEnd: D(10), extendedTo: D(190), added: "00:00:00" }]);
});
await check("a gift: canceled, paused, ended or renewed since: Stripe is left alone and our record is brought up to date", async () => {
  for (const over of [{ ending: true }, { status: "paused" }, { status: "canceled" }, { status: "past_due" }, { end: D(41) }]) {
    const w = freeWorld({ gift: {}, ...over });
    assert.deepEqual(await applyFreeTime(w.deps), { moved: 0, skipped: 1, failed: 0 }, JSON.stringify(over));
    assert.equal(w.changes.length + w.holds.length, 0);
    assert.match(w.log[0]!, /^record/);
  }
});
await check("a gift: Stripe says no, so the note is put back and Brittany is told; no answer but it worked counts as done", async () => {
  const w = freeWorld({ gift: {} });
  w.deps.moveCharge = async () => { throw new Error("no"); };
  assert.deepEqual(await applyFreeTime(w.deps), { moved: 0, skipped: 0, failed: 1 });
  assert.equal(w.holds.at(-1)!.extendedTo, D(10), "back to their own day");
  assert.equal(w.log.at(-1), `alert sub_1 ${D(10)}`);
  const v = freeWorld({ gift: {} });
  const real = v.deps.moveCharge;
  v.deps.moveCharge = async (id, c) => { await real(id, c); throw new Error("timed out"); };
  assert.deepEqual(await applyFreeTime(v.deps), { moved: 1, skipped: 0, failed: 0 });
  assert.equal(v.holds.length, 1);
});
await check("a rescue approved after joining: the months are added once, even if saving that it was failed", async () => {
  const w = freeWorld({ status: "trialing", rescue: {} });
  assert.deepEqual(await applyFreeTime(w.deps), { moved: 1, skipped: 0, failed: 0 });
  assert.deepEqual(w.changes, [{ trial_end: U(D(150)), proration_behavior: "none", metadata: { rescue_redemption: "r1" } }]);
  assert.deepEqual(w.log, ["stripe", "record trialing", "link r1"]);
  const again = freeWorld({ status: "trialing", metadata: { rescue_redemption: "r1" }, rescue: {} });
  await applyFreeTime(again.deps);
  assert.deepEqual([again.changes.length, again.log], [0, ["link r1"]]);
  const none = freeWorld({ status: "trialing", rescue: { move_to: D(10), added: "00:00:00" } });
  await applyFreeTime(none.deps);
  assert.deepEqual(none.log, ["link r1"], "nothing owed: only linked");
  const held = freeWorld({ status: "trialing", end: D(190), rescue: { period_end: D(190), move_to: D(330), own_end: D(10) } });
  await applyFreeTime(held.deps);
  assert.deepEqual(held.holds, [{ userId: "u1", subscriptionId: "sub_1", ownEnd: D(10), extendedTo: D(330), added: "140 days" }], "on top of a gift");
});
await check("a card added while a gift covers a paused member is kept, and nothing is charged", async () => {
  const src = readFileSync("src/lib/billingWebhook.ts", "utf8");
  assert.match(src, /s\.status === "paused" && !covered \? await deps\.resume/);
  const state = { enabled: true as const, foundingPriceOpen: false, foundingSpot: null, prices: {}, trialEnd: null, trialUsed: true, coveredUntil: "2999-01-01T00:00:00Z", subscription: null };
  assert.equal(cardStep(state, false).kind, "hidden", "nothing to pay for during a gift");
  assert.equal(cardStep({ ...state, coveredUntil: null }, false).kind, "start");
  const billing = readFileSync("src/lib/billing.functions.ts", "utf8");
  assert.equal(billing.split('reason: "covered" }').length - 1, 2, "neither paid checkout nor adding a card to a paused membership opens");
});
await check("what a gift says: running, next, waiting; ones that follow on count as one; refunded and old ones don't", () => {
  const now = new Date(D(5));
  const g = (s: string | null, e: string | null, status = "active") => ({ source: "gift", plan: "annual", status, starts_at: s, current_period_end: e });
  assert.equal(giftCover([], now), null);
  assert.deepEqual(giftCover([g(D(1), D(9)), g(D(9), D(20)), { ...g(D(1), D(99)), source: "stripe" }], now), { state: "running", start: D(1), end: D(20) });
  assert.deepEqual(giftCover([g(D(10), D(20))], now), { state: "next", start: D(10), end: D(20) });
  assert.deepEqual(giftCover([g(null, null)], now), { state: "waiting", start: null, end: null });
  assert.equal(giftCover([g(D(1), D(20), "canceled"), g(D(1), D(2))], now), null);
});

// ── Beta codes (20270101170000_flock_beta_codes.sql) ────────────────────────
await check("a beta code: twelve months from the day they join, in place of the regular trial, never Kya's Crew, never twice", () => {
  const at = (more = {}) => { const r = trialEndFor({ plan: "monthly", settings: ROLLING, now: JOIN, betaMonths: 12, ...more }); return [r.kind, r.trialEnd.toISOString()]; };
  const year = "2028-03-01T15:00:00.000Z";
  assert.deepEqual(at(), ["beta", year]);
  assert.deepEqual(at({ plan: "founding" }), ["beta", year], "a founder too, on the founding price");
  assert.deepEqual(at({ settings: { ...ROLLING, seasonJoinsUntil: null } }), ["beta", year], "after the opening season as well");
  assert.deepEqual(at({ settings: { ...ROLLING, seasonTrialMonths: 18 } })[0], "season", "never shortens a longer trial");
  assert.deepEqual(at({ plan: "crew_annual" }), at({ plan: "crew_annual", betaMonths: null }));
  assert.deepEqual(at({ returning: true }), at({ returning: true, betaMonths: null }));
  assert.deepEqual(at({ rescueMonths: 6 }), ["rescue", "2028-09-01T15:00:00.000Z"], "rescue months go on top: eighteen");
  assert.equal(at({ coveredUntil: "2027-06-01T00:00:00Z" })[1], "2028-06-01T00:00:00.000Z", "a gift running: the year starts when it ends");
  const offer = (more = {}) => trialOfferFor({ plan: "monthly", settings: ROLLING, now: JOIN, betaMonths: 12, ...more });
  assert.deepEqual([offer(), offer({ rescueMonths: 6 })], [{ kind: "months", count: 12 }, { kind: "months", count: 18 }]);
});
const betaDeps = (beta: TrialContext["beta"], over: Partial<StartTrialDeps> = {}, more: Partial<TrialContext> = {}) => {
  const log: string[] = [];
  const t = trialDeps({
    trialContext: async () => ({ settings: { ...DEFAULT_TRIAL_SETTINGS, seasonJoinsUntil: "2027-06-01T04:00:00Z" }, foundingOpen: false, foundingTaken: 0, rescueRedemptionId: null, rescueMonths: null, rescuePending: false, coveredUntil: null, beta, ...more }),
    holdBeta: async (id) => { log.push(`hold ${id}`); return true; },
    releaseBeta: async (id) => { log.push(`release ${id}`); },
    ...over,
  });
  return { ...t, log };
};
const SAVED = { useId: "b1", months: 12, problem: null };
await check("joining with a beta code: what they read is what Stripe is sent, a pause with no card, and a spot taken first", async () => {
  const w = betaDeps(SAVED);
  const o = await joinOffer(w.deps, { choice: "monthly" });
  assert.ok(o.ok);
  assert.deepEqual([o.offer.trialEnd, o.offer.length, o.offer.cents, o.offer.beta], ["2028-03-01T15:00:00.000Z", { kind: "months", count: 12 }, 3000, { applied: true, months: 12 }]);
  assert.deepEqual(w.log, [], "reading it takes no spot");
  const r = await runMembershipTrial(w.deps, { userId: "u", choice: "monthly", shown: { plan: o.offer.plan, trialEnd: o.offer.trialEnd } });
  assert.ok(r.ok && r.trialEnd === o.offer.trialEnd);
  assert.deepEqual(w.log, ["hold b1"]);
  assert.equal(w.created[0]!.params.trial_end, Date.parse(o.offer.trialEnd) / 1000);
  assert.equal(w.created[0]!.params.trial_settings.end_behavior.missing_payment_method, "pause");
  const founder = betaDeps(SAVED, {}, { foundingOpen: true, foundingTaken: 3 });
  const f = await joinOffer(founder.deps, { choice: "monthly" });
  assert.ok(f.ok && f.offer.plan === "founding" && f.offer.cents === 1500 && f.offer.trialEnd === o.offer.trialEnd);
  const crew = betaDeps(SAVED);
  const c = await runMembershipTrial(crew.deps, { userId: "u", choice: "crew_monthly" });
  assert.ok(c.ok && c.trialEnd === "2027-09-01T15:00:00.000Z");
  assert.deepEqual(crew.log, [], "Kya's Crew takes no spot");
});
await check("a beta code that's full, ended or paused: the regular trial, and they're told why", async () => {
  for (const problem of ["full", "ended", "paused"] as const) {
    const w = betaDeps({ ...SAVED, problem });
    const o = await joinOffer(w.deps, { choice: "monthly" });
    assert.ok(o.ok);
    assert.deepEqual([o.offer.length, o.offer.beta], [{ kind: "months", count: 6 }, { applied: false, why: problem }]);
    assert.ok((await runMembershipTrial(w.deps, { userId: "u", choice: "monthly" })).ok);
    assert.deepEqual(w.log, []);
  }
});
await check("the last spot goes between reading and tapping: nothing starts; Stripe says no: the spot goes back", async () => {
  const gone = betaDeps(SAVED, { holdBeta: async () => false });
  assert.deepEqual(await runMembershipTrial(gone.deps, { userId: "u", choice: "monthly" }), { ok: false, reason: "changed" });
  assert.equal(gone.created.length, 0);
  const no = betaDeps(SAVED, { createSubscription: async () => { throw new Error("no"); } });
  assert.deepEqual(await runMembershipTrial(no.deps, { userId: "u", choice: "monthly" }), { ok: false, reason: "error" });
  assert.deepEqual(no.log, ["hold b1", "release b1"]);
});
await check("a beta code during the trial: Stripe's date moves once, nothing is charged, and a gift behind it moves too", async () => {
  const w = freeWorld({ status: "trialing", beta: {} });
  assert.deepEqual(await applyFreeTime(w.deps), { moved: 1, skipped: 0, failed: 0 });
  assert.deepEqual(w.changes, [{ trial_end: U(D(300)), proration_behavior: "none", metadata: { beta_use: "b1" } }]);
  assert.deepEqual(w.log, ["stripe", "record trialing", "beta b1"]);
  const again = freeWorld({ status: "trialing", metadata: { beta_use: "b1" }, beta: {} });
  await applyFreeTime(again.deps);
  assert.deepEqual([again.changes.length, again.log], [0, ["beta b1"]], "saving that failed: only noted");
  const held = freeWorld({ status: "trialing", end: D(190), beta: { held: true, own_end: D(10), move_to: D(480) } });
  await applyFreeTime(held.deps);
  assert.deepEqual(held.holds, [{ userId: "u1", subscriptionId: "sub_1", ownEnd: D(300), extendedTo: D(480), added: "00:00:00" }]);
  const fail = freeWorld({ status: "trialing", beta: {} });
  fail.deps.moveCharge = async () => { throw new Error("no"); };
  assert.deepEqual(await applyFreeTime(fail.deps), { moved: 0, skipped: 0, failed: 1 });
  assert.deepEqual([fail.holds.length, fail.log.at(-1)], [0, `alert sub_1 ${D(10)}`], "tried again in 15 minutes, and Brittany is told");
});
await check("which screen a beta code brings up: one page with no plan; founders keep theirs; used or refused ones change nothing", () => {
  const state = { enabled: true as const, foundingPriceOpen: false, foundingSpot: null, prices: {}, trialEnd: "2028-01-01T00:00:00Z", trialUsed: false, subscription: null };
  const kind = (more: object) => cardStep({ ...state, ...more } as never, false).kind;
  assert.equal(kind({ beta: { months: 12 } }), "beta");
  assert.equal(kind({ beta: { months: 12 }, foundingPriceOpen: true }), "start");
  assert.equal(kind({ beta: { months: 12 }, rescue: "pending" }), "rescue", "an adoption being checked comes first");
  for (const beta of [{ problem: "full" }, { used: true }, null]) assert.equal(kind({ beta }), "start");
});

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
