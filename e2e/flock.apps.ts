// The Flock open on the website and closed in the iPhone and Android apps
// (src/lib/flock.ts, 20270101150000_flock_in_apps.sql). A made-up app is
// Capacitor's bridge in a phone-size browser; the server and database are
// stand-ins. What must hold:
//   - in the apps, a member or anyone else sees nothing about the Community: no
//     tab, and every Community address goes Home with nothing loaded;
//   - admins and the in-app purchase test account keep the whole thing;
//   - a phone's browser works as it always did.
import { test, expect, devices, type Browser, type Page } from "@playwright/test";
import { duoFixture } from "./duo-fixture";
import { mockDuo } from "./duo-mock";
import { MOCK } from "./helpers";

const { defaultBrowserType: _d, ...IPHONE } = devices["iPhone 13"];
const { defaultBrowserType: _e, ...PIXEL } = devices["Pixel 7"];
/** The server whose IAP_TEST_ACCOUNT_ID is the person who signs in here. */
const TESTER = `http://127.0.0.1:${Number(process.env.E2E_APP_PORT || 4173) + 1}`;

type Who = { app?: "ios" | "android"; admin?: boolean; member?: boolean; appsOpen?: boolean; closed?: boolean; locale?: string; base?: string };
async function open(browser: Browser, baseURL: string, path: string, o: Who): Promise<{ page: Page; asked: string[] }> {
  const member = o.member ?? true;
  const rpc = {
    flock_enabled: !o.closed, is_admin: !!o.admin, flock_open_in_apps: !o.closed && (!!o.admin || !!o.appsOpen),
    flock_my_access: [{ member_now: member, has_membership: member, agreed: member, is_admin: !!o.admin, guidelines_version: "2026-12", opens_at: null, season_ends_at: null }],
  };
  await fetch(`${MOCK}/__override`, { method: "PUT", body: JSON.stringify({ rpc }) });
  const context = await browser.newContext({ ...(o.app === "android" ? PIXEL : IPHONE), baseURL: o.base ?? baseURL, locale: o.locale ?? "en-US" });
  const fx = duoFixture(baseURL, Date.now(), "base");
  if (o.locale === "nl-NL") for (const p of fx.tables.profiles) p.locale = "nl";
  Object.assign(fx.rpc, rpc);
  await mockDuo(context, fx);
  if (o.app) await context.addInitScript((platform) => {
    const w = window as unknown as Record<string, any>;
    const bridge = { postMessage: () => {} };
    if (platform === "ios") w.webkit = { messageHandlers: { bridge } }; else w.androidBridge = bridge;
    w.Capacitor = { PluginHeaders: [], nativeCallback: () => "e2e", nativePromise: () => Promise.resolve({}) };
  }, o.app);
  const page = await context.newPage();
  const asked: string[] = [];
  page.on("request", (r) => { const m = r.url().match(/\/rpc\/((?:flock|journey|library)_\w+)/); if (m) asked.push(m[1]); });
  await page.goto(path);
  return { page, asked };
}
// The stand-in server keeps a test's answers, and flock.shell.ts runs next on it.
test.afterAll(async () => { await fetch(`${MOCK}/__override`, { method: "PUT", body: "{}" }); });
const tab = (page: Page) => page.locator('[data-coach="owner-tab-flock"]');

for (const app of ["ios", "android"] as const) {
  test(`${app}: every Community address goes Home, and nothing of the Community loads`, async ({ browser, baseURL }) => {
    for (const member of [true, false]) for (const path of ["/flock", "/flock/you/membership", "/flock/join", "/flock/journeys", "/flock/agree"]) {
      const { page, asked } = await open(browser, baseURL!, path, { app, member });
      await page.waitForURL(/\/dashboard/);
      await expect(page.locator('[data-coach="owner-tab-home"]')).toBeVisible();
      await page.waitForTimeout(500);
      await expect(tab(page), path).toHaveCount(0);
      await expect(page.locator('a[href^="/flock"]'), path).toHaveCount(0);
      expect(asked.filter((a) => a !== "flock_enabled"), `${path}: Community calls`).toEqual([]);
      await page.context().close();
    }
  });
}

