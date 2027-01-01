/**
 * Flock membership in the apps (backlog 1.22): Apple and Google in-app
 * purchase through RevenueCat. The product ids and plans, how a store
 * subscription becomes an entitlements row (renewals, cancellations, billing
 * retries, refunds, expirations, Google's pause), sandbox-only, the webhook
 * handler on fixtures (idempotency, accounts, environments), one membership
 * per person on both web and app, and store members skipped by the trial
 * reminders and the "Add a card" screens.
 *
 *   npm run test:store-billing
 *
 * Nothing here talks to RevenueCat, a store or a database. The database side
 * is pinned by supabase/checks/store_billing_checks.sql.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  accountForEvent, appMembershipScreen, introTrialDays, membershipChannel, planForStoreProduct, STORE_PRODUCTS, STORE_SANDBOX_ONLY,
  purchaseHold, storeBillingEnabled, storeRow, storeRowsFromSubscriber, storeSourceFor, storesStillBilling, webBlockedByStore, type GiftRow, type PurchaseContext, type RcSubscription, type StoreRow,
} from "@/lib/storeBilling";
import { handleStoreEvent, syncAccount, webhookAuthorized, type StoreDeps } from "@/lib/storeWebhook";
import { isIphone, mayRecordStorePurchase, mayUseStoreBilling } from "@/lib/storeTestAccess";
import { cardPrompt, grantsAccess } from "@/lib/billingTrials";
import { cardStep, billingScreen } from "@/lib/billing";
import { runMembershipTrial } from "@/lib/billingStart";
import { runTrialReminders, type EndingTrial } from "@/lib/billingReminders";
import { DEFAULT_TRIAL_SETTINGS, trialEndFor } from "@/lib/billingTrials";
import { appleTerms, joinCards, storePrice, wholeMonthsFree, websiteJoinAllowed, type CardPackage } from "@/lib/joinCards";
import { DEFAULT_JOIN_LAYOUT, JOIN_PRICES_USD, joinLayout, NO_TRIALS, storeTrialOffer, trialOfferFor } from "@/lib/joinSettings";
import { yearlyPerMonthCents, yearlySavingCents } from "@/lib/billing";

let passed = 0;
async function check(name: string, fn: () => void | Promise<void>) {
  try { await fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { console.log(`  FAIL ${name}\n       ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`); process.exitCode = 1; }
}

const U = "3f1c2a4e-1111-4222-8333-944455556666";
const NOW = new Date("2027-03-01T15:00:00Z");
const sub = (over: Partial<RcSubscription> = {}): RcSubscription => ({
  expires_date: "2027-09-01T15:00:00Z", purchase_date: "2027-03-01T15:00:00Z", period_type: "trial", store: "app_store", is_sandbox: true,
  unsubscribe_detected_at: null, billing_issues_detected_at: null, grace_period_expires_date: null, refunded_at: null, auto_resume_date: null, ...over,
});

// ── Switch, products, plans ────────────────────────────────────────────────
await check("off unless IAP_ENABLED and BILLING_ENABLED are both exactly \"true\"; sandbox only in code", () => {
  assert.equal(storeBillingEnabled({}), false);
  assert.equal(storeBillingEnabled({ IAP_ENABLED: "true" }), false);
  assert.equal(storeBillingEnabled({ BILLING_ENABLED: "true" }), false);
  assert.equal(storeBillingEnabled({ IAP_ENABLED: "TRUE", BILLING_ENABLED: "true" }), false);
  assert.equal(storeBillingEnabled({ IAP_ENABLED: "true", BILLING_ENABLED: "true" }), true);
  assert.equal(STORE_SANDBOX_ONLY, true, "going live is a code change Brittany approves");
});
await check("four products, one per plan; Google ids carry the base plan; founding is never sold in the apps", () => {
  assert.deepEqual(STORE_PRODUCTS, { annual: "kya_flock_annual", monthly: "kya_flock_monthly", crew_annual: "kya_crew_annual", crew_monthly: "kya_crew_monthly" });
  assert.equal(planForStoreProduct("kya_flock_annual"), "annual");
  assert.equal(planForStoreProduct("kya_crew_monthly:p1m"), "crew_monthly");
  assert.equal(planForStoreProduct("kya_founding_monthly"), null);
  assert.equal(planForStoreProduct("something_else"), null);
  assert.equal(storeSourceFor("app_store"), "apple");
  assert.equal(storeSourceFor("PLAY_STORE"), "google");
  assert.equal(storeSourceFor("stripe"), null, "RevenueCat's own Stripe store is never read as a store membership");
});

// ── Store subscription → row ───────────────────────────────────────────────
await check("a trial: trialing to its end, with a payment method behind it (never the no-card pause)", () => {
  const r = storeRow(U, "kya_flock_annual", sub(), NOW);
  assert.ok(r.ok);
  assert.deepEqual(r.row, {
    source: "apple", externalRef: `${U}:kya_flock_annual`, plan: "annual", status: "trialing", productId: "kya_flock_annual",
    currentPeriodEnd: "2027-09-01T15:00:00Z", cancelAtPeriodEnd: false, willRenew: true, trialEnd: "2027-09-01T15:00:00Z",
  });
  assert.ok(grantsAccess(r.row.status, r.row.currentPeriodEnd, NOW));
});
await check("renewal: active to the new period's end; Google too", () => {
  const r = storeRow(U, "kya_crew_monthly:p1m", sub({ period_type: "normal", store: "play_store", expires_date: "2027-04-01T15:00:00Z" }), NOW);
  assert.ok(r.ok && r.row.status === "active" && r.row.source === "google" && r.row.plan === "crew_monthly" && r.row.trialEnd === null);
  assert.equal(r.row.externalRef, `${U}:kya_crew_monthly`);
});
await check("cancellation (auto-renew off): access to the period's end, won't renew", () => {
  const r = storeRow(U, "kya_flock_monthly", sub({ period_type: "normal", unsubscribe_detected_at: "2027-03-01T10:00:00Z", expires_date: "2027-03-20T00:00:00Z" }), NOW);
  assert.ok(r.ok && r.row.status === "active" && r.row.cancelAtPeriodEnd && !r.row.willRenew);
  assert.ok(grantsAccess(r.row.status, r.row.currentPeriodEnd, NOW));
});
await check("billing retry: past_due with access through the store's grace period, then paused (no access) while the store keeps retrying", () => {
  const grace = storeRow(U, "kya_flock_monthly", sub({ period_type: "normal", expires_date: "2027-02-28T00:00:00Z", billing_issues_detected_at: "2027-02-28T00:00:00Z", grace_period_expires_date: "2027-03-14T00:00:00Z" }), NOW);
  assert.ok(grace.ok && grace.row.status === "past_due" && grace.row.currentPeriodEnd === "2027-03-14T00:00:00Z");
  assert.ok(grantsAccess(grace.row.status, grace.row.currentPeriodEnd, NOW), "access while the store retries");
  const after = storeRow(U, "kya_flock_monthly", sub({ period_type: "normal", expires_date: "2027-02-01T00:00:00Z", billing_issues_detected_at: "2027-02-01T00:00:00Z", grace_period_expires_date: "2027-02-15T00:00:00Z" }), NOW);
  assert.ok(after.ok && after.row.status === "paused" && !grantsAccess(after.row.status, after.row.currentPeriodEnd, NOW));
  const issueRunning = storeRow(U, "kya_flock_monthly", sub({ period_type: "normal", billing_issues_detected_at: "2027-02-28T00:00:00Z" }), NOW);
  assert.ok(issueRunning.ok && issueRunning.row.status === "past_due" && issueRunning.row.willRenew);
});
await check("refund: canceled, access ends when it was refunded", () => {
  const r = storeRow(U, "kya_flock_annual", sub({ period_type: "normal", refunded_at: "2027-02-20T00:00:00Z" }), NOW);
  assert.ok(r.ok && r.row.status === "canceled" && r.row.currentPeriodEnd === "2027-02-20T00:00:00Z" && !r.row.willRenew);
  assert.equal(grantsAccess(r.row.status, r.row.currentPeriodEnd, NOW), false);
});
await check("expiration: canceled, no access; Google's member pause: paused, no access", () => {
  const exp = storeRow(U, "kya_flock_annual", sub({ period_type: "normal", expires_date: "2027-02-01T00:00:00Z", unsubscribe_detected_at: "2027-01-01T00:00:00Z" }), NOW);
  assert.ok(exp.ok && exp.row.status === "canceled" && !grantsAccess(exp.row.status, exp.row.currentPeriodEnd, NOW));
  const paused = storeRow(U, "kya_flock_monthly:p1m", sub({ period_type: "normal", store: "play_store", expires_date: "2027-02-15T00:00:00Z", auto_resume_date: "2027-04-15T00:00:00Z" }), NOW);
  assert.ok(paused.ok && paused.row.status === "paused");
});
await check("sandbox only: a real (production) store purchase is never written", () => {
  const r = storeRow(U, "kya_flock_annual", sub({ is_sandbox: false }), NOW);
  assert.ok(!r.ok && /sandbox/.test(r.why));
  const { rows, ignored } = storeRowsFromSubscriber(U, { subscriptions: { kya_flock_annual: sub(), kya_crew_monthly: sub({ is_sandbox: false }), other_thing: sub() } }, NOW);
  assert.equal(rows.length, 1);
  assert.equal(ignored.length, 2);
});

// ── The webhook, on fixtures ───────────────────────────────────────────────
function deps(subscriptions: Record<string, RcSubscription>) {
  const events = new Map<string, boolean>();
  const rows = new Map<string, StoreRow>();
  let reads = 0;
  const d: StoreDeps = {
    mayRecord: () => true,
    fetchSubscriber: async () => { reads++; return { subscriptions }; },
    record: async (_u, row) => { rows.set(row.externalRef, row); },
    claimEvent: async (_p, id) => { if (events.get(id)) return false; events.set(id, false); return true; },
    finishEvent: async (_p, id) => { events.set(id, true); },
    now: () => NOW,
  };
  return { d, rows, get reads() { return reads; } };
}
const ev = (over: Record<string, unknown> = {}) => ({ id: "evt_1", type: "INITIAL_PURCHASE", app_user_id: U, product_id: "kya_flock_annual", environment: "SANDBOX", store: "APP_STORE", ...over });
await check("a purchase event re-reads RevenueCat and writes the membership; the same event twice is handled once", async () => {
  const f = deps({ kya_flock_annual: sub() });
  assert.deepEqual(await handleStoreEvent(ev() as never, f.d), { handled: "recorded", rows: 1, ignored: [] });
  assert.deepEqual(await handleStoreEvent(ev() as never, f.d), { handled: "duplicate" });
  assert.equal(f.reads, 1);
  assert.equal(f.rows.get(`${U}:kya_flock_annual`)?.status, "trialing");
});
await check("renewal, cancellation, billing issue, expiration and refund events all write today's state, whatever order they arrive in", async () => {
  for (const [type, s, status] of [
    ["RENEWAL", sub({ period_type: "normal" }), "active"],
    ["CANCELLATION", sub({ period_type: "normal", unsubscribe_detected_at: "2027-03-01T00:00:00Z" }), "active"],
    ["BILLING_ISSUE", sub({ period_type: "normal", billing_issues_detected_at: "2027-03-01T00:00:00Z" }), "past_due"],
    ["EXPIRATION", sub({ period_type: "normal", expires_date: "2027-02-01T00:00:00Z" }), "canceled"],
    ["CANCELLATION", sub({ period_type: "normal", refunded_at: "2027-02-25T00:00:00Z" }), "canceled"],
  ] as const) {
    const f = deps({ kya_flock_annual: s });
    await handleStoreEvent(ev({ id: `evt_${type}_${status}`, type }) as never, f.d);
    assert.equal(f.rows.get(`${U}:kya_flock_annual`)?.status, status, type);
  }
});
await check("production-environment events, test events, anonymous users and other stores are acknowledged and ignored", async () => {
  const f = deps({ kya_flock_annual: sub() });
  assert.equal((await handleStoreEvent(ev({ environment: "PRODUCTION" }) as never, f.d)).handled, "ignored");
  assert.equal((await handleStoreEvent(ev({ type: "TEST" }) as never, f.d)).handled, "ignored");
  assert.equal((await handleStoreEvent(ev({ app_user_id: "$RCAnonymousID:abc", original_app_user_id: null, aliases: [] }) as never, f.d)).handled, "ignored");
  assert.equal((await handleStoreEvent(ev({ store: "STRIPE" }) as never, f.d)).handled, "ignored");
  assert.equal(f.reads, 0, "nothing read");
  assert.equal(accountForEvent({ id: "e", type: "RENEWAL", app_user_id: "$RCAnonymousID:x", aliases: [U.toUpperCase()] }), U, "an alias that's our account id");
});
await check("a database error leaves the event unfinished, so RevenueCat's retry handles it", async () => {
  const f = deps({ kya_flock_annual: sub() });
  let fail = true;
  const d: StoreDeps = { ...f.d, record: async (u, r) => { if (fail) throw new Error("db down"); await f.d.record(u, r); } };
  await assert.rejects(handleStoreEvent(ev({ id: "evt_retry" }) as never, d));
  fail = false;
  assert.equal((await handleStoreEvent(ev({ id: "evt_retry" }) as never, d)).handled, "recorded");
});
await check("the webhook's Authorization must match the shared secret", () => {
  assert.equal(webhookAuthorized("s3cret-value", "s3cret-value"), true);
  assert.equal(webhookAuthorized("Bearer s3cret-value", "s3cret-value"), true);
  assert.equal(webhookAuthorized("s3cret-valuX", "s3cret-value"), false);
  assert.equal(webhookAuthorized(null, "s3cret-value"), false);
  assert.equal(webhookAuthorized("anything", undefined), false);
});
await check("sync my purchases (after buying or Restore purchases) writes the same rows as the webhook", async () => {
  const f = deps({ kya_crew_annual: sub(), kya_flock_monthly: sub({ period_type: "normal", expires_date: "2026-12-01T00:00:00Z" }) });
  const { rows } = await syncAccount(U, f.d);
  assert.deepEqual(rows.map((r) => [r.plan, r.status]).sort(), [["crew_annual", "trialing"], ["monthly", "canceled"]]);
});

// ── The Production test: one account, on an iPhone ────────────────────────
// What 1.4.0 (16) really sends: no "KyaApp" (see capacitor.config.ts).
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36 KyaApp";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Safari/605.1.15";
const OTHER = "9a8b7c6d-2222-4333-8444-555566667777";
const PROD = { VERCEL_ENV: "production", IAP_TEST_ACCOUNT_ID: U };
await check("Production: only the test account, on an iPhone, may see the purchase screen", () => {
  const ask = (over: object) => mayUseStoreBilling(PROD, { userId: U, platform: "ios", userAgent: IPHONE, ...over });
  assert.equal(ask({}), true);
  assert.equal(ask({ userId: OTHER }), false, "any other account, admins included");
  assert.equal(ask({ platform: "android", userAgent: ANDROID }), false, "the test account on Android");
  assert.equal(ask({ userAgent: ANDROID }), false, "an Android phone that says it's an iPhone in the request");
  assert.equal(ask({ platform: undefined, userAgent: ANDROID }), false, "sync my purchases from Android");
  assert.equal(ask({ platform: undefined }), true, "sync my purchases from the iPhone app");
  assert.equal(ask({ userAgent: `${IPHONE} KyaApp` }), true, "later builds, which do send the label");
  assert.equal(ask({ userAgent: MAC }), false, "a computer");
  assert.equal(ask({ userAgent: null }), false);
  assert.equal(isIphone(ANDROID), false);
});
await check("Production: with no test account set, or a bad one, nobody can buy; anything that isn't a preview is limited", () => {
  const who = { userId: U, platform: "ios", userAgent: IPHONE };
  for (const id of [undefined, "", " ", "true", "*", U.slice(0, -1), `${U},${OTHER}`]) {
    assert.equal(mayUseStoreBilling({ VERCEL_ENV: "production", IAP_TEST_ACCOUNT_ID: id }, who), false, String(id));
    assert.equal(mayRecordStorePurchase({ VERCEL_ENV: "production", IAP_TEST_ACCOUNT_ID: id }, U, "apple"), false, String(id));
  }
  assert.equal(mayUseStoreBilling({}, who), false, "a deployment that doesn't say what it is");
  assert.equal(mayUseStoreBilling({ VERCEL_ENV: "preview" }, { userId: OTHER, platform: "android", userAgent: ANDROID }), true, "previews (staging) as before");
});
await check("Production: the webhook writes nothing for another account or for Google, and doesn't even read RevenueCat", async () => {
  const mayRecord = (u: string, s: "apple" | "google") => mayRecordStorePurchase(PROD, u, s);
  const f = deps({ kya_flock_annual: sub() });
  const d: StoreDeps = { ...f.d, mayRecord };
  assert.equal((await handleStoreEvent(ev({ id: "o", app_user_id: OTHER }) as never, d)).handled, "ignored");
  assert.equal((await handleStoreEvent(ev({ id: "g", store: "PLAY_STORE" }) as never, d)).handled, "ignored");
  assert.equal(f.reads, 0);
  assert.equal(f.rows.size, 0);
  assert.equal((await handleStoreEvent(ev({ id: "a" }) as never, d)).handled, "recorded");
  assert.equal(f.rows.size, 1);
  const mixed = deps({ kya_flock_annual: sub(), "kya_flock_monthly:p1m": sub({ store: "play_store" }) });
  const { rows, ignored } = await syncAccount(U, { ...mixed.d, mayRecord });
  assert.deepEqual(rows.map((r) => r.source), ["apple"]);
  assert.equal(ignored.length, 1);
});
await check("the server functions ask the limit before the database, and the real webhook uses it", () => {
  const src = readFileSync("src/lib/storeBilling.functions.ts", "utf8");
  const gate = src.slice(src.indexOf("async function allowed"), src.indexOf("export async function membershipRows"));
  const order = ["storeBillingEnabled(process.env)", "mayUseStoreBilling(process.env", 'rpc("flock_enabled")'].map((x) => gate.indexOf(x));
  assert.ok(order[0] > 0 && order[1] > order[0] && order[2] > order[1]);
  assert.match(gate, /getRequestHeader\("user-agent"\)/);
  assert.match(src, /allowed\(ctx, data\.platform\)\)\) return \{ enabled: false \}/);
  assert.equal(src.match(/await allowed\(/g)?.length, src.match(/createServerFn\(/g)?.length, "every server function is gated");
  assert.match(readFileSync("src/lib/storeWebhook.server.ts", "utf8"), /mayRecord: \(userId, source\) => mayRecordStorePurchase\(process\.env, userId, source\)/);
});

// ── One membership per person ──────────────────────────────────────────────
const live = (source: string, status = "active", end: string | null = "2027-06-01T00:00:00Z") => ({ source, status, current_period_end: end });
await check("where a membership is paid: web, Apple, Google, or none (ended ones don't count)", () => {
  assert.equal(membershipChannel([], NOW), null);
  assert.equal(membershipChannel([live("stripe")], NOW), "stripe");
  assert.equal(membershipChannel([live("apple", "trialing")], NOW), "apple");
  assert.equal(membershipChannel([live("google", "canceled", "2027-01-01T00:00:00Z"), live("gift")], NOW), null, "gifts and comps aren't billing");
  assert.equal(membershipChannel([live("google", "past_due", "2027-03-10T00:00:00Z")], NOW), "google");
});
await check("in the app: a web member sees \"manage on the web\" and can't buy; a store member manages in the phone's settings", () => {
  const base = { enabled: true, pluginAvailable: true, platform: "ios", hold: null };
  assert.deepEqual(appMembershipScreen({ ...base, channel: "stripe" }), { kind: "web_member" });
  assert.deepEqual(appMembershipScreen({ ...base, channel: "apple" }), { kind: "store_member", source: "apple", mismatched: false });
  assert.deepEqual(appMembershipScreen({ ...base, platform: "android", channel: "apple" }), { kind: "store_member", source: "apple", mismatched: true }, "Apple member on an Android phone");
  assert.deepEqual(appMembershipScreen({ ...base, channel: null }), { kind: "buy" });
  assert.deepEqual(appMembershipScreen({ ...base, channel: null, pluginAvailable: false }), { kind: "update_app" });
  assert.deepEqual(appMembershipScreen({ ...base, enabled: false, channel: null }), { kind: "off" });
});
// ── Never sell to someone who already has a membership coming ───────────────
const ctx = (over: PurchaseContext = {}) => ({ data: [{ founding_price_open: false, founding_taken: 0, rescue_redemption_id: null, ...over }], error: null });
const gifts = (...rows: Partial<GiftRow>[]) => ({ data: rows.map((r) => ({ plan: "annual", status: "active", starts_at: null, current_period_end: null, ...r })), error: null });
const holdFor = (over: Partial<Parameters<typeof purchaseHold>[0]> = {}) => purchaseHold({ rowsFailed: false, context: ctx(), gifts: gifts(), rescues: { data: [], error: null }, ...over }, NOW);
const COMING = { starts_at: "2027-07-06T04:00:00Z", current_period_end: "2028-07-06T04:00:00Z" };
const RUNNING = { starts_at: "2027-01-06T05:00:00Z", current_period_end: "2027-07-06T04:00:00Z" };
await check("in the app: a founder, a gift not started, a gift running, an approved rescue adopter and a failed lookup never get the plans", () => {
  const cases = {
    founder: holdFor({ context: ctx({ founding_price_open: true, founding_taken: 12 }) }),
    giftComing: holdFor({ gifts: gifts(COMING) }),
    giftNoDate: holdFor({ gifts: gifts({}) }),
    giftRunning: holdFor({ gifts: gifts(RUNNING) }),
    rescue: holdFor({ context: ctx({ rescue_redemption_id: "r1" }) }),
    pending: holdFor({ rescues: { data: [{}], error: null } }),
    unread: holdFor({ rescues: { data: null, error: true } }),
    contextFailed: holdFor({ context: { data: null, error: { message: "timeout" } } }),
    contextEmpty: holdFor({ context: { data: [], error: null } }),
    giftsFailed: holdFor({ gifts: { data: null, error: { message: "timeout" } } }),
    rowsFailed: holdFor({ rowsFailed: true }),
  };
  assert.deepEqual(cases, {
    founder: { kind: "founder" },
    giftComing: { kind: "gift_coming", startsAt: COMING.starts_at },
    giftNoDate: { kind: "gift_coming", startsAt: null },
    giftRunning: { kind: "gift_running", until: RUNNING.current_period_end },
    rescue: { kind: "rescue" },
    pending: { kind: "rescue_pending" },
    unread: { kind: "unchecked" },
    contextFailed: { kind: "unchecked" }, contextEmpty: { kind: "unchecked" }, giftsFailed: { kind: "unchecked" }, rowsFailed: { kind: "unchecked" },
  });
  for (const platform of ["ios", "android"]) for (const pluginAvailable of [true, false]) for (const [name, hold] of Object.entries(cases)) {
    assert.deepEqual(appMembershipScreen({ enabled: true, pluginAvailable, platform, channel: null, hold }), { kind: "held", hold }, `${name}, ${platform}, plugin ${pluginAvailable}`);
  }
});
await check("holds: which one wins, queued gifts, and who can still buy", () => {
  assert.equal(holdFor(), null, "nothing coming: the plans");
  assert.equal(holdFor({ gifts: gifts({ starts_at: "2026-01-01T00:00:00Z", current_period_end: "2027-01-01T00:00:00Z" }) }), null, "a gift that has ended");
  assert.equal(holdFor({ gifts: gifts({ ...COMING, status: "canceled" }) }), null, "a refunded gift");
  assert.deepEqual(holdFor({ gifts: gifts(RUNNING, COMING) }), { kind: "gift_running", until: COMING.current_period_end }, "covered to the end of the last gift");
  assert.deepEqual(holdFor({ context: ctx({ founding_price_open: true }), gifts: gifts(COMING) }), { kind: "founder" });
  assert.deepEqual(holdFor({ context: ctx({ rescue_redemption_id: "r1" }), gifts: gifts(COMING) }), { kind: "rescue" }, "rescue time can start now");
  const paying = { enabled: true, pluginAvailable: true, platform: "ios", hold: holdFor({ gifts: gifts(COMING) }) };
  assert.deepEqual(appMembershipScreen({ ...paying, channel: "apple" }), { kind: "store_member", source: "apple", mismatched: false }, "someone already paying still sees where to manage it");
  assert.deepEqual(appMembershipScreen({ ...paying, enabled: false, channel: null }), { kind: "off" }, "switched off: Membership as before");
});
await check("the messages name no website and no price", () => {
  for (const file of ["en", "nl"]) {
    const lines = readFileSync(`src/locales/${file}.jsonc`, "utf8").split("\n").filter((l) => l.trim().startsWith('"flock.store.hold'));
    assert.equal(lines.length, 7, file);
    for (const l of lines) assert.doesNotMatch(l.replace("brittany@thekyaproject.com", ""), /website|thekyaproject|https?:|[$€]/i, l);
  }
});
await check("on the web: a store member gets \"manage in your phone's subscription settings\" and no Stripe offer", async () => {
  assert.equal(webBlockedByStore("apple"), "apple");
  assert.equal(webBlockedByStore("stripe"), null);
  const state = { enabled: true as const, foundingPriceOpen: false, prices: {}, foundingSpot: null, trialEnd: "2027-09-01T00:00:00Z", trialUsed: false, storeChannel: "google" as const, subscription: null };
  const step = cardStep(state, false);
  assert.deepEqual(step, { kind: "store", source: "google" });
  assert.equal(billingScreen(step as never, false), "store");
  const r = await runMembershipTrial({
    allowed: async () => true, barred: async () => false, storeMember: async () => true, stripeRows: async () => [],
    trialContext: async () => ({ settings: DEFAULT_TRIAL_SETTINGS, foundingOpen: false, foundingTaken: 0, rescueRedemptionId: null, rescueMonths: null, rescuePending: false, coveredUntil: null }),
    findPromotionCode: async () => null, priceId: () => "price", customerFor: async () => { throw new Error("must not create a customer"); },
    customerSubscriptions: async () => [], createSubscription: async () => { throw new Error("must not create a subscription"); },
    priceCents: async () => 3000, cancelSubscription: async () => {}, dropDuplicate: async () => {}, recordRow: async () => {}, linkRescue: async () => {}, now: () => NOW,
  }, { userId: U, choice: "monthly" });
  assert.deepEqual(r, { ok: false, reason: "store_member" }, "a store member joining on the web gets no Stripe trial");
  const fns = readFileSync("src/lib/billing.functions.ts", "utf8");
  assert.equal((fns.match(/if \(await storeChannel\(ctx\.userId\)\) return \{ ok: false, reason: "store_member" \}/g) ?? []).length, 2, "add-a-card and paid checkout refuse too");
});

// ── Store members skip the no-card reminders and screens ───────────────────
await check("store members never get the trial reminders or the \"Add a card\" prompts", async () => {
  const sql = readFileSync("supabase/migrations/20261130150000_billing_trial_first.sql", "utf8");
  assert.match(sql, /where e\.source = 'stripe' and e\.status = 'trialing'/, "billing_trials_ending reads Stripe rows only");
  const store = readFileSync("supabase/migrations/20261201100000_store_billing.sql", "utf8");
  assert.match(store, /has_payment_method   = true/, "store rows always have a payment method");
  // The prompt reads only the web subscription; a store member has none.
  assert.deepEqual(cardPrompt(null, NOW), { kind: "none" });
  const sent: string[] = [];
  const ending = async (): Promise<EndingTrial[]> => [];
  await runTrialReminders({ enabled: true, ending, claim: async () => true, send: async (t) => { sent.push(t.subscription_id); return "sent"; }, markEmailed: async () => {}, release: async () => {} }, NOW);
  assert.deepEqual(sent, []);
});

// ── Deleting the account ───────────────────────────────────────────────────
await check("the delete-account note shows only for a store that's still billing", () => {
  const now = new Date("2027-03-01T00:00:00Z");
  const row = (source: string, status: string, current_period_end: string | null = "2027-04-01T00:00:00Z") => ({ source, status, current_period_end });
  assert.deepEqual(storesStillBilling([], now), []);
  assert.deepEqual(storesStillBilling([row("stripe", "active"), row("comp", "active")], now), [], "a web membership is canceled for them");
  for (const s of ["active", "trialing", "past_due", "paused"]) assert.deepEqual(storesStillBilling([row("apple", s)], now), ["apple"], s);
  assert.deepEqual(storesStillBilling([row("google", "active")], now), ["google"]);
  assert.deepEqual(storesStillBilling([row("google", "active"), row("apple", "active")], now), ["apple", "google"]);
  assert.deepEqual(storesStillBilling([row("apple", "canceled"), row("google", "past_due", "2027-02-01T00:00:00Z")], now), [], "ended");
});

// ── Trials in the apps ─────────────────────────────────────────────────────
await check("the purchase screen shows the store's own free trial: 6 months, 14 days, or none once used", () => {
  assert.equal(introTrialDays({ introPrice: { price: 0, periodUnit: "MONTH", periodNumberOfUnits: 6 } }), 180);
  assert.equal(introTrialDays({ introPrice: { price: 0, periodUnit: "WEEK", periodNumberOfUnits: 2 } }), 14);
  assert.equal(introTrialDays({ defaultOption: { freePhase: { billingPeriod: { unit: "DAY", value: 14 } } } }), 14, "Google's free phase");
  assert.equal(introTrialDays({ introPrice: { price: 1.99, periodUnit: "MONTH", periodNumberOfUnits: 1 } }), null, "a paid intro offer isn't a free trial");
  assert.equal(introTrialDays({}), null);
});

// ── The membership cards (backlog 1.25) ────────────────────────────────────
const EURO: CardPackage[] = [
  { plan: "annual", priceString: "€ 299,99", price: 299.99, currencyCode: "EUR", trialDays: 180, trial: "free" },
  { plan: "monthly", priceString: "€ 29,99", price: 29.99, currencyCode: "EUR", trialDays: 180, trial: "free" },
  { plan: "crew_annual", priceString: "€ 449,99", price: 449.99, currencyCode: "EUR", trialDays: 180, trial: "free" },
  { plan: "crew_monthly", priceString: "€ 44,99", price: 44.99, currencyCode: "EUR", trialDays: 180, trial: "free" },
];
const SIX = { flock: { kind: "months", count: 6 }, crew: { kind: "months", count: 6 } } as const;
const view = (over: Partial<Parameters<typeof joinCards>[0]> = {}) =>
  joinCards({ platform: "ios", storefront: "USA", packages: EURO, layout: DEFAULT_JOIN_LAYOUT, trials: SIX, ...over });
await check("paying on our website is offered to US App Store iPhones only: never abroad, never when the country can't be read, never on Android", () => {
  assert.equal(websiteJoinAllowed("ios", "USA"), true);
  assert.equal(websiteJoinAllowed("ios", "US"), true);
  // UMI (US outlying islands) is another storefront code that starts the same way.
  for (const c of ["NLD", "NL", "GBR", "CAN", "MEX", "PRI", "UMI", "usa", "United States", "", " ", null, undefined]) {
    assert.equal(websiteJoinAllowed("ios", c), false, String(c));
    const v = view({ storefront: c ?? null });
    assert.equal(v?.website, false, String(c));
    assert.equal(v?.appleOption, null, `${c}: Join itself is Apple's, with no second option`);
  }
  for (const p of ["android", "web", ""]) {
    assert.equal(websiteJoinAllowed(p, "USA"), false, p);
    assert.equal(view({ platform: p }), null, `${p}: no cards at all`);
  }
});
await check("US cards: the yearly plan by the month with its total, the monthly price, and a free trial only for someone who gets one; both layout switches change only what they say", () => {
  const us = view({ packages: null })!;
  assert.deepEqual(us, { website: true, appleOption: "small", cards: [
    { membership: "flock", monthly: "$30", yearly: { price: "$25", per: "month" }, yearlyTotal: "$300", monthsFree: 2, trial: { yearly: true, monthly: true } },
    { membership: "crew", monthly: "$45", yearly: { price: "$36.58", per: "month" }, yearlyTotal: "$439", monthsFree: 2, trial: { yearly: true, monthly: true } },
  ] });
  for (const c of view({ trials: NO_TRIALS })!.cards) assert.deepEqual(c.trial, { yearly: false, monthly: false }, "a returning member, or one we couldn't check: no trial line");
  assert.deepEqual(joinLayout({}), { appleOption: "small", usLeadPrice: "monthly" });
  assert.deepEqual(joinLayout({ JOIN_APPLE_OPTION: "big", JOIN_US_LEAD_PRICE: "YEARLY" }), DEFAULT_JOIN_LAYOUT, "anything but the exact value keeps the default");
  const switched = view({ layout: joinLayout({ JOIN_APPLE_OPTION: "large", JOIN_US_LEAD_PRICE: "yearly" }) })!;
  assert.equal(switched.appleOption, "large");
  assert.deepEqual(switched.cards.map((c) => c.yearly), [{ price: "$300", per: "year" }, { price: "$439", per: "year" }]);
});
await check("cards outside the US: Apple's own prices and currency, and the yearly total whatever the switches say", () => {
  const nl = view({ storefront: "NLD", layout: { appleOption: "large", usLeadPrice: "monthly" } })!;
  assert.deepEqual(nl.cards.map((c) => [c.monthly, c.yearly.price, c.yearly.per, c.monthsFree, c.trial.yearly]), [["€ 29,99", "€ 299,99", "year", 2, true], ["€ 44,99", "€ 449,99", "year", 2, true]]);
  const used = view({ storefront: "NLD", packages: EURO.map((p) => ({ ...p, trialDays: null, trial: "none" as const })) })!;
  assert.ok(used.cards.every((c) => !c.trial.yearly && !c.trial.monthly), "Apple says the trial's been used");
  assert.ok(view({ storefront: "NLD", trials: NO_TRIALS })!.cards.every((c) => !c.trial.yearly), "had one on the website");
  assert.equal(view({ storefront: "NLD", packages: null }), null, "no price from Apple yet: no cards");
});
await check("months free is never rounded up", () => {
  assert.deepEqual([[30000, 3000], [43900, 4500], [29999, 2999], [33000, 3000], [36000, 3000], [30100, 3000], [100, 0]].map(([y, m]) => wholeMonthsFree(y, m)), [2, 2, 2, 1, null, 1, null]);
});
await check("Join with Apple promises a free trial only when Apple confirms one and our records agree", () => {
  const six = { kind: "months", count: 6 } as const;
  assert.deepEqual(appleTerms({ trialDays: 180, trial: "free" }, six), { kind: "trial", trial: six });
  assert.deepEqual(appleTerms({ trialDays: 14, trial: "free" }, six), { kind: "trial", trial: { kind: "days", count: 14 } }, "Apple's length, since Apple does the charging");
  assert.deepEqual(appleTerms({ trialDays: 180, trial: "free" }, null), { kind: "unknown" }, "had one on the website, or we couldn't check");
  assert.deepEqual(appleTerms({ trialDays: null, trial: "free" }, six), { kind: "unknown" });
  for (const ours of [six, null]) {
    assert.deepEqual(appleTerms({ trialDays: null, trial: "none" }, ours), { kind: "today" });
    assert.deepEqual(appleTerms({ trialDays: null, trial: "unknown" }, ours), { kind: "unknown" });
  }
  const iap = readFileSync("src/lib/iap.ts", "utf8");
  assert.match(iap, /1: "none", 2: "free", 3: "none" \}/, "RevenueCat: 0 unknown, 1 ineligible, 2 eligible, 3 no offer");
  assert.match(iap, /trialDays: trial === "free" \? days : null/, "Android and the old list never show one either");
  const fns = readFileSync("src/lib/storeBilling.functions.ts", "utf8");
  assert.match(fns, /if \(!rows \|\| rows\.length > 0 \|\| context\.error \|\| config\.error \|\| !c \|\| !x\) return NO_TRIALS;/);
});
await check("Apple's prices show as Apple writes them; US dollars drop empty cents", () => {
  assert.deepEqual([["$300.00", "USD"], ["$439.99", "USD"], ["€ 299,99", "EUR"], ["CA$300.00", "CAD"], ["¥30,000", "JPY"]].map(([priceString, currencyCode]) => storePrice({ priceString, currencyCode })),
    ["$300", "$439.99", "€ 299,99", "CA$300.00", "¥30,000"]);
});
await check("the trial's wording follows the setting, and matches the day the subscription really starts charging", () => {
  const settings = { ...DEFAULT_TRIAL_SETTINGS, seasonJoinsUntil: "2027-07-06T04:00:00Z" };
  const at = (s: Partial<typeof settings>, plan: "annual" | "crew_annual" = "annual") => trialOfferFor({ plan, settings: { ...settings, ...s }, now: NOW });
  assert.deepEqual(at({}), { kind: "months", count: 6 });
  assert.deepEqual(at({ seasonTrialMonths: 3 }), { kind: "months", count: 3 });
  assert.deepEqual(at({ seasonJoinsUntil: null }), { kind: "days", count: 14 }, "no free season set: the standard trial");
  assert.deepEqual(at({ seasonJoinsUntil: null, standardTrialDays: 30 }), { kind: "days", count: 30 });
  assert.deepEqual(at({ crewInSeason: false }, "crew_annual"), { kind: "days", count: 14 });
  assert.deepEqual(at({ trialMode: "fixed", seasonFixedEnd: "2027-07-06T04:00:00Z" }), { kind: "until", date: "2027-07-06T04:00:00.000Z" });
  const covered = { plan: "annual" as const, settings, now: NOW, coveredUntil: "2028-01-01T00:00:00Z" };
  assert.deepEqual(trialOfferFor(covered), { kind: "until", date: trialEndFor(covered).trialEnd.toISOString() });
  assert.deepEqual([storeTrialOffer(180), storeTrialOffer(14), storeTrialOffer(null), storeTrialOffer(0)], [{ kind: "months", count: 6 }, { kind: "days", count: 14 }, null, null]);
});
await check("the prices: $25 and $36.58 a month, saving $60 and $101", () => {
  const p = JOIN_PRICES_USD;
  assert.deepEqual(p, { flock: { yearly: 30000, monthly: 3000 }, crew: { yearly: 43900, monthly: 4500 } });
  assert.deepEqual([yearlyPerMonthCents(p.flock.yearly), yearlyPerMonthCents(p.crew.yearly)], [2500, 3658]);
  assert.deepEqual([yearlySavingCents(p.flock.yearly, p.flock.monthly), yearlySavingCents(p.crew.yearly, p.crew.monthly)], [6000, 10100]);
});
await check("no card, in any country, mentions Safari, our checkout or our website; each opens on the yearly plan", () => {
  const cards = readFileSync("src/components/flock/MembershipCards.tsx", "utf8");
  const code = cards.split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
  assert.doesNotMatch(code, /safari|checkout|website|manage your account/i);
  assert.match(code, /useState\(start !== "monthly"\)/, "Pay yearly starts on, and the price shown is always the choice made");
  for (const file of ["en", "nl"]) {
    const all = readFileSync(`src/locales/${file}.jsonc`, "utf8").split("\n").filter((l) => /^\s*"flock\.cards\./.test(l));
    assert.ok(all.length >= 13, file);
    all.push(...readFileSync(`src/locales/${file}.jsonc`, "utf8").split("\n").filter((l) => /^\s*"flock\.apple\./.test(l)));
    for (const l of all) if (!/"flock\.cards\.(website|continue)/.test(l)) assert.doesNotMatch(l, /safari|website|checkout|betaalpagina|credit|creditcard/i, l);
  }
  const ui = readFileSync("src/components/flock/StoreMembership.tsx", "utf8");
  assert.match(ui, /onJoin=\{cards\.website \? \(m, p\) => void withChapter\(JOIN_PLANS\[m\]\[p\], \(\) => void joinOnWebsite\(m, p\)\) : withApple\}/, "outside the US, Join is Apple's");
  // Nobody buys without a chapter: every way to join asks first (withChapter).
  const calls = (re: RegExp) => ui.split("\n").filter((l) => re.test(l) && !/const (buy|joinOnWebsite|withApple) = async/.test(l));
  for (const re of [/void buy\(/, /void joinOnWebsite\(/, /setPicked\(\{/]) {
    assert.ok(calls(re).length > 0, String(re));
    for (const l of calls(re)) assert.match(l, /withChapter\(/, l.trim());
  }
});

// ── The app code ───────────────────────────────────────────────────────────
await check("nothing but the US cards offers our website: the purchase screen never does. It guards the plugin, and has Restore purchases, the disclosure, Terms and Privacy", () => {
  const ui = readFileSync("src/components/flock/StoreMembership.tsx", "utf8");
  // The one way out to checkout is Join on a card the US rule allows.
  assert.equal(ui.match(/joinOnWebsite/g)?.length, 2, "defined once, used once: by a card's Join when cards.website");
  assert.equal(ui.match(/linkFn\(/g)?.length, 1);
  assert.doesNotMatch(ui.replace(/^\s*\/\/.*$/gm, ""), /@capacitor\/browser|startMembershipTrial|startPaidCheckout|href=["']https?:/i);
  for (const id of ["store-restore", "store-disclosure", "store-buy"]) assert.match(ui, new RegExp(id));
  const appleUi = readFileSync("src/components/flock/AppleJoin.tsx", "utf8").replace(/^\s*\/\/.*$/gm, "");
  assert.doesNotMatch(appleUi, /checkout|stripe|safari|website|https?:/i);
  for (const s of ["apple-terms", "apple-renewal", "apple-price", "apple-buy", 'to="/terms"', 'to="/privacy"']) assert.ok(appleUi.includes(s), s);
  assert.match(ui, /to="\/terms"/);
  assert.match(ui, /to="\/privacy"/);
  const iap = readFileSync("src/lib/iap.ts", "utf8");
  assert.match(iap, /nativePluginAvailable\("Purchases"\)/);
  assert.match(iap, /import\("@revenuecat\/purchases-capacitor"\)/, "loaded on demand, never in the web bundle's shared code");
  assert.doesNotMatch(iap, /^import .*@revenuecat/m, "no static import of the plugin");
  const card = readFileSync("src/components/flock/BillingCardStep.tsx", "utf8");
  assert.match(card, /if \(native === true\) return <StoreMembership/);
  const join = readFileSync("src/routes/_authenticated/flock.join.tsx", "utf8");
  assert.match(join, /const toMembership = choosing && !leaving && \(native === true \|\|/, "the apps go to Membership, never a Stripe trial");
  assert.match(join, /enabled: !!access && !access\.has_membership && native === false/, "and never ask about website billing");
});

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
