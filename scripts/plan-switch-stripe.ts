/**
 * Moves to a cheaper plan that wait for the paid time to end, against real
 * Stripe TEST MODE, on test clocks.
 *
 *   npx --yes vite-node scripts/plan-switch-stripe.ts
 *
 * Reads STRIPE_TEST_SECRET_KEY like scripts/billing-refund-stripe.ts and
 * refuses anything but a test key. Each member gets a waiting switch in the
 * shape Stripe's own page makes, then the app's real code moves the next charge
 * (a gift, rescue months or a beta code) and reads it for the email before a
 * charge. The clock then passes the new day. Customers go with their clocks;
 * products and prices are archived. The no-card trial's portal settings are
 * only worked out, never saved.
 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import Stripe from "stripe";
import { moveNextCharge, noticeOps } from "@/lib/billingStripeOps";
import { trialPortalFeatures } from "@/lib/founderPortal";
import type { BillingPrices } from "@/lib/billing";

const envPath = (process.env.KYA_STRIPE_TEST_ENV ?? "~/.config/kya-agent/stripe-test.env").replace(/^~/, homedir());
const key = (readFileSync(envPath, "utf8").match(/^STRIPE_TEST_SECRET_KEY=(\S+)/m)?.[1] ?? "").replace(/^["']|["']$/g, "");
if (!/^(sk|rk)_test_/.test(key)) {
  console.error("Refusing to run: STRIPE_TEST_SECRET_KEY must be a Stripe TEST key.");
  process.exit(2);
}
const stripe = new Stripe(key, { maxNetworkRetries: 2, appInfo: { name: "Kya plan switch check" } });
const DAY = 86_400;
let failed = 0;
const expect = (ok: boolean, what: string) => { if (!ok) failed++; console.log(`${ok ? "ok    " : "FAILED"} ${what}`); };
const clocks: string[] = [];
const made: { products: string[]; prices: string[] } = { products: [], prices: [] };

const advance = async (clock: string, to: number) => {
  for (let at = (await stripe.testHelpers.testClocks.retrieve(clock)).frozen_time; at < to; ) {
    at = Math.min(to, at + 55 * DAY);
    await stripe.testHelpers.testClocks.advance(clock, { frozen_time: at });
    for (let i = 0; ; i++) {
      if ((await stripe.testHelpers.testClocks.retrieve(clock)).status === "ready") break;
      if (i > 60) throw new Error("the test clock didn't finish moving");
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
};

async function member(name: string, from: string, to: string, cents: number, trial: boolean, prices: BillingPrices) {
  const start = Math.floor(Date.now() / 1000);
  const clock = (await stripe.testHelpers.testClocks.create({ frozen_time: start, name: `kya plan switch: ${name}` })).id;
  clocks.push(clock);
  const customer = (await stripe.customers.create({ test_clock: clock })).id;
  const card = (await stripe.paymentMethods.attach("pm_card_visa", { customer })).id;
  const sub = await stripe.subscriptions.create({ customer, default_payment_method: card, items: [{ price: from }], ...(trial ? { trial_end: start + 40 * DAY } : {}) });
  const schedule = await stripe.subscriptionSchedules.create({ from_subscription: sub.id });
  const now = schedule.phases[0];
  await stripe.subscriptionSchedules.update(schedule.id, {
    end_behavior: "release",
    phases: [
      { items: [{ price: from }], start_date: now.start_date, end_date: now.end_date, ...(now.trial_end ? { trial_end: now.trial_end } : {}) },
      { items: [{ price: to }], end_date: now.end_date + 1 },
    ],
  });
  const refused = await stripe.subscriptions.update(sub.id, { trial_end: now.end_date + 60 * DAY, proration_behavior: "none" }).then(() => false, () => true);
  expect(refused, `${name}: Stripe refuses to move the charge the ordinary way`);

  const before = (await stripe.invoices.list({ customer })).data.reduce((n, i) => n + i.amount_paid, 0);
  const moveTo = now.end_date + 60 * DAY;
  const moved = await moveNextCharge(stripe, sub.id, { trial_end: moveTo, proration_behavior: "none", metadata: { rescue_redemption: "test" } });
  expect(moved.trial_end === moveTo && moved.items.data[0].price.id === from && moved.metadata.rescue_redemption === "test", `${name}: the charge moves, the plan stays, and the note is kept`);
  expect((await stripe.invoices.list({ customer })).data.reduce((n, i) => n + i.amount_paid, 0) === before, `${name}: nothing is charged for moving it`);
  const notice = noticeOps(stripe, prices);
  const [fresh, charge] = [await notice.readSubscription(sub.id), await notice.previewCharge(sub.id)];
  expect(!!fresh.nextPlan && fresh.nextPlan !== fresh.plan && charge.firstCents === cents, `${name}: the email before the charge names the new plan and ${cents} cents`);

  await advance(clock, moveTo - DAY);
  expect((await stripe.subscriptions.retrieve(sub.id)).items.data[0].price.id === from, `${name}: still the same plan the day before`);
  await advance(clock, moveTo + 2 * 3600);
  const after = await stripe.subscriptions.retrieve(sub.id);
  const paid = (await stripe.invoices.list({ customer })).data.filter((i) => i.created >= moveTo - 60);
  expect(after.status === "active" && after.items.data[0].price.id === to && !after.schedule, `${name}: the new plan starts on the new day`);
  expect(paid.length === 1 && paid[0].amount_paid === cents, `${name}: charged once, ${cents} cents`);
}

try {
  const price = async (product: string, cents: number, interval: "month" | "year") => {
    const id = (await stripe.prices.create({ product, currency: "usd", unit_amount: cents, recurring: { interval } })).id;
    made.prices.push(id);
    return id;
  };
  for (const name of ["Kya plan switch: Flock", "Kya plan switch: Crew"]) made.products.push((await stripe.products.create({ name })).id);
  const [flock, crew] = made.products;
  const prices: BillingPrices = {
    monthly: await price(flock, 3000, "month"), annual: await price(flock, 30000, "year"),
    crew_monthly: await price(crew, 4500, "month"), crew_annual: await price(crew, 43900, "year"),
  };
  await Promise.all([
    member("paid, Crew to Flock", prices.crew_monthly!, prices.monthly!, 3000, false, prices),
    member("trial, yearly to monthly", prices.annual!, prices.monthly!, 3000, true, prices),
  ]);
  const usual = (await stripe.billingPortal.configurations.list({ is_default: true, expand: ["data.features.subscription_update.products"] })).data[0];
  if (usual?.features.subscription_update.enabled) {
    const f = trialPortalFeatures(usual.features).subscription_update!;
    expect(f.trial_update_behavior === "continue_trial" && !(f.schedule_at_period_end as { conditions: unknown[] }).conditions.length && !!(f.products as unknown[]).length, "no-card trial's page: keeps the trial, switches at once, offers the plans");
  }
} catch (err) {
  failed++;
  console.error("FAILED", err instanceof Error ? err.message : err);
} finally {
  for (const id of clocks) await stripe.testHelpers.testClocks.del(id).catch(() => console.error("left behind", id));
  for (const id of made.prices) await stripe.prices.update(id, { active: false }).catch(() => console.error("left behind", id));
  for (const id of made.products) await stripe.products.update(id, { active: false }).catch(() => console.error("left behind", id));
}
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
