/**
 * The emails before a charge against real Stripe TEST MODE, on test clocks.
 *
 *   npx --yes vite-node scripts/billing-notices-stripe.ts [folder for the finished emails]
 *
 * Reads STRIPE_TEST_SECRET_KEY from ~/.config/kya-agent/stripe-test.env (or
 * KYA_STRIPE_TEST_ENV) and refuses anything but a test key; the key is never
 * printed. Each member is a real test subscription. The real run
 * (runChargeNotices) reads and previews it with the real Stripe calls
 * (noticeOps) and builds the real email; sending is off (the email is only
 * kept), and the database is a stand-in. The clock then moves past the charge,
 * and what Stripe took is compared with the amount in the email. Everything it
 * makes is deleted or archived at the end.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import Stripe from "stripe";
import type { BillingPrices, PaidPlan } from "@/lib/billing";
import { buildChargeNoticeEmail, buildNoticeAlertEmail } from "@/lib/billingEmails";
import { runChargeNotices, type ChargePreview, type NoticeKind, type UpcomingCharge } from "@/lib/billingNotices";
import { noticeOps } from "@/lib/billingStripeOps";

const envPath = (process.env.KYA_STRIPE_TEST_ENV ?? "~/.config/kya-agent/stripe-test.env").replace(/^~/, homedir());
const key = (readFileSync(envPath, "utf8").match(/^STRIPE_TEST_SECRET_KEY=(\S+)/m)?.[1] ?? "").replace(/^["']|["']$/g, "");
if (!/^(sk|rk)_test_/.test(key)) {
  console.error("Refusing to run: STRIPE_TEST_SECRET_KEY must be a Stripe TEST key.");
  process.exit(2);
}
const stripe = new Stripe(key, { maxNetworkRetries: 3, appInfo: { name: "Kya notices check" } });
const outDir = process.argv[2];
if (outDir) mkdirSync(outDir, { recursive: true });

const DAY = 86_400;
const start = Math.floor(Date.now() / 1000);
let failed = 0;
const expect = (ok: boolean, what: string) => { if (!ok) failed++; console.log(`${ok ? "ok    " : "FAILED"} ${what}`); };
const clocks: string[] = [];
const coupons: string[] = [];
const prices: BillingPrices = {};
let productId = "";

/** A clock moves two billing periods at most, so long trials go in steps. */
async function advance(clock: string, to: number) {
  for (let at = (await stripe.testHelpers.testClocks.retrieve(clock)).frozen_time; to - at > 55 * DAY; ) await step(clock, (at += 55 * DAY));
  await step(clock, to);
}
async function step(clock: string, to: number) {
  await stripe.testHelpers.testClocks.advance(clock, { frozen_time: to });
  for (let i = 0; i < 80; i++) {
    if ((await stripe.testHelpers.testClocks.retrieve(clock)).status === "ready") return;
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error("the test clock didn't finish moving");
}

type Case = {
  name: string; plan: PaidPlan; kind: NoticeKind; trialDays?: number;
  coupon?: Stripe.CouponCreateParams; cancel?: "at_end" | "now"; card?: boolean;
  /** Days before the charge that the daily run happens (30 or 7 by default). */
  day?: number;
  want: "sent" | "alerted" | "skipped"; cents?: number;
};
const cases: Case[] = [
  { name: "flock-yearly-renewal", plan: "annual", kind: "yearly_renewal", want: "sent", cents: 30000 },
  { name: "crew-yearly-renewal-with-a-lasting-discount", plan: "crew_annual", kind: "yearly_renewal", coupon: { percent_off: 10, duration: "forever" }, want: "sent", cents: 39960 },
  { name: "yearly-set-to-cancel", plan: "annual", kind: "yearly_renewal", cancel: "at_end", want: "skipped" },
  { name: "yearly-too-late", plan: "annual", kind: "yearly_renewal", day: 14, want: "alerted" },
  { name: "founding-trial", plan: "founding", kind: "trial_card", trialDays: 10, want: "sent", cents: 1500 },
  { name: "monthly-trial", plan: "monthly", kind: "trial_card", trialDays: 10, want: "sent", cents: 3000 },
  { name: "yearly-trial-50-off-first-year", plan: "annual", kind: "trial_card", trialDays: 10, coupon: { amount_off: 5000, currency: "usd", duration: "once" }, want: "sent", cents: 25000 },
  { name: "monthly-trial-20-percent-off-3-months", plan: "monthly", kind: "trial_card", trialDays: 10, coupon: { percent_off: 20, duration: "repeating", duration_in_months: 3 }, want: "sent", cents: 2400 },
  { name: "crew-monthly-trial-first-month-free", plan: "crew_monthly", kind: "trial_card", trialDays: 10, coupon: { percent_off: 100, duration: "once" }, want: "sent", cents: 0 },
  { name: "crew-yearly-trial", plan: "crew_annual", kind: "trial_card", trialDays: 10, day: 6, want: "sent", cents: 44400 },
  { name: "six-month-trial-with-a-3-month-code", plan: "monthly", kind: "trial_card", trialDays: 180, coupon: { percent_off: 20, duration: "repeating", duration_in_months: 3 }, want: "sent", cents: 3000 },
  { name: "comped-trial", plan: "monthly", kind: "trial_card", trialDays: 10, coupon: { percent_off: 100, duration: "forever" }, want: "skipped" },
  { name: "trial-canceled", plan: "monthly", kind: "trial_card", trialDays: 10, cancel: "now", want: "skipped" },
  { name: "trial-no-card", plan: "monthly", kind: "trial_card", trialDays: 10, card: false, want: "skipped" },
  { name: "trial-too-late", plan: "monthly", kind: "trial_card", trialDays: 10, day: 2, want: "alerted" },
];

async function run(c: Case) {
  const clock = (await stripe.testHelpers.testClocks.create({ frozen_time: start, name: `kya notices ${c.name}` })).id;
  clocks.push(clock);
  const customer = (await stripe.customers.create({ test_clock: clock })).id;
  const pm = c.card === false ? null : (await stripe.paymentMethods.attach("pm_card_visa", { customer })).id;
  let discounts: { coupon: string }[] | undefined;
  if (c.coupon) {
    const id = (await stripe.coupons.create({ name: "Kya notices check", ...c.coupon })).id;
    coupons.push(id);
    discounts = [{ coupon: id }];
  }
  const sub = await stripe.subscriptions.create({
    customer, items: [{ price: prices[c.plan]! }], discounts,
    ...(c.trialDays ? { trial_end: start + c.trialDays * DAY, trial_settings: { end_behavior: { missing_payment_method: "pause" } } } : {}),
    ...(pm ? { default_payment_method: pm } : {}),
  });
  const chargeOn = sub.trial_end ?? sub.items.data[0].current_period_end;
  if (c.cancel === "at_end") await stripe.subscriptions.update(sub.id, { cancel_at_period_end: true });
  const now = chargeOn - (c.day ?? (c.kind === "yearly_renewal" ? 30 : 7)) * DAY;
  await advance(clock, now);
  if (c.cancel === "now") await stripe.subscriptions.cancel(sub.id);

  const item: UpcomingCharge = { user_id: "member", subscription_id: sub.id, kind: c.kind, charge_on: new Date(chargeOn * 1000).toISOString() };
  let saw: ChargePreview | null = null;
  let mail = null as ReturnType<typeof buildChargeNoticeEmail> | null;
  const done = new Set<string>();
  const once = () => runChargeNotices({
    enabled: true, now: () => new Date(now * 1000), upcoming: async () => [item], ...noticeOps(stripe, prices),
    claim: async () => !done.size, finish: async (_i, o) => { done.add(o); }, release: async () => {},
    send: async (i, plan, charge) => { saw = charge; mail = buildChargeNoticeEmail(i.kind, { chargeOn: i.charge_on, plan, charge, firstName: "Sam" }); return "sent"; },
    alert: async (i, reason) => { mail = buildNoticeAlertEmail({ item: i, reason, test: true }); return true; },
  });
  const r = await once();
  const lines: [boolean, string][] = [];
  lines.push([!r.off && r[c.want] === 1 && r.failed === 0, `${c.name}: ${c.want}`]);
  if (c.want === "sent") {
    const again = await once();
    lines.push([!again.off && again.already === 1, `${c.name}: not sent twice`]);
    await advance(clock, chargeOn + 3 * 3600);
    // Invoices carry the test clock's dates; charges carry the real ones.
    const invoices = (await stripe.invoices.list({ subscription: sub.id, limit: 10 })).data.filter((x) => x.created >= chargeOn);
    lines.push([invoices.length === 1 && invoices[0].status === "paid", `${c.name}: Stripe made one invoice that day, paid`]);
    const took = invoices.reduce((s, x) => s + x.amount_paid, 0);
    const said = (saw as ChargePreview | null)?.firstCents ?? -1;
    lines.push([took === said && (c.cents === undefined || took === c.cents), `${c.name}: the email said ${said / 100}, Stripe took ${took / 100}`]);
  }
  if (mail && outDir) { writeFileSync(`${outDir}/${c.name}.html`, mail.html); writeFileSync(`${outDir}/${c.name}.txt`, `Subject: ${mail.subject}\n\n${mail.text}`); }
  return lines;
}

try {
  productId = (await stripe.products.create({ name: "Kya notices check" })).id;
  const want: [PaidPlan, number, "month" | "year"][] = [["founding", 1500, "month"], ["monthly", 3000, "month"], ["annual", 30000, "year"], ["crew_monthly", 4500, "month"], ["crew_annual", 44400, "year"]];
  for (const [plan, cents, interval] of want) prices[plan] = (await stripe.prices.create({ product: productId, currency: "usd", unit_amount: cents, recurring: { interval } })).id;
  const results = await Promise.allSettled(cases.map(run));
  results.forEach((r, i) => {
    if (r.status === "rejected") expect(false, `${cases[i].name}: ${r.reason instanceof Error ? r.reason.message : r.reason}`);
    else for (const [ok, what] of r.value) expect(ok, what);
  });
} finally {
  for (const id of clocks) await stripe.testHelpers.testClocks.del(id).catch(() => {});
  for (const id of coupons) await stripe.coupons.del(id).catch(() => {});
  for (const id of Object.values(prices)) await stripe.prices.update(id, { active: false }).catch(() => {});
  if (productId) await stripe.products.update(productId, { active: false }).catch(() => {});
}
console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
