// Our own checkout page, in a phone's browser and on a computer (backlog 1.25,
// step 3), with stand-ins for Stripe and Supabase. What must hold:
//   - the app's one-time code leaves the address at once and opens checkout for
//     that person; an old one says to go back and tap Join again;
//   - what's shown as due is what Stripe is asked for;
//   - a declined card keeps every choice; nobody who has a membership can buy
//     another; someone the Flock is closed to sees none of it;
//   - it works with a keyboard alone, and in two columns on a computer.
// Card fields and wallet buttons here are plain stand-ins (stripe-js-stub.js),
// not Stripe's. Set SHOTS=<folder> to save pictures.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect, devices, type Browser, type Page } from "@playwright/test";
import { duoFixture } from "./duo-fixture";
import { mockDuo } from "./duo-mock";
import { MOCK } from "./helpers";

const { defaultBrowserType: _d, ...IPHONE } = devices["iPhone 13"];
const CHROME_IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.7339.101 Mobile/15E148 Safari/604.1";
const PORT = Number(process.env.MOCK_STRIPE_PORT || 54401);
const STRIPE = `http://127.0.0.1:${PORT}`;
const STUB = readFileSync(join(import.meta.dirname, "stripe-js-stub.js"), "utf8");
const CODE = "k".repeat(43);
const SEASON = [{ trial_mode: "rolling", season_trial_months: 6, season_fixed_end: null, season_joins_until: "2099-01-01T00:00:00Z", standard_trial_days: 14, crew_in_season: true }];
const CLEAR = [{ founding_price_open: false, founding_taken: 0, rescue_redemption_id: null, rescue_months: null, covered_until: null }];
const USER = duoFixture("http://x", Date.now(), "base").user.id;
const PAST = [{ id: "sub_old", object: "subscription", customer: "cus_e2e", status: "canceled", metadata: {}, trial_end: 1, items: { data: [] } }];

type Setup = {
  desktop?: boolean; chrome?: boolean; locale?: string; signedIn?: boolean;
  wallets?: ("apple" | "google")[];
  pick?: { membership: "flock" | "crew"; period: "yearly" | "monthly" };
  dutch?: boolean; noPass?: boolean; past?: boolean; rpc?: Record<string, unknown>; entitlements?: Record<string, unknown>[];
};
async function visit(browser: Browser, baseURL: string, path: string, o: Setup = {}): Promise<Page> {
  const pass = o.noPass ? [] : [{ user_id: USER, membership: o.pick?.membership ?? "flock", period: o.pick?.period ?? "monthly" }];
  await fetch(`${MOCK}/__override`, { method: "PUT", body: JSON.stringify({
    rpc: { flock_enabled: true, billing_trial_config: SEASON, billing_trial_context: CLEAR, web_signin_use: pass, web_signin_pass: pass, ...o.rpc },
    tables: { entitlements: o.entitlements ?? [], billing_customers: [{ user_id: USER, stripe_customer_id: "cus_e2e" }], ...(o.dutch ? { profiles: [{ id: USER, locale: "nl" }] } : {}), flock_profiles: [{ user_id: USER, display_name: "Robin", photo_path: null }] },
  }) });
  await fetch(`${STRIPE}/__reset`, { method: "PUT", body: JSON.stringify({ subscriptions: o.past ? PAST : [] }) });
  const context = await browser.newContext(o.desktop
    ? { baseURL, viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, locale: o.locale ?? "en-US" }
    : { ...IPHONE, ...(o.chrome ? { userAgent: CHROME_IPHONE } : {}), baseURL, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: o.locale ?? "en-US" });
  if (o.signedIn) await mockDuo(context, duoFixture(baseURL, Date.now(), "base"));
  await context.addInitScript(([port, wallets]) => Object.assign(window, { __stripePort: port, __wallets: wallets }), [PORT, o.wallets ?? []] as const);
  await context.route("https://js.stripe.com/**", (r) => r.fulfill({ contentType: "text/javascript", body: STUB }));
  const page = await context.newPage();
  await page.goto(path);
  return page;
}
const calls = async (path: string) => ((await (await fetch(`${STRIPE}/__state`)).json()).calls as { path: string; method: string; body: any }[]).filter((c) => c.path === path);
const shot = async (page: Page, name: string, fullPage = true) => {
  if (!process.env.SHOTS) return;
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage });
};
const due = (p: Page) => p.getByTestId("due-today");
const words = (p: Page) => p.getByTestId("checkout-terms");
const pay = (p: Page) => p.getByTestId("subscribe");
const card = (p: Page, number = "4242 4242 4242 4242") => p.locator("[data-stub=number]").fill(number);
const problem = (p: Page) => p.getByTestId("checkout-problem");
const app = `/checkout#${CODE}`;

