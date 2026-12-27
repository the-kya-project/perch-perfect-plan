// The membership cards in the iPhone app (backlog 1.25, step 1), on a made-up
// phone: Capacitor's bridge with a stand-in RevenueCat plugin that answers with
// the App Store country, prices and trial each test sets. What must hold:
//   - a US App Store iPhone sees both ways to join;
//   - any other country, a country that can't be read, and Android never see
//     the website, Safari or paying by card;
//   - no free trial is promised to someone who has had one;
//   - holds and members see what they did before.
// Set SHOTS=<folder> to save phone-size pictures.
import { test, expect, devices, type Browser, type Locator, type Page } from "@playwright/test";
import { duoFixture } from "./duo-fixture";
import { mockDuo } from "./duo-mock";
import { MOCK } from "./helpers";

const { defaultBrowserType: _d, ...IPHONE } = devices["iPhone 13"];
const SWITCHED = `http://127.0.0.1:${Number(process.env.E2E_APP_PORT || 4173) + 1}`;
const SEASON = [{ trial_mode: "rolling", season_trial_months: 6, season_fixed_end: null, season_joins_until: "2099-01-01T00:00:00Z", standard_trial_days: 14, crew_in_season: true }];
const CLEAR = [{ founding_price_open: false, founding_taken: 0, rescue_redemption_id: null, rescue_months: null, covered_until: null }];
const WEBSITE_WORDS = /safari|website|checkout|\bcard\b|manage your account|betaalpagina|creditcard/i;

type Phone = {
  platform?: "ios" | "android";
  /** null: the phone's App Store country can't be read. */
  country?: string | null;
  eligible?: boolean;
  euros?: boolean;
  noPlugin?: boolean;
  locale?: string;
  base?: string;
  rpc?: Record<string, unknown>;
  entitlements?: Record<string, unknown>[];
};

async function open(browser: Browser, baseURL: string, o: Phone): Promise<Page> {
  await fetch(`${MOCK}/__override`, { method: "PUT", body: JSON.stringify({
    rpc: { flock_enabled: true, billing_trial_config: SEASON, billing_trial_context: CLEAR, ...o.rpc },
    tables: { entitlements: o.entitlements ?? [] },
  }) });
  const platform = o.platform ?? "ios";
  const context = await browser.newContext({ ...IPHONE, deviceScaleFactor: 2, viewport: { width: 390, height: 844 }, baseURL: o.base ?? baseURL, locale: o.locale ?? "en-US" });
  const fx = duoFixture(baseURL, Date.now(), "base");
  // The app follows the account's saved language.
  if (o.locale === "nl-NL") for (const p of fx.tables.profiles) p.locale = "nl";
  await mockDuo(context, fx);
  await context.addInitScript(([platform, country, eligible, euros, noPlugin]) => {
    const w = window as unknown as Record<string, any>;
    const bridge = { postMessage: () => {} };
    if (platform === "ios") w.webkit = { messageHandlers: { bridge } }; else w.androidBridge = bridge;
    const names = ["isConfigured", "configure", "logIn", "getStorefront", "getOfferings", "checkTrialOrIntroductoryPriceEligibility", "getCustomerInfo", "restorePurchases", "purchasePackage"];
    const product = (id: string, usd: number, eur: number) => {
      const price = euros ? eur : usd;
      return { product: { identifier: id, price, currencyCode: euros ? "EUR" : "USD", priceString: euros ? `€ ${eur.toFixed(2).replace(".", ",")}` : `$${usd.toFixed(2)}`,
        introPrice: { price: 0, periodUnit: "MONTH", periodNumberOfUnits: 6 } } };
    };
    const answers: Record<string, () => unknown> = {
      isConfigured: () => ({ isConfigured: false }),
      configure: () => ({}),
      getStorefront: () => { if (!country) throw new Error("Storefront info could not be obtained for account."); return { countryCode: country }; },
      getOfferings: () => ({ current: { availablePackages: [product("kya_flock_annual", 300, 299.99), product("kya_flock_monthly", 30, 29.99), product("kya_crew_annual", 439.99, 449.99), product("kya_crew_monthly", 45, 44.99)] } }),
      checkTrialOrIntroductoryPriceEligibility: () => Object.fromEntries(["kya_flock_annual", "kya_flock_monthly", "kya_crew_annual", "kya_crew_monthly"].map((id) => [id, { status: eligible ? 2 : 1, description: "" }])),
      restorePurchases: () => ({ customerInfo: { entitlements: { active: {} } } }),
    };
    w.Capacitor = {
      PluginHeaders: noPlugin ? [] : [{ name: "Purchases", methods: names.map((name) => ({ name, rtype: "promise" })) }],
      nativeCallback: () => "e2e-callback",
      nativePromise: (_plugin: string, method: string) => new Promise((resolve, reject) => {
        try { resolve(answers[method]?.() ?? {}); } catch (e) { reject(e); }
      }),
    };
  }, [platform, o.country === undefined ? "USA" : o.country, o.eligible ?? true, o.euros ?? false, o.noPlugin ?? false] as const);
  const page = await context.newPage();
  await page.goto("/flock/you/membership");
  return page;
}

