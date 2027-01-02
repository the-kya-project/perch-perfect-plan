/**
 * Membership refunds against real Stripe TEST MODE, on a test clock.
 *
 *   npx --yes vite-node scripts/billing-refund-stripe.ts
 *
 * Reads STRIPE_TEST_SECRET_KEY from ~/.config/kya-agent/stripe-test.env (or
 * KYA_STRIPE_TEST_ENV) and refuses anything but a test key; the key is never
 * printed. Members pay, are refunded, and the real webhook handler
 * (handleBillingEvent) runs with the real Stripe calls (refundOps); only the
 * database and the email are stand-ins. Then the clock moves on two months to
 * show nothing more is charged. Stripe doesn't deliver the events here: the
 * refund's own event is built from the charge. Everything it makes is deleted
 * or archived at the end.
 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import Stripe from "stripe";
import { refundOps } from "@/lib/billingStripeOps";
import { handleBillingEvent, type BillingDeps } from "@/lib/billingWebhook";
import type { SubscriptionLike, SubscriptionRow } from "@/lib/billing";
import type { RefundAlert } from "@/lib/billingRefunds";

const envPath = (process.env.KYA_STRIPE_TEST_ENV ?? "~/.config/kya-agent/stripe-test.env").replace(/^~/, homedir());
const key = (readFileSync(envPath, "utf8").match(/^STRIPE_TEST_SECRET_KEY=(\S+)/m)?.[1] ?? "").replace(/^["']|["']$/g, "");
if (!/^(sk|rk)_test_/.test(key)) {
  console.error("Refusing to run: STRIPE_TEST_SECRET_KEY must be a Stripe TEST key.");
  process.exit(2);
}
const stripe = new Stripe(key, { maxNetworkRetries: 2, appInfo: { name: "Kya refund check" } });

let failed = 0;
const expect = (ok: boolean, what: string) => { if (!ok) failed++; console.log(`${ok ? "ok    " : "FAILED"} ${what}`); };

let clockId = "";
let productId = "";
const prices: string[] = [];
const advance = async (to: number) => {
  await stripe.testHelpers.testClocks.advance(clockId, { frozen_time: to });
  for (let i = 0; i < 60; i++) {
    if ((await stripe.testHelpers.testClocks.retrieve(clockId)).status === "ready") return;
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error("the test clock didn't finish moving");
};

try {
  const start = Math.floor(Date.now() / 1000);
  clockId = (await stripe.testHelpers.testClocks.create({ frozen_time: start, name: "kya refund check" })).id;
  productId = (await stripe.products.create({ name: "Kya refund check" })).id;
  const price = async (cents: number) => {
    const id = (await stripe.prices.create({ product: productId, currency: "usd", unit_amount: cents, recurring: { interval: "month" } })).id;
    prices.push(id);
    return id;
  };
  const [monthly, founding] = await Promise.all([price(3000), price(1500)]);

  const known = new Set<string>();
  const rows = new Map<string, SubscriptionRow>();
  const events = new Set<string>();
  const alerts: RefundAlert[] = [];
  const unused = async (): Promise<never> => { throw new Error("not used here"); };
  const deps: BillingDeps = {
    prices: { monthly, founding },
    retrieveSubscription: async (id) => (await stripe.subscriptions.retrieve(id)) as unknown as SubscriptionLike,
    userForCustomer: async (c) => (known.has(c) ? `user of ${c}` : null),
    record: async (_u, row) => { rows.set(row.subscriptionId, row); },
    claimEvent: async (id) => !events.has(id),
    finishEvent: async (id) => { events.add(id); },
    removeDiscounts: unused, setupPaymentMethod: unused, liveSubscriptions: unused, setCard: unused, resume: unused, alertFoundingFailure: unused,
    ...refundOps(stripe),
    barred: async () => false,
    settleBarred: async () => {},
    accountGone: async () => false,
    endLate: async () => {},
    alertRefund: async (a) => { if (!alerts.some((x) => x.refundId === a.refundId)) alerts.push(a); },
  };
  const member = async (priceId: string) => {
    const customer = (await stripe.customers.create({ test_clock: clockId })).id;
    known.add(customer);
    const pm = await stripe.paymentMethods.attach("pm_card_visa", { customer });
    const s = await stripe.subscriptions.create({ customer, items: [{ price: priceId }], default_payment_method: pm.id });
    return { customer, sub: s.id, periodEnd: s.items.data[0].current_period_end };
  };
  const charges = async (customer: string) => (await stripe.charges.list({ customer, limit: 20 })).data; // newest first
  let n = 0;
  const refund = async (charge: string, amount?: number) => {
    await stripe.refunds.create({ charge, ...(amount ? { amount } : {}) });
    const c = await stripe.charges.retrieve(charge);
    const event = { id: `evt_check_${++n}`, type: "charge.refunded", data: { object: c as unknown as Record<string, unknown> & { id: string } } };
    const r = await handleBillingEvent(event, deps);
    return { event, outcome: "outcome" in r ? r.outcome : r.handled };
  };
  const status = async (sub: string) => (await stripe.subscriptions.retrieve(sub)).status;

  const [a, b, c] = await Promise.all([member(monthly), member(founding), member(monthly)]);
  expect((await charges(a.customer)).length === 1 && (await status(a.sub)) === "active", "three members paid and are active");

  // A: a full refund.
  const full = await refund((await charges(a.customer))[0].id);
  expect(full.outcome === "canceled" && (await status(a.sub)) === "canceled", `full refund: Stripe shows ${await status(a.sub)}`);
  const row = rows.get(a.sub)!;
  expect(row.status === "canceled" && Date.parse(row.currentPeriodEnd!) / 1000 <= start + 600 && Date.parse(row.currentPeriodEnd!) / 1000 < a.periodEnd, "access ends today, not at the end of the paid month");
  const again = await handleBillingEvent(full.event, deps);
  expect(again.handled === "duplicate", "the same event again does nothing");

  // B: a founding member, refunded in two parts.
  const paidB = (await charges(b.customer))[0].id;
  const part = await refund(paidB, 500);
  expect(part.outcome === "kept" && (await status(b.sub)) === "active" && alerts.length === 1 && alerts[0].why === "partial", "partial refund: still active, one alert");
  const rest = await refund(paidB, 1000);
  expect(rest.outcome === "canceled" && (await status(b.sub)) === "canceled" && rows.get(b.sub)?.plan === "founding" && alerts.length === 1, "the rest refunded: the founding membership is canceled, no second alert");

  // C: renews once, then the older payment is refunded, then the latest one.
  await advance(a.periodEnd + 2 * 3600);
  const [renewal, first] = await charges(c.customer);
  expect((await charges(c.customer)).length === 2, "the third member renewed and paid again");
  const older = await refund(first.id);
  expect(older.outcome === "kept" && (await status(c.sub)) === "active" && alerts[1]?.why === "older_payment", "older payment refunded in full: still active, one alert");
  const latest = await refund(renewal.id);
  expect(latest.outcome === "canceled" && (await status(c.sub)) === "canceled", "latest payment refunded in full: canceled");

  // A gift-style one-time payment, with no invoice behind it.
  const pi = await stripe.paymentIntents.create({ amount: 9900, currency: "usd", payment_method: "pm_card_visa", confirm: true, automatic_payment_methods: { enabled: true, allow_redirects: "never" } });
  const gift = await refund(typeof pi.latest_charge === "string" ? pi.latest_charge : pi.latest_charge!.id);
  expect(gift.outcome === "ignored", "a one-time (gift-style) refund is ignored");

  await advance(a.periodEnd + 40 * 86_400);
  for (const [who, m, paid] of [["first", a, 1], ["founding", b, 1], ["third", c, 2]] as const) {
    const [ch, inv, re] = await Promise.all([charges(m.customer), stripe.invoices.list({ customer: m.customer, limit: 20 }), Promise.all((await charges(m.customer)).map((x) => stripe.refunds.list({ charge: x.id })))]);
    const total = re.flatMap((r) => r.data).length;
    expect(ch.length === paid && inv.data.length === paid, `over a month later, the ${who} member has no new charge or invoice (${ch.length} and ${inv.data.length})`);
    expect(total === (who === "third" || who === "founding" ? 2 : 1), `  and only the refunds made by hand (${total})`);
  }
} finally {
  if (clockId) await stripe.testHelpers.testClocks.del(clockId).catch(() => {});
  for (const id of prices) await stripe.prices.update(id, { active: false }).catch(() => {});
  if (productId) await stripe.products.update(productId, { active: false }).catch(() => {});
}
console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