test("from the app: the code leaves the address, and checkout opens on the plan picked there", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, app);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The Flock");
  expect(page.url()).not.toContain(CODE);
  expect(new URL(page.url()).hash).toBe("");
  await page.goBack().catch(() => null);
  expect(page.url()).not.toContain(CODE);
  await page.goto("/checkout?via=app");
  await expect(page.getByTestId("checkout-top")).toHaveText("Your first 6 months are free.");
  await expect(page.getByTestId("checkout-avatar")).toHaveAccessibleName("Signed in as Robin");
  await expect(page.getByTestId("plan-monthly").locator("input")).toBeChecked();
  await expect(page.getByTestId("line-price")).toHaveText("$30.00");
  await expect(words(page)).toHaveText("After 6 months, you'll pay $30.00 a month. Cancel before then and you'll pay nothing.");
  await expect(pay(page)).toBeEnabled();
  await shot(page, "1-phone-monthly");
  await page.getByTestId("plan-yearly").click();
  await expect(page.getByTestId("plan-yearly")).toContainText("$300 billed yearly. Save $60.");
  await expect(page.getByTestId("plan-yearly")).toContainText("$25 / month");
  await expect(page.getByTestId("line-price")).toHaveText("$300.00");
  await expect(due(page)).toHaveText("$0.00");
  await expect(words(page)).toHaveText("After 6 months, you'll pay $300.00 a year. Cancel before then and you'll pay nothing.");
  // Card only where no wallet works.
  await expect(page.getByTestId("pay-apple")).toHaveCount(0);
  await expect(page.getByTestId("pay-google")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => [document.cookie, JSON.stringify(localStorage), JSON.stringify(sessionStorage)].join())).not.toContain("kya_checkout");
  await shot(page, "2-phone-yearly");
});

for (const chrome of [false, true]) {
  test(`paying by card and back to the app, ${chrome ? "Chrome" : "Safari"} on iPhone`, async ({ browser, baseURL }) => {
    const page = await visit(browser, baseURL!, app, { chrome, pick: { membership: "flock", period: "yearly" } });
    await card(page);
    await pay(page).click();
    await expect(page.getByTestId("checkout-done")).toContainText("Welcome to the Flock");
    await expect(page.getByTestId("checkout-done")).toContainText("You paid nothing today. Your first payment of $300.00 is in 6 months.");
    await expect(page.getByTestId("checkout-done")).not.toContainText("email");
    const [sub] = await calls("/v1/subscriptions");
    expect(sub.body.default_payment_method).toBe("pm_e2e");
    expect(sub.body.items[0].price).toBe("price_annual");
    expect(Number(sub.body.trial_end)).toBeGreaterThan(Date.now() / 1000 + 170 * 86400);
    if (!chrome) await shot(page, "6-phone-welcome", false);
    // This browser has no app: the page stays, so it says what to do.
    await page.getByTestId("back-to-app").click();
    await expect(page.getByTestId("back-to-app-stuck")).toHaveText("You're all set. Open the Kya & Co. app to get started.");
    if (!chrome) await shot(page, "7-phone-app-didnt-open", false);
  });
}

test("a declined card: nothing starts, every choice stays, and another card works", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, app, { pick: { membership: "crew", period: "yearly" } });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kya's Crew");
  await expect(page.getByTestId("plan-yearly")).toContainText("$36.67 / month");
  await expect(page.getByTestId("plan-yearly")).toContainText("$439.99 billed yearly. Save $100.");
  await pay(page).click();
  await expect(problem(page)).toHaveText("Check the card details marked in red.");
  await card(page, "4000 0000 0000 0002");
  await pay(page).click();
  await expect(problem(page)).toHaveText("Your bank declined this card. You weren't charged. Try another card, or call your bank to ask why.");
  await expect(page.getByTestId("plan-yearly").locator("input")).toBeChecked();
  await expect(page.locator("[data-stub=number]")).toHaveValue("4000 0000 0000 0002");
  expect(await calls("/v1/subscriptions")).toHaveLength(0);
  await shot(page, "5-phone-declined");
  await card(page);
  await pay(page).click();
  await expect(page.getByTestId("checkout-done")).toContainText("Welcome to Kya's Crew");
  expect(await calls("/v1/subscriptions")).toHaveLength(1);
});

