// Website billing as it runs on the live site: on for exactly one account
// (src/lib/webBillingAccess.ts). The built app runs twice with made-up live
// keys, locked to the person who signs in here, and locked to somebody else.
// Stripe and Supabase are stand-ins. What must hold:
//   - that one account can join, check out and manage its billing;
//   - any other account, even one the Flock is open to (an admin), sees what it
//     saw before, and nothing about it reaches Stripe;
//   - Stripe's messages change only that account's membership.
import { createHmac } from "node:crypto";
import { test, expect } from "@playwright/test";
import { calls, CODE, STRIPE, visit } from "./checkout-visit";

const on = (baseURL: string, n: number) => { const u = new URL(baseURL); u.port = String(Number(u.port) + n); return u.origin; };
const hers = (b?: string) => on(b!, 2);
const others = (b?: string) => on(b!, 3);
const asked = async () => ((await (await fetch(`${STRIPE}/__state`)).json()).calls as unknown[]).length;
const END = Math.floor(Date.parse("2099-06-28T16:00:00Z") / 1000);
const SUB = {
  id: "sub_1", object: "subscription", customer: "cus_e2e", status: "trialing", created: END - 1000, metadata: {}, trial_end: END, default_payment_method: "pm_e2e",
  cancel_at_period_end: false, cancel_at: null, canceled_at: null, ended_at: null, items: { data: [{ price: { id: "price_monthly", product: "prod_e2e" }, current_period_end: END }] },
};

test("the one account joins from the cards and reaches checkout and Your account", async ({ browser, baseURL }) => {
  const page = await visit(browser, hers(baseURL), "/flock/you/membership", { desktop: true, signedIn: true, noPass: true });
  await page.getByTestId("join-card-flock").getByTestId("join-button").click();
  await page.getByTestId("join-confirm-start").click();
  await expect.poll(async () => (await calls("/v1/subscriptions")).filter((c) => c.method === "POST").length).toBe(1);

  const pay = await visit(browser, hers(baseURL), "/checkout?membership=flock&plan=monthly", { desktop: true, signedIn: true, noPass: true });
  await expect(pay.getByTestId("line-price")).toHaveText("$30.00");
  await expect(pay.getByTestId("subscribe")).toBeEnabled();

  const account = await visit(browser, hers(baseURL), "/your-account", { desktop: true, signedIn: true, noPass: true, subs: [SUB] });
  await expect(account.getByTestId("account-plan")).toContainText("The Flock, monthly");
  await expect(account.getByTestId("account-cancel")).toBeVisible();
});

test("any other account, the Flock open to it: no joining, no checkout, no account page, and Stripe is never asked", async ({ browser, baseURL }) => {
  const page = await visit(browser, others(baseURL), "/flock/you/membership", { desktop: true, signedIn: true, noPass: true });
  await expect(page.locator("main").last()).toContainText("Billing details and changes will live here once payments open.");
  await expect(page.getByTestId("join-cards")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /free trial|add a card|manage billing/i })).toHaveCount(0);
  expect(await asked()).toBe(0);
  for (const path of ["/checkout?membership=flock&plan=monthly", "/your-account"]) {
    const p = await visit(browser, others(baseURL), path, { desktop: true, signedIn: true, noPass: true, subs: [SUB] });
    await p.waitForURL(/\/dashboard/);
    expect(await p.evaluate(() => "Stripe" in window), path).toBe(false);
    expect(await asked(), path).toBe(0);
  }
  // A link from the phone app, and the pass it becomes, are no way round it.
  const linked = await visit(browser, others(baseURL), `/checkout#${CODE}`, {});
  await expect(linked.getByTestId("subscribe")).toHaveCount(0);
  await linked.waitForTimeout(1500);
  expect(await asked(), "a link from the app").toBe(0);
});

test("Stripe's messages are recorded for the one account and ignored for anyone else", async ({ browser, baseURL }) => {
  const send = async (origin: string, secret = "whsec_e2e") => {
    const body = JSON.stringify({ id: "evt_1", object: "event", type: "customer.subscription.updated", data: { object: { id: "sub_1", object: "subscription", customer: "cus_e2e" } } });
    const t = Math.floor(Date.now() / 1000);
    const v1 = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
    const res = await fetch(`${origin}/api/public/stripe/billing`, { method: "POST", headers: { "stripe-signature": `t=${t},v1=${v1}` }, body });
    return { status: res.status, body: await res.json() };
  };
  const rpc = { billing_claim_event: true, billing_finish_event: null, billing_record_stripe_subscription: null, flock_door: null };
  await visit(browser, hers(baseURL), "/auth", { noPass: true, subs: [SUB], rpc });
  expect(await send(hers(baseURL))).toMatchObject({ status: 200, body: { handled: "recorded", plan: "monthly", status: "trialing" } });
  expect(await send(others(baseURL))).toMatchObject({ status: 200, body: { handled: "ignored", why: "unknown customer" } });
  expect((await send(hers(baseURL), "whsec_wrong")).status).toBe(400);
});
