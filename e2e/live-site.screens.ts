// Website billing as the live site runs it: on for everyone
// (src/lib/webBillingAccess.ts), with made-up live keys, while the Flock is
// still closed to members. Stripe and Supabase are stand-ins. The built app runs
// twice: once without WEB_BILLING_ACCOUNT_ID, and once with it set to somebody
// else, which must make no difference. What must hold:
//   - while the Flock is closed, a signed-in person who isn't an admin can't see
//     what a membership costs, start a trial, open checkout or be charged on any
//     path, or by calling the server directly, and Stripe is never asked;
//   - for someone the Flock is open to, joining, checkout and Your account work;
//   - Stripe's messages are recorded whoever they're about.
// The founding members page is public and has always shown its own prices; what's
// pinned here is that nobody can join or pay from it.
import { createHmac } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect, type Page } from "@playwright/test";
import { toJSONAsync } from "seroval";
import { calls, CODE, STRIPE, USER, visit, type Setup } from "./checkout-visit";
import { fakeJwt } from "./duo-rows";

const SITES = [["WEB_BILLING_ACCOUNT_ID not set", 2], ["WEB_BILLING_ACCOUNT_ID set to somebody else", 3]] as const;
const on = (baseURL: string | undefined, n: number) => { const u = new URL(baseURL!); u.port = String(Number(u.port) + n); return u.origin; };
const asked = async () => ((await (await fetch(`${STRIPE}/__state`)).json()).calls as { method: string; path: string }[]);
const END = Math.floor(Date.parse("2099-06-28T16:00:00Z") / 1000);
const SUB = {
  id: "sub_1", object: "subscription", customer: "cus_e2e", status: "trialing", created: END - 1000, metadata: {}, trial_end: END, default_payment_method: "pm_e2e",
  cancel_at_period_end: false, cancel_at: null, canceled_at: null, ended_at: null, items: { data: [{ price: { id: "price_monthly", product: "prod_e2e" }, current_period_end: END }] },
};
// Signed in, not an admin, the members switch off. The database answers a code
// or pass from the phone app with nothing for them
// (supabase/checks/web_signin_links_checks.sql, check 1).
const CLOSED: Setup = { signedIn: true, noPass: true, desktop: true, rpc: { flock_enabled: false, is_admin: false } };

// ── Calling the server without its screens ──────────────────────────────────
const SSR = join(import.meta.dirname, "..", ".vercel/output/functions/__server.func/_ssr");
/** The address of a server function in this build. */
function serverFn(name: string): string {
  for (const f of readdirSync(SSR).filter((f) => /^server-.*\.mjs$/.test(f))) {
    const id = new RegExp(`"([0-9a-f]{64})": \\{\\s*functionName: "${name}_createServerFn_handler"`).exec(readFileSync(join(SSR, f), "utf8"))?.[1];
    if (id) return id;
  }
  throw new Error(`no server function called ${name} in the build`);
}
async function call(origin: string, name: string, data: object, method = "POST") {
  const payload = JSON.stringify(await toJSONAsync({ data }));
  const res = await fetch(`${origin}/_serverFn/${serverFn(name)}${method === "GET" ? `?payload=${encodeURIComponent(payload)}` : ""}`, {
    method,
    headers: { "x-tsr-serverFn": "true", accept: "application/json", "content-type": "application/json", origin, "sec-fetch-site": "same-origin",
      authorization: `Bearer ${fakeJwt(USER, Math.floor(Date.now() / 1000) + 3600)}` },
    ...(method === "POST" ? { body: payload } : {}),
  });
  return { status: res.status, text: await res.text() };
}
/** Everything that shows a price, starts a membership or takes money. */
const STARTS: [name: string, data: object, method?: string][] = [
  ["getBillingState", {}, "GET"],
  ["getJoinOffer", { choice: "annual" }],
  ["startMembershipTrial", { choice: "annual", shown: { plan: "annual", trialEnd: "2099-06-28T16:00:00.000Z" } }],
  ["startPaidCheckout", { choice: "annual" }],
  ["applyMembershipPromo", { code: "KIWI" }],
  ["createCheckoutLink", { membership: "flock", period: "yearly" }],
  ["openCheckoutLink", { code: CODE }],
  ...(["account", "app"] as const).flatMap((via): [string, object][] => [
    ["getCheckout", { via, membership: "flock", period: "monthly" }],
    ["checkDiscount", { via, membership: "flock", code: "KIWI" }],
    ["startCheckout", { via, membership: "flock", period: "monthly", expectCents: 0 }],
    ["endCheckout", { via, reference: "seti_1" }],
  ]),
];
/** For someone who already has a membership; with none, there's nothing to do. */
const MANAGES: [name: string, data: object][] = [
  ["startAddCardCheckout", {}], ["openBillingPortal", {}],
  ["getYourAccount", { via: "account" }], ["openAccountPortal", { via: "account", what: "card", locale: "en" }],
  ["getKeepOffer", { via: "account" }], ["keepMyMembership", { via: "account" }],
];
const NO = /"(off|ended|signed_out)"/;

