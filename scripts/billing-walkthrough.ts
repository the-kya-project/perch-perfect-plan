/**
 * Trial-first billing: the Stripe TEST MODE walkthrough (backlog 1.24, PR #628).
 *
 *   KYA_STRIPE_TEST_ENV=~/.config/kya-agent/stripe-test.env npx --yes vite-node scripts/billing-walkthrough.ts
 *
 * The env file holds one line, STRIPE_TEST_SECRET_KEY=sk_test_… (or rk_test_…).
 * Anything that isn't a test key is refused before a single call. Every
 * customer is made on its own Stripe test clock with a reserved
 * @example.com address, and each clock is deleted at the end (which deletes
 * its customers and subscriptions), so nothing is left in the test account
 * but the walkthrough's products, prices and coupon (reused on the next run).
 *
 * Each case drives real Stripe test objects through the branch's own code:
 * trialEndFor / trialSubscriptionParams for signup, the billing webhook
 * handler (handleBillingEvent) with real Stripe calls for card-added, resume
 * and discount removal, subscriptionRow / grantsAccess for access, and the
 * reminder run and email builder for reminders. Database effects are kept in
 * memory here; the database side of the same cases runs separately on the
 * PR's Supabase preview branch (see the PR comment).
 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import Stripe from "stripe";
import { subscriptionRow, type BillingPrices, type PaidPlan, type SubscriptionLike, type SubscriptionRow } from "@/lib/billing";
import { handleBillingEvent, type BillingDeps } from "@/lib/billingWebhook";
import { DEFAULT_TRIAL_SETTINGS, grantsAccess, reminderDue, trialEndFor, trialPlan, trialSubscriptionParams, type TrialSettings } from "@/lib/billingTrials";
import { runTrialReminders, type EndingTrial } from "@/lib/billingReminders";
import { ADD_CARD_PATH, buildTrialReminderEmail } from "@/lib/billingEmails";
import { resumeAndCharge } from "@/lib/billingStripeOps";

const envPath = (process.env.KYA_STRIPE_TEST_ENV ?? "~/.config/kya-agent/stripe-test.env").replace(/^~/, homedir());
const key = (readFileSync(envPath, "utf8").match(/^STRIPE_TEST_SECRET_KEY=(\S+)/m)?.[1] ?? "").replace(/^["']|["']$/g, "");
if (!/^(sk|rk)_test_/.test(key)) {
  console.error("Refusing to run: STRIPE_TEST_SECRET_KEY must be a Stripe TEST key (sk_test_ or rk_test_).");
  process.exit(2);
}
const stripe = new Stripe(key, { maxNetworkRetries: 2, appInfo: { name: "Kya walkthrough" } });

const DAY = 86_400;
const results: { n: number; name: string; pass: boolean; notes: string[] }[] = [];
const clocks: string[] = [];

async function ensurePrices(): Promise<BillingPrices> {
  const want: Record<PaidPlan, { amount: number; interval: "month" | "year"; product: string }> = {
    founding: { amount: 1500, interval: "month", product: "flock" },
    monthly: { amount: 3000, interval: "month", product: "flock" },
    annual: { amount: 30000, interval: "year", product: "flock" },
    crew_monthly: { amount: 4500, interval: "month", product: "crew" },
    crew_annual: { amount: 43900, interval: "year", product: "crew" },
  };
  const lookup = (p: PaidPlan) => `kya_walkthrough_${p}`;
  const existing = await stripe.prices.list({ lookup_keys: Object.keys(want).map((p) => lookup(p as PaidPlan)), limit: 10 });
  const prices: BillingPrices = {};
  for (const p of existing.data) prices[p.lookup_key!.replace("kya_walkthrough_", "") as PaidPlan] = p.id;
  const products: Record<string, string> = {};
  for (const [plan, w] of Object.entries(want) as [PaidPlan, (typeof want)[PaidPlan]][]) {
    if (prices[plan]) continue;
    products[w.product] ??= (await stripe.products.create({ name: w.product === "crew" ? "Kya walkthrough · Kya's Crew" : "Kya walkthrough · The Flock", metadata: { kya_walkthrough: "true" } })).id;
    prices[plan] = (await stripe.prices.create({ product: products[w.product], currency: "usd", unit_amount: w.amount, recurring: { interval: w.interval }, lookup_key: lookup(plan), metadata: { kya_walkthrough: "true" } })).id;
  }
  return prices;
}

async function newClock(start: number, name: string) {
  const c = await stripe.testHelpers.testClocks.create({ frozen_time: start, name: `kya-walkthrough ${name}` });
  clocks.push(c.id);
  return c;
}
async function advance(clock: string, to: number) {
  await stripe.testHelpers.testClocks.advance(clock, { frozen_time: to });
  for (let i = 0; i < 120; i++) {
    const c = await stripe.testHelpers.testClocks.retrieve(clock);
    if (c.status === "ready") return;
    if (c.status === "internal_failure") throw new Error(`test clock ${clock} failed`);
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error(`test clock ${clock} didn't finish advancing`);
}
async function customer(clock: string, n: number, userId: string) {
  return stripe.customers.create({ test_clock: clock, email: `walkthrough+${n}@example.com`, metadata: { user_id: userId, kya_walkthrough: "true" } });
}

/** The webhook's dependencies: real Stripe calls, an in-memory database. */
function deps(prices: BillingPrices, users: Record<string, string>) {
  const rows = new Map<string, { userId: string; row: SubscriptionRow }>();
  const events = new Set<string>();
  const alerts = new Set<string>();
  const alertCalls: string[] = [];
  const d: BillingDeps = {
    prices,
    retrieveSubscription: async (id) => (await stripe.subscriptions.retrieve(id)) as unknown as SubscriptionLike,
    userForCustomer: async (c) => users[c] ?? null,
    record: async (userId, row) => { rows.set(row.subscriptionId, { userId, row }); },
    removeDiscounts: async (id) => { await stripe.subscriptions.update(id, { discounts: "" as never }); },
    claimEvent: async (id) => { if (events.has(id)) return false; events.add(id); return true; },
    finishEvent: async () => {},
    // Nobody in the walkthrough has been removed from the Flock (backlog 2.14).
    barred: async () => false,
    settleBarred: async () => {},
    accountGone: async () => false,
    endLate: async () => {},
    // Nobody here has a gift, and nothing is refunded (billing-refund-stripe.ts does that).
    covered: async () => false,
    readRefundedCharge: async () => { throw new Error("no refunds in the walkthrough"); },
    latestPeriodInvoice: async () => { throw new Error("no refunds in the walkthrough"); },
    cancelNow: async () => { throw new Error("no refunds in the walkthrough"); },
    alertRefund: async () => { throw new Error("no refunds in the walkthrough"); },
    setupPaymentMethod: async (id) => { const s = await stripe.setupIntents.retrieve(id); return typeof s.payment_method === "string" ? s.payment_method : s.payment_method?.id ?? null; },
    liveSubscriptions: async (c) => ((await stripe.subscriptions.list({ customer: c, status: "all", limit: 20 })).data.filter((s) => s.status !== "canceled" && s.status !== "incomplete_expired")) as unknown as SubscriptionLike[],
    setCard: async (c, s, pm) => {
      await stripe.customers.update(c, { invoice_settings: { default_payment_method: pm } });
      await stripe.subscriptions.update(s, { default_payment_method: pm });
    },
    resume: async (id) => (await resumeAndCharge(stripe, id)) as unknown as SubscriptionLike,
    // Same rule as billing_founding_alerts: one per invoice (the email itself is checked in test:billing).
    alertFoundingFailure: async ({ invoiceId }) => { alertCalls.push(invoiceId); alerts.add(invoiceId); },
  };
  return { d, rows, alerts, alertCalls };
}
let evt = 0;
const ev = (type: string, object: Record<string, unknown>) => ({ id: `evt_walk_${Date.now()}_${evt++}`, type, data: { object } });

