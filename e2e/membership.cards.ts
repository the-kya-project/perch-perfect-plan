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
  /** RevenueCat's status for the free trial: 2 eligible, 1 not, 0 can't say. */
  eligible?: 0 | 1 | 2;
  /** Apple's free trial, in days (six months when left out). */
  days?: number;
  /** What Apple's sheet answers: bought, or an error code ("1" is cancel). */
  buy?: "1" | "2" | "20";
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
  if (o.entitlements) (fx.tables as Record<string, unknown[]>).entitlements = o.entitlements;
  await mockDuo(context, fx);
  await context.addInitScript(([platform, country, eligible, euros, noPlugin, days, buyError]) => {
    const w = window as unknown as Record<string, any>;
    const bridge = { postMessage: () => {} };
    if (platform === "ios") w.webkit = { messageHandlers: { bridge } }; else w.androidBridge = bridge;
    const names = ["isConfigured", "configure", "logIn", "getStorefront", "getOfferings", "checkTrialOrIntroductoryPriceEligibility", "getCustomerInfo", "restorePurchases", "purchasePackage"];
    const product = (id: string, usd: number, eur: number) => {
      const price = euros ? eur : usd;
      return { product: { identifier: id, price, currencyCode: euros ? "EUR" : "USD", priceString: euros ? `€ ${eur.toFixed(2).replace(".", ",")}` : `$${usd.toFixed(2)}`,
        introPrice: days ? { price: 0, periodUnit: "DAY", periodNumberOfUnits: days } : { price: 0, periodUnit: "MONTH", periodNumberOfUnits: 6 } } };
    };
    const answers: Record<string, (o?: any) => unknown> = {
      isConfigured: () => ({ isConfigured: false }),
      configure: () => ({}),
      getStorefront: () => { if (!country) throw new Error("Storefront info could not be obtained for account."); return { countryCode: country }; },
      getOfferings: () => ({ current: { availablePackages: [product("kya_flock_annual", 300, 299.99), product("kya_flock_monthly", 30, 29.99), product("kya_crew_annual", 439.99, 449.99), product("kya_crew_monthly", 45, 44.99)] } }),
      checkTrialOrIntroductoryPriceEligibility: () => Object.fromEntries(["kya_flock_annual", "kya_flock_monthly", "kya_crew_annual", "kya_crew_monthly"].map((id) => [id, { status: eligible, description: "" }])),
      purchasePackage: (o) => { (w.bought ??= []).push(o.aPackage.product.identifier); if (buyError) throw Object.assign(new Error("e2e"), { code: buyError }); return {}; },
      restorePurchases: () => ({ customerInfo: { entitlements: { active: {} } } }),
    };
    w.Capacitor = {
      PluginHeaders: noPlugin ? [] : [{ name: "Purchases", methods: names.map((name) => ({ name, rtype: "promise" })) }],
      nativeCallback: () => "e2e-callback",
      nativePromise: (_plugin: string, method: string, options: unknown) => new Promise((resolve, reject) => {
        try { resolve(answers[method]?.(options) ?? {}); } catch (e) { reject(e); }
      }),
    };
  }, [platform, o.country === undefined ? "USA" : o.country, o.eligible ?? 2, o.euros ?? false, o.noPlugin ?? false, o.days ?? 0, o.buy ?? null] as const);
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
const sheet = (page: Page) => page.getByRole("dialog");
const applePlan = (page: Page) => sheet(page).getByTestId("apple-plan");
const applePrice = (page: Page) => sheet(page).getByTestId("apple-price");
const today = (page: Page) => sheet(page).getByTestId("apple-today");
const renewal = (page: Page) => sheet(page).getByTestId("apple-renewal");
const close = (page: Page) => sheet(page).getByRole("button", { name: "Close" }).click();
const terms = (page: Page) => page.getByTestId("apple-terms");
const crew = (page: Page) => page.getByTestId("join-card-crew");