test("a phone that was last in the Community opens the app on their birds", async ({ browser, baseURL }) => {
  const { page } = await open(browser, baseURL!, "/dashboard", { app: "ios" });
  await page.evaluate(() => localStorage.setItem("kya_mode", "flock"));
  await page.reload();
  await expect(page.locator('[data-coach="owner-tab-home"]')).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(tab(page)).toHaveCount(0);
});

test("in the app, admins, the purchase test account, and everyone once the switch is on, get the Community", async ({ browser, baseURL }) => {
  for (const o of [{ admin: true }, { base: TESTER }, { appsOpen: true }] as Who[]) {
    const { page } = await open(browser, baseURL!, "/flock", { app: "ios", ...o });
    await expect(page.locator("h1").first(), JSON.stringify(o)).toHaveText("Feed");
    await page.context().close();
  }
});

test("a phone's browser works as it always did, with the apps' switch off", async ({ browser, baseURL }) => {
  const { page } = await open(browser, baseURL!, "/flock", {});
  await expect(page.locator("h1").first()).toHaveText("Feed");
  const home = await open(browser, baseURL!, "/dashboard", { member: false });
  await expect(tab(home.page)).toBeVisible();
});

test("with the Flock closed to members, the apps are exactly as before: no tab, and Home", async ({ browser, baseURL }) => {
  const { page } = await open(browser, baseURL!, "/flock", { app: "ios", closed: true, appsOpen: true });
  await page.waitForURL(/\/dashboard/);
  await expect(tab(page)).toHaveCount(0);
});

// Links to our own sites in what members type (src/lib/memberLinks.ts). The
// real shells hand a new window on another address to the phone's browser.
for (const app of ["ios", "android"] as const) {
  test(`${app}: a member's link to our website leaves the app alone, and one to the app opens in it`, async ({ browser, baseURL }) => {
    const POST = "00000000-0000-4000-8000-0000000079a1";
    const { page } = await open(browser, baseURL!, "/dashboard", { app, admin: true });
    const context = page.context();
    await context.route(`${MOCK}/rest/v1/rpc/flock_feed**`, (route) => route.request().method() === "OPTIONS" ? route.fallback() : route.fulfill({
      status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify([{
        post_id: POST, author_id: "00000000-0000-4000-8000-00000000e001", author_name: "Alex R.", author_region: null, author_photo_path: null, author_is_founder: false,
        space: "learn", region_slug: null, region_name: null, title: null, body: "See thekyaproject.com/blog or app.thekyaproject.com/gift or app.thekyaproject.com/flock/library.", photo_count: 0,
        bird_id: null, bird_name: null, bird_has_photo: false, status: "live", review_note: null, created_at: new Date().toISOString(), edited_at: null, is_mine: false,
        comment_count: 0, great_job: 0, been_there: 0, rooting_for_you: 0, love_this: 0, mine: [],
      }]),
    }));
    await context.route(/^https:\/\/thekyaproject\.com\//, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<title>Website</title>" }));
    await page.goto("/flock");
    const links = page.locator(`[data-post='${POST}']`).getByTestId("member-link");
    await expect(links).toHaveText(["thekyaproject.com/blog (opens in your browser)", "app.thekyaproject.com/gift (opens in your browser)", "app.thekyaproject.com/flock/library"]);
    const opened = context.waitForEvent("page");
    await links.first().tap();
    const site = await opened;
    await expect(site).toHaveURL("https://thekyaproject.com/blog");
    await site.close();
    await expect(page).toHaveURL(/\/flock$/);
    // A page that can take a payment leaves the app too (http on Android: its shell keeps our own https address inside).
    const gift = `${app === "android" ? "http" : "https"}://${new URL(baseURL!).host}/gift`;
    await expect(links.nth(1)).toHaveAttribute("href", gift);
    await expect(links.nth(1)).toHaveAttribute("target", "_blank");
    await context.route(gift, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<title>Gift</title>" }));
    const paid = context.waitForEvent("page");
    await links.nth(1).tap();
    await (await paid).close();
    await expect(page).toHaveURL(/\/flock$/);
    await links.nth(2).tap();
    await expect(page).toHaveURL(/\/flock\/library$/);
    expect(context.pages()).toHaveLength(1);
    await context.close();
  });
}