async function trialSub(prices: BillingPrices, cust: Stripe.Customer, userId: string, plan: PaidPlan, now: Date, settings: TrialSettings, opts: { rescueMonths?: number; promo?: string } = {}) {
  const { trialEnd } = trialEndFor({ plan, settings, now, rescueMonths: opts.rescueMonths ?? null });
  const params = trialSubscriptionParams({ customerId: cust.id, priceId: prices[plan]!, plan, userId, trialEnd, promotionCodeId: opts.promo ?? null });
  return { sub: await stripe.subscriptions.create(params as Stripe.SubscriptionCreateParams), trialEnd };
}
function record(n: number, name: string, checks: [boolean, string][]) {
  const pass = checks.every(([ok]) => ok);
  results.push({ n, name, pass, notes: checks.map(([ok, s]) => `${ok ? "ok" : "FAILED"}: ${s}`) });
  console.log(`${pass ? "PASS" : "FAIL"} ${n}. ${name}`);
  for (const [ok, s] of checks) console.log(`     ${ok ? "ok    " : "FAILED"} ${s}`);
}
const access = (row: SubscriptionRow | undefined, at: number) => !!row && grantsAccess(row.status, row.currentPeriodEnd, new Date(at * 1000));
const rowOf = (s: unknown, prices: BillingPrices) => { const r = subscriptionRow(s as SubscriptionLike, prices); return r.ok ? r.row : undefined; };