const noPayment = async (page: Page, what: string) => {
  expect(await asked(), `${what}: Stripe was asked`).toEqual([]);
  expect(await page.evaluate(() => "Stripe" in window), `${what}: Stripe's script`).toBe(false);
  for (const id of ["join-cards", "join-button", "join-confirm-start", "subscribe", "line-price"]) await expect(page.getByTestId(id), `${what}: ${id}`).toHaveCount(0);
};

for (const [site, n] of SITES) test.describe(site, () => {
  test("the Flock closed: every membership address goes Home with no price, and Stripe is never asked", async ({ browser, baseURL }) => {
    for (const path of ["/flock/you/membership", "/flock/join", "/flock/join?source=website", "/flock", "/checkout", "/checkout?membership=crew&plan=yearly", "/your-account"]) {
      const page = await visit(browser, on(baseURL, n), path, CLOSED);
      await page.waitForURL(/\/dashboard/);
      await page.waitForTimeout(500);
      expect(await page.locator("body").innerText(), path).not.toMatch(/\$\s?\d/);
      // Your account asks Stripe only to look for a membership to manage.
      const sent = await asked();
      if (path === "/flock/you/membership" || path === "/your-account") expect(sent.filter((c) => c.method !== "GET"), path).toEqual([]);
      else await noPayment(page, path);
      await page.context().close();
    }
  });

  test("the Flock closed: the phone app's link to checkout opens nothing", async ({ browser, baseURL }) => {
    for (const o of [CLOSED, { ...CLOSED, signedIn: false }]) {
      const page = await visit(browser, on(baseURL, n), `/checkout#${CODE}`, { ...o, rpc: { ...CLOSED.rpc, web_signin_use: [], web_signin_pass: [] } });
      await page.waitForTimeout(1500);
      await noPayment(page, "the app's link");
      expect(await page.locator("body").innerText()).not.toMatch(/\$\s?\d/);
      await page.context().close();
    }
  });

  test("the Flock closed: the founding members page has no way to join or pay, a founder's included", async ({ browser, baseURL }) => {
    for (const claim of [undefined, { spot_number: 7, region_slug: "midwest", price_lock_cents: 1500, claimed_at: "2026-12-01T00:00:00Z" }]) {
      const page = await visit(browser, on(baseURL, n), "/founding", { ...CLOSED, claim });
      await expect(page.locator("h1").first()).toBeVisible();
      if (claim) await expect(page.locator("body")).toContainText("#7 of 50");
      await page.waitForTimeout(1500);
      await noPayment(page, "/founding");
      await expect(page.locator('a[href*="/flock/join"], a[href*="/checkout"], a[href*="/flock/you/membership"]')).toHaveCount(0);
      await page.context().close();
    }
  });

  test("the Flock closed: calling the server directly gets \"off\" from everything that shows a price, starts a trial or charges", async ({ browser, baseURL }) => {
    const site = on(baseURL, n);
    await visit(browser, site, "/auth", { noPass: true, rpc: { ...CLOSED.rpc, web_signin_use: [], web_signin_pass: [] } });
    for (const [name, data, method] of STARTS) {
      const r = await call(site, name, data, method);
      const what = `${name} ${JSON.stringify(data)}`;
      expect(r.status, what).toBe(200);
      // The pricing read answers { enabled: false }; seroval writes false as {"t":2,"s":3}.
      if (name === "getBillingState") expect(r.text, what).toMatch(/"k":\["enabled"\],"v":\[\{"t":2,"s":3\}\]/);
      else if (name === "openCheckoutLink") expect(r.text, what).not.toContain("membership");
      // A discount code gets a plain no, with nothing about why or how much.
      else if (name === "checkDiscount") expect(r.text, what).toMatch(/"k":\["ok"\],"v":\[\{"t":2,"s":3\}\]/);
      else expect(r.text, what).toMatch(NO);
      expect(await asked(), `${what}: Stripe was asked`).toEqual([]);
    }
    // Nothing to manage either, and nothing made in Stripe by asking.
    for (const [name, data] of MANAGES) {
      const r = await call(site, name, data);
      expect(r.status, name).toBe(200);
      expect((await asked()).filter((c) => c.method !== "GET"), `${name} wrote to Stripe`).toEqual([]);
    }
  });

  test("the same direct calls do reach Stripe for someone the Flock is open to, so the test above means something", async ({ browser, baseURL }) => {
    const site = on(baseURL, n);
    await visit(browser, site, "/auth", { noPass: true });
    expect((await call(site, "getBillingState", {}, "GET")).text).not.toMatch(/"k":\["enabled"\],"v":\[\{"t":2,"s":3\}\]/);
    expect((await call(site, "startCheckout", { via: "account", membership: "flock", period: "monthly", expectCents: 0 })).text).not.toMatch(NO);
    expect((await asked()).filter((c) => c.method === "POST").length).toBeGreaterThan(0);
  });

  test("someone the Flock is open to joins from the cards and reaches checkout and Your account", async ({ browser, baseURL }) => {
    const page = await visit(browser, on(baseURL, n), "/flock/you/membership", { desktop: true, signedIn: true, noPass: true });
    await page.getByTestId("join-card-flock").getByTestId("join-button").click();
    await page.getByTestId("join-confirm-start").click();
    await expect.poll(async () => (await calls("/v1/subscriptions")).filter((c) => c.method === "POST").length).toBe(1);

    const pay = await visit(browser, on(baseURL, n), "/checkout?membership=flock&plan=monthly", { desktop: true, signedIn: true, noPass: true });
    await expect(pay.getByTestId("line-price")).toHaveText("$30.00");
    await expect(pay.getByTestId("subscribe")).toBeEnabled();

    const account = await visit(browser, on(baseURL, n), "/your-account", { desktop: true, signedIn: true, noPass: true, subs: [SUB] });
    await expect(account.getByTestId("account-plan")).toContainText("The Flock, monthly");
    await expect(account.getByTestId("account-cancel")).toBeVisible();
  });

  test("Stripe's messages are recorded, and only with the right signature", async ({ browser, baseURL }) => {
    const send = async (secret = "whsec_e2e") => {
      const body = JSON.stringify({ id: "evt_1", object: "event", type: "customer.subscription.updated", data: { object: { id: "sub_1", object: "subscription", customer: "cus_e2e" } } });
      const t = Math.floor(Date.now() / 1000);
      const v1 = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
      const res = await fetch(`${on(baseURL, n)}/api/public/stripe/billing`, { method: "POST", headers: { "stripe-signature": `t=${t},v1=${v1}` }, body });
      return { status: res.status, body: await res.json() };
    };
    const rpc = { billing_claim_event: true, billing_finish_event: null, billing_record_stripe_subscription: null, flock_door: null };
    await visit(browser, on(baseURL, n), "/auth", { noPass: true, subs: [SUB], rpc });
    expect(await send()).toMatchObject({ status: 200, body: { handled: "recorded", plan: "monthly", status: "trialing" } });
    expect((await send("whsec_wrong")).status).toBe(400);
  });
});