test("US App Store: both cards, opening on the yearly plan, Apple as a small link", async ({ browser, baseURL }) => {
  const page = await open(browser, baseURL!, {});
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Find your place in the flock");
  await expect(price(flock(page))).toHaveText("$25 a month");
  await expect(price(crew(page))).toHaveText("$36.67 a month");
  await expect(flock(page).getByTestId("join-billed")).toHaveText("$300 billed yearly after your trial");
  await expect(crew(page).getByTestId("join-billed")).toHaveText("$439.99 billed yearly after your trial");
  for (const card of [flock(page), crew(page)]) {
    await expect(card.getByTestId("join-trial")).toHaveText("Starts with a free trial");
    await expect(yearly(card)).toHaveText("Pay yearly (2 months free)");
    await expect(yearly(card)).toHaveAttribute("aria-checked", "true");
  }
  await expect(flock(page).getByTestId("join-apple")).toHaveText("Or join with Apple");
  // The rest is on the next page.
  expect(await page.locator("main").innerText()).not.toMatch(/nothing today|renew|cancel|safari|checkout/i);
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
  await expect(price(flock(page))).toHaveText("$30 a month");
  await expect(flock(page).getByTestId("join-billed")).toHaveText("Billed monthly after your trial");
  await expect(price(crew(page)), "each card has its own switch").toHaveText("$36.67 a month");
  await shot(page, "us-1-flock-monthly");
  await page.getByTestId("join-cards").evaluate((el) => { el.scrollLeft = el.scrollWidth; });
  await shot(page, "us-2-crew");
  // Apple's option opens a pop-up for the choice made here, over the cards.
  await crew(page).getByTestId("join-apple").click();
  await expect(applePrice(page)).toHaveText("$439.99 / year");
  await close(page);
  await yearly(crew(page)).click();
  await expect(price(crew(page))).toHaveText("$45 a month");
  await crew(page).getByTestId("join-apple").click();
  await expect(applePlan(page)).toHaveText("Monthly");
  await expect(applePrice(page)).toHaveText("$45 / month");
  await close(page);
  await expect(sheet(page)).toHaveCount(0);
  await expect(yearly(crew(page)), "the card keeps its choice").toHaveAttribute("aria-checked", "false");
  await page.getByTestId("store-restore").click();
  await expect(page.getByTestId("store-notice-nothing")).toBeVisible();
});

