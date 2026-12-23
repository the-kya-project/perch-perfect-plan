/**
 * Account deletion's membership cancellation against real Stripe TEST MODE.
 *
 *   npx --yes vite-node scripts/account-billing-stripe.ts
 *
 * Reads STRIPE_TEST_SECRET_KEY from ~/.config/kya-agent/stripe-test.env (or
 * KYA_STRIPE_TEST_ENV) and refuses anything but a test key; the key is never
 * printed. Runs cancelMembershipForDeletion with the real stripeCancelOps, the
 * same code deleteMyAccount uses, then asks Stripe for each subscription.
 * Everything it makes is under made-up customers, deleted at the end.
 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import Stripe from "stripe";
import { cancelMembershipForDeletion } from "@/lib/accountBilling";
import { stripeCancelOps } from "@/lib/billingStripeOps";

const envPath = (process.env.KYA_STRIPE_TEST_ENV ?? "~/.config/kya-agent/stripe-test.env").replace(/^~/, homedir());
const key = (readFileSync(envPath, "utf8").match(/^STRIPE_TEST_SECRET_KEY=(\S+)/m)?.[1] ?? "").replace(/^["']|["']$/g, "");
if (!/^(sk|rk)_test_/.test(key)) {
  console.error("Refusing to run: STRIPE_TEST_SECRET_KEY must be a Stripe TEST key.");
  process.exit(2);
}
const stripe = new Stripe(key, { maxNetworkRetries: 2, appInfo: { name: "Kya account deletion check" } });

let failed = 0;
const expect = (ok: boolean, what: string) => { if (!ok) failed++; console.log(`${ok ? "ok    " : "FAILED"} ${what}`); };

const logs: string[] = [];
const run = (customerId: string) => cancelMembershipForDeletion({
  readCustomer: async () => ({ data: { stripe_customer_id: customerId }, error: null }),
  loadStripe: async () => stripeCancelOps(stripe),
  logError: (l) => { logs.push(l); },
}, "account-deletion-check");

const madeCustomers: string[] = [];
let productId: string | null = null;
let priceId: string | null = null;
let clockId: string | null = null;
try {
  const product = await stripe.products.create({ name: "Kya account deletion check", metadata: { kya_account_deletion_check: "true" } });
  productId = product.id;
  const price = (await stripe.prices.create({ product: product.id, currency: "usd", unit_amount: 3000, recurring: { interval: "month" } })).id;
  priceId = price;
  const customer = async () => {
    const c = await stripe.customers.create({ email: "account-deletion-check@example.com", metadata: { kya_account_deletion_check: "true" } });
    madeCustomers.push(c.id);
    return c.id;
  };
  const make = async (c: string, over: Partial<Stripe.SubscriptionCreateParams>) =>
    stripe.subscriptions.create({ customer: c, items: [{ price }], ...over });

  // One no-card trial, exactly what joining the Flock creates.
  const a = await customer();
  const trial = await make(a, { trial_period_days: 30, trial_settings: { end_behavior: { missing_payment_method: "pause" } } });
  expect(trial.status === "trialing", `made ${trial.id}, ${trial.status}`);
  expect((await run(a)).canceled === 1, "the cancellation reports one canceled");
  const after = await stripe.subscriptions.retrieve(trial.id);
  expect(after.status === "canceled" && !after.cancel_at_period_end, `Stripe now shows ${trial.id} as ${after.status}, right away`);
  expect((await run(a)).canceled === 0, "running it again is safe and cancels nothing more");
  const again = await stripeCancelOps(stripe).cancelNow(trial.id).then(() => "no error", (e) => String(e?.code));
  expect(again === "resource_missing", `Stripe's own answer to canceling it twice: ${again}`);

  // Several at once: paying, trialing and a first payment that never finished.
  const b = await customer();
  const pm = await stripe.paymentMethods.attach("pm_card_visa", { customer: b });
  const active = await make(b, { default_payment_method: pm.id });
  const second = await make(b, { trial_period_days: 14 });
  const incomplete = await make(b, { payment_behavior: "default_incomplete" });
  expect(active.status === "active" && second.status === "trialing" && incomplete.status === "incomplete", `made ${active.status}, ${second.status}, ${incomplete.status}`);
  expect((await run(b)).canceled === 3, "all three are canceled");
  for (const s of [active, second, incomplete]) {
    const now = await stripe.subscriptions.retrieve(s.id);
    expect(now.status === "canceled" || now.status === "incomplete_expired", `was ${s.status}, Stripe now shows ${now.status}`);
  }
  const invoices = await stripe.invoices.list({ customer: b, limit: 20 });
  expect(invoices.data.length === 3 && invoices.data.every((i) => i.amount_due >= 0), `no extra invoice or credit was made (${invoices.data.length} invoices, one per subscription)`);
  const charges = await stripe.charges.list({ customer: b, limit: 10 });
  expect(charges.data.length === 1 && charges.data[0].amount_refunded === 0, "the one real test charge wasn't refunded");

  // Payment pages left open: a membership's and a card's close, a one-time one (a gift's kind) doesn't.
  const d = await customer();
  const back = "https://example.com/";
  const joining = await stripe.checkout.sessions.create({ mode: "subscription", customer: d, line_items: [{ price, quantity: 1 }], success_url: back });
  const addingCard = await stripe.checkout.sessions.create({ mode: "setup", customer: d, payment_method_types: ["card"], success_url: back });
  const oneTime = await stripe.checkout.sessions.create({ mode: "payment", customer: d, line_items: [{ price_data: { currency: "usd", product: product.id, unit_amount: 500 }, quantity: 1 }], success_url: back });
  await run(d);
  const state = async (id: string) => (await stripe.checkout.sessions.retrieve(id)).status;
  expect(await state(joining.id) === "expired", "an open membership checkout is closed");
  expect(await state(addingCard.id) === "expired", "an open add-a-card page is closed");
  expect(await state(oneTime.id) === "open", "a one-time (gift-style) checkout is left alone");
  expect((await stripeCancelOps(stripe).closeCheckout(joining.id)).status === "expired", "closing one twice is safe");
  await stripe.checkout.sessions.expire(oneTime.id);

  // A trial that ended with no card, so Stripe paused it (needs a test clock).
  const start = Math.floor(Date.now() / 1000);
  const clock = await stripe.testHelpers.testClocks.create({ frozen_time: start, name: "kya account deletion check" });
  clockId = clock.id;
  const p = (await stripe.customers.create({ test_clock: clock.id, email: "account-deletion-check@example.com" })).id;
  const paused = await make(p, { trial_period_days: 1, trial_settings: { end_behavior: { missing_payment_method: "pause" } } });
  await stripe.testHelpers.testClocks.advance(clock.id, { frozen_time: start + 2 * 86_400 });
  for (let i = 0; i < 30 && (await stripe.testHelpers.testClocks.retrieve(clock.id)).status !== "ready"; i++) await new Promise((r) => setTimeout(r, 2000));
  const was = (await stripe.subscriptions.retrieve(paused.id)).status;
  await run(p);
  const now = (await stripe.subscriptions.retrieve(paused.id)).status;
  expect(was === "paused" && now === "canceled", `was ${was}, Stripe now shows ${now}`);

  // A customer deleted in Stripe, and one Stripe has never heard of.
  const c = await customer();
  await make(c, { trial_period_days: 30 });
  await stripe.customers.del(c);
  const deletedCustomer = await run(c).then((r) => `finishes, ${r.canceled} to cancel`, () => "stops");
  expect(deletedCustomer === "finishes, 0 to cancel", `a customer already deleted in Stripe: ${deletedCustomer}`);
  const unknown = await run("cus_kyaDoesNotExist").then(() => "finishes", () => "stops");
  expect(unknown === "stops", `a customer Stripe doesn't know: ${unknown}`);
  expect(logs.every((l) => !l.includes(key) && !l.includes("@")), "no key or email in the logs");
  for (const l of logs) console.log(`log    ${l}`);
} finally {
  for (const id of madeCustomers) await stripe.customers.del(id).catch(() => {});
  if (clockId) await stripe.testHelpers.testClocks.del(clockId).catch(() => {});
  if (priceId) await stripe.prices.update(priceId, { active: false }).catch(() => {});
  if (productId) await stripe.products.update(productId, { active: false }).catch(() => {});
}
console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