const shot = async (page: Page, name: string) => {
  if (!process.env.SHOTS) return;
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  // As the phone shows it: the top of the page, then scrolled to the end.
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(100);
  await page.screenshot({ path: `${process.env.SHOTS}/${name}-end.png` });
  await page.evaluate(() => window.scrollTo(0, 0));
};
const flock = (page: Page) => page.getByTestId("join-card-flock");
const price = (card: Locator) => card.getByTestId("join-price");
const yearly = (card: Locator) => card.getByTestId("join-yearly");
const crew = (page: Page) => page.getByTestId("join-card-crew");

test("US App Store: both cards, the monthly price with a Pay yearly switch, Apple as a small link", async ({ browser, baseURL }) => {
  const page = await open(browser, baseURL!, {});
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Find your place in the flock");
  await expect(price(flock(page))).toHaveText("$30 / month");
  await expect(price(crew(page))).toHaveText("$45 / month");
  await expect(yearly(flock(page))).toHaveText("Pay yearly (save $60)");
  await expect(yearly(crew(page))).toHaveText("Pay yearly (save $100)");
  await expect(yearly(flock(page))).toHaveAttribute("aria-checked", "false");
  await expect(flock(page).getByTestId("join-apple")).toHaveText("Or join with Apple");
  // The rest is on the next page: no yearly price, trial or small print here.
  expect(await page.locator("main").innerText()).not.toMatch(/\$300|439\.99|free|nothing today|renew|cancel|safari|checkout/i);
  await expect(page.getByTestId("join-dots").locator("span")).toHaveCount(2);
  // Both ways to join show before any scrolling, clear of the "+" button.
  const plus = (await page.locator("nav:visible").last().boundingBox())!;
  const link = (await flock(page).getByTestId("join-apple").boundingBox())!;
  expect(link.y + link.height).toBeLessThan(plus.y - 22);
  // The next card's edge shows, and nothing runs off the page itself.
  const box = (await crew(page).boundingBox())!;
  expect(box.x).toBeLessThan(390 - 16);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  for (const img of await page.getByTestId("join-cards").locator("img").all()) {
    expect(await img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
    expect(await img.getAttribute("alt")).toBeTruthy();
  }
  await shot(page, "us-1-flock");
  await yearly(flock(page)).click();
  await expect(price(flock(page))).toHaveText("$25 / month");
  await expect(price(crew(page)), "each card has its own switch").toHaveText("$45 / month");
  await shot(page, "us-1-flock-yearly");
  await page.getByTestId("join-cards").evaluate((el) => { el.scrollLeft = el.scrollWidth; });
  await shot(page, "us-2-crew");
  // Apple's option opens the plans on the choice made here; Back returns.
  await crew(page).getByTestId("join-apple").click();
  await expect(page.getByTestId("store-plan-crew_monthly")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Back" }).click();
  await yearly(crew(page)).click();
  await expect(price(crew(page))).toHaveText("$36.67 / month");
  await crew(page).getByTestId("join-apple").click();
  await expect(page.getByTestId("store-plan-crew_annual")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("store-disclosure")).toContainText("6 months free, then $439.99 a year");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(flock(page)).toBeVisible();
  // Until step 3 there's no checkout: Join says so and goes nowhere.
  await flock(page).getByTestId("join-button").click();
  await expect(page.getByTestId("store-notice-website_soon")).toBeVisible();
  await expect(page).toHaveURL(/\/flock\/you\/membership$/);
  await page.getByTestId("store-restore").click();
  await expect(page.getByTestId("store-notice-nothing")).toBeVisible();
});

test("US App Store, both settings flipped: Pay yearly shows the total, Apple's button the size of Join", async ({ browser, baseURL }) => {
  const page = await open(browser, baseURL!, { base: SWITCHED });
  await expect(price(flock(page))).toHaveText("$30 / month");
  await yearly(flock(page)).click();
  await expect(price(flock(page))).toHaveText("$300 / year");
  const [join, apple] = [(await flock(page).getByTestId("join-button").boundingBox())!, (await flock(page).getByTestId("join-apple").boundingBox())!];
  expect([Math.round(apple.width), Math.round(apple.height)]).toEqual([Math.round(join.width), Math.round(join.height)]);
  await shot(page, "us-switched-1-flock");
  await page.getByTestId("join-cards").evaluate((el) => { el.scrollLeft = el.scrollWidth; });
  await shot(page, "us-switched-2-crew");
});

for (const [name, country] of [["the Netherlands", "NLD"], ["Canada", "CAN"], ["a country that can't be read", null]] as const) {
  test(`${name}: Apple only, its own prices, not a word about paying elsewhere`, async ({ browser, baseURL }) => {
    for (const base of [baseURL!, SWITCHED]) {
      const page = await open(browser, baseURL!, { country, euros: country === "NLD", base });
      const nl = country === "NLD";
      await expect(price(flock(page))).toHaveText(nl ? "€ 29,99 / month" : "$30.00 / month");
      await yearly(crew(page)).click();
      await expect(price(crew(page))).toHaveText(nl ? "€ 449,99 / year" : "$439.99 / year");
      await expect(page.getByTestId("join-apple")).toHaveCount(0);
      expect(await page.locator("body").innerText()).not.toMatch(WEBSITE_WORDS);
      if (country === "NLD" && base === baseURL) {
        await shot(page, "nl-store-1-flock");
        await page.getByTestId("join-cards").evaluate((el) => { el.scrollLeft = el.scrollWidth; });
        await shot(page, "nl-store-2-crew");
      }
      await crew(page).getByTestId("join-button").click();
      await expect(page.getByTestId("store-plan-crew_annual")).toHaveAttribute("aria-pressed", "true");
      expect(await page.locator("body").innerText()).not.toMatch(WEBSITE_WORDS);
      await page.context().close();
    }
  });
}

test("Dutch phone, Dutch App Store", async ({ browser, baseURL }) => {
  const page = await open(browser, baseURL!, { country: "NLD", euros: true, locale: "nl-NL" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vind je plek in de flock");
  await expect(price(flock(page))).toHaveText("€ 29,99 / maand");
  await expect(yearly(flock(page))).toHaveText(/^Betaal per jaar \(bespaar €\s?59\)$/);
  expect(await page.locator("body").innerText()).not.toMatch(WEBSITE_WORDS);
  await shot(page, "nl-dutch-1-flock");
});

test("Android: no cards, the same purchase screen as before, nothing about our website", async ({ browser, baseURL }) => {
  const page = await open(browser, baseURL!, { platform: "android" });
  await expect(page.getByTestId("store-buy")).toHaveText("Continue with Google Play");
  await expect(page.getByTestId("join-cards")).toHaveCount(0);
  expect(await page.locator("main").innerText()).not.toMatch(WEBSITE_WORDS);
});

test("someone who has had their trial, by our records or Apple's, is never promised one", async ({ browser, baseURL }) => {
  const ended = [{ user_id: duoFixture(baseURL!, Date.now(), "base").user.id, source: "stripe", status: "canceled", plan: "annual", current_period_end: "2026-01-01T00:00:00Z", created_at: "2025-01-01T00:00:00Z", starts_at: null }];
  for (const o of [{ entitlements: ended, eligible: false }, { country: "NLD", eligible: false }] satisfies Phone[]) {
    const page = await open(browser, baseURL!, o);
    await expect(page.getByTestId("store-disclosure")).toContainText("You'll pay");
    await expect(page.getByTestId("join-cards")).toHaveCount(0);
    expect(await page.locator("main").innerText()).not.toMatch(/free|nothing today/i);
    await page.context().close();
  }
});

test("founders, rescue adopters, members and a failed check keep their messages, and see no cards", async ({ browser, baseURL }) => {
  const id = duoFixture(baseURL!, Date.now(), "base").user.id;
  const row = (source: string, over = {}) => [{ user_id: id, source, status: "active", plan: "annual", current_period_end: "2099-01-01T00:00:00Z", starts_at: "2026-01-01T00:00:00Z", created_at: "2026-01-01T00:00:00Z", ...over }];
  for (const [o, testid] of [
    [{ rpc: { billing_trial_context: [{ ...CLEAR[0], founding_price_open: true, founding_taken: 3 }] } }, "store-hold-founder"],
    [{ rpc: { billing_trial_context: [{ ...CLEAR[0], rescue_redemption_id: "r1" }] } }, "store-hold-rescue"],
    [{ entitlements: row("gift") }, "store-hold-gift_running"],
    [{ rpc: { billing_trial_context: [] } }, "store-hold-unchecked"],
    [{ entitlements: row("stripe") }, "store-web-member"],
    [{ entitlements: row("apple") }, "store-manage"],
  ] as [Phone, string][]) {
    const page = await open(browser, baseURL!, o);
    await expect(page.getByTestId(testid), testid).toBeVisible();
    await expect(page.getByTestId("join-cards")).toHaveCount(0);
    await page.context().close();
  }
});

test("an account the Flock is closed to never reaches any of it", async ({ browser, baseURL }) => {
  const page = await open(browser, baseURL!, { rpc: { flock_enabled: false } });
  await expect(page.getByText("Billing details and changes will live here once payments open.")).toBeVisible();
  await expect(page.getByTestId("join-cards")).toHaveCount(0);
});