test("US App Store: Join opens checkout outside the app, for the choice on the card", async ({ browser, baseURL }) => {
  const page = await open(browser, baseURL!, { rpc: { web_signin_create: "ok" } });
  // The app's window.open is what hands a page to the phone's own browser.
  await page.evaluate(() => { const w = window as any; w.opened = []; w.open = (...a: unknown[]) => { w.opened.push(a); return null; }; });
  const opened = () => page.evaluate(() => (window as any).opened as string[][]);
  await flock(page).getByTestId("join-button").click();
  await expect.poll(async () => (await opened()).length).toBe(1);
  const [[href, target]] = await opened();
  expect(href).toMatch(/^https?:\/\/[^/]+\/checkout#[A-Za-z0-9_-]{43}$/);
  expect(target).toBe("_blank");
  await expect(page).toHaveURL(/\/flock\/you\/membership$/);
  // iOS held it back: a button, whose own tap always opens it.
  await expect(sheet(page)).toContainText("Continue in your browser");
  await shot(page, "us-continue");
  await page.getByTestId("join-continue").click();
  expect((await opened())[1][0]).toBe(href);
  await page.context().close();
  // Too many tries, or no answer: said on the cards, with Apple still there.
  const limited = await open(browser, baseURL!, { rpc: { web_signin_create: "rate_limited" } });
  await flock(limited).getByTestId("join-button").click();
  await expect(limited.getByTestId("store-notice-website_limit")).toBeVisible();
  await expect(flock(limited).getByTestId("join-apple")).toBeVisible();
});

test("no chapter yet, or it can't be checked: nothing can be bought, by any way to join", async ({ browser, baseURL }) => {
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  for (const [name, phone, tap, plan] of [
    ["US, Join", { rpc: { web_signin_create: "ok" } }, (p: Page) => flock(p).getByTestId("join-button").click(), "annual"],
    ["US, Apple", {}, (p: Page) => flock(p).getByTestId("join-apple").click(), "annual"],
    ["another country", { country: "NLD", euros: true }, (p: Page) => crew(p).getByTestId("join-button").click(), "crew_annual"],
    ["Android", { platform: "android" }, (p: Page) => p.getByTestId("store-buy").click(), "annual"],
  ] as [string, Phone, (p: Page) => Promise<void>, string][]) {
    const page = await open(browser, baseURL!, phone);
    let answer: "down" | "none" | "chosen" = "chosen";
    await page.route("**/rest/v1/rpc/flock_my_access", (r) => {
      if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
      if (answer === "down") return r.fulfill({ status: 500, contentType: "application/json", headers: cors, body: "{}" });
      return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify([{ member_now: false, has_membership: false, agreed: answer === "chosen", is_admin: false, guidelines_version: "2026-12", opens_at: null, season_ends_at: null }]) });
    });
    answer = "none";
    await page.reload();
    await page.evaluate(() => { const w = window as any; w.opened = []; w.open = (...a: unknown[]) => { w.opened.push(a); return null; }; });
    const nothing = async () => expect(await page.evaluate(() => [(window as any).bought ?? [], (window as any).opened]), name).toEqual([[], []]);
    const unread = page.getByTestId("chapter-unread");
    // On the screen first: a check that fails on the way in sends them Home.
    await expect(page.getByTestId(phone.platform === "android" ? "store-buy" : "join-card-flock")).toBeVisible();
    answer = "down";
    await tap(page);
    await expect(sheet(page).getByRole("heading"), name).toHaveText("We couldn't check your chapter");
    await expect(unread).toContainText("Nothing has started.");
    await expect(page.getByTestId("apple-sheet")).toHaveCount(0);
    if (name === "another country") expect(await page.locator("body").innerText()).not.toMatch(WEBSITE_WORDS);
    await shot(page, `chapter-unread-${name.replace(/\W+/g, "-")}`);
    // Still down: it says so again, and buys nothing.
    await page.getByTestId("chapter-retry").click();
    await expect(page.getByTestId("chapter-retry")).toBeEnabled();
    await expect(unread).toBeVisible();
    await nothing();
    // It loads, and they have no chapter: they choose one first.
    answer = "none";
    await page.getByTestId("chapter-retry").click();
    await expect(page, name).toHaveURL(new RegExp(`/flock/join\\?plan=${plan}$`));
    await expect(page.getByTestId("join-submit")).toBeVisible();
    await nothing();
    await page.context().close();
  }
});

test("the chapter check comes back with a chapter: Try again carries on to what they picked", async ({ browser, baseURL }) => {
  const page = await open(browser, baseURL!, { platform: "android" });
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  let agreed = false, down = false;
  await page.route("**/rest/v1/rpc/flock_my_access", (r) => r.request().method() === "OPTIONS" ? r.fulfill({ status: 204, headers: cors })
    : r.fulfill({ status: down ? 500 : 200, contentType: "application/json", headers: cors, body: down ? "{}" : JSON.stringify([{ member_now: false, has_membership: false, agreed, is_admin: false, guidelines_version: "2026-12", opens_at: null, season_ends_at: null }]) }));
  await page.reload();
  await expect(page.getByTestId("store-buy")).toBeEnabled();
  down = true;
  await page.getByTestId("store-buy").click();
  await expect(page.getByTestId("chapter-unread")).toBeVisible();
  down = false; agreed = true;
  await page.getByTestId("chapter-retry").click();
  await expect.poll(() => page.evaluate(() => (window as any).bought)).toEqual(["kya_flock_annual"]);
  await expect(page.getByTestId("chapter-unread")).toHaveCount(0);
});

