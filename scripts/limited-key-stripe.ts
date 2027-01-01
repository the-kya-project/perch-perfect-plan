/**
 * A waiting move to a cheaper plan with the live key's permissions, against
 * real Stripe TEST MODE.
 *
 *   npx --yes vite-node scripts/limited-key-stripe.ts
 *
 * Use a restricted test key with exactly the permissions listed in
 * docs/release/live-billing-one-account.md; this script needs nothing more. It
 * reads and moves a waiting change, then repeats the reads with Stripe's
 * answer about changes refused, the way a key without the permission is.
 * Reads STRIPE_TEST_SECRET_KEY like scripts/plan-switch-stripe.ts, and deletes
 * the one customer it makes.
 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import Stripe from "stripe";
import { waitingSwitch, type BillingPrices, type SubscriptionLike } from "@/lib/billing";
import { moveNextCharge, noticeOps, readWithSwitch } from "@/lib/billingStripeOps";
import { describeSub, type AccountSub } from "@/lib/yourAccount";

const envPath = (process.env.KYA_STRIPE_TEST_ENV ?? "~/.config/kya-agent/stripe-test.env").replace(/^~/, homedir());
const key = (readFileSync(envPath, "utf8").match(/^STRIPE_TEST_SECRET_KEY=(\S+)/m)?.[1] ?? "").replace(/^["']|["']$/g, "");
if (!/^(sk|rk)_test_/.test(key)) {
  console.error("Refusing to run: STRIPE_TEST_SECRET_KEY must be a Stripe TEST key.");
  process.exit(2);
}
const appInfo = { name: "Kya limited key check" };
const stripe = new Stripe(key, { maxNetworkRetries: 2, appInfo });
/** The same key, with every request that mentions a scheduled change refused. */
const refusing = new Stripe(key, {
  appInfo,
  maxNetworkRetries: 0,
  httpClient: Stripe.createFetchHttpClient(async (url, init) => {
    if (/schedule/.test(decodeURIComponent(String(url)))) {
      return new Response(JSON.stringify({ error: { type: "invalid_request_error", message: "The provided key does not have the required permissions for this endpoint." } }), { status: 403, headers: { "content-type": "application/json" } });
    }
    return fetch(url, init);
  }),
});
const DAY = 86_400;
let failed = 0;
const expect = (ok: boolean, what: string) => { if (!ok) failed++; console.log(`${ok ? "ok    " : "FAILED"} ${what}`); };
let customer = "";

try {
  // What only a full key can do, to show which kind this is.
  const full = await stripe.webhookEndpoints.list({ limit: 1 }).then(() => true, (e) => { if (e?.statusCode !== 403 && e?.statusCode !== 401) throw e; return false; });
  console.log(full ? "note   this key can do more than the list" : "note   this key is limited");

  const active = (await stripe.prices.list({ active: true, type: "recurring", currency: "usd", limit: 100 })).data;
  const find = (cents: number, interval: string) => active.find((p) => p.unit_amount === cents && p.recurring?.interval === interval)?.id;
  const prices: BillingPrices = { monthly: find(3000, "month"), annual: find(30000, "year"), crew_annual: find(43900, "year") };
  if (!prices.monthly || !prices.annual || !prices.crew_annual) throw new Error("the sandbox has no Flock or Crew prices");

  customer = (await stripe.customers.create({ name: "Limited key check" })).id;
  const end = Math.floor(Date.now() / 1000) + 40 * DAY;
  const sub = await stripe.subscriptions.create({ customer, items: [{ price: prices.annual }], trial_end: end });
  const schedule = await stripe.subscriptionSchedules.create({ from_subscription: sub.id });
  const now = schedule.phases[0];
  await stripe.subscriptionSchedules.update(schedule.id, {
    end_behavior: "release",
    phases: [
      { items: [{ price: prices.annual }], start_date: now.start_date, end_date: now.end_date, trial_end: now.end_date },
      { items: [{ price: prices.monthly }], end_date: now.end_date + 1 },
    ],
  });

  const account = async (s: Stripe) => {
    const reports: { statusCode?: number }[] = [];
    const { data } = await readWithSwitch((all) => s.subscriptions.list({ customer, status: "all", limit: 100, expand: ["data.default_payment_method", ...(all ? ["data.schedule"] : [])] }), async (e) => { reports.push(e as { statusCode?: number }); });
    return { paid: describeSub(data[0] as unknown as AccountSub, prices, { nextCents: null, card: null, receipts: [] }), reports };
  };
  const notice = async (s: Stripe) => {
    const reports: { statusCode?: number }[] = [];
    const ops = noticeOps(s, prices, async (e) => { reports.push(e as { statusCode?: number }); });
    return { sub: await ops.readSubscription(sub.id), charge: await ops.previewCharge(sub.id), reports };
  };

  const seen = await account(stripe);
  expect(seen.paid?.plan === "annual" && seen.paid.switchTo?.plan === "monthly" && !seen.reports.length, "Your account: this key shows the waiting change, and nothing is reported");
  const mail = await notice(stripe);
  expect(mail.sub.nextPlan === "monthly" && mail.charge.firstCents === 3000 && !mail.reports.length, "emails: this key gives the new plan and price");

  const hidden = await account(refusing);
  expect(hidden.paid?.plan === "annual" && hidden.paid.date === seen.paid?.date && hidden.paid.switchTo === null, "Your account, change refused: everything but the line");
  expect(hidden.reports.length === 1 && hidden.reports[0].statusCode === 403, "Your account, change refused: one error report");
  const mail2 = await notice(refusing);
  expect(mail2.sub.nextPlan === "monthly" && mail2.charge.firstCents === 3000, "emails, change refused: still work, with the amount and plan Stripe will charge");
  expect(mail2.reports.length === 2 && mail2.reports.every((r) => r.statusCode === 403), "emails, change refused: reported");

  const moved = await moveNextCharge(stripe, sub.id, { trial_end: end + 60 * DAY, proration_behavior: "none" });
  const after = await stripe.subscriptions.retrieve(sub.id, { expand: ["schedule"] });
  expect(moved.trial_end === end + 60 * DAY && waitingSwitch(after as unknown as SubscriptionLike)?.at === end + 60 * DAY, "free time: this key moves the charge and the waiting change together");
} catch (err) {
  failed++;
  console.error("FAILED", err instanceof Error ? err.message : err);
} finally {
  if (customer) await stripe.customers.del(customer).catch(() => console.error("left behind", customer));
}
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