test("someone who has had a membership: no free months anywhere, and the real amount today", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, app, { past: true, pick: { membership: "flock", period: "yearly" } });
  await expect(page.getByTestId("checkout-top")).toHaveText("Welcome back.");
  await expect(due(page)).toHaveText("$300.00");
  await expect(words(page)).toHaveText("You'll pay $300.00 today, then $300.00 a year until you cancel.");
  expect(await page.locator("main").innerText()).not.toMatch(/free|nothing/i);
  await page.getByTestId("plan-monthly").click();
  await expect(due(page)).toHaveText("$30.00");
  await page.getByTestId("plan-yearly").click();
  await expect(pay(page)).toBeEnabled();
  await shot(page, "4-phone-returning");
  await card(page);
  await pay(page).click();
  await expect(page.getByTestId("checkout-done")).toContainText("Welcome back to the Flock");
  await expect(page.getByTestId("checkout-done")).toContainText("You paid $300.00 today.");
  const [sub] = await calls("/v1/subscriptions");
  expect(sub.body.payment_behavior).toBe("default_incomplete");
  expect(sub.body.trial_end).toBeUndefined();
});

test("Apple Pay and Google Pay: offered only where Stripe says so, with Stripe's own button", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, app, { wallets: ["apple"], pick: { membership: "flock", period: "yearly" } });
  await expect(page.getByTestId("pay-card").locator("input"), "card is always there").toBeVisible();
  await page.getByTestId("pay-apple").click();
  await expect(pay(page)).toHaveCount(0);
  await expect(page.getByTestId("pay-google")).toHaveCount(0);
  await shot(page, "3-phone-apple-pay");
  await page.locator("[data-stub=apple]").click();
  await expect(page.getByTestId("checkout-done")).toBeVisible();
  const g = await page.evaluate(() => (window as any).__stripe.groups.map((x: any) => ({ pay: x.element.paymentMethods, type: x.element.buttonType, resolved: x.resolved, wallets: x.element.wallets })));
  expect(g[0].wallets).toMatchObject({ applePay: "never", googlePay: "never" });
  expect(g[1].pay.applePay, "not in every browser until Brittany turns that on").toBe("auto");
  expect(g[1].type.applePay).toBe("subscribe");
  expect(g[1].resolved.applePay.recurringPaymentRequest).toMatchObject({ regularBilling: { amount: 30000, recurringPaymentIntervalUnit: "year" }, trialBilling: { amount: 0 } });
  const other = await visit(browser, baseURL!, app, { wallets: ["google"] });
  await other.getByTestId("pay-google").click();
  await other.locator("[data-stub=google]").click();
  await expect(other.getByTestId("checkout-done")).toBeVisible();
});

test("a discount code: applied, explained, per plan, and turned down in plain words", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, app, { pick: { membership: "flock", period: "yearly" } });
  await page.getByTestId("discount-add").click();
  await page.getByTestId("discount-input").fill("nope");
  await page.getByTestId("discount-apply").click();
  await expect(page.getByRole("alert")).toHaveText("That code doesn't work for this membership.");
  await page.getByTestId("discount-input").fill("yearly50");
  await page.getByTestId("discount-input").press("Enter");
  await expect(page.getByTestId("discount")).toContainText("−$50.00");
  await expect(words(page)).toHaveText("After 6 months, you'll pay $250.00, then $300.00 a year once your discount ends. Cancel before then and you'll pay nothing.");
  await shot(page, "8-phone-discount");
  await page.getByTestId("plan-monthly").click();
  await expect(page.getByTestId("discount")).toContainText("Not for this plan");
  await expect(words(page)).toHaveText("After 6 months, you'll pay $30.00 a month. Cancel before then and you'll pay nothing.");
  await page.getByTestId("plan-yearly").click();
  await card(page);
  await pay(page).click();
  await expect(page.getByTestId("checkout-done")).toContainText("Your first payment of $250.00");
  expect((await calls("/v1/subscriptions"))[0].body.discounts[0].promotion_code).toBe("promo_yearly");
});