test("US App Store, both settings flipped: Pay yearly shows the total, Apple's button the size of Join", async ({ browser, baseURL }) => {
  const page = await open(browser, baseURL!, { base: SWITCHED });
  await expect(price(flock(page))).toHaveText("$300 a year");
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
      await expect(crew(page).getByTestId("join-trial")).toHaveText("Starts with a free trial");
      await expect(crew(page).getByTestId("join-billed")).toHaveText("Billed yearly after your trial");
      await expect(price(crew(page))).toHaveText(nl ? "€ 449,99 a year" : "$439.99 a year");
      await expect(page.getByTestId("join-apple")).toHaveCount(0);
      expect(await page.locator("body").innerText()).not.toMatch(WEBSITE_WORDS);
      await yearly(flock(page)).click();
      await expect(price(flock(page))).toHaveText(nl ? "€ 29,99 a month" : "$30 a month");
      await yearly(flock(page)).click();
      if (country === "NLD" && base === baseURL) {
        await shot(page, "nl-store-1-flock");
        await page.getByTestId("join-cards").evaluate((el) => { el.scrollLeft = el.scrollWidth; });
        await shot(page, "nl-store-2-crew");
      }
      await crew(page).getByTestId("join-button").click();
      await expect(applePrice(page)).toHaveText(nl ? "€ 449,99 / year" : "$439.99 / year");
      expect(await page.locator("body").innerText()).not.toMatch(WEBSITE_WORDS);
      await page.context().close();
    }
  });
}