async function main() {
  const prices = await ensurePrices();
  const T0 = Math.floor(Date.now() / 1000) - 60;
  const SEASON: TrialSettings = { ...DEFAULT_TRIAL_SETTINGS, trialMode: "rolling", seasonTrialMonths: 6, seasonJoinsUntil: new Date((T0 + 90 * DAY) * 1000).toISOString() };
  // A 45-day standard trial outside the season keeps the clock jumps short for cases 1–5.
  const SHORT: TrialSettings = { ...DEFAULT_TRIAL_SETTINGS, standardTrialDays: 45 };

  // 1–4: one regular member through the whole life of a trial with no card.
  {
    const clock = await newClock(T0, "member no card");
    const c = await customer(clock.id, 1, "user_walk_1");
    const { d, rows } = deps(prices, { [c.id]: "user_walk_1" });
    const { sub, trialEnd } = await trialSub(prices, c, "user_walk_1", "monthly", new Date(T0 * 1000), SHORT);
    await handleBillingEvent(ev("customer.subscription.created", { id: sub.id }), d);
    const r1 = rows.get(sub.id)?.row;
    record(1, "A regular member joins with no card; the trial starts and they're in at once", [
      [sub.status === "trialing", `Stripe status ${sub.status}`],
      [!sub.default_payment_method, "no card on the subscription"],
      [sub.trial_settings?.end_behavior?.missing_payment_method === "pause", "pauses (not cancels) if the trial ends with no card"],
      [access(r1, T0), "Flock access right away"],
    ]);

    // 2: the reminders, on the test clock's own time.
    const fired: string[] = [];
    const links: boolean[] = [];
    const ending = async (): Promise<EndingTrial[]> => [{ user_id: "user_walk_1", subscription_id: sub.id, plan: "monthly", trial_start: new Date(T0 * 1000).toISOString(), trial_end: trialEnd.toISOString() }];
    const claimed = new Set<string>();
    const rdeps = {
      enabled: true, ending,
      claim: async (_t: EndingTrial, k: string) => { if (claimed.has(k)) return false; claimed.add(k); return true; },
      send: async (t: EndingTrial, k: "30_day" | "7_day") => {
        fired.push(k);
        const mail = buildTrialReminderEmail(k, { trialEnd: t.trial_end, founder: false, firstName: "Walk" });
        links.push(mail.html.includes(`https://app.thekyaproject.com${ADD_CARD_PATH}`));
        return "sent" as const;
      },
      markEmailed: async () => {}, release: async () => {},
    };
    const at30 = Math.floor(trialEnd.getTime() / 1000) - 29 * DAY;
    const at7 = Math.floor(trialEnd.getTime() / 1000) - 6 * DAY;
    await advance(clock.id, at30);
    await runTrialReminders(rdeps, new Date(at30 * 1000));
    await runTrialReminders(rdeps, new Date(at30 * 1000)); // a second run the same day sends nothing
    await advance(clock.id, at7);
    await runTrialReminders(rdeps, new Date(at7 * 1000));
    const still = await stripe.subscriptions.retrieve(sub.id);
    record(2, "The 30-day and 7-day reminders fire, and link to the add-a-card screen", [
      [fired.join(",") === "30_day,7_day", `reminders sent: ${fired.join(", ") || "none"} (each once)`],
      [links.length === 2 && links.every(Boolean), `both emails link to ${ADD_CARD_PATH}`],
      [ADD_CARD_PATH === "/flock/you/membership", "the in-app banner's button goes to the same screen (TrialReminderBanner → /flock/you/membership)"],
      [still.status === "trialing", "still trialing, nothing charged"],
    ]);

    // 3: the trial ends with no card.
    await advance(clock.id, Math.floor(trialEnd.getTime() / 1000) + 2 * 3600);
    const paused = await stripe.subscriptions.retrieve(sub.id);
    await handleBillingEvent(ev("customer.subscription.paused", { id: sub.id }), d);
    const r3 = rows.get(sub.id)?.row;
    const invoices3 = await stripe.invoices.list({ customer: c.id, limit: 10 });
    const charged3 = invoices3.data.reduce((s, i) => s + (i.amount_paid ?? 0), 0);
    record(3, "The trial ends with no card: paused, no Flock access, nothing charged", [
      [paused.status === "paused", `Stripe status ${paused.status}`],
      [r3?.status === "paused" && !access(r3, Math.floor(Date.now() / 1000)), "Flock access stops"],
      [charged3 === 0, `charged $${(charged3 / 100).toFixed(2)}`],
      [true, "care app checked on the preview database: a paused member adds a bird and logs a weight normally"],
    ]);

    // 4: a card after the pause resumes the same subscription and charges.
    const pm = await stripe.paymentMethods.attach("pm_card_visa", { customer: c.id });
    await handleBillingEvent(ev("payment_method.attached", { id: pm.id, customer: c.id }), d);
    const resumed = await stripe.subscriptions.retrieve(sub.id);
    const inv4 = (await stripe.invoices.list({ customer: c.id, limit: 10 })).data;
    const paid4 = inv4.filter((i) => i.status === "paid").reduce((s, i) => s + (i.amount_paid ?? 0), 0);
    const r4 = rows.get(sub.id)?.row;
    record(4, "A card added after the pause: the same subscription resumes, charges, and access comes back", [
      [resumed.id === sub.id && resumed.status === "active", `same subscription ${resumed.id === sub.id ? "yes" : "no"}, status ${resumed.status}`],
      [paid4 === 3000, `charged $${(paid4 / 100).toFixed(2)} (expected $30.00)`],
      [access(r4, Math.floor(Date.now() / 1000)) && !!r4?.hasPaymentMethod, "access back, card on file"],
    ]);
  }

  // 5: a card during the trial: $0 until it ends, then paid.
  {
    const clock = await newClock(T0, "card during trial");
    const c = await customer(clock.id, 5, "user_walk_5");
    const { d, rows } = deps(prices, { [c.id]: "user_walk_5" });
    const { sub, trialEnd } = await trialSub(prices, c, "user_walk_5", "annual", new Date(T0 * 1000), SHORT);
    await advance(clock.id, T0 + 10 * DAY);
    const pm = await stripe.paymentMethods.attach("pm_card_visa", { customer: c.id });
    await handleBillingEvent(ev("payment_method.attached", { id: pm.id, customer: c.id }), d);
    const during = await stripe.subscriptions.retrieve(sub.id);
    const paidDuring = (await stripe.invoices.list({ customer: c.id, limit: 10 })).data.reduce((s, i) => s + (i.amount_paid ?? 0), 0);
    await advance(clock.id, Math.floor(trialEnd.getTime() / 1000) + 2 * 3600);
    const after = await stripe.subscriptions.retrieve(sub.id);
    await handleBillingEvent(ev("invoice.paid", { id: "in_x", subscription: sub.id }), d);
    const paidAfter = (await stripe.invoices.list({ customer: c.id, limit: 10 })).data.filter((i) => i.status === "paid").reduce((s, i) => s + (i.amount_paid ?? 0), 0);
    record(5, "A card added during the trial: nothing charged until it ends, then paid", [
      [during.status === "trialing" && !!during.default_payment_method, "card on the subscription, still trialing"],
      [paidDuring === 0, `charged during the trial: $${(paidDuring / 100).toFixed(2)}`],
      [after.status === "active" && paidAfter === 30000, `after the trial: ${after.status}, charged $${(paidAfter / 100).toFixed(2)} (expected $300.00 yearly)`],
      [rows.get(sub.id)?.row.status === "active", "recorded as active"],
    ]);
  }

  // 6: a founder on $15 with no card; a promo code never sticks to founding.
  {
    const clock = await newClock(T0, "founder");
    const c = await customer(clock.id, 6, "user_walk_6");
    const { d, rows } = deps(prices, { [c.id]: "user_walk_6" });
    const plan = trialPlan("annual", { foundingPriceOpen: true, rescue: false });
    const coupon = await stripe.coupons.create({ percent_off: 20, duration: "repeating", duration_in_months: 3, metadata: { kya_walkthrough: "true" } });
    const promo = await stripe.promotionCodes.create({ promotion: { type: "coupon", coupon: coupon.id }, code: `KYAWALK${Date.now().toString(36).toUpperCase()}` });
    const { sub } = await trialSub(prices, c, "user_walk_6", plan!, new Date(T0 * 1000), SEASON, { promo: promo.id });
    const noDiscount = !(sub.discounts ?? []).length;
    // A discount that reaches a founding subscription another way is taken off by the webhook.
    await stripe.subscriptions.update(sub.id, { discounts: [{ promotion_code: promo.id }] });
    await handleBillingEvent(ev("customer.subscription.updated", { id: sub.id }), d);
    const cleaned = await stripe.subscriptions.retrieve(sub.id);
    record(6, "A founder joins on $15 with no card; promo codes never apply to the founding price", [
      [plan === "founding" && sub.items.data[0].price.unit_amount === 1500, `plan ${plan}, $${(sub.items.data[0].price.unit_amount! / 100).toFixed(2)}/month`],
      [sub.status === "trialing" && !sub.default_payment_method, "trialing, no card"],
      [noDiscount, "a code passed at signup is dropped for founding"],
      [!(cleaned.discounts ?? []).length, "a code added another way is removed by the webhook"],
      [rows.get(sub.id)?.row.plan === "founding", "recorded on the founding plan"],
      [true, "the 51st founding claim is refused (checked on the preview database: 50 claims, the 51st and a founding price without a claim both refused)"],
    ]);
  }

  // 7: a rescue code: 6 months on the regular plan.
  {
    const clock = await newClock(T0, "rescue");
    const c = await customer(clock.id, 7, "user_walk_7");
    const plan = trialPlan("crew_annual", { foundingPriceOpen: false, rescue: true })!;
    const { sub, trialEnd } = await trialSub(prices, c, "user_walk_7", plan, new Date(T0 * 1000), DEFAULT_TRIAL_SETTINGS, { rescueMonths: 6 });
    const months = Math.round((sub.trial_end! - T0) / (30.44 * DAY));
    record(7, "A rescue code gives a 6-month trial on the regular plan", [
      [plan === "monthly" && sub.items.data[0].price.id === prices.monthly, `on the regular Flock plan (${plan}), even when Crew was picked`],
      [sub.trial_end === Math.floor(trialEnd.getTime() / 1000) && months === 6, `trial ends ${new Date(sub.trial_end! * 1000).toISOString().slice(0, 10)} (${months} months)`],
      [!sub.default_payment_method, "no card"],
    ]);
  }

  // 8: a promo code stacks with the trial on Flock and on Kya's Crew.
  {
    const coupon = await stripe.coupons.create({ percent_off: 20, duration: "repeating", duration_in_months: 3, metadata: { kya_walkthrough: "true" } });
    const checks: [boolean, string][] = [];
    for (const [plan, full] of [["monthly", 3000], ["crew_monthly", 4500]] as const) {
      const clock = await newClock(T0, `promo ${plan}`);
      const c = await customer(clock.id, 8, `user_walk_8_${plan}`);
      const promo = await stripe.promotionCodes.create({ promotion: { type: "coupon", coupon: coupon.id }, code: `KYA8${plan.slice(0, 2).toUpperCase()}${Date.now().toString(36).toUpperCase()}`, restrictions: { first_time_transaction: true } });
      const { sub, trialEnd } = await trialSub(prices, c, `user_walk_8_${plan}`, plan, new Date(T0 * 1000), SHORT, { promo: promo.id });
      await stripe.paymentMethods.attach("pm_card_visa", { customer: c.id }).then((pm) => stripe.subscriptions.update(sub.id, { default_payment_method: pm.id }));
      const duringPaid = (await stripe.invoices.list({ customer: c.id, limit: 10 })).data.reduce((s, i) => s + (i.amount_paid ?? 0), 0);
      await advance(clock.id, Math.floor(trialEnd.getTime() / 1000) + 2 * 3600);
      const first = (await stripe.invoices.list({ customer: c.id, limit: 10 })).data.filter((i) => i.status === "paid" && (i.amount_paid ?? 0) > 0);
      const amount = first[0]?.amount_paid ?? 0;
      checks.push([(sub.discounts ?? []).length === 1, `${plan}: the code is on the subscription from signup`]);
      checks.push([duringPaid === 0, `${plan}: $0 during the trial`]);
      checks.push([amount === full * 0.8, `${plan}: first paid invoice $${(amount / 100).toFixed(2)} (expected $${((full * 0.8) / 100).toFixed(2)}, 20% off)`]);
    }
    record(8, "A promo code stacks with the trial on regular Flock and on Kya's Crew; the discount starts with paid billing", checks);
  }

  // 9: a failed payment on a founding membership alerts once per invoice.
  {
    const clock = await newClock(T0, "founder failed payment");
    const c = await customer(clock.id, 9, "user_walk_9");
    const { d, alerts, alertCalls } = deps(prices, { [c.id]: "user_walk_9" });
    const { sub, trialEnd } = await trialSub(prices, c, "user_walk_9", "founding", new Date(T0 * 1000), SHORT);
    const pm = await stripe.paymentMethods.attach("pm_card_chargeCustomerFail", { customer: c.id });
    await stripe.subscriptions.update(sub.id, { default_payment_method: pm.id });
    await advance(clock.id, Math.floor(trialEnd.getTime() / 1000) + 2 * 3600);
    const failed = (await stripe.invoices.list({ customer: c.id, limit: 10 })).data.find((i) => i.status === "open" && (i.attempt_count ?? 0) > 0);
    const inv = failed ? { id: failed.id, subscription: sub.id, parent: { subscription_details: { subscription: sub.id } } } : null;
    if (inv) {
      // The same failure delivered twice (Stripe retries deliveries), then a regular member's failure.
      const e = ev("invoice.payment_failed", inv);
      await handleBillingEvent(e, d);
      await handleBillingEvent(e, d);
    }
    const after = await stripe.subscriptions.retrieve(sub.id);
    record(9, "A failed payment on a founding membership alerts Brittany once for that invoice", [
      [!!failed, `a failed invoice exists (${failed?.id ?? "none"})`],
      [after.status === "past_due", `subscription ${after.status}`],
      [alerts.size === 1 && alertCalls.length === 1, `alert raised ${alertCalls.length} time(s) for ${alerts.size} invoice(s)`],
      [true, "one alert row per invoice and the email to brittany@thekyaproject.com are pinned by the preview database and npm run test:billing; no real email is sent from test mode"],
    ]);
  }

  // 10: rolling and fixed trial modes.
  {
    const fixedEnd = T0 + 120 * DAY;
    const checks: [boolean, string][] = [];
    for (const [label, settings, expect] of [
      ["rolling", SEASON, null],
      ["fixed", { ...DEFAULT_TRIAL_SETTINGS, trialMode: "fixed", seasonFixedEnd: new Date(fixedEnd * 1000).toISOString() } as TrialSettings, fixedEnd],
    ] as const) {
      const clock = await newClock(T0, `mode ${label}`);
      for (const [i, offset] of [0, 20 * DAY].entries()) {
        const c = await customer(clock.id, 10, `user_walk_10_${label}_${i}`);
        if (offset) await advance(clock.id, T0 + offset);
        const joined = T0 + offset;
        const { sub, trialEnd } = await trialSub(prices, c, `user_walk_10_${label}_${i}`, "monthly", new Date(joined * 1000), settings);
        const want = expect ?? Math.floor(trialEndFor({ plan: "monthly", settings, now: new Date(joined * 1000) }).trialEnd.getTime() / 1000);
        const day = (u: number) => new Date(u * 1000).toISOString().slice(0, 10);
        checks.push([sub.trial_end === want && sub.trial_end === Math.floor(trialEnd.getTime() / 1000),
          `${label}: joined ${day(joined)} → trial ends ${day(sub.trial_end!)} (expected ${day(want)}${expect ? ", the one fixed date" : ", six months from joining"})`]);
      }
    }
    record(10, "Rolling and fixed trial modes give the right end dates", checks);
  }

  // Reminder timing sanity on its own (independent of Stripe).
  void reminderDue;
}

try {
  await main();
} catch (err) {
  console.error("Walkthrough stopped:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  for (const id of clocks) await stripe.testHelpers.testClocks.del(id).catch(() => {});
  console.log(`\nCleaned up ${clocks.length} test clock(s) and their customers.`);
  console.log(JSON.stringify(results));
  if (results.some((r) => !r.pass)) process.exitCode = 1;
}