test("an account in Dutch gets a Dutch page, whatever the browser's language", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, app, { dutch: true, pick: { membership: "flock", period: "yearly" } });
  await expect(page.getByTestId("checkout-top")).toHaveText("Je eerste 6 maanden zijn gratis.");
  await expect(words(page)).toHaveText("Na 6 maanden betaal je $300.00 per jaar. Zeg je voor die tijd op, dan betaal je niets.");
  await expect(pay(page)).toHaveText("Nu abonneren");
  expect(await page.locator("main").innerText()).not.toMatch(/safari|subscribe|month\b|year\b/i);
  expect(await page.evaluate(() => (window as any).__stripe.options.locale)).toBe("nl");
  await shot(page, "13-phone-dutch");
});

test("on a computer: ordinary sign-in, two columns, and the keyboard alone", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, "/checkout?membership=crew&plan=monthly", { desktop: true, signedIn: true, noPass: true });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kya's Crew");
  await expect(pay(page)).toBeEnabled();
  const [left, right] = [(await page.getByTestId("plan-monthly").boundingBox())!, (await due(page).boundingBox())!];
  expect(right.x).toBeGreaterThan(left.x + left.width);
  await shot(page, "9-computer", false);
  // Tab reaches each choice; arrows change it; Enter in the form pays.
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("plan-monthly").locator("input")).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(page.getByTestId("plan-yearly").locator("input")).toBeChecked();
  await expect(page.getByTestId("line-price")).toHaveText("$439.99");
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("pay-card").locator("input")).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.type("4242424242424242");
  for (let i = 0; i < 4; i++) await page.keyboard.press("Tab");
  await expect(pay(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("checkout-done")).toContainText("Welcome to Kya's Crew");
  await expect(page.getByTestId("go-to-flock")).toHaveText("Go to the Flock");
  await expect(page.getByTestId("back-to-app")).toHaveCount(0);
  await shot(page, "10-computer-welcome", false);
});

test("signed out on a computer: sign in first, and come back to the same choice", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, "/checkout?membership=crew&plan=yearly", { desktop: true, noPass: true });
  await page.waitForURL(/\/auth\?/);
  expect(new URL(page.url()).searchParams.get("redirect")).toBe("/checkout?membership=crew&plan=yearly");
});

test("an old or used link, and a browser with no pass, say to go back to the app", async ({ browser, baseURL }) => {
  for (const path of [app, "/checkout?via=app"]) {
    const page = await visit(browser, baseURL!, path, { noPass: true });
    await expect(page.getByTestId("checkout-ended")).toContainText("Go back to the app and tap Join again.");
    expect(await page.getByRole("heading", { level: 1 }).evaluate((h) => getComputedStyle(h).outlineStyle), "no green ring").toBe("none");
    if (path === app) await shot(page, "11-phone-timed-out", false);
  }
});

test("nobody with a membership, a gift or a founding spot can buy another", async ({ browser, baseURL }) => {
  const row = (source: string) => [{ user_id: USER, source, status: "active", plan: "annual", current_period_end: "2099-01-01T00:00:00Z", starts_at: "2026-01-01T00:00:00Z", created_at: "2026-01-01T00:00:00Z" }];
  for (const [o, id] of [
    [{ entitlements: row("stripe") }, "checkout-member"], [{ entitlements: row("apple") }, "checkout-member"], [{ entitlements: row("gift") }, "checkout-held"],
    [{ rpc: { billing_trial_context: [{ ...CLEAR[0], founding_price_open: true, founding_taken: 3 }] } }, "checkout-held"],
  ] as [Setup, string][]) {
    const page = await visit(browser, baseURL!, app, o);
    await expect(page.getByTestId(id)).toBeVisible();
    await expect(pay(page)).toHaveCount(0);
    if (id === "checkout-member") await shot(page, "12-phone-member", false);
    await page.context().close();
  }
});

test("an account the Flock is closed to goes Home, asks Stripe nothing and never loads its script", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, "/checkout?membership=flock", { signedIn: true, noPass: true, rpc: { flock_enabled: false } });
  await page.waitForURL(/\/dashboard/);
  expect(await page.evaluate(() => "Stripe" in window)).toBe(false);
  expect(await calls("/v1/setup_intents")).toHaveLength(0);
});