test("Dutch phone, Dutch App Store", async ({ browser, baseURL }) => {
  const page = await open(browser, baseURL!, { country: "NLD", euros: true, locale: "nl-NL" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vind je plek in de flock");
  await expect(price(flock(page))).toHaveText("€ 299,99 per jaar");
  await expect(yearly(flock(page))).toHaveText("Betaal per jaar (2 maanden gratis)");
  expect(await page.locator("body").innerText()).not.toMatch(WEBSITE_WORDS);
  await shot(page, "nl-dutch-1-flock");
  await flock(page).getByTestId("join-button").click();
  await expect(sheet(page).getByRole("heading")).toHaveText("Besteloverzicht");
  await expect(terms(page)).toContainText("Je betaalt vandaag niets. Na 6 maanden is het € 299,99 per jaar");
  expect(await page.locator("body").innerText()).not.toMatch(WEBSITE_WORDS);
  await shot(page, "apple-nl-dutch");
});

test("Android: no cards, the same purchase screen as before, nothing about our website", async ({ browser, baseURL }) => {
  const page = await open(browser, baseURL!, { platform: "android" });
  await expect(page.getByTestId("store-buy")).toHaveText("Continue with Google Play");
  await expect(page.getByTestId("join-cards")).toHaveCount(0);
  expect(await page.locator("main").innerText()).not.toMatch(WEBSITE_WORDS);
});

test("Join with Apple: a pop-up over the cards, the charged amount largest, and Apple is asked for the plan chosen", async ({ browser, baseURL }) => {
  const page = await open(browser, baseURL!, { buy: "2" });
  await yearly(flock(page)).click();
  await flock(page).getByTestId("join-apple").click();
  await expect(sheet(page).getByRole("heading")).toHaveText("Order summary");
  await expect(flock(page), "the cards stay behind it").toBeVisible();
  await expect(applePlan(page)).toHaveText("Monthly");
  await expect(applePrice(page)).toHaveText("$30 / month");
  await expect(sheet(page).getByText("Monthly payment").locator("..")).toHaveText("Monthly payment$30");
  await expect(today(page)).toHaveText("Total due today$0");
  await expect(terms(page)).toHaveText("You pay nothing today. After 6 months it's $30 a month.");
  await expect(renewal(page)).toHaveText("By tapping Subscribe now, you agree to our Terms of Use and Privacy Policy. Your membership renews until you cancel. Cancel in iPhone Settings at least 24 hours before your free trial ends to pay nothing.");
  await expect(renewal(page).getByRole("link", { name: "Terms of Use" })).toHaveAttribute("href", "/terms");
  await expect(renewal(page).getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
  await expect(page.getByTestId("apple-buy")).toHaveText("Subscribe now");
  // The whole pop-up shows without scrolling, and nothing is set larger than
  // the amount Apple will charge.
  await expect(page.getByTestId("apple-buy")).toBeInViewport({ ratio: 1 });
  const sizes = await sheet(page).evaluate((el) => {
    const px = (n: Element) => parseFloat(getComputedStyle(n).fontSize);
    const amount = el.querySelector('[data-testid="apple-price"]')!;
    return { price: px(amount), other: Math.max(...[...el.querySelectorAll("*")].filter((n) => n.childElementCount === 0 && n.textContent?.trim() && n !== amount).map(px)) };
  });
  expect(sizes.price).toBeGreaterThan(sizes.other);
  await shot(page, "apple-us-flock-monthly");
  await page.getByTestId("apple-buy").click();
  await expect(sheet(page).getByTestId("store-notice-failed")).toBeVisible();
  await close(page);
  await expect(page.getByTestId("store-notice-failed"), "closing clears the message").toHaveCount(0);
  await yearly(flock(page)).click();
  await flock(page).getByTestId("join-apple").click();
  await expect(applePlan(page)).toHaveText("Yearly ($25 a month)");
  await expect(applePrice(page)).toHaveText("$300 / year");
  await expect(terms(page)).toHaveText("You pay nothing today. After 6 months it's $300 a year.");
  await shot(page, "apple-us-flock-yearly");
  await page.getByTestId("apple-buy").click();
  await expect(sheet(page).getByTestId("store-notice-failed")).toBeVisible();
  expect(await page.evaluate(() => (window as any).bought)).toEqual(["kya_flock_monthly", "kya_flock_annual"]);
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  await page.getByTestId("join-cards").evaluate((el) => { el.scrollLeft = el.scrollWidth; });
  await crew(page).getByTestId("join-apple").click();
  await expect(sheet(page)).toContainText("Kya's Crew");
  await expect(applePlan(page)).toHaveText("Yearly ($36.67 a month)");
  await expect(applePrice(page)).toHaveText("$439.99 / year");
  await shot(page, "apple-us-crew-yearly");
});

test("closing Apple's sheet leaves everything as it was", async ({ browser, baseURL }) => {
  const page = await open(browser, baseURL!, { buy: "1" });
  await flock(page).getByTestId("join-apple").click();
  await page.getByTestId("apple-buy").click();
  await expect.poll(() => page.evaluate(() => (window as any).bought?.length)).toBe(1);
  await expect(page.getByTestId("apple-buy")).toBeEnabled();
  await expect(page.locator("[data-testid^='store-notice-']")).toHaveCount(0);
});

test("the free trial's words follow Apple's answer: 14 days, already used, and can't tell", async ({ browser, baseURL }) => {
  const ended = [{ user_id: duoFixture(baseURL!, Date.now(), "base").user.id, source: "stripe", status: "canceled", plan: "annual", current_period_end: "2026-01-01T00:00:00Z", created_at: "2025-01-01T00:00:00Z", starts_at: null }];
  const USED = "You'll pay $300 a year.";
  const UNSURE = "You'll see exactly what's due today before you confirm.";
  const RENEWS = "Your membership renews at $300 a year until you cancel. To avoid the next payment, cancel in iPhone Settings at least 24 hours before it renews.";
  for (const [o, words, due, small, name] of [
    [{ days: 14 }, "You pay nothing today. After 14 days it's $300 a year.", "$0", "at least 24 hours before your free trial ends to pay nothing.", "apple-14-days"],
    [{ eligible: 1 }, USED, "$300", RENEWS, "apple-trial-used"],
    [{ eligible: 1, entitlements: ended }, USED, "$300", RENEWS, null],
    [{ eligible: 0 }, UNSURE, null, RENEWS, "apple-cant-tell"],
    [{ eligible: 2, entitlements: ended }, UNSURE, null, RENEWS, null],
  ] as [Phone, string, string | null, string, string | null][]) {
    const page = await open(browser, baseURL!, o);
    // The card says "free trial" only when the page after it will too. On a US
    // card that's by our own records: Join is the website's.
    await expect(flock(page).getByTestId("join-trial")).toHaveCount(o.entitlements ? 0 : 1);
    await flock(page).getByTestId("join-apple").click();
    await expect(terms(page)).toHaveText(words);
    await expect(renewal(page)).toContainText(small);
    if (due) await expect(today(page)).toHaveText(`Total due today${due}`);
    else await expect(today(page)).toHaveCount(0);
    if (due !== "$0") expect(await sheet(page).innerText()).not.toMatch(/free|nothing today/i);
    if (name) await shot(page, name);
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

test("canceled, in the apps: only a US App Store iPhone gets the website button; Apple and Google members get theirs", async ({ browser, baseURL }) => {
  const id = duoFixture(baseURL!, Date.now(), "base").user.id;
  const gone = (source: string) => [{ user_id: id, source, status: "trialing", plan: "crew_annual", current_period_end: "2099-01-11T20:59:00Z", trial_end: "2099-01-11T20:59:00Z", starts_at: "2026-01-01T00:00:00Z", created_at: "2026-01-01T00:00:00Z", will_renew: false, has_payment_method: false }];
  const us = await open(browser, baseURL!, { country: "USA", entitlements: gone("stripe") });
  await expect(us.getByTestId("store-web-ending")).toHaveText("Your membership ends on Jan 11, 2099. You won't be charged again.");
  await expect(us.getByTestId("store-web-keep")).toHaveText("Keep my membership");
  await shot(us, "canceled-ios-us");
  await us.context().close();
  for (const [platform, country] of [["ios", "NLD"], ["ios", null], ["android", "USA"]] as const) {
    const web = await open(browser, baseURL!, { platform, country, entitlements: gone("stripe") });
    await expect(web.getByTestId("membership-line")).toHaveText("Ends on Jan 11, 2099");
    await expect(web.getByTestId("store-web-member")).toContainText("you can keep your membership there");
    expect(await web.locator("main").last().innerText()).not.toMatch(/add a card|free trial/i);
    await expect(web.locator('main a[href^="http"], main a[href*="your-account"]')).toHaveCount(0);
    await expect(web.getByTestId("store-web-keep")).toHaveCount(0);
    await shot(web, `canceled-${platform}-${country}`);
    await web.context().close();
    const store = await open(browser, baseURL!, { platform, entitlements: gone(platform === "ios" ? "apple" : "google") });
    await expect(store.getByTestId("membership-line")).toHaveText("Ends on Jan 11, 2099");
    await expect(store.getByTestId("store-manage")).toHaveText(platform === "ios" ? "Keep it in iPhone Settings" : "Keep it in Google Play");
    await store.context().close();
    const other = await open(browser, baseURL!, { platform, entitlements: gone(platform === "ios" ? "google" : "apple") });
    await expect(other.getByTestId("store-other-store")).toContainText("so you can keep it in");
    await expect(other.getByTestId("store-manage")).toHaveCount(0);
    await other.context().close();
  }
});

test("an account the Flock is closed to never reaches any of it", async ({ browser, baseURL }) => {
  const page = await open(browser, baseURL!, { rpc: { flock_enabled: false } });
  await expect(page.getByText("Billing details and changes will live here once payments open.")).toBeVisible();
  await expect(page.getByTestId("join-cards")).toHaveCount(0);
});
